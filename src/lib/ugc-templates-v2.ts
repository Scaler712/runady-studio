// UGC prompt templates V2
// Based on exact prompts from the course materials

import { VIDEO_MODELS, type VideoModel } from './kie-ai';

// ============================================
// CHARACTER DETAILS - Ultra-Detailed Options
// ============================================

export interface CharacterDetails {
  // Basic Info
  age: string;
  gender: 'female' | 'male';
  ethnicity: string;
  
  // Hair
  hairLength: string;
  hairStyle: string;
  hairColor: string;
  hairTexture: string;
  
  // Eyes
  eyeColor: string;
  eyeShape: string;
  eyeDetails: string;
  
  // Face
  faceShape: string;
  facialFeatures: string;
  skinTone: string;
  skinTexture: string;
  
  // Body
  build: string;
  
  // Voice
  voiceType: string;
  voiceAccent: string;
  speechPattern: string;
  
  // Personality/Demeanor
  demeanor: string;
  emotionalBaseline: string;
  
  // Accessories
  glasses?: string;
  jewelry?: string;
  otherAccessories?: string;
}

// Hair Options
export const HAIR_LENGTHS = ['very short', 'short', 'shoulder-length', 'long', 'very long'];
export const HAIR_STYLES = [
  'straight',
  'wavy',
  'curly',
  'coily',
  'neatly-styled',
  'messy/tousled',
  'pulled back in ponytail',
  'in a bun',
  'braided',
  'with bangs',
  'side-parted',
  'middle-parted',
  'off-center part',
];
export const HAIR_COLORS = [
  'black',
  'dark brown',
  'medium brown',
  'light brown with caramel highlights',
  'blonde',
  'dirty blonde',
  'auburn/red',
  'gray',
  'silver-white',
  'dyed vibrant color',
];
export const HAIR_TEXTURES = ['silky', 'natural', 'thick', 'fine', 'with natural volume', 'with subtle shine'];

// Eye Options
export const EYE_COLORS = ['dark brown', 'warm brown', 'light brown/hazel', 'green', 'blue', 'gray-blue', 'amber'];
export const EYE_SHAPES = ['almond-shaped', 'round', 'hooded', 'monolid', 'upturned', 'downturned'];
export const EYE_DETAILS = [
  'with natural lashes',
  'with long natural lashes',
  'with visible double eyelid creases',
  'with defined brows',
  'with gentle crow\'s feet',
  'expressive and warm',
];

// Face Options
export const FACE_SHAPES = ['oval', 'round', 'heart-shaped', 'square', 'oblong', 'diamond'];
export const FACIAL_FEATURES = [
  'soft features with a straight nose and rounded tip',
  'defined jawline with high cheekbones',
  'prominent smile lines around eyes and mouth',
  'full naturally pink lips with subtle Cupid\'s bow',
  'warm expressive features',
  'distinguished features conveying authority',
  'kind caring face',
  'youthful smooth features',
];
export const SKIN_TONES = [
  'fair with warm undertones',
  'fair with cool undertones',
  'light-medium with neutral undertones',
  'warm olive',
  'medium with golden undertones',
  'tan with warm undertones',
  'rich dark with warm undertones',
  'deep brown with cool undertones',
];
export const SKIN_TEXTURES = [
  'smooth texture showing natural realistic pores',
  'natural healthy texture',
  'natural age-appropriate texture',
  'smooth with healthy glow',
  'natural with visible pores',
];

// Body Build Options
export const BODY_BUILDS = [
  'petite',
  'petite to average',
  'average',
  'athletic average',
  'curvy average',
  'tall and lean',
  'professional build',
];

// Voice Options
export const VOICE_TYPES = [
  'warm clear voice',
  'soft gentle voice',
  'confident clear voice',
  'energetic voice',
  'measured authoritative voice',
  'pleasant soothing voice',
  'rich expressive voice',
];
export const VOICE_ACCENTS = [
  'neutral American accent',
  'slight Southern accent',
  'New York accent',
  'California casual',
  'British accent',
  'no specific accent',
];
export const SPEECH_PATTERNS = [
  'with youthful energy and natural filler words',
  'with authentic speech patterns',
  'with natural pauses and thoughtful delivery',
  'with clear articulation',
  'with enthusiastic delivery',
  'with gentle warmth and wisdom',
  'with professional yet approachable tone',
];

// Demeanor Options
export const DEMEANORS = [
  'warm, genuine, and relatable',
  'excited and eager to share',
  'calm and trustworthy',
  'grandmotherly and genuinely trustworthy',
  'confident and knowledgeable',
  'vulnerable yet hopeful',
  'playful and energetic',
  'sincere and earnest',
  'professional but approachable',
];

