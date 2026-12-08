export interface AIModel {
  id: string;
  slug: string;
  name: string;
  type: "video-gen" | "video-edit" | "image-gen" | "audio";
  description: string;
  pricePerSecond: number;
  isFeatured: boolean;
}

export const AI_MODELS: AIModel[] = [
  {
    id: "4",
    slug: "veo-3-1-fast",
    name: "Veo 3.1 Fast",
    type: "video-gen",
    description: "Fast video generation with good quality",
    pricePerSecond: 0.08,
    isFeatured: true,
  },
  {
    id: "5",
    slug: "lip-sync",
    name: "Lip Sync",
    type: "video-edit",
    description: "Sync lips in a video to a new audio track",
    pricePerSecond: 0.1,
    isFeatured: true,
  },
  {
    id: "6",
    slug: "remove-bg-premium",
    name: "Remove BG - Premium",
    type: "video-edit",
    description: "Remove backgrounds from videos automatically",
    pricePerSecond: 0.24,
    isFeatured: true,
  },
  {
    id: "7",
    slug: "remove-bg-standard",
    name: "Remove BG - Standard",
    type: "video-edit",
    description: "High quality edge refinement for background removal",
    pricePerSecond: 0.027,
    isFeatured: true,
  },
  {
    id: "8",
    slug: "video-upscale",
    name: "Video Upscale",
    type: "video-edit",
    description: "Professional-grade video upscaling up to 4x",
    pricePerSecond: 0.01,
    isFeatured: false,
  },
  {
    id: "9",
    slug: "dalle-3",
    name: "DALL-E 3",
    type: "image-gen",
    description: "High quality AI image generation",
    pricePerSecond: 0,
    isFeatured: true,
  },
  {
    id: "10",
    slug: "elevenlabs",
    name: "ElevenLabs TTS",
    type: "audio",
    description: "Natural sounding text-to-speech",
    pricePerSecond: 0.015,
    isFeatured: true,
  },
];

export const getModelsByType = (type: AIModel["type"]) =>
  AI_MODELS.filter((model) => model.type === type);

export const getFeaturedModels = () =>
  AI_MODELS.filter((model) => model.isFeatured);

export const getModelBySlug = (slug: string) =>
  AI_MODELS.find((model) => model.slug === slug);
