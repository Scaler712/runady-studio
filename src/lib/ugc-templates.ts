// UGC prompt templates

export interface CharacterTemplate {
  id: string;
  name: string;
  description: string;
  age: string;
  gender: 'female' | 'male';
  ethnicity: string;
  hairDetails: string;
  eyeDetails: string;
  facialFeatures: string;
  skinTone: string;
  build: string;
  voiceCharacteristics: string;
  icon: string;
}

export interface LocationTemplate {
  id: string;
  name: string;
  description: string;
  setting: string;
  lighting: string;
  colorPalette: string;
  backgroundSounds: string;
  icon: string;
}

export interface ToneTemplate {
  id: string;
  name: string;
  description: string;
  emotionalBaseline: string;
  deliveryStyle: string;
  postureMannerisms: string;
  icon: string;
}

export interface OutfitTemplate {
  id: string;
  name: string;
  description: string;
  clothing: string;
  accessories: string;
}

export interface CinematographyPreset {
  id: string;
  name: string;
  description: string;
  cameraShot: string;
  lensAndDof: string;
  cameraMotion: string;
  frameRate: string;
}

// CHARACTER TEMPLATES - Character presets
export const CHARACTER_TEMPLATES: CharacterTemplate[] = [
  {
    id: 'young-woman-20s',
    name: 'Young Woman (20s)',
    description: 'Relatable young female content creator',
    age: '22-25',
    gender: 'female',
    ethnicity: 'European',
    hairDetails: 'shoulder-length straight brown hair with subtle caramel highlights styled casually with a middle part',
    eyeDetails: 'warm brown almond-shaped eyes with natural lashes',
    facialFeatures: 'an oval face with soft features, a straight nose with rounded tip, naturally pink lips with subtle fullness, well-groomed natural eyebrows',
    skinTone: 'fair skin tone with warm undertones and smooth texture showing natural realistic pores',
    build: 'petite to average build',
    voiceCharacteristics: 'warm clear voice with youthful energy and authentic speech patterns including natural filler words',
    icon: '👩',
  },
  {
    id: 'young-asian-woman',
    name: 'East Asian Woman (20s)',
    description: 'Young Asian beauty/skincare creator',
    age: '22-26',
    gender: 'female',
    ethnicity: 'East Asian',
    hairDetails: 'long straight black hair with subtle shine styled with an off-center part',
    eyeDetails: 'dark brown almond-shaped eyes with visible double eyelid creases',
    facialFeatures: 'an oval face with smooth forehead tapering to a soft defined jawline and gently rounded chin with subtle high cheekbones, a straight slender nose bridge with rounded tip, soft naturally pink lips with subtle Cupid\'s bow',
    skinTone: 'warm light-medium skin tone with neutral-cool undertones and smooth texture showing natural realistic pores',
    build: 'petite build',
    voiceCharacteristics: 'soft clear voice with gentle tone and natural speech patterns',
    icon: '👩‍🦱',
  },
  {
    id: 'mature-woman-60s',
    name: 'Grandmother Figure (60s)',
    description: 'Trustworthy mature woman, grandmotherly energy',
    age: '65-70',
    gender: 'female',
    ethnicity: 'European',
    hairDetails: 'short neatly-styled silver-white hair',
    eyeDetails: 'warm blue eyes behind stylish clear-lensed reading glasses',
    facialFeatures: 'a kind caring face with prominent smile lines around eyes and mouth, soft rounded features showing natural aging gracefully',
    skinTone: 'fair skin with natural healthy tone and visible age-appropriate texture',
    build: 'average build',
    voiceCharacteristics: 'clear pleasant voice with a neutral American accent, warm grandmotherly tone with genuine trustworthiness',
    icon: '👵',
  },
  {
    id: 'professional-man-30s',
    name: 'Professional Man (30s)',
    description: 'Confident male professional/expert',
    age: '32-38',
    gender: 'male',
    ethnicity: 'European',
    hairDetails: 'short dark brown hair neatly styled with a side part',
    eyeDetails: 'confident brown eyes with defined brows',
    facialFeatures: 'a structured face with defined jawline, straight nose, well-groomed short stubble',
    skinTone: 'medium skin tone with warm undertones and natural texture',
    build: 'athletic average build',
    voiceCharacteristics: 'clear confident voice with professional yet approachable tone',
    icon: '👨‍💼',
  },
  {
    id: 'doctor-expert-50s',
    name: 'Doctor/Expert (50s)',
    description: 'Authoritative medical or scientific expert',
    age: '50-55',
    gender: 'male',
    ethnicity: 'European',
    hairDetails: 'short gray-peppered dark hair neatly combed',
    eyeDetails: 'intelligent gray-blue eyes behind professional rectangular glasses',
    facialFeatures: 'a distinguished face with visible experience lines, defined features conveying authority and trustworthiness',
    skinTone: 'fair skin with natural age-appropriate texture',
    build: 'average professional build',
    voiceCharacteristics: 'measured authoritative voice with clear articulation and professional medical tone',
    icon: '👨‍⚕️',
  },
  {
    id: 'latina-woman-20s',
    name: 'Latina Woman (20s)',
    description: 'Vibrant young Latina creator',
    age: '24-28',
    gender: 'female',
    ethnicity: 'Latina',
    hairDetails: 'long dark wavy hair with natural volume',
    eyeDetails: 'expressive dark brown eyes with long natural lashes',
    facialFeatures: 'warm expressive face with high cheekbones, full naturally pink lips, natural beauty',
    skinTone: 'warm olive skin tone with golden undertones and smooth texture',
    build: 'curvy average build',
    voiceCharacteristics: 'warm energetic voice with natural enthusiasm and expressive delivery',
    icon: '💃',
  },
  {
    id: 'african-american-woman-30s',
    name: 'African American Woman (30s)',
    description: 'Confident Black female creator',
    age: '28-35',
    gender: 'female',
    ethnicity: 'African American',
    hairDetails: 'natural curly black hair styled beautifully',
    eyeDetails: 'warm dark brown eyes with natural definition',
    facialFeatures: 'beautiful face with high cheekbones, full lips, radiant natural features',
    skinTone: 'rich dark skin tone with warm undertones and healthy glow',
    build: 'average build',
    voiceCharacteristics: 'confident warm voice with engaging authentic delivery',
    icon: '👩🏿',
  },
  {
    id: 'custom',
    name: 'Custom Character',
    description: 'Define your own character details',
    age: '',
    gender: 'female',
    ethnicity: '',
    hairDetails: '',
    eyeDetails: '',
    facialFeatures: '',
    skinTone: '',
    build: '',
    voiceCharacteristics: '',
    icon: '✨',
  },
];

