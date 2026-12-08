import { NextResponse } from "next/server";
import { protectedApi, validateBody, ApiError } from "@/lib/api-utils";
import { AuthenticatedRequest } from "@/lib/api-auth";
import { getUserApiKeysFromDB, requireApiKey } from "@/lib/api-keys";
import { z } from "zod";

export const maxDuration = 300; // 5 minutes for long-running requests

const fabricSchema = z.object({
  imageUrl: z.string().url(),
  audioUrl: z.string().url(),
  resolution: z.enum(["480p", "720p"]).optional().default("720p"),
  duration: z.number().min(1).max(600).optional(),
});

interface FabricQueueResponse {
  request_id: string;
  status: string;
  status_url?: string;
  response_url?: string;
}

async function handlePost(request: AuthenticatedRequest) {
  const body = await validateBody(request, fabricSchema);
  const { imageUrl, audioUrl, resolution } = body;

  // Get user's FAL API key
  const userKeys = await getUserApiKeysFromDB(request.userId);
  const falResult = requireApiKey(userKeys, "fal", "FAL.ai");

  if (!falResult.valid) {
    throw new ApiError(falResult.error, 400);
  }

  // Deduct credits before API call
    {
    // Submit to FAL queue
    const submitResponse = await fetch("https://queue.fal.run/veed/fabric-1.0", {
      method: "POST",
      headers: {
        Authorization: `Key ${falResult.key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        image_url: imageUrl,
        audio_url: audioUrl,
        resolution: resolution || "720p",
      }),
    });

    if (!submitResponse.ok) {
      const errorText = await submitResponse.text();
      console.error("FAL submit error:", errorText);
      throw new ApiError(`FAL API error: ${submitResponse.status} - ${errorText}`, submitResponse.status);
    }

    const queueData: FabricQueueResponse = await submitResponse.json();
    console.log(`[Fabric] Job queued: ${queueData.request_id}`, {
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
