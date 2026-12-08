import { NextResponse } from "next/server";
import { protectedApi, ApiError } from "@/lib/api-utils";
import { AuthenticatedRequest } from "@/lib/api-auth";
import { getUserApiKeysFromDB, requireApiKey } from "@/lib/api-keys";

export const maxDuration = 60;

interface FalStatusResponse {
  status: "IN_QUEUE" | "IN_PROGRESS" | "COMPLETED" | "FAILED";
  logs?: { message: string }[];
  error?: string;
  response_url?: string;
}

interface FalImageResultResponse {
  image: {
    url: string;
    content_type: string;
    file_name?: string;
    file_size?: number;
  };
  processing_time_ms?: number;
}

interface FalVideoResultResponse {
  video: {
    url: string;
    content_type: string;
    file_name?: string;
    file_size?: number;
  };
  processing_time_ms?: number;
  warning?: string;
}

async function handleGet(request: AuthenticatedRequest) {
  const { searchParams } = new URL(request.url);
  const requestId = searchParams.get("requestId");
  const targetType = searchParams.get("targetType") || "image";

  if (!requestId) {
    throw new ApiError("Missing requestId", 400);
  }

  // Get user's FAL API key
  const userKeys = await getUserApiKeysFromDB(request.userId);
  const falResult = requireApiKey(userKeys, "fal", "FAL.ai");

  if (!falResult.valid) {
    throw new ApiError(falResult.error, 400);
  }

  // For status/result GET requests, FAL Queue API requires the BASE model ID,
  // not the full subpath. See: https://docs.fal.ai/model-endpoints/queue
  const baseModel = "half-moon-ai/ai-face-swap";

  // Check status
  const statusResponse = await fetch(
    `https://queue.fal.run/${baseModel}/requests/${requestId}/status`,
    {
      headers: {
        Authorization: `Key ${falResult.key}`,
      },
    }
  );

  if (!statusResponse.ok) {
    const errorText = await statusResponse.text();
    console.error("[FaceSwap] FAL status error:", errorText);
    throw new ApiError(`FAL API error: ${statusResponse.status}`, statusResponse.status);
  }

  const statusData: FalStatusResponse = await statusResponse.json();
  console.log(`[FaceSwap] Status check ${requestId}: ${statusData.status}`);

  // If completed, fetch the result
  if (statusData.status === "COMPLETED") {
    const resultResponse = await fetch(
      `https://queue.fal.run/${baseModel}/requests/${requestId}`,
      {
        headers: {
          Authorization: `Key ${falResult.key}`,
        },
      }
    );

    if (resultResponse.ok) {
      if (targetType === "video") {
        const resultData: FalVideoResultResponse = await resultResponse.json();
        return NextResponse.json({
          status: "completed",
          url: resultData.video?.url,
          contentType: resultData.video?.content_type,
          processingTimeMs: resultData.processing_time_ms,
          warning: resultData.warning,
        });
      } else {
        const resultData: FalImageResultResponse = await resultResponse.json();
        return NextResponse.json({
          status: "completed",
          url: resultData.image?.url,
          contentType: resultData.image?.content_type,
          processingTimeMs: resultData.processing_time_ms,
        });
      }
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
