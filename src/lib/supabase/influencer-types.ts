// ============================================
// Influencer System Types
// ============================================

// Niche categories for AI influencers
export type NicheCategory =
  | 'spiritual'
  | 'fitness'
  | 'relationships'
  | 'business'
  | 'health'
  | 'personal_dev'
  | 'finance'
  | 'productivity'
  | 'mindset'
  | 'other';

// Influencer status
export type InfluencerStatus = 'draft' | 'active' | 'paused' | 'archived';

// Avatar research status
export type AvatarResearchStatus = 'in_progress' | 'completed';

// Niche validation status
export type NicheValidationStatus = 'pending' | 'validated' | 'rejected';

// Character image types
export type CharacterImageType = 'portrait' | 'setting' | 'expression' | 'variation';

// ============================================
// JSONB Field Types
// ============================================

export interface CharacterDemographics {
  age?: string;
  gender?: string;
  ethnicity?: string;
  location?: string;
}

export interface CharacterPhysicalAppearance {
  face?: string;
  hair?: string;
  build?: string;
  features?: string[];
  skin_tone?: string;
  eye_color?: string;
}

export interface CharacterStyle {
  clothing?: string[];
  colors?: string[];
  accessories?: string[];
  aesthetic?: string;
  brands?: string[];
}

export interface CharacterSettings {
  primary_setting?: string;
  secondary_settings?: string[];
  lighting?: string;
  mood?: string;
  props?: string[];
}

export interface CharacterEnergyPresence {
  expression?: string;
  vibe?: string;
  feeling?: string; // how they make people feel
  energy_level?: string;
  communication_style?: string;
}

export interface ResearchSource {
  platform: string;
  url?: string;
  subreddit?: string;
  search_term?: string;
  notes?: string;
}

export interface PainLanguage {
  quote: string;
  source?: string;
  category?: string;
  emotional_intensity?: number; // 1-10
}

export interface AspirationLanguage {
  quote: string;
  source?: string;
  category?: string;
}

export interface FailedSolution {
  solution: string;
  why_failed?: string;
  frequency?: number;
}

export interface Objection {
  objection: string;
  source?: string;
  frequency?: number;
}

export interface EmotionalTrigger {
  trigger: string;
  emotion?: string;
  source?: string;
}

export interface TargetDemographics {
  age_range?: string;
  gender?: string;
  income_level?: string;
  education?: string;
  occupation?: string;
  location?: string;
  life_stage?: string;
}

export interface TargetPsychographics {
  beliefs?: string[];
  values?: string[];
  lifestyle?: string[];
  interests?: string[];
  media_consumption?: string[];
  pain_points?: string[];
  aspirations?: string[];
}

export interface CompetitorAnalysis {
  name: string;
  niche?: string;
  followers?: number;
  content_style?: string;
  strengths?: string[];
  weaknesses?: string[];
  opportunities?: string[];
}

export interface NicheValidationScores {
  specific_transformation_score?: number;
  daily_pain_score?: number;
  age_demographic_score?: number;
  monetization_score?: number;
  offer_fit_score?: number;
  overall_score?: number;
}

export interface CharacterImageMetadata {
  width?: number;
  height?: number;
  model?: string;
  seed?: number;
  generation_params?: Record<string, unknown>;
  // Generation tracking
  task_id?: string;
  generation_status?: 'pending' | 'processing' | 'completed' | 'failed';
  error_message?: string;
}

// ============================================
// Database Row Types
// ============================================

export interface Influencer {
  id: string;
  user_id: string;
  workspace_id?: string | null;
  name: string;
  niche: string;
  niche_category: NicheCategory | null;
  status: InfluencerStatus;
  avatar_research: Record<string, unknown> | null;
  niche_validation: NicheValidationScores | null;
  created_at: string;
  updated_at: string;
}

export interface InfluencerInsert {
  id?: string;
  user_id: string;
  workspace_id?: string;
  name: string;
  niche: string;
  niche_category?: NicheCategory | null;
  status?: InfluencerStatus;
  avatar_research?: Record<string, unknown> | null;
  niche_validation?: NicheValidationScores | null;
  created_at?: string;
  updated_at?: string;
}

export interface InfluencerUpdate {
  name?: string;
  niche?: string;
  niche_category?: NicheCategory | null;
  status?: InfluencerStatus;
  avatar_research?: Record<string, unknown> | null;
  niche_validation?: NicheValidationScores | null;
  updated_at?: string;
}

