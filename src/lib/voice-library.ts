// ---------------------------------------------------------------------------
// Curated Voice Library — ElevenLabs + MiniMax preset voices with rich metadata
// Used by the workflow voice picker for browsing & selecting voices
// ---------------------------------------------------------------------------

export type VoiceProvider = 'elevenlabs' | 'minimax';

export interface VoiceLibraryEntry {
  id: string;           // Provider voice_id
  name: string;
  description: string;
  provider: VoiceProvider;
  previewUrl: string;   // Preview audio URL (empty string if none)
  gender: 'male' | 'female';
  age: 'young' | 'middle-aged' | 'old';
  accent: string;
  useCase: string[];
  language: string;
  category: 'premade' | 'cloned';
  tags: string[];
}

// ---------------------------------------------------------------------------
// ElevenLabs voices
// ---------------------------------------------------------------------------

const ELEVENLABS_VOICES: VoiceLibraryEntry[] = [
  // Female
  {
    id: '21m00Tcm4TlvDq8ikWAM',
    name: 'Rachel',
    description: 'Calm and composed American female voice. Great for narration, audiobooks, and professional content.',
    provider: 'elevenlabs',
    previewUrl: 'https://storage.googleapis.com/eleven-public-prod/premade/voices/21m00Tcm4TlvDq8ikWAM/df6788f9-5c96-470d-8312-aab3b3d8f50a.mp3',
    gender: 'female',
    age: 'middle-aged',
    accent: 'American',
    useCase: ['narration', 'audiobook', 'meditation'],
    language: 'English',
    category: 'premade',
    tags: ['Calm', 'Narration', 'American'],
  },
  {
    id: 'EXAVITQu4vr4xnSDxMaL',
    name: 'Sarah',
    description: 'Soft and gentle American female voice. Perfect for ASMR, meditation guides, and intimate storytelling.',
    provider: 'elevenlabs',
    previewUrl: 'https://storage.googleapis.com/eleven-public-prod/premade/voices/EXAVITQu4vr4xnSDxMaL/01a3e33c-6e99-4ee7-8543-ff2216a32186.mp3',
    gender: 'female',
    age: 'young',
    accent: 'American',
    useCase: ['asmr', 'meditation', 'storytelling'],
    language: 'English',
    category: 'premade',
    tags: ['Soft', 'ASMR', 'Young'],
  },
  {
    id: 'AZnzlk1XvdvUeBnXmlld',
    name: 'Domi',
    description: 'Confident and assertive American female voice. Ideal for ads, promos, and energetic social media content.',
    provider: 'elevenlabs',
    previewUrl: 'https://storage.googleapis.com/eleven-public-prod/premade/voices/AZnzlk1XvdvUeBnXmlld/508e12d0-a7f7-4d86-a0d3-f3884ff353ed.mp3',
    gender: 'female',
    age: 'young',
    accent: 'American',
    useCase: ['advertisement', 'social media', 'promo'],
    language: 'English',
    category: 'premade',
    tags: ['Confident', 'Ad', 'Energetic'],
  },
  {
    id: 'MF3mGyEYCl7XYWbV9V6O',
    name: 'Elli',
    description: 'Youthful and cheerful American female voice. Great for e-learning, tutorials, and friendly UGC.',
    provider: 'elevenlabs',
    previewUrl: 'https://storage.googleapis.com/eleven-public-prod/premade/voices/MF3mGyEYCl7XYWbV9V6O/d8ecadea-9e48-4e5d-868a-2ec3d7397861.mp3',
    gender: 'female',
    age: 'young',
    accent: 'American',
    useCase: ['e-learning', 'tutorial', 'ugc'],
    language: 'English',
    category: 'premade',
    tags: ['Cheerful', 'UGC', 'Young'],
  },
  {
    id: 'piTKgcLEGmPE4e6mEKli',
    name: 'Nicole',
    description: 'Whispery and intimate American female voice. Perfect for luxury brand ads and premium content.',
    provider: 'elevenlabs',
    previewUrl: 'https://storage.googleapis.com/eleven-public-prod/premade/voices/piTKgcLEGmPE4e6mEKli/c269a54a-e2bc-44d0-bb46-4ed2666d6340.mp3',
    gender: 'female',
    age: 'young',
    accent: 'American',
    useCase: ['luxury', 'advertisement', 'asmr'],
    language: 'English',
    category: 'premade',
    tags: ['Whisper', 'Luxury', 'Intimate'],
  },
  {
    id: 'jBpfuIE2acCO8z3wKNLl',
    name: 'Gigi',
    description: 'Animated and expressive female voice with youthful energy. Great for social media and entertainment.',
    provider: 'elevenlabs',
    previewUrl: 'https://storage.googleapis.com/eleven-public-prod/premade/voices/jBpfuIE2acCO8z3wKNLl/3a7e4339-78fa-404e-8d10-c3ef5587935b.mp3',
    gender: 'female',
    age: 'young',
    accent: 'American',
    useCase: ['social media', 'entertainment', 'ugc'],
    language: 'English',
    category: 'premade',
    tags: ['Animated', 'Social', 'Fun'],
  },
  {
    id: 'oWAxZDx7w5VEj9dCyTzz',
    name: 'Grace',
    description: 'Elegant and warm Southern American female voice. Ideal for storytelling and brand narratives.',
    provider: 'elevenlabs',
    previewUrl: 'https://storage.googleapis.com/eleven-public-prod/premade/voices/oWAxZDx7w5VEj9dCyTzz/84a36d1c-e182-41a8-8c55-dbdd15cd6e72.mp3',
    gender: 'female',
    age: 'middle-aged',
    accent: 'American (Southern)',
    useCase: ['narration', 'storytelling', 'brand'],
    language: 'English',
    category: 'premade',
    tags: ['Elegant', 'Southern', 'Warm'],
  },
  {
    id: 'z9fAnlkpzviPz146aGWa',
    name: 'Glinda',
    description: 'Bright and enchanting female voice with a magical quality. Perfect for children\'s content and fantasy.',
    provider: 'elevenlabs',
    previewUrl: 'https://storage.googleapis.com/eleven-public-prod/premade/voices/z9fAnlkpzviPz146aGWa/cbc60443-7b61-4ebb-b8e1-5c03237ea01d.mp3',
    gender: 'female',
    age: 'middle-aged',
    accent: 'American',
    useCase: ['children', 'fantasy', 'audiobook'],
    language: 'English',
    category: 'premade',
    tags: ['Enchanting', 'Fantasy', 'Bright'],
  },
  // Male
  {
    id: 'pNInz6obpgDQGcFmaJgB',
    name: 'Adam',
    description: 'Deep and authoritative American male voice. Perfect for documentaries, trailers, and professional narration.',
    provider: 'elevenlabs',
    previewUrl: 'https://storage.googleapis.com/eleven-public-prod/premade/voices/pNInz6obpgDQGcFmaJgB/38a69695-2ca9-4b9e-b9ec-f07ced494a58.mp3',
    gender: 'male',
    age: 'middle-aged',
    accent: 'American',
    useCase: ['documentary', 'trailer', 'narration'],
    language: 'English',
    category: 'premade',
    tags: ['Deep', 'Authoritative', 'Pro'],
  },
  {
    id: 'ErXwobaYiN019PkySvjV',
    name: 'Antoni',
    description: 'Well-rounded American male voice with a friendly tone. Ideal for podcasts, explainers, and conversational content.',
    provider: 'elevenlabs',
    previewUrl: 'https://storage.googleapis.com/eleven-public-prod/premade/voices/ErXwobaYiN019PkySvjV/ee9ac367-91ee-4a56-818a-2bd1a9dbe83a.mp3',
    gender: 'male',
    age: 'young',
    accent: 'American',
    useCase: ['podcast', 'conversational', 'explainer'],
    language: 'English',
    category: 'premade',
    tags: ['Friendly', 'Podcast', 'Versatile'],
  },
  {
    id: 'TxGEqnHWrfWFTfGW9XjX',
    name: 'Josh',
    description: 'Young and dynamic American male voice. Great for social media ads, UGC content, and energetic promos.',
    provider: 'elevenlabs',
    previewUrl: 'https://storage.googleapis.com/eleven-public-prod/premade/voices/TxGEqnHWrfWFTfGW9XjX/3ae2fc71-d5f9-4769-bb71-2a43633cd186.mp3',
    gender: 'male',
    age: 'young',
    accent: 'American',
    useCase: ['social media', 'ugc', 'advertisement'],
    language: 'English',
    category: 'premade',
    tags: ['Dynamic', 'UGC', 'Young'],
  },
  {
    id: 'VR6AewLTigWG4xSOukaG',
    name: 'Arnold',
    description: 'Crisp and clear American male voice with gravitas. Ideal for corporate, training, and instructional content.',
    provider: 'elevenlabs',
    previewUrl: 'https://storage.googleapis.com/eleven-public-prod/premade/voices/VR6AewLTigWG4xSOukaG/316050b7-c4e0-48de-acf9-a882bb7fc43b.mp3',
    gender: 'male',
    age: 'middle-aged',
    accent: 'American',
    useCase: ['corporate', 'training', 'e-learning'],
    language: 'English',
    category: 'premade',
    tags: ['Corporate', 'Clear', 'Professional'],
  },
  {
    id: 'yoZ06aMxZJJ28mfd3POQ',
    name: 'Sam',
    description: 'Raspy and distinctive American male voice. Perfect for edgy brand content and character roles.',
    provider: 'elevenlabs',
    previewUrl: 'https://storage.googleapis.com/eleven-public-prod/premade/voices/yoZ06aMxZJJ28mfd3POQ/ac9d1c91-92ce-4b20-8cc2-3187a7da49ec.mp3',
    gender: 'male',
    age: 'middle-aged',
    accent: 'American',
    useCase: ['brand', 'character', 'entertainment'],
    language: 'English',
    category: 'premade',
    tags: ['Raspy', 'Edgy', 'Character'],
  },
  {
    id: 'IKne3meq5aSn9XLyUdCD',
    name: 'Charlie',
    description: 'Casual and laid-back Australian male voice. Great for travel, lifestyle, and relaxed social media content.',
    provider: 'elevenlabs',
    previewUrl: 'https://storage.googleapis.com/eleven-public-prod/premade/voices/IKne3meq5aSn9XLyUdCD/102de6f2-22ed-43e0-a1f1-111fa75c5481.mp3',
    gender: 'male',
    age: 'young',
    accent: 'Australian',
    useCase: ['travel', 'lifestyle', 'social media'],
    language: 'English',
    category: 'premade',
    tags: ['Casual', 'Australian', 'Relaxed'],
  },
  {
    id: 'TX3LPaxmHKxFdv7VOQHJ',
    name: 'Liam',
    description: 'Warm and articulate British male voice. Ideal for luxury brands, audiobooks, and sophisticated narration.',
    provider: 'elevenlabs',
    previewUrl: 'https://storage.googleapis.com/eleven-public-prod/premade/voices/TX3LPaxmHKxFdv7VOQHJ/63148076-6363-42db-aea8-31424308b92c.mp3',
    gender: 'male',
    age: 'middle-aged',
    accent: 'British',
    useCase: ['luxury', 'audiobook', 'narration'],
    language: 'English',
    category: 'premade',
    tags: ['British', 'Warm', 'Luxury'],
  },
  {
    id: 'JBFqnCBsd6RMkjVDRZzb',
    name: 'George',
    description: 'Mature and distinguished British male voice. Perfect for documentaries and premium voiceovers.',
    provider: 'elevenlabs',
    previewUrl: 'https://storage.googleapis.com/eleven-public-prod/premade/voices/JBFqnCBsd6RMkjVDRZzb/365e8ae8-5364-4b07-9a3b-1bfb4a390248.mp3',
    gender: 'male',
    age: 'old',
    accent: 'British',
    useCase: ['documentary', 'premium', 'narration'],
    language: 'English',
    category: 'premade',
    tags: ['Distinguished', 'British', 'Mature'],
  },
];

