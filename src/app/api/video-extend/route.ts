import { NextResponse } from "next/server";
import { protectedApi, validateBody, ApiError } from "@/lib/api-utils";
import { AuthenticatedRequest } from "@/lib/api-auth";
import { getUserApiKeysFromDB, requireApiKey } from "@/lib/api-keys";
import { z } from "zod";

export const maxDuration = 300; // 5 minutes

const videoExtendSchema = z.object({
  videoUrl: z.string().url(),
  prompt: z.string().min(1),
  duration: z.string().default("7s"),
  resolution: z.enum(["720p", "1080p"]).default("720p"),
  aspectRatio: z.enum(["auto", "16:9", "9:16"]).default("auto"),
  generateAudio: z.boolean().default(true),
  negativePrompt: z.string().optional(),
});

interface FalQueueResponse {
  request_id: string;
  status: string;
}

async function handlePost(request: AuthenticatedRequest) {
  const body = await validateBody(request, videoExtendSchema);
  const { videoUrl, prompt, duration, resolution, aspectRatio, generateAudio, negativePrompt } = body;

  // Get user's FAL API key
  const userKeys = await getUserApiKeysFromDB(request.userId);
  const falResult = requireApiKey(userKeys, "fal", "FAL.ai");

  if (!falResult.valid) {
    throw new ApiError(falResult.error, 400);
  }

  const endpoint = "fal-ai/veo3.1/extend-video";

  const requestBody: Record<string, unknown> = {
    prompt,
    video_url: videoUrl,
    duration,
    resolution,
    aspect_ratio: aspectRatio,
    generate_audio: generateAudio,
  };

  if (negativePrompt) {
    requestBody.negative_prompt = negativePrompt;
  }

  console.log(`[VideoExtend] Submitting to FAL queue: ${endpoint}`, {
    resolution,
    duration,
    aspectRatio,
    videoUrl: videoUrl.substring(0, 50) + "...",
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
    console.error("[VideoExtend] FAL submit error:", errorText);
    throw new ApiError(`FAL API error: ${submitResponse.status} - ${errorText}`, submitResponse.status);
  }

  const queueData: FalQueueResponse = await submitResponse.json();
  console.log(`[VideoExtend] Job queued: ${queueData.request_id}`);

  return NextResponse.json({
    success: true,
    requestId: queueData.request_id,
    status: "queued",
  });
}

export const POST = protectedApi(handlePost, "videoGeneration", "video");
