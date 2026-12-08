import { NextResponse } from 'next/server';
import { protectedApi, ApiError } from '@/lib/api-utils';
import { AuthenticatedRequest } from '@/lib/api-auth';
import { getWorkspaceApiKeys, requireApiKey } from '@/lib/api-keys';
import { falRunAndWait } from '@/lib/fal-client';
import { checkFeatureAccess } from '@/lib/feature-gate';

// fal.ai image models routinely take 30–120s per image (gpt-image-2 high: ~60s).
// Vercel Hobby caps at 300s. Give comfortable headroom.
export const maxDuration = 300;

interface FalImageResponse {
  images?: Array<{ url: string; content_type?: string }>;
}

type ImageModel = 'nano-banana-2' | 'gpt-image-2';

// Map (aspectRatio, resolution) → gpt-image-2 `image_size` input.
// At 1K we use fal presets; at 2K/4K we emit explicit {width, height} (multiples of 16, max edge 3840).
function gptImage2Size(
  aspectRatio: string,
  resolution?: string,
): string | { width: number; height: number } {
  const res = (resolution || '1K').toUpperCase();
  const ar = aspectRatio || '1:1';

  if (res === '1K') {
    if (ar === '1:1') return 'square_hd';
    if (ar === '9:16') return 'portrait_16_9';
    if (ar === '16:9') return 'landscape_16_9';
  }

  const maxEdge = res === '4K' ? 3840 : res === '2K' ? 2048 : 1024;
  const round16 = (n: number) => Math.max(16, Math.round(n / 16) * 16);

  if (ar === '1:1') return { width: maxEdge, height: maxEdge };
  if (ar === '9:16') return { width: round16((maxEdge * 9) / 16), height: maxEdge };
  if (ar === '16:9') return { width: maxEdge, height: round16((maxEdge * 9) / 16) };

  return 'landscape_4_3';
}

// gpt-image-2 accepts `jpeg`, not `jpg`. Normalize user-facing formats to fal's enum.
function normalizeOutputFormat(fmt?: string): 'png' | 'jpeg' | 'webp' {
  if (fmt === 'jpg' || fmt === 'jpeg') return 'jpeg';
  if (fmt === 'webp') return 'webp';
  return 'png';
}

async function handlePost(request: AuthenticatedRequest) {
  // Feature gate: workflows
  const access = await checkFeatureAccess(request.supabase, request.workspaceId, 'workflows');
  if (!access.allowed) {
    return NextResponse.json({ error: access.upgradeMessage }, { status: 403 });
  }

  const body = await request.json();

  if (!body.prompt) {
    throw new ApiError('prompt is required', 400);
  }

  // BYOK: Get workspace's fal.ai API key
  const userKeys = await getWorkspaceApiKeys(request.workspaceId);
  const falResult = requireApiKey(userKeys, 'fal', 'fal.ai');

  if (!falResult.valid) {
    throw new ApiError(falResult.error, 400);
  }

  const model: ImageModel = body.model === 'gpt-image-2' ? 'gpt-image-2' : 'nano-banana-2';

  // Collect reference image URLs (only real HTTP URLs)
  const imageUrls: string[] = [];
  if (Array.isArray(body.image_input)) {
    for (const u of body.image_input) {
      if (u && typeof u === 'string' && u.startsWith('http')) imageUrls.push(u);
    }
  }
  if (imageUrls.length === 0 && body.reference_image && typeof body.reference_image === 'string') {
    imageUrls.push(body.reference_image);
  }
  const hasRefImages = imageUrls.length > 0;

  // Build input + choose endpoint per model
  const numImages = body.num_images || 1;
  const input: Record<string, unknown> = { prompt: body.prompt };
  let endpoint: string;

  if (model === 'gpt-image-2') {
    endpoint = hasRefImages ? 'openai/gpt-image-2/edit' : 'openai/gpt-image-2';
    input.image_size = gptImage2Size(body.aspect_ratio || '1:1', body.resolution);
    input.quality = body.quality || 'high';
    input.num_images = numImages;
    input.output_format = normalizeOutputFormat(body.output_format);
    if (hasRefImages) input.image_urls = imageUrls;
  } else {
    endpoint = hasRefImages ? 'fal-ai/nano-banana-2/edit' : 'fal-ai/nano-banana-2';
    input.aspect_ratio = body.aspect_ratio || '9:16';
    input.num_images = numImages;
    if (hasRefImages) input.image_urls = imageUrls;
  }

  console.log(
    `[Workflow Image] model=${model} endpoint=${endpoint} refImages=${imageUrls.length} ` +
      `key=${falResult.key.slice(0, 8)}...${falResult.key.slice(-4)}`,
  );
  console.log('[Workflow Image] input:', JSON.stringify(input, null, 2));

  const result = await falRunAndWait<FalImageResponse>({
    endpoint,
    input,
    apiKey: falResult.key,
    pollInterval: 3000,
    maxWait: 300_000,
    onStatus: (status) => console.log(`[Workflow Image] ${model} status: ${status}`),
  });

  const imageUrl = result.images?.[0]?.url;

  if (!imageUrl) {
    console.error('[Workflow Image] No image URL in response:', JSON.stringify(result, null, 2));
    throw new ApiError('Image generation completed but no image URL was returned', 500);
  }

  console.log(`[Workflow Image] Complete: ${imageUrl}`);

  return NextResponse.json({
    url: imageUrl,
    status: 'completed',
  });
}

export const POST = protectedApi(handlePost, 'default');
