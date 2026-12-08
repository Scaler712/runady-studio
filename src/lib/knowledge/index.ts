/**
 * Knowledge Base for Ad Creative Generation
 *
 * Winning patterns, templates, and presets for generating
 * high-converting ad creatives and AI video content.
 */

// Angle patterns - 8 core angles for selling any product
export {
  type AnglePattern,
  CORE_ANGLES,
  getAngleById,
  getAnglesByIndustry,
  getAnglesByAudienceTemp,
  getRecommendedTestOrder,
} from './angles';

// Hook templates - 8 hook types that stop the scroll
export {
  type HookTemplate,
  HOOK_TYPES,
  getHookById,
  getHooksByIndustry,
  getHooksByEnergyLevel,
  generateHookVariations,
  getRecommendedHooks,
} from './hooks';

// Visual styles - 9 proven ad creative styles
export {
  type VisualStyle,
  VISUAL_STYLES,
  getStyleById,
  getStylesByIndustry,
  getRecommendedStyles,
  STYLE_QUICK_GUIDE,
} from './styles';

// Setting and lighting presets for video generation
export {
  type SettingPreset,
  type LightingPreset,
  type CameraPreset,
  type EnergyLevel,
  SETTING_PRESETS,
  LIGHTING_PRESETS,
  CAMERA_PRESETS,
  ENERGY_LEVELS,
  getSettingById,
  getLightingById,
  getCameraById,
  getSettingsByCategory,
  getRecommendedCombo,
  getEnergyLevel,
} from './settings';

// Character presets with 9-pillar descriptions
export {
  type CharacterPreset,
  CHARACTER_PRESETS,
  buildCharacterPrompt,
  buildCharacterPromptFromPillars,
  getCharacterById,
  getCharactersByGender,
  getCharactersForContent,
  getCharactersByStyle,
  CHARACTER_RECOMMENDATIONS,
} from './characters';

/**
 * Quick reference for common use cases
 */
export const QUICK_REFERENCE = {
  /**
   * Best angles to test by product type
   */
  anglesByProduct: {
    course: ['problem_focused', 'proof_focused', 'story_focused'],
    saas: ['problem_focused', 'process_focused', 'comparison_focused'],
    coaching: ['story_focused', 'result_focused', 'proof_focused'],
    health: ['problem_focused', 'proof_focused', 'result_focused'],
    lifestyle: ['result_focused', 'identity_focused', 'story_focused'],
    b2b: ['process_focused', 'proof_focused', 'comparison_focused'],
    ecommerce: ['proof_focused', 'comparison_focused', 'urgency_focused'],
  },

  /**
   * Best hooks by audience temperature
   */
  hooksByAudience: {
    cold: ['problem_solution', 'curiosity_gap', 'personal_transformation'],
    warm: ['social_proof', 'simplicity', 'urgency'],
    hot: ['urgency', 'social_proof', 'time_specific'],
  },

  /**
   * Best styles by audience type
   */
  stylesByAudience: {
    'Tech/SaaS': ['dark_mode_tech', 'professional_mockup'],
    'Info products': ['whiteboard_flowchart', 'dark_mode_tech'],
    'Local services': ['raw_authentic', 'notification_chaos'],
    'B2B/Enterprise': ['professional_mockup', 'retro_propaganda'],
    'Entertainment/Viral': ['movie_poster_parody'],
    'Manufacturing/Industrial': ['retro_propaganda'],
    'Coaches/Consultants': ['illustrated_cartoon', 'whiteboard_flowchart'],
    'High-ticket': ['movie_poster_parody', 'raw_authentic'],
  },

  /**
   * Video duration guidelines
   */
  videoDuration: {
    15: 'Hook + single benefit + CTA',
    30: 'Hook + problem + solution + CTA (most common)',
    45: 'Hook + problem + solution + proof + CTA',
    60: 'Full narrative arc with mechanism explanation',
    90: 'Educational or complex offer (rare, test against shorter)',
  },

  /**
   * Energy level by content type
   */
  energyByContent: {
    'serious_testimonials': 1,
    'emotional_stories': 2,
    'casual_ugc': 4,
    'product_reviews': 5,
    'enthusiastic_reveal': 7,
    'fitness_hype': 9,
    'urgent_announcement': 10,
  },
};

/**
 * Testing priority guide
 */
export const TESTING_PRIORITY = {
  tier1_highest: {
    name: 'Hook/Opening visual',
    impact: '50-200% performance swing',
    description: 'Test first - has the biggest impact on results',
  },
  tier1_high: {
    name: 'Angle/Core message',
    impact: '30-100% performance swing',
    description: 'Test with hooks to find winning combination',
  },
  tier2_medium: {
    name: 'Format',
    impact: '20-50% swing',
    description: 'Static vs video vs carousel',
  },
  tier2_medium_copy: {
    name: 'Headline/Primary copy',
    impact: '15-40% swing',
    description: 'Optimize after finding winning angle/hook',
  },
  tier3_lower: {
    name: 'Colors/Design elements',
    impact: '5-20% swing',
    description: 'Fine-tune after major elements are proven',
  },
  tier3_lowest: {
    name: 'CTA text',
    impact: '5-15% swing',
    description: 'Small optimization, test last',
  },
};

/**
 * Recommended test sequence
 */
export const TEST_SEQUENCE = [
  { week: '1-2', action: 'Test 3-5 different angles (same format)', goal: 'Find winning angle' },
  { week: '2-3', action: 'Test 5-10 hooks within winning angle', goal: 'Find winning hook' },
  { week: '3-4', action: 'Test format variations (static, video, carousel)', goal: 'Find winning format' },
  { week: '4+', action: 'Iterate on winner, test copy variations, scale', goal: 'Optimize and scale' },
];
