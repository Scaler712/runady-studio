import { NextResponse } from "next/server";
import { protectedApi, ApiError } from "@/lib/api-utils";
import { AuthenticatedRequest } from "@/lib/api-auth";
import { getUserApiKeysFromDB, requireApiKey } from "@/lib/api-keys";

export const maxDuration = 60;

async function handleGet(request: AuthenticatedRequest) {
  const { searchParams } = new URL(request.url);
  const requestId = searchParams.get("requestId");

  if (!requestId) {
    throw new ApiError("Missing requestId", 400);
  }

  // Get user's FAL API key from database
  const userKeys = await getUserApiKeysFromDB(request.userId);
  const falResult = requireApiKey(userKeys, "fal", "FAL.ai");

  if (!falResult.valid) {
    throw new ApiError(falResult.error, 400);
  }

  // Check status - note: subpath (/upscale/video) is NOT used for status/result endpoints
  const statusResponse = await fetch(
    `https://queue.fal.run/fal-ai/topaz/requests/${requestId}/status?logs=1`,
    {
      method: "GET",
      headers: {
        "Authorization": `Key ${falResult.key}`,
        "Content-Type": "application/json",
      },
    }
  );

  if (!statusResponse.ok) {
    const errorText = await statusResponse.text();
    console.error("FAL Topaz status error:", statusResponse.status, errorText);
    throw new ApiError(`FAL API error: ${statusResponse.status}`, statusResponse.status);
  }

  const statusData = await statusResponse.json();
  console.log("FAL Topaz status:", statusData);

  // If completed, fetch the result (subpath NOT used for result endpoint)
  if (statusData.status === "COMPLETED") {
    const resultResponse = await fetch(
      `https://queue.fal.run/fal-ai/topaz/requests/${requestId}`,
      {
        method: "GET",
        headers: {
          "Authorization": `Key ${falResult.key}`,
          "Content-Type": "application/json",
        },
      }
    );

    if (resultResponse.ok) {
      const resultData = await resultResponse.json();
      return NextResponse.json({
        status: "completed",
        videoUrl: resultData.video?.url,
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
    logs: statusData.logs?.map((l: { message: string }) => l.message) || [],
    error: statusData.error,
  });
}

export const GET = protectedApi(handleGet, "default");