// LOCATION TEMPLATES
export const LOCATION_TEMPLATES: LocationTemplate[] = [
  {
    id: 'car-parked',
    name: 'Parked Car',
    description: 'Inside a parked car - classic UGC setting',
    setting: 'inside a parked car, sitting in the driver\'s seat',
    lighting: 'Natural diffuse daylight coming through the windshield, soft shadows from dashboard contours',
    colorPalette: 'neutral warm daylight with car interior tones',
    backgroundSounds: 'Faint traffic noise outside, occasional distant car passing',
    icon: '🚗',
  },
  {
    id: 'bedroom',
    name: 'Bedroom',
    description: 'Cozy bedroom setting',
    setting: 'in a cozy, well-decorated bedroom, sitting on the bed',
    lighting: 'Soft natural light from nearby window, warm and inviting atmosphere',
    colorPalette: 'warm neutral bedroom tones with soft textures',
    backgroundSounds: 'Quiet room ambience, faint distant sounds',
    icon: '🛏️',
  },
  {
    id: 'bathroom-mirror',
    name: 'Bathroom Mirror',
    description: 'Bathroom vanity - great for skincare/beauty',
    setting: 'in a modern bathroom, standing at the vanity mirror',
    lighting: 'Bright direct bathroom vanity lighting from front, creating even flat illumination across face with minimal shadows, slight catch lights in eyes',
    colorPalette: 'neutral cool-to-warm bathroom lighting with white/cream tile reflections',
    backgroundSounds: 'Quiet bathroom acoustics with slight reverb',
    icon: '🪞',
  },
  {
    id: 'kitchen',
    name: 'Home Kitchen',
    description: 'Bright home kitchen setting',
    setting: 'in a cozy, well-lit home kitchen, sitting at the kitchen table',
    lighting: 'Bright soft natural light from a nearby window, warm and inviting',
    colorPalette: 'neutral warm daylight palette with kitchen elements',
    backgroundSounds: 'Gentle home ambience, faint sound of birds outside',
    icon: '🍳',
  },
  {
    id: 'living-room',
    name: 'Living Room',
    description: 'Comfortable living room couch',
    setting: 'in a cozy, well-lit home living room, sitting on a comfortable couch',
    lighting: 'Soft golden hour lighting streaming through windows, warm and comforting',
    colorPalette: 'warm neutral living room tones',
    backgroundSounds: 'Quiet home ambience, soft distant sounds',
    icon: '🛋️',
  },
  {
    id: 'office-desk',
    name: 'Home Office',
    description: 'Professional home office setting',
    setting: 'in a clean modern home office, sitting at a desk',
    lighting: 'Bright natural daylight from window, professional and clean',
    colorPalette: 'neutral professional office palette with beiges, whites',
    backgroundSounds: 'Quiet office ambience, faint keyboard clicks',
    icon: '💼',
  },
  {
    id: 'outdoor-street',
    name: 'City Street',
    description: 'Walking on a busy street',
    setting: 'on a bustling, wide pedestrian street in a city',
    lighting: 'Bright natural daylight, dynamic urban lighting',
    colorPalette: 'natural urban tones with varied background colors',
    backgroundSounds: 'City ambience, distant traffic, people walking',
    icon: '🏙️',
  },
  {
    id: 'coffee-shop',
    name: 'Coffee Shop',
    description: 'Casual coffee shop setting',
    setting: 'in a cozy coffee shop, sitting at a small table',
    lighting: 'Warm indoor lighting mixed with natural window light',
    colorPalette: 'warm coffee shop tones, browns and creams',
    backgroundSounds: 'Muffled café chatter, coffee machine sounds, soft background music',
    icon: '☕',
  },
  {
    id: 'gym',
    name: 'Gym/Fitness',
    description: 'Workout/gym setting',
    setting: 'in a modern gym, standing near workout equipment',
    lighting: 'Bright overhead gym lighting, energetic atmosphere',
    colorPalette: 'neutral gym tones with equipment colors',
    backgroundSounds: 'Gym ambience, distant clanking weights, motivational energy',
    icon: '💪',
  },
  {
    id: 'custom',
    name: 'Custom Location',
    description: 'Define your own location',
    setting: '',
    lighting: '',
    colorPalette: '',
    backgroundSounds: '',
    icon: '📍',
  },
];

