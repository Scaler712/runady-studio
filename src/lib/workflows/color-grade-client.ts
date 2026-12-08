/**
 * Client-side color grading using WASM FFmpeg.
 * This module MUST only be called from browser context (not server-side).
 */

import { FFmpeg } from '@ffmpeg/ffmpeg';
import { fetchFile, toBlobURL } from '@ffmpeg/util';

let ffmpeg: FFmpeg | null = null;
let loaded = false;

async function getFFmpeg(): Promise<FFmpeg> {
  if (ffmpeg && loaded) return ffmpeg;
  ffmpeg = new FFmpeg();
  const baseURL = 'https://unpkg.com/@ffmpeg/core@0.12.6/dist/esm';
  await ffmpeg.load({
    coreURL: await toBlobURL(`${baseURL}/ffmpeg-core.js`, 'text/javascript'),
    wasmURL: await toBlobURL(`${baseURL}/ffmpeg-core.wasm`, 'application/wasm'),
  });
  loaded = true;
  return ffmpeg;
}

export interface ColorGradeParams {
  temperature: number;
  tint: number;
  saturation: number;
  exposure: number;
  contrast: number;
  highlights: number;
  shadows: number;
  fade: number;
  grain: number;
  vignette: number;
}

function buildFilterChain(p: ColorGradeParams): string {
  const filters: string[] = [];

  // 1. Temperature via colorbalance
  if (p.temperature !== 0) {
    const t = p.temperature / 100;
    if (t > 0) {
      filters.push(`colorbalance=rs=${(t * 0.3).toFixed(3)}:gs=${(t * 0.05).toFixed(3)}:bs=${(-t * 0.3).toFixed(3)}:rm=${(t * 0.2).toFixed(3)}:bm=${(-t * 0.2).toFixed(3)}`);
    } else {
      filters.push(`colorbalance=rs=${(t * 0.3).toFixed(3)}:bs=${(-t * 0.3).toFixed(3)}:rm=${(t * 0.2).toFixed(3)}:bm=${(-t * 0.2).toFixed(3)}`);
    }
  }

  // 2. Tint (green-magenta)
  if (p.tint !== 0) {
    const tintVal = (p.tint / 100) * 0.3;
    filters.push(`colorbalance=gm=${(-tintVal).toFixed(3)}:gh=${(-tintVal).toFixed(3)}:gs=${(-tintVal).toFixed(3)}`);
  }

  // 3. Exposure + Contrast + Saturation via eq
  const eqParts: string[] = [];
  if (p.exposure !== 0) eqParts.push(`brightness=${(p.exposure / 100 * 0.3).toFixed(3)}`);
  if (p.contrast !== 0) {
    const c = 1.0 + (p.contrast / 100) * (p.contrast > 0 ? 1.0 : 0.5);
    eqParts.push(`contrast=${c.toFixed(3)}`);
  }
  if (p.saturation !== 0) {
    const s = Math.max(0, 1.0 + (p.saturation / 100));
    eqParts.push(`saturation=${s.toFixed(3)}`);
  }
  if (eqParts.length > 0) filters.push(`eq=${eqParts.join(':')}`);

  // 4. Highlights + Shadows + Fade via curves
  if (p.highlights !== 0 || p.shadows !== 0 || p.fade !== 0) {
    const fadeVal = Math.min(p.fade, 100) / 100 * 0.15;
    const shadowLift = (p.shadows / 100) * 0.15;
    const highlightShift = (p.highlights / 100) * 0.2;
    const blackOut = Math.max(0, Math.min(1, fadeVal));
    const shadowMid = Math.max(0, Math.min(1, 0.25 + shadowLift));
    const highlightMid = Math.max(0, Math.min(1, 0.75 + highlightShift));
    filters.push(`curves=all='0/${blackOut.toFixed(3)} 0.25/${shadowMid.toFixed(3)} 0.5/0.5 0.75/${highlightMid.toFixed(3)} 1/1'`);
  }

  // 5. Film grain
  if (p.grain > 0) {
    filters.push(`noise=alls=${Math.round((p.grain / 100) * 30)}:allf=t`);
  }

  // 6. Vignette
  if (p.vignette > 0) {
    filters.push(`vignette=angle=${((p.vignette / 100) * 0.8).toFixed(3)}`);
  }

  return filters.length > 0 ? filters.join(',') : 'null';
}

export async function processColorGrade(
  videoUrl: string,
  params: ColorGradeParams,
): Promise<Blob> {
  const ff = await getFFmpeg();
  const videoData = await fetchFile(videoUrl);
  await ff.writeFile('input.mp4', videoData);

  const filterChain = buildFilterChain(params);
  console.log('[ColorGrade] WASM filter chain:', filterChain);

  await ff.exec([
    '-i', 'input.mp4',
    '-vf', filterChain,
    '-c:a', 'copy',
    '-preset', 'ultrafast',
    'output.mp4',
  ]);

  const data = await ff.readFile('output.mp4') as Uint8Array;
  const blob = new Blob([new Uint8Array(data)], { type: 'video/mp4' });

  await ff.deleteFile('input.mp4');
  await ff.deleteFile('output.mp4');

  return blob;
}
