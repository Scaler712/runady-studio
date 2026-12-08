import { z } from "zod";

// Common schemas
export const aspectRatioSchema = z.enum(["9:16", "16:9", "1:1"]);
export const durationSchema = z.number().int().min(1).max(60);

// Video generation
export const generateVideoSchema = z.object({
  productName: z.string().min(1).max(200),
  productDescription: z.string().min(1).max(2000),
  script: z.string().min(1).max(5000),
  aspectRatio: aspectRatioSchema,
  duration: durationSchema,
  influencerId: z.string().min(1).max(100),
  productImageUrl: z.string().url().optional(),
  productAnalysis: z
    .object({
      visualDescription: z.string(),
      productAppearance: z.string(),
      suggestedInteractions: z.array(z.string()),
      keyFeatures: z.array(z.string()),
      colorPalette: z.string(),
    })
    .optional(),
  useMockGeneration: z.boolean().optional(),
  useReferenceImages: z.boolean().optional(),
  useStoryboardFormat: z.boolean().optional(),
});

// Image generation
export const generateImageSchema = z.object({
  prompt: z.string().min(1).max(20000),
  model: z.enum(["nano-banana-2", "gpt-image-2", "z-image-turbo"]).optional().default("nano-banana-2"),
  aspect_ratio: aspectRatioSchema.optional().default("9:16"),
  resolution: z.enum(["1K", "2K", "4K"]).optional().default("2K"),
  output_format: z.enum(["png", "jpg", "webp"]).optional().default("png"),
  // Quality tier — honored by gpt-image-2
  quality: z.enum(["low", "medium", "high"]).optional().default("high"),
  reference_image: z.string().optional(),
  // image_input: native field for reference images (up to 14 URLs, Kie/fal edit endpoints)
  image_input: z.array(z.string()).max(14).optional(),
});

// Video Gen (all models)
export const generateVideoGenSchema = z.object({
  prompt: z.string().min(1).max(5000),
  modelId: z.string().min(1),
  duration: z.number().int().min(1).max(60).optional(),
  aspectRatio: z.string().optional().default("16:9"),
  quality: z.string().optional(),
  resolution: z.string().optional(),
  imageUrls: z.array(z.string().url()).optional(),
  // Model-specific
  mode: z.enum(["std", "pro"]).optional(),
  sound: z.boolean().optional(),
  promptOptimizer: z.boolean().optional(),
  fixedLens: z.boolean().optional(),
  generateAudio: z.boolean().optional(),
});

// Brand guardrails schema
export const brandGuardrailsSchema = z.object({
  voiceTone: z.string().max(200).optional(),
  voicePersonality: z.array(z.string()).optional(),
  requiredPhrases: z.array(z.string()).optional(),
  requiredHashtags: z.array(z.string()).optional(),
  callToAction: z.string().max(200).optional(),
  forbiddenWords: z.array(z.string()).optional(),
  forbiddenTopics: z.array(z.string()).optional(),
  competitorMentions: z.array(z.string()).optional(),
  visualStyle: z.string().max(200).optional(),
  colorPreferences: z.array(z.string()).optional(),
  avoidColors: z.array(z.string()).optional(),
  audienceDescription: z.string().max(1000).optional(),
  audiencePainPoints: z.array(z.string()).optional(),
  audienceDesires: z.array(z.string()).optional(),
});

// Script generation
export const generateScriptSchema = z.object({
  product: z.string().max(200).optional(),
  productDescription: z.string().max(2000).optional(),
  targetAudience: z.string().max(500).optional(),
  tone: z.string().max(100).optional(),
  template: z.string().max(100).optional(),
  duration: z.number().int().min(5).max(120).optional().default(30),
  hooks: z.string().max(1000).optional(),
  customInstructions: z.string().max(2000).optional(),
  websiteUrl: z.string().url().optional(),
  guardrails: brandGuardrailsSchema.optional(),
});

// Bulk generation
export const bulkGenerateItemSchema = z.object({
  prompt: z.string().min(1).max(2000),
  model: z.string().optional(),
  aspectRatio: z.string().optional(),
  duration: z.number().int().min(1).max(60).optional(),
});

export const bulkGenerateSchema = z.object({
  items: z.array(bulkGenerateItemSchema).min(1).max(50),
  type: z.enum(["video", "image"]),
  defaultModel: z.string().optional(),
  defaultAspectRatio: z.string().optional(),
  defaultDuration: z.number().int().optional(),
  referenceImage: z.string().optional(), // Base64 encoded image for style reference
});

// Product analysis
export const analyzeProductSchema = z.object({
  productName: z.string().min(1).max(200),
  productDescription: z.string().min(1).max(2000),
  productImage: z.string().optional(),
});

// Prompt enhancement
export const enhancePromptSchema = z.object({
  script: z.string().min(1).max(5000),
  characterType: z.string().max(200).optional(),
  location: z.string().max(200).optional(),
  tone: z.string().max(100).optional(),
  duration: z.number().int().min(1).max(120).optional(),
  currentPrompt: z.string().max(10000).optional(),
});

// Hooks generation
export const generateHooksSchema = z.object({
  product: z.string().min(1).max(200),
  description: z.string().max(2000).optional(),
  targetAudience: z.string().max(500).optional(),
  tone: z.string().max(100).optional(),
  hookTypes: z.array(z.string()).optional(),
  count: z.number().int().min(1).max(20).optional().default(5),
});

export type GenerateVideoInput = z.infer<typeof generateVideoSchema>;
export type GenerateImageInput = z.infer<typeof generateImageSchema>;
export type GenerateVideoGenInput = z.infer<typeof generateVideoGenSchema>;
export type GenerateScriptInput = z.infer<typeof generateScriptSchema>;
export type BulkGenerateInput = z.infer<typeof bulkGenerateSchema>;
export type AnalyzeProductInput = z.infer<typeof analyzeProductSchema>;
export type EnhancePromptInput = z.infer<typeof enhancePromptSchema>;
export type GenerateHooksInput = z.infer<typeof generateHooksSchema>;

