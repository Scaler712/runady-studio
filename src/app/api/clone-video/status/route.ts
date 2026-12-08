import { NextResponse } from "next/server";
import { protectedApi, ApiError } from "@/lib/api-utils";
import { AuthenticatedRequest } from "@/lib/api-auth";
import { getUserApiKeysFromDB, requireApiKey } from "@/lib/api-keys";

export const maxDuration = 60;

// Full subpath is used for POST submit only.
// For status/result GET requests, FAL Queue API requires the BASE model ID.
// See: https://docs.fal.ai/model-endpoints/queue
const FAL_BASE_MODEL = "fal-ai/kling-video";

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
  console.log(`[CloneVideo] Polling FAL: ${statusUrl}`);
  const statusResponse = await fetch(statusUrl, {
    headers: {
      Authorization: `Key ${falResult.key}`,
    },
  });

  if (!statusResponse.ok) {
    const errorText = await statusResponse.text();
    console.error(`[CloneVideo] FAL status error for ${requestId}: ${statusResponse.status}`, errorText);
    throw new ApiError(`FAL API error: ${statusResponse.status} - ${errorText}`, statusResponse.status);
  }

  const statusData: FalStatusResponse = await statusResponse.json();
  console.log(`[CloneVideo] Status check ${requestId}: ${statusData.status}`);

  // If completed, fetch the result
  if (statusData.status === "COMPLETED") {
    const resultResponse = await fetch(
      `https://queue.fal.run/${FAL_BASE_MODEL}/requests/${requestId}`,
      {
        headers: {
          Authorization: `Key ${falResult.key}`,
        },
      }
    );

    if (resultResponse.ok) {
      const resultData: FalVideoResultResponse = await resultResponse.json();
      return NextResponse.json({
        status: "completed",
        url: resultData.video?.url,
        contentType: resultData.video?.content_type,
        fileSize: resultData.video?.file_size,
      });
    }
  }

  // Map FAL status to our status
  let mappedStatus = "processing";
  if (statusData.status === "IN_QUEUE") {
    mappedStatus = "queued";
  } else if (statusData.status === "IN_PROGRESS") {
    mappedStatus = "processing";
  } else if (statusData.status === "FAILED") {
    mappedStatus = "failed";
  }

  return NextResponse.json({
    status: mappedStatus,
    logs: statusData.logs?.map((l) => l.message) || [],
    error: statusData.error,
  });
}

export const GET = protectedApi(handleGet, "default");