// ============================================
// LOCATION/SETTING - Detailed Options
// ============================================

export interface LocationDetails {
  setting: string;
  position: string;
  lightingType: string;
  lightingQuality: string;
  lightingDirection: string;
  shadowDetails: string;
  colorPalette: string;
  backgroundElements: string;
  ambientSounds: string;
  atmosphere: string;
}

export const SETTINGS = [
  { id: 'car-parked', label: 'Inside a parked car', position: 'sitting in the driver\'s seat' },
  { id: 'car-passenger', label: 'Inside a parked car', position: 'sitting in the passenger seat' },
  { id: 'bedroom-bed', label: 'In a cozy bedroom', position: 'sitting on the bed' },
  { id: 'bedroom-desk', label: 'In a bedroom', position: 'sitting at a vanity desk' },
  { id: 'bathroom-vanity', label: 'In a modern bathroom', position: 'standing at the vanity mirror' },
  { id: 'bathroom-bathtub', label: 'In a bathroom', position: 'sitting on the edge of the bathtub' },
  { id: 'kitchen-table', label: 'In a cozy home kitchen', position: 'sitting at the kitchen table' },
  { id: 'kitchen-counter', label: 'In a bright kitchen', position: 'standing at the counter' },
  { id: 'living-room-couch', label: 'In a well-lit living room', position: 'sitting on a comfortable couch' },
  { id: 'living-room-floor', label: 'In a living room', position: 'sitting cross-legged on the floor' },
  { id: 'office-desk', label: 'In a clean home office', position: 'sitting at a desk' },
  { id: 'outdoor-street', label: 'On a bustling city street', position: 'walking and holding phone' },
  { id: 'outdoor-park', label: 'In a peaceful park', position: 'sitting on a bench' },
  { id: 'coffee-shop', label: 'In a cozy coffee shop', position: 'sitting at a small table' },
  { id: 'gym', label: 'In a modern gym', position: 'standing near equipment' },
  { id: 'store-aisle', label: 'In a retail store aisle', position: 'standing and browsing' },
];

export const LIGHTING_TYPES = [
  'Natural diffuse daylight',
  'Bright soft natural light from a nearby window',
  'Golden hour sunlight',
  'Overcast soft daylight',
  'Bright bathroom vanity lighting',
  'Warm indoor ambient lighting',
  'Ring light with natural fill',
  'Mixed natural and artificial',
];

export const LIGHTING_QUALITIES = [
  'soft and even',
  'bright and flattering',
  'warm and inviting',
  'natural and authentic',
  'slightly harsh but realistic',
  'dim and intimate',
];

export const LIGHTING_DIRECTIONS = [
  'coming through the windshield',
  'from a nearby window illuminating face evenly',
  'from above creating soft shadows',
  'from the side creating dimension',
  'from front creating flat even illumination',
  'backlit with soft fill on face',
];

export const SHADOW_DETAILS = [
  'Soft shadows from dashboard contours',
  'Gentle shadows under chin and nose',
  'Minimal shadows due to even lighting',
  'Natural shadows adding depth',
  'Soft shadows from window blinds',
  'Hard shadows from overhead light',
];

export const COLOR_PALETTES = [
  'neutral warm daylight with accurate skin tones',
  'warm golden tones',
  'cool neutral tones',
  'warm car interior tones',
  'soft bedroom pastels',
  'clean white bathroom tones',
  'cozy warm kitchen tones',
  'natural outdoor greens and blues',
];

export const AMBIENT_SOUNDS = [
  'Faint traffic noise outside, occasional distant car passing',
  'Quiet room ambience with distant muffled sounds',
  'Faint birds chirping from outside a window',
  'Soft hum of air conditioning',
  'Muffled café chatter and coffee machine sounds',
  'Distant city sounds through closed window',
  'Complete quiet with slight room reverb',
  'Gym ambience with distant clanking weights',
];

// ============================================
// CINEMATOGRAPHY - Detailed Options
// ============================================

export interface CinematographyDetails {
  shotType: string;
  cameraAngle: string;
  framing: string;
  lensType: string;
  depthOfField: string;
  cameraMotion: string;
  stabilization: string;
  frameRate: string;
}

export const SHOT_TYPES = [
  'Extreme close-up (face fills frame)',
  'Close-up (head and shoulders)',
  'Medium close-up (chest up)',
  'Medium shot (waist up)',
  'Medium wide (most of body visible)',
];

