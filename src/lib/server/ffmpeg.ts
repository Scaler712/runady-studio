import { spawn } from 'child_process';
import { writeFile, unlink, mkdir, readFile, rm } from 'fs/promises';
import path from 'path';
import os from 'os';
import { randomUUID } from 'crypto';
import { SupabaseClient } from '@supabase/supabase-js';

const BUCKET_NAME = 'Media';

const FFMPEG_BIN = 'ffmpeg';

export interface VideoInfo {
  width: number;
  height: number;
  duration: number;
  hasAudio: boolean;
}

/** Create a unique temp directory for FFmpeg operations */
export async function createTempDir(): Promise<string> {
  const dir = path.join(os.tmpdir(), 'runady-ffmpeg-' + randomUUID());
  await mkdir(dir, { recursive: true });
  return dir;
}

/** Download a file from URL to a temp path */
export async function downloadFile(url: string, tempDir: string, filename: string): Promise<string> {
  const filePath = path.join(tempDir, filename);
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to download ${url}: ${response.status} ${response.statusText}`);
  }
  const buffer = Buffer.from(await response.arrayBuffer());
  await writeFile(filePath, buffer);
  return filePath;
}

/** Get video metadata via ffprobe */
export async function getVideoInfo(videoPath: string): Promise<VideoInfo> {
  return new Promise((resolve, reject) => {
    const ffprobe = spawn('ffprobe', [
      '-v', 'quiet',
      '-print_format', 'json',
      '-show_streams',
      '-show_format',
      videoPath,
    ]);

    let output = '';
    let stderr = '';
    ffprobe.stdout.on('data', (data) => { output += data; });
    ffprobe.stderr.on('data', (data) => { stderr += data.toString(); });

    ffprobe.on('close', (code) => {
      if (code !== 0) {
        reject(new Error(`ffprobe failed (code ${code}): ${stderr}`));
        return;
      }
      try {
        const info = JSON.parse(output);
        const videoStream = info.streams?.find((s: { codec_type: string }) => s.codec_type === 'video');
        const audioStream = info.streams?.find((s: { codec_type: string }) => s.codec_type === 'audio');
        resolve({
          width: videoStream?.width || 1080,
          height: videoStream?.height || 1920,
          duration: parseFloat(info.format?.duration || '0'),
          hasAudio: !!audioStream,
        });
      } catch {
        resolve({ width: 1080, height: 1920, duration: 0, hasAudio: false });
      }
    });
  });
}

/** Run an FFmpeg command and wait for completion */
export async function runFFmpeg(args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    console.log('[ffmpeg] bin:', FFMPEG_BIN, 'args:', args.join(' '));
    const ffmpeg = spawn(FFMPEG_BIN, args);

    let stderr = '';
    ffmpeg.stderr.on('data', (data) => { stderr += data.toString(); });

    ffmpeg.on('close', (code) => {
      if (code !== 0) {
        console.error('[ffmpeg] stderr:', stderr);
        reject(new Error(`FFmpeg failed with code ${code}`));
      } else {
        resolve();
      }
    });
  });
}

/** Upload a processed file buffer to Supabase Storage and return public URL */
export async function uploadToStorage(
  supabase: SupabaseClient,
  filePath: string,
  userId: string,
  type: 'video' | 'audio' | 'image' = 'video'
): Promise<string> {
  const buffer = await readFile(filePath);
  const ext = path.extname(filePath).slice(1) || 'mp4';
  const storagePath = `${userId}/${type}/${Date.now()}-${randomUUID().slice(0, 8)}.${ext}`;

  const { data, error } = await supabase.storage
    .from(BUCKET_NAME)
    .upload(storagePath, buffer, {
      contentType: type === 'video' ? 'video/mp4' : type === 'audio' ? 'audio/mp3' : 'image/png',
      cacheControl: '3600',
      upsert: false,
    });

  if (error) {
    throw new Error(`Storage upload failed: ${error.message}`);
  }

  const { data: urlData } = supabase.storage
    .from(BUCKET_NAME)
    .getPublicUrl(data.path);

  return urlData.publicUrl;
}

/** Extract the last frame from a video file as a JPEG image */
export async function extractLastFrame(videoPath: string, tempDir: string): Promise<string> {
  const outputPath = path.join(tempDir, 'last-frame.jpg');
  // Seek to 0.1s before end and grab 1 frame — fast and reliable
  await runFFmpeg([
    '-sseof', '-0.1',
    '-i', videoPath,
    '-frames:v', '1',
    '-q:v', '2',
    '-y',
    outputPath,
  ]);
  return outputPath;
}

/** Extract audio track from a video file as MP3 */
export async function extractAudio(videoPath: string, tempDir: string): Promise<string> {
  const outputPath = path.join(tempDir, 'audio.mp3');
  await runFFmpeg([
    '-i', videoPath,
    '-vn',
    '-acodec', 'libmp3lame',
    '-q:a', '2',
    '-y',
    outputPath,
  ]);
  return outputPath;
}

/** Clean up a temp directory and all files in it */
export async function cleanupTempDir(tempDir: string): Promise<void> {
  try {
    await rm(tempDir, { recursive: true, force: true });
  } catch {
    // Ignore cleanup errors
  }
}

/** Format seconds to FFmpeg time string (HH:MM:SS.mmm) */
export function formatTime(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toFixed(3).padStart(6, '0')}`;
}

/** Escape text for FFmpeg filters */
export function escapeFFmpegText(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "'\\''")
    .replace(/:/g, '\\:')
    .replace(/\[/g, '\\[')
    .replace(/\]/g, '\\]');
}
