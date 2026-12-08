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

// FFmpeg can be CPU-heavy for long videos — give it room.
export const maxDuration = 120;

const popupInjectSchema = z.object({
  videoUrl: z.string().url(),
  imageUrl: z.string().url(),
  audioUrl: z.string().url().optional(),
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
  audio_mode: z.enum(['mix', 'replace', 'mute']).default('mix'),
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

function imageExtFromUrl(url: string): string {
  const m = url.match(/\.([a-z0-9]{2,4})(\?|$)/i);
  return m ? `.${m[1].toLowerCase()}` : '.png';
}

async function handlePost(request: AuthenticatedRequest) {
  const body = await validateBody(request, popupInjectSchema);
  const tempDir = await createTempDir();

  try {
    const videoPath = await downloadFile(body.videoUrl, tempDir, 'base.mp4');
    const imagePath = await downloadFile(body.imageUrl, tempDir, `popup${imageExtFromUrl(body.imageUrl)}`);
    const audioPath = body.audioUrl
      ? await downloadFile(body.audioUrl, tempDir, 'sfx.mp3')
      : null;
    const outputPath = path.join(tempDir, 'output.mp4');

    // Build filter graph.
    const size = body.size_pct / 100;
    let scaleFilter = `[1:v]scale=iw*${size}:-1`;
    if (body.opacity < 1) {
      scaleFilter += `,format=rgba,colorchannelmixer=aa=${body.opacity}`;
    }
    scaleFilter += '[ovr]';

    const coords = overlayCoords(body.position, body.padding_px);
    let overlayFilter = `[0:v][ovr]overlay=${coords}`;
    if (body.t_end > 0) {
      overlayFilter += `:enable='between(t,${body.t_start},${body.t_end})'`;
    } else if (body.t_start > 0) {
      overlayFilter += `:enable='gte(t,${body.t_start})'`;
    }
    overlayFilter += '[vout]';

    let filterComplex = `${scaleFilter};${overlayFilter}`;

    // SFX audio handling — only when an audio input is provided.
    let audioMapTarget: string | null = null;
    if (audioPath && body.audio_mode !== 'mute') {
      const delayMs = Math.max(0, Math.round(body.t_start * 1000));
      const delayClause = delayMs > 0 ? `adelay=${delayMs}|${delayMs},` : '';
      if (body.audio_mode === 'mix') {
        filterComplex +=
          `;[2:a]${delayClause}aresample=async=1:first_pts=0[sfx]` +
          `;[0:a][sfx]amix=inputs=2:duration=longest:dropout_transition=0[aout]`;
      } else {
        // replace
        filterComplex += `;[2:a]${delayClause}aresample=async=1:first_pts=0[aout]`;
      }
      audioMapTarget = '[aout]';
    }

    const args: string[] = ['-y', '-i', videoPath, '-i', imagePath];
    if (audioPath) args.push('-i', audioPath);

    args.push('-filter_complex', filterComplex, '-map', '[vout]');

    if (audioMapTarget) {
      args.push('-map', audioMapTarget);
    } else if (body.audio_mode === 'mute') {
      args.push('-an');
    } else {
      // No audio input — keep the base video's audio if any.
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
