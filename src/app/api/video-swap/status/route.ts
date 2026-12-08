import { NextResponse } from "next/server";
import { protectedApi, ApiError } from "@/lib/api-utils";
import { AuthenticatedRequest } from "@/lib/api-auth";
import { getUserApiKeysFromDB, requireApiKey } from "@/lib/api-keys";

export const maxDuration = 60;

const FAL_BASE_MODEL = "fal-ai/kling-video";
const FAL_FULL_MODEL = "fal-ai/kling-video/v3/standard/motion-control";

interface FalStatusResponse {
  status: "IN_QUEUE" | "IN_PROGRESS" | "COMPLETED" | "FAILED";
  logs?: { message: string }[];
  error?: string;
}

interface FalVideoResultResponse {
  video: {
    url: string;
    content_type: string;
    file_name?: string;
    file_size?: number;
  };
}

async function handleGet(request: AuthenticatedRequest) {
  const { searchParams } = new URL(request.url);
  const requestId = searchParams.get("requestId");

  if (!requestId) {
    throw new ApiError("Missing requestId", 400);
  }

  // Get user's FAL API key
  const userKeys = await getUserApiKeysFromDB(request.userId);
  const falResult = requireApiKey(userKeys, "fal", "FAL.ai");

  if (!falResult.valid) {
    throw new ApiError(falResult.error, 400);
  }

  // Check status — use BASE model ID, not full subpath
  const statusUrl = `https://queue.fal.run/${FAL_BASE_MODEL}/requests/${requestId}/status?logs=1`;
  console.log(`[VideoSwap] Polling FAL: ${statusUrl}`);
  const statusResponse = await fetch(statusUrl, {
    headers: {
      Authorization: `Key ${falResult.key}`,
    },
  });

  if (!statusResponse.ok) {
    const errorText = await statusResponse.text();
    console.error(`[VideoSwap] FAL status error for ${requestId}: ${statusResponse.status}`, errorText);
    throw new ApiError(`FAL API error: ${statusResponse.status} - ${errorText}`, statusResponse.status);
  }

  const rawStatusText = await statusResponse.text();
  console.log(`[VideoSwap] RAW FAL status for ${requestId}:`, rawStatusText);
  const statusData: FalStatusResponse = JSON.parse(rawStatusText);

  // If completed, fetch the result
  if (statusData.status === "COMPLETED") {
    const resultUrls = [
      `https://queue.fal.run/${FAL_BASE_MODEL}/requests/${requestId}`,
      `https://queue.fal.run/${FAL_FULL_MODEL}/requests/${requestId}`,
    ];

    const resultDetails: string[] = [];

    for (const resultUrl of resultUrls) {
      console.log(`[VideoSwap] Fetching result: ${resultUrl}`);
      try {
        const resultResponse = await fetch(resultUrl, {
          headers: {
            Authorization: `Key ${falResult.key}`,
          },
        });

        const resultText = await resultResponse.text();
        console.log(`[VideoSwap] Result ${resultResponse.status} from ${resultUrl}:`, resultText.substring(0, 500));

        if (resultResponse.ok) {
          const resultData = JSON.parse(resultText);

          const videoUrl = resultData.video?.url || resultData.output?.video?.url || resultData.url;
          if (videoUrl) {
            return NextResponse.json({
              status: "completed",
              url: videoUrl,
              contentType: resultData.video?.content_type,
              fileSize: resultData.video?.file_size,
            });
          }
          resultDetails.push(`200: ${resultText.substring(0, 300)}`);
        } else {
          resultDetails.push(`${resultResponse.status}: ${resultText.substring(0, 300)}`);
        }
      } catch (err) {
        console.error(`[VideoSwap] Result fetch ${resultUrl} error:`, err);
        resultDetails.push(`fetch error: ${err}`);
      }
    }

    // Both URLs failed
    return NextResponse.json({
      status: "completed",
      url: null,
      error: "Job completed but could not retrieve video from fal.ai. The generation may have failed.",
      details: resultDetails,
    });
  }

  // If failed, return immediately
  if (statusData.status === "FAILED") {
    return NextResponse.json({
      status: "failed",
      falStatus: statusData.status,
      logs: statusData.logs?.map((l) => l.message) || [],
      error: statusData.error || "Video generation failed on fal.ai",
    });
  }

  // Map remaining FAL statuses
  const mappedStatus = statusData.status === "IN_QUEUE" ? "queued" : "processing";

  return NextResponse.json({
    status: mappedStatus,
    falStatus: statusData.status,
    logs: statusData.logs?.map((l) => l.message) || [],
    error: statusData.error,
  });
}

export const GET = protectedApi(handleGet, "default");
