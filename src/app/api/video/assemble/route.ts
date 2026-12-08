import { NextResponse } from 'next/server';
import { writeFile } from 'fs/promises';
import path from 'path';
import { protectedApi, validateBody, ApiError } from '@/lib/api-utils';
import type { AuthenticatedRequest } from '@/lib/api-utils';
import { videoAssembleSchema } from '@/lib/validations';
import {
  createTempDir,
  downloadFile,
  getVideoInfo,
  runFFmpeg,
  uploadToStorage,
  cleanupTempDir,
} from '@/lib/server/ffmpeg';

export const maxDuration = 300;

export const POST = protectedApi(async (request: AuthenticatedRequest) => {

  let tempDir = '';
try {
    const body = await validateBody(request, videoAssembleSchema);
    const { clips, transition, audio_track, voiceover_track } = body;

    // Deduct credits before processing
tempDir = await createTempDir();

    // Download all clips in parallel
    const clipPaths = await Promise.all(
      clips.map((clip, i) =>
        downloadFile(clip.url, tempDir, `clip_${i}.mp4`)
      )
    );

    // Get info for all clips
    const clipInfos = await Promise.all(clipPaths.map(getVideoInfo));

    // Determine target resolution from first clip
    const targetWidth = clipInfos[0].width;
    const targetHeight = clipInfos[0].height;

    // Trim clips if needed and normalize
    const normalizedPaths: string[] = [];
    for (let i = 0; i < clips.length; i++) {
      const clip = clips[i];
      const inputPath = clipPaths[i];
      const normalizedPath = path.join(tempDir, `norm_${i}.mp4`);

      const args: string[] = ['-i', inputPath];

      // Trim if specified
      if (clip.trim_start != null) {
        args.push('-ss', clip.trim_start.toString());
      }
      if (clip.trim_end != null) {
        args.push('-to', clip.trim_end.toString());
      }

      // Normalize resolution and codec for safe concat
      args.push(
        '-vf', `scale=${targetWidth}:${targetHeight}:force_original_aspect_ratio=decrease,pad=${targetWidth}:${targetHeight}:(ow-iw)/2:(oh-ih)/2`,
        '-c:v', 'libx264',
        '-preset', 'fast',
        '-crf', '23',
        '-c:a', 'aac',
        '-b:a', '128k',
        '-ar', '44100',
        '-ac', '2',
        '-y',
        normalizedPath,
      );

      await runFFmpeg(args);
      normalizedPaths.push(normalizedPath);
    }

    let outputPath: string;

    if (transition === 'cut' || !transition) {
      // Simple concat with concat demuxer
      const concatListPath = path.join(tempDir, 'concat.txt');
      const concatContent = normalizedPaths.map(p => `file '${p}'`).join('\n');
      await writeFile(concatListPath, concatContent);

      outputPath = path.join(tempDir, 'assembled.mp4');
      await runFFmpeg([
        '-f', 'concat',
        '-safe', '0',
        '-i', concatListPath,
        '-c', 'copy',
        '-y',
        outputPath,
      ]);
    } else {
      // Transitions (fade/dissolve) using filter_complex
      const fadeDuration = 0.5; // seconds
      outputPath = path.join(tempDir, 'assembled.mp4');

      const inputs = normalizedPaths.flatMap(p => ['-i', p]);
      const filterParts: string[] = [];
      let lastOutput = '[0:v]';
      let lastAudio = '[0:a]';

      for (let i = 1; i < normalizedPaths.length; i++) {
        const outV = i === normalizedPaths.length - 1 ? '[vout]' : `[v${i}]`;
        const outA = i === normalizedPaths.length - 1 ? '[aout]' : `[a${i}]`;

        // Get duration of previous clip for offset
        const prevDuration = clipInfos[i - 1].duration;
        const offset = prevDuration - fadeDuration;

        if (transition === 'fade') {
          filterParts.push(
            `${lastOutput}[${i}:v]xfade=transition=fade:duration=${fadeDuration}:offset=${offset}${outV}`
          );
        } else {
          // dissolve
          filterParts.push(
            `${lastOutput}[${i}:v]xfade=transition=dissolve:duration=${fadeDuration}:offset=${offset}${outV}`
          );
        }

        filterParts.push(
          `${lastAudio}[${i}:a]acrossfade=d=${fadeDuration}${outA}`
        );

        lastOutput = outV;
        lastAudio = outA;
      }

      if (normalizedPaths.length === 1) {
        // Single clip, just copy
        await runFFmpeg(['-i', normalizedPaths[0], '-c', 'copy', '-y', outputPath]);
      } else {
        await runFFmpeg([
          ...inputs,
          '-filter_complex', filterParts.join(';'),
          '-map', '[vout]',
          '-map', '[aout]',
          '-c:v', 'libx264',
          '-preset', 'fast',
          '-crf', '23',
          '-c:a', 'aac',
          '-b:a', '128k',
          '-y',
          outputPath,
        ]);
      }
    }

    // Add background audio if specified
    if (audio_track) {
      const musicPath = await downloadFile(audio_track, tempDir, 'music.mp3');
      const withMusicPath = path.join(tempDir, 'with_music.mp4');

      await runFFmpeg([
        '-i', outputPath,
        '-i', musicPath,
        '-filter_complex', '[0:a][1:a]amix=inputs=2:duration=first:dropout_transition=2[aout]',
        '-map', '0:v',
        '-map', '[aout]',
        '-c:v', 'copy',
        '-c:a', 'aac',
        '-b:a', '128k',
        '-y',
        withMusicPath,
      ]);

      outputPath = withMusicPath;
    }

    // Add voiceover if specified
    if (voiceover_track) {
      const voPath = await downloadFile(voiceover_track, tempDir, 'voiceover.mp3');
      const withVoPath = path.join(tempDir, 'with_vo.mp4');

      // Mix voiceover at full volume, duck existing audio
      await runFFmpeg([
        '-i', outputPath,
        '-i', voPath,
        '-filter_complex',
        '[0:a]volume=0.3[bg];[bg][1:a]amix=inputs=2:duration=first:dropout_transition=2[aout]',
        '-map', '0:v',
        '-map', '[aout]',
        '-c:v', 'copy',
        '-c:a', 'aac',
        '-b:a', '128k',
        '-y',
        withVoPath,
      ]);

      outputPath = withVoPath;
    }

    // Get final video info
    const finalInfo = await getVideoInfo(outputPath);

    // Upload to storage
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
      width: finalInfo.width,
      height: finalInfo.height,
      clips_count: clips.length,
    });
  } catch (error) {
    if (tempDir) await cleanupTempDir(tempDir);

    // Refund credits on failure
if (error instanceof ApiError) throw error;

    console.error('[video/assemble] Error:', error);
    throw new ApiError(
      error instanceof Error ? error.message : 'Video assembly failed',
      500
    );
  }
}, 'videoGeneration');
