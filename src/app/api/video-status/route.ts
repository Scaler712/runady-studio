import { NextResponse } from 'next/server';
import { KieAiClient, extractVideoUrls, type ApiEndpoint } from '@/lib/kie-ai';
import { PiApiClient } from '@/lib/piapi';
import { falQueueStatus, falQueueResult, type FalModelDef } from '@/lib/fal-client';
import { protectedApi, ApiError } from '@/lib/api-utils';
import { AuthenticatedRequest } from '@/lib/api-auth';
import { getUserApiKeysFromDB, requireApiKey } from '@/lib/api-keys';

// Mock video URLs for testing (only in development)
const MOCK_VIDEO_URLS = [
  'https://file.aiquickdraw.com/custom-page/akr/section-images/sample-video.mp4',
];

async function handleGet(request: AuthenticatedRequest) {
  const { searchParams } = new URL(request.url);
  const taskId = searchParams.get('taskId');
  const apiEndpoint = searchParams.get('apiEndpoint') as ApiEndpoint | null;

  if (!taskId) {
    throw new ApiError('taskId is required', 400);
  }

  // Handle mock tasks - only in development
  if (taskId.startsWith('mock_') && process.env.NODE_ENV === 'development') {
    const mockCreatedAt = parseInt(taskId.split('_')[1]) || Date.now();
    const elapsed = Date.now() - mockCreatedAt;

    // Simulate 10-second generation time
    if (elapsed < 10000) {
      const progress = Math.min(95, Math.floor((elapsed / 10000) * 100));
      return NextResponse.json({
        taskId,
        status: 'waiting',
        progress,
        videoUrls: [],
        message: 'Mock generation in progress...',
        isMock: true,
      });
    }

    // After 10 seconds, return success with mock video
    return NextResponse.json({
      taskId,
      status: 'success',
      progress: 100,
      videoUrls: MOCK_VIDEO_URLS,
      videoUrl: MOCK_VIDEO_URLS[0],
      message: 'Mock generation complete',
      isMock: true,
    });
  }

  // Reject mock tasks in production
  if (taskId.startsWith('mock_')) {
    throw new ApiError('Invalid task ID', 400);
  }

  const userKeys = await getUserApiKeysFromDB(request.userId);

  // ── PiAPI tasks (Seedance 2 / 2 Fast) ────────────────────
  // /api/video-gen returns these with a 'piapi:' prefix so we can route them.
  if (taskId.startsWith('piapi:')) {
    const piapiTaskId = taskId.slice('piapi:'.length);
    const piapiResult = requireApiKey(userKeys, 'piapi', 'PiAPI');
    if (!piapiResult.valid) {
      throw new ApiError(piapiResult.error, 400);
    }

    const piapiClient = new PiApiClient(piapiResult.key);
    let res;
    try {
      res = await piapiClient.getTask(piapiTaskId);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      const isAuthError = message.includes('401') || message.toLowerCase().includes('invalid api key');
      if (isAuthError) {
        return NextResponse.json(
          { error: 'PiAPI authentication failed', taskId, status: 'fail', progress: 0, videoUrls: [] },
          { status: 503 },
        );
      }
      throw err;
    }

    const status = res.data.status;
    // Map PiAPI status → the shape the /generate page expects
    let normalizedStatus: 'waiting' | 'success' | 'fail';
    let progress = 0;
    if (status === 'Completed') {
      normalizedStatus = 'success';
      progress = 100;
    } else if (status === 'Failed') {
      normalizedStatus = 'fail';
      progress = 0;
    } else {
      normalizedStatus = 'waiting';
      // Estimate progress from elapsed time
      const startedAt = res.data.meta?.created_at ? new Date(res.data.meta.created_at).getTime() : Date.now();
      const elapsed = Date.now() - startedAt;
      const estimatedTime = 120000; // 2 min estimate
      progress = Math.min(95, Math.floor((elapsed / estimatedTime) * 100));
    }

    const videoUrl = PiApiClient.extractVideoUrl(res) || undefined;
    const videoUrls = videoUrl ? [videoUrl] : [];

    return NextResponse.json({
      taskId,
      status: normalizedStatus,
      progress,
      videoUrls,
      videoUrl,
      model: res.data.task_type,
      error: res.data.error?.message,
      errorCode: res.data.error?.code ? String(res.data.error.code) : undefined,
      createdAt: res.data.meta?.created_at ? new Date(res.data.meta.created_at).getTime() : undefined,
      completedAt: res.data.meta?.ended_at ? new Date(res.data.meta.ended_at).getTime() : undefined,
    });
  }

  // ── fal.ai tasks (Kling 3.0 Pro, etc.) ────────────────────
  // Two formats:
  //   New (workflow): fal:<base64url-json{e,r,s,u}> — contains canonical status_url/response_url
  //   Old (/generate): fal:<endpoint>:<request_id> — uses constructed URLs (may 405 on some endpoints)
  if (taskId.startsWith('fal:')) {
    const payload = taskId.slice('fal:'.length);

    let statusTarget: string;
    let responseTarget: string;
    let requestId: string;
    let falEndpoint: string;

    // Try to decode as base64url JSON first (new format from workflow submit)
    try {
      const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString());
      falEndpoint = decoded.e;
      requestId = decoded.r;
      statusTarget = decoded.s;    // canonical status_url from fal submit response
      responseTarget = decoded.u;  // canonical response_url from fal submit response
    } catch {
      // Fallback: old format fal:<endpoint>:<requestId>
      const lastColon = payload.lastIndexOf(':');
      if (lastColon === -1) {
        throw new ApiError('Invalid fal task ID format', 400);
      }
      falEndpoint = payload.slice(0, lastColon);
      requestId = payload.slice(lastColon + 1);
      statusTarget = falEndpoint;
      responseTarget = falEndpoint;
    }

    const falResult = requireApiKey(userKeys, 'fal', 'fal.ai');
    if (!falResult.valid) {
      throw new ApiError(falResult.error, 400);
    }

    try {
      // Use canonical URLs (status_url / response_url) to avoid 405 on constructed paths
      const status = await falQueueStatus(statusTarget, requestId, falResult.key);

      if (status.status === 'COMPLETED') {
        const result = await falQueueResult<Record<string, unknown>>(responseTarget, requestId, falResult.key);
        // Extract video URL — fal Kling models use video.url
        const videoUrl = (result.video as { url?: string })?.url;
        const videoUrls = videoUrl ? [videoUrl] : [];

        return NextResponse.json({
          taskId,
          status: 'success',
          progress: 100,
          videoUrls,
          videoUrl,
          model: falEndpoint,
        });
      }

      if (status.status === 'FAILED') {
        // Try to fetch the response endpoint to extract the actual error message
        // (content filter rejections, validation errors, etc.) — fal.ai returns
        // these details in the result payload even for failed jobs.
        let errorMsg = 'fal.ai generation failed';
        try {
          await falQueueResult(responseTarget, requestId, falResult.key);
        } catch (resultErr) {
          const rawMsg = resultErr instanceof Error ? resultErr.message : '';
          // falQueueResult throws "fal.ai result fetch failed (<code>): <body>"
          const jsonMatch = rawMsg.match(/\{[\s\S]*\}/);
          if (jsonMatch) {
            try {
              const parsed = JSON.parse(jsonMatch[0]);
              if (typeof parsed.detail === 'string') {
                errorMsg = parsed.detail;
              } else if (Array.isArray(parsed.detail) && parsed.detail[0]?.msg) {
                errorMsg = parsed.detail.map((d: { msg?: string }) => d.msg).filter(Boolean).join('; ');
              } else if (parsed.detail) {
                errorMsg = JSON.stringify(parsed.detail);
              } else if (typeof parsed.message === 'string') {
                errorMsg = parsed.message;
              }
            } catch { /* fall through */ }
          } else if (rawMsg) {
            errorMsg = rawMsg;
          }
        }
        // Append last log line if available and not already included
        const lastLog = status.logs?.[status.logs.length - 1]?.message;
        if (lastLog && !errorMsg.includes(lastLog)) {
          errorMsg = `${errorMsg} — ${lastLog}`;
        }
        return NextResponse.json({
          taskId,
          status: 'fail',
          progress: 0,
          videoUrls: [],
          error: errorMsg,
        });
      }

      // Still in progress
      return NextResponse.json({
        taskId,
        status: 'waiting',
        progress: status.status === 'IN_PROGRESS' ? 50 : 10,
        videoUrls: [],
        model: falEndpoint,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      if (message.includes('401') || message.toLowerCase().includes('invalid api key')) {
        return NextResponse.json(
          { error: 'fal.ai authentication failed', taskId, status: 'fail', progress: 0, videoUrls: [] },
          { status: 503 },
        );
      }
      // 4xx from fal status OR result endpoint ≠ transient. Means the job was
      // rejected (content filter 422, validation 400, etc.). Surface as fail so
      // the client stops polling immediately instead of burning the 15-min budget.
      const match = message.match(/(?:status check|result fetch) failed \((\d+)\): ([\s\S]*)/);
      if (match) {
        const code = parseInt(match[1], 10);
        if (code >= 400 && code < 500) {
          let errorMsg = match[2];
          const jsonMatch = errorMsg.match(/\{[\s\S]*\}/);
          if (jsonMatch) {
            try {
              const parsed = JSON.parse(jsonMatch[0]);
              if (typeof parsed.detail === 'string') {
                errorMsg = parsed.detail;
              } else if (Array.isArray(parsed.detail) && parsed.detail[0]?.msg) {
                errorMsg = parsed.detail.map((d: { msg?: string }) => d.msg).filter(Boolean).join('; ');
              } else if (parsed.detail) {
                errorMsg = JSON.stringify(parsed.detail);
              } else if (typeof parsed.message === 'string') {
                errorMsg = parsed.message;
              }
            } catch { /* keep raw text */ }
          }
          return NextResponse.json({
            taskId,
            status: 'fail',
            progress: 0,
            videoUrls: [],
            error: errorMsg,
          });
        }
      }
      throw err;
    }
  }

  // ── Kie.ai tasks (everything else) ───────────────────────
  const kieResult = requireApiKey(userKeys, 'kie', 'Kie.ai');

  if (!kieResult.valid) {
    throw new ApiError(kieResult.error, 400);
  }

  // Create per-request client with user's key
  const client = new KieAiClient(kieResult.key);

  // Get real status from Kie.ai
  let status;
  try {
    status = await client.getVideoStatus(taskId, apiEndpoint || undefined);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    const isAuthError = message.toLowerCase().includes('invalid api key') || message.includes('401');

    if (isAuthError) {
      return NextResponse.json(
        {
          error: 'Video service authentication failed',
          taskId,
          status: 'fail',
          progress: 0,
          videoUrls: [],
        },
        { status: 503 }
      );
    }

    throw err;
  }

  // Extract video URLs if available
  const videoUrls = extractVideoUrls(status.data.resultJson);

  // Calculate progress based on state
  let progress = 0;
  if (status.data.state === 'success') {
    progress = 100;
  } else if (status.data.state === 'fail') {
    progress = 0;
  } else {
    // Estimate progress based on time elapsed
    const elapsed = Date.now() - status.data.createTime;
    const estimatedTime = 120000; // 2 minutes estimated
    progress = Math.min(95, Math.floor((elapsed / estimatedTime) * 100));
  }

  return NextResponse.json({
    taskId: status.data.taskId,
    status: status.data.state,
    progress,
    videoUrls,
    videoUrl: videoUrls[0] || undefined,
    model: status.data.model,
    error: status.data.failMsg,
    errorCode: status.data.failCode,
    createdAt: status.data.createTime,
    completedAt: status.data.completeTime,
    processingTime: status.data.costTime,
  });
}

export const GET = protectedApi(handleGet, 'default');
