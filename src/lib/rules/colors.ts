/**
 * Color presets — named looks that map to Color Grade node parameters.
 * Common creator color looks.
 *
 * Each preset is a partial ColorGradeNodeConfig — user picks a preset,
 * Color Grade node merges with its base defaults.
 */

export interface ColorPreset {
  id: string;
  label: string;
  description: string;
  /** Partial color-grade config */
  params: {
    temperature?: number;
    tint?: number;
    saturation?: number;
    exposure?: number;
    contrast?: number;
    highlights?: number;
    shadows?: number;
    fade?: number;
    grain?: number;
    vignette?: number;
  };
}

export const COLOR_PRESETS: ColorPreset[] = [
  {
    id: 'clean_girl',
    label: 'Clean Girl',
    description: 'Soft warm, low saturation. Morning-routine aesthetic.',
    params: {
      temperature: 4,
      tint: 1,
      saturation: -8,
      exposure: 2,
      contrast: 4,
      highlights: -12,
      shadows: 10,
      fade: 8,
      grain: 5,
      vignette: 6,
    },
  },
  {
    id: 'editorial_warm',
    label: 'Editorial Warm',
    description: 'Magazine cover, rich golden tones.',
    params: {
      temperature: 6,
      tint: 2,
      saturation: -4,
      exposure: -2,
      contrast: 14,
      highlights: -20,
      shadows: 8,
      fade: 4,
      grain: 3,
      vignette: 12,
    },
  },
  {
    id: 'golden_hour',
    label: 'Golden Hour',
    description: 'Warm sunset glow, lifted shadows.',
    params: {
      temperature: 10,
      tint: 3,
      saturation: 2,
      exposure: -1,
      contrast: 8,
      highlights: -18,
      shadows: 14,
      fade: 10,
      grain: 4,
      vignette: 8,
    },
  },
  {
    id: 'y2k_digicam',
    label: 'Y2K Digicam',
    description: 'Harsh flash, crushed blacks, Canon PowerShot vibe.',
    params: {
      temperature: -4,
      tint: -3,
      saturation: -2,
      exposure: 0,
      contrast: 20,
      highlights: -10,
      shadows: -15,
      fade: 0,
      grain: 18,
      vignette: 18,
    },
  },
  {
    id: 'cinematic_cool',
    label: 'Cinematic Cool',
    description: 'Muted cool, slight cyan shadows.',
    params: {
      temperature: -6,
      tint: -2,
      saturation: -10,
      exposure: -3,
      contrast: 12,
      highlights: -15,
      shadows: 18,
      fade: 6,
      grain: 5,
      vignette: 10,
    },
  },
  {
    id: 'vintage_film',
    label: 'Vintage Film',
    description: 'Kodak Portra 400 color cast.',
    params: {
      temperature: 5,
      tint: 3,
      saturation: -6,
      exposure: 2,
      contrast: 6,
      highlights: -25,
      shadows: 20,
      fade: 15,
      grain: 14,
      vignette: 8,
    },
  },
  {
    id: 'high_contrast',
    label: 'High Contrast',
    description: 'Bold crushed blacks, blown highlights.',
    params: {
      temperature: 0,
      tint: 0,
      saturation: -4,
      exposure: 0,
      contrast: 30,
      highlights: -5,
      shadows: -18,
      fade: 0,
      grain: 2,
      vignette: 4,
    },
  },
];

export function getColorPreset(id: string): ColorPreset | undefined {
  return COLOR_PRESETS.find((p) => p.id === id);
}
