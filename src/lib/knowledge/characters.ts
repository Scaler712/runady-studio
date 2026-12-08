/**
 * Character Presets for AI Video Generation
 *
 * 9-pillar character descriptions for consistent AI-generated "creators"
 * Same person can appear in 50+ videos with less than 1% viewer detection.
 */

export interface CharacterPreset {
  id: string;
  name: string;
  gender: 'male' | 'female' | 'neutral';
  age_range: string;
  face_shape: {
    overall: string;
    jawline: string;
    cheekbones: string;
    forehead: string;
    chin: string;
  };
  eyes: {
    shape: string;
    size: string;
    spacing: string;
    color: string;
    lashes: string;
  };
  nose: {
    bridge: string;
    width: string;
    tip: string;
    nostrils: string;
  };
  mouth_lips: {
    fullness: string;
    width: string;
    cupids_bow: string;
    natural_color: string;
  };
  skin: {
    tone: string;
    undertone: string;
    texture: string;
    features: string;
  };
  hair: {
    color: string;
    length: string;
    texture: string;
    style: string;
    condition: string;
  };
  age_build: {
    age: string;
    build: string;
  };
  distinctive_features: string[];
  overall_impression: [string, string, string];
  full_character_prompt: string;
  style_keywords: string[];
  best_for: string[];
}

