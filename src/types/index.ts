// Platform types for video settings
export type Platform =
  | 'general'
  | 'facebook'
  | 'instagram'
  | 'youtube'
  | 'tiktok'
  | 'linkedin'
  | 'snapchat'
  | 'x';

export type AspectRatio = '9:16' | '16:9' | '1:1';

export type Duration = 4 | 5 | 8 | 10 | 12 | 15 | 30;

export type ScriptTone =
  | 'default'
  | 'casual'
  | 'professional'
  | 'enthusiastic'
  | 'friendly'
  | 'urgent'
  | 'storytelling';

export type VideoModelId =
  | 'veo-3-quality'
  | 'veo-3-fast'
  | 'veo-3-pro'
  | 'kling-turbo'
  | 'kling-pro';

export type QualitySetting = 'standard' | 'high';

// Product information from Step 1
export interface Product {
  name: string;
  description: string;
  mainImage: string | null;
  additionalImages: string[];
}

// Video settings from Step 2
export interface VideoSettings {
  platform: Platform;
  aspectRatio: AspectRatio;
  duration: Duration;
  language: string;
  targetAudience: string;
  videoModel: VideoModelId;
  removeWatermark: boolean;
  quality: QualitySetting;
}

// Script hook types (hoox.video style)
export type HookType = 'question' | 'statement' | 'challenge' | 'story' | 'statistic';

export interface ScriptHook {
  type: HookType;
  content: string;
}

export interface ScriptScene {
  type: 'problem' | 'solution' | 'benefit' | 'social_proof' | 'demo';
  content: string;
  duration: number;
}

export interface ScriptCTA {
  type: 'urgency' | 'discount' | 'fomo' | 'simple';
  content: string;
}

// Script from Step 3
export interface Script {
  id: string;
  title: string;
  content: string;
  tone: ScriptTone;
  isCustom: boolean;
  hook?: ScriptHook;
  scenes?: ScriptScene[];
  cta?: ScriptCTA;
}

// Avatar/Influencer from Step 4
export interface Avatar {
  id: string;
  name: string;
  imagePath: string;
  description: string;
  isCustom?: boolean; // True if created via Nano Banana 2
  // Optional detailed fields (populated from influencer data when available)
  characterDescription?: {
    physicalAppearance: string;
    clothing: string;
    demeanor: string;
    voiceDescription: string;
  };
  defaultScene?: {
    setting: string;
    lighting: string;
    atmosphere: string;
  };
  styleKeywords?: string[];
}

// Product analysis from AI vision
export interface ProductAnalysis {
  visualDescription: string;
  productAppearance: string;
  suggestedInteractions: string[];
  keyFeatures: string[];
  colorPalette: string;
}

// Video generation job
export interface VideoJob {
  id: string;
  taskId: string;
  status: 'waiting' | 'success' | 'fail';
  progress: number;
  videoUrls: string[];
  error?: string;
  model: VideoModelId;
  createdAt: number;
  completedAt?: number;
}

// Full video project state
export interface VideoProject {
  product: Product;
  settings: VideoSettings;
  script: Script | null;
  avatar: Avatar | null;
  productAnalysis?: ProductAnalysis;
  status: 'draft' | 'generating' | 'completed' | 'failed';
  videoUrl?: string;
  jobId?: string;
  createdAt?: number;
}

// Video history item for library
export interface VideoHistoryItem {
  id: string;
  project: VideoProject;
  videoUrl: string;
  thumbnailUrl?: string;
  createdAt: number;
  duration: number;
  model: VideoModelId;
}

// API response types
export interface GenerateScriptResponse {
  scripts: Script[];
}

export interface GenerateHooksResponse {
  hooks: ScriptHook[];
}

export interface SuggestAudienceResponse {
  suggestions: string[];
}

export interface GenerateVideoResponse {
  taskId: string;
  status: 'waiting';
  model: string;
  message: string;
}

export interface VideoStatusResponse {
  taskId: string;
  status: 'waiting' | 'success' | 'fail';
  progress: number;
  videoUrls: string[];
  videoUrl?: string;
  error?: string;
  model?: string;
}

// Default values
export const DEFAULT_PRODUCT: Product = {
  name: '',
  description: '',
  mainImage: null,
  additionalImages: [],
};

export const DEFAULT_VIDEO_SETTINGS: VideoSettings = {
  platform: 'general',
  aspectRatio: '9:16',
  duration: 10,
  language: 'English',
  targetAudience: '',
  videoModel: 'veo-3-quality',
  removeWatermark: true,
  quality: 'high',
};

export const DEFAULT_VIDEO_PROJECT: VideoProject = {
  product: DEFAULT_PRODUCT,
  settings: DEFAULT_VIDEO_SETTINGS,
  script: null,
  avatar: null,
  status: 'draft',
};

// Mock prefilled data for debug mode
export const MOCK_PRODUCT: Product = {
  name: 'Acme Smart Bottle',
  description:
    'The Acme Smart Bottle is an insulated bottle with a built-in speaker and Bluetooth connectivity. Keep your drinks cold for 24 hours or hot for 8 hours while enjoying your favorite music.',
  mainImage: '',
  additionalImages: [],
};

export const MOCK_VIDEO_SETTINGS: VideoSettings = {
  platform: 'tiktok',
  aspectRatio: '9:16',
  duration: 10,
  language: 'English',
  targetAudience: 'tech enthusiasts, fitness lovers, young professionals',
  videoModel: 'veo-3-quality',
  removeWatermark: true,
  quality: 'high',
};

// Platform display info
export const PLATFORMS: Record<Platform, { name: string; icon: string }> = {
  general: { name: 'General', icon: '🌐' },
  facebook: { name: 'Facebook', icon: '📘' },
  instagram: { name: 'Instagram', icon: '📸' },
  youtube: { name: 'YouTube', icon: '📺' },
  tiktok: { name: 'TikTok', icon: '🎵' },
  linkedin: { name: 'LinkedIn', icon: '💼' },
  snapchat: { name: 'Snapchat', icon: '👻' },
  x: { name: 'X (Twitter)', icon: '𝕏' },
};

// Aspect ratio display info
export const ASPECT_RATIOS: Record<AspectRatio, { name: string; description: string }> = {
  '9:16': { name: '9:16', description: 'Vertical (Reels/TikTok)' },
  '16:9': { name: '16:9', description: 'Horizontal (YouTube)' },
  '1:1': { name: '1:1', description: 'Square (Feed posts)' },
};

// Duration options based on model
export const DURATION_OPTIONS: Duration[] = [4, 5, 8, 10, 12, 15, 30];

// Script tones
export const SCRIPT_TONES: Record<ScriptTone, { name: string; description: string }> = {
  default: { name: 'Default', description: 'Balanced and natural' },
  casual: { name: 'Casual', description: 'Friendly and relaxed' },
  professional: { name: 'Professional', description: 'Polished and authoritative' },
  enthusiastic: { name: 'Enthusiastic', description: 'High energy and exciting' },
  friendly: { name: 'Friendly', description: 'Warm and approachable' },
  urgent: { name: 'Urgent', description: 'Creates FOMO and action' },
  storytelling: { name: 'Storytelling', description: 'Narrative and engaging' },
};
