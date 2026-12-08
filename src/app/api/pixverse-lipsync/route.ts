import { NextResponse } from "next/server";
import { protectedApi, validateBody, ApiError } from "@/lib/api-utils";
import { AuthenticatedRequest } from "@/lib/api-auth";
import { getUserApiKeysFromDB, requireApiKey } from "@/lib/api-keys";
import { z } from "zod";

export const maxDuration = 300; // 5 minutes

const pixverseLipsyncSchema = z.object({
  videoUrl: z.string().url(),
  audioUrl: z.string().url(),
  duration: z.number().min(1).max(600).optional(),
});

interface FalQueueResponse {
  request_id: string;
  status: string;
  status_url?: string;
  response_url?: string;
}

async function handlePost(request: AuthenticatedRequest) {
  const body = await validateBody(request, pixverseLipsyncSchema);
  const { videoUrl, audioUrl } = body;

  // Get user's FAL API key
  const userKeys = await getUserApiKeysFromDB(request.userId);
  const falResult = requireApiKey(userKeys, "fal", "FAL.ai");

  if (!falResult.valid) {
    throw new ApiError(falResult.error, 400);
  }

  // Deduct credits before API call (auto-refund on failure)
    {
    const endpoint = "fal-ai/pixverse/lipsync";

    const requestBody = {
      video_url: videoUrl,
      audio_url: audioUrl,
    };

    console.log(`[PixVerseLipsync] Submitting to FAL queue: ${endpoint}`, {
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
      console.error("[PixVerseLipsync] FAL submit error:", errorText);
      throw new ApiError(`FAL API error: ${submitResponse.status} - ${errorText}`, submitResponse.status);
    }

    const queueData: FalQueueResponse = await submitResponse.json();
    console.log(`[PixVerseLipsync] Job queued: ${queueData.request_id}`, {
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
