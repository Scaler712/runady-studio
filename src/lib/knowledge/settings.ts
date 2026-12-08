/**
 * Setting and Lighting Presets for Video Ad Generation
 *
 * Copy-paste ready presets for AI video generation.
 * 30+ words minimum for settings, detailed lighting specifications.
 */

export interface SettingPreset {
  id: string;
  name: string;
  display_name: string;
  description: string;
  category: 'indoor' | 'outdoor' | 'studio';
  lighting_suggestion: string;
  best_for: string[];
}

export const SETTING_PRESETS: SettingPreset[] = [
  {
    id: 'kitchen_morning',
    name: 'kitchen_morning',
    display_name: 'Kitchen (Morning UGC)',
    description: 'Bright modern kitchen with white subway tile backsplash and light wooden countertops, morning sunlight streaming through window to the left, coffee maker and fruit bowl visible in soft focus background, white cabinets, stainless steel appliances partially visible, creating warm lived-in morning atmosphere.',
    category: 'indoor',
    lighting_suggestion: 'Natural morning light from window',
    best_for: ['lifestyle', 'food', 'morning_routine', 'health', 'supplements', 'coffee', 'cooking']
  },
  {
    id: 'bathroom_skincare',
    name: 'bathroom_skincare',
    display_name: 'Bathroom (Skincare/Morning Routine)',
    description: 'Clean modern bathroom with large mirror reflecting soft vanity lighting, white marble countertop with minimal skincare products arranged neatly, bright but not harsh lighting from fixtures above mirror, neutral color palette of whites and light grays, towel visible in background, intimate personal space feel.',
    category: 'indoor',
    lighting_suggestion: 'Soft vanity lighting from above mirror',
    best_for: ['skincare', 'beauty', 'morning_routine', 'personal_care', 'wellness', 'grooming']
  },
  {
    id: 'bedroom_casual',
    name: 'bedroom_casual',
    display_name: 'Bedroom (Casual/Personal)',
    description: 'Cozy bedroom with soft natural light filtering through sheer white curtains on window to right, sitting on edge of neatly made bed with white bedding and plush pillows, simple wooden nightstand with plant visible, warm neutral wall color, minimal decor creating intimate relaxed atmosphere.',
    category: 'indoor',
    lighting_suggestion: 'Soft filtered natural light through curtains',
    best_for: ['sleep', 'wellness', 'personal_story', 'intimate', 'casual', 'lifestyle', 'clothing']
  },
  {
    id: 'living_room_conversational',
    name: 'living_room_conversational',
    display_name: 'Living Room (Conversational)',
    description: 'Modern minimalist living room with large window providing natural daylight, comfortable grey sofa visible, green plants adding life to space, clean white walls, natural wood coffee table in soft focus, afternoon light creating warm ambient glow, casual home environment.',
    category: 'indoor',
    lighting_suggestion: 'Natural afternoon daylight from window',
    best_for: ['testimonials', 'conversational', 'lifestyle', 'general_ugc', 'storytelling', 'coaching']
  },
  {
    id: 'outdoor_lifestyle',
    name: 'outdoor_lifestyle',
    display_name: 'Outdoor (Natural/Lifestyle)',
    description: 'Sunlit park setting with dappled shade from trees overhead, golden hour light creating warm glow on face, soft focus green foliage and grass in background, gentle breeze evident in slight hair movement, natural outdoor atmosphere suggesting active healthy lifestyle.',
    category: 'outdoor',
    lighting_suggestion: 'Golden hour sunlight with dappled shade',
    best_for: ['fitness', 'health', 'lifestyle', 'active', 'nature', 'wellness', 'energy_products']
  },
  {
    id: 'car_onthego',
    name: 'car_onthego',
    display_name: 'Car (On-the-Go)',
    description: 'Inside parked car with natural daylight through windshield, driver\'s seat perspective facing slightly toward passenger side, dashboard partially visible, neutral car interior, soft shadows from window frame, authentic "grabbed my phone to share this" feel.',
    category: 'indoor',
    lighting_suggestion: 'Natural daylight through windshield',
    best_for: ['spontaneous', 'urgent', 'on_the_go', 'quick_tips', 'authentic', 'discovery_moment']
  },
  {
    id: 'home_office_professional',
    name: 'home_office_professional',
    display_name: 'Home Office (Professional)',
    description: 'Clean home office setup with modern desk and computer monitor visible in background, good natural light from window to side, minimal organized desk accessories, neutral wall color, bookshelf or plant adding depth, professional but personal work-from-home environment.',
    category: 'indoor',
    lighting_suggestion: 'Natural window light with ambient fill',
    best_for: ['business', 'productivity', 'saas', 'professional', 'b2b', 'remote_work', 'tech']
  }
];

export interface LightingPreset {
  id: string;
  name: string;
  display_name: string;
  description: string;
  color_temperature: string;
  mood: string;
  best_for: string[];
}