export const CHARACTER_PRESETS: CharacterPreset[] = [
  {
    id: 'sarah_testimonial',
    name: 'Sarah',
    gender: 'female',
    age_range: 'late 20s',
    face_shape: {
      overall: 'oval',
      jawline: 'soft with gentle definition',
      cheekbones: 'prominent',
      forehead: 'medium',
      chin: 'rounded with slight dimple when smiling'
    },
    eyes: {
      shape: 'large almond-shaped',
      size: 'large relative to face',
      spacing: 'wide-set',
      color: 'warm brown with visible amber flecks around pupil',
      lashes: 'full naturally curled'
    },
    nose: {
      bridge: 'straight',
      width: 'medium',
      tip: 'slightly rounded',
      nostrils: 'narrow'
    },
    mouth_lips: {
      fullness: 'medium-full with slightly fuller bottom lip',
      width: 'medium',
      cupids_bow: 'defined',
      natural_color: 'natural rose'
    },
    skin: {
      tone: 'warm ivory',
      undertone: 'neutral',
      texture: 'smooth',
      features: 'light freckles across nose and upper cheeks, subtle smile lines around eyes'
    },
    hair: {
      color: 'honey blonde with natural caramel lowlights',
      length: 'shoulder-length',
      texture: 'loose waves',
      style: 'center part',
      condition: 'natural shine, medium thickness'
    },
    age_build: {
      age: 'late 20s',
      build: 'slender'
    },
    distinctive_features: [
      'slight asymmetry in smile with left side lifting slightly higher',
      'small beauty mark below right eye',
      'nose crinkles when laughing'
    ],
    overall_impression: ['warm', 'approachable', 'girl-next-door'],
    full_character_prompt: 'A 28-year-old woman with warm ivory skin and neutral undertones, oval face with prominent cheekbones and soft jawline with gentle definition, medium forehead, rounded chin with slight dimple when smiling. Large almond-shaped eyes, wide-set, warm brown with visible amber flecks around pupil, full naturally curled lashes. Straight nose with medium width and slightly rounded tip, narrow nostrils. Medium-full lips with slightly fuller bottom lip, defined cupid\'s bow, natural rose color, medium mouth width. Smooth skin texture with light freckles across nose and upper cheeks, subtle smile lines around eyes. Honey blonde shoulder-length hair with natural caramel lowlights, loose waves, center part, natural shine, medium thickness. Slender build visible in frame. Distinctive features: slight asymmetry in smile with left side lifting slightly higher, small beauty mark below right eye, nose crinkles when laughing. Overall: warm, approachable, girl-next-door.',
    style_keywords: ['relatable', 'authentic', 'friendly', 'trustworthy'],
    best_for: ['testimonials', 'skincare', 'lifestyle', 'health', 'courses', 'casual_ugc']
  },
  {
    id: 'emma_energetic',
    name: 'Emma',
    gender: 'female',
    age_range: 'early 20s',
    face_shape: {
      overall: 'heart-shaped',
      jawline: 'delicate tapering',
      cheekbones: 'high and pronounced',
      forehead: 'slightly wider',
      chin: 'pointed but soft'
    },
    eyes: {
      shape: 'round with slight upturn',
      size: 'large and expressive',
      spacing: 'average',
      color: 'bright blue with darker rim around iris',
      lashes: 'long and thick'
    },
    nose: {
      bridge: 'small and slightly upturned',
      width: 'narrow',
      tip: 'button-like',
      nostrils: 'small'
    },
    mouth_lips: {
      fullness: 'full lips, balanced top and bottom',
      width: 'wide smile',
      cupids_bow: 'pronounced',
      natural_color: 'pink'
    },
    skin: {
      tone: 'fair with pink undertones',
      undertone: 'cool',
      texture: 'porcelain smooth',
      features: 'natural blush on cheeks, no visible marks'
    },
    hair: {
      color: 'rich brunette with subtle auburn highlights',
      length: 'long, past shoulders',
      texture: 'thick and wavy',
      style: 'often loose or high ponytail',
      condition: 'shiny and healthy'
    },
    age_build: {
      age: 'early 20s (22-24)',
      build: 'athletic and toned'
    },
    distinctive_features: [
      'very expressive eyebrows that move when talking',
      'dimples on both cheeks when smiling',
      'tends to tilt head slightly when making a point'
    ],
    overall_impression: ['energetic', 'youthful', 'enthusiastic'],
    full_character_prompt: 'A 23-year-old woman with fair skin and cool pink undertones, heart-shaped face with high pronounced cheekbones and delicate tapering jawline, slightly wider forehead, pointed but soft chin. Large round eyes with slight upturn, average spacing, bright blue with darker rim around iris, long thick lashes. Small slightly upturned nose with narrow width and button-like tip, small nostrils. Full balanced lips with pronounced cupid\'s bow, wide smile, natural pink color. Porcelain smooth skin texture with natural blush on cheeks. Rich brunette long hair past shoulders with subtle auburn highlights, thick and wavy, often loose or in high ponytail, shiny and healthy condition. Athletic toned build visible in frame. Distinctive features: very expressive eyebrows that move when talking, dimples on both cheeks when smiling, tends to tilt head slightly when making a point. Overall: energetic, youthful, enthusiastic.',
    style_keywords: ['peppy', 'vibrant', 'dynamic', 'fitness'],
    best_for: ['fitness', 'energy_products', 'high_energy', 'tutorials', 'unboxing', 'enthusiasm']
  },
  {
    id: 'marcus_professional',
    name: 'Marcus',
    gender: 'male',
    age_range: 'early 30s',
    face_shape: {
      overall: 'square',
      jawline: 'defined and angular',
      cheekbones: 'moderate prominence',
      forehead: 'medium height',
      chin: 'strong and squared'
    },
    eyes: {
      shape: 'deep-set with slight crinkles at corners',
      size: 'medium',
      spacing: 'average',
      color: 'deep brown, almost black in low light',
      lashes: 'moderate, straight'
    },
    nose: {
      bridge: 'straight with medium height',
      width: 'medium',
      tip: 'slightly rounded',
      nostrils: 'average'
    },
    mouth_lips: {
      fullness: 'medium thickness',
      width: 'proportional',
      cupids_bow: 'subtle',
      natural_color: 'natural with slight brown undertone'
    },
    skin: {
      tone: 'light olive',
      undertone: 'warm',
      texture: 'some texture visible, masculine',
      features: 'visible five o\'clock shadow, subtle forehead lines'
    },
    hair: {
      color: 'dark brown with subtle gray at temples',
      length: 'short',
      texture: 'thick and straight',
      style: 'neatly styled to the side, professional',
      condition: 'well-maintained'
    },
    age_build: {
      age: 'early 30s (32-34)',
      build: 'athletic, broad shoulders'
    },
    distinctive_features: [
      'slight scar through left eyebrow',
      'asymmetrical smile favoring right side',
      'eyes crinkle notably when genuinely smiling'
    ],
    overall_impression: ['trustworthy', 'knowledgeable', 'approachable professional'],
    full_character_prompt: 'A 32-year-old man with light olive skin and warm undertones, square face with defined angular jawline and moderate cheekbone prominence, medium height forehead, strong squared chin. Deep-set medium-sized eyes with slight crinkles at corners, average spacing, deep brown almost black in low light, moderate straight lashes. Straight nose with medium height bridge and width, slightly rounded tip, average nostrils. Medium thickness lips with subtle cupid\'s bow, proportional width, natural color with slight brown undertone. Some visible skin texture, masculine, with visible five o\'clock shadow and subtle forehead lines. Short dark brown hair with subtle gray at temples, thick and straight, neatly styled to the side, professional, well-maintained. Athletic build with broad shoulders visible in frame. Distinctive features: slight scar through left eyebrow, asymmetrical smile favoring right side, eyes crinkle notably when genuinely smiling. Overall: trustworthy, knowledgeable, approachable professional.',
    style_keywords: ['professional', 'credible', 'business', 'expert'],
    best_for: ['business', 'tech', 'saas', 'professional', 'b2b', 'courses', 'consulting']
  },
  {
    id: 'jessica_relatable',
    name: 'Jessica',
    gender: 'female',
    age_range: 'mid 30s',
    face_shape: {
      overall: 'heart-shaped',
      jawline: 'softer features',
      cheekbones: 'subtle',
      forehead: 'medium',
      chin: 'rounded'
    },
    eyes: {
      shape: 'almond with visible smile lines',
      size: 'medium-large',
      spacing: 'average',
      color: 'dark brown with warmth',
      lashes: 'long and natural'
    },
    nose: {
      bridge: 'medium height',
      width: 'proportional',
      tip: 'rounded',
      nostrils: 'average'
    },
    mouth_lips: {
      fullness: 'full, naturally defined',
      width: 'wide smile',
      cupids_bow: 'soft',
      natural_color: 'berry undertone'
    },
    skin: {
      tone: 'warm beige',
      undertone: 'golden',
      texture: 'some natural texture',
      features: 'smile lines around eyes, occasional visible expression lines'
    },
    hair: {
      color: 'dark brown with subtle highlights',
      length: 'past shoulders',
      texture: 'natural wave',
      style: 'typically worn loose',
      condition: 'healthy and natural'
    },
    age_build: {
      age: 'mid 30s (34-36)',
      build: 'average'
    },
    distinctive_features: [
      'prominent dimples when smiling',
      'speaks expressively with eyebrows',
      'genuine laugh that shows in eyes'
    ],
    overall_impression: ['genuine', 'experienced', 'trustworthy'],
    full_character_prompt: 'A 35-year-old woman with warm beige skin and golden undertones, heart-shaped face with softer features, subtle cheekbones and softer jawline, medium forehead, rounded chin. Medium-large almond-shaped eyes with visible smile lines, average spacing, dark brown with warmth, long natural lashes. Medium height nose with proportional width and rounded tip, average nostrils. Full naturally defined lips with soft cupid\'s bow, wide smile, natural berry undertone color. Some natural skin texture with smile lines around eyes and occasional visible expression lines. Dark brown hair past shoulders with subtle highlights, natural wave, typically worn loose, healthy and natural condition. Average build visible in frame. Distinctive features: prominent dimples when smiling, speaks expressively with eyebrows, genuine laugh that shows in eyes. Overall: genuine, experienced, trustworthy.',
    style_keywords: ['mom', 'experienced', 'authentic', 'warm'],
    best_for: ['testimonials', 'parenting', 'health', 'transformation_stories', 'relatable', 'coaching']
  },
  {
    id: 'david_casual',
    name: 'David',
    gender: 'male',
    age_range: 'late 20s',
    face_shape: {
      overall: 'oval',
      jawline: 'moderate definition',
      cheekbones: 'subtle',
      forehead: 'average',
      chin: 'rounded'
    },
    eyes: {
      shape: 'friendly and open',
      size: 'medium',
      spacing: 'average',
      color: 'hazel with green flecks',
      lashes: 'moderate'
    },
    nose: {
      bridge: 'straight',
      width: 'medium',
      tip: 'slightly rounded',
      nostrils: 'proportional'
    },
    mouth_lips: {
      fullness: 'medium',
      width: 'average',
      cupids_bow: 'subtle',
      natural_color: 'natural pink'
    },
    skin: {
      tone: 'fair with warmth',
      undertone: 'neutral-warm',
      texture: 'clear with occasional stubble',
      features: 'light stubble, few visible marks'
    },
    hair: {
      color: 'medium brown',
      length: 'medium-short',
      texture: 'slightly wavy',
      style: 'casually styled, not too perfect',
      condition: 'natural'
    },
    age_build: {
      age: 'late 20s (27-29)',
      build: 'average, approachable'
    },
    distinctive_features: [
      'one eyebrow raises slightly higher when interested',
      'easy natural smile',
      'talks with hands occasionally'
    ],
    overall_impression: ['friendly', 'relatable', 'everyman'],
    full_character_prompt: 'A 28-year-old man with fair skin with warmth and neutral-warm undertones, oval face with moderate jawline definition and subtle cheekbones, average forehead, rounded chin. Medium-sized friendly open eyes, average spacing, hazel with green flecks, moderate lashes. Straight nose with medium width and slightly rounded tip, proportional nostrils. Medium lips with subtle cupid\'s bow, average width, natural pink color. Clear skin texture with occasional stubble and few visible marks. Medium brown medium-short hair, slightly wavy, casually styled not too perfect, natural condition. Average approachable build visible in frame. Distinctive features: one eyebrow raises slightly higher when interested, easy natural smile, talks with hands occasionally. Overall: friendly, relatable, everyman.',
    style_keywords: ['casual', 'everyday', 'approachable', 'next-door'],
    best_for: ['casual_ugc', 'product_reviews', 'gaming', 'tech', 'lifestyle', 'general']
  },
  {
    id: 'maya_luxury',
    name: 'Maya',
    gender: 'female',
    age_range: 'early 30s',
    face_shape: {
      overall: 'diamond',
      jawline: 'angular and defined',
      cheekbones: 'striking and high',
      forehead: 'narrow at temples',
      chin: 'delicate point'
    },
    eyes: {
      shape: 'cat-eye shape with slight upturn',
      size: 'medium but striking',
      spacing: 'wide-set',
      color: 'striking amber-green',
      lashes: 'long and dramatic'
    },
    nose: {
      bridge: 'refined and straight',
      width: 'narrow',
      tip: 'delicate',
      nostrils: 'small'
    },
    mouth_lips: {
      fullness: 'full and defined',
      width: 'medium',
      cupids_bow: 'pronounced',
      natural_color: 'deep rose'
    },
    skin: {
      tone: 'rich caramel',
      undertone: 'warm golden',
      texture: 'luminous and smooth',
      features: 'flawless complexion, subtle glow'
    },
    hair: {
      color: 'deep black with blue-black sheen',
      length: 'long, mid-back',
      texture: 'thick and straight',
      style: 'sleek and polished',
      condition: 'glossy and luxurious'
    },
    age_build: {
      age: 'early 30s (30-32)',
      build: 'slender and elegant'
    },
    distinctive_features: [
      'striking eye color that draws attention',
      'elegant neck and posture',
      'confident measured expressions'
    ],
    overall_impression: ['sophisticated', 'luxurious', 'confident'],
    full_character_prompt: 'A 31-year-old woman with rich caramel skin and warm golden undertones, diamond-shaped face with striking high cheekbones and angular defined jawline, narrow forehead at temples, delicate pointed chin. Medium cat-eye shaped eyes with slight upturn, wide-set, striking amber-green color, long dramatic lashes. Refined straight narrow nose with delicate tip, small nostrils. Full defined lips with pronounced cupid\'s bow, medium width, deep rose natural color. Luminous smooth skin texture with flawless complexion and subtle glow. Deep black long hair to mid-back with blue-black sheen, thick and straight, sleek and polished style, glossy and luxurious condition. Slender elegant build visible in frame. Distinctive features: striking eye color that draws attention, elegant neck and posture, confident measured expressions. Overall: sophisticated, luxurious, confident.',
    style_keywords: ['premium', 'elegant', 'aspirational', 'luxury'],
    best_for: ['luxury', 'high_ticket', 'premium_brands', 'fashion', 'beauty', 'aspirational']
  }
];

