/**
 * Client-side color grading using Canvas API + MediaRecorder.
 * No FFmpeg dependency — uses native browser APIs only.
 */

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

/**
 * Apply color grading to a video using Canvas 2D filters + pixel manipulation.
 * Returns a Blob of the graded video.
 */
export async function processColorGrade(
  videoUrl: string,
  params: ColorGradeParams,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video');
    video.crossOrigin = 'anonymous';
    video.muted = true;
    video.playsInline = true;

    video.onloadedmetadata = async () => {
      try {
        const blob = await renderGradedVideo(video, params);
        resolve(blob);
      } catch (err) {
        reject(err);
      }
    };

    video.onerror = () => reject(new Error('Failed to load video for color grading'));
    video.src = videoUrl;
  });
}

async function renderGradedVideo(
  video: HTMLVideoElement,
  params: ColorGradeParams,
): Promise<Blob> {
  const w = video.videoWidth;
  const h = video.videoHeight;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Build CSS filter string for brightness, contrast, saturation
  const cssFilter = buildCSSFilter(params);

  // Set up MediaRecorder to capture canvas as video
  const stream = canvas.captureStream(30); // 30 fps

  // Try to capture audio from the video element
  let audioCtx: AudioContext | null = null;
  let audioSource: MediaElementAudioSourceNode | null = null;
  let audioDest: MediaStreamAudioDestinationNode | null = null;

  try {
    audioCtx = new AudioContext();
    audioSource = audioCtx.createMediaElementSource(video);
    audioDest = audioCtx.createMediaStreamDestination();
    audioSource.connect(audioDest);
    audioSource.connect(audioCtx.destination); // Also connect to output so it plays

    // Add audio tracks to the canvas stream
    for (const track of audioDest.stream.getAudioTracks()) {
      stream.addTrack(track);
    }
  } catch {
    // No audio or audio capture not supported — continue without audio
    console.log('[ColorGrade] No audio capture available, continuing without audio');
  }

  const recorder = new MediaRecorder(stream, {
    mimeType: getSupportedMimeType(),
    videoBitsPerSecond: 8_000_000, // 8 Mbps for quality
  });

  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };

  return new Promise<Blob>((resolve, reject) => {
    recorder.onstop = () => {
      audioCtx?.close();
      const mimeType = recorder.mimeType || 'video/webm';
      const blob = new Blob(chunks, { type: mimeType });
      resolve(blob);
    };

    recorder.onerror = () => reject(new Error('MediaRecorder error during color grading'));

    recorder.start();

    // Play video and draw each frame with filters
    video.currentTime = 0;

    const drawFrame = () => {
      if (video.ended || video.paused) {
        recorder.stop();
        return;
      }

      // Apply CSS filter (brightness, contrast, saturation)
      ctx.filter = cssFilter;
      ctx.drawImage(video, 0, 0, w, h);
      ctx.filter = 'none';

      // Apply pixel-level adjustments (temperature, tint, highlights, shadows, fade)
      if (needsPixelProcessing(params)) {
        const imageData = ctx.getImageData(0, 0, w, h);
        applyPixelAdjustments(imageData, params);
        ctx.putImageData(imageData, 0, 0);
      }

      // Apply vignette overlay
      if (params.vignette > 0) {
        drawVignette(ctx, w, h, params.vignette);
      }

      // Apply grain overlay
      if (params.grain > 0) {
        drawGrain(ctx, w, h, params.grain);
      }

      requestAnimationFrame(drawFrame);
    };

    video.play().then(() => {
      requestAnimationFrame(drawFrame);
    }).catch(reject);
  });
}

function buildCSSFilter(params: ColorGradeParams): string {
  const parts: string[] = [];

  // Exposure → brightness (1.0 = normal)
  if (params.exposure !== 0) {
    const brightness = 1.0 + (params.exposure / 100) * 0.5;
    parts.push(`brightness(${brightness.toFixed(3)})`);
  }

  // Contrast (1.0 = normal)
  if (params.contrast !== 0) {
    const contrast = 1.0 + (params.contrast / 100) * (params.contrast > 0 ? 1.0 : 0.5);
    parts.push(`contrast(${contrast.toFixed(3)})`);
  }

  // Saturation (1.0 = normal)
  if (params.saturation !== 0) {
    const saturation = Math.max(0, 1.0 + (params.saturation / 100));
    parts.push(`saturate(${saturation.toFixed(3)})`);
  }

  return parts.length > 0 ? parts.join(' ') : 'none';
}