export const LIGHTING_PRESETS: LightingPreset[] = [
  {
    id: 'natural_window',
    name: 'natural_window',
    display_name: 'Natural Window Light',
    description: 'Natural soft light from large window camera-left creating gentle directional illumination, subtle fill from ambient room light on shadow side, warm color temperature around 4000K suggesting late morning, soft shadows defining facial features without harsh contrast, slight natural glow on skin.',
    color_temperature: '4000K',
    mood: 'Authentic, warm, natural',
    best_for: ['testimonials', 'ugc', 'lifestyle', 'authentic', 'casual', 'storytelling']
  },
  {
    id: 'ring_light',
    name: 'ring_light',
    display_name: 'Ring Light (Clean UGC)',
    description: '18-inch ring light positioned directly in front slightly above eye level creating characteristic circular catchlights in eyes, even flattering illumination across face, minimal shadows, slightly cool color temperature around 5500K, professional yet accessible YouTube/TikTok creator feel.',
    color_temperature: '5500K',
    mood: 'Professional, clean, polished',
    best_for: ['beauty', 'product_demos', 'tutorials', 'professional_ugc', 'talking_head']
  },
  {
    id: 'golden_hour',
    name: 'golden_hour',
    display_name: 'Golden Hour (Outdoor/Lifestyle)',
    description: 'Golden hour sunlight at approximately 4500K from behind and slightly to the side creating warm rim lighting on hair and shoulders, face exposed for detail with soft natural shadows, warm golden glow throughout frame, gentle lens warmth adding authenticity.',
    color_temperature: '4500K',
    mood: 'Warm, aspirational, dreamy',
    best_for: ['lifestyle', 'fitness', 'aspirational', 'outdoor', 'transformation', 'wellness']
  },
  {
    id: 'overcast_diffused',
    name: 'overcast_diffused',
    display_name: 'Overcast/Diffused (Soft Natural)',
    description: 'Soft even overcast daylight eliminating harsh shadows, naturally flattering diffusion across face, slightly cool color temperature around 5500K, subtle depth maintained through gradient from foreground to background, clean natural look without direct sun.',
    color_temperature: '5500K',
    mood: 'Soft, even, neutral',
    best_for: ['product_shots', 'outdoor_talking', 'neutral', 'versatile', 'professional']
  },
  {
    id: 'indoor_ambient',
    name: 'indoor_ambient',
    display_name: 'Indoor Ambient (Casual)',
    description: 'Mixed indoor lighting from overhead fixtures and window, warm color temperature around 3500K, soft shadows from multiple directions, not perfectly lit but authentically casual, residential environment feel with natural imperfections in lighting.',
    color_temperature: '3500K',
    mood: 'Casual, authentic, residential',
    best_for: ['ugc', 'authentic', 'casual', 'home_setting', 'relatable', 'spontaneous']
  }
];

/**
 * Camera preset definitions
 */
export interface CameraPreset {
  id: string;
  name: string;
  display_name: string;
  shot_type: string;
  angle: string;
  movement: string;
  description: string;
  best_for: string[];
}

export const CAMERA_PRESETS: CameraPreset[] = [
  {
    id: 'testimonial_standard',
    name: 'testimonial_standard',
    display_name: 'Testimonial/Talking Head',
    shot_type: 'Medium close-up',
    angle: 'Eye-level',
    movement: 'Static with subtle handheld micro-movements',
    description: 'Medium close-up framing head and shoulders, eye-level angle, static camera with subtle handheld micro-movements for authenticity, subject centered with slight space above head, rule of thirds positioning.',
    best_for: ['testimonials', 'talking_head', 'ugc', 'reviews', 'storytelling']
  },
  {
    id: 'product_demo',
    name: 'product_demo',
    display_name: 'Product Demo',
    shot_type: 'Medium',
    angle: 'Eye-level',
    movement: 'Subtle handheld',
    description: 'Medium shot showing waist up allowing hand movement and product display, eye-level, subtle handheld movement, product area well-lit and in focus when shown.',
    best_for: ['product_demos', 'tutorials', 'unboxing', 'how_to', 'reviews']
  },
  {
    id: 'emotional_story',
    name: 'emotional_story',
    display_name: 'Emotional/Story',
    shot_type: 'Close-up',
    angle: 'Eye-level',
    movement: 'Slow subtle push-in',
    description: 'Close-up framing face at 70% of frame, eye-level, slow subtle push-in during emotional peak, intimate framing building connection.',
    best_for: ['emotional', 'storytelling', 'transformation', 'vulnerable', 'personal']
  },
  {
    id: 'energetic_reveal',
    name: 'energetic_reveal',
    display_name: 'Energetic/Reveal',
    shot_type: 'Medium close-up to Medium',
    angle: 'Slightly above eye-level',
    movement: 'Dynamic, occasional zoom',
    description: 'Medium close-up starting frame with dynamic energy, slightly above eye-level for flattering angle, occasional quick zoom or movement matching high energy moments.',
    best_for: ['reveals', 'excitement', 'high_energy', 'fitness', 'hype']
  }
];

/**
 * Energy level definitions for video content
 */
export interface EnergyLevel {
  level: number;
  name: string;
  description: string;
  voice_characteristics: string;
  gesture_characteristics: string;
  best_for: string[];
  example_content: string;
}

