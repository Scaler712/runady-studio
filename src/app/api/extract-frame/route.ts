import { NextResponse } from 'next/server';
import { protectedApi, validateBody, ApiError } from '@/lib/api-utils';
import { AuthenticatedRequest } from '@/lib/api-auth';
import { z } from 'zod';
import {
  createTempDir,
  downloadFile,
  extractLastFrame,
  extractAudio,
  getVideoInfo,
  uploadToStorage,
  cleanupTempDir,
} from '@/lib/server/ffmpeg';

export const maxDuration = 60;

const extractFrameSchema = z.object({
  videoUrl: z.string().url(),
  extractAudio: z.boolean().default(false),
});

async function handlePost(request: AuthenticatedRequest) {
  const body = await validateBody(request, extractFrameSchema);
  const { videoUrl, extractAudio: shouldExtractAudio } = body;

  const tempDir = await createTempDir();

  try {
    // Download video
    const videoPath = await downloadFile(videoUrl, tempDir, 'input.mp4');

    // Get video info (check if it has audio)
    const info = await getVideoInfo(videoPath);

    // Extract last frame
    const framePath = await extractLastFrame(videoPath, tempDir);

    // Upload frame to Supabase Storage
    const frameUrl = await uploadToStorage(
      request.supabase,
      framePath,
      request.userId,
      'image',
    );

    let audioUrl: string | undefined;
    if (shouldExtractAudio && info.hasAudio) {
      const audioPath = await extractAudio(videoPath, tempDir);
      audioUrl = await uploadToStorage(
        request.supabase,
        audioPath,
        request.userId,
        'audio',
      );
    }

    return NextResponse.json({
      success: true,
      frameUrl,
      audioUrl,
      videoInfo: {
        width: info.width,
        height: info.height,
        duration: info.duration,
        hasAudio: info.hasAudio,
      },
    });
  } finally {
    await cleanupTempDir(tempDir);
  }
}

export const POST = protectedApi(handlePost, 'videoGeneration', 'video');