export const CAMERA_ANGLES = [
  'slightly below eye level (classic selfie)',
  'at eye level',
  'slightly above eye level (looking down)',
  'high angle (vulnerable feel)',
];

export const FRAMINGS = [
  'centered with slight headroom',
  'off-center left (rule of thirds)',
  'off-center right (rule of thirds)',
  'tight centered (minimal headroom)',
  'loose framing with background visible',
];

export const DEPTH_OF_FIELD_OPTIONS = [
  'deep focus keeping background visible and sharp',
  'shallow depth of field with soft background blur',
  'moderate DOF with slight background softness',
  'everything in focus (typical phone camera)',
];

export const CAMERA_MOTIONS = [
  'Very subtle natural handheld sway, minimal jitter',
  'Subtle handheld sway and jitter consistent with selfie grip',
  'More pronounced handheld movement, natural phone adjustments',
  'Nearly static with only micro-movements',
  'Gentle drift as if sitting comfortably',
  'Dynamic movement as if walking',
];

// ============================================
// OUTFIT/CLOTHING - Detailed Options
// ============================================

export interface OutfitDetails {
  topType: string;
  topColor: string;
  topStyle: string;
  bottomType?: string;
  accessoriesDescription: string;
  makeupLevel: string;
  overallStyle: string;
}

export const TOP_TYPES = [
  'oversized sweater',
  'fitted t-shirt',
  'casual blouse',
  'hoodie',
  'tank top',
  'button-up shirt',
  'cardigan over blouse',
  'crop top',
  'athletic wear',
  'blazer',
  'knitted cardigan',
];

export const TOP_COLORS = [
  'neutral tones (beige, cream, gray)',
  'white',
  'black',
  'soft pastels',
  'earth tones',
  'vibrant colors',
  'patterned',
];

export const TOP_STYLES = [
  'casual and comfortable',
  'trendy and fashionable',
  'professional and polished',
  'athletic and sporty',
  'cozy and homey',
  'minimal and clean',
];

export const ACCESSORIES = [
  'minimal or no accessories, natural look',
  'simple delicate necklace',
  'small hoop earrings',
  'stylish clear-lensed reading glasses',
  'professional watch',
  'layered necklaces',
  'statement earrings',
  'hair accessories',
  'sunglasses on head',
];

export const MAKEUP_LEVELS = [
  'minimal natural makeup',
  'no visible makeup, completely natural',
  'light everyday makeup',
  'full glam makeup',
  'professional polished makeup',
];

// ============================================
// ACTIONS/GESTURES - Detailed Options  
// ============================================

export const ACTION_TEMPLATES = [
  'gives a slow, knowing smile and shakes head gently',
  'lets out a soft chuckle',
  'leans a little closer, expression becoming sincere and earnest',
  'takes a breath and pauses thoughtfully',
  'nods gently while speaking',
  'gestures naturally with hand',
  'tucks hair behind ear',
  'adjusts phone grip slightly',
  'looks directly at camera with intensity',
  'laughs quietly',
  'raises eyebrows in surprise',
  'shrugs casually',
  'points at camera',
  'holds up product',
  'tilts head slightly',
  'bites lip thoughtfully',
  'sighs contentedly',
  'widens eyes for emphasis',
];

// ============================================
// TONE/DELIVERY - Detailed Options
// ============================================

export interface ToneDetails {
  emotionalState: string;
  deliveryStyle: string;
  energy: string;
  pacing: string;
  authenticity: string;
}

export const EMOTIONAL_STATES = [
  'genuinely excited and eager to share',
  'earnest and vulnerable yet conversational',
  'calm and confident',
  'warmly enthusiastic',
  'sincere and heartfelt',
  'playfully surprised',
  'thoughtfully reflective',
  'urgently concerned',
  'relaxed and casual',
  'professionally authoritative',
];

export const DELIVERY_STYLES = [
  'like sharing a secret with a close friend',
  'as if just discovered something amazing',
  'giving heartfelt advice to a loved one',
  'telling an engaging story',
  'making an important announcement',
  'having a casual chat',
  'explaining something helpful',
  'confessing something personal',
];

export const ENERGY_LEVELS = [
  'high energy, animated',
  'medium energy, conversational',
  'low energy, intimate',
  'calm and steady',
  'building excitement',
  'varies with the content',
];

export const PACING_OPTIONS = [
  'natural with pauses for emphasis',
  'slightly fast, excited',
  'slow and deliberate',
  'varied, matching emotional beats',
  'conversational with natural breaks',
];

// ============================================
// PRE-BUILT CHARACTER PRESETS
// ============================================

