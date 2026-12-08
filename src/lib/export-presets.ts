export interface ExportPreset {
  id: string;
  name: string;
  platform: 'tiktok' | 'instagram_reels' | 'instagram_stories' | 'youtube_shorts' | 'facebook' | 'custom';
  aspectRatio: '9:16' | '16:9' | '1:1' | '4:5';
  width: number;
  height: number;
  maxDuration: number; // in seconds
  maxFileSize: number; // in MB
  recommendedBitrate: number; // in kbps
  format: 'mp4' | 'mov' | 'webm';
  fps: number;
  description: string;
}

export const EXPORT_PRESETS: ExportPreset[] = [
  {
    id: 'tiktok',
    name: 'TikTok',
    platform: 'tiktok',
    aspectRatio: '9:16',
    width: 1080,
    height: 1920,
    maxDuration: 180,
    maxFileSize: 287,
    recommendedBitrate: 8000,
    format: 'mp4',
    fps: 30,
    description: 'Optimized for TikTok feed and For You Page',
  },
  {
    id: 'instagram_reels',
    name: 'Instagram Reels',
    platform: 'instagram_reels',
    aspectRatio: '9:16',
    width: 1080,
    height: 1920,
    maxDuration: 90,
    maxFileSize: 250,
    recommendedBitrate: 6000,
    format: 'mp4',
    fps: 30,
    description: 'Perfect for Instagram Reels',
  },
  {
    id: 'instagram_stories',
    name: 'Instagram Stories',
    platform: 'instagram_stories',
    aspectRatio: '9:16',
    width: 1080,
    height: 1920,
    maxDuration: 15,
    maxFileSize: 30,
    recommendedBitrate: 5000,
    format: 'mp4',
    fps: 30,
    description: 'Optimized for Instagram Stories',
  },
  {
    id: 'youtube_shorts',
    name: 'YouTube Shorts',
    platform: 'youtube_shorts',
    aspectRatio: '9:16',
    width: 1080,
    height: 1920,
    maxDuration: 60,
    maxFileSize: 100,
    recommendedBitrate: 8000,
    format: 'mp4',
    fps: 30,
    description: 'Ready for YouTube Shorts',
  },
  {
    id: 'facebook',
    name: 'Facebook',
    platform: 'facebook',
    aspectRatio: '1:1',
    width: 1080,
    height: 1080,
    maxDuration: 240,
    maxFileSize: 4000,
    recommendedBitrate: 6000,
    format: 'mp4',
    fps: 30,
    description: 'Square format for Facebook feed',
  },
  {
    id: 'instagram_feed',
    name: 'Instagram Feed',
    platform: 'custom',
    aspectRatio: '4:5',
    width: 1080,
    height: 1350,
    maxDuration: 60,
    maxFileSize: 100,
    recommendedBitrate: 5000,
    format: 'mp4',
    fps: 30,
    description: 'Vertical format for Instagram feed posts',
  },
];

export function getPresetById(id: string): ExportPreset | undefined {
  return EXPORT_PRESETS.find(preset => preset.id === id);
}

export function getPresetsForPlatform(platform: string): ExportPreset[] {
  return EXPORT_PRESETS.filter(
    preset => preset.platform === platform || preset.platform === 'custom'
  );
}

export interface ExportOptions {
  preset: ExportPreset;
  quality: 'low' | 'medium' | 'high' | 'max';
  includeWatermark: boolean;
  watermarkPosition?: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' | 'center';
  watermarkOpacity?: number;
  trimStart?: number;
  trimEnd?: number;
}

export function getQualityMultiplier(quality: ExportOptions['quality']): number {
  switch (quality) {
    case 'low': return 0.5;
    case 'medium': return 0.75;
    case 'high': return 1;
    case 'max': return 1.25;
    default: return 1;
  }
}

export function calculateExportSize(
  preset: ExportPreset,
  duration: number,
  quality: ExportOptions['quality']
): number {
  const qualityMultiplier = getQualityMultiplier(quality);
  const bitrateKbps = preset.recommendedBitrate * qualityMultiplier;
  const sizeBytes = (bitrateKbps * duration) / 8 * 1000;
  return Math.round(sizeBytes / (1024 * 1024) * 100) / 100; // MB with 2 decimal places
}

export function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function formatFileSize(mb: number): string {
  if (mb < 1) {
    return `${Math.round(mb * 1024)} KB`;
  }
  return `${mb.toFixed(1)} MB`;
}

// Download helper
export async function downloadVideo(
  url: string,
  filename: string
): Promise<void> {
  const { proxyDownload } = await import('@/lib/proxy-fetch');
  return proxyDownload(url, filename);
}