// Hooks generation (legacy API - used by generate-hooks route)
export const generateHooksLegacySchema = z.object({
  productDescription: z.string().min(1, "Product description is required").max(2000),
  targetAudience: z.string().max(500).optional(),
  hookTypes: z.array(z.string()).min(1, "At least one hook type is required"),
  hooksPerType: z.number().int().min(1).max(20).optional().default(5),
});

// B-Roll generation
export const generateBrollSchema = z.object({
  context: z.string().max(2000).optional(),
  category: z.string().max(100).optional(),
  style: z.string().max(500).optional(),
  count: z.number().int().min(1).max(10).optional(),
  aspectRatio: z.string().max(20).optional(),
  duration: z.number().int().min(1).max(60).optional(),
  generate: z.boolean().optional(),
  model: z.string().max(100).optional(),
});

// Simple video generation
export const generateSimpleVideoSchema = z.object({
  prompt: z.string().min(1, "Prompt is required").max(10000),
  model: z.string().max(100).optional().default("veo-3-1-fast"),
  duration: z.string().max(10).optional().default("10"),
  aspect_ratio: z.string().max(20).optional().default("9:16"),
  negative_prompt: z.string().max(2000).optional(),
});

// Long video generation
export const generateLongVideoSchema = z.object({
  project: z.object({
    product: z.object({
      name: z.string().min(1).max(200),
      description: z.string().max(2000),
    }),
    script: z.object({
      content: z.string().min(1, "Script content is required").max(10000),
    }).passthrough(),
    settings: z.object({
      videoModel: z.string().max(100),
      aspectRatio: z.string().max(20),
    }).passthrough(),
  }).passthrough(),
  avatar: z.object({
    id: z.string(),
    name: z.string(),
    isCustom: z.boolean().optional(),
    description: z.string().optional(),
  }).passthrough(),
  targetDuration: z.number().int().min(15).max(120),
});

// Character image generation
export const generateCharacterImageSchema = z.object({
  prompt: z.string().min(10, "Please provide a detailed prompt (at least 10 characters)").max(20000),
  aspectRatio: z.enum(["1:1", "2:3", "3:2", "3:4", "4:3", "9:16", "16:9"]).optional().default("1:1"),
  resolution: z.enum(["1K", "2K", "4K"]).optional().default("2K"),
  referenceImages: z.array(z.string()).optional(),
});

// Text-to-speech
export const textToSpeechSchema = z.object({
  text: z.string().min(1, "Text is required").max(5000, "Text too long (max 5000 characters)"),
  voice: z.string().max(200).optional().default("rachel"),
  stability: z.number().min(0).max(1).optional().default(0.5),
  similarityBoost: z.number().min(0).max(1).optional().default(0.75),
  provider: z.enum(["elevenlabs", "chatterbox", "minimax"]).optional().default("elevenlabs"),
  audioUrl: z.string().optional(),
  temperature: z.number().min(0).max(2).optional().default(0.7),
  cfg: z.number().min(0).max(1).optional().default(0.6),
  exaggeration: z.number().min(0).max(1).optional().default(0.25),
  isPreview: z.boolean().optional().default(false),
});

export type GenerateHooksLegacyInput = z.infer<typeof generateHooksLegacySchema>;
export type GenerateBrollInput = z.infer<typeof generateBrollSchema>;
export type GenerateSimpleVideoInput = z.infer<typeof generateSimpleVideoSchema>;
export type GenerateLongVideoInput = z.infer<typeof generateLongVideoSchema>;
export type GenerateCharacterImageInput = z.infer<typeof generateCharacterImageSchema>;
export type TextToSpeechInput = z.infer<typeof textToSpeechSchema>;

// Smart Ad Generation schemas
export const smartAdAnalyzeSchema = z.object({
  action: z.literal('analyze'),
  productUrl: z.string().url().optional(),
  productDescription: z.string().min(10, 'Product description must be at least 10 characters'),
  industry: z.enum(['courses', 'saas', 'coaching', 'health', 'lifestyle', 'b2b', 'ecommerce', 'local_services']),
  targetAudience: z.string().min(5, 'Target audience must be at least 5 characters'),
});

export const smartAdGenerateSchema = z.object({
  action: z.literal('generate'),
  productDescription: z.string().min(10),
  industry: z.string(),
  targetAudience: z.string(),
  angleId: z.string(),
  hookId: z.string(),
  styleId: z.string(),
  characterId: z.string().optional(),
  settingId: z.string().optional(),
  lightingId: z.string().optional(),
});

export const smartAdSchema = z.discriminatedUnion('action', [
  smartAdAnalyzeSchema,
  smartAdGenerateSchema,
]);

export type SmartAdAnalyzeInput = z.infer<typeof smartAdAnalyzeSchema>;
export type SmartAdGenerateInput = z.infer<typeof smartAdGenerateSchema>;
export type SmartAdInput = z.infer<typeof smartAdSchema>;

// Visual Prompt Generation
export const visualPromptProductSchema = z.object({
  name: z.string().min(1).max(200),
  description: z.string().min(1).max(2000),
  features: z.array(z.string()).optional(),
  headline: z.string().max(200).optional(),
  subheadline: z.string().max(200).optional(),
  cta: z.string().max(100).optional(),
});

export const visualPromptCustomElementsSchema = z.object({
  background: z.string().max(200).optional(),
  props: z.array(z.string()).optional(),
  mood: z.string().max(100).optional(),
  colorScheme: z.array(z.string()).optional(),
});

export const generateVisualPromptSchema = z.object({
  product: visualPromptProductSchema,
  styleId: z.string().min(1).max(100),
  aspectRatio: z.enum(['1:1', '9:16', '16:9', '4:5']),
  includeTextOverlays: z.boolean().optional().default(false),
  characterId: z.string().max(100).optional(),
  settingId: z.string().max(100).optional(),
  lightingId: z.string().max(100).optional(),
  customElements: visualPromptCustomElementsSchema.optional(),
  outputType: z.enum(['image', 'video']),
  industry: z.string().max(100).optional(),
});

export type GenerateVisualPromptInput = z.infer<typeof generateVisualPromptSchema>;

