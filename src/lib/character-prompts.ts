// Character prompt templates for AI avatar generation
// Inspired by GPTMarket.io influencer prompts

export interface PromptTemplate {
  id: string;
  name: string;
  description: string;
  prompt: string;
  category: CharacterCategory;
  tags: string[];
  thumbnail?: string;
}

export type CharacterCategory = 
  | 'lifestyle'
  | 'professional'
  | 'travel'
  | 'fitness'
  | 'fashion'
  | 'tech'
  | 'beauty'
  | 'food'
  | 'stylized';

export interface PromptVariable {
  key: string;
  label: string;
  options: string[];
  default: string;
}

export const PROMPT_VARIABLES: Record<string, PromptVariable> = {
  age: {
    key: 'age',
    label: 'Age Range',
    options: ['20-25', '25-30', '30-35', '35-40', '40-50'],
    default: '25-30',
  },
  ethnicity: {
    key: 'ethnicity',
    label: 'Appearance',
    options: [
      'European',
      'East Asian',
      'South Asian',
      'African American',
      'Latina/Latino',
      'Middle Eastern',
      'Mixed heritage',
    ],
    default: 'European',
  },
  gender: {
    key: 'gender',
    label: 'Gender',
    options: ['female', 'male'],
    default: 'female',
  },
  hairColor: {
    key: 'hairColor',
    label: 'Hair Color',
    options: ['blonde', 'brunette', 'black', 'auburn', 'red', 'platinum', 'ombre'],
    default: 'brunette',
  },
  hairStyle: {
    key: 'hairStyle',
    label: 'Hair Style',
    options: ['long straight', 'long wavy', 'shoulder length', 'short bob', 'curly', 'ponytail', 'messy bun'],
    default: 'long wavy',
  },
  outfit: {
    key: 'outfit',
    label: 'Outfit Style',
    options: [
      'casual chic',
      'business casual',
      'athleisure',
      'summer dress',
      'smart casual',
      'streetwear',
      'elegant',
    ],
    default: 'casual chic',
  },
  setting: {
    key: 'setting',
    label: 'Setting',
    options: [
      'modern apartment',
      'cozy bedroom',
      'luxury hotel',
      'outdoor cafe',
      'beach',
      'city rooftop',
      'studio background',
      'office space',
    ],
    default: 'modern apartment',
  },
  lighting: {
    key: 'lighting',
    label: 'Lighting',
    options: [
      'golden hour',
      'soft natural daylight',
      'studio lighting',
      'warm indoor',
      'bright sunlight',
      'blue hour',
      'ring light',
    ],
    default: 'soft natural daylight',
  },
  expression: {
    key: 'expression',
    label: 'Expression',
    options: [
      'friendly smile',
      'confident',
      'approachable',
      'professional',
      'playful',
      'serious',
      'warm and inviting',
    ],
    default: 'friendly smile',
  },
};

