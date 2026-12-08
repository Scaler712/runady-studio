import { NextResponse } from 'next/server';
import path from 'path';
import { protectedApi, validateBody, ApiError } from '@/lib/api-utils';
import type { AuthenticatedRequest } from '@/lib/api-utils';
import { videoTrimSchema } from '@/lib/validations';
import {
  createTempDir,
  downloadFile,
  getVideoInfo,
  runFFmpeg,
  uploadToStorage,
  cleanupTempDir,
} from '@/lib/server/ffmpeg';

export const maxDuration = 120;

export const POST = protectedApi(async (request: AuthenticatedRequest) => {
  let tempDir = '';

  try {
    const body = await validateBody(request, videoTrimSchema);
    const { video_url, start_time, end_time } = body;

    if (end_time <= start_time) {
      throw new ApiError('end_time must be greater than start_time', 400);
    }
    {
      tempDir = await createTempDir();
      const inputPath = await downloadFile(video_url, tempDir, 'input.mp4');

      // Validate against actual video duration
      const info = await getVideoInfo(inputPath);
      if (start_time >= info.duration) {
        throw new ApiError(`start_time (${start_time}s) exceeds video duration (${info.duration.toFixed(1)}s)`, 400);
      }

      const outputPath = path.join(tempDir, 'trimmed.mp4');
      const duration = end_time - start_time;

      await runFFmpeg([
        '-i', inputPath,
        '-ss', start_time.toString(),
        '-t', duration.toString(),
        '-c:v', 'libx264',
        '-preset', 'fast',
        '-crf', '23',
        '-c:a', 'aac',
        '-b:a', '128k',
        '-avoid_negative_ts', 'make_zero',
        '-y',
        outputPath,
      ]);

      const finalInfo = await getVideoInfo(outputPath);

      const publicUrl = await uploadToStorage(
        request.supabase,
        outputPath,
        request.userId,
      );

      await cleanupTempDir(tempDir);

      return NextResponse.json({
        success: true,
        url: publicUrl,
        duration: finalInfo.duration,
        original_duration: info.duration,
        start_time,
        end_time,
      });
    }
  } catch (error) {
    if (tempDir) await cleanupTempDir(tempDir);

    if (error instanceof ApiError) throw error;

    console.error('[video/trim] Error:', error);
    throw new ApiError(
      error instanceof Error ? error.message : 'Video trim failed',
      500
    );
  }
}, 'videoGeneration');
