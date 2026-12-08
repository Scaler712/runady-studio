import { NextResponse } from "next/server";
import { protectedApi, validateBody, ApiError } from "@/lib/api-utils";
import { AuthenticatedRequest } from "@/lib/api-auth";
import { getUserApiKeysFromDB, requireApiKey } from "@/lib/api-keys";
import { z } from "zod";

export const maxDuration = 300; // 5 minutes for motion control

const cloneVideoSchema = z.object({
  imageUrl: z.string().url(),
  videoUrl: z.string().url(),
  prompt: z.string().optional(),
  characterOrientation: z.enum(["image", "video"]).default("image"),
  keepOriginalSound: z.boolean().default(true),
});

interface FalQueueResponse {
  request_id: string;
  status: string;
}

async function handlePost(request: AuthenticatedRequest) {
  const body = await validateBody(request, cloneVideoSchema);
  const { imageUrl, videoUrl, prompt, characterOrientation, keepOriginalSound } = body;

  // Get user's FAL API key
  const userKeys = await getUserApiKeysFromDB(request.userId);
  const falResult = requireApiKey(userKeys, "fal", "FAL.ai");

  if (!falResult.valid) {
    throw new ApiError(falResult.error, 400);
  }

  const endpoint = "fal-ai/kling-video/v2.6/pro/motion-control";

  const requestBody: Record<string, unknown> = {
    image_url: imageUrl,
    video_url: videoUrl,
    character_orientation: characterOrientation,
    keep_original_sound: keepOriginalSound,
  };

  if (prompt) {
    requestBody.prompt = prompt;
  }

  // Deduct credits before making the API call
    {
    console.log(`[CloneVideo] Submitting to FAL queue: ${endpoint}`, {
      characterOrientation,
      imageUrl: imageUrl.substring(0, 50) + "...",
      videoUrl: videoUrl.substring(0, 50) + "...",
    });

    // Submit to FAL queue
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
      console.error("[CloneVideo] FAL submit error:", errorText);
      throw new ApiError(`FAL API error: ${submitResponse.status} - ${errorText}`, submitResponse.status);
    }

    const queueData: FalQueueResponse = await submitResponse.json();
    console.log(`[CloneVideo] Job queued: ${queueData.request_id}`);

    return NextResponse.json({
      success: true,
      requestId: queueData.request_id,
      status: "queued",
    });
  }
}

export const POST = protectedApi(handlePost, "videoGeneration", "video");