/**
 * Build full character prompt from preset
 */
export function buildCharacterPrompt(character: CharacterPreset): string {
  return character.full_character_prompt;
}

/**
 * Build character prompt from individual pillars
 */
export function buildCharacterPromptFromPillars(character: CharacterPreset): string {
  const { face_shape, eyes, nose, mouth_lips, skin, hair, age_build, distinctive_features, overall_impression } = character;

  return `A ${age_build.age} ${character.gender === 'female' ? 'woman' : character.gender === 'male' ? 'man' : 'person'} with ${skin.tone} skin and ${skin.undertone} undertones, ${face_shape.overall} face with ${face_shape.cheekbones} cheekbones and ${face_shape.jawline} jawline, ${face_shape.forehead} forehead, ${face_shape.chin} chin. ${eyes.size} ${eyes.shape} eyes, ${eyes.spacing} spacing, ${eyes.color}, ${eyes.lashes} lashes. ${nose.bridge} nose with ${nose.width} width and ${nose.tip} tip, ${nose.nostrils} nostrils. ${mouth_lips.fullness} lips with ${mouth_lips.cupids_bow} cupid's bow, ${mouth_lips.width} width, ${mouth_lips.natural_color} color. ${skin.texture} skin texture with ${skin.features}. ${hair.color} ${hair.length} hair, ${hair.texture}, ${hair.style}, ${hair.condition} condition. ${age_build.build} build visible in frame. Distinctive features: ${distinctive_features.join(', ')}. Overall: ${overall_impression.join(', ')}.`;
}