// ---------------------------------------------------------------------------
// MiniMax voices — speech-2.8 preset voices
// These use descriptive voice_id strings directly with the MiniMax T2A API
// ---------------------------------------------------------------------------

const MINIMAX_VOICES: VoiceLibraryEntry[] = [
  // Female
  {
    id: 'Wise_Woman',
    name: 'Wise Woman',
    description: 'Professional and authoritative feminine voice. Great for narration, business content, and educational material.',
    provider: 'minimax',
    previewUrl: '',
    gender: 'female',
    age: 'middle-aged',
    accent: 'Neutral',
    useCase: ['narration', 'corporate', 'e-learning'],
    language: 'English',
    category: 'premade',
    tags: ['Professional', 'Authoritative', 'Clear'],
  },
  {
    id: 'Calm_Woman',
    name: 'Calm Woman',
    description: 'Soothing and relaxed feminine voice. Perfect for meditation, ASMR, and wellness content.',
    provider: 'minimax',
    previewUrl: '',
    gender: 'female',
    age: 'middle-aged',
    accent: 'Neutral',
    useCase: ['meditation', 'asmr', 'wellness'],
    language: 'English',
    category: 'premade',
    tags: ['Soothing', 'Relaxed', 'Calm'],
  },
  {
    id: 'Lively_Girl',
    name: 'Lively Girl',
    description: 'Energetic and upbeat younger feminine voice. Great for social media, UGC, and fun content.',
    provider: 'minimax',
    previewUrl: '',
    gender: 'female',
    age: 'young',
    accent: 'Neutral',
    useCase: ['social media', 'ugc', 'entertainment'],
    language: 'English',
    category: 'premade',
    tags: ['Energetic', 'Upbeat', 'Fun'],
  },
  {
    id: 'Inspirational_Girl',
    name: 'Inspirational Girl',
    description: 'Motivational and energetic younger feminine voice. Ideal for promos, ads, and inspirational content.',
    provider: 'minimax',
    previewUrl: '',
    gender: 'female',
    age: 'young',
    accent: 'Neutral',
    useCase: ['advertisement', 'promo', 'motivation'],
    language: 'English',
    category: 'premade',
    tags: ['Motivational', 'Energetic', 'Inspiring'],
  },
  {
    id: 'Lovely_Girl',
    name: 'Lovely Girl',
    description: 'Warm and pleasant younger feminine voice. Perfect for storytelling, lifestyle, and friendly content.',
    provider: 'minimax',
    previewUrl: '',
    gender: 'female',
    age: 'young',
    accent: 'Neutral',
    useCase: ['storytelling', 'lifestyle', 'conversational'],
    language: 'English',
    category: 'premade',
    tags: ['Warm', 'Pleasant', 'Friendly'],
  },
  {
    id: 'Sweet_Girl_2',
    name: 'Sweet Girl',
    description: 'Gentle and warm younger feminine voice. Great for beauty, wellness, and soft-sell content.',
    provider: 'minimax',
    previewUrl: '',
    gender: 'female',
    age: 'young',
    accent: 'Neutral',
    useCase: ['lifestyle', 'wellness', 'brand'],
    language: 'English',
    category: 'premade',
    tags: ['Gentle', 'Sweet', 'Soft'],
  },
  {
    id: 'Exuberant_Girl',
    name: 'Exuberant Girl',
    description: 'Enthusiastic and spirited younger feminine voice. Perfect for hype content and energetic ads.',
    provider: 'minimax',
    previewUrl: '',
    gender: 'female',
    age: 'young',
    accent: 'Neutral',
    useCase: ['advertisement', 'social media', 'entertainment'],
    language: 'English',
    category: 'premade',
    tags: ['Enthusiastic', 'Spirited', 'Hype'],
  },
  {
    id: 'Abbess',
    name: 'Abbess',
    description: 'Dignified and formal feminine voice. Ideal for luxury brands, premium narration, and elegant content.',
    provider: 'minimax',
    previewUrl: '',
    gender: 'female',
    age: 'middle-aged',
    accent: 'Neutral',
    useCase: ['luxury', 'narration', 'premium'],
    language: 'English',
    category: 'premade',
    tags: ['Dignified', 'Formal', 'Elegant'],
  },
  {
    id: 'English_Graceful_Lady',
    name: 'Graceful Lady',
    description: 'Graceful English-speaking feminine voice. Perfect for brand storytelling and sophisticated content.',
    provider: 'minimax',
    previewUrl: '',
    gender: 'female',
    age: 'middle-aged',
    accent: 'English',
    useCase: ['brand', 'storytelling', 'luxury'],
    language: 'English',
    category: 'premade',
    tags: ['Graceful', 'Sophisticated', 'English'],
  },
  {
    id: 'English_radiant_girl',
    name: 'Radiant Girl',
    description: 'Bright and radiant English-speaking younger feminine voice. Great for upbeat ads and social content.',
    provider: 'minimax',
    previewUrl: '',
    gender: 'female',
    age: 'young',
    accent: 'English',
    useCase: ['advertisement', 'social media', 'ugc'],
    language: 'English',
    category: 'premade',
    tags: ['Bright', 'Radiant', 'Upbeat'],
  },
  // Male
  {
    id: 'Deep_Voice_Man',
    name: 'Deep Voice Man',
    description: 'Bass-toned and authoritative masculine voice. Great for trailers, documentaries, and powerful narration.',
    provider: 'minimax',
    previewUrl: '',
    gender: 'male',
    age: 'middle-aged',
    accent: 'Neutral',
    useCase: ['trailer', 'documentary', 'narration'],
    language: 'English',
    category: 'premade',
    tags: ['Deep', 'Bass', 'Powerful'],
  },
  {
    id: 'Casual_Guy',
    name: 'Casual Guy',
    description: 'Informal and laid-back masculine voice. Perfect for podcasts, social media, and conversational content.',
    provider: 'minimax',
    previewUrl: '',
    gender: 'male',
    age: 'young',
    accent: 'Neutral',
    useCase: ['podcast', 'social media', 'conversational'],
    language: 'English',
    category: 'premade',
    tags: ['Casual', 'Laid-back', 'Chill'],
  },
  {
    id: 'Patient_Man',
    name: 'Patient Man',
    description: 'Measured and understanding masculine voice. Ideal for tutorials, e-learning, and instructional content.',
    provider: 'minimax',
    previewUrl: '',
    gender: 'male',
    age: 'middle-aged',
    accent: 'Neutral',
    useCase: ['tutorial', 'e-learning', 'training'],
    language: 'English',
    category: 'premade',
    tags: ['Patient', 'Clear', 'Instructional'],
  },
  {
    id: 'Determined_Man',
    name: 'Determined Man',
    description: 'Resolute and focused masculine voice. Great for motivational content, ads, and call-to-action narration.',
    provider: 'minimax',
    previewUrl: '',
    gender: 'male',
    age: 'middle-aged',
    accent: 'Neutral',
    useCase: ['motivation', 'advertisement', 'promo'],
    language: 'English',
    category: 'premade',
    tags: ['Determined', 'Focused', 'Strong'],
  },
  {
    id: 'Young_Knight',
    name: 'Young Knight',
    description: 'Youthful and adventurous masculine voice. Perfect for gaming, storytelling, and character-driven content.',
    provider: 'minimax',
    previewUrl: '',
    gender: 'male',
    age: 'young',
    accent: 'Neutral',
    useCase: ['entertainment', 'character', 'storytelling'],
    language: 'English',
    category: 'premade',
    tags: ['Youthful', 'Adventurous', 'Bold'],
  },
  {
    id: 'Decent_Boy',
    name: 'Decent Boy',
    description: 'Respectful and sincere younger masculine voice. Great for UGC, testimonials, and authentic content.',
    provider: 'minimax',
    previewUrl: '',
    gender: 'male',
    age: 'young',
    accent: 'Neutral',
    useCase: ['ugc', 'testimonial', 'conversational'],
    language: 'English',
    category: 'premade',
    tags: ['Sincere', 'Respectful', 'Authentic'],
  },
  {
    id: 'Elegant_Man',
    name: 'Elegant Man',
    description: 'Refined and sophisticated masculine voice. Ideal for luxury brands, premium content, and audiobooks.',
    provider: 'minimax',
    previewUrl: '',
    gender: 'male',
    age: 'middle-aged',
    accent: 'Neutral',
    useCase: ['luxury', 'premium', 'audiobook'],
    language: 'English',
    category: 'premade',
    tags: ['Refined', 'Sophisticated', 'Premium'],
  },
  {
    id: 'Imposing_Manner',
    name: 'Imposing Manner',
    description: 'Commanding and authoritative presence. Perfect for trailers, dramatic narration, and bold announcements.',
    provider: 'minimax',
    previewUrl: '',
    gender: 'male',
    age: 'middle-aged',
    accent: 'Neutral',
    useCase: ['trailer', 'narration', 'announcement'],
    language: 'English',
    category: 'premade',
    tags: ['Commanding', 'Bold', 'Dramatic'],
  },
  {
    id: 'Friendly_Person',
    name: 'Friendly Person',
    description: 'Approachable and conversational voice. Great for explainers, tutorials, and friendly brand content.',
    provider: 'minimax',
    previewUrl: '',
    gender: 'male',
    age: 'young',
    accent: 'Neutral',
    useCase: ['explainer', 'tutorial', 'brand'],
    language: 'English',
    category: 'premade',
    tags: ['Friendly', 'Approachable', 'Warm'],
  },
  {
    id: 'English_Insightful_Speaker',
    name: 'Insightful Speaker',
    description: 'Articulate English-speaking voice with depth. Ideal for thought leadership, podcasts, and analysis content.',
    provider: 'minimax',
    previewUrl: '',
    gender: 'male',
    age: 'middle-aged',
    accent: 'English',
    useCase: ['podcast', 'documentary', 'narration'],
    language: 'English',
    category: 'premade',
    tags: ['Insightful', 'Articulate', 'English'],
  },
  {
    id: 'English_Persuasive_Man',
    name: 'Persuasive Man',
    description: 'Convincing English-speaking masculine voice. Perfect for sales, ads, and persuasive content.',
    provider: 'minimax',
    previewUrl: '',
    gender: 'male',
    age: 'middle-aged',
    accent: 'English',
    useCase: ['advertisement', 'promo', 'brand'],
    language: 'English',
    category: 'premade',
    tags: ['Persuasive', 'Convincing', 'English'],
  },
];

