import { NextResponse } from 'next/server';
// Kling 3.0 Pro takes 1-5 min to generate. Vercel Hobby max is 300s.
export const maxDuration = 300;
import { protectedApi, ApiError } from '@/lib/api-utils';
import { AuthenticatedRequest } from '@/lib/api-auth';
import { getWorkspaceApiKeys, requireApiKey } from '@/lib/api-keys';
import {
  getFalVideoModel,
  buildFalVideoInput,
  extractVideoUrl,
  falRunAndWait,
  falQueueSubmit,
} from '@/lib/fal-client';
import { VIDEO_MODELS } from '@/lib/workflows/constants';
import { KieAiClient, VIDEO_MODELS as KIE_MODELS } from '@/lib/kie-ai';
import { PiApiClient } from '@/lib/piapi';
import { checkFeatureAccess } from '@/lib/feature-gate';

// ---------------------------------------------------------------------------
// Kie.ai backend — primary backend for ALL video models
// Supports: Veo, Kling, Runway, Hailuo, Seedance, Grok
// ---------------------------------------------------------------------------

async function handleKieBackend(
  body: Record<string, unknown>,
  kieApiKey: string,
  kieModelId: string,
) {
  const kieClient = new KieAiClient(kieApiKey);

  // Look up the Kie model definition
  const kieModel = KIE_MODELS.find(
    (m) => m.id === kieModelId || m.paramModel === kieModelId,
  );
  if (!kieModel) {
    throw new ApiError(`Unknown Kie.ai model: ${kieModelId}`, 400);
  }

  console.log(`[Workflow Video] Using Kie.ai backend: model=${kieModel.id}, endpoint=${kieModel.apiEndpoint}`);

  // Build the request using the Kie client's buildRequest helper
  const videoRequest = kieClient.buildRequest({
    modelId: kieModel.id,
    prompt: body.prompt as string,
    aspectRatio: (body.aspectRatio as string) || kieModel.aspectRatios[0],
    duration: (body.duration as number) || kieModel.defaultDuration,
    quality: body.quality as 'standard' | 'high' | '720p' | '1080p' | undefined,
    removeWatermark: true,
    imageUrls: body.imageUrls as string[] | undefined,
    mode: body.mode as 'std' | 'pro' | undefined,
    sound: body.sound as boolean | undefined,
    resolution: body.resolution as string | undefined,
    promptOptimizer: body.promptOptimizer as boolean | undefined,
    fixedLens: body.fixedLens as boolean | undefined,
    generateAudio: body.generateAudio as boolean | undefined,
    startImageUrl: body.startImageUrl as string | undefined,
    endImageUrl: body.endImageUrl as string | undefined,
  });

  // Submit task
  const response = await kieClient.createVideoGeneration(videoRequest);
  const taskId = response.data.taskId;
  console.log(`[Workflow Video] Kie.ai task created: ${taskId}`);

  // Poll for completion (up to 10 minutes)
  // Pass apiEndpoint so polling hits the correct status endpoint (veo, runway, aleph, or market)
  const status = await kieClient.waitForCompletion(taskId, 600_000, 5000, (s) => {
    console.log(`[Workflow Video] Kie.ai ${kieModel.id} state: ${s.data.state}`);
  }, kieModel.apiEndpoint);

  if (status.data.state === 'fail') {
    throw new ApiError(
      `Video generation failed: ${status.data.failMsg || 'Unknown error'}`,
      500,
    );
  }

  // Extract video URL from result
  if (!status.data.resultJson) {
    throw new ApiError('No result returned from Kie.ai', 500);
  }

  const result = JSON.parse(status.data.resultJson);
  const videoUrl =
    result.resultObject?.videoUrl ||
    result.videoUrl ||
    result.resultObject?.url ||
    result.url ||
    // Veo format: resultUrls array
    (Array.isArray(result.resultUrls) && result.resultUrls[0]) ||
    // Aleph format: resultVideoUrl
    result.resultVideoUrl;

  if (!videoUrl) {
    console.error('[Workflow Video] Kie.ai no video URL in result:', status.data.resultJson);
    throw new ApiError('Video generation completed but no video URL was returned', 500);
  }

  return { url: videoUrl, model: kieModel.name };
}

