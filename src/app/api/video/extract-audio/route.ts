import { NextResponse } from 'next/server';
import path from 'path';
import { z } from 'zod';
import { protectedApi, validateBody } from '@/lib/api-utils';
import type { AuthenticatedRequest } from '@/lib/api-utils';
import {
  createTempDir,
  downloadFile,
  getVideoInfo,
  runFFmpeg,
  uploadToStorage,
  cleanupTempDir,
} from '@/lib/server/ffmpeg';

export const maxDuration = 120;

const extractAudioSchema = z.object({
  videoUrl: z.string().url(),
  format: z.enum(['mp3', 'wav', 'aac']).default('mp3'),
  startTime: z.number().min(0).optional(),
  endTime: z.number().min(0).optional(),
});

export type ExtractAudioInput = z.infer<typeof extractAudioSchema>;

export const POST = protectedApi(async (request: AuthenticatedRequest) => {
  const body = await validateBody(request, extractAudioSchema);
  const tempDir = await createTempDir();

  try {
    {
      const inputPath = await downloadFile(body.videoUrl, tempDir, 'input.mp4');
      const info = await getVideoInfo(inputPath);
      const outputPath = path.join(tempDir, `audio.${body.format}`);

      const ffmpegArgs = ['-i', inputPath];

      if (body.startTime != null) {
        ffmpegArgs.push('-ss', String(Math.min(body.startTime, info.duration)));
      }
      if (body.endTime != null) {
        ffmpegArgs.push('-to', String(Math.min(body.endTime, info.duration)));
      }

      // No video stream
      ffmpegArgs.push('-vn');

      if (body.format === 'mp3') {
        ffmpegArgs.push('-c:a', 'libmp3lame', '-b:a', '192k');
      } else if (body.format === 'wav') {
        ffmpegArgs.push('-c:a', 'pcm_s16le');
      } else {
        ffmpegArgs.push('-c:a', 'aac', '-b:a', '192k');
      }

      ffmpegArgs.push('-y', outputPath);
      await runFFmpeg(ffmpegArgs);

      const url = await uploadToStorage(request.supabase, outputPath, request.userId, 'audio');
      return NextResponse.json({
        url,
        format: body.format,
        sourceDuration: info.duration,
      });
    }
  } finally {
    await cleanupTempDir(tempDir);
  }
});
