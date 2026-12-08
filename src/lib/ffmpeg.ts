import { FFmpeg } from '@ffmpeg/ffmpeg';
import { fetchFile, toBlobURL } from '@ffmpeg/util';

let ffmpeg: FFmpeg | null = null;
let loaded = false;

export async function getFFmpeg(): Promise<FFmpeg> {
  if (ffmpeg && loaded) return ffmpeg;

  ffmpeg = new FFmpeg();

  // Load FFmpeg with CORS-enabled URLs
  const baseURL = 'https://unpkg.com/@ffmpeg/core@0.12.6/dist/esm';
  
  await ffmpeg.load({
    coreURL: await toBlobURL(`${baseURL}/ffmpeg-core.js`, 'text/javascript'),
    wasmURL: await toBlobURL(`${baseURL}/ffmpeg-core.wasm`, 'application/wasm'),
  });

  loaded = true;
  return ffmpeg;
}

export async function trimVideo(
  videoUrl: string,
  startTime: number,
  endTime: number,
  onProgress?: (progress: number) => void
): Promise<string> {
  const ffmpeg = await getFFmpeg();
  
  ffmpeg.on('progress', ({ progress }) => {
    onProgress?.(Math.round(progress * 100));
  });

  // Fetch the video file
  const videoData = await fetchFile(videoUrl);
  await ffmpeg.writeFile('input.mp4', videoData);

  const duration = endTime - startTime;

  // Trim the video
  await ffmpeg.exec([
    '-i', 'input.mp4',
    '-ss', startTime.toString(),
    '-t', duration.toString(),
    '-c', 'copy',
    '-avoid_negative_ts', 'make_zero',
    'output.mp4'
  ]);

  // Read the output
  const data = await ffmpeg.readFile('output.mp4') as Uint8Array;
  const blob = new Blob([new Uint8Array(data)], { type: 'video/mp4' });
  
  // Cleanup
  await ffmpeg.deleteFile('input.mp4');
  await ffmpeg.deleteFile('output.mp4');

  return URL.createObjectURL(blob);
}

export interface TextOverlayConfig {
  text: string;
  fontFamily?: string;
  fontSize?: number;
  fontWeight?: string;
  textColor?: string;
  outlineColor?: string;
  outlineWidth?: number;
  position?: 'top' | 'middle' | 'bottom';
  yOffset?: number; // Custom Y position (0-100%)
  sidePadding?: number;
  bgStyle?: 'none' | 'solid' | 'pill' | 'highlight' | 'gradient';
}

export async function addTextOverlay(
  videoUrl: string,
  config: TextOverlayConfig,
  onProgress?: (progress: number) => void
): Promise<string> {
  const ffmpeg = await getFFmpeg();
  
  ffmpeg.on('progress', ({ progress }) => {
    onProgress?.(Math.round(progress * 100));
  });

  const {
    text,
    fontSize = 48,
    textColor = '#ffffff',
    outlineColor = '#000000',
    outlineWidth = 2,
    position = 'bottom',
    yOffset,
    sidePadding = 5,
    bgStyle = 'none',
  } = config;

  // Fetch the video file
  const videoData = await fetchFile(videoUrl);
  await ffmpeg.writeFile('input.mp4', videoData);

  // Calculate Y position
  let y: string;
  if (yOffset !== undefined) {
    y = `h*${yOffset / 100}`;
  } else {
    switch (position) {
      case 'top': y = 'h*0.1'; break;
      case 'middle': y = '(h-th)/2'; break;
      case 'bottom': default: y = 'h*0.85-th'; break;
    }
  }

  // Convert hex color to FFmpeg format
  const ffmpegColor = textColor.replace('#', '');
  const ffmpegOutline = outlineColor.replace('#', '');

  // Escape special characters in text for FFmpeg
  const escapedText = text
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/:/g, '\\:')
    .replace(/\[/g, '\\[')
    .replace(/\]/g, '\\]');

  // Build drawtext filter
  let drawtext = `drawtext=text='${escapedText}':fontsize=${fontSize}:fontcolor=0x${ffmpegColor}:x=(w-tw)/2:y=${y}`;
  
  // Add border/outline
  if (outlineWidth > 0) {
    drawtext += `:borderw=${outlineWidth}:bordercolor=0x${ffmpegOutline}`;
  }

  // Add box/background based on style
  if (bgStyle === 'solid' || bgStyle === 'pill') {
    drawtext += `:box=1:boxcolor=black@0.7:boxborderw=${bgStyle === 'pill' ? 15 : 8}`;
  } else if (bgStyle === 'highlight') {
    drawtext += `:box=1:boxcolor=yellow@1.0:boxborderw=5`;
  }

  // Apply the filter
  await ffmpeg.exec([
    '-i', 'input.mp4',
    '-vf', drawtext,
    '-c:a', 'copy',
    '-preset', 'ultrafast',
    'output.mp4'
  ]);

  // Read the output
  const data = await ffmpeg.readFile('output.mp4') as Uint8Array;
  const blob = new Blob([new Uint8Array(data)], { type: 'video/mp4' });
  
  // Cleanup
  await ffmpeg.deleteFile('input.mp4');
  await ffmpeg.deleteFile('output.mp4');

  return URL.createObjectURL(blob);
}

