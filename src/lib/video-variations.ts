import { FFmpeg } from '@ffmpeg/ffmpeg';
import { fetchFile } from '@ffmpeg/util';

let ffmpeg: FFmpeg | null = null;
let loaded = false;

async function loadAsBlobURL(url: string, mimeType: string): Promise<string> {
  console.log('[FFmpeg] Fetching:', url);
  const response = await fetch(url, { mode: 'cors' });
  if (!response.ok) {
    throw new Error(`Failed to fetch ${url}: ${response.status}`);
  }
  const blob = await response.blob();
  return URL.createObjectURL(new Blob([blob], { type: mimeType }));
}

export async function getFFmpeg(): Promise<FFmpeg> {
  if (ffmpeg && loaded) return ffmpeg;

  ffmpeg = new FFmpeg();

  ffmpeg.on('log', ({ message }) => {
    console.log('[FFmpeg Log]', message);
  });

  try {
    const baseURL = 'https://unpkg.com/@ffmpeg/core@0.12.6/dist/umd';
    console.log('[FFmpeg] Loading from:', baseURL);
    
    const coreURL = await loadAsBlobURL(`${baseURL}/ffmpeg-core.js`, 'text/javascript');
    const wasmURL = await loadAsBlobURL(`${baseURL}/ffmpeg-core.wasm`, 'application/wasm');
    
    await ffmpeg.load({ coreURL, wasmURL });
    console.log('[FFmpeg] Loaded successfully!');
    loaded = true;
    return ffmpeg;
  } catch (error) {
    console.error('[FFmpeg] Failed to load:', error);
    throw new Error(`FFmpeg failed to load: ${error instanceof Error ? error.message : String(error)}`);
  }
}

export interface VariationConfig {
  cropEnabled: boolean;
  cropIntensity: 'low' | 'medium' | 'high';
  colorEnabled: boolean;
  colorIntensity: 'low' | 'medium' | 'high';
  mirrorEnabled: boolean;
  mirrorChance: number;
  volumeEnabled: boolean;
  volumeRange: [number, number];
}

export const DEFAULT_CONFIG: VariationConfig = {
  cropEnabled: true,
  cropIntensity: 'low',
  colorEnabled: true,
  colorIntensity: 'low',
  mirrorEnabled: true,
  mirrorChance: 0.3,
  volumeEnabled: true,
  volumeRange: [0.95, 1.05],
};

function randomInRange(min: number, max: number): number {
  return Math.random() * (max - min) + min;
}

interface VariationParams {
  cropPercent: number;
  cropOffsetX: number;
  cropOffsetY: number;
  brightness: number;
  contrast: number;
  saturation: number;
  mirror: boolean;
  volume: number;
}

function generateVariationParams(config: VariationConfig): VariationParams {
  // More noticeable values
  const cropMap = { low: 0.05, medium: 0.10, high: 0.15 };
  const colorMap = { low: 0.08, medium: 0.15, high: 0.25 };

  const cropAmount = config.cropEnabled ? cropMap[config.cropIntensity] : 0;
  const colorAmount = config.colorEnabled ? colorMap[config.colorIntensity] : 0;

  return {
    cropPercent: cropAmount > 0 ? randomInRange(0.02, cropAmount) : 0,
    cropOffsetX: cropAmount > 0 ? randomInRange(-1, 1) : 0,
    cropOffsetY: cropAmount > 0 ? randomInRange(-1, 1) : 0,
    brightness: colorAmount > 0 ? randomInRange(-colorAmount, colorAmount) : 0,
    contrast: colorAmount > 0 ? randomInRange(1 - colorAmount, 1 + colorAmount) : 1,
    saturation: colorAmount > 0 ? randomInRange(1 - colorAmount * 0.5, 1 + colorAmount) : 1,
    mirror: config.mirrorEnabled && Math.random() < config.mirrorChance,
    volume: config.volumeEnabled ? randomInRange(config.volumeRange[0], config.volumeRange[1]) : 1,
  };
}

export interface VariationResult {
  id: string;
  blob: Blob;
  url: string;
  params: VariationParams;
}

export async function generateVariations(
  videoFile: File,
  count: number,
  config: VariationConfig,
  onProgress?: (current: number, total: number, status: string) => void
): Promise<VariationResult[]> {
  const ff = await getFFmpeg();
  const results: VariationResult[] = [];

  onProgress?.(0, count, 'Loading video...');

  const videoData = await fetchFile(videoFile);
  await ff.writeFile('input.mp4', videoData);

  for (let i = 0; i < count; i++) {
    onProgress?.(i, count, `Creating variation ${i + 1}/${count}...`);

    const outputName = `output_${i}.mp4`;
    const params = generateVariationParams(config);

    try {
      const videoFilters: string[] = [];
      const audioFilters: string[] = [];

      // Simple crop: crop percentage from edges, with slight offset
      if (params.cropPercent > 0) {
        const cropW = `iw*${(1 - params.cropPercent).toFixed(4)}`;
        const cropH = `ih*${(1 - params.cropPercent).toFixed(4)}`;
        const offsetX = `iw*${(params.cropPercent / 2 + params.cropPercent * params.cropOffsetX * 0.5).toFixed(4)}`;
        const offsetY = `ih*${(params.cropPercent / 2 + params.cropPercent * params.cropOffsetY * 0.5).toFixed(4)}`;
        videoFilters.push(`crop=${cropW}:${cropH}:${offsetX}:${offsetY}`);
        // Scale back to original size
        videoFilters.push('scale=iw:ih:flags=lanczos');
      }

      // Color: brightness, contrast, saturation
      if (params.brightness !== 0 || params.contrast !== 1 || params.saturation !== 1) {
        videoFilters.push(`eq=brightness=${params.brightness.toFixed(3)}:contrast=${params.contrast.toFixed(3)}:saturation=${params.saturation.toFixed(3)}`);
      }

      // Mirror
      if (params.mirror) {
        videoFilters.push('hflip');
      }

      // Volume
      if (params.volume !== 1) {
        audioFilters.push(`volume=${params.volume.toFixed(3)}`);
      }

      const args: string[] = ['-i', 'input.mp4'];

      if (videoFilters.length > 0) {
        args.push('-vf', videoFilters.join(','));
      }

      if (audioFilters.length > 0) {
        args.push('-af', audioFilters.join(','));
      }

      // Simple, fast encoding
      args.push(
        '-c:v', 'libx264',
        '-preset', 'ultrafast',
        '-crf', '23',
        '-c:a', 'aac',
        '-y',
        outputName
      );

      console.log('[FFmpeg] Running:', args.join(' '));
      await ff.exec(args);

      const data = await ff.readFile(outputName) as Uint8Array;
      const blob = new Blob([new Uint8Array(data)], { type: 'video/mp4' });
      const url = URL.createObjectURL(blob);

      results.push({
        id: `var-${Date.now()}-${i}`,
        blob,
        url,
        params,
      });

      await ff.deleteFile(outputName);
    } catch (error) {
      console.error(`Failed to create variation ${i + 1}:`, error);
    }
  }

  await ff.deleteFile('input.mp4');
  onProgress?.(count, count, 'Complete!');

  return results;
}

export function isFFmpegSupported(): boolean {
  return typeof SharedArrayBuffer !== 'undefined';
}
