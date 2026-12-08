import { NextResponse } from 'next/server';
import path from 'path';
import { protectedApi, validateBody, ApiError } from '@/lib/api-utils';
import type { AuthenticatedRequest } from '@/lib/api-utils';
import { videoOptimizeSchema } from '@/lib/validations';
import {
  createTempDir,
  downloadFile,
  getVideoInfo,
  runFFmpeg,
  uploadToStorage,
  cleanupTempDir,
} from '@/lib/server/ffmpeg';

export const maxDuration = 180;

interface PlatformSpec {
  maxDuration: number;
  width: number;
  height: number;
  aspectRatio: string;
  maxBitrate: string;
  fps: number;
}

const PLATFORM_SPECS: Record<string, PlatformSpec> = {
  instagram_reels: {
    maxDuration: 90,
    width: 1080,
    height: 1920,
    aspectRatio: '9:16',
    maxBitrate: '25M',
    fps: 30,
  },
  tiktok: {
    maxDuration: 600,
    width: 1080,
    height: 1920,
    aspectRatio: '9:16',
    maxBitrate: '20M',
    fps: 30,
  },
  youtube_shorts: {
    maxDuration: 60,
    width: 1080,
    height: 1920,
    aspectRatio: '9:16',
    maxBitrate: '20M',
    fps: 30,
  },
  facebook: {
    maxDuration: 240,
    width: 1080,
    height: 1080,
    aspectRatio: '1:1',
    maxBitrate: '16M',
    fps: 30,
  },
};

export const POST = protectedApi(async (request: AuthenticatedRequest) => {
  let tempDir = '';

  try {
    const body = await validateBody(request, videoOptimizeSchema);
    const { video_url, platform } = body;

    const spec = PLATFORM_SPECS[platform];
    if (!spec) {
      throw new ApiError(`Unknown platform: ${platform}`, 400);
    }
    {
      tempDir = await createTempDir();
      const inputPath = await downloadFile(video_url, tempDir, 'input.mp4');
      const info = await getVideoInfo(inputPath);

      const outputPath = path.join(tempDir, `optimized_${platform}.mp4`);

      // Build FFmpeg args for platform optimization
      const args: string[] = ['-i', inputPath];

      // Trim to max duration if needed
      if (info.duration > spec.maxDuration) {
        args.push('-t', spec.maxDuration.toString());
      }

      // Scale and crop to target aspect ratio
      const inputAR = info.width / info.height;
      const targetAR = spec.width / spec.height;

      let scaleFilter: string;
      if (Math.abs(inputAR - targetAR) < 0.01) {
        // Same aspect ratio, just scale
        scaleFilter = `scale=${spec.width}:${spec.height}`;
      } else if (inputAR > targetAR) {
        // Input is wider - crop sides
        scaleFilter = `scale=-1:${spec.height},crop=${spec.width}:${spec.height}`;
      } else {
        // Input is taller - crop top/bottom
        scaleFilter = `scale=${spec.width}:-1,crop=${spec.width}:${spec.height}`;
      }

      args.push(
        '-vf', scaleFilter,
        '-r', spec.fps.toString(),
        '-c:v', 'libx264',
        '-preset', 'fast',
        '-crf', '23',
        '-maxrate', spec.maxBitrate,
        '-bufsize', `${parseInt(spec.maxBitrate) * 2}M`,
        '-c:a', 'aac',
        '-b:a', '128k',
        '-ar', '44100',
        '-movflags', '+faststart',
        '-y',
        outputPath,
      );

      await runFFmpeg(args);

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
        platform,
        duration: finalInfo.duration,
        width: finalInfo.width,
        height: finalInfo.height,
        original: {
          duration: info.duration,
          width: info.width,
          height: info.height,
        },
        trimmed: info.duration > spec.maxDuration,
        spec: {
          maxDuration: spec.maxDuration,
          aspectRatio: spec.aspectRatio,
        },
      });
    }
  } catch (error) {
    if (tempDir) await cleanupTempDir(tempDir);

    if (error instanceof ApiError) throw error;

    console.error('[video/optimize] Error:', error);
    throw new ApiError(
      error instanceof Error ? error.message : 'Video optimization failed',
      500
    );
  }
}, 'videoGeneration');