// ---------------------------------------------------------------------------
// fal.ai backend — fallback when Kie.ai fails or for legacy models
// ---------------------------------------------------------------------------

async function handleFalBackend(
  body: Record<string, unknown>,
  falApiKey: string,
) {
  const videoModel = getFalVideoModel(body.model as string);
  if (!videoModel) {
    throw new ApiError(`Unknown fal.ai model: ${body.model}`, 400);
  }

  // Build fal.ai input payload
  // When imageUrl is set but startImageUrl isn't, use imageUrl as the start frame.
  // This is needed because workflow templates use `imageInput` (resolved to body.imageUrl)
  // while fal.ai's Kling I2V endpoint requires `start_image_url`.
  const effectiveStartImage = (body.startImageUrl as string | undefined) || (body.imageUrl as string | undefined);
  const input = buildFalVideoInput(videoModel, {
    prompt: body.prompt as string,
    duration: body.duration as number | undefined,
    aspectRatio: body.aspectRatio as string | undefined,
    imageUrl: body.imageUrl as string | undefined,
    generateAudio: body.generateAudio as boolean | undefined,
    startImageUrl: effectiveStartImage,
    endImageUrl: body.endImageUrl as string | undefined,
  });

  // Switch Kling text-to-video → image-to-video endpoint when frame images are provided
  let falEndpoint = videoModel.falEndpoint;
  const hasFrameImages = body.startImageUrl || body.endImageUrl || body.imageUrl;
  if (hasFrameImages && videoModel.id === 'kling-pro') {
    falEndpoint = 'fal-ai/kling-video/v3/pro/image-to-video';
  } else if (hasFrameImages && videoModel.id === 'kling-standard') {
    falEndpoint = 'fal-ai/kling-video/v3/standard/image-to-video';
  }

  console.log(`[Workflow Video] Submitting to fal.ai: ${falEndpoint}`, JSON.stringify(input, null, 2));

  // Submit to fal.ai queue and poll until completion
  const result = await falRunAndWait<Record<string, unknown>>({
    endpoint: falEndpoint,
    input,
    apiKey: falApiKey,
    pollInterval: 5000,
    maxWait: 600_000,
    onStatus: (status, logs) => {
      console.log(`[Workflow Video] fal.ai ${videoModel.id} status: ${status}`);
      if (logs?.length) {
        console.log(`[Workflow Video] logs:`, logs.map((l) => l.message).join('; '));
      }
    },
  });

  const videoUrl = extractVideoUrl(result, videoModel);
  if (!videoUrl) {
    console.error('[Workflow Video] No video URL in fal.ai response:', JSON.stringify(result, null, 2));
    throw new ApiError('Video generation completed but no video URL was returned', 500);
  }

  return { url: videoUrl, model: videoModel.label };
}

// ---------------------------------------------------------------------------
// PiAPI backend — Seedance 2 / Seedance 2 Fast
// ---------------------------------------------------------------------------

async function handlePiapiBackend(
  body: Record<string, unknown>,
  piapiKey: string,
  taskType: 'seedance-2' | 'seedance-2-fast',
  modelLabel: string,
) {
  const client = new PiApiClient(piapiKey);

  // Collect any user-supplied media references. The video config form may pass
  // either `imageUrl` (single) or `imageUrls` (array); accept both.
  const imageUrls: string[] = [];
  if (typeof body.imageUrl === 'string' && body.imageUrl) imageUrls.push(body.imageUrl);
  if (Array.isArray(body.imageUrls)) {
    for (const u of body.imageUrls as unknown[]) {
      if (typeof u === 'string' && u) imageUrls.push(u);
    }
  }
  if (typeof body.startImageUrl === 'string' && body.startImageUrl) imageUrls.push(body.startImageUrl);
  if (typeof body.endImageUrl === 'string' && body.endImageUrl) imageUrls.push(body.endImageUrl);

  const audioUrls = Array.isArray(body.audioUrls)
    ? (body.audioUrls as unknown[]).filter((u): u is string => typeof u === 'string' && !!u)
    : [];
  const videoUrls = Array.isArray(body.videoUrls)
    ? (body.videoUrls as unknown[]).filter((u): u is string => typeof u === 'string' && !!u)
    : [];

  const req = client.buildSeedanceRequest({
    taskType,
    prompt: body.prompt as string,
    duration: body.duration as number | undefined,
    aspectRatio: body.aspectRatio as string | undefined,
    imageUrls: imageUrls.length ? imageUrls : undefined,
    audioUrls: audioUrls.length ? audioUrls : undefined,
    videoUrls: videoUrls.length ? videoUrls : undefined,
  });

  console.log(`[Workflow Video] Using PiAPI backend: task_type=${taskType} mode=${req.input.mode} duration=${req.input.duration}`);

  const created = await client.createTask(req);
  if (created.code !== 200 || !created.data?.task_id) {
    throw new ApiError(`PiAPI task creation failed: ${created.message || 'unknown error'}`, 500);
  }

  const taskId = created.data.task_id;
  console.log(`[Workflow Video] PiAPI task created (submit-only): ${taskId}`);

  // Return immediately — client polls /api/video-status?taskId=piapi:<id>
  return NextResponse.json({
    taskId: `piapi:${taskId}`,
    status: 'pending',
    model: modelLabel,
  });
}