export const PROMPT_TEMPLATES: PromptTemplate[] = [
  // LIFESTYLE
  {
    id: 'lifestyle-golden-hour',
    name: 'Golden Hour Glamour',
    description: 'Sun-kissed lifestyle portrait with warm golden lighting',
    category: 'lifestyle',
    tags: ['golden-hour', 'glamour', 'warm'],
    prompt: `Photorealistic portrait of a confident {age} year old {ethnicity} {gender} lifestyle influencer. {hairColor} {hairStyle} hair, {expression} expression. Wearing {outfit} outfit. Shot in {setting} with beautiful golden hour lighting streaming through windows. Natural makeup, warm skin tones. High-end smartphone camera quality, shallow depth of field. Instagram influencer aesthetic, candid yet polished.`,
  },
  {
    id: 'lifestyle-mirror-selfie',
    name: 'Mirror Selfie Casual',
    description: 'Casual mirror selfie in a cozy interior',
    category: 'lifestyle',
    tags: ['mirror-selfie', 'casual', 'interior'],
    prompt: `Photorealistic mirror selfie of a {age} year old {ethnicity} {gender} content creator in a stylish {setting}. {hairColor} {hairStyle} hair, {expression}. Wearing {outfit}. {lighting} from large windows. Phone visible in hand, natural pose. Realistic skin texture, subtle makeup. Social media influencer style, authentic and relatable.`,
  },
  {
    id: 'lifestyle-cozy-indoor',
    name: 'Cozy Indoor Vibes',
    description: 'Warm, inviting indoor lifestyle portrait',
    category: 'lifestyle',
    tags: ['cozy', 'indoor', 'warm'],
    prompt: `Ultra-photorealistic portrait of a {age} year old {ethnicity} {gender} influencer in a cozy {setting}. {hairColor} {hairStyle} hair with {expression} expression. Dressed in comfortable {outfit}. {lighting}, creating a warm, inviting atmosphere. Natural beauty, minimal makeup. Lifestyle photography style, authentic content creator aesthetic.`,
  },

  // PROFESSIONAL
  {
    id: 'professional-headshot',
    name: 'Professional Headshot',
    description: 'Clean, professional business portrait',
    category: 'professional',
    tags: ['headshot', 'business', 'clean'],
    prompt: `Professional headshot portrait of a {age} year old {ethnicity} {gender} business professional. {hairColor} {hairStyle} hair, {expression} expression. Wearing business casual attire. Clean studio background with soft professional lighting. High-resolution corporate photography style. Confident, approachable demeanor. LinkedIn-ready professional portrait.`,
  },
  {
    id: 'professional-office',
    name: 'Modern Office Creator',
    description: 'Professional setting with modern office background',
    category: 'professional',
    tags: ['office', 'modern', 'professional'],
    prompt: `Photorealistic portrait of a {age} year old {ethnicity} {gender} professional content creator in a modern office space. {hairColor} {hairStyle} hair, {expression}. Smart casual {outfit}. {lighting} from floor-to-ceiling windows with city view. Tech-savvy, confident appearance. Corporate influencer aesthetic.`,
  },

  // TRAVEL
  {
    id: 'travel-resort',
    name: 'Luxury Resort',
    description: 'Glamorous travel influencer at resort',
    category: 'travel',
    tags: ['resort', 'luxury', 'travel'],
    prompt: `Photorealistic portrait of a {age} year old {ethnicity} {gender} travel influencer at a luxury resort. Sun-kissed skin, {hairColor} {hairStyle} hair with beachy texture. {expression} expression. Wearing stylish summer {outfit}. Golden hour lighting, palm trees and pool in soft background blur. Travel lifestyle aesthetic, aspirational and glamorous.`,
  },
  {
    id: 'travel-city',
    name: 'City Explorer',
    description: 'Urban travel portrait with city backdrop',
    category: 'travel',
    tags: ['city', 'urban', 'explorer'],
    prompt: `Ultra-photorealistic portrait of a {age} year old {ethnicity} {gender} travel content creator exploring a beautiful city. {hairColor} {hairStyle} hair, {expression}. Wearing trendy {outfit} perfect for sightseeing. {lighting}, historic architecture softly blurred in background. Travel blogger aesthetic, candid street photography style.`,
  },
  {
    id: 'travel-beach',
    name: 'Beach Paradise',
    description: 'Tropical beach setting portrait',
    category: 'travel',
    tags: ['beach', 'tropical', 'summer'],
    prompt: `Photorealistic portrait of a {age} year old {ethnicity} {gender} travel influencer at a tropical beach. {hairColor} {hairStyle} hair with natural beach waves. {expression}, relaxed and happy. Summer {outfit}. Bright sunlight, turquoise ocean and white sand softly blurred behind. Vacation lifestyle content creator aesthetic.`,
  },

  // FITNESS
  {
    id: 'fitness-gym',
    name: 'Gym Portrait',
    description: 'Athletic portrait in modern gym',
    category: 'fitness',
    tags: ['gym', 'athletic', 'fitness'],
    prompt: `Photorealistic portrait of a fit {age} year old {ethnicity} {gender} fitness influencer in a modern gym. Athletic build, {hairColor} {hairStyle} hair in {hairStyle}. {expression}, determined and motivated. Wearing stylish athleisure {outfit}. {lighting} with gym equipment softly visible. Fitness content creator aesthetic, inspiring and authentic.`,
  },
  {
    id: 'fitness-outdoor',
    name: 'Outdoor Active',
    description: 'Active lifestyle outdoor fitness portrait',
    category: 'fitness',
    tags: ['outdoor', 'active', 'sporty'],
    prompt: `Ultra-photorealistic portrait of an athletic {age} year old {ethnicity} {gender} fitness content creator outdoors. Healthy, toned appearance, {hairColor} {hairStyle} hair. {expression} expression post-workout. Athletic {outfit}. Bright natural {lighting}, park or trail setting. Active lifestyle influencer aesthetic, energetic and inspiring.`,
  },

  // FASHION
  {
    id: 'fashion-street',
    name: 'Street Style',
    description: 'Trendy street fashion portrait',
    category: 'fashion',
    tags: ['street-style', 'trendy', 'fashion'],
    prompt: `Photorealistic fashion portrait of a stylish {age} year old {ethnicity} {gender} fashion influencer. {hairColor} {hairStyle} hair styled perfectly. {expression}. Wearing trendy {outfit} with designer accessories. Urban street background with {lighting}. High-fashion editorial style, Instagram fashion blogger aesthetic.`,
  },
  {
    id: 'fashion-luxury',
    name: 'Luxury Fashion',
    description: 'High-end luxury fashion portrait',
    category: 'fashion',
    tags: ['luxury', 'high-end', 'elegant'],
    prompt: `Ultra-photorealistic portrait of a {age} year old {ethnicity} {gender} luxury fashion influencer. {hairColor} {hairStyle} hair, flawless styling. {expression}, confident and elegant. Wearing elegant {outfit} with luxury accessories. {setting} with {lighting}. High-end fashion photography style, aspirational luxury aesthetic.`,
  },

  // TECH
  {
    id: 'tech-creator',
    name: 'Tech Content Creator',
    description: 'Modern tech reviewer aesthetic',
    category: 'tech',
    tags: ['tech', 'modern', 'creator'],
    prompt: `Photorealistic portrait of a {age} year old {ethnicity} {gender} tech content creator in a modern setup. {hairColor} {hairStyle} hair, {expression}. Smart casual {outfit}. Clean, minimalist background with subtle tech elements. {lighting}. YouTube tech reviewer aesthetic, approachable and knowledgeable.`,
  },

  // BEAUTY
  {
    id: 'beauty-glam',
    name: 'Beauty Glam',
    description: 'Glamorous beauty influencer portrait',
    category: 'beauty',
    tags: ['beauty', 'glam', 'makeup'],
    prompt: `Photorealistic beauty portrait of a {age} year old {ethnicity} {gender} beauty influencer. {hairColor} {hairStyle} hair perfectly styled. Flawless makeup, {expression}. {outfit}. {lighting} that highlights skin and makeup perfectly. Beauty content creator aesthetic, aspirational and polished.`,
  },
  {
    id: 'beauty-natural',
    name: 'Natural Beauty',
    description: 'Natural, minimal makeup beauty portrait',
    category: 'beauty',
    tags: ['natural', 'minimal', 'skincare'],
    prompt: `Ultra-photorealistic beauty portrait of a {age} year old {ethnicity} {gender} skincare influencer. {hairColor} {hairStyle} hair, natural and healthy. Minimal makeup showcasing beautiful skin. {expression}. {lighting} that shows natural skin texture. Clean beauty aesthetic, authentic and relatable.`,
  },

  // FOOD
  {
    id: 'food-blogger',
    name: 'Food Content Creator',
    description: 'Friendly food blogger portrait',
    category: 'food',
    tags: ['food', 'blogger', 'culinary'],
    prompt: `Photorealistic portrait of a {age} year old {ethnicity} {gender} food content creator in a beautiful kitchen. {hairColor} {hairStyle} hair, {expression}. Wearing {outfit} suitable for cooking. {lighting} creating warm, inviting atmosphere. Food blogger aesthetic, passionate and approachable.`,
  },
  // STYLIZED - Non-photorealistic animated styles
  {
    id: 'stylized-3d-influencer',
    name: '3D Animated Influencer',
    description: 'Pixar-style 3D animated character',
    category: 'stylized',
    tags: ['3d', 'animated', 'pixar'],
    prompt: `High-quality 3D animated character portrait in Pixar/Disney style. A {gender} content creator character with {hairColor} {hairStyle} hair, expressive {expression} face. Stylized proportions with slightly larger eyes, smooth skin, and vibrant colors. {outfit} outfit rendered in 3D. Clean studio lighting, soft shadows. NOT photorealistic - clearly animated/CGI style character suitable for animation.`,
  },
  {
    id: 'stylized-anime-creator',
    name: 'Anime Style Creator',
    description: 'Anime-inspired character design',
    category: 'stylized',
    tags: ['anime', 'illustrated', 'japanese'],
    prompt: `Beautiful anime-style illustration of a {gender} content creator. {hairColor} {hairStyle} hair in anime style with highlights and flowing strands. Large expressive eyes, {expression}. {outfit} in anime art style. Soft cel-shading, clean linework. Modern anime aesthetic like Studio Ghibli or Makoto Shinkai style. NOT photorealistic - clearly illustrated anime character.`,
  },
  {
    id: 'stylized-cartoon-presenter',
    name: 'Cartoon Presenter',
    description: 'Western cartoon style character',
    category: 'stylized',
    tags: ['cartoon', 'animated', 'western'],
    prompt: `Cartoon-style {gender} presenter character design. {hairColor} {hairStyle} hair with bold shapes and colors. {expression} expression with exaggerated features. {outfit} in simplified cartoon style. Flat colors with subtle gradients, bold outlines. Modern western animation style like Dreamworks or Illumination. Clean background. NOT photorealistic - clearly cartoon character for animation.`,
  },
  {
    id: 'stylized-digital-avatar',
    name: 'Digital Avatar',
    description: 'Clean digital avatar style',
    category: 'stylized',
    tags: ['digital', 'avatar', 'clean'],
    prompt: `Clean digital avatar illustration of a {gender} presenter. {hairColor} {hairStyle} hair with stylized rendering. {expression} expression, friendly and approachable. {outfit}. Smooth vector-like style with subtle gradients and soft shadows. Modern digital illustration aesthetic used for apps and social media avatars. NOT photorealistic - digital art style character.`,
  },
  {
    id: 'stylized-clay-figure',
    name: 'Claymation Style',
    description: 'Stop-motion clay figure aesthetic',
    category: 'stylized',
    tags: ['clay', 'stop-motion', 'laika'],
    prompt: `Claymation-style {gender} character portrait. {hairColor} {hairStyle} hair with clay texture and fingerprint details. {expression} expression sculpted in clay. {outfit} with visible material texture. Warm studio lighting typical of stop-motion animation like Laika or Aardman studios. Slightly imperfect, handcrafted feel. NOT photorealistic - clearly clay/puppet character.`,
  },
];

