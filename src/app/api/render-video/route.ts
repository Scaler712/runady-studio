import { NextResponse } from 'next/server';
import { spawn } from 'child_process';
import { writeFile, unlink, mkdir } from 'fs/promises';
import path from 'path';
import os from 'os';
import { randomUUID } from 'crypto';
import { protectedApi } from '@/lib/api-utils';
import type { AuthenticatedRequest } from '@/lib/api-utils';

export const maxDuration = 300; // 5 minutes for long renders

interface CaptionWord {
  text: string;
  start: number;
  end: number;
}

interface CaptionConfig {
  enabled: boolean;
  style: 'tiktok' | 'karaoke' | 'bounce' | 'typewriter';
  textColor: string;
  activeColor: string;
  backgroundColor: string;
  position: 'top' | 'center' | 'bottom';
  words?: CaptionWord[];
}

interface EndCardConfig {
  enabled: boolean;
  duration: number;
  logoUrl: string;
  ctaText: string;
  backgroundColor: string;
  blinkCta: boolean;
}

interface MusicConfig {
  enabled: boolean;
  audioUrl: string;
  volume: number;
  autoDuck: boolean;
}

interface TextOverlay {
  id: string;
  text: string;
  startTime: number;
  endTime: number;
  x: number;
  y: number;
  fontSize: number;
  color: string;
}

interface RenderRequest {
  videoUrl: string;
  captions?: CaptionConfig;
  endCard?: EndCardConfig;
  music?: MusicConfig;
  textOverlays?: TextOverlay[];
}

// Helper to convert hex color to FFmpeg format
function hexToFFmpeg(hex: string): string {
  // Remove # if present
  hex = hex.replace('#', '');
  // FFmpeg uses BGR format for some filters, but for drawtext it uses hex
  return hex;
}

// Helper to escape text for FFmpeg
function escapeFFmpegText(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "'\\''")
    .replace(/:/g, '\\:')
    .replace(/\[/g, '\\[')
    .replace(/\]/g, '\\]');
}

