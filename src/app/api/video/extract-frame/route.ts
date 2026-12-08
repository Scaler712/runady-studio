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

export const maxDuration = 60;

const extractFrameSchema = z.object({
  videoUrl: z.string().url(),
  timestamp: z.number().min(0),
  format: z.enum(['jpg', 'png', 'webp']).default('jpg'),
  width: z.number().int().min(100).max(3840).optional(),
  height: z.number().int().min(100).max(2160).optional(),
});

export type ExtractFrameInput = z.infer<typeof extractFrameSchema>;

export const POST = protectedApi(async (request: AuthenticatedRequest) => {
  const body = await validateBody(request, extractFrameSchema);
  const tempDir = await createTempDir();

  try {
    {
      const inputPath = await downloadFile(body.videoUrl, tempDir, 'input.mp4');
      const info = await getVideoInfo(inputPath);

      const timestamp = Math.min(body.timestamp, info.duration);
      const outputPath = path.join(tempDir, `frame.${body.format}`);

      const ffmpegArgs = [
        '-ss', String(timestamp),
        '-i', inputPath,
        '-frames:v', '1',
      ];

      if (body.format === 'png') {
        ffmpegArgs.push('-c:v', 'png');
      } else if (body.format === 'webp') {
        ffmpegArgs.push('-c:v', 'libwebp', '-quality', '90');
      } else {
        ffmpegArgs.push('-q:v', '2');
      }

      if (body.width || body.height) {
        const scale = `${body.width || -1}:${body.height || -1}`;
        ffmpegArgs.push('-vf', `scale=${scale}`);
      }

      ffmpegArgs.push('-y', outputPath);
      await runFFmpeg(ffmpegArgs);

      const url = await uploadToStorage(request.supabase, outputPath, request.userId, 'image');
      return NextResponse.json({
        url,
        timestamp,
        format: body.format,
        videoDuration: info.duration,
      });
    }
  } finally {
    await cleanupTempDir(tempDir);
  }
});