function needsPixelProcessing(params: ColorGradeParams): boolean {
  return params.temperature !== 0 || params.tint !== 0 ||
    params.highlights !== 0 || params.shadows !== 0 || params.fade !== 0;
}

function applyPixelAdjustments(imageData: ImageData, params: ColorGradeParams): void {
  const data = imageData.data;
  const len = data.length;

  // Pre-compute adjustment factors
  const tempR = params.temperature > 0 ? params.temperature / 100 * 30 : 0;
  const tempB = params.temperature < 0 ? -params.temperature / 100 * 30 : 0;
  const tintG = params.tint < 0 ? -params.tint / 100 * 20 : 0;
  const tintMagenta = params.tint > 0 ? params.tint / 100 * 15 : 0;

  const fadeLift = (params.fade / 100) * 40; // Max 40 levels lift on blacks

  // Highlights: affect pixels above midpoint
  const hiShift = (params.highlights / 100) * 50;
  // Shadows: affect pixels below midpoint
  const shShift = (params.shadows / 100) * 50;

  for (let i = 0; i < len; i += 4) {
    let r = data[i];
    let g = data[i + 1];
    let b = data[i + 2];

    // Temperature: warm = +red -blue, cool = +blue -red
    r = Math.min(255, Math.max(0, r + tempR - (params.temperature < 0 ? -params.temperature / 100 * 15 : 0)));
    b = Math.min(255, Math.max(0, b + tempB - (params.temperature > 0 ? params.temperature / 100 * 15 : 0)));

    // Tint: positive = magenta (boost R+B, reduce G), negative = green (boost G)
    g = Math.min(255, Math.max(0, g + tintG - tintMagenta));
    if (tintMagenta > 0) {
      r = Math.min(255, r + tintMagenta * 0.5);
      b = Math.min(255, b + tintMagenta * 0.3);
    }

    // Luminance for highlight/shadow targeting
    const lum = (r * 0.299 + g * 0.587 + b * 0.114) / 255;

    // Highlights (affect bright areas — lum > 0.5)
    if (hiShift !== 0 && lum > 0.5) {
      const factor = (lum - 0.5) * 2; // 0 at midpoint, 1 at white
      const adj = hiShift * factor;
      r = Math.min(255, Math.max(0, r + adj));
      g = Math.min(255, Math.max(0, g + adj));
      b = Math.min(255, Math.max(0, b + adj));
    }

    // Shadows (affect dark areas — lum < 0.5)
    if (shShift !== 0 && lum < 0.5) {
      const factor = (0.5 - lum) * 2; // 1 at black, 0 at midpoint
      const adj = shShift * factor;
      r = Math.min(255, Math.max(0, r + adj));
      g = Math.min(255, Math.max(0, g + adj));
      b = Math.min(255, Math.max(0, b + adj));
    }

    // Fade (lift blacks)
    if (fadeLift > 0) {
      r = Math.min(255, r + fadeLift * (1 - r / 255));
      g = Math.min(255, g + fadeLift * (1 - g / 255));
      b = Math.min(255, b + fadeLift * (1 - b / 255));
    }

    data[i] = r;
    data[i + 1] = g;
    data[i + 2] = b;
  }
}

function drawVignette(ctx: CanvasRenderingContext2D, w: number, h: number, amount: number): void {
  const centerX = w / 2;
  const centerY = h / 2;
  const radius = Math.max(w, h) * 0.7;
  const innerRadius = radius * (1 - amount / 100 * 0.6);

  const gradient = ctx.createRadialGradient(centerX, centerY, innerRadius, centerX, centerY, radius);
  gradient.addColorStop(0, 'rgba(0,0,0,0)');
  gradient.addColorStop(1, `rgba(0,0,0,${(amount / 100 * 0.7).toFixed(2)})`);

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, w, h);
}

function drawGrain(ctx: CanvasRenderingContext2D, w: number, h: number, amount: number): void {
  const intensity = (amount / 100) * 50;
  const imageData = ctx.getImageData(0, 0, w, h);
  const data = imageData.data;

  // Sample every 2nd pixel for performance
  for (let i = 0; i < data.length; i += 8) {
    const noise = (Math.random() - 0.5) * intensity;
    data[i] = Math.min(255, Math.max(0, data[i] + noise));
    data[i + 1] = Math.min(255, Math.max(0, data[i + 1] + noise));
    data[i + 2] = Math.min(255, Math.max(0, data[i + 2] + noise));
  }

  ctx.putImageData(imageData, 0, 0);
}

function getSupportedMimeType(): string {
  const types = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4'];
  for (const type of types) {
    if (MediaRecorder.isTypeSupported(type)) return type;
  }
  return 'video/webm';
}
