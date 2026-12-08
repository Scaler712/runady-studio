// Smart Ads Types for skills-based ad creation flow

export interface SmartAdProductAnalysis {
  productSummary: string;
  keyBenefits: string[];
  audienceInsights: string;
  emotionalTriggers: string[];
}

export interface SmartAdRecommendation {
  id: string;
  confidence: number;
  reason: string;
}

export interface SmartAdRecommendations {
  angles: SmartAdRecommendation[];
  hooks: SmartAdRecommendation[];
  styles: SmartAdRecommendation[];
}

export interface GeneratedAdContent {
  hookText: string;
  hookVariations: string[];
  script: string;
  visualPrompt: string;
  videoPrompt?: string;
}

export interface SmartAdConfig {
  // Input
  productDescription: string;
  industry: string;
  targetAudience: string;

  // Selected patterns
  angleId: string;
  hookId: string;
  styleId: string;
  characterId?: string;
  settingId?: string;
  lightingId?: string;

  // Generated content
  content?: GeneratedAdContent;
}

export type Industry =
  | 'courses'
  | 'saas'
  | 'coaching'
  | 'health'
  | 'lifestyle'
  | 'b2b'
  | 'ecommerce'
  | 'local_services';

export const INDUSTRY_LABELS: Record<Industry, string> = {
  courses: 'Online Courses',
  saas: 'SaaS / Software',
  coaching: 'Coaching / Consulting',
  health: 'Health & Wellness',
  lifestyle: 'Lifestyle Products',
  b2b: 'B2B / Enterprise',
  ecommerce: 'E-Commerce',
  local_services: 'Local Services',
};

export const INDUSTRIES: Industry[] = [
  'courses',
  'saas',
  'coaching',
  'health',
  'lifestyle',
  'b2b',
  'ecommerce',
  'local_services',
];