export interface CaptionWord {
  text: string;
  start: number;
  end: number;
}

export async function addCaptions(
  videoUrl: string,
  captions: CaptionWord[],
  config: {
    fontSize?: number;
    textColor?: string;
    bgColor?: string;
    position?: 'top' | 'center' | 'bottom';
    maxWords?: number;
  },
  onProgress?: (progress: number) => void
): Promise<string> {
  const ffmpeg = await getFFmpeg();
  
  ffmpeg.on('progress', ({ progress }) => {
    onProgress?.(Math.round(progress * 100));
  });

  const {
    fontSize = 24,
    textColor = '#ffffff',
    bgColor = 'black',
    position = 'bottom',
    maxWords = 3,
  } = config;

  // Fetch the video file
  const videoData = await fetchFile(videoUrl);
  await ffmpeg.writeFile('input.mp4', videoData);

  // Group captions by maxWords
  const groups: { text: string; start: number; end: number }[] = [];
  for (let i = 0; i < captions.length; i += maxWords) {
    const chunk = captions.slice(i, i + maxWords);
    groups.push({
      text: chunk.map(w => w.text).join(' '),
      start: chunk[0].start,
      end: chunk[chunk.length - 1].end,
    });
  }

  // Create ASS subtitle file
  const assContent = generateASSFile(groups, {
    fontSize,
    textColor,
    bgColor,
    position,
  });

  await ffmpeg.writeFile('subs.ass', assContent);

  // Calculate Y position for ASS
  let yPos = 10; // Bottom by default
  if (position === 'top') yPos = 90;
  else if (position === 'center') yPos = 50;

  // Burn subtitles into video
  await ffmpeg.exec([
    '-i', 'input.mp4',
    '-vf', `ass=subs.ass`,
    '-c:a', 'copy',
    '-preset', 'ultrafast',
    'output.mp4'
  ]);

  // Read the output
  const data = await ffmpeg.readFile('output.mp4') as Uint8Array;
  const blob = new Blob([new Uint8Array(data)], { type: 'video/mp4' });
  
  // Cleanup
  await ffmpeg.deleteFile('input.mp4');
  await ffmpeg.deleteFile('subs.ass');
  await ffmpeg.deleteFile('output.mp4');

  return URL.createObjectURL(blob);
}