// Winning Ads schemas
export const createWinningAdSchema = z.object({
  generationId: z.string().uuid().optional(),
  hookUsed: z.string().min(1).max(1000),
  angleUsed: z.string().min(1).max(200),
  visualStyle: z.string().min(1).max(200),
  spend: z.number().min(0).optional(),
  impressions: z.number().int().min(0).optional(),
  clicks: z.number().int().min(0).optional(),
  conversions: z.number().int().min(0).optional(),
  revenue: z.number().min(0).optional(),
  notes: z.string().max(2000).optional(),
});

export const updateWinningAdMetricsSchema = z.object({
  adId: z.string().uuid(),
  metrics: z.object({
    spend: z.number().min(0).optional(),
    impressions: z.number().int().min(0).optional(),
    clicks: z.number().int().min(0).optional(),
    conversions: z.number().int().min(0).optional(),
    revenue: z.number().min(0).optional(),
  }),
  markAsWinner: z.boolean().optional(),
});

export const winningAdsQuerySchema = z.object({
  winner_only: z.coerce.boolean().optional(),
  angle: z.string().optional(),
  style: z.string().optional(),
});

export type CreateWinningAdInput = z.infer<typeof createWinningAdSchema>;
export type UpdateWinningAdMetricsInput = z.infer<typeof updateWinningAdMetricsSchema>;
export type WinningAdsQueryInput = z.infer<typeof winningAdsQuerySchema>;

// Ad Iterations schemas
export const iterationTypeSchema = z.enum(['hook', 'visual', 'format', 'angle']);

export const iterationContextSchema = z.object({
  product: z.object({
    name: z.string().min(1).max(200),
    description: z.string().min(1).max(2000),
  }),
  audience: z.object({
    description: z.string().min(1).max(500),
    temperature: z.enum(['cold', 'warm', 'hot']),
  }),
  industry: z.string().min(1).max(100),
});

export const generateIterationsSchema = z.object({
  parentAdId: z.string().uuid(),
  iterationType: iterationTypeSchema,
  count: z.number().int().min(1).max(10),
  context: iterationContextSchema,
  constraints: z.object({
    keepElements: z.array(z.string()).optional(),
    avoidElements: z.array(z.string()).optional(),
  }).optional(),
});

export const updateIterationPerformanceSchema = z.object({
  iterationId: z.string().uuid(),
  generationId: z.string().uuid().optional(),
  metrics: z.object({
    spend: z.number().min(0).optional(),
    impressions: z.number().int().min(0).optional(),
    clicks: z.number().int().min(0).optional(),
    conversions: z.number().int().min(0).optional(),
    revenue: z.number().min(0).optional(),
  }),
});

export const iterationsQuerySchema = z.object({
  parent_ad_id: z.string().uuid(),
  type: iterationTypeSchema.optional(),
});

export type GenerateIterationsInput = z.infer<typeof generateIterationsSchema>;
export type UpdateIterationPerformanceInput = z.infer<typeof updateIterationPerformanceSchema>;
export type IterationsQueryInput = z.infer<typeof iterationsQuerySchema>;

// =============================================================================
// AI INFLUENCER SYSTEM - PHASE 1: AVATAR RESEARCH & NICHE VALIDATION
// =============================================================================

// Influencer schemas
export const influencerNicheSchema = z.enum([
  'health_fitness',
  'business_finance',
  'relationships_dating',
  'spirituality_mindset',
  'beauty_skincare',
  'productivity_self_improvement',
  'parenting_family',
  'career_professional',
  'lifestyle_luxury',
  'tech_ai',
  'other'
]);

export const influencerMonetizationSchema = z.enum([
  'digital_products',
  'coaching_consulting',
  'affiliate_marketing',
  'sponsored_content',
  'community_membership',
  'physical_products',
  'services',
  'other'
]);

export const createInfluencerSchema = z.object({
  name: z.string().min(1).max(100),
  handle: z.string().min(1).max(50).optional(),
  niche: influencerNicheSchema,
  subNiche: z.string().max(100).optional(),
  targetAudience: z.string().max(500).optional(),
  monetizationModel: influencerMonetizationSchema.optional(),
  pricePoint: z.enum(['low', 'medium', 'high', 'premium']).optional(),
  characterPresetId: z.string().uuid().optional(),
  avatarImageUrl: z.string().url().optional(),
  brandVoice: z.string().max(1000).optional(),
  contentPillars: z.array(z.string().max(100)).max(5).optional(),
  status: z.enum(['draft', 'researching', 'validated', 'active']).optional().default('draft'),
});

export const updateInfluencerSchema = createInfluencerSchema.partial();

// Avatar Research schemas
export const researchSourceSchema = z.enum([
  'amazon_reviews',
  'reddit',
  'youtube_comments',
  'tiktok_comments',
  'quora',
  'forums',
  'surveys',
  'interviews',
  'competitor_analysis',
  'other'
]);

export const researchDataSchema = z.object({
  painPoints: z.array(z.object({
    text: z.string().max(500),
    source: researchSourceSchema,
    sourceUrl: z.string().url().optional(),
    frequency: z.enum(['rare', 'occasional', 'common', 'very_common']).optional(),
  })).optional(),
  aspirations: z.array(z.object({
    text: z.string().max(500),
    source: researchSourceSchema,
    sourceUrl: z.string().url().optional(),
  })).optional(),
  failedSolutions: z.array(z.object({
    solution: z.string().max(200),
    whyFailed: z.string().max(500).optional(),
    source: researchSourceSchema,
  })).optional(),
  objections: z.array(z.object({
    text: z.string().max(500),
    type: z.enum(['price', 'time', 'trust', 'relevance', 'urgency', 'other']).optional(),
    source: researchSourceSchema,
  })).optional(),
  languagePatterns: z.array(z.object({
    phrase: z.string().max(200),
    context: z.string().max(500).optional(),
    source: researchSourceSchema,
  })).optional(),
  demographics: z.object({
    ageRange: z.string().max(50).optional(),
    gender: z.string().max(50).optional(),
    income: z.string().max(100).optional(),
    location: z.string().max(100).optional(),
    occupation: z.string().max(100).optional(),
    interests: z.array(z.string().max(100)).optional(),
  }).optional(),
});

export const createAvatarResearchSchema = z.object({
  influencerId: z.string().uuid(),
  title: z.string().min(1).max(200),
  description: z.string().max(1000).optional(),
  researchData: researchDataSchema.optional(),
  status: z.enum(['in_progress', 'completed', 'archived']).optional().default('in_progress'),
});

