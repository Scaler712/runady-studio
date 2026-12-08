/**
 * Realism tiers — dictionaries of keywords to inject into prompts based on
 * a 0–8 slider.
 *
 * Each tier builds on the previous. Higher tier = more aggressive "real photo"
 * bias. Tier 0 = clean studio / no bias. Tier 8 = full iPhone candid feel.
 */

export interface RealismTier {
  level: number;
  label: string;
  description: string;
  keywords: string[];
}

export const REALISM_TIERS: RealismTier[] = [
  {
    level: 0,
    label: 'None',
    description: 'Clean studio look. No realism bias. Use for product shots where polish matters.',
    keywords: [],
  },
  {
    level: 1,
    label: 'Subtle',
    description: 'A touch of skin texture. Still polished.',
    keywords: ['natural skin texture', 'visible pores'],
  },
  {
    level: 2,
    label: 'Soft',
    description: 'Gentle imperfections. Editorial-casual.',
    keywords: ['natural skin texture', 'visible pores', 'subtle skin variation'],
  },
  {
    level: 3,
    label: 'Candid',
    description: 'Noticeable texture. Magazine-casual.',
    keywords: [
      'natural skin texture',
      'visible pores',
      'peach fuzz',
      'subtle skin variation',
    ],
  },
  {
    level: 4,
    label: 'Authentic',
    description: 'UGC-ready. Skin looks real.',
    keywords: [
      'natural skin texture',
      'visible pores',
      'peach fuzz',
      'subsurface skin scattering',
      'natural skin imperfections',
    ],
  },
  {
    level: 5,
    label: 'Lifestyle',
    description: 'Influencer-grade. Strong realism signals.',
    keywords: [
      'natural skin texture',
      'visible pores',
      'peach fuzz',
      'subsurface skin scattering',
      'natural skin imperfections',
      'fine lines',
      'slight oil shine zones',
    ],
  },
  {
    level: 6,
    label: 'iPhone candid',
    description: 'Looks like a real iPhone photo.',
    keywords: [
      'natural skin texture',
      'visible pores',
      'peach fuzz',
      'subsurface skin scattering',
      'natural skin imperfections',
      'fine lines',
      'slight oil shine zones',
      'stray hairs catching the light',
      'off-center composition',
      'caught mid-action, candid',
    ],
  },
  {
    level: 7,
    label: 'UGC-max',
    description: 'All 10 realism anchors. Passes the scroll test.',
    keywords: [
      'natural skin texture',
      'visible pores',
      'peach fuzz',
      'subsurface skin scattering',
      'natural skin imperfections',
      'fine lines',
      'slight oil shine zones',
      'stray hairs catching the light',
      'under-eye texture with slight shadows',
      'uneven skin tone with redness on nose and cheeks',
      'fabric texture visible with wrinkles where body bends',
      'natural lighting imperfection with mixed color temps',
      'camera artifacts including slight chromatic aberration',
      'nail detail including cuticles and natural ridges',
      'jewelry physics with chains draping under gravity',
      'off-center composition',
    ],
  },
  {
    level: 8,
    label: 'Raw iPhone',
    description: 'Maximum real-phone-file bias. Prepends IMG_7291.HEIC.',
    keywords: [
      'natural skin texture',
      'visible pores',
      'peach fuzz',
      'subsurface skin scattering',
      'natural skin imperfections',
      'fine lines',
      'slight oil shine zones',
      'stray hairs catching the light',
      'under-eye texture with slight shadows',
      'uneven skin tone with redness on nose and cheeks',
      'fabric texture visible with wrinkles',
      'natural lighting imperfection with mixed color temps',
      'camera artifacts including slight chromatic aberration',
      'nail detail including cuticles and natural ridges',
      'jewelry physics',
      'off-center composition',
      'caught mid-action, unposed, candid',
      'not retouched, natural skin texture',
      'slight grain from low light',
      'Kodak Portra 400 color cast',
    ],
  },
];

export const IPHONE_TRICK_PREFIX = 'IMG_7291.HEIC';

export function getRealismTier(level: number): RealismTier {
  const clamped = Math.max(0, Math.min(8, Math.round(level)));
  return REALISM_TIERS[clamped];
}

/**
 * Apply realism keywords to a prompt. Appends a tail section with
 * ", keyword1, keyword2, ..." so the model treats them as requirements.
 * If `iphoneTrick` is true, prepends IMG_7291.HEIC.
 */
export function applyRealism(
  prompt: string,
  level: number,
  iphoneTrick = false,
): string {
  const tier = getRealismTier(level);
  const prefix = iphoneTrick ? `${IPHONE_TRICK_PREFIX} ` : '';
  if (tier.keywords.length === 0) return `${prefix}${prompt}`;
  // De-dupe against what's already in prompt (rough substring check)
  const lowerPrompt = prompt.toLowerCase();
  const fresh = tier.keywords.filter((k) => !lowerPrompt.includes(k.toLowerCase()));
  if (fresh.length === 0) return `${prefix}${prompt}`;
  return `${prefix}${prompt.trim()}, ${fresh.join(', ')}`;
}
