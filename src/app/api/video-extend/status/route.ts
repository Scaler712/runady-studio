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

interface FalVideoResultResponse {
  video: {
    url: string;
    content_type?: string;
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

  // Base model for status/result requests
  const baseModel = "fal-ai/veo3.1";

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
    console.error("[VideoExtend] FAL status error:", errorText);
    throw new ApiError(`FAL API error: ${statusResponse.status}`, statusResponse.status);
  }

  const statusData: FalStatusResponse = await statusResponse.json();
  console.log(`[VideoExtend] Status check ${requestId}: ${statusData.status}`);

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
      const resultData: FalVideoResultResponse = await resultResponse.json();
      return NextResponse.json({
        status: "completed",
        url: resultData.video?.url,
        contentType: resultData.video?.content_type,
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