// TONE/DELIVERY TEMPLATES
export const TONE_TEMPLATES: ToneTemplate[] = [
  {
    id: 'excited-discovery',
    name: 'Excited Discovery',
    description: 'Just discovered something amazing',
    emotionalBaseline: 'genuinely excited and eager to share, can\'t believe this actually worked',
    deliveryStyle: 'enthusiastic but authentic, slightly breathless with excitement',
    postureMannerisms: 'leaning in toward camera, animated hand gestures, wide eyes, genuine smiles',
    icon: '🤩',
  },
  {
    id: 'sincere-recommendation',
    name: 'Sincere Recommendation',
    description: 'Honestly recommending something that helped',
    emotionalBaseline: 'earnest and vulnerable yet conversational, genuinely wanting to help others',
    deliveryStyle: 'calm and sincere, like sharing a secret with a friend',
    postureMannerisms: 'relaxed casual posture, occasional thoughtful pauses, direct eye contact',
    icon: '💝',
  },
  {
    id: 'casual-review',
    name: 'Casual Review',
    description: 'Laid-back product review',
    emotionalBaseline: 'relaxed and conversational, sharing honest thoughts',
    deliveryStyle: 'natural and unscripted feeling, with filler words and natural pauses',
    postureMannerisms: 'comfortable relaxed posture, casual hand movements, authentic reactions',
    icon: '😊',
  },
  {
    id: 'storytelling',
    name: 'Story Time',
    description: 'Sharing a personal experience',
    emotionalBaseline: 'reflective and engaging, drawing the viewer into the story',
    deliveryStyle: 'narrative and immersive, building tension and payoff',
    postureMannerisms: 'expressive gestures matching the story, varied facial expressions',
    icon: '📖',
  },
  {
    id: 'urgent-important',
    name: 'Urgent/Important',
    description: 'This is important and you need to hear it',
    emotionalBaseline: 'serious and concerned, genuinely wanting to warn or inform',
    deliveryStyle: 'direct and impactful, with emphasis on key points',
    postureMannerisms: 'leaning forward, intense eye contact, deliberate hand gestures',
    icon: '⚠️',
  },
  {
    id: 'friendly-advice',
    name: 'Friendly Advice',
    description: 'Like talking to a trusted friend',
    emotionalBaseline: 'warm and supportive, like giving advice to a close friend',
    deliveryStyle: 'conversational and relatable, with empathetic understanding',
    postureMannerisms: 'open body language, nodding, warm genuine smiles',
    icon: '🤝',
  },
  {
    id: 'professional-expert',
    name: 'Professional Expert',
    description: 'Authoritative and knowledgeable',
    emotionalBaseline: 'confident and trustworthy, backed by expertise',
    deliveryStyle: 'clear and articulate, professional but accessible',
    postureMannerisms: 'confident upright posture, measured gestures, steady gaze',
    icon: '🎓',
  },
  {
    id: 'custom',
    name: 'Custom Tone',
    description: 'Define your own delivery style',
    emotionalBaseline: '',
    deliveryStyle: '',
    postureMannerisms: '',
    icon: '🎭',
  },
];

