// ============================================
// Video Production System Types
// Part of Phase 5: AI Influencer Video Production
// ============================================

// Production status matching database enum
export type ProductionStatus =
  | 'draft'
  | 'queued'
  | 'generating_audio'
  | 'generating_video'
  | 'post_processing'
  | 'completed'
  | 'failed'
  | 'cancelled';

// Export platform matching database enum
export type ExportPlatform =
  | 'tiktok'
  | 'instagram_reels'
  | 'youtube_shorts'
  | 'facebook_reels'
  | 'twitter'
  | 'linkedin'
  | 'raw';

// Video provider options
export type VideoProvider = 'runway' | 'kling' | 'pika' | 'veo';

// Aspect ratio options
export type AspectRatio = '9:16' | '16:9' | '1:1' | '4:5';

// Resolution options
export type Resolution = '720p' | '1080p' | '4k';

// Batch status
export type BatchStatus = 'draft' | 'processing' | 'completed' | 'cancelled';

// Export status
export type ExportStatus = 'pending' | 'processing' | 'completed' | 'failed';

// ============================================
// Caption Style Interface
// ============================================

export interface CaptionStyle {
  font?: string;
  fontSize?: number;
  fontColor?: string;
  backgroundColor?: string;
  position?: 'top' | 'center' | 'bottom';
  animation?: 'none' | 'fade' | 'slide' | 'typewriter' | 'karaoke';
  maxWidth?: number;
  padding?: number;
}

// ============================================
// Generation Config Interface
// ============================================

export interface GenerationConfig {
  // Video generation params
  prompt?: string;
  negativePrompt?: string;
  seed?: number;
  style?: string;
  motion?: string;
  cameraMovement?: string;

  // Audio generation params
  voiceSettings?: Record<string, unknown>;

  // Post-processing params
  colorGrading?: string;
  transitions?: string[];

  // Custom params
  [key: string]: unknown;
}

// ============================================
// Export Settings Interface
// ============================================

export interface ExportSettings {
  aspectRatio?: AspectRatio;
  resolution?: Resolution;
  fps?: number;
  includeCaptions?: boolean;
  captionStyle?: CaptionStyle;
  watermark?: boolean;
  watermarkPosition?: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
  customWatermarkUrl?: string;
  [key: string]: unknown;
}

// ============================================
// Database Row Types
// ============================================

export interface InfluencerProduction {
  id: string;
  user_id: string;
  influencer_id: string | null;
  character_id: string | null;
  script_id: string | null;
  voice_id: string | null;

  // Production details
  title: string;
  status: ProductionStatus;

  // Audio generation
  audio_url: string | null;
  audio_duration_seconds: number | null;
  audio_generated_at: string | null;

  // Video generation
  video_provider: VideoProvider | null;
  video_job_id: string | null;
  video_url: string | null;
  thumbnail_url: string | null;
  video_duration_seconds: number | null;
  video_generated_at: string | null;

  // Video settings
  aspect_ratio: AspectRatio;
  resolution: Resolution;
  fps: number;

  // Post-processing
  has_captions: boolean;
  caption_style: CaptionStyle | null;
  has_music: boolean;
  music_track: string | null;
  music_volume: number;

  // Final output
  final_video_url: string | null;
  final_video_size_bytes: number | null;

  // Metadata
  generation_config: GenerationConfig;
  error_message: string | null;
  retry_count: number;

  // Cost tracking
  audio_credits_used: number;
  video_credits_used: number;
  total_credits_used: number; // Generated column

