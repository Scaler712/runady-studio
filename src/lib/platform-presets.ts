// Platform Presets - Optimal settings for each social media platform

import { AspectRatio, Duration, Platform } from '@/types';

export interface PlatformPreset {
  id: Platform;
  name: string;
  icon: string;
  description: string;

  // Video specs
  aspectRatio: AspectRatio;
  dimensions: { width: number; height: number };
  maxDuration: number; // seconds
  recommendedDuration: Duration;

  // Content style
  style: {
    pacing: 'fast' | 'medium' | 'slow';
    hookTiming: number; // seconds to hook viewer
    captionStyle: 'bold' | 'minimal' | 'animated';
    musicStyle: 'trending' | 'subtle' | 'none';
  };

  // Platform-specific tips
  tips: string[];

  // Best practices
  bestPractices: {
    idealLength: string;
    postingTimes: string;
    hashtags: boolean;
    captions: 'required' | 'recommended' | 'optional';
  };
}

export const PLATFORM_PRESETS: Record<Platform, PlatformPreset> = {
  tiktok: {
    id: 'tiktok',
    name: 'TikTok',
    icon: '🎵',
    description: 'Short-form vertical videos with trending sounds',
    aspectRatio: '9:16',
    dimensions: { width: 1080, height: 1920 },
    maxDuration: 60,
    recommendedDuration: 15,
    style: {
      pacing: 'fast',
      hookTiming: 1,
      captionStyle: 'bold',
      musicStyle: 'trending',
    },
    tips: [
      'Hook viewers in the first 1 second',
      'Use trending sounds for better reach',
      'Add captions - 80% watch without sound',
      'End with a clear CTA or loop point',
    ],
    bestPractices: {
      idealLength: '15-30 seconds',
      postingTimes: '7-9 AM, 12-3 PM, 7-11 PM',
      hashtags: true,
      captions: 'required',
    },
  },

  instagram: {
    id: 'instagram',
    name: 'Instagram Reels',
    icon: '📸',
    description: 'Polished vertical content for discovery',
    aspectRatio: '9:16',
    dimensions: { width: 1080, height: 1920 },
    maxDuration: 90,
    recommendedDuration: 15,
    style: {
      pacing: 'medium',
      hookTiming: 2,
      captionStyle: 'minimal',
      musicStyle: 'trending',
    },
    tips: [
      'First 3 seconds are crucial for retention',
      'Use Instagram native fonts for text',
      'Include a mix of trending and original audio',
      'Add relevant hashtags in caption',
    ],
    bestPractices: {
      idealLength: '15-30 seconds',
      postingTimes: '11 AM - 1 PM, 7 - 9 PM',
      hashtags: true,
      captions: 'recommended',
    },
  },

  youtube: {
    id: 'youtube',
    name: 'YouTube',
    icon: '📺',
    description: 'Horizontal long-form or Shorts',
    aspectRatio: '16:9',
    dimensions: { width: 1920, height: 1080 },
    maxDuration: 60, // For ads; regular videos can be longer
    recommendedDuration: 30,
    style: {
      pacing: 'medium',
      hookTiming: 5,
      captionStyle: 'minimal',
      musicStyle: 'subtle',
    },
    tips: [
      'Optimize thumbnail and title together',
      'First 30 seconds determine watch time',
      'Include chapter markers for longer content',
      'End screens drive subscriptions',
    ],
    bestPractices: {
      idealLength: '30-60 seconds for ads',
      postingTimes: '2-4 PM on weekdays',
      hashtags: false,
      captions: 'recommended',
    },
  },

  facebook: {
    id: 'facebook',
    name: 'Facebook',
    icon: '📘',
    description: 'Square or vertical for feed and Reels',
    aspectRatio: '1:1',
    dimensions: { width: 1080, height: 1080 },
    maxDuration: 60,
    recommendedDuration: 15,
    style: {
      pacing: 'medium',
      hookTiming: 3,
      captionStyle: 'bold',
      musicStyle: 'subtle',
    },
    tips: [
      'Square format works best in feed',
      'Captions are essential - most watch muted',
      'Include your brand early',
      'Native uploads perform better than links',
    ],
    bestPractices: {
      idealLength: '15-30 seconds',
      postingTimes: '1-4 PM on weekdays',
      hashtags: false,
      captions: 'required',
    },
  },

  linkedin: {
    id: 'linkedin',
    name: 'LinkedIn',
    icon: '💼',
    description: 'Professional content for B2B',
    aspectRatio: '1:1',
    dimensions: { width: 1080, height: 1080 },
    maxDuration: 30,
    recommendedDuration: 15,
    style: {
      pacing: 'slow',
      hookTiming: 3,
      captionStyle: 'minimal',
      musicStyle: 'none',
    },
    tips: [
      'Lead with value, not sales pitch',
      'Professional but not boring',
      'Add captions for accessibility',
      'Include clear business outcomes',
    ],
    bestPractices: {
      idealLength: '15-30 seconds',
      postingTimes: 'Tuesday-Thursday, 8-10 AM',
      hashtags: true,
      captions: 'required',
    },
  },

  snapchat: {
    id: 'snapchat',
    name: 'Snapchat',
    icon: '👻',
    description: 'Authentic vertical content for Gen Z',
    aspectRatio: '9:16',
    dimensions: { width: 1080, height: 1920 },
    maxDuration: 60,
    recommendedDuration: 10,
    style: {
      pacing: 'fast',
      hookTiming: 1,
      captionStyle: 'animated',
      musicStyle: 'trending',
    },
    tips: [
      'Raw and authentic beats polished',
      'Use AR filters and lenses',
      'Quick cuts and fast pacing',
      'Sound-on experience preferred',
    ],
    bestPractices: {
      idealLength: '5-10 seconds',
      postingTimes: '10 PM - 1 AM',
      hashtags: false,
      captions: 'optional',
    },
  },

  x: {
    id: 'x',
    name: 'X (Twitter)',
    icon: '𝕏',
    description: 'Short, punchy content for engagement',
    aspectRatio: '16:9',
    dimensions: { width: 1920, height: 1080 },
    maxDuration: 140,
    recommendedDuration: 15,
    style: {
      pacing: 'fast',
      hookTiming: 2,
      captionStyle: 'bold',
      musicStyle: 'none',
    },
    tips: [
      'Start with the most interesting part',
      'Keep text minimal on video',
      'Thread strategy for complex topics',
      'Engage in replies for algorithm boost',
    ],
    bestPractices: {
      idealLength: '15-45 seconds',
      postingTimes: '8-10 AM, 12-1 PM',
      hashtags: true,
      captions: 'recommended',
    },
  },

  general: {
    id: 'general',
    name: 'General',
    icon: '🌐',
    description: 'Flexible format for multi-platform use',
    aspectRatio: '9:16',
    dimensions: { width: 1080, height: 1920 },
    maxDuration: 60,
    recommendedDuration: 15,
    style: {
      pacing: 'medium',
      hookTiming: 3,
      captionStyle: 'bold',
      musicStyle: 'subtle',
    },
    tips: [
      'Vertical format works on most platforms',
      'Always add captions',
      'Keep branding consistent',
      'Test different lengths for each platform',
    ],
    bestPractices: {
      idealLength: '15-30 seconds',
      postingTimes: 'Varies by platform',
      hashtags: true,
      captions: 'required',
    },
  },
};