// OUTFIT TEMPLATES
export const OUTFIT_TEMPLATES: OutfitTemplate[] = [
  {
    id: 'casual-cozy',
    name: 'Casual Cozy',
    description: 'Comfortable everyday wear',
    clothing: 'a comfortable oversized sweater or hoodie in neutral tones',
    accessories: 'minimal or no accessories, natural look',
  },
  {
    id: 'athleisure',
    name: 'Athleisure',
    description: 'Sporty casual look',
    clothing: 'fitted athletic wear, tank top or sports bra with leggings',
    accessories: 'hair tied back, minimal jewelry',
  },
  {
    id: 'smart-casual',
    name: 'Smart Casual',
    description: 'Put-together everyday look',
    clothing: 'a nice blouse or button-up shirt, well-fitted',
    accessories: 'simple elegant jewelry, watch',
  },
  {
    id: 'professional',
    name: 'Professional',
    description: 'Business appropriate',
    clothing: 'professional blazer or dress shirt, polished look',
    accessories: 'professional watch, subtle jewelry',
  },
  {
    id: 'summer-casual',
    name: 'Summer Casual',
    description: 'Light warm-weather wear',
    clothing: 'light sundress or casual summer top',
    accessories: 'sunglasses on head, simple necklace',
  },
  {
    id: 'cozy-home',
    name: 'Cozy Home',
    description: 'Comfortable home wear',
    clothing: 'soft knitted cardigan over a simple blouse',
    accessories: 'reading glasses, minimal jewelry',
  },
  {
    id: 'streetwear',
    name: 'Streetwear',
    description: 'Trendy urban style',
    clothing: 'trendy graphic tee or crop top with stylish jacket',
    accessories: 'chain necklace, trendy earrings',
  },
  {
    id: 'custom',
    name: 'Custom Outfit',
    description: 'Define your own outfit',
    clothing: '',
    accessories: '',
  },
];

// CINEMATOGRAPHY PRESETS
export const CINEMATOGRAPHY_PRESETS: CinematographyPreset[] = [
  {
    id: 'classic-selfie',
    name: 'Classic Selfie',
    description: 'Standard selfie-style framing',
    cameraShot: 'Medium close-up from slightly below eye level, centered framing with slight headroom',
    lensAndDof: 'IPHONE 15 PRO front camera (~24mm equivalent), deep depth of field keeping background visible',
    cameraMotion: 'Subtle handheld sway and jitter consistent with a selfie grip, natural micro-movements',
    frameRate: '30 fps',
  },
  {
    id: 'intimate-closeup',
    name: 'Intimate Close-up',
    description: 'Closer framing for personal moments',
    cameraShot: 'Close-up from eye level, face fills most of frame',
    lensAndDof: 'IPHONE 15 PRO front camera (~24mm equivalent), slight background softness',
    cameraMotion: 'Very subtle movement, more stable intimate feel',
    frameRate: '30 fps',
  },
  {
    id: 'dynamic-handheld',
    name: 'Dynamic Handheld',
    description: 'More movement and energy',
    cameraShot: 'Medium shot with more body visible, slightly off-center',
    lensAndDof: 'IPHONE 15 PRO front camera (~24mm equivalent), deep focus',
    cameraMotion: 'More pronounced handheld movement, natural phone adjustments',
    frameRate: '30 fps',
  },
  {
    id: 'stable-professional',
    name: 'Stable Professional',
    description: 'More polished, less shaky',
    cameraShot: 'Medium close-up, well-composed centered framing',
    lensAndDof: 'IPHONE 15 PRO front camera (~24mm equivalent), clean focus',
    cameraMotion: 'Minimal movement, stable with only micro-jitters',
    frameRate: '30 fps',
  },
];

