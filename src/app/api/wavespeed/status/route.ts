import { NextResponse } from "next/server";
import { protectedApi, ApiError } from "@/lib/api-utils";
import { AuthenticatedRequest } from "@/lib/api-auth";
import { getUserApiKeysFromDB, requireApiKey } from "@/lib/api-keys";
import { wavespeedPollResult } from "@/lib/wavespeed-client";

/**
 * GET /api/wavespeed/status?taskId=xxx
 *
 * Polls WaveSpeed for a single task's status (one check, no loop).
 * Client is responsible for calling this repeatedly until completed/failed.
 */
async function handler(request: AuthenticatedRequest) {
  const { searchParams } = new URL(request.url);
  const taskId = searchParams.get("taskId");

  if (!taskId) {
    throw new ApiError("taskId query parameter is required", 400);
  }

  // Get user's WaveSpeed API key
  const userKeys = await getUserApiKeysFromDB(request.userId);
  const wavespeedResult = requireApiKey(userKeys, "wavespeed", "WaveSpeed");

  if (!wavespeedResult.valid) {
    throw new ApiError(wavespeedResult.error, 400);
  }

  // Poll once — no loop
  const pollResult = await wavespeedPollResult(taskId, wavespeedResult.key);

  // Normalize status values
  let status: string = pollResult.status;
  if (status === "pending") {
    status = "processing";
  }

  return NextResponse.json({
    taskId,
    status,
    imageUrl: pollResult.outputs?.[0] || null,
    error: pollResult.error || null,
  });
}

export const GET = protectedApi(handler, "default");