export const CATEGORY_INFO: Record<CharacterCategory, { name: string; icon: string; description: string }> = {
  lifestyle: {
    name: 'Lifestyle',
    icon: '🏠',
    description: 'Home, daily life, and casual content',
  },
  professional: {
    name: 'Professional',
    icon: '💼',
    description: 'Business and corporate content',
  },
  travel: {
    name: 'Travel',
    icon: '✈️',
    description: 'Travel and adventure content',
  },
  fitness: {
    name: 'Fitness',
    icon: '💪',
    description: 'Health and fitness content',
  },
  fashion: {
    name: 'Fashion',
    icon: '👗',
    description: 'Style and fashion content',
  },
  tech: {
    name: 'Tech',
    icon: '💻',
    description: 'Technology and gadget content',
  },
  beauty: {
    name: 'Beauty',
    icon: '💄',
    description: 'Makeup and skincare content',
  },
  food: {
    name: 'Food',
    icon: '🍳',
    description: 'Culinary and food content',
  },
  stylized: {
    name: 'Stylized',
    icon: '🎨',
    description: 'Animated/stylized non-photorealistic characters',
  },
};

export function buildPromptFromTemplate(
  template: PromptTemplate,
  variables: Record<string, string>
): string {
  let prompt = template.prompt;
  
  for (const [key, value] of Object.entries(variables)) {
    prompt = prompt.replace(new RegExp(`\\{${key}\\}`, 'g'), value);
  }
  
  // Fill any remaining variables with defaults
  for (const [key, variable] of Object.entries(PROMPT_VARIABLES)) {
    prompt = prompt.replace(new RegExp(`\\{${key}\\}`, 'g'), variable.default);
  }
  
  return prompt;
}

export function getTemplatesByCategory(category: CharacterCategory): PromptTemplate[] {
  return PROMPT_TEMPLATES.filter(t => t.category === category);
}

export function getTemplateById(id: string): PromptTemplate | undefined {
  return PROMPT_TEMPLATES.find(t => t.id === id);
}
