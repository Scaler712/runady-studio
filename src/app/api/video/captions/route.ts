import { NextResponse } from 'next/server';
import { writeFile } from 'fs/promises';
import path from 'path';
import { protectedApi, validateBody, ApiError } from '@/lib/api-utils';
import type { AuthenticatedRequest } from '@/lib/api-utils';
import { videoCaptionsSchema } from '@/lib/validations';
import { getUserApiKeysFromDB, requireApiKey } from '@/lib/api-keys';
import {
  createTempDir,
  downloadFile,
  getVideoInfo,
  runFFmpeg,
  uploadToStorage,
  cleanupTempDir,
} from '@/lib/server/ffmpeg';

export const maxDuration = 300;

interface WhisperWord {
  word: string;
  start: number;
  end: number;
}

interface WhisperSegment {
  text: string;
  start: number;
  end: number;
  words?: WhisperWord[];
}

/** Transcribe audio using OpenAI Whisper API */
async function transcribeWithWhisper(audioPath: string, apiKey: string): Promise<WhisperSegment[]> {
  const { readFile: readFileAsync } = await import('fs/promises');
  const audioBuffer = await readFileAsync(audioPath);

  const formData = new FormData();
  formData.append('file', new Blob([audioBuffer], { type: 'audio/mp3' }), 'audio.mp3');
  formData.append('model', 'whisper-1');
  formData.append('response_format', 'verbose_json');
  formData.append('timestamp_granularities[]', 'word');
  formData.append('timestamp_granularities[]', 'segment');

  const response = await fetch('https://api.openai.com/v1/audio/transcriptions', {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${apiKey}` },
    body: formData,
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new ApiError(`Whisper transcription failed: ${errText}`, 500);
  }

  const result = await response.json();
  return result.segments || [];
}

/** Generate SRT subtitle content from segments */
function generateSRT(segments: WhisperSegment[]): string {
  return segments
    .map((seg, i) => {
      const start = formatSRTTime(seg.start);
      const end = formatSRTTime(seg.end);
      return `${i + 1}\n${start} --> ${end}\n${seg.text.trim()}\n`;
    })
    .join('\n');
}

/** Generate VTT subtitle content from segments */
function generateVTT(segments: WhisperSegment[]): string {
  const cues = segments
    .map((seg) => {
      const start = formatVTTTime(seg.start);
      const end = formatVTTTime(seg.end);
      return `${start} --> ${end}\n${seg.text.trim()}`;
    })
    .join('\n\n');
  return `WEBVTT\n\n${cues}\n`;
}

/** Generate ASS subtitle file for burning into video */
function generateASS(
  segments: WhisperSegment[],
  style: {
    font?: string;
    fontSize?: number;
    fontColor?: string;
    backgroundColor?: string;
    position?: 'top' | 'center' | 'bottom';
    karaoke?: boolean;
  },
  videoWidth: number,
  videoHeight: number,
): string {
  const fontSize = style.fontSize || Math.round(videoHeight * 0.045);
  const alignment = style.position === 'top' ? 8 : style.position === 'center' ? 5 : 2;
  const marginV = style.position === 'top' ? 40 : style.position === 'center' ? Math.round(videoHeight / 2 - fontSize) : 40;
  const fontName = style.font || 'Arial';

  // Parse colors to ASS BGR format
  const textColor = hexToASSColor(style.fontColor || '#FFFFFF');
  const bgColor = style.backgroundColor
    ? hexToASSColor(style.backgroundColor)
    : '&H80000000';

  let content = `[Script Info]
Title: Runady Auto Captions
ScriptType: v4.00+
WrapStyle: 0
PlayResX: ${videoWidth}
PlayResY: ${videoHeight}
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,${fontName},${fontSize},${textColor},&H00FFFFFF,&H00000000,${bgColor},1,0,0,0,100,100,0,0,3,2,1,${alignment},20,20,${marginV},1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;

  if (style.karaoke) {
    // Word-by-word karaoke highlighting
    for (const seg of segments) {
      if (!seg.words || seg.words.length === 0) {
        const start = formatASSTime(seg.start);
        const end = formatASSTime(seg.end);
        content += `Dialogue: 0,${start},${end},Default,,0,0,0,,${seg.text.trim()}\n`;
        continue;
      }

      // Group words into lines of ~5 words
      for (let i = 0; i < seg.words.length; i += 5) {
        const chunk = seg.words.slice(i, i + 5);
        const lineStart = formatASSTime(chunk[0].start);
        const lineEnd = formatASSTime(chunk[chunk.length - 1].end + 0.3);
        const lineText = chunk
          .map((w) => {
            const dur = Math.round((w.end - w.start) * 100);
            return `{\\k${dur}}${w.word.trim()}`;
          })
          .join(' ');
        content += `Dialogue: 0,${lineStart},${lineEnd},Default,,0,0,0,,${lineText}\n`;
      }
    }
  } else {
    for (const seg of segments) {
      const start = formatASSTime(seg.start);
      const end = formatASSTime(seg.end);
      content += `Dialogue: 0,${start},${end},Default,,0,0,0,,{\\fad(100,100)}${seg.text.trim()}\n`;
    }
  }

  return content;
}

function hexToASSColor(hex: string): string {
  hex = hex.replace('#', '');
  const r = parseInt(hex.substring(0, 2), 16);
  const g = parseInt(hex.substring(2, 4), 16);
  const b = parseInt(hex.substring(4, 6), 16);
  return `&H00${b.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${r.toString(16).padStart(2, '0')}`.toUpperCase();
}

function formatASSTime(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return `${h}:${String(m).padStart(2, '0')}:${s.toFixed(2).padStart(5, '0')}`;
}

function formatSRTTime(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  const ms = Math.round((seconds % 1) * 1000);
  return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')},${ms.toString().padStart(3, '0')}`;
}

function formatVTTTime(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  const ms = Math.round((seconds % 1) * 1000);
  return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}.${ms.toString().padStart(3, '0')}`;
}

export const POST = protectedApi(async (request: AuthenticatedRequest) => {
  let tempDir = '';

  try {
    const body = await validateBody(request, videoCaptionsSchema);
    const { video_url, burn_in, style } = body;

    // Get user's OpenAI API key via BYOK
    const userKeys = await getUserApiKeysFromDB(request.userId);
    const openaiResult = requireApiKey(userKeys, "openai", "OpenAI");
    if (!openaiResult.valid) {
      throw new ApiError(openaiResult.error, 400);
    }

    {
      tempDir = await createTempDir();
      const inputPath = await downloadFile(video_url, tempDir, 'input.mp4');

      // Extract audio for Whisper
      const audioPath = path.join(tempDir, 'audio.mp3');
      await runFFmpeg([
        '-i', inputPath,
        '-vn',
        '-acodec', 'libmp3lame',
        '-b:a', '64k',
        '-ar', '16000',
        '-ac', '1',
        '-y',
        audioPath,
      ]);

      // Transcribe with Whisper
      console.log('[video/captions] Transcribing with Whisper...');
      const segments = await transcribeWithWhisper(audioPath, openaiResult.key);

      if (segments.length === 0) {
        throw new ApiError('No speech detected in the video', 400);
      }

      // Generate subtitle files
      const srtContent = generateSRT(segments);
      const vttContent = generateVTT(segments);

      // Upload SRT file
      const srtPath = path.join(tempDir, 'captions.srt');
      await writeFile(srtPath, srtContent);
      const srtUrl = await uploadToStorage(request.supabase, srtPath, request.userId, 'audio');

      // Upload VTT file
      const vttPath = path.join(tempDir, 'captions.vtt');
      await writeFile(vttPath, vttContent);
      const vttUrl = await uploadToStorage(request.supabase, vttPath, request.userId, 'audio');

      let captionedVideoUrl: string | null = null;

      // Burn captions into video if requested
      if (burn_in) {
        const videoInfo = await getVideoInfo(inputPath);
        const assContent = generateASS(
          segments,
          {
            font: style?.font,
            fontSize: style?.fontSize,
            fontColor: style?.fontColor,
            backgroundColor: style?.backgroundColor,
            position: style?.position,
            karaoke: style?.animation === 'karaoke',
          },
          videoInfo.width,
          videoInfo.height,
        );

        const assPath = path.join(tempDir, 'captions.ass');
        await writeFile(assPath, assContent);

        const outputPath = path.join(tempDir, 'captioned.mp4');
        await runFFmpeg([
          '-i', inputPath,
          '-vf', `ass='${assPath.replace(/'/g, "'\\''")}'`,
          '-c:v', 'libx264',
          '-preset', 'fast',
          '-crf', '23',
          '-c:a', 'copy',
          '-y',
          outputPath,
        ]);

        captionedVideoUrl = await uploadToStorage(
          request.supabase,
          outputPath,
          request.userId,
        );
      }

      await cleanupTempDir(tempDir);

      const fullText = segments.map(s => s.text.trim()).join(' ');

      return NextResponse.json({
        success: true,
        transcript: fullText,
        segments: segments.map(s => ({
          text: s.text.trim(),
          start: s.start,
          end: s.end,
          words: s.words?.map(w => ({ word: w.word.trim(), start: w.start, end: w.end })),
        })),
        srt_url: srtUrl,
        vtt_url: vttUrl,
        captioned_video_url: captionedVideoUrl,
      });
    }
  } catch (error) {
    if (tempDir) await cleanupTempDir(tempDir);

    if (error instanceof ApiError) throw error;

    console.error('[video/captions] Error:', error);
    throw new ApiError(
      error instanceof Error ? error.message : 'Caption generation failed',
      500
    );
  }
}, 'videoGeneration');
