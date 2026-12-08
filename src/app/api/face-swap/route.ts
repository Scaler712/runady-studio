import { NextResponse } from "next/server";
import { protectedApi, validateBody, ApiError } from "@/lib/api-utils";
import { AuthenticatedRequest } from "@/lib/api-auth";
import { getUserApiKeysFromDB, requireApiKey } from "@/lib/api-keys";
import { z } from "zod";

export const maxDuration = 300; // 5 minutes for long-running requests

const faceSwapSchema = z.object({
  sourceFaceUrl: z.string().url(),
  targetUrl: z.string().url(),
  targetType: z.enum(["image", "video"]).default("image"),
  enhanceFace: z.boolean().optional().default(true),
});

interface FalQueueResponse {
  request_id: string;
  status: string;
}

async function handlePost(request: AuthenticatedRequest) {
  const body = await validateBody(request, faceSwapSchema);
  const { sourceFaceUrl, targetUrl, targetType, enhanceFace } = body;

  // Get user's FAL API key
  const userKeys = await getUserApiKeysFromDB(request.userId);
  const falResult = requireApiKey(userKeys, "fal", "FAL.ai");

  if (!falResult.valid) {
    throw new ApiError(falResult.error, 400);
  }

  // Choose endpoint based on target type
  const endpoint = targetType === "video"
    ? "half-moon-ai/ai-face-swap/faceswapvideo"
    : "half-moon-ai/ai-face-swap/faceswapimage";

  // Build request body based on target type
  const requestBody = targetType === "video"
    ? {
        source_face_url: sourceFaceUrl,
        target_video_url: targetUrl,
        enable_occlusion_prevention: enhanceFace,
      }
    : {
        source_face_url: sourceFaceUrl,
        target_image_url: targetUrl,
        enable_occlusion_prevention: enhanceFace,
      };

  // Deduct credits before calling external API
    {
    console.log(`[FaceSwap] Submitting to FAL queue: ${endpoint}`, {
      targetType,
      sourceFaceUrl: sourceFaceUrl.substring(0, 50) + "...",
      targetUrl: targetUrl.substring(0, 50) + "...",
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
      console.error("[FaceSwap] FAL submit error:", errorText);
      throw new ApiError(`FAL API error: ${submitResponse.status} - ${errorText}`, submitResponse.status);
    }

    const queueData: FalQueueResponse = await submitResponse.json();
    console.log(`[FaceSwap] Job queued: ${queueData.request_id}`);

    return NextResponse.json({
      success: true,
      requestId: queueData.request_id,
      status: "queued",
      targetType,
    });
  }
}

export const POST = protectedApi(handlePost, "videoGeneration", "video");