// YouTube Shorts preset (variant of YouTube)
export const YOUTUBE_SHORTS_PRESET: PlatformPreset = {
  id: 'youtube',
  name: 'YouTube Shorts',
  icon: '📱',
  description: 'Vertical short-form for YouTube',
  aspectRatio: '9:16',
  dimensions: { width: 1080, height: 1920 },
  maxDuration: 60,
  recommendedDuration: 30,
  style: {
    pacing: 'fast',
    hookTiming: 1,
    captionStyle: 'bold',
    musicStyle: 'trending',
  },
  tips: [
    'Hook in first 1-2 seconds',
    'Loop-friendly endings boost views',
    'Use #Shorts in title or description',
    'Trending topics get pushed more',
  ],
  bestPractices: {
    idealLength: '30-60 seconds',
    postingTimes: '12-3 PM, 7-10 PM',
    hashtags: true,
    captions: 'recommended',
  },
};

// Facebook Reels preset (variant of Facebook)
export const FACEBOOK_REELS_PRESET: PlatformPreset = {
  id: 'facebook',
  name: 'Facebook Reels',
  icon: '🎬',
  description: 'Vertical Reels for Facebook',
  aspectRatio: '9:16',
  dimensions: { width: 1080, height: 1920 },
  maxDuration: 90,
  recommendedDuration: 15,
  style: {
    pacing: 'medium',
    hookTiming: 2,
    captionStyle: 'bold',
    musicStyle: 'trending',
  },
  tips: [
    'Cross-post from Instagram Reels',
    'Use trending audio from library',
    'Add text overlays for context',
    'Engage older demographic than TikTok',
  ],
  bestPractices: {
    idealLength: '15-30 seconds',
    postingTimes: '9 AM - 12 PM',
    hashtags: false,
    captions: 'required',
  },
};