// DURATION OPTIONS
export const DURATION_OPTIONS = [
  { id: '5', label: '5 seconds', value: 5 },
  { id: '10', label: '10 seconds', value: 10 },
  { id: '15', label: '15 seconds', value: 15 },
  { id: '25', label: '25 seconds (storyboard)', value: 25 },
];

// PROMPT BUILDER FUNCTION
export function buildUGCPrompt(options: {
  character: CharacterTemplate;
  location: LocationTemplate;
  tone: ToneTemplate;
  outfit: OutfitTemplate;
  cinematography: CinematographyPreset;
  script: string;
  duration: number;
  customCharacter?: Partial<CharacterTemplate>;
  customLocation?: Partial<LocationTemplate>;
  customTone?: Partial<ToneTemplate>;
  customOutfit?: Partial<OutfitTemplate>;
}): string {
  const {
    character,
    location,
    tone,
    outfit,
    cinematography,
    script,
    duration,
    customCharacter,
    customLocation,
    customTone,
    customOutfit,
  } = options;

  // Merge custom values if provided
  const char = character.id === 'custom' ? { ...character, ...customCharacter } : character;
  const loc = location.id === 'custom' ? { ...location, ...customLocation } : location;
  const tn = tone.id === 'custom' ? { ...tone, ...customTone } : tone;
  const out = outfit.id === 'custom' ? { ...outfit, ...customOutfit } : outfit;

  const filename = `IMG_${Math.floor(1000 + Math.random() * 9000)}.MOV`;
  const pronoun = char.gender === 'female' ? 'She' : 'He';
  const pronounLower = char.gender === 'female' ? 'she' : 'he';
  const possessive = char.gender === 'female' ? 'her' : 'his';

  // Parse script into actions
  const scriptLines = script.split('\n').filter(line => line.trim());
  const actions = scriptLines.map((line, i) => {
    const gestures = [
      `${pronoun} takes a breath and says`,
      `${pronoun} leans slightly closer, ${possessive} expression becoming more sincere`,
      `${pronoun} nods gently and continues`,
      `${pronoun} gestures naturally with ${possessive} hand`,
      `${pronoun} pauses thoughtfully, then says`,
      `${pronoun} smiles warmly and explains`,
      `A slight laugh escapes as ${pronounLower} admits`,
      `${pronoun} looks directly at the camera`,
    ];
    const gesture = gestures[i % gestures.length];
    return `- ${gesture}: "${line.trim()}"`;
  }).join('\n');

  const prompt = `A casual, selfie-style IPHONE 15 PRO front-camera vertical video (9:16) filmed ${loc.setting}. Filename: "${filename}".

Character: A ${char.age} year old ${char.ethnicity} ${char.gender} with ${char.hairDetails}, ${char.eyeDetails}, ${char.facialFeatures}, ${char.skinTone}, ${char.build}, wearing ${out.clothing} with ${out.accessories}. ${possessive.charAt(0).toUpperCase() + possessive.slice(1)} demeanor is ${tn.emotionalBaseline}. ${char.voiceCharacteristics}.

${pronoun} ${loc.setting.includes('sitting') ? 'sits' : 'stands'} casually, holding ${possessive} phone at arm's length as ${pronounLower} speaks directly to the camera. ${possessive.charAt(0).toUpperCase() + possessive.slice(1)} tone is ${tn.deliveryStyle}. The atmosphere feels intimate and authentic — like ${pronounLower}'s sharing something real with a close friend.

Cinematography:
Camera Shot: ${cinematography.cameraShot}.
Lens & DOF: ${cinematography.lensAndDof}.
Camera Motion: ${cinematography.cameraMotion}.
Lighting: ${loc.lighting}.
Color & Grade: IPHONE 15 PRO HDR auto-tone; ${loc.colorPalette}; natural skin texture with visible pores; no filters applied.
Resolution & Aspect Ratio: 1080x1920, ${cinematography.frameRate}, vertical.
Filename: "${filename}" metadata simulation.

Actions:
${actions}

Audio & Ambience: IPHONE 15 PRO mic audio: crisp, clear voice with natural room acoustics. ${loc.backgroundSounds}. No music, no cuts; one continuous ${duration}-second take.

UGC Authenticity Keywords: smartphone selfie, handheld realism, ${loc.id}, natural lighting, influencer-style monologue, direct-to-camera, authentic recommendation, conversational delivery, raw unfiltered TikTok aesthetic, real voice, authentic performance, micro hand jitters, single continuous take, unedited.

Universal Quality Control Negatives: subtitles, captions, watermark, text overlays, words on screen, logo, branding, poor lighting, blurry footage, low resolution, artifacts, unwanted objects, inconsistent character appearance, audio sync issues, amateur quality, cartoon effects, unrealistic proportions, distorted hands, artificial lighting, oversaturation, compression noise, camera shake.`;

  return prompt;
}

