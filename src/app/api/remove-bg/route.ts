import { NextResponse } from "next/server";
import { protectedApi } from '@/lib/api-utils';
import type { AuthenticatedRequest } from '@/lib/api-utils';
import { getUserApiKeysFromDB, requireApiKey } from '@/lib/api-keys';

export const POST = protectedApi(async (request: AuthenticatedRequest) => {
  try {
    const body = await request.json();
    const { videoUrl, bgImageUrl } = body;

    if (!videoUrl) {
      return NextResponse.json({ error: "Video URL is required" }, { status: 400 });
    }

    const userKeys = await getUserApiKeysFromDB(request.userId);
    const wavespeedResult = requireApiKey(userKeys, 'wavespeed', 'WaveSpeed');
    if (!wavespeedResult.valid) {
      return NextResponse.json({ error: wavespeedResult.error }, { status: 400 });
    }
    const WAVESPEED_API_KEY = wavespeedResult.key;

    const requestBody: Record<string, string> = {
      video: videoUrl,
    };

    // Add background image if provided
    if (bgImageUrl) {
      requestBody.background_image = bgImageUrl;
    }

    console.log("Starting remove-bg with:", requestBody);

    const response = await fetch("https://api.wavespeed.ai/api/v3/wavespeed-ai/video-background-remover", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${WAVESPEED_API_KEY}`,
      },
      body: JSON.stringify(requestBody),
    });

    const data = await response.json();
    console.log("Remove-bg response:", data);

    if (!response.ok) {
      return NextResponse.json({ error: data.message || data.error || "Failed to start processing" }, { status: response.status });
    }

    // WaveSpeed returns a request_id for polling
    const requestId = data.data?.id || data.id || data.request_id || data.requestId;

    if (!requestId) {
      return NextResponse.json({ error: "No request ID returned" }, { status: 500 });
    }

    return NextResponse.json({ requestId });
  } catch (error) {
    console.error("Remove BG error:", error);
    return NextResponse.json({ error: "Failed to start background removal" }, { status: 500 });
  }
});
