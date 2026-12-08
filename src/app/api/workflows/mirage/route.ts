import { NextResponse } from 'next/server';
import { protectedApi } from '@/lib/api-utils';
import type { AuthenticatedRequest } from '@/lib/api-utils';
import { checkFeatureAccess } from '@/lib/feature-gate';
import {
  mirageAddCaptionsFromUrl,
  mirageGetVideo,
  mirageGetVideoContent,
  mirageCreateVideo,
  mirageGetCaptionTemplates,
  mirageSubmitCreator,
  miragePollCreator,
  mirageListCreators,
  mirageSubmitAd,
  miragePollAd,
  mirageListAdCreators,
} from '@/lib/mirage';

// Mirage creator/ad polling can take 60–180s per call.
export const maxDuration = 300;

// ---------------------------------------------------------------------------
// GET — Status polling & template list
// ---------------------------------------------------------------------------

export const GET = protectedApi(async (request: AuthenticatedRequest) => {
  // Feature gate: workflows
  const access = await checkFeatureAccess(request.supabase, request.workspaceId, 'workflows');
  if (!access.allowed) {
    return NextResponse.json({ error: access.upgradeMessage }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const videoId = searchParams.get('videoId');
  const operationId = searchParams.get('operationId');
  const mode = searchParams.get('mode');
  const action = searchParams.get('action');

  // Proxy preview videos/images to avoid CORS issues
  if (action === 'proxy') {
    const url = searchParams.get('url');
    if (!url) return NextResponse.json({ error: 'url param required' }, { status: 400 });

    // Only allow proxying from the known Mirage CDN
    const allowed = url.startsWith('https://captions-cdn.xyz/');
    if (!allowed) return NextResponse.json({ error: 'URL not allowed' }, { status: 403 });

    const upstream = await fetch(url);
    if (!upstream.ok) return new NextResponse('Upstream error', { status: upstream.status });

    const contentType = upstream.headers.get('content-type') || 'video/mp4';
    const body = upstream.body;

    return new NextResponse(body, {
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=86400, immutable',
      },
    });
  }

  // List templates
  if (action === 'templates') {
    const templates = await mirageGetCaptionTemplates();
    return NextResponse.json({ templates });
  }

  // List creators
  if (action === 'creators') {
    const creators = mode === 'ads'
      ? await mirageListAdCreators()
      : await mirageListCreators();
    return NextResponse.json({ creators });
  }

  // Poll video status (captions & video modes)
  if (videoId) {
    const video = await mirageGetVideo(videoId);
    console.log(`[Mirage] Poll videoId=${videoId}, raw response:`, JSON.stringify(video));
    const status = (video.status || '').toLowerCase();

    // Check all possible download URL fields
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const v = video as Record<string, any>;
    let downloadUrl = v.download_url || v.downloadUrl || v.url || v.content_url || v.contentUrl || v.output_url || v.outputUrl || '';

    // If completed but no URL yet, fetch the content endpoint
    if ((status === 'completed' || status === 'complete' || status === 'done' || status === 'ready') && !downloadUrl) {
      try {
        downloadUrl = await mirageGetVideoContent(videoId);
        console.log(`[Mirage] Content URL for ${videoId}: ${downloadUrl || 'EMPTY'}`);
      } catch (err) {
        console.error(`[Mirage] Failed to get content URL for ${videoId}:`, err);
      }
    }

    return NextResponse.json({
      status,
      progress: video.progress || 0,
      downloadUrl,
      videoId,
    });
  }

  // Poll operation status (creator & ads modes)
  if (operationId) {
    const poll = mode === 'ads'
      ? await miragePollAd(operationId)
      : await miragePollCreator(operationId);

    return NextResponse.json({
      status: poll.status,
      progress: poll.progress || 0,
      url: poll.url || '',
      operationId,
    });
  }

  return NextResponse.json({ error: 'Missing videoId, operationId, or action param' }, { status: 400 });
});

// ---------------------------------------------------------------------------
// POST — Dispatch based on mode
// ---------------------------------------------------------------------------

export const POST = protectedApi(async (request: AuthenticatedRequest) => {
  const body = await request.json();
  const { mode } = body;

  // Deduct credits with automatic refund on failure
    {
    switch (mode) {
    // ── Captions mode ──
    case 'captions': {
      const { videoUrl, templateId } = body;
      if (!videoUrl) throw new Error('videoUrl is required for captions mode');
      if (!templateId) throw new Error('templateId is required for captions mode');

      // Download video and upload directly to captions endpoint in one call
      const captionResult = await mirageAddCaptionsFromUrl(videoUrl, templateId);
      console.log('[Mirage] Caption task response:', JSON.stringify(captionResult));

      // The API returns `id` for the captioned output video (video_id is deprecated per Mirage docs)
      const videoId = captionResult.id || captionResult.video_id;
      if (!videoId) {
        throw new Error('Mirage captions: no video ID in response');
      }

      return NextResponse.json({
        videoId,
        status: captionResult.status || 'processing',
      });
    }

    // ── Video generation mode (image + audio → talking head) ──
    case 'video': {
      const { imageUrl, audioUrl } = body;
      if (!imageUrl) throw new Error('imageUrl is required for video mode');
      if (!audioUrl) throw new Error('audioUrl is required for video mode');

      // Download image and audio
      const [imageResp, audioResp] = await Promise.all([
        fetch(imageUrl),
        fetch(audioUrl),
      ]);
      if (!imageResp.ok) throw new Error(`Failed to download image: ${imageResp.status}`);
      if (!audioResp.ok) throw new Error(`Failed to download audio: ${audioResp.status}`);

      const imageBuffer = await imageResp.arrayBuffer();
      const audioBuffer = await audioResp.arrayBuffer();

      const video = await mirageCreateVideo(imageBuffer, audioBuffer);

      return NextResponse.json({
        videoId: video.id,
        status: video.status || 'processing',
      });
    }

    // ── AI Creator mode ──
    case 'creator': {
      const { script, creatorName, resolution } = body;
      if (!script) throw new Error('script is required for creator mode');
      if (!creatorName) throw new Error('creatorName is required for creator mode');

      const result = await mirageSubmitCreator(script, creatorName, resolution || 'fhd');

      return NextResponse.json({
        operationId: result.operationId,
        status: 'processing',
      });
    }

    // ── AI Ads mode ──
    case 'ads': {
      const { script, creatorName, mediaUrls, resolution } = body;
      if (!script) throw new Error('script is required for ads mode');
      if (!creatorName) throw new Error('creatorName is required for ads mode');

      const result = await mirageSubmitAd(
        script,
        creatorName,
        mediaUrls || [],
        resolution || 'fhd',
      );

      return NextResponse.json({
        operationId: result.operationId,
        status: 'processing',
      });
    }

    default:
      return NextResponse.json({ error: `Unknown mode: ${mode}` }, { status: 400 });
    }
  }
});
