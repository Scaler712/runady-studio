// Influencer/Avatar profiles for video generation
// Default avatars are generated placeholders (initials on a gradient), never
// photos of real people. Upload or generate your own character images.

export interface CharacterDescription {
  physicalAppearance: string;
  clothing: string;
  demeanor: string;
  voiceDescription: string;
}

export interface SceneDescription {
  setting: string;
  lighting: string;
  atmosphere: string;
}

export interface Influencer {
  id: string;
  name: string;
  imageUrl: string;
  characterDescription: CharacterDescription;
  defaultScene: SceneDescription;
  styleKeywords: string[];
  // For video model character prompts
  characterPrompt?: string;
}

const PLACEHOLDER_GRADIENTS: [string, string][] = [
  ['#C15F3C', '#3B1F14'],
  ['#7FD1C0', '#0E2320'],
  ['#8FA8FF', '#151A2C'],
  ['#E8A87C', '#201326'],
  ['#D9C58B', '#1F1B10'],
  ['#E08E8E', '#240F12'],
];

/** Inline SVG placeholder: initials on a gradient. No external image, no real face. */
export function placeholderAvatar(name: string, index = 0): string {
  const [from, to] = PLACEHOLDER_GRADIENTS[index % PLACEHOLDER_GRADIENTS.length];
  const initials = name.trim().slice(0, 2).toUpperCase();
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 400 400">` +
    `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs>` +
    `<rect width="400" height="400" fill="url(#g)"/>` +
    `<text x="50%" y="50%" dy=".35em" text-anchor="middle" font-family="system-ui, sans-serif" font-size="150" font-weight="600" fill="#ffffff" fill-opacity="0.9">${initials}</text>` +
    `</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export const INFLUENCERS: Influencer[] = [
  {
    id: 'sarah',
    name: 'Sarah',
    imageUrl: placeholderAvatar('Sarah', 0),
    characterDescription: {
      physicalAppearance: 'Young woman in her mid-20s with long brown wavy hair, warm brown eyes, natural glowing skin, friendly smile',
      clothing: 'Casual chic style, cream knit sweater, gold necklace, natural makeup',
      demeanor: 'Warm, approachable, genuine enthusiasm, relatable girl-next-door energy',
      voiceDescription: 'Friendly conversational tone, natural cadence, authentic and engaging',
    },
    defaultScene: {
      setting: 'Cozy modern living room with soft neutral tones',
      lighting: 'Soft natural window light, warm and inviting',
      atmosphere: 'Comfortable, authentic, lifestyle content aesthetic',
    },
    styleKeywords: ['authentic', 'relatable', 'warm', 'lifestyle', 'friendly'],
    characterPrompt: 'Young woman mid-20s, long brown wavy hair, warm brown eyes, friendly smile, cream sweater, natural makeup, approachable influencer aesthetic',
  },
  {
    id: 'emma',
    name: 'Emma',
    imageUrl: placeholderAvatar('Emma', 1),
    characterDescription: {
      physicalAppearance: 'Energetic woman late 20s, auburn/reddish hair, bright green eyes, radiant complexion, infectious smile',
      clothing: 'Trendy casual, white blouse, minimal jewelry, put-together look',
      demeanor: 'Bubbly, high-energy, enthusiastic, engaging presenter',
      voiceDescription: 'Upbeat energetic delivery, genuine excitement, captivating presence',
    },
    defaultScene: {
      setting: 'Bright modern apartment with plants and natural elements',
      lighting: 'Bright natural daylight, airy and fresh feel',
      atmosphere: 'Vibrant, positive, social media influencer vibe',
    },
    styleKeywords: ['energetic', 'vibrant', 'trendy', 'engaging', 'positive'],
    characterPrompt: 'Woman late 20s, auburn wavy hair, bright green eyes, radiant smile, white blouse, energetic social media influencer aesthetic',
  },
  {
    id: 'lily',
    name: 'Lily',
    imageUrl: placeholderAvatar('Lily', 2),
    characterDescription: {
      physicalAppearance: 'Stylish woman early 20s, straight dark hair, striking features, model-like bone structure, confident gaze',
      clothing: 'Fashion-forward, black turtleneck, gold earrings, sophisticated minimalist',
      demeanor: 'Confident, poised, cool sophistication, editorial presence',
      voiceDescription: 'Clear articulate speech, confident delivery, slightly editorial tone',
    },
    defaultScene: {
      setting: 'Minimalist urban loft with concrete and clean lines',
      lighting: 'Professional soft lighting with subtle contrast',
      atmosphere: 'High-fashion, editorial, aspirational content',
    },
    styleKeywords: ['stylish', 'sophisticated', 'confident', 'fashion', 'editorial'],
    characterPrompt: 'Young woman early 20s, straight dark hair, striking features, confident expression, black turtleneck, fashion influencer editorial aesthetic',
  },
  {
    id: 'jake',
    name: 'Jake',
    imageUrl: placeholderAvatar('Jake', 3),
    characterDescription: {
      physicalAppearance: 'Athletic man late 20s, short brown hair, friendly face, light stubble, genuine smile, fit build',
      clothing: 'Casual outdoor style, henley shirt, natural earth tones',
      demeanor: 'Relaxed, authentic, down-to-earth, adventurous spirit',
      voiceDescription: 'Natural friendly voice, conversational like talking to a buddy',
    },
    defaultScene: {
      setting: 'Outdoor setting, nature backdrop, golden hour light',
      lighting: 'Natural golden hour lighting, warm tones',
      atmosphere: 'Active lifestyle, adventure, authentic outdoor content',
    },
    styleKeywords: ['authentic', 'outdoorsy', 'friendly', 'active', 'genuine'],
    characterPrompt: 'Athletic man late 20s, short brown hair, light stubble, friendly smile, henley shirt, outdoor adventure lifestyle aesthetic',
  },
  {
    id: 'marcus',
    name: 'Marcus',
    imageUrl: placeholderAvatar('Marcus', 4),
    characterDescription: {
      physicalAppearance: 'Professional man early 30s, clean-cut, warm brown skin, neat beard, confident yet approachable',
      clothing: 'Smart casual, navy button-up, clean professional look',
      demeanor: 'Knowledgeable, trustworthy, expert reviewer energy',
      voiceDescription: 'Clear authoritative voice, informative yet friendly delivery',
    },
    defaultScene: {
      setting: 'Modern home office with tech setup, clean desk',
      lighting: 'Professional ring light, well-lit face',
      atmosphere: 'Tech review, expert recommendation, professional content',
    },
    styleKeywords: ['professional', 'trustworthy', 'expert', 'tech', 'informative'],
    characterPrompt: 'Professional man early 30s, clean-cut, neat beard, confident smile, navy button-up shirt, tech reviewer expert aesthetic',
  },
  {
    id: 'alex',
    name: 'Alex',
    imageUrl: placeholderAvatar('Alex', 5),
    characterDescription: {
      physicalAppearance: 'Young man mid-20s, stylish messy hair, bright eyes, youthful energy, charismatic smile',
      clothing: 'Trendy streetwear, graphic tee, modern casual',
      demeanor: 'Charismatic, relatable, Gen-Z energy, viral content creator vibe',
      voiceDescription: 'Casual upbeat speech, trendy language, engaging storyteller',
    },
    defaultScene: {
      setting: 'Urban environment, street style backdrop, modern city',
      lighting: 'Natural city lighting, dynamic feel',
      atmosphere: 'TikTok creator, viral content, youth culture',
    },
    styleKeywords: ['trendy', 'charismatic', 'youthful', 'viral', 'streetwear'],
    characterPrompt: 'Young man mid-20s, stylish messy hair, charismatic smile, graphic tee, trendy streetwear, Gen-Z content creator aesthetic',
  },
];

export function getInfluencerById(id: string): Influencer | undefined {
  return INFLUENCERS.find((influencer) => influencer.id === id);
}

export function getAllInfluencers(): Influencer[] {
  return INFLUENCERS;
}

export function getInfluencers(): Influencer[] {
  return INFLUENCERS;
}