export interface CharacterPreset {
  id: string;
  name: string;
  description: string;
  icon: string;
  details: Partial<CharacterDetails>;
  suggestedOutfit: Partial<OutfitDetails>;
}

export const CHARACTER_PRESETS: CharacterPreset[] = [
  {
    id: 'young-relatable',
    name: 'Young Relatable Woman (20s)',
    description: 'Classic TikTok/Instagram creator vibe',
    icon: '👩',
    details: {
      age: '22-26',
      gender: 'female',
      ethnicity: 'European',
      hairLength: 'shoulder-length',
      hairStyle: 'straight',
      hairColor: 'light brown with caramel highlights',
      hairTexture: 'with natural volume',
      eyeColor: 'warm brown',
      eyeShape: 'almond-shaped',
      eyeDetails: 'with natural lashes',
      faceShape: 'oval',
      facialFeatures: 'soft features with a straight nose and rounded tip',
      skinTone: 'fair with warm undertones',
      skinTexture: 'smooth texture showing natural realistic pores',
      build: 'petite to average',
      voiceType: 'warm clear voice',
      voiceAccent: 'neutral American accent',
      speechPattern: 'with youthful energy and natural filler words',
      demeanor: 'warm, genuine, and relatable',
    },
    suggestedOutfit: {
      topType: 'oversized sweater',
      topColor: 'neutral tones (beige, cream, gray)',
      topStyle: 'casual and comfortable',
      accessoriesDescription: 'minimal or no accessories, natural look',
      makeupLevel: 'minimal natural makeup',
    },
  },
  {
    id: 'asian-beauty',
    name: 'East Asian Beauty Creator (20s)',
    description: 'Perfect for skincare/beauty content',
    icon: '👩‍🦱',
    details: {
      age: '22-28',
      gender: 'female',
      ethnicity: 'East Asian',
      hairLength: 'long',
      hairStyle: 'straight',
      hairColor: 'black',
      hairTexture: 'silky',
      eyeColor: 'dark brown',
      eyeShape: 'almond-shaped',
      eyeDetails: 'with visible double eyelid creases',
      faceShape: 'oval',
      facialFeatures: 'high cheekbones, straight slender nose bridge with rounded tip, soft naturally pink lips with subtle Cupid\'s bow',
      skinTone: 'light-medium with neutral undertones',
      skinTexture: 'smooth with healthy glow',
      build: 'petite',
      voiceType: 'soft gentle voice',
      voiceAccent: 'neutral American accent',
      speechPattern: 'with authentic speech patterns',
      demeanor: 'calm and trustworthy',
    },
    suggestedOutfit: {
      topType: 'casual blouse',
      topColor: 'soft pastels',
      topStyle: 'minimal and clean',
      accessoriesDescription: 'simple delicate necklace',
      makeupLevel: 'light everyday makeup',
    },
  },
  {
    id: 'grandmother',
    name: 'Trustworthy Grandmother (60s)',
    description: 'Warm, credible, grandmotherly energy',
    icon: '👵',
    details: {
      age: '65-70',
      gender: 'female',
      ethnicity: 'European',
      hairLength: 'short',
      hairStyle: 'neatly-styled',
      hairColor: 'silver-white',
      hairTexture: 'natural',
      eyeColor: 'blue',
      eyeShape: 'round',
      eyeDetails: 'with gentle crow\'s feet',
      faceShape: 'round',
      facialFeatures: 'kind caring face with prominent smile lines around eyes and mouth',
      skinTone: 'fair with warm undertones',
      skinTexture: 'natural age-appropriate texture',
      build: 'average',
      voiceType: 'pleasant soothing voice',
      voiceAccent: 'neutral American accent',
      speechPattern: 'with gentle warmth and wisdom',
      demeanor: 'grandmotherly and genuinely trustworthy',
      glasses: 'stylish clear-lensed reading glasses',
    },
    suggestedOutfit: {
      topType: 'knitted cardigan',
      topColor: 'neutral tones (beige, cream, gray)',
      topStyle: 'cozy and homey',
      accessoriesDescription: 'stylish clear-lensed reading glasses',
      makeupLevel: 'minimal natural makeup',
    },
  },
  {
    id: 'professional-man',
    name: 'Professional Man (30s)',
    description: 'Credible, confident male presence',
    icon: '👨‍💼',
    details: {
      age: '32-38',
      gender: 'male',
      ethnicity: 'European',
      hairLength: 'short',
      hairStyle: 'side-parted',
      hairColor: 'dark brown',
      hairTexture: 'natural',
      eyeColor: 'warm brown',
      eyeShape: 'almond-shaped',
      eyeDetails: 'with defined brows',
      faceShape: 'square',
      facialFeatures: 'defined jawline with high cheekbones, well-groomed short stubble',
      skinTone: 'medium with golden undertones',
      skinTexture: 'natural healthy texture',
      build: 'athletic average',
      voiceType: 'confident clear voice',
      voiceAccent: 'neutral American accent',
      speechPattern: 'with professional yet approachable tone',
      demeanor: 'confident and knowledgeable',
    },
    suggestedOutfit: {
      topType: 'button-up shirt',
      topColor: 'neutral tones (beige, cream, gray)',
      topStyle: 'professional and polished',
      accessoriesDescription: 'professional watch',
      makeupLevel: 'no visible makeup, completely natural',
    },
  },
  {
    id: 'latina-vibrant',
    name: 'Vibrant Latina (20s)',
    description: 'Energetic, warm, expressive',
    icon: '💃',
    details: {
      age: '24-30',
      gender: 'female',
      ethnicity: 'Latina/Hispanic',
      hairLength: 'long',
      hairStyle: 'wavy',
      hairColor: 'dark brown',
      hairTexture: 'with natural volume',
      eyeColor: 'dark brown',
      eyeShape: 'almond-shaped',
      eyeDetails: 'expressive and warm',
      faceShape: 'heart-shaped',
      facialFeatures: 'warm expressive features, full naturally pink lips',
      skinTone: 'warm olive',
      skinTexture: 'smooth with healthy glow',
      build: 'curvy average',
      voiceType: 'energetic voice',
      voiceAccent: 'slight accent',
      speechPattern: 'with enthusiastic delivery',
      demeanor: 'warm, genuine, and relatable',
    },
    suggestedOutfit: {
      topType: 'fitted t-shirt',
      topColor: 'vibrant colors',
      topStyle: 'trendy and fashionable',
      accessoriesDescription: 'layered necklaces',
      makeupLevel: 'light everyday makeup',
    },
  },
  {
    id: 'black-confident',
    name: 'Confident Black Woman (30s)',
    description: 'Strong, authentic, relatable',
    icon: '👩🏿',
    details: {
      age: '28-35',
      gender: 'female',
      ethnicity: 'African American',
      hairLength: 'shoulder-length',
      hairStyle: 'curly',
      hairColor: 'black',
      hairTexture: 'natural',
      eyeColor: 'dark brown',
      eyeShape: 'almond-shaped',
      eyeDetails: 'with natural lashes',
      faceShape: 'oval',
      facialFeatures: 'high cheekbones, full lips, radiant features',
      skinTone: 'rich dark with warm undertones',
      skinTexture: 'smooth with healthy glow',
      build: 'average',
      voiceType: 'rich expressive voice',
      voiceAccent: 'neutral American accent',
      speechPattern: 'with authentic speech patterns',
      demeanor: 'confident and knowledgeable',
    },
    suggestedOutfit: {
      topType: 'casual blouse',
      topColor: 'earth tones',
      topStyle: 'casual and comfortable',
      accessoriesDescription: 'statement earrings',
      makeupLevel: 'light everyday makeup',
    },
  },
  {
    id: 'doctor-expert',
    name: 'Medical Expert (50s)',
    description: 'Authoritative, trustworthy professional',
    icon: '👨‍⚕️',
    details: {
      age: '50-58',
      gender: 'male',
      ethnicity: 'European',
      hairLength: 'short',
      hairStyle: 'neatly-styled',
      hairColor: 'gray',
      hairTexture: 'natural',
      eyeColor: 'gray-blue',
      eyeShape: 'hooded',
      eyeDetails: 'with defined brows',
      faceShape: 'oblong',
      facialFeatures: 'distinguished features conveying authority',
      skinTone: 'fair with cool undertones',
      skinTexture: 'natural age-appropriate texture',
      build: 'professional build',
      voiceType: 'measured authoritative voice',
      voiceAccent: 'neutral American accent',
      speechPattern: 'with clear articulation',
      demeanor: 'professional but approachable',
      glasses: 'professional rectangular glasses',
    },
    suggestedOutfit: {
      topType: 'button-up shirt',
      topColor: 'white',
      topStyle: 'professional and polished',
      accessoriesDescription: 'professional rectangular glasses',
      makeupLevel: 'no visible makeup, completely natural',
    },
  },
  {
    id: 'custom',
    name: 'Custom Character',
    description: 'Build your own from scratch',
    icon: '✨',
    details: {},
    suggestedOutfit: {},
  },
];

