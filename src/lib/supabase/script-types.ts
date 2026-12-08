// ============================================
// Script System Types
// Part of Phase 4: AI Influencer Script Engine
// ============================================

// Script type enum matching database
export type ScriptType =
  | 'affirmation_vision'
  | 'problem_solution'
  | 'quiet_truth'
  | 'pattern_interrupt'
  | 'story_based'
  | 'soft_bridge'
  | 'testimonial_bridge'
  | 'direct_ask';

// Life Force 8 desires matching database
export type LifeForceDesire =
  | 'survival_life_extension'
  | 'food_beverages'
  | 'freedom_from_fear'
  | 'sexual_companionship'
  | 'comfortable_living'
  | 'superiority_winning'
  | 'care_protection_loved_ones'
  | 'social_approval';

// Script status
export type ScriptStatus = 'draft' | 'approved' | 'used' | 'archived';

// Variation type
export type VariationType = 'hook' | 'close' | 'cta';

// CTA type
export type CtaType = 'link_in_bio' | 'dm_trigger' | 'comment_trigger' | 'save_follow';

// ============================================
// Validation Scores Interface
// ============================================

export interface ScriptValidationScores {
  hook_score?: number; // 1-10
  mental_movie_score?: number; // 1-10
  reframe_score?: number; // 1-10
  emotion_score?: number; // 1-10
  voice_match_score?: number; // 1-10
}

// ============================================
// Validation Notes Interface
// ============================================

export interface ScriptValidationNotes {
  hook_notes?: string;
  mental_movie_notes?: string;
  reframe_notes?: string;
  emotion_notes?: string;
  voice_match_notes?: string;
  general_notes?: string;
  improvement_suggestions?: string[];
}

// ============================================
// Database Row Types
// ============================================

export interface InfluencerScript {
  id: string;
  user_id: string;
  workspace_id?: string | null;
  influencer_id: string | null;
  character_id: string | null;

  // Script content
  title: string;
  script_type: ScriptType;
  hook: string;
  body: string;
  close: string | null;
  full_script: string; // Generated column

  // Psychology metadata
  life_force_appeals: LifeForceDesire[];
  target_emotion: string | null;
  reframe_used: string | null;
  mental_movies: string[] | null;

  // Validation scores (1-10)
  hook_score: number | null;
  mental_movie_score: number | null;
  reframe_score: number | null;
  emotion_score: number | null;
  voice_match_score: number | null;
  overall_score: number | null; // Generated column

  // Validation notes
  validation_notes: ScriptValidationNotes | null;

  // CTA for conversion scripts
  cta_type: CtaType | null;
  cta_text: string | null;
  offer_id: string | null;

  // Metadata
  word_count: number | null;
  estimated_duration_seconds: number | null;
  niche: string | null;
  status: ScriptStatus;

  // Performance (filled after using)
  times_used: number;
  avg_views: number | null;
  avg_engagement_rate: number | null;

  created_at: string;
  updated_at: string;
}

export interface InfluencerScriptInsert {
  id?: string;
  user_id: string;
  workspace_id?: string;
  influencer_id?: string | null;
  character_id?: string | null;

  // Script content
  title: string;
  script_type: ScriptType;
  hook: string;
  body: string;
  close?: string | null;
  // Note: full_script is a generated column in db, don't insert it
  niche?: string | null;

  // Psychology metadata
  life_force_appeals?: LifeForceDesire[];
  target_emotion?: string | null;
  reframe_used?: string | null;
  mental_movies?: string[] | null;

  // Validation scores (1-10)
  hook_score?: number | null;
  mental_movie_score?: number | null;
  reframe_score?: number | null;
  emotion_score?: number | null;
  voice_match_score?: number | null;

  // Validation notes
  validation_notes?: ScriptValidationNotes | null;

  // CTA for conversion scripts
  cta_type?: CtaType | null;
  cta_text?: string | null;
  offer_id?: string | null;

  // Metadata
  word_count?: number | null;
  estimated_duration_seconds?: number | null;
  status?: ScriptStatus;

  // Performance
  times_used?: number;
  avg_views?: number | null;
  avg_engagement_rate?: number | null;

  created_at?: string;
  updated_at?: string;
}

