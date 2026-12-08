import { NextResponse } from "next/server";
import { protectedApi } from '@/lib/api-utils';
import type { AuthenticatedRequest } from '@/lib/api-utils';
import { getUserApiKeysFromDB, requireApiKey } from "@/lib/api-keys";

export const maxDuration = 300; // 5 minutes for long-running requests

interface TopazUpscaleRequest {
  videoUrl: string;
  upscaleFactor?: number;
  targetFps?: number;
  h264Output?: boolean;
}

export const POST = protectedApi(async (request: AuthenticatedRequest) => {
  try {
    const body: TopazUpscaleRequest = await request.json();
    const { videoUrl, upscaleFactor = 2, targetFps, h264Output } = body;

    if (!videoUrl) {
      return NextResponse.json(
        { error: "Missing required field: videoUrl" },
        { status: 400 }
      );
    }

    // Get user's FAL API key from database
    const userKeys = await getUserApiKeysFromDB(request.userId);
    const falResult = requireApiKey(userKeys, "fal", "FAL.ai");

    if (!falResult.valid) {
      return NextResponse.json(
        { error: falResult.error },
        { status: 400 }
      );
    }

    // Build input object
    const input: Record<string, unknown> = {
      video_url: videoUrl,
      upscale_factor: upscaleFactor,
    };

    if (targetFps) {
      input.target_fps = targetFps;
    }

    if (h264Output !== undefined) {
      input.H264_output = h264Output;
    }

    // Deduct credits before calling external API
    {
      // Submit to FAL queue (wrap input as required by FAL API)
      const submitResponse = await fetch("https://queue.fal.run/fal-ai/topaz/upscale/video", {
        method: "POST",
        headers: {
          "Authorization": `Key ${falResult.key}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(input),
      });

      if (!submitResponse.ok) {
        const errorText = await submitResponse.text();
        console.error("FAL Topaz submit error:", submitResponse.status, errorText);
        return NextResponse.json(
          { error: `FAL API error: ${submitResponse.status}` },
          { status: submitResponse.status }
        );
      }

      const queueData = await submitResponse.json();
      console.log("FAL Topaz queue response:", queueData);

      return NextResponse.json({
        success: true,
        requestId: queueData.request_id,
        status: "queued",
      });
    }
  } catch (error) {
    console.error("Topaz upscale error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to start upscaling" },
      { status: 500 }
    );
  }
});