// ---------------------------------------------------------------------------
// Main handler — routes ALL models through Kie.ai, fal.ai as fallback
// ---------------------------------------------------------------------------

async function handlePost(request: AuthenticatedRequest) {
  // Feature gate: workflows
  const access = await checkFeatureAccess(request.supabase, request.workspaceId, 'workflows');
  if (!access.allowed) {
    return NextResponse.json({ error: access.upgradeMessage }, { status: 403 });
  }

  const body = await request.json();

  // `prompt` OR `shots` must be provided (multi-shot accepts either)
  const hasShots = Array.isArray(body.shots) && body.shots.length > 0;
  if (!body.prompt && !hasShots) {
    throw new ApiError('prompt or shots is required', 400);
  }
  if (!body.model) {
    throw new ApiError('model is required', 400);
  }

  // Look up model metadata
  const modelMeta = VIDEO_MODELS.find((m) => m.value === body.model);
  const userKeys = await getWorkspaceApiKeys(request.workspaceId);

  let result: { url: string; model: string };

  // ── fal.ai backend (Kling 3.0 Pro, Kling Standard, etc.) ──
  // Submit-only: return taskId immediately, client polls /api/video-status.
  // This avoids Vercel function timeout for long generations (Kling can take 5-10 min).
  if (modelMeta?.backend === 'fal') {
    const falResult = requireApiKey(userKeys, 'fal', 'fal.ai');
    if (!falResult.valid) {
      throw new ApiError(falResult.error, 400);
    }

    const videoModel = getFalVideoModel(body.model as string);
    if (!videoModel) {
      throw new ApiError(`Unknown fal.ai model: ${body.model}`, 400);
    }

    // When imageUrl is set but startImageUrl isn't, use imageUrl as the start frame.
    const effectiveStartImage = (body.startImageUrl as string | undefined) || (body.imageUrl as string | undefined);
    // Collect reference arrays for Seedance R2V
    const refImageUrls = Array.isArray(body.imageUrls)
      ? (body.imageUrls as unknown[]).filter((u): u is string => typeof u === 'string' && !!u)
      : [];
    const refVideoUrls = Array.isArray(body.videoUrls)
      ? (body.videoUrls as unknown[]).filter((u): u is string => typeof u === 'string' && !!u)
      : [];
    const refAudioUrls = Array.isArray(body.audioUrls)
      ? (body.audioUrls as unknown[]).filter((u): u is string => typeof u === 'string' && !!u)
      : [];

    // Include upstream imageUrl in reference arrays (e.g. MEDIA → Video Gen source_media)
    const upstreamImageUrl = body.imageUrl as string | undefined;
    if (upstreamImageUrl && !refImageUrls.includes(upstreamImageUrl)) {
      refImageUrls.unshift(upstreamImageUrl);
    }

    // Auto-switch endpoint when media is connected
    let falEndpoint = videoModel.falEndpoint;
    let effectiveModel = videoModel;
    const hasFrameImages = body.startImageUrl || body.endImageUrl || body.imageUrl;

    // Seedance T2V → R2V when images/media are connected
    const isSeedanceT2V = videoModel.id === 'seedance-2' || videoModel.id === 'seedance-2-fast';
    const isSeedanceI2V = videoModel.id === 'seedance-2-i2v' || videoModel.id === 'seedance-2-i2v-fast';
    if (isSeedanceT2V && refImageUrls.length > 0) {
      const r2vId = videoModel.id === 'seedance-2' ? 'seedance-2-ref' : 'seedance-2-ref-fast';
      const r2vModel = getFalVideoModel(r2vId);
      if (r2vModel) {
        effectiveModel = r2vModel;
        falEndpoint = r2vModel.falEndpoint;
        console.log(`[Workflow Video] Auto-switched ${videoModel.id} → ${r2vId} (image reference connected)`);
      }
    }
    // Seedance I2V → R2V when source_media is wired but no explicit start/end frame
    // (fal.ai's seedance-2.0 I2V endpoint has been unreliable; R2V is the safer path)
    // Both I2V variants route to standard R2V (confirmed working) — R2V-fast has been flaky.
    else if (isSeedanceI2V && body.imageUrl && !body.startImageUrl && !body.endImageUrl) {
      const r2vId = 'seedance-2-ref';
      const r2vModel = getFalVideoModel(r2vId);
      if (r2vModel) {
        effectiveModel = r2vModel;
        falEndpoint = r2vModel.falEndpoint;
        if (!refImageUrls.includes(body.imageUrl as string)) {
          refImageUrls.unshift(body.imageUrl as string);
        }
        console.log(`[Workflow Video] Auto-switched ${videoModel.id} → ${r2vId} (source media connected, no explicit frames)`);
      }
    }
    // Kling T2V → I2V when frame images are provided
    else if (hasFrameImages && videoModel.id === 'kling-pro') {
      falEndpoint = 'fal-ai/kling-video/v3/pro/image-to-video';
    } else if (hasFrameImages && videoModel.id === 'kling-standard') {
      falEndpoint = 'fal-ai/kling-video/v3/standard/image-to-video';
    }

    // Kling 3.0 multi-shot / elements passthrough
    const rawShots = Array.isArray(body.shots) ? (body.shots as unknown[]) : [];
    const shots = rawShots
      .map((s) => {
        if (!s || typeof s !== 'object') return null;
        const obj = s as Record<string, unknown>;
        const p = typeof obj.prompt === 'string' ? obj.prompt : '';
        const d = typeof obj.duration === 'number' ? obj.duration : Number(obj.duration);
        if (!p || !Number.isFinite(d)) return null;
        return { prompt: p, duration: d };
      })
      .filter((s): s is { prompt: string; duration: number } => s !== null);
    const rawElements = Array.isArray(body.elements) ? (body.elements as unknown[]) : [];
    const elements = rawElements
      .map((e) => {
        if (!e || typeof e !== 'object') return null;
        const obj = e as Record<string, unknown>;
        const urls = Array.isArray(obj.imageUrls)
          ? (obj.imageUrls as unknown[]).filter((u): u is string => typeof u === 'string' && !!u)
          : [];
        if (urls.length === 0) return null;
        const label = typeof obj.label === 'string' ? obj.label : undefined;
        return { imageUrls: urls, label };
      })
      .filter((e): e is { imageUrls: string[]; label: string | undefined } => e !== null);
    const rawVoiceIds = Array.isArray(body.voiceIds) ? (body.voiceIds as unknown[]) : [];
    const voiceIds = rawVoiceIds
      .map((v) => {
        if (!v || typeof v !== 'object') return null;
        const obj = v as Record<string, unknown>;
        const id = typeof obj.id === 'string' ? obj.id : '';
        const label = typeof obj.label === 'string' ? obj.label : '';
        if (!id) return null;
        return { id, label };
      })
      .filter((v): v is { id: string; label: string } => v !== null);

    const input = buildFalVideoInput(effectiveModel, {
      prompt: (body.prompt as string) || '',
      duration: body.duration as number | undefined,
      aspectRatio: body.aspectRatio as string | undefined,
      imageUrl: body.imageUrl as string | undefined,
      generateAudio: body.generateAudio as boolean | undefined,
      startImageUrl: effectiveStartImage,
      endImageUrl: body.endImageUrl as string | undefined,
      imageUrls: refImageUrls.length ? refImageUrls : undefined,
      videoUrls: refVideoUrls.length ? refVideoUrls : undefined,
      audioUrls: refAudioUrls.length ? refAudioUrls : undefined,
      negativePrompt: typeof body.negativePrompt === 'string' ? body.negativePrompt : undefined,
      voiceIds: voiceIds.length ? voiceIds : undefined,
      shots: shots.length ? shots : undefined,
      shotType: body.shotType === 'intelligent' ? 'intelligent' : body.shotType === 'customize' ? 'customize' : undefined,
      elements: elements.length ? elements : undefined,
    });

    console.log(`[Workflow Video] fal.ai submit-only: ${falEndpoint}`, JSON.stringify(input, null, 2));

    const queue = await falQueueSubmit({
      endpoint: falEndpoint,
      input,
      apiKey: falResult.key,
    });

    // Encode the fal queue response (status_url, response_url) into the taskId.
    // The constructed URL pattern (queue.fal.run/<endpoint>/requests/<id>/status) returns
    // 405 for some fal endpoints — the canonical URLs from the submit response must be used.
    const falPayload = Buffer.from(JSON.stringify({
      e: falEndpoint,
      r: queue.request_id,
      s: queue.status_url,
      u: queue.response_url,
    })).toString('base64url');
    const taskId = `fal:${falPayload}`;
    console.log(`[Workflow Video] fal.ai queued: requestId=${queue.request_id}`);

    return NextResponse.json({
      taskId,
      status: 'pending',
      model: videoModel.label,
    });
  }

  // ── PiAPI backend (legacy Seedance, submit-only) ──
  if (modelMeta?.backend === 'piapi') {
    const piapiResult = requireApiKey(userKeys, 'piapi', 'PiAPI');
    if (!piapiResult.valid) {
      throw new ApiError(piapiResult.error, 400);
    }
    if (!modelMeta.piapiTaskType) {
      throw new ApiError(`PiAPI model ${body.model} is missing piapiTaskType metadata`, 500);
    }

    return handlePiapiBackend(body, piapiResult.key, modelMeta.piapiTaskType, modelMeta.label);
  }

  // Validate API keys BEFORE deducting credits
  const kieModelId = modelMeta?.kieModelId || body.model;
  const kieResult = requireApiKey(userKeys, 'kie', 'Kie.ai');
  const falResult = requireApiKey(userKeys, 'fal', 'fal.ai');

  if (!kieResult.valid && !falResult.valid) {
    throw new ApiError(
      'Video generation requires a Kie.ai API key. Add your key in Settings → API Keys.',
      400,
    );
  }

  // Primary: try Kie.ai for ALL models
  if (kieResult.valid) {
    try {
      console.log(`[Workflow Video] Primary backend: Kie.ai for model=${body.model} (kieModelId=${kieModelId})`);
      result = await handleKieBackend(body, kieResult.key, kieModelId);
    } catch (kieError) {
      // Kie.ai failed — try fal.ai as fallback if user has a key
      const falModel = getFalVideoModel(body.model as string);

      if (falResult.valid && falModel) {
        console.warn(
          `[Workflow Video] Kie.ai failed, falling back to fal.ai: ${kieError instanceof Error ? kieError.message : kieError}`,
        );
        try {
          result = await handleFalBackend(body, falResult.key);
        } catch (falError) {
          // Both backends failed — refund credits and throw the original Kie error
          console.error(`[Workflow Video] fal.ai fallback also failed: ${falError instanceof Error ? falError.message : falError}`);
throw kieError;
        }
      } else {
        // No fal.ai fallback available — refund credits and throw the Kie error
throw kieError;
      }
    }
  } else if (falResult.valid) {
    // No Kie.ai key — try fal.ai directly as last resort
    console.log(`[Workflow Video] No Kie.ai key, using fal.ai directly for model=${body.model}`);
    try {
      result = await handleFalBackend(body, falResult.key);
    } catch (falError) {
throw falError;
    }
  } else {
    // This should be unreachable due to the guard above, but satisfies TypeScript
    throw new ApiError(
      'Video generation requires a Kie.ai API key. Add your key in Settings → API Keys.',
      400,
    );
  }

  console.log(`[Workflow Video] Complete: ${result.url}`);

  return NextResponse.json({
    url: result.url,
    status: 'completed',
    model: result.model,
  });
}

export const POST = protectedApi(handlePost, 'default');