  // Timestamps
  queued_at: string | null;
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface InfluencerProductionInsert {
  id?: string;
  user_id: string;
  workspace_id?: string;
  influencer_id?: string | null;
  character_id?: string | null;
  script_id?: string | null;
  voice_id?: string | null;

  title: string;
  status?: ProductionStatus;

  audio_url?: string | null;
  audio_duration_seconds?: number | null;
  audio_generated_at?: string | null;

  video_provider?: VideoProvider | null;
  video_job_id?: string | null;
  video_url?: string | null;
  thumbnail_url?: string | null;
  video_duration_seconds?: number | null;
  video_generated_at?: string | null;

  aspect_ratio?: AspectRatio;
  resolution?: Resolution;
  fps?: number;

  has_captions?: boolean;
  caption_style?: CaptionStyle | null;
  has_music?: boolean;
  music_track?: string | null;
  music_volume?: number;

  final_video_url?: string | null;
  final_video_size_bytes?: number | null;

  generation_config?: GenerationConfig;
  error_message?: string | null;
  retry_count?: number;

  audio_credits_used?: number;
  video_credits_used?: number;

  queued_at?: string | null;
  started_at?: string | null;
  completed_at?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface InfluencerProductionUpdate {
  influencer_id?: string | null;
  character_id?: string | null;
  script_id?: string | null;
  voice_id?: string | null;

  title?: string;
  status?: ProductionStatus;

  audio_url?: string | null;
  audio_duration_seconds?: number | null;
  audio_generated_at?: string | null;

  video_provider?: VideoProvider | null;
  video_job_id?: string | null;
  video_url?: string | null;
  thumbnail_url?: string | null;
  video_duration_seconds?: number | null;
  video_generated_at?: string | null;

  aspect_ratio?: AspectRatio;
  resolution?: Resolution;
  fps?: number;

  has_captions?: boolean;
  caption_style?: CaptionStyle | null;
  has_music?: boolean;
  music_track?: string | null;
  music_volume?: number;

  final_video_url?: string | null;
  final_video_size_bytes?: number | null;

  generation_config?: GenerationConfig;
  error_message?: string | null;
  retry_count?: number;

  audio_credits_used?: number;
  video_credits_used?: number;

  queued_at?: string | null;
  started_at?: string | null;
  completed_at?: string | null;
  updated_at?: string;
}

// ============================================
// Production Queue Types
// ============================================

export interface ProductionQueue {
  id: string;
  user_id: string;
  workspace_id: string;
  production_id: string;
  priority: number;
  position: number | null;
  scheduled_for: string | null;
  created_at: string;
}

export interface ProductionQueueInsert {
  id?: string;
  user_id: string;
  workspace_id?: string;
  production_id: string;
  priority?: number;
  position?: number | null;
  scheduled_for?: string | null;
  created_at?: string;
}

export interface ProductionQueueUpdate {
  priority?: number;
  position?: number | null;
  scheduled_for?: string | null;
}

// ============================================
// Production Export Types
// ============================================

export interface ProductionExport {
  id: string;
  production_id: string;
  user_id: string;
  workspace_id: string;
  platform: ExportPlatform;
  settings: ExportSettings;
  export_url: string | null;
  file_size_bytes: number | null;
  status: ExportStatus;
  error_message: string | null;
  exported_at: string | null;
  created_at: string;
}

export interface ProductionExportInsert {
  id?: string;
  production_id: string;
  user_id: string;
  workspace_id?: string;
  platform: ExportPlatform;
  settings?: ExportSettings;
  export_url?: string | null;
  file_size_bytes?: number | null;
  status?: ExportStatus;
  error_message?: string | null;
  exported_at?: string | null;
  created_at?: string;
}

export interface ProductionExportUpdate {
  platform?: ExportPlatform;
  settings?: ExportSettings;
  export_url?: string | null;
  file_size_bytes?: number | null;
  status?: ExportStatus;
  error_message?: string | null;
  exported_at?: string | null;
}

// ============================================
// Production Batch Types
// ============================================

export interface ProductionBatch {
  id: string;
  user_id: string;
  workspace_id: string;
  influencer_id: string | null;
  name: string;
  description: string | null;
  default_voice_id: string | null;
  default_character_id: string | null;
  default_aspect_ratio: AspectRatio;
  default_video_provider: VideoProvider;
  total_productions: number;
  completed_productions: number;
  failed_productions: number;
  status: BatchStatus;
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProductionBatchInsert {
  id?: string;
  user_id: string;
  workspace_id?: string;
  influencer_id?: string | null;
  name: string;
  description?: string | null;
  default_voice_id?: string | null;
  default_character_id?: string | null;
  default_aspect_ratio?: AspectRatio;
  default_video_provider?: VideoProvider;
  total_productions?: number;
  completed_productions?: number;
  failed_productions?: number;
  status?: BatchStatus;
  started_at?: string | null;
  completed_at?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface ProductionBatchUpdate {
  influencer_id?: string | null;
  name?: string;
  description?: string | null;
  default_voice_id?: string | null;
  default_character_id?: string | null;
  default_aspect_ratio?: AspectRatio;
  default_video_provider?: VideoProvider;
  total_productions?: number;
  completed_productions?: number;
  failed_productions?: number;
  status?: BatchStatus;
  started_at?: string | null;
  completed_at?: string | null;
  updated_at?: string;
}

// ============================================
// Batch Productions (Junction Table)
// ============================================

export interface BatchProduction {
  batch_id: string;
  production_id: string;
  position: number | null;
}

export interface BatchProductionInsert {
  batch_id: string;
  production_id: string;
  position?: number | null;
}

// ============================================
// Input Types for CRUD Operations
// ============================================

export interface CreateProductionInput {
  user_id: string;
  workspace_id?: string;
  influencer_id?: string;
  character_id?: string;
  script_id?: string;
  voice_id?: string;
  title: string;
  video_provider?: VideoProvider;
  aspect_ratio?: AspectRatio;
  resolution?: Resolution;
  fps?: number;
  has_captions?: boolean;
  caption_style?: CaptionStyle;
  has_music?: boolean;
  music_track?: string;
  music_volume?: number;
  generation_config?: GenerationConfig;
}

export interface UpdateProductionInput {
  influencer_id?: string | null;
  character_id?: string | null;
  script_id?: string | null;
  voice_id?: string | null;
  title?: string;
  status?: ProductionStatus;
  video_provider?: VideoProvider | null;
  aspect_ratio?: AspectRatio;
  resolution?: Resolution;
  fps?: number;
  has_captions?: boolean;
  caption_style?: CaptionStyle | null;
  has_music?: boolean;
  music_track?: string | null;
  music_volume?: number;
  generation_config?: GenerationConfig;
  error_message?: string | null;
}

export interface CreateExportInput {
  production_id: string;
  user_id: string;
  workspace_id?: string;
  platform: ExportPlatform;
  settings?: ExportSettings;
}

export interface CreateBatchInput {
  user_id: string;
  workspace_id?: string;
  influencer_id?: string;
  name: string;
  description?: string;
  default_voice_id?: string;
  default_character_id?: string;
  default_aspect_ratio?: AspectRatio;
  default_video_provider?: VideoProvider;
}

export interface UpdateBatchInput {
  influencer_id?: string | null;
  name?: string;
  description?: string | null;
  default_voice_id?: string | null;
  default_character_id?: string | null;
  default_aspect_ratio?: AspectRatio;
  default_video_provider?: VideoProvider;
  status?: BatchStatus;
}

export interface AddToQueueInput {
  user_id: string;
  workspace_id?: string;
  production_id: string;
  priority?: number;
  scheduled_for?: string;
}

// ============================================
// Extended Types with Relations
// ============================================

export interface ProductionWithInfluencer extends InfluencerProduction {
  influencer?: {
    id: string;
    name: string;
    niche: string;
  };
}

export interface ProductionWithCharacter extends InfluencerProduction {
  character?: {
    id: string;
    name: string;
    influencer_id: string;
  };
}

export interface ProductionWithVoice extends InfluencerProduction {
  voice?: {
    id: string;
    name: string;
    provider: string;
  };
}

export interface ProductionWithScript extends InfluencerProduction {
  script?: {
    id: string;
    title: string;
    script_type: string;
    full_script: string;
  };
}

export interface ProductionWithRelations extends InfluencerProduction {
  influencer?: {
    id: string;
    name: string;
    niche: string;
  };
  character?: {
    id: string;
    name: string;
    influencer_id: string;
  };
  voice?: {
    id: string;
    name: string;
    provider: string;
  };
  script?: {
    id: string;
    title: string;
    script_type: string;
    full_script: string;
  };
  exports?: ProductionExport[];
}

export interface ProductionQueueWithProduction extends ProductionQueue {
  production?: InfluencerProduction;
}

export interface BatchWithProductions extends ProductionBatch {
  productions?: InfluencerProduction[];
}

// ============================================
// Filters Types
// ============================================

export interface ProductionFilters {
  status?: ProductionStatus;
  influencerId?: string;
  characterId?: string;
  videoProvider?: VideoProvider;
  aspectRatio?: AspectRatio;
  hasAudio?: boolean;
  hasVideo?: boolean;
  isCompleted?: boolean;
  limit?: number;
  offset?: number;
}

export interface ExportFilters {
  platform?: ExportPlatform;
  status?: ExportStatus;
  limit?: number;
  offset?: number;
}

export interface BatchFilters {
  status?: BatchStatus;
  influencerId?: string;
  limit?: number;
  offset?: number;
}

// ============================================
// Stats Types
// ============================================

export interface ProductionStats {
  total: number;
  byStatus: Record<ProductionStatus, number>;
  byProvider: Record<VideoProvider, number>;
  byAspectRatio: Record<AspectRatio, number>;
  completed: number;
  failed: number;
  inProgress: number;
  totalCreditsUsed: number;
  avgProductionTimeSeconds: number | null;
  totalVideoDurationSeconds: number;
}

export interface BatchStats {
  total: number;
  byStatus: Record<BatchStatus, number>;
  totalProductions: number;
  completedProductions: number;
  failedProductions: number;
}

// ============================================
// Status Metadata
// ============================================

export const PRODUCTION_STATUS_INFO: Record<
  ProductionStatus,
  { name: string; description: string; color: string }
> = {
  draft: {
    name: 'Draft',
    description: 'Production is being configured',
    color: 'gray',
  },
  queued: {
    name: 'Queued',
    description: 'Waiting to start processing',
    color: 'blue',
  },
  generating_audio: {
    name: 'Generating Audio',
    description: 'Creating voiceover from script',
    color: 'yellow',
  },
  generating_video: {
    name: 'Generating Video',
    description: 'Creating video content',
    color: 'yellow',
  },
  post_processing: {
    name: 'Post-Processing',
    description: 'Adding captions, music, and effects',
    color: 'orange',
  },
  completed: {
    name: 'Completed',
    description: 'Production is ready',
    color: 'green',
  },
  failed: {
    name: 'Failed',
    description: 'An error occurred during production',
    color: 'red',
  },
  cancelled: {
    name: 'Cancelled',
    description: 'Production was cancelled',
    color: 'gray',
  },
};

export const EXPORT_PLATFORM_INFO: Record<
  ExportPlatform,
  { name: string; aspectRatio: AspectRatio; maxDuration: number }
> = {
  tiktok: {
    name: 'TikTok',
    aspectRatio: '9:16',
    maxDuration: 180,
  },
  instagram_reels: {
    name: 'Instagram Reels',
    aspectRatio: '9:16',
    maxDuration: 90,
  },
  youtube_shorts: {
    name: 'YouTube Shorts',
    aspectRatio: '9:16',
    maxDuration: 60,
  },
  facebook_reels: {
    name: 'Facebook Reels',
    aspectRatio: '9:16',
    maxDuration: 90,
  },
  twitter: {
    name: 'Twitter/X',
    aspectRatio: '16:9',
    maxDuration: 140,
  },
  linkedin: {
    name: 'LinkedIn',
    aspectRatio: '16:9',
    maxDuration: 600,
  },
  raw: {
    name: 'Raw Export',
    aspectRatio: '9:16',
    maxDuration: 0, // No limit
  },
};

export const VIDEO_PROVIDER_INFO: Record<VideoProvider, { name: string; description: string }> = {
  runway: {
    name: 'Runway Gen-3',
    description: 'Creative video generation with artistic styles',
  },
  kling: {
    name: 'Kling AI',
    description: 'Fast video generation with good quality',
  },
  pika: {
    name: 'Pika Labs',
    description: 'Versatile video generation with animation support',
  },
  veo: {
    name: 'Google Veo',
    description: "Google's video generation model",
  },
};

export const ASPECT_RATIO_INFO: Record<
  AspectRatio,
  { name: string; description: string; width: number; height: number }
> = {
  '9:16': {
    name: '9:16 Portrait',
    description: 'TikTok, Reels, Shorts',
    width: 1080,
    height: 1920,
  },
  '16:9': {
    name: '16:9 Landscape',
    description: 'YouTube, Desktop',
    width: 1920,
    height: 1080,
  },
  '1:1': {
    name: '1:1 Square',
    description: 'Instagram Feed',
    width: 1080,
    height: 1080,
  },
  '4:5': {
    name: '4:5 Portrait',
    description: 'Instagram Feed, Facebook',
    width: 1080,
    height: 1350,
  },
};

export const RESOLUTION_INFO: Record<Resolution, { name: string; pixels: string }> = {
  '720p': {
    name: '720p HD',
    pixels: '1280x720',
  },
  '1080p': {
    name: '1080p Full HD',
    pixels: '1920x1080',
  },
  '4k': {
    name: '4K Ultra HD',
    pixels: '3840x2160',
  },
};

// ============================================
// Utility Functions
// ============================================

export function getProductionStatusInfo(
  status: ProductionStatus
): { name: string; description: string; color: string } {
  return PRODUCTION_STATUS_INFO[status];
}

export function getExportPlatformInfo(
  platform: ExportPlatform
): { name: string; aspectRatio: AspectRatio; maxDuration: number } {
  return EXPORT_PLATFORM_INFO[platform];
}

export function getVideoProviderInfo(provider: VideoProvider): { name: string; description: string } {
  return VIDEO_PROVIDER_INFO[provider];
}

export function getAspectRatioInfo(
  ratio: AspectRatio
): { name: string; description: string; width: number; height: number } {
  return ASPECT_RATIO_INFO[ratio];
}

export function getResolutionInfo(resolution: Resolution): { name: string; pixels: string } {
  return RESOLUTION_INFO[resolution];
}

export function isProductionInProgress(status: ProductionStatus): boolean {
  return ['queued', 'generating_audio', 'generating_video', 'post_processing'].includes(status);
}

export function canRetryProduction(production: InfluencerProduction): boolean {
  return production.status === 'failed' && production.retry_count < 3;
}

export function estimateProductionTime(
  scriptWordCount: number,
  hasPostProcessing: boolean
): number {
  // Rough estimates in seconds
  const audioGenerationTime = Math.ceil((scriptWordCount / 150) * 10); // ~10s per minute of audio
  const videoGenerationTime = 120; // ~2 minutes base
  const postProcessingTime = hasPostProcessing ? 60 : 0;

  return audioGenerationTime + videoGenerationTime + postProcessingTime;
}
