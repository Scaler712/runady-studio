import { NextResponse } from "next/server";
import { KieAiClient, VIDEO_MODELS } from "@/lib/kie-ai";
import { PiApiClient } from "@/lib/piapi";
import { getFalVideoModel, buildFalVideoInput, falQueueSubmit } from "@/lib/fal-client";
import { protectedApi, validateBody, ApiError } from "@/lib/api-utils";
import { generateVideoGenSchema } from "@/lib/validations";
import { AuthenticatedRequest } from "@/lib/api-auth";
import { getUserApiKeysFromDB, requireApiKey } from "@/lib/api-keys";

async function handler(request: AuthenticatedRequest) {
  const body = await validateBody(request, generateVideoGenSchema);
  const { prompt, modelId, duration, aspectRatio, quality, resolution, imageUrls, mode, sound, promptOptimizer, fixedLens, generateAudio } = body;

  // Get user's API keys from database
  const userKeys = await getUserApiKeysFromDB(request.userId);

  // Find model first so we can route by backend
  const model = VIDEO_MODELS.find((m) => m.id === modelId || m.paramModel === modelId);
  if (!model) {
    throw new ApiError(`Unknown model: ${modelId}`, 400);
  }

  // ── PiAPI backend (Seedance 2 / 2 Fast) ──────────────────
  if (model.apiEndpoint === 'piapi') {
    const piapiResult = requireApiKey(userKeys, "piapi", "PiAPI");
    if (!piapiResult.valid) {
      throw new ApiError(piapiResult.error, 400);
    }

    const piapiTaskType: 'seedance-2' | 'seedance-2-fast' =
      model.id === 'seedance-2-fast' ? 'seedance-2-fast' : 'seedance-2';

    const piapiClient = new PiApiClient(piapiResult.key);
    const req = piapiClient.buildSeedanceRequest({
      taskType: piapiTaskType,
      prompt,
      duration: duration || model.defaultDuration,
      aspectRatio: aspectRatio,
      imageUrls: imageUrls && imageUrls.length ? imageUrls : undefined,
    });

    console.log('[video-gen] PiAPI dispatch:', { task_type: piapiTaskType, mode: req.input.mode, duration: req.input.duration });

    const created = await piapiClient.createTask(req);
    if (created.code !== 200 || !created.data?.task_id) {
      throw new ApiError(`PiAPI task creation failed: ${created.message || 'unknown error'}`, 500);
    }

    return NextResponse.json({
      success: true,
      // Prefix the taskId so /api/video-status knows to poll PiAPI instead of Kie
      taskId: `piapi:${created.data.task_id}`,
      model: model.paramModel,
      modelName: model.name,
      modelId: model.id,
      apiEndpoint: 'piapi',
      estimatedDuration: duration || model.defaultDuration,
    });
  }

  // ── fal.ai backend (Kling 3.0 Pro, etc.) ─────────────────
  if (model.apiEndpoint === 'fal') {
    const falResult = requireApiKey(userKeys, "fal", "fal.ai");
    if (!falResult.valid) {
      throw new ApiError(falResult.error, 400);
    }

    // Look up the fal model def — paramModel maps to the fal-client model ID
    const falModel = getFalVideoModel(model.paramModel);
    if (!falModel) {
      throw new ApiError(`No fal.ai model definition for ${model.paramModel}`, 500);
    }

    // Switch to I2V endpoint when images are provided
    let falEndpoint = falModel.falEndpoint;
    const hasImages = imageUrls?.length;
    if (hasImages && model.paramModel === 'kling-pro') {
      falEndpoint = 'fal-ai/kling-video/v3/pro/image-to-video';
    } else if (hasImages && model.paramModel === 'kling-standard') {
      falEndpoint = 'fal-ai/kling-video/v3/standard/image-to-video';
    }

    const falInput = buildFalVideoInput(falModel, {
      prompt,
      duration: duration || falModel.defaultDuration,
      aspectRatio: aspectRatio || falModel.defaultAspectRatio,
      imageUrl: imageUrls?.[0],
      generateAudio,
      startImageUrl: imageUrls?.[0],
      endImageUrl: imageUrls?.[1],
    });

    console.log('[video-gen] fal.ai dispatch:', { endpoint: falEndpoint, model: model.paramModel });

    const queue = await falQueueSubmit({
      endpoint: falEndpoint,
      input: falInput,
      apiKey: falResult.key,
    });

    // Encode canonical URLs from fal submit response to avoid 405 on constructed status URLs
    const falPayload = Buffer.from(JSON.stringify({
      e: falEndpoint,
      r: queue.request_id,
      s: queue.status_url,
      u: queue.response_url,
    })).toString('base64url');

    return NextResponse.json({
      success: true,
      taskId: `fal:${falPayload}`,
      model: model.paramModel,
      modelName: model.name,
      modelId: model.id,
      apiEndpoint: 'fal',
      estimatedDuration: duration || model.defaultDuration,
    });
  }

  // ── Kie.ai backend (everything else) ─────────────────────
  const kieKeyResult = requireApiKey(userKeys, "kie", "Kie.ai");

  if (!kieKeyResult.valid) {
    throw new ApiError(kieKeyResult.error, 400);
  }

  const kieAiClient = new KieAiClient(kieKeyResult.key);

  console.log('[video-gen] Using model:', model.id, model.paramModel, 'endpoint:', model.apiEndpoint);

  // Use the client's buildRequest which handles all per-model param differences
  const videoRequest = kieAiClient.buildRequest({
    modelId: model.id,
    prompt,
    aspectRatio: aspectRatio || model.aspectRatios[0],
    duration: duration || model.defaultDuration,
    quality: quality as 'standard' | 'high' | '720p' | '1080p' | undefined,
    removeWatermark: true,
    imageUrls,
    mode,
    sound,
    resolution,
    promptOptimizer,
    fixedLens,
    generateAudio,
  });

  console.log('[video-gen] Request:', {
    model: videoRequest.model,
    endpoint: model.apiEndpoint,
    promptLength: prompt.length,
    promptPreview: prompt.substring(0, 200) + '...',
  });

  // Deduct credits before making the API call
    {
    const response = await kieAiClient.createVideoGeneration(videoRequest);

    return NextResponse.json({
      success: true,
      taskId: response.data.taskId,
      model: model.paramModel,
      modelName: model.name,
      modelId: model.id,
      apiEndpoint: model.apiEndpoint,
      estimatedDuration: duration || model.defaultDuration,
    });
  }
}

export const POST = protectedApi(handler, "videoGeneration");