// Instagram Feed preset (variant for square)
export const INSTAGRAM_FEED_PRESET: PlatformPreset = {
  id: 'instagram',
  name: 'Instagram Feed',
  icon: '🖼️',
  description: 'Square video for Instagram feed',
  aspectRatio: '1:1',
  dimensions: { width: 1080, height: 1080 },
  maxDuration: 60,
  recommendedDuration: 15,
  style: {
    pacing: 'medium',
    hookTiming: 2,
    captionStyle: 'minimal',
    musicStyle: 'subtle',
  },
  tips: [
    'Square works best in feed scroll',
    'High quality visuals matter',
    'Keep text readable at small size',
    'Consider carousel for longer content',
  ],
  bestPractices: {
    idealLength: '15-30 seconds',
    postingTimes: '11 AM - 1 PM, 7 - 9 PM',
    hashtags: true,
    captions: 'recommended',
  },
};

// Helper function to get all presets including variants
export function getAllPlatformPresets(): PlatformPreset[] {
  return [
    PLATFORM_PRESETS.tiktok,
    PLATFORM_PRESETS.instagram,
    INSTAGRAM_FEED_PRESET,
    PLATFORM_PRESETS.youtube,
    YOUTUBE_SHORTS_PRESET,
    PLATFORM_PRESETS.facebook,
    FACEBOOK_REELS_PRESET,
    PLATFORM_PRESETS.linkedin,
    PLATFORM_PRESETS.snapchat,
    PLATFORM_PRESETS.x,
    PLATFORM_PRESETS.general,
  ];
}

// Get preset by platform ID
export function getPlatformPreset(platform: Platform): PlatformPreset {
  return PLATFORM_PRESETS[platform] || PLATFORM_PRESETS.general;
}

// Apply platform preset to video settings
export function applyPlatformPreset(platform: Platform): {
  aspectRatio: AspectRatio;
  duration: Duration;
  dimensions: { width: number; height: number };
} {
  const preset = getPlatformPreset(platform);
  return {
    aspectRatio: preset.aspectRatio,
    duration: preset.recommendedDuration,
    dimensions: preset.dimensions,
  };
}

// Get style guidance for prompt generation
export function getPlatformStyleGuidance(platform: Platform): string {
  const preset = getPlatformPreset(platform);

  const pacingDesc = {
    fast: 'Quick cuts, high energy, dynamic transitions',
    medium: 'Balanced pacing with clear narrative flow',
    slow: 'Deliberate pacing, focus on clarity and professionalism',
  };

  return `
Platform: ${preset.name}
Pacing: ${pacingDesc[preset.style.pacing]}
Hook timing: Capture attention within ${preset.style.hookTiming} second(s)
Style: ${preset.description}
Key tips: ${preset.tips.slice(0, 2).join('. ')}
`.trim();
}