export const updateAvatarResearchSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  description: z.string().max(1000).optional(),
  researchData: researchDataSchema.optional(),
  status: z.enum(['in_progress', 'completed', 'archived']).optional(),
  analysisResult: z.any().optional(), // Will be populated by AI analysis
});

// Avatar Research Analysis schemas
export const analyzeAvatarResearchSchema = z.object({
  researchId: z.string().uuid(),
  researchData: researchDataSchema,
  niche: z.string().max(100),
  targetAudience: z.string().max(500).optional(),
});

export const avatarResearchAnalysisResultSchema = z.object({
  summary: z.string(),
  topPainPoints: z.array(z.object({
    pain: z.string(),
    intensity: z.enum(['high', 'medium', 'low']),
    quote: z.string(),
  })),
  transformationPromise: z.string(),
  positioningAgainst: z.array(z.string()),
  objectionHandlers: z.array(z.object({
    objection: z.string(),
    response: z.string(),
  })),
  emotionalHooks: z.array(z.string()),
  highImpactPhrases: z.array(z.string()),
  recommendedAngles: z.array(z.string()),
  contentThemes: z.array(z.string()),
});

// Niche Validation schemas
export const createNicheValidationSchema = z.object({
  influencerId: z.string().uuid(),
  nicheIdea: z.string().min(10).max(500),
  targetAudience: z.string().min(10).max(500),
  transformationPromise: z.string().max(500).optional(),
  pricePoint: z.enum(['low', 'medium', 'high', 'premium']).optional(),
  existingAudience: z.boolean().optional(),
  audienceSize: z.number().int().min(0).optional(),
});

export const validateNicheSchema = z.object({
  nicheIdea: z.string().min(10).max(500),
  targetAudience: z.string().min(10).max(500),
  transformationPromise: z.string().max(500).optional(),
  pricePoint: z.enum(['low', 'medium', 'high', 'premium']).optional(),
  existingAudience: z.boolean().optional(),
  audienceSize: z.number().int().min(0).optional(),
});

export const nicheValidationResultSchema = z.object({
  overallScore: z.number().min(1).max(10),
  scores: z.object({
    specificTransformation: z.object({
      score: z.number().min(1).max(10),
      reasoning: z.string(),
    }),
    dailyPain: z.object({
      score: z.number().min(1).max(10),
      reasoning: z.string(),
    }),
    ageDemographic: z.object({
      score: z.number().min(1).max(10),
      reasoning: z.string(),
    }),
    monetizationPath: z.object({
      score: z.number().min(1).max(10),
      reasoning: z.string(),
    }),
    offerFit: z.object({
      score: z.number().min(1).max(10),
      reasoning: z.string(),
    }),
  }),
  strengths: z.array(z.string()),
  weaknesses: z.array(z.string()),
  opportunities: z.array(z.string()),
  competitorExamples: z.array(z.object({
    name: z.string(),
    platform: z.string().optional(),
    notes: z.string().optional(),
  })),
  recommendedAngles: z.array(z.string()),
  verdict: z.enum(['highly_recommended', 'recommended', 'proceed_with_caution', 'not_recommended']),
  summary: z.string(),
});

// =============================================================================
// AI INFLUENCER SYSTEM - PHASE 2: CHARACTER MANAGEMENT
// =============================================================================

// Character status
export const characterStatusSchema = z.enum([
  'concept',
  'developing',
  'ready',
  'active',
  'archived'
]);

// Character visual appearance
export const characterAppearanceSchema = z.object({
  ageRange: z.string().max(50).optional(),
  gender: z.enum(['male', 'female', 'non_binary', 'other']).optional(),
  ethnicity: z.string().max(100).optional(),
  bodyType: z.string().max(100).optional(),
  hairColor: z.string().max(50).optional(),
  hairStyle: z.string().max(100).optional(),
  eyeColor: z.string().max(50).optional(),
  skinTone: z.string().max(50).optional(),
  facialFeatures: z.array(z.string().max(100)).optional(),
  distinguishingFeatures: z.array(z.string().max(200)).optional(),
  styleAesthetic: z.string().max(200).optional(),
  clothingStyle: z.string().max(200).optional(),
  accessories: z.array(z.string().max(100)).optional(),
});

// Character authority signals
export const authoritySignalsSchema = z.object({
  credentials: z.array(z.string().max(200)).optional(),
  achievements: z.array(z.string().max(200)).optional(),
  socialProof: z.array(z.string().max(200)).optional(),
  expertiseAreas: z.array(z.string().max(100)).optional(),
  backstoryElements: z.array(z.string().max(500)).optional(),
});

// Character personality
export const characterPersonalitySchema = z.object({
  traits: z.array(z.string().max(100)).optional(),
  communicationStyle: z.string().max(200).optional(),
  humor: z.string().max(100).optional(),
  energy: z.enum(['calm', 'moderate', 'high', 'intense']).optional(),
  approachability: z.enum(['authoritative', 'friendly', 'relatable', 'aspirational']).optional(),
  quirks: z.array(z.string().max(200)).optional(),
});

// Character setting/environment
export const characterSettingSchema = z.object({
  primaryLocation: z.string().max(200).optional(),
  environmentType: z.string().max(100).optional(),
  props: z.array(z.string().max(100)).optional(),
  lighting: z.string().max(100).optional(),
  mood: z.string().max(100).optional(),
  colorPalette: z.array(z.string().max(50)).optional(),
});

// Prompt configuration for image generation
export const promptConfigSchema = z.object({
  basePrompt: z.string().max(2000).optional(),
  negativePrompt: z.string().max(1000).optional(),
  styleModifiers: z.array(z.string().max(200)).optional(),
  qualityModifiers: z.array(z.string().max(100)).optional(),
  technicalParams: z.object({
    model: z.string().max(100).optional(),
    steps: z.number().int().min(1).max(150).optional(),
    cfgScale: z.number().min(1).max(30).optional(),
    sampler: z.string().max(50).optional(),
  }).optional(),
});