// ============================================
// LOCATION PRESETS
// ============================================

export interface LocationPreset {
  id: string;
  name: string;
  description: string;
  icon: string;
  details: Partial<LocationDetails>;
}

export const LOCATION_PRESETS: LocationPreset[] = [
  {
    id: 'car-driver',
    name: 'Parked Car (Driver)',
    description: 'Classic UGC setting - natural and authentic',
    icon: '🚗',
    details: {
      setting: 'inside a parked car',
      position: 'sitting in the driver\'s seat',
      lightingType: 'Natural diffuse daylight',
      lightingQuality: 'soft and even',
      lightingDirection: 'coming through the windshield',
      shadowDetails: 'Soft shadows from dashboard contours',
      colorPalette: 'warm car interior tones',
      ambientSounds: 'Faint traffic noise outside, occasional distant car passing',
      atmosphere: 'casual, private, authentic',
    },
  },
  {
    id: 'bedroom-cozy',
    name: 'Cozy Bedroom',
    description: 'Relaxed, intimate setting',
    icon: '🛏️',
    details: {
      setting: 'in a cozy, well-decorated bedroom',
      position: 'sitting on the bed',
      lightingType: 'Bright soft natural light from a nearby window',
      lightingQuality: 'warm and inviting',
      lightingDirection: 'from a nearby window illuminating face evenly',
      shadowDetails: 'Gentle shadows under chin and nose',
      colorPalette: 'soft bedroom pastels',
      ambientSounds: 'Quiet room ambience with distant muffled sounds',
      atmosphere: 'intimate, comfortable, relatable',
    },
  },
  {
    id: 'bathroom-vanity',
    name: 'Bathroom Mirror',
    description: 'Perfect for skincare/beauty/GRWM',
    icon: '🪞',
    details: {
      setting: 'in a modern, well-lit bathroom',
      position: 'standing at the vanity mirror',
      lightingType: 'Bright bathroom vanity lighting',
      lightingQuality: 'bright and flattering',
      lightingDirection: 'from front creating flat even illumination',
      shadowDetails: 'Minimal shadows due to even lighting',
      colorPalette: 'clean white bathroom tones',
      ambientSounds: 'Complete quiet with slight room reverb',
      atmosphere: 'clean, fresh, routine',
    },
  },
  {
    id: 'kitchen-table',
    name: 'Kitchen Table',
    description: 'Homey, trustworthy setting',
    icon: '🍳',
    details: {
      setting: 'in a cozy, well-lit home kitchen',
      position: 'sitting at the kitchen table',
      lightingType: 'Bright soft natural light from a nearby window',
      lightingQuality: 'warm and inviting',
      lightingDirection: 'from a nearby window illuminating face evenly',
      shadowDetails: 'Gentle shadows under chin and nose',
      colorPalette: 'cozy warm kitchen tones',
      ambientSounds: 'Faint birds chirping from outside a window',
      atmosphere: 'authentic, comforting, genuine',
    },
  },
  {
    id: 'living-room',
    name: 'Living Room Couch',
    description: 'Casual, relaxed home environment',
    icon: '🛋️',
    details: {
      setting: 'in a well-lit home living room',
      position: 'sitting on a comfortable couch',
      lightingType: 'Golden hour sunlight',
      lightingQuality: 'warm and inviting',
      lightingDirection: 'from a nearby window illuminating face evenly',
      shadowDetails: 'Natural shadows adding depth',
      colorPalette: 'neutral warm daylight with accurate skin tones',
      ambientSounds: 'Quiet room ambience with distant muffled sounds',
      atmosphere: 'comfortable, casual, authentic',
    },
  },
  {
    id: 'office-desk',
    name: 'Home Office',
    description: 'Professional but relatable',
    icon: '💼',
    details: {
      setting: 'in a clean, modern home office',
      position: 'sitting at a desk',
      lightingType: 'Natural diffuse daylight',
      lightingQuality: 'natural and authentic',
      lightingDirection: 'from a nearby window illuminating face evenly',
      shadowDetails: 'Natural shadows adding depth',
      colorPalette: 'neutral warm daylight with accurate skin tones',
      ambientSounds: 'Soft hum of air conditioning',
      atmosphere: 'professional, focused, credible',
    },
  },
  {
    id: 'coffee-shop',
    name: 'Coffee Shop',
    description: 'Casual public setting',
    icon: '☕',
    details: {
      setting: 'in a cozy coffee shop',
      position: 'sitting at a small table',
      lightingType: 'Mixed natural and artificial',
      lightingQuality: 'warm and inviting',
      lightingDirection: 'from above creating soft shadows',
      shadowDetails: 'Natural shadows adding depth',
      colorPalette: 'warm golden tones',
      ambientSounds: 'Muffled café chatter and coffee machine sounds',
      atmosphere: 'social, casual, energetic',
    },
  },
  {
    id: 'outdoor-walking',
    name: 'City Street (Walking)',
    description: 'Dynamic outdoor content',
    icon: '🏙️',
    details: {
      setting: 'on a bustling city street',
      position: 'walking and holding phone at arm\'s length',
      lightingType: 'Natural diffuse daylight',
      lightingQuality: 'natural and authentic',
      lightingDirection: 'from above creating soft shadows',
      shadowDetails: 'Natural shadows adding depth',
      colorPalette: 'natural outdoor greens and blues',
      ambientSounds: 'Distant city sounds through closed window',
      atmosphere: 'dynamic, authentic, energetic',
    },
  },
  {
    id: 'custom',
    name: 'Custom Location',
    description: 'Define your own setting',
    icon: '📍',
    details: {},
  },
];