export interface InfluencerCharacter {
  id: string;
  workspace_id: string;
  influencer_id: string;
  name: string;
  concept: string | null;
  demographics: CharacterDemographics | null;
  physical_appearance: CharacterPhysicalAppearance | null;
  style: CharacterStyle | null;
  settings: CharacterSettings | null;
  energy_presence: CharacterEnergyPresence | null;
  authority_signals: string[] | null;
  unique_angle: string | null;
  character_bible: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface InfluencerCharacterInsert {
  id?: string;
  influencer_id: string;
  workspace_id?: string;
  name: string;
  concept?: string | null;
  demographics?: CharacterDemographics | null;
  physical_appearance?: CharacterPhysicalAppearance | null;
  style?: CharacterStyle | null;
  settings?: CharacterSettings | null;
  energy_presence?: CharacterEnergyPresence | null;
  authority_signals?: string[] | null;
  unique_angle?: string | null;
  character_bible?: string | null;
  is_active?: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface InfluencerCharacterUpdate {
  name?: string;
  concept?: string | null;
  demographics?: CharacterDemographics | null;
  physical_appearance?: CharacterPhysicalAppearance | null;
  style?: CharacterStyle | null;
  settings?: CharacterSettings | null;
  energy_presence?: CharacterEnergyPresence | null;
  authority_signals?: string[] | null;
  unique_angle?: string | null;
  character_bible?: string | null;
  is_active?: boolean;
  updated_at?: string;
}

export interface InfluencerCharacterImage {
  id: string;
  workspace_id: string;
  character_id: string;
  image_url: string;
  thumbnail_url: string | null;
  prompt: string | null;
  prompt_template: string | null;
  image_type: CharacterImageType;
  is_primary: boolean;
  metadata: CharacterImageMetadata | null;
  created_at: string;
}

export interface InfluencerCharacterImageInsert {
  id?: string;
  character_id: string;
  workspace_id?: string;
  image_url: string;
  thumbnail_url?: string | null;
  prompt?: string | null;
  prompt_template?: string | null;
  image_type?: CharacterImageType;
  is_primary?: boolean;
  metadata?: CharacterImageMetadata | null;
  created_at?: string;
}

export interface InfluencerCharacterImageUpdate {
  image_url?: string;
  thumbnail_url?: string | null;
  prompt?: string | null;
  prompt_template?: string | null;
  image_type?: CharacterImageType;
  is_primary?: boolean;
  metadata?: CharacterImageMetadata | null;
}

export interface AvatarResearch {
  id: string;
  influencer_id: string | null;
  user_id: string;
  niche: string;
  research_sources: ResearchSource[] | null;
  pain_language: PainLanguage[] | null;
  aspiration_language: AspirationLanguage[] | null;
  failed_solutions: FailedSolution[] | null;
  objections: Objection[] | null;
  emotional_triggers: EmotionalTrigger[] | null;
  keywords: string[] | null;
  demographics: TargetDemographics | null;
  psychographics: TargetPsychographics | null;
  raw_research: string | null;
  ai_analysis: string | null;
  status: AvatarResearchStatus;
  created_at: string;
  updated_at: string;
}

export interface AvatarResearchInsert {
  id?: string;
  influencer_id?: string | null;
  user_id: string;
  workspace_id?: string;
  niche: string;
  research_sources?: ResearchSource[] | null;
  pain_language?: PainLanguage[] | null;
  aspiration_language?: AspirationLanguage[] | null;
  failed_solutions?: FailedSolution[] | null;
  objections?: Objection[] | null;
  emotional_triggers?: EmotionalTrigger[] | null;
  keywords?: string[] | null;
  demographics?: TargetDemographics | null;
  psychographics?: TargetPsychographics | null;
  raw_research?: string | null;
  ai_analysis?: string | null;
  status?: AvatarResearchStatus;
  created_at?: string;
  updated_at?: string;
}

export interface AvatarResearchUpdate {
  influencer_id?: string | null;
  niche?: string;
  research_sources?: ResearchSource[] | null;
  pain_language?: PainLanguage[] | null;
  aspiration_language?: AspirationLanguage[] | null;
  failed_solutions?: FailedSolution[] | null;
  objections?: Objection[] | null;
  emotional_triggers?: EmotionalTrigger[] | null;
  keywords?: string[] | null;
  demographics?: TargetDemographics | null;
  psychographics?: TargetPsychographics | null;
  raw_research?: string | null;
  ai_analysis?: string | null;
  status?: AvatarResearchStatus;
  updated_at?: string;
}

export interface NicheValidation {
  id: string;
  user_id: string;
  influencer_id: string | null;
  niche_idea: string;
  category: string | null;
  specific_transformation_score: number | null;
  daily_pain_score: number | null;
  age_demographic_score: number | null;
  monetization_score: number | null;
  offer_fit_score: number | null;
  overall_score: number | null;
  strengths: string[] | null;
  weaknesses: string[] | null;
  opportunities: string[] | null;
  competitor_analysis: CompetitorAnalysis[] | null;
  recommended_angles: string[] | null;
  ai_feedback: string | null;
  status: NicheValidationStatus;
  created_at: string;
}

export interface NicheValidationInsert {
  id?: string;
  user_id: string;
  workspace_id?: string;
  influencer_id?: string | null;
  niche_idea: string;
  category?: string | null;
  specific_transformation_score?: number | null;
  daily_pain_score?: number | null;
  age_demographic_score?: number | null;
  monetization_score?: number | null;
  offer_fit_score?: number | null;
  overall_score?: number | null;
  strengths?: string[] | null;
  weaknesses?: string[] | null;
  opportunities?: string[] | null;
  competitor_analysis?: CompetitorAnalysis[] | null;
  recommended_angles?: string[] | null;
  ai_feedback?: string | null;
  status?: NicheValidationStatus;
  created_at?: string;
}

export interface NicheValidationUpdate {
  influencer_id?: string | null;
  niche_idea?: string;
  category?: string | null;
  specific_transformation_score?: number | null;
  daily_pain_score?: number | null;
  age_demographic_score?: number | null;
  monetization_score?: number | null;
  offer_fit_score?: number | null;
  overall_score?: number | null;
  strengths?: string[] | null;
  weaknesses?: string[] | null;
  opportunities?: string[] | null;
  competitor_analysis?: CompetitorAnalysis[] | null;
  recommended_angles?: string[] | null;
  ai_feedback?: string | null;
  status?: NicheValidationStatus;
}

// ============================================
// Extended Types with Relations
// ============================================

export interface InfluencerWithCharacters extends Influencer {
  characters?: InfluencerCharacter[];
}

export interface InfluencerCharacterWithImages extends InfluencerCharacter {
  images?: InfluencerCharacterImage[];
}

export interface InfluencerFull extends Influencer {
  characters?: InfluencerCharacterWithImages[];
  research?: AvatarResearch[];
  validations?: NicheValidation[];
}
