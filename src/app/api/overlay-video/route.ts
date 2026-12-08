import { NextResponse } from 'next/server';
import path from 'path';
import { z } from 'zod';
import { protectedApi, validateBody } from '@/lib/api-utils';
import type { AuthenticatedRequest } from '@/lib/api-auth';
import {
  createTempDir,
  downloadFile,
  runFFmpeg,
  uploadToStorage,
  cleanupTempDir,
} from '@/lib/server/ffmpeg';

export const maxDuration = 120;

const overlayVideoSchema = z.object({
  baseUrl: z.string().url(),
  overlayUrl: z.string().url(),
  position: z
    .enum([
      'top-left', 'top-center', 'top-right',
      'middle-left', 'center', 'middle-right',
      'bottom-left', 'bottom-center', 'bottom-right',
    ])
    .default('bottom-center'),
  size_pct: z.number().min(5).max(100).default(30),
  opacity: z.number().min(0).max(1).default(1),
  padding_px: z.number().min(0).max(500).default(20),
  t_start: z.number().min(0).default(0),
  t_end: z.number().min(0).default(0),
  audio_mode: z.enum(['mix', 'replace', 'mute_overlay']).default('mute_overlay'),
  chromakey_enabled: z.boolean().default(false),
  chromakey_color: z.string().default('#00FF00'),
  chromakey_similarity: z.number().min(0.01).max(0.5).default(0.3),
});

function overlayCoords(position: string, padding: number): string {
  const p = padding;
  switch (position) {
    case 'top-left':      return `${p}:${p}`;
    case 'top-center':    return `(W-w)/2:${p}`;
    case 'top-right':     return `W-w-${p}:${p}`;
    case 'middle-left':   return `${p}:(H-h)/2`;
    case 'center':        return `(W-w)/2:(H-h)/2`;
    case 'middle-right':  return `W-w-${p}:(H-h)/2`;
    case 'bottom-left':   return `${p}:H-h-${p}`;
    case 'bottom-center': return `(W-w)/2:H-h-${p}`;
    case 'bottom-right':  return `W-w-${p}:H-h-${p}`;
    default:              return `(W-w)/2:H-h-${p}`;
  }
}

/** Normalise hex / common color names to a #RRGGBB hex for FFmpeg colorkey. */
function normaliseColor(c: string): string {
  if (/^#[0-9a-f]{6}$/i.test(c)) return c;
  const named: Record<string, string> = {
    green: '#00FF00', blue: '#0000FF', red: '#FF0000', white: '#FFFFFF',
    black: '#000000', cyan: '#00FFFF', magenta: '#FF00FF', yellow: '#FFFF00',
  };
  return named[c.toLowerCase()] || '#00FF00';
}

async function handlePost(request: AuthenticatedRequest) {
  const body = await validateBody(request, overlayVideoSchema);
  const tempDir = await createTempDir();

  try {
    const basePath = await downloadFile(body.baseUrl, tempDir, 'base.mp4');
    const overlayPath = await downloadFile(body.overlayUrl, tempDir, 'overlay.mp4');
    const outputPath = path.join(tempDir, 'output.mp4');

    const size = body.size_pct / 100;

    // Build the overlay-stream filter chain. Order: chroma key (optional) →
    // scale → opacity (optional). Run on `[1:v]` (the overlay input).
    const ovrChain: string[] = [];
    if (body.chromakey_enabled) {
      const hex = normaliseColor(body.chromakey_color);
      ovrChain.push(`colorkey=color=${hex}:similarity=${body.chromakey_similarity}:blend=0.1`);
    }
    ovrChain.push(`scale=iw*${size}:-1`);
    if (body.opacity < 1) {
      ovrChain.push(`format=rgba,colorchannelmixer=aa=${body.opacity}`);
    }
    let filter = `[1:v]${ovrChain.join(',')}[ovr]`;

    const coords = overlayCoords(body.position, body.padding_px);
    let overlayFilter = `[0:v][ovr]overlay=${coords}:format=auto`;
    if (body.t_end > 0) {
      overlayFilter += `:enable='between(t,${body.t_start},${body.t_end})'`;
    } else if (body.t_start > 0) {
      overlayFilter += `:enable='gte(t,${body.t_start})'`;
    }
    overlayFilter += '[vout]';
    filter += `;${overlayFilter}`;

    // Audio: mix base + overlay, replace base with overlay, or mute overlay (keep base).
    let audioMap: string | null = null;
    if (body.audio_mode === 'mix') {
      filter +=
        `;[0:a][1:a]amix=inputs=2:duration=longest:dropout_transition=0[aout]`;
      audioMap = '[aout]';
    } else if (body.audio_mode === 'replace') {
      // Use overlay's audio track entirely.
      audioMap = '1:a?';
    }
    // mute_overlay → fall through; keep base audio.

    const args: string[] = [
      '-y',
      '-i', basePath,
      '-i', overlayPath,
      '-filter_complex', filter,
      '-map', '[vout]',
    ];
    if (audioMap) {
      args.push('-map', audioMap);
    } else {
      args.push('-map', '0:a?');
    }
    args.push(
      '-c:v', 'libx264', '-preset', 'fast', '-crf', '23',
      '-c:a', 'aac', '-b:a', '192k',
      '-movflags', '+faststart',
      outputPath,
    );

    await runFFmpeg(args);

    const url = await uploadToStorage(request.supabase, outputPath, request.userId, 'video');
    return NextResponse.json({ success: true, url });
  } finally {
    await cleanupTempDir(tempDir);
  }
}

export const POST = protectedApi(handlePost, 'videoGeneration', 'video');
