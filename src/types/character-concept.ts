// Character Concept Types for AI Influencer System

export interface CharacterDemographics {
  age: number;
  gender: string;
  ethnicity: string;
  location: string;
}

export interface CharacterPhysicalAppearance {
  face: string;
  hair: string;
  build: string;
  distinguishingFeatures: string[];
}

export interface CharacterStyle {
  clothing: string;
  colors: string[];
  accessories: string[];
  aesthetic: string;
}

export interface CharacterSettings {
  primary: string;
  secondary: string[];
  lighting: string;
}

export interface CharacterEnergyPresence {
  expression: string;
  vibe: string;
  howTheyMakePeopleFeel: string;
}

export interface CharacterConcept {
  id: string;
  name: string;
  tagline: string;
  demographics: CharacterDemographics;
  physicalAppearance: CharacterPhysicalAppearance;
  style: CharacterStyle;
  settings: CharacterSettings;
  energyPresence: CharacterEnergyPresence;
  authoritySignals: string[];
  uniqueAngle: string;
  whyItWorks: string;
}

export interface CharacterBible {
  concept: CharacterConcept;
  visualPrompt: string;
  contentGuidelines: {
    topics: string[];
    tone: string;
    vocabulary: string[];
    avoidTopics: string[];
  };
  brandVoice: {
    personality: string;
    speakingStyle: string;
    catchphrases: string[];
  };
  settingDescriptions: {
    primary: string;
    variations: string[];
  };
  generatedAt: string;
}

export interface SavedCharacter {
  id: string;
  influencer_id: string;
  name: string;
  concept: CharacterConcept;
  character_bible: CharacterBible | null;
  status: 'draft' | 'active' | 'archived';
  is_active: boolean;
  primary_image_url: string | null;
  created_at: string;
  updated_at: string;
}

// For the wizard flow
export interface CharacterGenerationState {
  step: number;
  selectedInfluencerId: string | null;
  selectedResearchId: string | null;
  researchData: AvatarResearchSummary | null;
  generatedConcepts: CharacterConcept[];
  selectedConceptIndex: number | null;
  expandedConcept: CharacterConcept | null;
  characterBible: CharacterBible | null;
  isSaving: boolean;
}

// Simplified research summary for character generation
export interface AvatarResearchSummary {
  id: string;
  niche: string;
  demographics: {
    age_range: string;
    gender: string;
    location: string;
    occupation: string;
  };
  corePainPoints: string[];
  coreDesires: string[];
  emotionalTriggers: string[];
  contentThemes: string[];
  toneRecommendations: string[];
  idealCustomerAvatar: string;
}

// API request/response types
export interface GenerateConceptsRequest {
  research: AvatarResearchSummary;
  count?: number;
}

export interface GenerateConceptsResponse {
  concepts: CharacterConcept[];
}

export interface ExpandConceptRequest {
  concept: CharacterConcept;
  research: AvatarResearchSummary;
}

export interface ExpandConceptResponse {
  expandedConcept: CharacterConcept;
  characterBible: CharacterBible;
}
