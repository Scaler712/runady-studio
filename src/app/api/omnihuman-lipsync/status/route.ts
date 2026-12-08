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
  duration?: number;
}

async function handleGet(request: AuthenticatedRequest) {
  const { searchParams } = new URL(request.url);
  const requestId = searchParams.get("requestId");
  const statusUrl = searchParams.get("statusUrl");
  const responseUrl = searchParams.get("responseUrl");

  if (!requestId) {
    throw new ApiError("Missing requestId", 400);
  }

  // Get user's FAL API key
  const userKeys = await getUserApiKeysFromDB(request.userId);
  const falResult = requireApiKey(userKeys, "fal", "FAL.ai");

  if (!falResult.valid) {
    throw new ApiError(falResult.error, 400);
  }

  // Use FAL-provided URLs (from submit response), fall back to constructed
  // FAL uses fal-ai/bytedance as the base namespace for OmniHuman queue operations (truncated from fal-ai/bytedance/omnihuman/v1.5)
  const falStatusUrl = statusUrl || `https://queue.fal.run/fal-ai/bytedance/requests/${requestId}/status`;

  // Check status — wrap in try-catch so network blips return retryable status
  let statusResponse: Response;
  try {
    statusResponse = await fetch(falStatusUrl, {
      headers: {
        Authorization: `Key ${falResult.key}`,
      },
    });
  } catch (networkErr) {
    console.warn(`[OmniHuman] Network error polling FAL, will retry:`, networkErr);
    return NextResponse.json({ status: "processing", logs: [], error: null });
  }

  if (!statusResponse.ok) {
    const errorText = await statusResponse.text();
    console.error(`[OmniHuman] FAL STATUS CHECK FAILED at ${falStatusUrl}: ${statusResponse.status}`, errorText);
    // Return retryable status for transient FAL errors so polling continues
    if (statusResponse.status >= 500) {
      return NextResponse.json({ status: "processing", logs: [], error: null });
    }
    throw new ApiError(`FAL status check error: ${statusResponse.status}`, statusResponse.status);
  }

  const statusData: FalStatusResponse = await statusResponse.json();
  console.log(`[OmniHuman] Status: ${statusData.status}, response_url: ${statusData.response_url || 'none'}`);

  // If completed, fetch the result
  if (statusData.status === "COMPLETED") {
    // Use FAL's response_url from the status response (most reliable), then submit-time URL, then constructed
    const resultUrl = statusData.response_url || responseUrl || `https://queue.fal.run/fal-ai/bytedance/requests/${requestId}`;
    console.log(`[OmniHuman] COMPLETED - fetching result from: ${resultUrl}`);

    const resultResponse = await fetch(resultUrl, {
      headers: {
        Authorization: `Key ${falResult.key}`,
      },
    });

    if (!resultResponse.ok) {
      const errText = await resultResponse.text();
      console.error(`[OmniHuman] FAL RESULT FETCH FAILED at ${resultUrl}: ${resultResponse.status}`, errText);

      // Parse FAL error to surface meaningful message to user
      try {
        const errData = JSON.parse(errText);
        if (errData.detail?.[0]?.msg) {
          const inputUrl = errData.detail[0].input || '';
          const field = errData.detail[0].loc?.join('.') || '';
          const msg = errData.detail[0].msg;
          const fullMsg = inputUrl
            ? `${msg} (field: ${field}, file: ${inputUrl.substring(inputUrl.lastIndexOf('/') + 1)})`
            : msg;
          throw new ApiError(fullMsg, resultResponse.status);
        }
      } catch (e) {
        if (e instanceof ApiError) throw e;
      }
      throw new ApiError(`Failed to fetch completed result: ${resultResponse.status}`, resultResponse.status);
    }

    const resultData: FalVideoResultResponse = await resultResponse.json();
    return NextResponse.json({
      status: "completed",
      url: resultData.video?.url,
      contentType: resultData.video?.content_type,
      duration: resultData.duration,
    });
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
