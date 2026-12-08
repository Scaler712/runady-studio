import { NextResponse } from "next/server";
import { protectedApi } from '@/lib/api-utils';
import type { AuthenticatedRequest } from '@/lib/api-utils';
import { getUserApiKeysFromDB, requireApiKey } from '@/lib/api-keys';

export const GET = protectedApi(async (request: AuthenticatedRequest) => {
  const { searchParams } = new URL(request.url);
  const requestId = searchParams.get("requestId");

  if (!requestId) {
    return NextResponse.json({ error: "requestId is required" }, { status: 400 });
  }

  const userKeys = await getUserApiKeysFromDB(request.userId);
  const wavespeedResult = requireApiKey(userKeys, 'wavespeed', 'WaveSpeed');
  if (!wavespeedResult.valid) {
    return NextResponse.json({ error: wavespeedResult.error }, { status: 400 });
  }
  const WAVESPEED_API_KEY = wavespeedResult.key;

  const response = await fetch(`https://api.wavespeed.ai/api/v3/predictions/${requestId}/result`, {
    method: "GET",
    headers: {
      "Authorization": `Bearer ${WAVESPEED_API_KEY}`,
    },
  });

  const data = await response.json();

  if (!response.ok) {
    return NextResponse.json({
      status: "failed",
      error: data.message || data.error || "Status check failed"
    });
  }

  const status = data.status || data.data?.status;

  if (status === "completed" || status === "succeeded") {
    const videoUrl = data.data?.outputs?.[0] || data.outputs?.[0] || data.output || data.data?.output;
    return NextResponse.json({
      status: "completed",
      videoUrl
    });
  }

  if (status === "failed" || status === "error") {
    return NextResponse.json({
      status: "failed",
      error: data.error || data.message || "Processing failed"
    });
  }

  return NextResponse.json({
    status: "processing",
    progress: data.progress || 0
  });
});
