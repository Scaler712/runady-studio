import { NextResponse } from "next/server";
import { protectedApi, validateBody, ApiError } from "@/lib/api-utils";
import { AuthenticatedRequest } from "@/lib/api-auth";
import { getUserApiKeysFromDB, requireApiKey } from "@/lib/api-keys";
import { z } from "zod";

export const maxDuration = 300; // 5 minutes

const syncLipsyncSchema = z.object({
  videoUrl: z.string().url(),
  audioUrl: z.string().url(),
  model: z.enum(["lipsync-2", "lipsync-2-pro"]).default("lipsync-2"),
  syncMode: z.enum(["cut_off", "loop", "bounce", "silence", "remap"]).default("cut_off"),
  duration: z.number().min(1).max(600).optional(),
});

interface FalQueueResponse {
  request_id: string;
  status: string;
  status_url?: string;
  response_url?: string;
}

async function handlePost(request: AuthenticatedRequest) {
  const body = await validateBody(request, syncLipsyncSchema);
  const { videoUrl, audioUrl, model, syncMode } = body;

  // Get user's FAL API key
  const userKeys = await getUserApiKeysFromDB(request.userId);
  const falResult = requireApiKey(userKeys, "fal", "FAL.ai");

  if (!falResult.valid) {
    throw new ApiError(falResult.error, 400);
  }

  // Deduct credits before API call (auto-refund on failure)
  const pricingModel = model === "lipsync-2-pro" ? "sync-2.0-pro" : "sync-2.0";
    {
    const endpoint = "fal-ai/sync-lipsync/v2";

    const requestBody = {
      model,
      video_url: videoUrl,
      audio_url: audioUrl,
      sync_mode: syncMode,
    };

    console.log(`[SyncLipsync] Submitting to FAL queue: ${endpoint}`, {
      model,
      syncMode,
      videoUrl: videoUrl.substring(0, 50) + "...",
      audioUrl: audioUrl.substring(0, 50) + "...",
    });

    const submitResponse = await fetch(`https://queue.fal.run/${endpoint}`, {
      method: "POST",
      headers: {
        Authorization: `Key ${falResult.key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(requestBody),
    });

    if (!submitResponse.ok) {
      const errorText = await submitResponse.text();
      console.error("[SyncLipsync] FAL submit error:", errorText);
      throw new ApiError(`FAL API error: ${submitResponse.status} - ${errorText}`, submitResponse.status);
    }

    const queueData: FalQueueResponse = await submitResponse.json();
    console.log(`[SyncLipsync] Full FAL queue response:`, JSON.stringify(queueData));
    console.log(`[SyncLipsync] Job queued: ${queueData.request_id}`, {
      status_url: queueData.status_url,
      response_url: queueData.response_url,
    });

    return NextResponse.json({
      success: true,
      requestId: queueData.request_id,
      statusUrl: queueData.status_url || null,
      responseUrl: queueData.response_url || null,
      status: "queued",
    });
  }
}

export const POST = protectedApi(handlePost, "videoGeneration", "video");