// ---------------------------------------------------------------------------
// Combined library
// ---------------------------------------------------------------------------

export const VOICE_LIBRARY: VoiceLibraryEntry[] = [
  ...ELEVENLABS_VOICES,
  ...MINIMAX_VOICES,
];

// ---------------------------------------------------------------------------
// Filter / search helpers
// ---------------------------------------------------------------------------

export type VoiceGenderFilter = 'all' | 'male' | 'female';
export type VoiceAgeFilter = 'all' | 'young' | 'middle-aged' | 'old';
export type VoiceProviderFilter = 'all' | VoiceProvider;
export type VoiceUseCaseFilter = string;

/** All unique use-cases across the library */
export function getAvailableUseCases(): string[] {
  const all = new Set<string>();
  VOICE_LIBRARY.forEach((v) => v.useCase.forEach((u) => all.add(u)));
  return Array.from(all).sort();
}

/** All unique accents */
export function getAvailableAccents(): string[] {
  const all = new Set<string>();
  VOICE_LIBRARY.forEach((v) => all.add(v.accent));
  return Array.from(all).sort();
}

/** Filter voices */
export function filterVoices(opts: {
  search?: string;
  gender?: VoiceGenderFilter;
  age?: VoiceAgeFilter;
  provider?: VoiceProviderFilter;
  useCase?: string;
  accent?: string;
}): VoiceLibraryEntry[] {
  let results = [...VOICE_LIBRARY];

  if (opts.provider && opts.provider !== 'all') {
    results = results.filter((v) => v.provider === opts.provider);
  }

  if (opts.search) {
    const q = opts.search.toLowerCase();
    results = results.filter(
      (v) =>
        v.name.toLowerCase().includes(q) ||
        v.description.toLowerCase().includes(q) ||
        v.tags.some((t) => t.toLowerCase().includes(q)) ||
        v.accent.toLowerCase().includes(q),
    );
  }

  if (opts.gender && opts.gender !== 'all') {
    results = results.filter((v) => v.gender === opts.gender);
  }

  if (opts.age && opts.age !== 'all') {
    results = results.filter((v) => v.age === opts.age);
  }

  if (opts.useCase) {
    results = results.filter((v) => v.useCase.includes(opts.useCase!));
  }

  if (opts.accent) {
    results = results.filter((v) => v.accent === opts.accent);
  }

  return results;
}
