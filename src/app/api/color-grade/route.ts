import { NextResponse } from 'next/server';
import { protectedApi, validateBody } from '@/lib/api-utils';
import { AuthenticatedRequest } from '@/lib/api-auth';
import { z } from 'zod';
import { createClient as createServerClient } from '@supabase/supabase-js';
import { randomUUID } from 'crypto';

export const maxDuration = 300;

const colorGradeSchema = z.object({
  videoUrl: z.string().url(),
  preset: z.string().default('none'),
  temperature: z.number().min(-100).max(100).default(0),
  tint: z.number().min(-100).max(100).default(0),
  saturation: z.number().min(-100).max(100).default(0),
  exposure: z.number().min(-100).max(100).default(0),
  contrast: z.number().min(-100).max(100).default(0),
  highlights: z.number().min(-100).max(100).default(0),
  shadows: z.number().min(-100).max(100).default(0),
  fade: z.number().min(0).max(100).default(0),
  grain: z.number().min(0).max(100).default(0),
  vignette: z.number().min(0).max(100).default(0),
});

function buildFilterChain(params: z.infer<typeof colorGradeSchema>): string {
  const filters: string[] = [];

  const temp = params.temperature;
  const tint = params.tint;
  const sat = params.saturation;
  const exp = params.exposure;
  const con = params.contrast;
  const hi = params.highlights;
  const sh = params.shadows;
  const fade = params.fade;

  // 1. Temperature + Tint via colorbalance
  if (temp !== 0 || tint !== 0) {
    const parts: string[] = [];
    if (temp !== 0) {
      const t = temp / 100;
      parts.push(`rs=${(t * 0.15).toFixed(3)}`);
      parts.push(`rm=${(t * 0.10).toFixed(3)}`);
      parts.push(`bs=${(-t * 0.15).toFixed(3)}`);
      parts.push(`bm=${(-t * 0.10).toFixed(3)}`);
    }
    if (tint !== 0) {
      const g = -(tint / 100) * 0.15;
      parts.push(`gs=${g.toFixed(3)}`);
      parts.push(`gm=${g.toFixed(3)}`);
    }
    filters.push(`colorbalance=${parts.join(':')}`);
  }

  // 2. Exposure + Contrast + Saturation via eq
  const eqParts: string[] = [];
  if (exp !== 0) {
    eqParts.push(`brightness=${(exp / 100 * 0.3).toFixed(3)}`);
  }
  if (con !== 0) {
    const contrast = 1.0 + (con / 100) * (con > 0 ? 0.5 : 0.3);
    eqParts.push(`contrast=${contrast.toFixed(3)}`);
  }
  if (sat !== 0) {
    const saturation = Math.max(0, 1.0 + (sat / 100) * 0.8);
    eqParts.push(`saturation=${saturation.toFixed(3)}`);
  }
  if (eqParts.length > 0) {
    filters.push(`format=yuv420p`);
    filters.push(`eq=${eqParts.join(':')}`);
  }

  // 3. Highlights + Shadows + Fade via lutyuv
  if (hi !== 0 || sh !== 0 || fade !== 0) {
    const fadeLift = (fade / 100) * 38;
    const shadowAdj = (sh / 100) * 30;
    const highlightAdj = (hi / 100) * 30;

    let expr = 'val';
    if (fadeLift > 0) expr = `maxval(${expr}\\,${Math.round(fadeLift)})`;
    if (shadowAdj !== 0) expr = `${expr}+${Math.round(shadowAdj)}*(1-clip(val/128\\,0\\,1))`;
    if (highlightAdj !== 0) expr = `${expr}+${Math.round(highlightAdj)}*clip((val-128)/128\\,0\\,1)`;
    expr = `clip(${expr}\\,0\\,255)`;
    filters.push(`lutyuv=y=${expr}`);
  }

  return filters.length > 0 ? filters.join(',') : 'null';
}

async function handlePost(request: AuthenticatedRequest) {
  const body = await validateBody(request, colorGradeSchema);
  const { videoUrl } = body;

  const filterChain = buildFilterChain(body);
  console.log(`[ColorGrade] Filter chain: ${filterChain}`);

  // Use @ffmpeg/ffmpeg WASM — works on Vercel serverless without native binary
  const { FFmpeg } = await import('@ffmpeg/ffmpeg');
  const { fetchFile, toBlobURL } = await import('@ffmpeg/util');

  const ffmpeg = new FFmpeg();
  const baseURL = 'https://unpkg.com/@ffmpeg/core@0.12.6/dist/esm';
  await ffmpeg.load({
    coreURL: await toBlobURL(`${baseURL}/ffmpeg-core.js`, 'text/javascript'),
    wasmURL: await toBlobURL(`${baseURL}/ffmpeg-core.wasm`, 'application/wasm'),
  });

  // Fetch input video
  console.log(`[ColorGrade] Downloading video...`);
  const videoData = await fetchFile(videoUrl);
  await ffmpeg.writeFile('input.mp4', videoData);

  // Run FFmpeg with filter chain
  console.log(`[ColorGrade] Processing with WASM FFmpeg...`);
  await ffmpeg.exec([
    '-i', 'input.mp4',
    '-vf', filterChain,
    '-c:v', 'libx264',
    '-preset', 'ultrafast',
    '-crf', '23',
    '-c:a', 'copy',
    '-movflags', '+faststart',
    '-y', 'output.mp4',
  ]);

  // Read output
  const outputData = await ffmpeg.readFile('output.mp4') as Uint8Array;
  console.log(`[ColorGrade] Output: ${(outputData.length / 1024 / 1024).toFixed(1)}MB`);

  // Cleanup WASM
  await ffmpeg.deleteFile('input.mp4');
  await ffmpeg.deleteFile('output.mp4');

  // Upload to Supabase Storage
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) {
    throw new Error('Missing Supabase credentials');
  }
  const supabase = createServerClient(supabaseUrl, serviceKey);

  const storagePath = `${request.userId}/video/${Date.now()}-${randomUUID().slice(0, 8)}.mp4`;
  const { data, error } = await supabase.storage
    .from('Media')
    .upload(storagePath, Buffer.from(outputData), {
      contentType: 'video/mp4',
      cacheControl: '3600',
      upsert: false,
    });

  if (error) {
    throw new Error(`Storage upload failed: ${error.message}`);
  }

  const { data: urlData } = supabase.storage.from('Media').getPublicUrl(data.path);

  return NextResponse.json({
    success: true,
    url: urlData.publicUrl,
    preset: body.preset,
  });
}

export const POST = protectedApi(handlePost, 'videoGeneration', 'video');
