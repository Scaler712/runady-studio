'use client';

import { useState } from 'react';
import {
  Settings,
  ChevronDown,
  ChevronUp,
  Monitor,
  Film,
  Layers,
  Gauge,
  Info,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Switch } from '@/components/ui/switch';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';

// ============================================================================
// Types
// ============================================================================

export type VideoProvider = 'runway' | 'kling' | 'pika' | 'veo';
export type AspectRatio = '9:16' | '16:9' | '1:1' | '4:5';
export type Resolution = '720p' | '1080p' | '4k';
export type FPS = 24 | 30 | 60;

export interface VideoSettings {
  provider: VideoProvider;
  aspectRatio: AspectRatio;
  resolution: Resolution;
  fps: FPS;
}

export interface AdvancedVideoSettings {
  seed?: number;
  guidanceScale?: number;
  motionIntensity?: number;
  stylePreset?: string;
}

interface VideoSettingsPanelProps {
  settings: VideoSettings;
  advancedSettings?: AdvancedVideoSettings;
  onSettingsChange: (settings: VideoSettings) => void;
  onAdvancedSettingsChange?: (settings: AdvancedVideoSettings) => void;
  showAdvanced?: boolean;
  className?: string;
}

// ============================================================================
// Constants
// ============================================================================

const VIDEO_PROVIDERS: {
  id: VideoProvider;
  name: string;
  logo: string;
  description: string;
  costPerMinute: number;
  maxResolution: Resolution;
  features: string[];
}[] = [
  {
    id: 'runway',
    name: 'Runway Gen-3',
    logo: '/logos/runway.svg',
    description: 'Fast generation with good motion and camera control',
    costPerMinute: 0.50,
    maxResolution: '1080p',
    features: ['Fast', 'Motion brush', 'Camera control'],
  },
  {
    id: 'kling',
    name: 'Kling AI',
    logo: '/logos/kling.svg',
    description: 'Realistic human movements at an affordable price',
    costPerMinute: 0.30,
    maxResolution: '1080p',
    features: ['Affordable', 'Realistic motion', 'Good for people'],
  },
  {
    id: 'pika',
    name: 'Pika Labs',
    logo: '/logos/pika.svg',
    description: 'Creative effects and stylized video output',
    costPerMinute: 0.25,
    maxResolution: '1080p',
    features: ['Creative', 'Effects', 'Style transfer'],
  },
  {
    id: 'veo',
    name: 'Google Veo',
    logo: '/logos/google.svg',
    description: 'High consistency and natural motion from Google',
    costPerMinute: 0.80,
    maxResolution: '4k',
    features: ['Consistent', 'Natural', '4K support'],
  },
];

const ASPECT_RATIOS: {
  id: AspectRatio;
  name: string;
  description: string;
  platforms: string[];
  visualRatio: { width: number; height: number };
}[] = [
  {
    id: '9:16',
    name: 'Portrait',
    description: 'Vertical format for mobile-first content',
    platforms: ['TikTok', 'Instagram Reels', 'YouTube Shorts'],
    visualRatio: { width: 9, height: 16 },
  },
  {
    id: '16:9',
    name: 'Landscape',
    description: 'Traditional widescreen format',
    platforms: ['YouTube', 'Facebook', 'LinkedIn'],
    visualRatio: { width: 16, height: 9 },
  },
  {
    id: '1:1',
    name: 'Square',
    description: 'Works well on all platforms',
    platforms: ['Instagram Feed', 'Facebook', 'Twitter'],
    visualRatio: { width: 1, height: 1 },
  },
  {
    id: '4:5',
    name: 'Instagram',
    description: 'Optimized for Instagram feed',
    platforms: ['Instagram Feed', 'Facebook'],
    visualRatio: { width: 4, height: 5 },
  },
];

const RESOLUTIONS: { id: Resolution; name: string; pixels: string }[] = [
  { id: '720p', name: '720p HD', pixels: '1280x720' },
  { id: '1080p', name: '1080p Full HD', pixels: '1920x1080' },
  { id: '4k', name: '4K Ultra HD', pixels: '3840x2160' },
];

const FPS_OPTIONS: {
  id: FPS;
  name: string;
  description: string;
}[] = [
  { id: 24, name: '24 fps', description: 'Cinematic look' },
  { id: 30, name: '30 fps', description: 'Standard smooth' },
  { id: 60, name: '60 fps', description: 'Extra smooth' },
];

const STYLE_PRESETS = [
  'Natural',
  'Cinematic',
  'Anime',
  'Photorealistic',
  'Dreamy',
  'Vintage',
  'Noir',
  'Vibrant',
];

// ============================================================================
// Component
// ============================================================================