export interface InfluencerScriptUpdate {
  influencer_id?: string | null;
  character_id?: string | null;

  // Script content
  title?: string;
  script_type?: ScriptType;
  hook?: string;
  body?: string;
  close?: string | null;

  // Psychology metadata
  life_force_appeals?: LifeForceDesire[];
  target_emotion?: string | null;
  reframe_used?: string | null;
  mental_movies?: string[] | null;

  // Validation scores (1-10)
  hook_score?: number | null;
  mental_movie_score?: number | null;
  reframe_score?: number | null;
  emotion_score?: number | null;
  voice_match_score?: number | null;

  // Validation notes
  validation_notes?: ScriptValidationNotes | null;

  // CTA for conversion scripts
  cta_type?: CtaType | null;
  cta_text?: string | null;
  offer_id?: string | null;

  // Metadata
  word_count?: number | null;
  estimated_duration_seconds?: number | null;
  niche?: string | null;
  status?: ScriptStatus;

  // Performance
  times_used?: number;
  avg_views?: number | null;
  avg_engagement_rate?: number | null;

  updated_at?: string;
}

// ============================================
// Script Variation Types
// ============================================

export interface ScriptVariation {
  id: string;
  workspace_id: string;
  script_id: string;
  variation_type: VariationType;
  content: string;
  is_original: boolean;

  // Performance tracking
  times_used: number;
  avg_performance_score: number | null;

  created_at: string;
}

export interface ScriptVariationInsert {
  id?: string;
  script_id: string;
  variation_type: VariationType;
  content: string;
  is_original?: boolean;
  times_used?: number;
  avg_performance_score?: number | null;
  created_at?: string;
}

export interface ScriptVariationUpdate {
  variation_type?: VariationType;
  content?: string;
  is_original?: boolean;
  times_used?: number;
  avg_performance_score?: number | null;
}

// ============================================
// Script Generation Log Types
// ============================================

export interface ScriptGenerationLog {
  id: string;
  user_id: string;
  workspace_id: string;
  influencer_id: string | null;

  // Generation params
  script_type: ScriptType;
  topic: string;
  additional_context: string | null;

  // Results
  scripts_generated: number;
  generation_time_ms: number | null;

  created_at: string;
}

export interface ScriptGenerationLogInsert {
  id?: string;
  user_id: string;
  workspace_id?: string;
  influencer_id?: string | null;
  script_type: ScriptType;
  topic: string;
  additional_context?: string | null;
  scripts_generated?: number;
  generation_time_ms?: number | null;
  created_at?: string;
}

// ============================================
// Input Types for CRUD Operations
// ============================================

export interface CreateScriptInput {
  user_id: string;
  workspace_id?: string;
  influencer_id?: string;
  character_id?: string;
  title: string;
  script_type: ScriptType;
  hook: string;
  body: string;
  close?: string;
  niche?: string;
  life_force_appeals?: LifeForceDesire[];
  target_emotion?: string;
  reframe_used?: string;
  mental_movies?: string[];
  cta_type?: CtaType;
  cta_text?: string;
  offer_id?: string;
  word_count?: number;
  estimated_duration_seconds?: number;
  status?: ScriptStatus;
}

export interface UpdateScriptInput {
  influencer_id?: string | null;
  character_id?: string | null;
  title?: string;
  script_type?: ScriptType;
  hook?: string;
  body?: string;
  close?: string | null;
  life_force_appeals?: LifeForceDesire[];
  target_emotion?: string | null;
  reframe_used?: string | null;
  mental_movies?: string[] | null;
  cta_type?: CtaType | null;
  cta_text?: string | null;
  offer_id?: string | null;
  word_count?: number | null;
  estimated_duration_seconds?: number | null;
  niche?: string | null;
  status?: ScriptStatus;
}

export interface CreateVariationInput {
  script_id: string;
  variation_type: VariationType;
  content: string;
  is_original?: boolean;
}

export interface LogGenerationInput {
  user_id: string;
  workspace_id?: string;
  influencer_id?: string;
  script_type: ScriptType;
  topic: string;
  additional_context?: string;
  scripts_generated: number;
  generation_time_ms?: number;
}

