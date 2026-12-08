/**
 * Extracts evenly-spaced JPEG frames from a video URL using a hidden
 * <video> + <canvas>. Used to prepare video content for GPT-4o Vision
 * which only accepts images, not video files.
 *
 * Must be called client-side (requires DOM).
 */

const DEFAULT_FRAME_COUNT = 8;

export function extractVideoFrames(
  url: string,
  count = DEFAULT_FRAME_COUNT,
): Promise<string[]> {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video');
    video.crossOrigin = 'anonymous';
    video.muted = true;
    video.preload = 'auto';

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return reject(new Error('Canvas not supported'));

    const frames: string[] = [];
    let currentIndex = 0;
    let timestamps: number[] = [];

    video.addEventListener('loadedmetadata', () => {
      const dur = video.duration;
      if (!dur || dur <= 0) return reject(new Error('Cannot read video duration'));

      // Generate evenly-spaced timestamps (skip first/last 0.1s to avoid black frames)
      const start = Math.min(0.1, dur * 0.02);
      const end = dur - start;
      const step = (end - start) / (count - 1);
      timestamps = Array.from({ length: count }, (_, i) => start + step * i);

      // Cap width at 512px to keep base64 payloads reasonable
      canvas.width = Math.min(video.videoWidth, 512);
      canvas.height = Math.round(
        canvas.width * (video.videoHeight / video.videoWidth),
      );

      // Seek to first timestamp
      video.currentTime = timestamps[0];
    });

    video.addEventListener('seeked', () => {
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      frames.push(canvas.toDataURL('image/jpeg', 0.7));
      currentIndex++;

      if (currentIndex < timestamps.length) {
        video.currentTime = timestamps[currentIndex];
      } else {
        resolve(frames);
      }
    });

    video.addEventListener('error', () =>
      reject(new Error('Failed to load video for frame extraction')),
    );

    video.src = url;
    video.load();
  });
}