export function VideoSettingsPanel({
  settings,
  advancedSettings = {},
  onSettingsChange,
  onAdvancedSettingsChange,
  showAdvanced = true,
  className,
}: VideoSettingsPanelProps) {
  const [showAdvancedSection, setShowAdvancedSection] = useState(false);
  const selectedProvider = VIDEO_PROVIDERS.find((p) => p.id === settings.provider);

  return (
    <div className={cn('space-y-6', className)}>
      {/* Provider Selection */}
      <div>
        <div className="flex items-center gap-2 mb-3">
          <Film className="h-4 w-4 text-[#6B7280]" />
          <label className="text-sm font-medium text-[#171717]">
            Video Provider
          </label>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {VIDEO_PROVIDERS.map((provider) => (
            <button
              key={provider.id}
              onClick={() =>
                onSettingsChange({ ...settings, provider: provider.id })
              }
              className={cn(
                'relative p-4 rounded-xl border-2 text-left transition-all',
                settings.provider === provider.id
                  ? 'border-[#171717] bg-[#F3F4F6]'
                  : 'border-[rgba(34,42,53,0.06)] hover:border-[rgba(34,42,53,0.12)]'
              )}
            >
              <div className="flex items-start justify-between mb-2">
                <div>
                  <p className="font-medium text-[#171717]">{provider.name}</p>
                  <p className="text-xs text-gray-700 font-medium">
                    ${provider.costPerMinute.toFixed(2)}/min
                  </p>
                </div>
                {settings.provider === provider.id && (
                  <div className="w-5 h-5 rounded-full bg-[#171717] flex items-center justify-center">
                    <svg
                      className="w-3 h-3 text-white"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M5 13l4 4L19 7"
                      />
                    </svg>
                  </div>
                )}
              </div>
              <p className="text-xs text-[#6B7280] line-clamp-2 mb-2">
                {provider.description}
              </p>
              <div className="flex flex-wrap gap-1">
                {provider.features.map((feature) => (
                  <span
                    key={feature}
                    className="px-1.5 py-0.5 bg-[#F3F4F6] text-[#6B7280] text-[10px] rounded"
                  >
                    {feature}
                  </span>
                ))}
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Aspect Ratio */}
      <div>
        <div className="flex items-center gap-2 mb-3">
          <Monitor className="h-4 w-4 text-[#6B7280]" />
          <label className="text-sm font-medium text-[#171717]">
            Aspect Ratio
          </label>
        </div>
        <div className="grid grid-cols-4 gap-3">
          {ASPECT_RATIOS.map((ratio) => (
            <TooltipProvider key={ratio.id}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    onClick={() =>
                      onSettingsChange({ ...settings, aspectRatio: ratio.id })
                    }
                    className={cn(
                      'p-3 rounded-xl border-2 transition-all flex flex-col items-center',
                      settings.aspectRatio === ratio.id
                        ? 'border-[#171717] bg-[#F3F4F6]'
                        : 'border-[rgba(34,42,53,0.06)] hover:border-[rgba(34,42,53,0.12)]'
                    )}
                  >
                    {/* Visual representation */}
                    <div
                      className={cn(
                        'bg-[#171717] rounded-sm mb-2',
                        settings.aspectRatio === ratio.id
                          ? 'bg-[#171717]'
                          : 'bg-[#9CA3AF]'
                      )}
                      style={{
                        width:
                          ratio.visualRatio.width > ratio.visualRatio.height
                            ? 32
                            : (32 * ratio.visualRatio.width) /
                              ratio.visualRatio.height,
                        height:
                          ratio.visualRatio.height > ratio.visualRatio.width
                            ? 32
                            : (32 * ratio.visualRatio.height) /
                              ratio.visualRatio.width,
                      }}
                    />
                    <span className="text-sm font-mono text-[#171717]">
                      {ratio.id}
                    </span>
                    <span className="text-[10px] text-[#6B7280]">
                      {ratio.name}
                    </span>
                  </button>
                </TooltipTrigger>
                <TooltipContent side="bottom" className="max-w-xs">
                  <p className="font-medium mb-1">{ratio.description}</p>
                  <p className="text-xs text-muted-foreground">
                    Best for: {ratio.platforms.join(', ')}
                  </p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          ))}
        </div>
      </div>

      {/* Resolution & FPS */}
      <div className="grid grid-cols-2 gap-6">
        {/* Resolution */}
        <div>
          <div className="flex items-center gap-2 mb-3">
            <Layers className="h-4 w-4 text-[#6B7280]" />
            <label className="text-sm font-medium text-[#171717]">
              Resolution
            </label>
          </div>
          <div className="space-y-2">
            {RESOLUTIONS.map((res) => {
              const isDisabled =
                selectedProvider &&
                RESOLUTIONS.findIndex((r) => r.id === res.id) >
                  RESOLUTIONS.findIndex(
                    (r) => r.id === selectedProvider.maxResolution
                  );

              return (
                <button
                  key={res.id}
                  onClick={() =>
                    !isDisabled &&
                    onSettingsChange({ ...settings, resolution: res.id })
                  }
                  disabled={isDisabled}
                  className={cn(
                    'w-full py-2.5 px-4 rounded-xl border-2 text-left flex items-center justify-between transition-all',
                    settings.resolution === res.id
                      ? 'border-[#171717] bg-[#F3F4F6]'
                      : 'border-[rgba(34,42,53,0.06)] hover:border-[rgba(34,42,53,0.12)]',
                    isDisabled && 'opacity-50 cursor-not-allowed'
                  )}
                >
                  <span className="text-sm font-medium text-[#171717]">
                    {res.name}
                  </span>
                  <span className="text-xs text-[#9CA3AF]">{res.pixels}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* FPS */}
        <div>
          <div className="flex items-center gap-2 mb-3">
            <Gauge className="h-4 w-4 text-[#6B7280]" />
            <label className="text-sm font-medium text-[#171717]">
              Frame Rate
            </label>
          </div>
          <div className="space-y-2">
            {FPS_OPTIONS.map((fps) => (
              <button
                key={fps.id}
                onClick={() => onSettingsChange({ ...settings, fps: fps.id })}
                className={cn(
                  'w-full py-2.5 px-4 rounded-xl border-2 text-left flex items-center justify-between transition-all',
                  settings.fps === fps.id
                    ? 'border-[#171717] bg-[#F3F4F6]'
                    : 'border-[rgba(34,42,53,0.06)] hover:border-[rgba(34,42,53,0.12)]'
                )}
              >
                <span className="text-sm font-medium text-[#171717]">
                  {fps.name}
                </span>
                <span className="text-xs text-[#9CA3AF]">{fps.description}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Advanced Options */}
      {showAdvanced && (
        <div>
          <button
            onClick={() => setShowAdvancedSection(!showAdvancedSection)}
            className="flex items-center gap-2 text-sm text-[#6B7280] hover:text-[#171717] transition-colors"
          >
            <Settings className="h-4 w-4" />
            <span>Advanced Options</span>
            {showAdvancedSection ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </button>

          {showAdvancedSection && (
            <div className="mt-4 p-4 bg-[#F3F4F6] rounded-xl space-y-4">
              {/* Seed */}
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <label className="text-xs font-medium text-[#6B7280]">
                    Seed (for reproducibility)
                  </label>
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger>
                        <Info className="h-3 w-3 text-[#9CA3AF]" />
                      </TooltipTrigger>
                      <TooltipContent>
                        <p>Use the same seed to get similar results</p>
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                </div>
                <input
                  type="number"
                  value={advancedSettings.seed || ''}
                  onChange={(e) =>
                    onAdvancedSettingsChange?.({
                      ...advancedSettings,
                      seed: e.target.value ? parseInt(e.target.value) : undefined,
                    })
                  }
                  placeholder="Random"
                  className="w-full px-3 py-2 bg-white border border-[rgba(34,42,53,0.06)] rounded-lg text-sm focus:outline-none focus:border-[#C15F3C] focus:ring-[#C15F3C]/20"
                />
              </div>

              {/* Motion Intensity */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-medium text-[#6B7280]">
                    Motion Intensity
                  </label>
                  <span className="text-xs text-[#9CA3AF]">
                    {advancedSettings.motionIntensity || 50}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={advancedSettings.motionIntensity || 50}
                  onChange={(e) =>
                    onAdvancedSettingsChange?.({
                      ...advancedSettings,
                      motionIntensity: parseInt(e.target.value),
                    })
                  }
                  className="w-full"
                />
              </div>

              {/* Style Preset */}
              <div>
                <label className="text-xs font-medium text-[#6B7280] block mb-2">
                  Style Preset
                </label>
                <div className="flex flex-wrap gap-2">
                  {STYLE_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      onClick={() =>
                        onAdvancedSettingsChange?.({
                          ...advancedSettings,
                          stylePreset: preset,
                        })
                      }
                      className={cn(
                        'px-3 py-1.5 rounded-lg text-xs transition-all',
                        advancedSettings.stylePreset === preset
                          ? 'bg-[#171717] text-white'
                          : 'bg-white text-[#6B7280] hover:bg-[#F3F4F6] border border-[rgba(34,42,53,0.06)]'
                      )}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Summary */}
      <div className="p-4 bg-[#F3F4F6] rounded-xl">
        <p className="text-xs font-medium text-[#9CA3AF] uppercase tracking-wider mb-2">
          Settings Summary
        </p>
        <div className="flex flex-wrap gap-2">
          <span className="px-2 py-1 bg-white rounded-lg text-xs text-[#171717] border border-[rgba(34,42,53,0.06)]">
            {selectedProvider?.name}
          </span>
          <span className="px-2 py-1 bg-white rounded-lg text-xs text-[#171717] border border-[rgba(34,42,53,0.06)]">
            {settings.aspectRatio}
          </span>
          <span className="px-2 py-1 bg-white rounded-lg text-xs text-[#171717] border border-[rgba(34,42,53,0.06)]">
            {settings.resolution}
          </span>
          <span className="px-2 py-1 bg-white rounded-lg text-xs text-[#171717] border border-[rgba(34,42,53,0.06)]">
            {settings.fps} fps
          </span>
        </div>
      </div>
    </div>
  );
}

export default VideoSettingsPanel;