// ============================================
// VIDEO MODEL OPTIONS
// ============================================

export function getAvailableModels(): VideoModel[] {
  return VIDEO_MODELS.filter(m =>
    m.id === 'veo-3-pro' ||
    m.id === 'veo-3-quality' ||
    m.id === 'veo-3-fast' ||
    m.id === 'kling-pro'
  );
}

// ============================================
// PROMPT BUILDER
// ============================================

export interface PromptConfig {
  // Character
  character: CharacterPreset | null;
  characterDetails: Partial<CharacterDetails>;
  
  // Location
  location: LocationPreset | null;
  locationDetails: Partial<LocationDetails>;
  
  // Outfit
  outfitDetails: Partial<OutfitDetails>;
  
  // Cinematography
  shotType: string;
  cameraAngle: string;
  framing: string;
  depthOfField: string;
  cameraMotion: string;
  
  // Tone
  emotionalState: string;
  deliveryStyle: string;
  energy: string;
  pacing: string;
  
  // Script
  script: string;
  duration: number;
  
  // Product (optional)
  productDescription?: string;
}

export function buildUgcVideoPrompt(config: PromptConfig): string {
  const char = { ...config.character?.details, ...config.characterDetails };
  const loc = { ...config.location?.details, ...config.locationDetails };
  const outfit = { ...config.character?.suggestedOutfit, ...config.outfitDetails };
  
  const filename = `IMG_${Math.floor(1000 + Math.random() * 9000)}.MOV`;
  const pronoun = char.gender === 'male' ? 'He' : 'She';
  const pronounLower = char.gender === 'male' ? 'he' : 'she';
  const possessive = char.gender === 'male' ? 'his' : 'her';
  const possessiveCap = char.gender === 'male' ? 'His' : 'Her';

  // Build character description
  const characterDesc = `A ${char.age || '25-30'}-year-old ${char.ethnicity || 'woman'} with ${char.hairLength || 'shoulder-length'} ${char.hairStyle || 'straight'} ${char.hairColor || 'brown'} hair ${char.hairTexture || 'with natural volume'}. ${possessiveCap} ${char.eyeColor || 'brown'} ${char.eyeShape || 'almond-shaped'} eyes ${char.eyeDetails || 'with natural lashes'}. ${pronoun} has ${char.faceShape || 'an oval'} face with ${char.facialFeatures || 'soft features'}. ${possessiveCap} skin is ${char.skinTone || 'fair with warm undertones'} with ${char.skinTexture || 'smooth natural texture'}. ${pronoun} has a ${char.build || 'average'} build.${char.glasses ? ` ${pronoun} wears ${char.glasses}.` : ''} ${possessiveCap} demeanor is ${char.demeanor || 'warm and genuine'}. ${possessiveCap} ${char.voiceType || 'voice is clear and pleasant'}, ${char.voiceAccent || 'with a neutral accent'}, ${char.speechPattern || 'with natural speech patterns'}.`;

  // Build outfit description  
  const outfitDesc = `${pronoun} wears ${outfit.topType || 'a comfortable top'} in ${outfit.topColor || 'neutral tones'}, ${outfit.topStyle || 'casual style'}. ${outfit.accessoriesDescription || 'Minimal accessories'}. ${outfit.makeupLevel || 'Natural makeup'}.`;

  // Build location/setting description
  const settingDesc = `${loc.setting || 'in a well-lit room'}, ${loc.position || 'sitting comfortably'}`;

  // Parse script into actions
  const scriptLines = config.script.split('\n').filter(line => line.trim());
  const actions = scriptLines.map((line, i) => {
    const actionTemplates = [
      `${pronoun} takes a breath and says`,
      `${pronoun} leans slightly closer, ${possessive} expression becoming sincere`,
      `${pronoun} nods gently and continues`,
      `${pronoun} gestures naturally with ${possessive} hand`,
      `${pronoun} pauses thoughtfully, then says`,
      `${pronoun} smiles warmly and explains`,
      `A slight laugh escapes as ${pronounLower} admits`,
      `${pronoun} looks directly at the camera and says`,
      `${pronoun} shakes ${possessive} head gently`,
      `${pronoun} raises ${possessive} eyebrows`,
    ];
    const action = actionTemplates[i % actionTemplates.length];
    return `- ${action}: "${line.trim()}"`;
  }).join('\n');

  // Build the full prompt
  const prompt = `casual, selfie-style IPHONE 15 PRO front-camera vertical video (9:16) filmed ${settingDesc}. Filename: "${filename}".

Character: ${characterDesc}

${outfitDesc}

${config.productDescription ? `${pronoun} holds ${config.productDescription}` : ''}

The atmosphere is ${loc.atmosphere || 'authentic, genuine, and relatable'}.

Cinematography:
Camera Shot: ${config.shotType || 'Medium close-up'}, ${config.cameraAngle || 'slightly below eye level'}. ${config.framing || 'Centered framing with slight headroom'}.
Lens & DOF: IPHONE 15 PRO front camera (~24mm equivalent), ${config.depthOfField || 'deep focus keeping background visible'}.
Camera Motion: ${config.cameraMotion || 'Subtle handheld sway and jitter consistent with selfie grip'}. Camera does not jitter excessively.
Lighting: ${loc.lightingType || 'Natural diffuse daylight'} ${loc.lightingDirection || 'illuminating face evenly'}. ${loc.lightingQuality || 'Soft and flattering'}. ${loc.shadowDetails || 'Natural shadows'}.
Color & Grade: IPHONE 15 PRO HDR auto-tone; ${loc.colorPalette || 'neutral warm daylight palette with accurate skin tones'}; natural skin texture is prominent; no filters applied.
Resolution & Aspect Ratio: 1080x1920, 30 fps, vertical.
Filename: "${filename}" metadata simulation.

Actions:
${actions}

Audio & Ambience: IPHONE 15 PRO mic audio: crisp, clear voice with natural room acoustics. ${loc.ambientSounds || 'Quiet ambient sounds'}. No music, no cuts; one continuous ${config.duration}-second take.

UGC Authenticity Keywords: smartphone selfie, handheld realism, ${config.location?.id || 'home'}, ${loc.lightingType?.toLowerCase() || 'natural light'}, influencer-style monologue, direct-to-camera, authentic ${config.deliveryStyle || 'recommendation'}, conversational delivery, raw unfiltered TikTok aesthetic, real voice, authentic performance, micro hand jitters, single continuous take, unedited.

Universal Quality Control Negatives: subtitles, captions, watermark, text overlays, words on screen, logo, branding, poor lighting, blurry footage, low resolution, artifacts, unwanted objects, inconsistent character appearance, audio sync issues, amateur quality, cartoon effects, unrealistic proportions, distorted hands, artificial lighting, oversaturation, compression noise, camera shake.`;

  return prompt;
}

