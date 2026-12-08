// ============================================
// Voice System Types
// Part of Phase 3: Voice Creation System
// ============================================

// Voice provider options
export type VoiceProvider = 'elevenlabs' | 'minimax' | 'resemble' | 'custom';

// Voice status
export type VoiceStatus = 'active' | 'inactive' | 'processing' | 'failed';

// Voice creation method
export type VoiceCreationMethod = 'design' | 'clone' | 'upload' | 'library';

// Audio generation status
export type AudioGenerationStatus = 'pending' | 'processing' | 'completed' | 'failed';

// ============================================
// Provider-Specific Settings
// ============================================

export interface ElevenLabsSettings {
  stability?: number; // 0-1, how stable/consistent the voice is
  similarity_boost?: number; // 0-1, how closely to match the original voice
  style?: number; // 0-1, style exaggeration (v2 models only)
  use_speaker_boost?: boolean; // boost similarity for custom voices
  model_id?: string; // e.g., 'eleven_multilingual_v2'
}

export interface MiniMaxSettings {
  speed?: number; // 0.5-2.0, speech speed
  pitch?: number; // -12 to 12, voice pitch adjustment
  volume?: number; // 0-100, output volume
  emotion?: string; // e.g., 'happy', 'sad', 'neutral'
  sample_rate?: number; // output sample rate
}

export interface CustomVoiceSettings {
  [key: string]: unknown;
}

export type VoiceSettings =
  | ElevenLabsSettings
  | MiniMaxSettings
  | CustomVoiceSettings;

// ============================================
// Voice Metadata
// ============================================

export interface VoiceMetadata {
  provider_voice_id?: string;
  sample_url?: string;
  sample_duration?: number;
  model_id?: string;
  language?: string;
  accent?: string;
  description?: string;
  labels?: Record<string, string>;
}

// ============================================
// Database Row Types
// ============================================

export interface CharacterVoice {
  id: string;
  character_id: string;
  user_id: string;
  workspace_id: string;
  provider: VoiceProvider;
  provider_voice_id: string | null;
  name: string;
  voice_description: string | null;
  creation_method: VoiceCreationMethod;
  settings: VoiceSettings | null;
  metadata: VoiceMetadata | null;
  voice_design_prompt: string | null;
  sample_audio_url: string | null;
  sample_duration_seconds: number | null;
  is_active: boolean;
  status: VoiceStatus;
  created_at: string;
  updated_at: string;
}

export interface CharacterVoiceInsert {
  id?: string;
  character_id: string;
  user_id: string;
  workspace_id?: string;
  provider: VoiceProvider;
  provider_voice_id?: string | null;
  name: string;
  voice_description?: string | null;
  creation_method?: VoiceCreationMethod;
  settings?: VoiceSettings | null;
  metadata?: VoiceMetadata | null;
  voice_design_prompt?: string | null;
  sample_audio_url?: string | null;
  sample_duration_seconds?: number | null;
  is_active?: boolean;
  status?: VoiceStatus;
  created_at?: string;
  updated_at?: string;
}

export interface CharacterVoiceUpdate {
  provider?: VoiceProvider;
  provider_voice_id?: string | null;
  name?: string;
  voice_description?: string | null;
  creation_method?: VoiceCreationMethod;
  settings?: VoiceSettings | null;
  metadata?: VoiceMetadata | null;
  voice_design_prompt?: string | null;
  sample_audio_url?: string | null;
  sample_duration_seconds?: number | null;
  is_active?: boolean;
  status?: VoiceStatus;
  updated_at?: string;
}

export interface VoiceAudioGeneration {
  id: string;
  voice_id: string;
  user_id: string;
  workspace_id: string;
  text: string;
  script_id: string | null;
  audio_url: string | null;
  duration_seconds: number | null;
  provider: VoiceProvider;
  provider_response: Record<string, unknown> | null;
  status: AudioGenerationStatus;
  error_message: string | null;
  character_count: number | null;
  cost_cents: number | null;
  created_at: string;
  completed_at: string | null;
}

export interface VoiceAudioGenerationInsert {
  id?: string;
  voice_id: string;
  user_id: string;
  text: string;
  script_id?: string | null;
  audio_url?: string | null;
  duration_seconds?: number | null;
  provider: VoiceProvider;
  provider_response?: Record<string, unknown> | null;
  status?: AudioGenerationStatus;
  error_message?: string | null;
  character_count?: number | null;
  cost_cents?: number | null;
  created_at?: string;
  completed_at?: string | null;
}

export interface VoiceAudioGenerationUpdate {
  audio_url?: string | null;
  duration_seconds?: number | null;
  provider_response?: Record<string, unknown> | null;
  status?: AudioGenerationStatus;
  error_message?: string | null;
  character_count?: number | null;
  cost_cents?: number | null;
  completed_at?: string | null;
}

// ============================================
// Input Types for CRUD Operations
// ============================================

export interface CreateVoiceInput {
  character_id: string;
  user_id: string;
  workspace_id?: string;
  provider: VoiceProvider;
  provider_voice_id?: string;
  name: string;
  voice_description?: string;
  creation_method?: VoiceCreationMethod;
  settings?: VoiceSettings;
  metadata?: VoiceMetadata;
  voice_design_prompt?: string;
  sample_audio_url?: string;
  sample_duration_seconds?: number;
  is_active?: boolean;
}

export interface UpdateVoiceInput {
  provider?: VoiceProvider;
  provider_voice_id?: string | null;
  name?: string;
  voice_description?: string | null;
  creation_method?: VoiceCreationMethod;
  settings?: VoiceSettings;
  metadata?: VoiceMetadata | null;
  voice_design_prompt?: string | null;
  sample_audio_url?: string | null;
  sample_duration_seconds?: number | null;
  is_active?: boolean;
  status?: VoiceStatus;
}

export interface GenerateAudioInput {
  voice_id: string;
  user_id: string;
  text: string;
  script_id?: string;
  provider: VoiceProvider;
}

// ============================================
// Extended Types with Relations
// ============================================

export interface CharacterVoiceWithGenerations extends CharacterVoice {
  generations?: VoiceAudioGeneration[];
}

// ============================================
// Voice Library Types
// ============================================

export interface VoiceLibraryItem {
  id: string;
  name: string;
  description: string | null;
  provider: VoiceProvider;
  provider_voice_id: string;
  preview_url: string | null;
  labels?: Record<string, string>;
  category?: string;
  is_premade?: boolean;
}

export interface VoiceDesignParams {
  name: string;
  description: string;
  gender?: 'male' | 'female' | 'neutral';
  age?: 'young' | 'middle_aged' | 'old';
  accent?: string;
  accent_strength?: number;
  text?: string; // sample text to generate
}

// ============================================
// Default Settings
// ============================================

export const DEFAULT_ELEVENLABS_SETTINGS: ElevenLabsSettings = {
  stability: 0.5,
  similarity_boost: 0.75,
  style: 0,
  use_speaker_boost: true,
  model_id: 'eleven_multilingual_v2',
};

export const DEFAULT_MINIMAX_SETTINGS: MiniMaxSettings = {
  speed: 1.0,
  pitch: 0,
  volume: 80,
  emotion: 'neutral',
  sample_rate: 24000,
};

export function getDefaultSettings(provider: VoiceProvider): VoiceSettings {
  switch (provider) {
    case 'elevenlabs':
      return DEFAULT_ELEVENLABS_SETTINGS;
    case 'minimax':
      return DEFAULT_MINIMAX_SETTINGS;
    case 'custom':
    default:
      return {};
  }
}
