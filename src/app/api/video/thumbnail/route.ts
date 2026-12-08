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

const thumbnailSchema = z.object({
  videoUrl: z.string().url(),
  timestamp: z.number().min(0).optional(),
  strategy: z.enum(['specific', 'middle', 'best']).default('best'),
  width: z.number().int().min(100).max(3840).optional(),
  height: z.number().int().min(100).max(2160).optional(),
});

export type ThumbnailInput = z.infer<typeof thumbnailSchema>;

export const POST = protectedApi(async (request: AuthenticatedRequest) => {
  const body = await validateBody(request, thumbnailSchema);
  const tempDir = await createTempDir();

  try {
    {
      const inputPath = await downloadFile(body.videoUrl, tempDir, 'input.mp4');
      const info = await getVideoInfo(inputPath);

      let timestamp: number;
      if (body.strategy === 'specific' && body.timestamp != null) {
        timestamp = Math.min(body.timestamp, info.duration);
      } else if (body.strategy === 'middle') {
        timestamp = info.duration / 2;
      } else {
        // 'best' strategy: use middle frame
        let bestFrame = path.join(tempDir, 'candidate.jpg');
        await runFFmpeg([
          '-ss', String(info.duration / 2),
          '-i', inputPath,
          '-frames:v', '1',
          '-q:v', '2',
          '-y', bestFrame,
        ]);

        // Resize if requested
        if (body.width || body.height) {
          const resizedPath = path.join(tempDir, 'resized.jpg');
          const scale = `${body.width || -1}:${body.height || -1}`;
          await runFFmpeg([
            '-i', bestFrame,
            '-vf', `scale=${scale}`,
            '-q:v', '2',
            '-y', resizedPath,
          ]);
          bestFrame = resizedPath;
        }

        const url = await uploadToStorage(request.supabase, bestFrame, request.userId, 'image');
        return NextResponse.json({ url, strategy: 'best' });
      }

      // For 'specific' or 'middle' strategy
      const outputPath = path.join(tempDir, 'thumbnail.jpg');
      const ffmpegArgs = [
        '-ss', String(timestamp),
        '-i', inputPath,
        '-frames:v', '1',
        '-q:v', '2',
      ];

      if (body.width || body.height) {
        const scale = `${body.width || -1}:${body.height || -1}`;
        ffmpegArgs.push('-vf', `scale=${scale}`);
      }

      ffmpegArgs.push('-y', outputPath);
      await runFFmpeg(ffmpegArgs);

      const url = await uploadToStorage(request.supabase, outputPath, request.userId, 'image');
      return NextResponse.json({ url, strategy: body.strategy, timestamp });
    }
  } finally {
    await cleanupTempDir(tempDir);
  }
});
