import { NextResponse } from "next/server";
import { protectedApi, validateBody, ApiError } from "@/lib/api-utils";
import { AuthenticatedRequest } from "@/lib/api-auth";
import { getUserApiKeysFromDB, requireApiKey } from "@/lib/api-keys";
import { z } from "zod";

export const maxDuration = 300;

const videoSwapSchema = z.object({
  imageUrl: z.string().url(),         // Avatar face image
  videoUrl: z.string().url(),         // Reference video (motion source)
  thumbnailUrl: z.string().url().optional(), // Video thumbnail/first frame (scene reference)
  characterOrientation: z.enum(["image", "video"]).default("video"),
  keepOriginalSound: z.boolean().default(true),
});

async function handlePost(request: AuthenticatedRequest) {
  const body = await validateBody(request, videoSwapSchema);
  const { imageUrl, videoUrl, thumbnailUrl, characterOrientation, keepOriginalSound } = body;

  // Get user's FAL API key
  const userKeys = await getUserApiKeysFromDB(request.userId);
  const falResult = requireApiKey(userKeys, "fal", "FAL.ai");

  if (!falResult.valid) {
    throw new ApiError(falResult.error, 400);
  }

  const endpoint = "fal-ai/kling-video/v3/standard/motion-control";

  // Key insight: image_url sets the scene/background, elements set the face identity
  // Use the video thumbnail as scene reference, avatar goes into elements for face binding
  const sceneImageUrl = thumbnailUrl || imageUrl;

  const requestBody: Record<string, unknown> = {
    image_url: sceneImageUrl,
    video_url: videoUrl,
    character_orientation: characterOrientation,
    keep_original_sound: keepOriginalSound,
  };

  // Element binding (facial consistency) is only supported with 'video' orientation
  if (characterOrientation === "video") {
    requestBody.elements = [
      {
        frontal_image_url: imageUrl,
        reference_image_urls: [imageUrl],
      },
    ];
  }

  // Deduct credits
    {
    console.log(`[VideoSwap] Submitting to FAL queue: ${endpoint}`, JSON.stringify(requestBody, null, 2).substring(0, 800));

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
      console.error("[VideoSwap] FAL submit error:", errorText);
      throw new ApiError(`FAL API error: ${submitResponse.status} - ${errorText}`, submitResponse.status);
    }

    const queueData = await submitResponse.json();
    console.log(`[VideoSwap] Full FAL queue response:`, JSON.stringify(queueData));

    return NextResponse.json({
      success: true,
      requestId: queueData.request_id,
      status: "queued",
      falResponse: queueData, // pass full response for debugging
    });
  }
}

export const POST = protectedApi(handlePost, "videoGeneration", "video");