/**
 * Get character by ID
 */
export function getCharacterById(id: string): CharacterPreset | undefined {
  return CHARACTER_PRESETS.find(c => c.id === id);
}

/**
 * Get characters by gender
 */
export function getCharactersByGender(gender: 'male' | 'female' | 'neutral'): CharacterPreset[] {
  return CHARACTER_PRESETS.filter(c => c.gender === gender);
}

/**
 * Get characters suitable for specific content type
 */
export function getCharactersForContent(contentType: string): CharacterPreset[] {
  return CHARACTER_PRESETS.filter(c =>
    c.best_for.includes(contentType.toLowerCase())
  );
}

/**
 * Get character by style keywords
 */
export function getCharactersByStyle(style: string): CharacterPreset[] {
  return CHARACTER_PRESETS.filter(c =>
    c.style_keywords.some(k => k.toLowerCase().includes(style.toLowerCase()))
  );
}

/**
 * Recommended character pairings for different industries
 */
export const CHARACTER_RECOMMENDATIONS: Record<string, string[]> = {
  'skincare': ['sarah_testimonial', 'emma_energetic', 'maya_luxury'],
  'fitness': ['emma_energetic', 'david_casual'],
  'business': ['marcus_professional', 'jessica_relatable'],
  'tech': ['marcus_professional', 'david_casual'],
  'lifestyle': ['sarah_testimonial', 'jessica_relatable', 'david_casual'],
  'luxury': ['maya_luxury', 'marcus_professional'],
  'parenting': ['jessica_relatable', 'sarah_testimonial'],
  'health': ['sarah_testimonial', 'jessica_relatable', 'emma_energetic'],
  'courses': ['marcus_professional', 'jessica_relatable', 'sarah_testimonial'],
  'casual_ugc': ['david_casual', 'sarah_testimonial', 'emma_energetic'],
};