// Create character schema
export const createCharacterSchema = z.object({
  influencerId: z.string().uuid(),
  name: z.string().min(1).max(100),
  conceptName: z.string().max(100).optional(),
  description: z.string().max(2000).optional(),
  appearance: characterAppearanceSchema.optional(),
  authoritySignals: authoritySignalsSchema.optional(),
  personality: characterPersonalitySchema.optional(),
  setting: characterSettingSchema.optional(),
  promptConfig: promptConfigSchema.optional(),
  characterBible: z.string().max(50000).optional(),
  tags: z.array(z.string().max(50)).max(20).optional(),
  status: characterStatusSchema.optional().default('concept'),
});

// Update character schema
export const updateCharacterSchema = createCharacterSchema.partial().omit({ influencerId: true });

// Generate concepts schema
export const generateConceptsSchema = z.object({
  influencerId: z.string().uuid().optional(),
  avatarResearchId: z.string().uuid().optional(),
  niche: z.string().min(1).max(100),
  nicheCategory: z.string().max(100).optional(),
  additionalGuidance: z.string().max(2000).optional(),
}).refine(
  (data) => data.influencerId || data.avatarResearchId,
  { message: 'Either influencerId or avatarResearchId must be provided' }
);

// Expand concept schema
export const expandConceptSchema = z.object({
  concept: z.object({
    name: z.string().min(1).max(100),
    archetype: z.string().max(100).optional(),
    description: z.string().max(2000),
    appearance: characterAppearanceSchema.optional(),
    authoritySignals: authoritySignalsSchema.optional(),
    personality: characterPersonalitySchema.optional(),
    setting: characterSettingSchema.optional(),
    targetAudienceResonance: z.string().max(1000).optional(),
  }),
  niche: z.string().min(1).max(100),
  targetAudience: z.string().max(500).optional(),
  additionalContext: z.string().max(2000).optional(),
});

// Build prompt schema
export const buildPromptSchema = z.object({
  character: z.object({
    name: z.string().max(100),
    appearance: characterAppearanceSchema.optional(),
    setting: characterSettingSchema.optional(),
    promptConfig: promptConfigSchema.optional(),
  }),
  imageType: z.enum(['portrait', 'full_body', 'action', 'lifestyle', 'product_demo']),
  aspectRatio: z.enum(['1:1', '9:16', '16:9', '4:5', '3:4']).optional().default('9:16'),
  additionalElements: z.string().max(500).optional(),
  realism: z.enum(['photorealistic', 'stylized', 'cinematic']).optional().default('photorealistic'),
});

// Generate character bible schema
export const generateBibleSchema = z.object({
  characterId: z.string().uuid(),
});