// ============================================
// CLAUDE AI PROMPT ENHANCEMENT
// ============================================

export const CLAUDE_SYSTEM_PROMPT = `You are an expert UGC (User-Generated Content) video prompt engineer specializing in creating prompts for AI text-to-video models.

Your task is to take a user's script and requirements and transform them into a highly detailed, UGC-style video prompt that will generate authentic UGC content.

Key principles:
1. ALWAYS include iPhone 15 Pro front-camera specifications (9:16 vertical, 1080x1920, 30fps)
2. Include a realistic filename like "IMG_XXXX.MOV"
3. Describe the character in EXTREME detail - hair, eyes, face, skin, build, voice
4. Describe the setting/location with specific lighting and atmosphere
5. Include cinematography details - shot type, camera motion, depth of field
6. Break the script into specific ACTIONS with gestures and emotions
7. Include ambient audio description
8. Add UGC authenticity keywords
9. Add universal quality control negatives

The prompt should feel like it could create a real TikTok/Instagram video that someone actually filmed on their phone.`;

export const CLAUDE_ENHANCE_PROMPT = `Take the following script and settings, and create a complete UGC-style video prompt:

Script: {script}
Character Type: {characterType}
Location: {location}
Tone: {tone}
Duration: {duration} seconds

Generate a complete, detailed prompt following the UGC template structure. Include all cinematography, lighting, audio, and authenticity details.`;