// ============================================
// Extended Types with Relations
// ============================================

export interface ScriptWithInfluencer extends InfluencerScript {
  influencer?: {
    id: string;
    name: string;
    niche: string;
  };
}

export interface ScriptWithCharacter extends InfluencerScript {
  character?: {
    id: string;
    name: string;
    influencer_id: string;
  };
}

export interface ScriptWithRelations extends InfluencerScript {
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
  variations?: ScriptVariation[];
}

export interface ScriptWithVariations extends InfluencerScript {
  variations?: ScriptVariation[];
}

// ============================================
// Stats Types
// ============================================

export interface ScriptStats {
  total: number;
  byType: Record<ScriptType, number>;
  byStatus: Record<ScriptStatus, number>;
  avgOverallScore: number | null;
  avgHookScore: number | null;
  avgEmotionScore: number | null;
  totalUsed: number;
}

export interface ScriptFilters {
  scriptType?: ScriptType;
  status?: ScriptStatus;
  influencerId?: string;
  characterId?: string;
  niche?: string;
  minOverallScore?: number;
  limit?: number;
  offset?: number;
}

// ============================================
// Script Type Metadata
// ============================================

export const SCRIPT_TYPE_INFO: Record<ScriptType, { name: string; description: string }> = {
  affirmation_vision: {
    name: 'Affirmation/Vision',
    description: 'Paint a vivid picture of the transformed life your viewer can achieve',
  },
  problem_solution: {
    name: 'Problem/Solution',
    description: 'Identify a specific pain point and present your offer as the solution',
  },
  quiet_truth: {
    name: 'Quiet Truth',
    description: 'Share an uncomfortable truth that most people avoid talking about',
  },
  pattern_interrupt: {
    name: 'Pattern Interrupt',
    description: 'Start with something unexpected to stop the scroll and grab attention',
  },
  story_based: {
    name: 'Story-Based',
    description: 'Tell a relatable story that leads to a lesson or insight',
  },
  soft_bridge: {
    name: 'Soft Bridge',
    description: 'Provide value first, then gently bridge to your offer',
  },
  testimonial_bridge: {
    name: 'Testimonial Bridge',
    description: 'Share a success story or transformation from a customer',
  },
  direct_ask: {
    name: 'Direct Ask',
    description: 'Get straight to the point with a clear call to action',
  },
};

export const LIFE_FORCE_INFO: Record<LifeForceDesire, { name: string; description: string }> = {
  survival_life_extension: {
    name: 'Survival & Life Extension',
    description: 'The desire to live longer, healthier, and avoid death or harm',
  },
  food_beverages: {
    name: 'Enjoyment of Food & Beverages',
    description: 'The pleasure derived from eating and drinking',
  },
  freedom_from_fear: {
    name: 'Freedom from Fear, Pain & Danger',
    description: 'The desire to avoid threats and feel safe',
  },
  sexual_companionship: {
    name: 'Sexual Companionship',
    description: 'The desire for intimate relationships and connection',
  },
  comfortable_living: {
    name: 'Comfortable Living Conditions',
    description: 'The desire for comfort, convenience, and pleasant surroundings',
  },
  superiority_winning: {
    name: 'Superiority & Winning',
    description: 'The desire to be the best, achieve, and outperform others',
  },
  care_protection_loved_ones: {
    name: 'Care & Protection of Loved Ones',
    description: 'The desire to protect and provide for family and friends',
  },
  social_approval: {
    name: 'Social Approval',
    description: 'The desire to be liked, respected, and accepted by others',
  },
};

// ============================================
// Utility Functions
// ============================================

export function calculateWordCount(text: string): number {
  return text
    .trim()
    .split(/\s+/)
    .filter((word) => word.length > 0).length;
}

export function calculateDuration(wordCount: number, wordsPerMinute: number = 150): number {
  // Returns estimated duration in seconds
  return Math.ceil((wordCount / wordsPerMinute) * 60);
}

export function getScriptTypeInfo(type: ScriptType): { name: string; description: string } {
  return SCRIPT_TYPE_INFO[type];
}

export function getLifeForceInfo(desire: LifeForceDesire): { name: string; description: string } {
  return LIFE_FORCE_INFO[desire];
}