// Character image schemas
export const createCharacterImageSchema = z.object({
  prompt: z.string().min(1).max(2000),
  imageType: z.enum(['portrait', 'full_body', 'action', 'lifestyle', 'product_demo']).optional().default('portrait'),
  aspectRatio: z.enum(['1:1', '9:16', '16:9', '4:5', '3:4']).optional().default('9:16'),
  resolution: z.enum(['1K', '2K', '4K']).optional().default('2K'),
  isPrimary: z.boolean().optional().default(false),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export const updateCharacterImageSchema = z.object({
  isPrimary: z.boolean().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

// Character concept type (returned by AI)
export const characterConceptSchema = z.object({
  name: z.string(),
  archetype: z.string(),
  description: z.string(),
  appearance: characterAppearanceSchema,
  authoritySignals: authoritySignalsSchema,
  personality: characterPersonalitySchema,
  setting: characterSettingSchema,
  targetAudienceResonance: z.string(),
  suggestedPromptStarter: z.string(),
});

// Type exports
export type InfluencerNiche = z.infer<typeof influencerNicheSchema>;
export type InfluencerMonetization = z.infer<typeof influencerMonetizationSchema>;
export type CreateInfluencerInput = z.infer<typeof createInfluencerSchema>;
export type UpdateInfluencerInput = z.infer<typeof updateInfluencerSchema>;
export type ResearchSource = z.infer<typeof researchSourceSchema>;
export type ResearchData = z.infer<typeof researchDataSchema>;
export type CreateAvatarResearchInput = z.infer<typeof createAvatarResearchSchema>;
export type UpdateAvatarResearchInput = z.infer<typeof updateAvatarResearchSchema>;
export type AnalyzeAvatarResearchInput = z.infer<typeof analyzeAvatarResearchSchema>;
export type AvatarResearchAnalysisResult = z.infer<typeof avatarResearchAnalysisResultSchema>;
export type CreateNicheValidationInput = z.infer<typeof createNicheValidationSchema>;
export type ValidateNicheInput = z.infer<typeof validateNicheSchema>;
export type NicheValidationResult = z.infer<typeof nicheValidationResultSchema>;

// Phase 2: Character types
export type CharacterStatus = z.infer<typeof characterStatusSchema>;
export type CharacterAppearance = z.infer<typeof characterAppearanceSchema>;
export type AuthoritySignals = z.infer<typeof authoritySignalsSchema>;
export type CharacterPersonality = z.infer<typeof characterPersonalitySchema>;
export type CharacterSetting = z.infer<typeof characterSettingSchema>;
export type PromptConfig = z.infer<typeof promptConfigSchema>;
export type CreateCharacterInput = z.infer<typeof createCharacterSchema>;
export type UpdateCharacterInput = z.infer<typeof updateCharacterSchema>;
export type GenerateConceptsInput = z.infer<typeof generateConceptsSchema>;
export type ExpandConceptInput = z.infer<typeof expandConceptSchema>;
export type BuildPromptInput = z.infer<typeof buildPromptSchema>;
export type GenerateBibleInput = z.infer<typeof generateBibleSchema>;
export type CreateCharacterImageInput = z.infer<typeof createCharacterImageSchema>;
export type UpdateCharacterImageInput = z.infer<typeof updateCharacterImageSchema>;
export type CharacterConcept = z.infer<typeof characterConceptSchema>;

// =============================================================================
// AI INFLUENCER SYSTEM - PHASE 3: VOICE CREATION SYSTEM
// =============================================================================

// Voice provider enum
export const voiceProviderSchema = z.enum(['elevenlabs', 'minimax', 'resemble', 'custom']);

// Voice status enum
export const voiceStatusSchema = z.enum(['active', 'inactive', 'processing', 'failed']);

// ElevenLabs settings
export const elevenLabsSettingsSchema = z.object({
  stability: z.number().min(0).max(1).optional(),
  similarity_boost: z.number().min(0).max(1).optional(),
  style: z.number().min(0).max(1).optional(),
  use_speaker_boost: z.boolean().optional(),
  model_id: z.string().max(100).optional(),
});

// MiniMax settings
export const miniMaxSettingsSchema = z.object({
  speed: z.number().min(0.5).max(2).optional(),
  pitch: z.number().min(-12).max(12).optional(),
  volume: z.number().min(0).max(100).optional(),
  emotion: z.string().max(50).optional(),
  sample_rate: z.number().int().min(8000).max(48000).optional(),
});

// Voice settings (union)
export const voiceSettingsSchema = z.union([
  elevenLabsSettingsSchema,
  miniMaxSettingsSchema,
  z.record(z.string(), z.unknown()), // custom settings
]);

// Create voice schema
export const createVoiceSchema = z.object({
  characterId: z.string().uuid(),
  provider: voiceProviderSchema,
  providerVoiceId: z.string().max(200).optional(),
  name: z.string().min(1).max(100),
  description: z.string().max(1000).optional(),
  settings: voiceSettingsSchema.optional(),
  voiceDesignPrompt: z.string().max(2000).optional(),
  sampleUrl: z.string().url().optional(),
  sampleDurationSeconds: z.number().min(0).max(600).optional(),
  isPrimary: z.boolean().optional().default(false),
});

// Update voice schema
export const updateVoiceSchema = z.object({
  provider: voiceProviderSchema.optional(),
  providerVoiceId: z.string().max(200).optional().nullable(),
  name: z.string().min(1).max(100).optional(),
  description: z.string().max(1000).optional().nullable(),
  settings: voiceSettingsSchema.optional(),
  voiceDesignPrompt: z.string().max(2000).optional().nullable(),
  sampleUrl: z.string().url().optional().nullable(),
  sampleDurationSeconds: z.number().min(0).max(600).optional().nullable(),
  isPrimary: z.boolean().optional(),
  status: voiceStatusSchema.optional(),
});

// Voice description generation schema (input for AI analysis)
export const generateVoiceDescriptionSchema = z.object({
  characterId: z.string().uuid(),
  characterImage: z.string().url().optional(),
  characterBio: z.string().max(5000).optional(),
});

// Voice characteristics (output from AI analysis)
export const voiceCharacteristicsSchema = z.object({
  age: z.string().max(50),
  gender: z.string().max(50),
  tone: z.string().max(200),
  pace: z.string().max(100),
  accent: z.string().max(200),
  texture: z.string().max(200),
  energy: z.string().max(100),
});

// Create ElevenLabs voice schema
export const createElevenLabsVoiceSchema = z.object({
  method: z.enum(['design', 'clone']),
  name: z.string().min(1).max(100),
  voiceDescription: z.string().max(2000).optional(),
  audioFile: z.string().optional(), // base64 encoded audio for cloning
  gender: z.enum(['male', 'female', 'neutral']).optional(),
  age: z.enum(['young', 'middle_aged', 'old']).optional(),
  accent: z.string().max(100).optional(),
  accentStrength: z.number().min(0).max(2).optional(),
});

// Create MiniMax voice schema
export const createMiniMaxVoiceSchema = z.object({
  method: z.enum(['design', 'clone']),
  name: z.string().min(1).max(100),
  voiceDescription: z.string().max(2000).optional(),
  audioFile: z.string().optional(), // base64 encoded audio for cloning
  timbre: z.string().max(100).optional(),
  emotion: z.string().max(100).optional(),
});

// Generate audio schema
export const generateAudioSchema = z.object({
  voiceId: z.string().uuid(),
  text: z.string().min(1).max(5000),
  settings: voiceSettingsSchema.optional(),
});

// Create audio generation record schema
export const createAudioGenerationSchema = z.object({
  voiceId: z.string().uuid(),
  inputText: z.string().min(1).max(5000),
  scriptId: z.string().uuid().optional(),
  provider: voiceProviderSchema,
});

// Type exports
export type VoiceProvider = z.infer<typeof voiceProviderSchema>;
export type VoiceStatus = z.infer<typeof voiceStatusSchema>;
export type VoiceSettings = z.infer<typeof voiceSettingsSchema>;
export type CreateVoiceInput = z.infer<typeof createVoiceSchema>;
export type UpdateVoiceInput = z.infer<typeof updateVoiceSchema>;
export type GenerateVoiceDescriptionInput = z.infer<typeof generateVoiceDescriptionSchema>;
export type VoiceCharacteristics = z.infer<typeof voiceCharacteristicsSchema>;
export type CreateElevenLabsVoiceInput = z.infer<typeof createElevenLabsVoiceSchema>;
export type CreateMiniMaxVoiceInput = z.infer<typeof createMiniMaxVoiceSchema>;
export type GenerateAudioInput = z.infer<typeof generateAudioSchema>;
export type CreateAudioGenerationInput = z.infer<typeof createAudioGenerationSchema>;

// =============================================================================
// AI INFLUENCER SYSTEM - PHASE 5: VIDEO PRODUCTION
// =============================================================================

// Video provider enum
export const videoProviderSchema = z.enum(['runway', 'kling', 'pika', 'veo']);

// Production status enum
export const productionStatusSchema = z.enum([
  'draft',
  'queued',
  'generating_audio',
  'generating_video',
  'post_processing',
  'completed',
  'failed',
  'cancelled',
]);

// Aspect ratio enum
export const productionAspectRatioSchema = z.enum(['9:16', '16:9', '1:1', '4:5']);

// Resolution enum
export const productionResolutionSchema = z.enum(['720p', '1080p', '4k']);

// Export platform enum
export const exportPlatformSchema = z.enum([
  'tiktok',
  'instagram_reels',
  'youtube_shorts',
  'facebook_reels',
  'twitter',
  'linkedin',
  'raw',
]);

// Batch status enum
export const batchStatusSchema = z.enum(['draft', 'processing', 'completed', 'cancelled']);

// Caption style schema
export const captionStyleSchema = z.object({
  font: z.string().max(100).optional(),
  fontSize: z.number().int().min(8).max(72).optional(),
  fontColor: z.string().max(20).optional(),
  backgroundColor: z.string().max(20).optional(),
  position: z.enum(['top', 'center', 'bottom']).optional(),
  animation: z.enum(['none', 'fade', 'slide', 'typewriter', 'karaoke']).optional(),
  maxWidth: z.number().int().min(100).max(2000).optional(),
  padding: z.number().int().min(0).max(100).optional(),
});

// Generation config schema
export const generationConfigSchema = z.object({
  prompt: z.string().max(5000).optional(),
  negativePrompt: z.string().max(2000).optional(),
  seed: z.number().int().optional(),
  style: z.string().max(200).optional(),
  motion: z.string().max(200).optional(),
  cameraMovement: z.string().max(200).optional(),
  voiceSettings: z.record(z.string(), z.unknown()).optional(),
  colorGrading: z.string().max(100).optional(),
  transitions: z.array(z.string().max(100)).optional(),
}).passthrough();

// Export settings schema
export const exportSettingsSchema = z.object({
  aspectRatio: productionAspectRatioSchema.optional(),
  resolution: productionResolutionSchema.optional(),
  fps: z.number().int().min(15).max(60).optional(),
  includeCaptions: z.boolean().optional(),
  captionStyle: captionStyleSchema.optional(),
  watermark: z.boolean().optional(),
  watermarkPosition: z.enum(['top-left', 'top-right', 'bottom-left', 'bottom-right']).optional(),
  customWatermarkUrl: z.string().url().optional(),
}).passthrough();

// Create production schema
export const createProductionSchema = z.object({
  influencer_id: z.string().uuid().optional(),
  character_id: z.string().uuid().optional(),
  script_id: z.string().uuid().optional(),
  voice_id: z.string().uuid().optional(),
  title: z.string().min(1).max(200),
  video_provider: videoProviderSchema.optional().default('veo'),
  aspect_ratio: productionAspectRatioSchema.optional().default('9:16'),
  resolution: productionResolutionSchema.optional().default('1080p'),
  fps: z.number().int().min(15).max(60).optional().default(30),
  has_captions: z.boolean().optional().default(false),
  caption_style: captionStyleSchema.optional(),
  has_music: z.boolean().optional().default(false),
  music_track: z.string().max(200).optional(),
  music_volume: z.number().min(0).max(100).optional().default(50),
  generation_config: generationConfigSchema.optional(),
});

// Update production schema
export const updateProductionSchema = z.object({
  influencer_id: z.string().uuid().optional().nullable(),
  character_id: z.string().uuid().optional().nullable(),
  script_id: z.string().uuid().optional().nullable(),
  voice_id: z.string().uuid().optional().nullable(),
  title: z.string().min(1).max(200).optional(),
  status: productionStatusSchema.optional(),
  video_provider: videoProviderSchema.optional().nullable(),
  aspect_ratio: productionAspectRatioSchema.optional(),
  resolution: productionResolutionSchema.optional(),
  fps: z.number().int().min(15).max(60).optional(),
  has_captions: z.boolean().optional(),
  caption_style: captionStyleSchema.optional().nullable(),
  has_music: z.boolean().optional(),
  music_track: z.string().max(200).optional().nullable(),
  music_volume: z.number().min(0).max(100).optional(),
  generation_config: generationConfigSchema.optional(),
  error_message: z.string().max(2000).optional().nullable(),
});

// Create batch schema
export const createBatchSchema = z.object({
  influencer_id: z.string().uuid().optional(),
  name: z.string().min(1).max(200),
  description: z.string().max(2000).optional(),
  default_voice_id: z.string().uuid().optional(),
  default_character_id: z.string().uuid().optional(),
  default_aspect_ratio: productionAspectRatioSchema.optional().default('9:16'),
  default_video_provider: videoProviderSchema.optional().default('veo'),
  production_ids: z.array(z.string().uuid()).optional(),
});

// Update batch schema
export const updateBatchSchema = z.object({
  influencer_id: z.string().uuid().optional().nullable(),
  name: z.string().min(1).max(200).optional(),
  description: z.string().max(2000).optional().nullable(),
  default_voice_id: z.string().uuid().optional().nullable(),
  default_character_id: z.string().uuid().optional().nullable(),
  default_aspect_ratio: productionAspectRatioSchema.optional(),
  default_video_provider: videoProviderSchema.optional(),
  status: batchStatusSchema.optional(),
});

// Add to queue schema
export const addToQueueSchema = z.object({
  production_id: z.string().uuid(),
  priority: z.number().int().min(0).max(100).optional().default(0),
  scheduled_for: z.string().datetime().optional(),
});

// Update queue item schema
export const updateQueueItemSchema = z.object({
  priority: z.number().int().min(0).max(100).optional(),
  position: z.number().int().min(0).optional(),
  scheduled_for: z.string().datetime().optional().nullable(),
});

// Create export schema
export const createExportSchema = z.object({
  platforms: z.array(exportPlatformSchema).min(1).max(7),
  settings: exportSettingsSchema.optional(),
});

// Retry production schema
export const retryProductionSchema = z.object({
  from_stage: productionStatusSchema.optional(),
});

// Production list query schema
export const productionListQuerySchema = z.object({
  status: productionStatusSchema.optional(),
  influencer_id: z.string().uuid().optional(),
  character_id: z.string().uuid().optional(),
  video_provider: videoProviderSchema.optional(),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
  offset: z.coerce.number().int().min(0).optional().default(0),
});

// Batch list query schema
export const batchListQuerySchema = z.object({
  status: batchStatusSchema.optional(),
  influencer_id: z.string().uuid().optional(),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
  offset: z.coerce.number().int().min(0).optional().default(0),
});

// Type exports for Phase 5
export type ProductionVideoProvider = z.infer<typeof videoProviderSchema>;
export type ProductionStatusType = z.infer<typeof productionStatusSchema>;
export type ProductionAspectRatio = z.infer<typeof productionAspectRatioSchema>;
export type ProductionResolution = z.infer<typeof productionResolutionSchema>;
export type ProductionExportPlatform = z.infer<typeof exportPlatformSchema>;
export type ProductionBatchStatus = z.infer<typeof batchStatusSchema>;
export type ProductionCaptionStyle = z.infer<typeof captionStyleSchema>;
export type ProductionGenerationConfig = z.infer<typeof generationConfigSchema>;
export type ProductionExportSettings = z.infer<typeof exportSettingsSchema>;
export type CreateProductionSchemaInput = z.infer<typeof createProductionSchema>;
export type UpdateProductionSchemaInput = z.infer<typeof updateProductionSchema>;
export type CreateBatchSchemaInput = z.infer<typeof createBatchSchema>;
export type UpdateBatchSchemaInput = z.infer<typeof updateBatchSchema>;
export type AddToQueueSchemaInput = z.infer<typeof addToQueueSchema>;
export type UpdateQueueItemSchemaInput = z.infer<typeof updateQueueItemSchema>;
export type CreateExportSchemaInput = z.infer<typeof createExportSchema>;
export type ProductionListQueryInput = z.infer<typeof productionListQuerySchema>;

// ─── Unlimited Accounts ─────────────────────────────────────────────

export const accountPlatformSchema = z.enum([
  "tiktok",
  "instagram",
  "facebook",
  "x",
  "youtube",
]);

export const createAccountsSchema = z.object({
  mode: z.enum(["auto", "manual"]),
  count: z.number().int().min(1).max(100).default(1),
  platform: accountPlatformSchema,
  domainId: z.string().uuid().optional(),
  forwardTo: z.string().email().optional(),
  emailPattern: z.enum(["random", "custom"]).optional().default("random"),
  customPrefix: z.string().max(64).optional(),
  autoGeneratePasswords: z.boolean().optional().default(true),
});

export const updateAccountSchema = z.object({
  email: z.string().email().optional(),
  password: z.string().min(1).max(128).optional(),
  poster: z.string().max(200).optional().nullable(),
  profile_link: z.string().url().max(500).optional().nullable(),
  posts_count: z.number().int().min(0).optional(),
  impressions_count: z.number().int().min(0).optional(),
  clicks_count: z.number().int().min(0).optional(),
  forward_to: z.string().email().optional().nullable(),
  notes: z.string().max(1000).optional().nullable(),
  is_active: z.boolean().optional(),
  campaign_id: z.string().uuid().optional().nullable(),
});

export const createDomainSchema = z.object({
  domainName: z
    .string()
    .min(3)
    .max(253)
    .regex(/^[a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?)*\.[a-zA-Z]{2,}$/, "Invalid domain format"),
  forwardTo: z.string().email().optional(),
});

// =============================================================================
// VIDEO PROCESSING PIPELINE
// =============================================================================

// Video Assembly
export const videoAssembleClipSchema = z.object({
  url: z.string().url(),
  trim_start: z.number().min(0).optional(),
  trim_end: z.number().min(0).optional(),
});

export const videoAssembleSchema = z.object({
  clips: z.array(videoAssembleClipSchema).min(1).max(20),
  transition: z.enum(['cut', 'fade', 'dissolve']).optional().default('cut'),
  audio_track: z.string().url().optional(),
  voiceover_track: z.string().url().optional(),
});

// Video Trim
export const videoTrimSchema = z.object({
  video_url: z.string().url(),
  start_time: z.number().min(0),
  end_time: z.number().min(0),
});

// Video Captions
export const videoCaptionStyleSchema = z.object({
  font: z.string().max(100).optional(),
  fontSize: z.number().int().min(8).max(120).optional(),
  fontColor: z.string().max(20).optional(),
  backgroundColor: z.string().max(20).optional(),
  position: z.enum(['top', 'center', 'bottom']).optional().default('bottom'),
  animation: z.enum(['none', 'fade', 'karaoke']).optional().default('fade'),
});

export const videoCaptionsSchema = z.object({
  video_url: z.string().url(),
  burn_in: z.boolean().optional().default(false),
  style: videoCaptionStyleSchema.optional(),
});

// Video Platform Optimizer
export const videoOptimizeSchema = z.object({
  video_url: z.string().url(),
  platform: z.enum(['instagram_reels', 'tiktok', 'youtube_shorts', 'facebook']),
});

// Type exports for video processing
export type VideoAssembleInput = z.infer<typeof videoAssembleSchema>;
export type VideoTrimInput = z.infer<typeof videoTrimSchema>;
export type VideoCaptionsInput = z.infer<typeof videoCaptionsSchema>;
export type VideoOptimizeInput = z.infer<typeof videoOptimizeSchema>;

export type CreateAccountsInput = z.infer<typeof createAccountsSchema>;
export type UpdateAccountInput = z.infer<typeof updateAccountSchema>;
export type CreateDomainInput = z.infer<typeof createDomainSchema>;

// Workflow schedule schemas
const scheduleFrequencySchema = z.enum(["daily", "specific_days", "interval"]);

export const createScheduleSchema = z.object({
  workflowId: z.string().min(1),
  isActive: z.boolean().optional().default(false),
  frequency: scheduleFrequencySchema,
  runTimes: z.array(z.string().regex(/^\d{2}:\d{2}$/, "Must be HH:MM format")).optional(),
  daysOfWeek: z.array(z.number().int().min(0).max(6)).optional(),
  intervalMinutes: z.number().int().min(1).optional(),
  timezone: z.string().min(1),
  maxRunsPerDay: z.number().int().min(1).optional(),
  maxConsecutiveFailures: z.number().int().min(1).optional(),
});

export const updateScheduleSchema = z.object({
  workflowId: z.string().min(1),
  isActive: z.boolean().optional(),
  frequency: scheduleFrequencySchema.optional(),
  runTimes: z.array(z.string().regex(/^\d{2}:\d{2}$/, "Must be HH:MM format")).optional(),
  daysOfWeek: z.array(z.number().int().min(0).max(6)).optional(),
  intervalMinutes: z.number().int().min(1).optional(),
  timezone: z.string().min(1).optional(),
  maxRunsPerDay: z.number().int().min(1).optional(),
  maxConsecutiveFailures: z.number().int().min(1).optional(),
});

export type CreateScheduleInput = z.infer<typeof createScheduleSchema>;
export type UpdateScheduleInput = z.infer<typeof updateScheduleSchema>;