// STORYBOARD BUILDER FOR 25s VIDEOS
export function buildStoryboardPrompt(options: {
  character: CharacterTemplate;
  location: LocationTemplate;
  tone: ToneTemplate;
  outfit: OutfitTemplate;
  cinematography: CinematographyPreset;
  scenes: Array<{ script: string; duration: 5 | 10 | 15 }>;
  customCharacter?: Partial<CharacterTemplate>;
  customLocation?: Partial<LocationTemplate>;
}): string {
  const { character, location, tone, outfit, cinematography, scenes, customCharacter, customLocation } = options;

  const char = character.id === 'custom' ? { ...character, ...customCharacter } : character;
  const loc = location.id === 'custom' ? { ...location, ...customLocation } : location;

  const filename = `IMG_${Math.floor(1000 + Math.random() * 9000)}.MOV`;
  const pronoun = char.gender === 'female' ? 'She' : 'He';
  const pronounLower = char.gender === 'female' ? 'she' : 'he';
  const possessive = char.gender === 'female' ? 'her' : 'his';

  let scenePrompts = '';
  
  scenes.forEach((scene, index) => {
    const scriptLines = scene.script.split('\n').filter(line => line.trim());
    const actions = scriptLines.map((line, i) => {
      const gestures = [
        `${pronoun} says naturally`,
        `${pronoun} leans in slightly`,
        `${pronoun} nods and continues`,
        `${pronoun} gestures with ${possessive} hand`,
      ];
      return `- ${gestures[i % gestures.length]}: "${line.trim()}"`;
    }).join('\n');

    scenePrompts += `
Scene ${index + 1} (${scene.duration}s):
${index > 0 ? `Continues seamlessly from Scene ${index}. Same character, same setting.` : ''}
Actions:
${actions}
`;
  });

  const basePrompt = `A casual, selfie-style IPHONE 15 PRO front-camera vertical video (9:16) filmed ${loc.setting}. Filename: "${filename}".

Character: A ${char.age} year old ${char.ethnicity} ${char.gender} with ${char.hairDetails}, ${char.eyeDetails}, ${char.facialFeatures}, ${char.skinTone}, ${char.build}, wearing ${outfit.clothing} with ${outfit.accessories}. ${char.voiceCharacteristics}.

${pronoun} ${loc.setting.includes('sitting') ? 'sits' : 'stands'} casually, holding ${possessive} phone speaking directly to camera. Tone is ${tone.deliveryStyle}. Atmosphere feels authentic and intimate.

Cinematography:
Camera Shot: ${cinematography.cameraShot}.
Lens & DOF: ${cinematography.lensAndDof}.
Camera Motion: ${cinematography.cameraMotion}.
Lighting: ${loc.lighting}.
Color & Grade: IPHONE 15 PRO HDR auto-tone; ${loc.colorPalette}; natural skin texture; no filters.
Resolution: 1080x1920, ${cinematography.frameRate}, vertical.

${scenePrompts}

Audio: IPHONE 15 PRO mic, clear voice. ${loc.backgroundSounds}. No music, continuous take.

UGC Keywords: smartphone selfie, handheld realism, authentic, raw TikTok aesthetic, real voice, single take.

Negatives: subtitles, watermark, text overlays, logo, blurry, artifacts, cartoon effects, distorted hands.`;

  return basePrompt;
}