// Generate ASS subtitle file for captions
function generateASSFile(
  words: CaptionWord[],
  config: CaptionConfig,
  videoWidth: number,
  videoHeight: number
): string {
  const fontSize = Math.round(videoHeight * 0.05); // 5% of video height
  const marginV = config.position === 'top' ? 50 : config.position === 'center' ? Math.round(videoHeight / 2 - fontSize) : 50;
  const alignment = config.position === 'top' ? 8 : config.position === 'center' ? 5 : 2;

  const textColorBGR = hexToFFmpeg(config.textColor).match(/.{2}/g)?.reverse().join('') || 'FFFFFF';
  const activeColorBGR = hexToFFmpeg(config.activeColor).match(/.{2}/g)?.reverse().join('') || '00D4FF';

  let assContent = `[Script Info]
Title: Video Captions
ScriptType: v4.00+
WrapStyle: 0
PlayResX: ${videoWidth}
PlayResY: ${videoHeight}
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,Arial,${fontSize},&H00${textColorBGR},&H00${activeColorBGR},&H00000000,&H80000000,1,0,0,0,100,100,0,0,1,3,2,${alignment},20,20,${marginV},1
Style: Active,Arial,${fontSize},&H00${activeColorBGR},&H00${activeColorBGR},&H00000000,&H80000000,1,0,0,0,100,100,0,0,1,3,2,${alignment},20,20,${marginV},1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;

  if (config.style === 'karaoke') {
    // Word-by-word highlight using karaoke tags
    let currentLine: CaptionWord[] = [];
    let lineStart = 0;

    words.forEach((word, index) => {
      currentLine.push(word);

      // Create new line every ~5 words or at natural breaks
      if (currentLine.length >= 5 || index === words.length - 1) {
        const lineEnd = word.end;
        const lineText = currentLine.map((w, i) => {
          const duration = Math.round((w.end - w.start) * 100);
          return `{\\k${duration}}${w.text}`;
        }).join(' ');

        const startTime = formatASSTime(lineStart);
        const endTime = formatASSTime(lineEnd + 0.5);
        assContent += `Dialogue: 0,${startTime},${endTime},Default,,0,0,0,,${lineText}\n`;

        lineStart = words[index + 1]?.start || lineEnd;
        currentLine = [];
      }
    });
  } else {
    // TikTok/Bounce/Typewriter - show words with timing
    let currentLine: CaptionWord[] = [];
    let lineStart = 0;

    words.forEach((word, index) => {
      currentLine.push(word);

      if (currentLine.length >= 4 || index === words.length - 1) {
        const lineEnd = word.end;
        const lineText = currentLine.map(w => w.text).join(' ');

        const startTime = formatASSTime(lineStart);
        const endTime = formatASSTime(lineEnd + 0.3);

        // Add animation based on style
        let styledText = lineText;
        if (config.style === 'bounce') {
          styledText = `{\\fad(100,100)\\t(0,100,\\fscx110\\fscy110)\\t(100,200,\\fscx100\\fscy100)}${lineText}`;
        } else if (config.style === 'typewriter') {
          styledText = `{\\fad(0,100)}${lineText}`;
        } else {
          // TikTok style - pop in
          styledText = `{\\fad(50,50)}${lineText}`;
        }

        assContent += `Dialogue: 0,${startTime},${endTime},Default,,0,0,0,,${styledText}\n`;

        lineStart = words[index + 1]?.start || lineEnd;
        currentLine = [];
      }
    });
  }

  return assContent;
}

function formatASSTime(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  return `${hours}:${String(minutes).padStart(2, '0')}:${secs.toFixed(2).padStart(5, '0')}`;
}

// Run FFprobe to get video info
async function getVideoInfo(videoPath: string): Promise<{ width: number; height: number; duration: number }> {
  return new Promise((resolve, reject) => {
    const ffprobe = spawn('ffprobe', [
      '-v', 'quiet',
      '-print_format', 'json',
      '-show_streams',
      '-show_format',
      videoPath
    ]);

    let output = '';
    ffprobe.stdout.on('data', (data) => { output += data; });
    ffprobe.stderr.on('data', (data) => { console.error('ffprobe stderr:', data.toString()); });

    ffprobe.on('close', (code) => {
      if (code !== 0) {
        reject(new Error('ffprobe failed'));
        return;
      }
      try {
        const info = JSON.parse(output);
        const videoStream = info.streams?.find((s: { codec_type: string }) => s.codec_type === 'video');
        resolve({
          width: videoStream?.width || 1080,
          height: videoStream?.height || 1920,
          duration: parseFloat(info.format?.duration || '0')
        });
      } catch {
        resolve({ width: 1080, height: 1920, duration: 0 });
      }
    });
  });
}

// Run FFmpeg command
async function runFFmpeg(args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    console.log('[render] FFmpeg args:', args.join(' '));
    const ffmpeg = spawn('ffmpeg', args);

    let stderr = '';
    ffmpeg.stderr.on('data', (data) => {
      stderr += data.toString();
    });

    ffmpeg.on('close', (code) => {
      if (code !== 0) {
        console.error('[render] FFmpeg failed:', stderr);
        reject(new Error(`FFmpeg failed with code ${code}`));
      } else {
        resolve();
      }
    });
  });
}

export const POST = protectedApi(async (request: AuthenticatedRequest) => {

  const tempDir = path.join(os.tmpdir(), 'video-render-' + randomUUID());
  const tempFiles: string[] = [];

  try {
    const body: RenderRequest = await request.json();
    const { videoUrl, captions, endCard, music, textOverlays } = body;

    if (!videoUrl) {
      return NextResponse.json({ error: 'Video URL is required' }, { status: 400 });
    }

    // Create temp directory
    await mkdir(tempDir, { recursive: true });

    // Download the source video
    console.log('[render] Downloading video:', videoUrl);
    const videoResponse = await fetch(videoUrl);
    if (!videoResponse.ok) {
      throw new Error('Failed to download source video');
    }
    const videoBuffer = Buffer.from(await videoResponse.arrayBuffer());
    const inputPath = path.join(tempDir, 'input.mp4');
    await writeFile(inputPath, videoBuffer);
    tempFiles.push(inputPath);

    // Get video info
    const videoInfo = await getVideoInfo(inputPath);
    console.log('[render] Video info:', videoInfo);

    let currentInput = inputPath;
    let filterComplex: string[] = [];
    let inputIndex = 0;
    let ffmpegInputs: string[] = ['-i', inputPath];

    // Process captions if enabled
    if (captions?.enabled && captions.words && captions.words.length > 0) {
      console.log('[render] Adding captions...');
      const assContent = generateASSFile(captions.words, captions, videoInfo.width, videoInfo.height);
      const assPath = path.join(tempDir, 'captions.ass');
      await writeFile(assPath, assContent);
      tempFiles.push(assPath);

      // Use subtitles filter
      filterComplex.push(`ass='${assPath.replace(/'/g, "'\\''")}'`);
    }

    // Process text overlays if any
    if (textOverlays && textOverlays.length > 0) {
      console.log('[render] Adding text overlays...');
      for (const overlay of textOverlays) {
        const escapedText = escapeFFmpegText(overlay.text);
        const x = `(w*${overlay.x / 100})`;
        const y = `(h*${overlay.y / 100})`;
        const color = hexToFFmpeg(overlay.color);

        filterComplex.push(
          `drawtext=text='${escapedText}':fontsize=${overlay.fontSize}:fontcolor=0x${color}:x=${x}:y=${y}:enable='between(t,${overlay.startTime},${overlay.endTime})'`
        );
      }
    }

    // Build FFmpeg command for main video processing
    let outputPath = path.join(tempDir, 'output.mp4');
    tempFiles.push(outputPath);

    let ffmpegArgs: string[] = [...ffmpegInputs];

    // Add music input if enabled
    if (music?.enabled && music.audioUrl) {
      console.log('[render] Downloading music...');
      const musicResponse = await fetch(music.audioUrl);
      if (musicResponse.ok) {
        const musicBuffer = Buffer.from(await musicResponse.arrayBuffer());
        const musicPath = path.join(tempDir, 'music.mp3');
        await writeFile(musicPath, musicBuffer);
        tempFiles.push(musicPath);

        ffmpegArgs.push('-i', musicPath);
        inputIndex++;

        const volume = music.volume / 100;
        // Mix audio: original at full volume, music at specified volume
        filterComplex.push(`[0:a][${inputIndex}:a]amix=inputs=2:duration=first:dropout_transition=2,volume=${volume}[aout]`);
      }
    }

    // Apply video filters
    if (filterComplex.length > 0) {
      // Separate video and audio filters
      const videoFilters = filterComplex.filter(f => !f.includes('amix') && !f.includes('volume'));
      const audioFilters = filterComplex.filter(f => f.includes('amix') || f.includes('volume'));

      if (videoFilters.length > 0) {
        ffmpegArgs.push('-vf', videoFilters.join(','));
      }

      if (audioFilters.length > 0) {
        ffmpegArgs.push('-filter_complex', audioFilters.join(';'));
        ffmpegArgs.push('-map', '0:v', '-map', '[aout]');
      }
    }

    ffmpegArgs.push(
      '-c:v', 'libx264',
      '-preset', 'fast',
      '-crf', '23',
      '-c:a', 'aac',
      '-b:a', '128k',
      '-y',
      outputPath
    );

    // Run main video processing
    await runFFmpeg(ffmpegArgs);
    currentInput = outputPath;

    // Add end card if enabled
    if (endCard?.enabled && endCard.duration > 0) {
      console.log('[render] Creating end card...');
      const endCardPath = path.join(tempDir, 'endcard.mp4');
      tempFiles.push(endCardPath);

      const bgColor = hexToFFmpeg(endCard.backgroundColor);
      const endCardArgs: string[] = [
        '-f', 'lavfi',
        '-i', `color=c=0x${bgColor}:s=${videoInfo.width}x${videoInfo.height}:d=${endCard.duration}`,
        '-vf', `drawtext=text='${escapeFFmpegText(endCard.ctaText)}':fontsize=${Math.round(videoInfo.height * 0.06)}:fontcolor=white:x=(w-text_w)/2:y=(h-text_h)/2`,
        '-c:v', 'libx264',
        '-t', String(endCard.duration),
        '-y',
        endCardPath
      ];

      await runFFmpeg(endCardArgs);

      // Concatenate main video with end card
      const concatListPath = path.join(tempDir, 'concat.txt');
      await writeFile(concatListPath, `file '${currentInput}'\nfile '${endCardPath}'`);
      tempFiles.push(concatListPath);

      const finalPath = path.join(tempDir, 'final.mp4');
      tempFiles.push(finalPath);

      await runFFmpeg([
        '-f', 'concat',
        '-safe', '0',
        '-i', concatListPath,
        '-c', 'copy',
        '-y',
        finalPath
      ]);

      currentInput = finalPath;
    }

    // Read the final output
    const { readFile } = await import('fs/promises');
    const outputBuffer = await readFile(currentInput);

    // Convert to base64 data URL for now (in production, upload to storage)
    const base64 = outputBuffer.toString('base64');
    const dataUrl = `data:video/mp4;base64,${base64}`;

    // Cleanup temp files
    for (const file of tempFiles) {
      try {
        await unlink(file);
      } catch {}
    }
    try {
      const { rmdir } = await import('fs/promises');
      await rmdir(tempDir);
    } catch {}

    return NextResponse.json({
      success: true,
      videoUrl: dataUrl,
      message: 'Video rendered successfully'
    });

  } catch (error) {
    console.error('[render] Error:', error);

    // Cleanup temp files on error
    for (const file of tempFiles) {
      try {
        await unlink(file);
      } catch {}
    }

    return NextResponse.json({
      error: error instanceof Error ? error.message : 'Rendering failed',
      details: 'FFmpeg may not be installed or video processing failed'
    }, { status: 500 });
  }
});