function generateASSFile(
  captions: { text: string; start: number; end: number }[],
  config: {
    fontSize: number;
    textColor: string;
    bgColor: string;
    position: string;
  }
): string {
  const { fontSize, textColor, bgColor, position } = config;
  
  // Convert hex to ASS color format (BGR)
  const assColor = hexToASSColor(textColor);
  const assBg = bgColor === 'transparent' ? '&H00000000' : hexToASSColor(bgColor);

  // Calculate alignment (2=bottom center, 5=center, 8=top center)
  let alignment = 2;
  if (position === 'top') alignment = 8;
  else if (position === 'center') alignment = 5;

  const header = `[Script Info]
Title: Auto-generated captions
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,Arial,${fontSize},${assColor},&H00FFFFFF,&H00000000,${assBg},1,0,0,0,100,100,0,0,3,2,0,${alignment},50,50,50,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;

  const events = captions.map(cap => {
    const start = secondsToASSTime(cap.start);
    const end = secondsToASSTime(cap.end);
    const text = cap.text.replace(/\n/g, '\\N');
    return `Dialogue: 0,${start},${end},Default,,0,0,0,,${text}`;
  }).join('\n');

  return header + events;
}

function hexToASSColor(hex: string): string {
  // Remove # if present
  hex = hex.replace('#', '');
  
  // Parse RGB
  const r = parseInt(hex.substring(0, 2), 16);
  const g = parseInt(hex.substring(2, 4), 16);
  const b = parseInt(hex.substring(4, 6), 16);
  
  // ASS uses &HAABBGGRR format
  return `&H00${b.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${r.toString(16).padStart(2, '0')}`.toUpperCase();
}

function secondsToASSTime(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  const cs = Math.floor((seconds % 1) * 100);
  return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}.${cs.toString().padStart(2, '0')}`;
}

export function isFFmpegSupported(): boolean {
  return typeof SharedArrayBuffer !== 'undefined';
}

// ---------------------------------------------------------------------------
// Color Grade — apply color correction filters to a video
// ---------------------------------------------------------------------------

export interface ColorGradeParams {
  temperature: number;   // -100 to +100
  tint: number;          // -100 to +100
  saturation: number;    // -100 to +100
  exposure: number;      // -100 to +100
  contrast: number;      // -100 to +100
  highlights: number;    // -100 to +100
  shadows: number;       // -100 to +100
  fade: number;          // 0 to +100
  grain: number;         // 0 to +100
  vignette: number;      // 0 to +100
}

function buildColorGradeFilterChain(params: ColorGradeParams): string {
  const filters: string[] = [];

  const { temperature: temp, tint, saturation: sat, exposure: exp, contrast: con, highlights: hi, shadows: sh, fade, grain, vignette } = params;

  // 1. Color temperature via colorbalance (WASM doesn't have colortemperature)
  // Warm = boost red+yellow in shadows/mids, cool = boost blue
  if (temp !== 0) {
    const t = temp / 100;
    if (t > 0) {
      // Warm: boost reds, reduce blues
      filters.push(`colorbalance=rs=${(t * 0.3).toFixed(3)}:gs=${(t * 0.05).toFixed(3)}:bs=${(-t * 0.3).toFixed(3)}:rm=${(t * 0.2).toFixed(3)}:bm=${(-t * 0.2).toFixed(3)}`);
    } else {
      // Cool: boost blues, reduce reds
      filters.push(`colorbalance=rs=${(t * 0.3).toFixed(3)}:bs=${(-t * 0.3).toFixed(3)}:rm=${(t * 0.2).toFixed(3)}:bm=${(-t * 0.2).toFixed(3)}`);
    }
  }

  // 2. Tint (green-magenta shift)
  if (tint !== 0) {
    const tintVal = (tint / 100) * 0.3;
    filters.push(`colorbalance=gm=${(-tintVal).toFixed(3)}:gh=${(-tintVal).toFixed(3)}:gs=${(-tintVal).toFixed(3)}`);
  }

  // 3. Exposure + Contrast + Saturation via eq filter
  const eqParts: string[] = [];

  if (exp !== 0) {
    eqParts.push(`brightness=${(exp / 100 * 0.3).toFixed(3)}`);
  }
  if (con !== 0) {
    const contrast = 1.0 + (con / 100) * (con > 0 ? 1.0 : 0.5);
    eqParts.push(`contrast=${contrast.toFixed(3)}`);
  }
  if (sat !== 0) {
    const saturation = Math.max(0, 1.0 + (sat / 100));
    eqParts.push(`saturation=${saturation.toFixed(3)}`);
  }

  if (eqParts.length > 0) {
    filters.push(`eq=${eqParts.join(':')}`);
  }

  // 4. Highlights + Shadows + Fade via curves
  if (hi !== 0 || sh !== 0 || fade !== 0) {
    const fadeVal = Math.min(fade, 100) / 100 * 0.15;
    const shadowLift = (sh / 100) * 0.15;
    const highlightShift = (hi / 100) * 0.2;

    const blackOut = Math.max(0, Math.min(1, fadeVal));
    const shadowMid = Math.max(0, Math.min(1, 0.25 + shadowLift));
    const highlightMid = Math.max(0, Math.min(1, 0.75 + highlightShift));

    filters.push(`curves=all='0/${blackOut.toFixed(3)} 0.25/${shadowMid.toFixed(3)} 0.5/0.5 0.75/${highlightMid.toFixed(3)} 1/1'`);
  }

  // 5. Film grain via noise filter
  if (grain > 0) {
    const noiseStrength = Math.round((grain / 100) * 30);
    filters.push(`noise=alls=${noiseStrength}:allf=t`);
  }

  // 6. Vignette
  if (vignette > 0) {
    const vignetteAngle = (vignette / 100) * 0.8;
    filters.push(`vignette=angle=${vignetteAngle.toFixed(3)}`);
  }

  return filters.length > 0 ? filters.join(',') : 'null';
}

export async function colorGradeVideo(
  videoUrl: string,
  params: ColorGradeParams,
  onProgress?: (progress: number) => void,
): Promise<Blob> {
  const ffmpeg = await getFFmpeg();

  ffmpeg.on('progress', ({ progress }) => {
    onProgress?.(Math.round(progress * 100));
  });

  const videoData = await fetchFile(videoUrl);
  await ffmpeg.writeFile('input.mp4', videoData);

  const filterChain = buildColorGradeFilterChain(params);
  console.log('[ColorGrade WASM] filter chain:', filterChain);

  await ffmpeg.exec([
    '-i', 'input.mp4',
    '-vf', filterChain,
    '-c:a', 'copy',
    '-preset', 'ultrafast',
    'output.mp4',
  ]);

  const data = await ffmpeg.readFile('output.mp4') as Uint8Array;
  const blob = new Blob([new Uint8Array(data)], { type: 'video/mp4' });

  await ffmpeg.deleteFile('input.mp4');
  await ffmpeg.deleteFile('output.mp4');

  return blob;
}