export const ENERGY_LEVELS: EnergyLevel[] = [
  {
    level: 1,
    name: 'Calm, Intimate, Vulnerable',
    description: 'Soft voice, minimal gestures, slower speech, pauses, reflection',
    voice_characteristics: 'Soft, quiet, measured pace, thoughtful pauses',
    gesture_characteristics: 'Minimal hand movement, still body, occasional touching of face or heart',
    best_for: ['serious_testimonials', 'health_topics', 'emotional_stories', 'vulnerable_sharing'],
    example_content: 'I need to tell you something real...'
  },
  {
    level: 4,
    name: 'Conversational, Natural, Relatable',
    description: 'Normal talking pace, casual gestures, natural enthusiasm without performance',
    voice_characteristics: 'Conversational tone, natural rhythm, comfortable pauses',
    gesture_characteristics: 'Occasional hand gestures, natural body movement, relaxed posture',
    best_for: ['ugc_reviews', 'recommendations', 'day_in_life', 'casual_tips'],
    example_content: 'So I\'ve been using this thing and honestly...'
  },
  {
    level: 6,
    name: 'Engaged, Enthusiastic',
    description: 'Animated expressions, deliberate hand gestures, leaning in on key points',
    voice_characteristics: 'Energetic but controlled, emphasis on key words, varied pace',
    gesture_characteristics: 'Purposeful hand movements, forward lean, expressive face',
    best_for: ['product_reveals', 'discovery_moments', 'tutorials', 'recommendations'],
    example_content: 'Okay you need to see this because it actually works...'
  },
  {
    level: 8,
    name: 'Enthusiastic, Excited, Engaged',
    description: 'Animated expressions, frequent hand gestures, faster speech, leaning in',
    voice_characteristics: 'Fast-paced, high energy, excitement audible, emphasis on superlatives',
    gesture_characteristics: 'Big hand movements, animated facial expressions, forward body movement',
    best_for: ['product_reveals', 'exciting_results', 'discovery_moments', 'hype'],
    example_content: 'Okay you guys I\'m OBSESSED with this...'
  },
  {
    level: 10,
    name: 'High Energy, Hype, Urgent',
    description: 'Very animated, big gestures, fast speech, almost breathless peak excitement',
    voice_characteristics: 'Rapid speech, loud, urgent, peak excitement, breathless quality',
    gesture_characteristics: 'Large dramatic gestures, moving in frame, pointing, grabbing camera',
    best_for: ['fitness', 'hype_products', 'time_sensitive', 'viral_content'],
    example_content: 'STOP what you\'re doing right now...'
  }
];

/**
 * Get setting by ID
 */
export function getSettingById(id: string): SettingPreset | undefined {
  return SETTING_PRESETS.find(s => s.id === id);
}

/**
 * Get lighting by ID
 */
export function getLightingById(id: string): LightingPreset | undefined {
  return LIGHTING_PRESETS.find(l => l.id === id);
}

/**
 * Get camera by ID
 */
export function getCameraById(id: string): CameraPreset | undefined {
  return CAMERA_PRESETS.find(c => c.id === id);
}

/**
 * Get settings by category
 */
export function getSettingsByCategory(category: 'indoor' | 'outdoor' | 'studio'): SettingPreset[] {
  return SETTING_PRESETS.filter(s => s.category === category);
}

/**
 * Get recommended setting/lighting combo for content type
 */
export function getRecommendedCombo(contentType: string): { setting: SettingPreset; lighting: LightingPreset; camera: CameraPreset } | undefined {
  const combos: Record<string, { setting: string; lighting: string; camera: string }> = {
    'testimonial': { setting: 'living_room_conversational', lighting: 'natural_window', camera: 'testimonial_standard' },
    'skincare': { setting: 'bathroom_skincare', lighting: 'ring_light', camera: 'testimonial_standard' },
    'morning_routine': { setting: 'kitchen_morning', lighting: 'natural_window', camera: 'product_demo' },
    'fitness': { setting: 'outdoor_lifestyle', lighting: 'golden_hour', camera: 'energetic_reveal' },
    'business': { setting: 'home_office_professional', lighting: 'natural_window', camera: 'testimonial_standard' },
    'emotional_story': { setting: 'bedroom_casual', lighting: 'indoor_ambient', camera: 'emotional_story' },
    'quick_tip': { setting: 'car_onthego', lighting: 'overcast_diffused', camera: 'testimonial_standard' },
  };

  const combo = combos[contentType.toLowerCase()];
  if (!combo) return undefined;

  const setting = getSettingById(combo.setting);
  const lighting = getLightingById(combo.lighting);
  const camera = getCameraById(combo.camera);

  if (!setting || !lighting || !camera) return undefined;

  return { setting, lighting, camera };
}

/**
 * Get energy level by number
 */
export function getEnergyLevel(level: number): EnergyLevel | undefined {
  return ENERGY_LEVELS.find(e => e.level === level) ||
    ENERGY_LEVELS.reduce((prev, curr) =>
      Math.abs(curr.level - level) < Math.abs(prev.level - level) ? curr : prev
    );
}
