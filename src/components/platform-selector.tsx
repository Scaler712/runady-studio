"use client";

import { useState } from "react";
import { Check, Info, Zap, Clock, Type } from "lucide-react";
import { cn } from "@/lib/utils";
import { Platform, AspectRatio, Duration } from "@/types";
import {
  PLATFORM_PRESETS,
  PlatformPreset,
  YOUTUBE_SHORTS_PRESET,
  FACEBOOK_REELS_PRESET,
  INSTAGRAM_FEED_PRESET,
  applyPlatformPreset,
} from "@/lib/platform-presets";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface PlatformSelectorProps {
  value: Platform;
  onChange: (platform: Platform) => void;
  onPresetApply?: (preset: {
    aspectRatio: AspectRatio;
    duration: Duration;
    dimensions: { width: number; height: number };
  }) => void;
  showVariants?: boolean;
  disabled?: boolean;
}

interface PlatformOption {
  preset: PlatformPreset;
  isVariant?: boolean;
}

export function PlatformSelector({
  value,
  onChange,
  onPresetApply,
  showVariants = true,
  disabled = false,
}: PlatformSelectorProps) {
  const [showTips, setShowTips] = useState<string | null>(null);

  // Build platform options list
  const platformOptions: PlatformOption[] = [
    { preset: PLATFORM_PRESETS.tiktok },
    { preset: PLATFORM_PRESETS.instagram },
    ...(showVariants ? [{ preset: INSTAGRAM_FEED_PRESET, isVariant: true }] : []),
    { preset: PLATFORM_PRESETS.youtube },
    ...(showVariants ? [{ preset: YOUTUBE_SHORTS_PRESET, isVariant: true }] : []),
    { preset: PLATFORM_PRESETS.facebook },
    ...(showVariants ? [{ preset: FACEBOOK_REELS_PRESET, isVariant: true }] : []),
    { preset: PLATFORM_PRESETS.linkedin },
    { preset: PLATFORM_PRESETS.x },
  ];

  const handleSelect = (option: PlatformOption) => {
    if (disabled) return;

    onChange(option.preset.id);

    if (onPresetApply) {
      onPresetApply({
        aspectRatio: option.preset.aspectRatio,
        duration: option.preset.recommendedDuration,
        dimensions: option.preset.dimensions,
      });
    }
  };

  const selectedPreset = platformOptions.find(
    (o) => o.preset.id === value
  )?.preset || PLATFORM_PRESETS.general;

  return (
    <div className="space-y-4">
      {/* Platform Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
        {platformOptions.map((option) => {
          const isSelected = value === option.preset.id;
          return (
            <TooltipProvider key={option.preset.name}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    onClick={() => handleSelect(option)}
                    disabled={disabled}
                    className={cn(
                      "relative p-3 rounded-xl border-2 text-left transition-all group",
                      isSelected
                        ? "border-[#C15F3C] bg-[#C15F3C]/5"
                        : "border-[rgba(34,42,53,0.07)] bg-white hover:border-[rgba(34,42,53,0.15)]",
                      option.isVariant && "border-dashed",
                      disabled && "opacity-50 cursor-not-allowed"
                    )}
                  >
                    {/* Selected indicator */}
                    {isSelected && (
                      <div className="absolute top-2 right-2">
                        <Check className="h-4 w-4 text-[#C15F3C]" />
                      </div>
                    )}

                    {/* Icon and name */}
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xl">{option.preset.icon}</span>
                      <span
                        className={cn(
                          "font-medium text-sm",
                          isSelected ? "text-[#171717]" : "text-[#374151]"
                        )}
                      >
                        {option.preset.name}
                      </span>
                    </div>

                    {/* Specs */}
                    <div className="flex items-center gap-2 text-xs text-[#9CA3AF]">
                      <span>{option.preset.aspectRatio}</span>
                      <span>•</span>
                      <span>{option.preset.recommendedDuration}s</span>
                    </div>

                    {/* Variant badge */}
                    {option.isVariant && (
                      <div className="absolute bottom-1 right-1">
                        <span className="text-[10px] text-[#9CA3AF]">alt</span>
                      </div>
                    )}
                  </button>
                </TooltipTrigger>
                <TooltipContent side="bottom" className="max-w-xs">
                  <p className="font-medium">{option.preset.name}</p>
                  <p className="text-xs text-gray-400">
                    {option.preset.description}
                  </p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          );
        })}
      </div>

      {/* Selected Platform Details */}
      <div className="bg-white rounded-xl p-4 border border-[rgba(34,42,53,0.06)]" style={{ boxShadow: 'var(--shadow-card)' }}>
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <span className="text-2xl">{selectedPreset.icon}</span>
            <div>
              <h4 className="font-semibold text-[#171717]">{selectedPreset.name}</h4>
              <p className="text-xs text-[#6B7280]">{selectedPreset.description}</p>
            </div>
          </div>
          <button
            onClick={() => setShowTips(showTips ? null : selectedPreset.id)}
            className="text-[#9CA3AF] hover:text-[#171717] transition-colors"
          >
            <Info className="h-5 w-5" />
          </button>
        </div>

        {/* Quick Stats */}
        <div className="grid grid-cols-3 gap-3 mb-3">
          <div className="bg-gray-50 rounded-lg p-2 text-center">
            <div className="flex items-center justify-center gap-1 text-[#6B7280] mb-1">
              <Zap className="h-3 w-3" />
              <span className="text-xs font-medium">Pacing</span>
            </div>
            <span className="text-sm text-[#171717] capitalize">
              {selectedPreset.style.pacing}
            </span>
          </div>
          <div className="bg-gray-50 rounded-lg p-2 text-center">
            <div className="flex items-center justify-center gap-1 text-[#6B7280] mb-1">
              <Clock className="h-3 w-3" />
              <span className="text-xs font-medium">Hook</span>
            </div>
            <span className="text-sm text-[#171717]">
              {selectedPreset.style.hookTiming}s
            </span>
          </div>
          <div className="bg-gray-50 rounded-lg p-2 text-center">
            <div className="flex items-center justify-center gap-1 text-[#6B7280] mb-1">
              <Type className="h-3 w-3" />
              <span className="text-xs font-medium">Captions</span>
            </div>
            <span className="text-sm text-[#171717] capitalize">
              {selectedPreset.bestPractices.captions}
            </span>
          </div>
        </div>

        {/* Tips (expandable) */}
        {showTips === selectedPreset.id && (
          <div className="space-y-2 pt-3 border-t border-[rgba(34,42,53,0.06)]">
            <p className="text-xs font-medium text-gray-400 uppercase tracking-wide">
              Platform Tips
            </p>
            <ul className="space-y-1">
              {selectedPreset.tips.map((tip, i) => (
                <li key={i} className="flex items-start gap-2 text-sm text-[#374151]">
                  <span className="text-[#6B7280] mt-1">•</span>
                  {tip}
                </li>
              ))}
            </ul>
            <div className="mt-3 pt-3 border-t border-[rgba(34,42,53,0.06)]/50">
              <p className="text-xs text-[#9CA3AF]">
                <strong>Best length:</strong> {selectedPreset.bestPractices.idealLength}
              </p>
              <p className="text-xs text-[#9CA3AF]">
                <strong>Post at:</strong> {selectedPreset.bestPractices.postingTimes}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// Compact version for inline use
export function PlatformSelectorCompact({
  value,
  onChange,
  disabled = false,
}: Omit<PlatformSelectorProps, "onPresetApply" | "showVariants">) {
  const mainPlatforms: Platform[] = [
    "tiktok",
    "instagram",
    "youtube",
    "facebook",
    "linkedin",
  ];

  return (
    <div className="flex gap-1 bg-gray-100 rounded-lg p-1">
      {mainPlatforms.map((platform) => {
        const preset = PLATFORM_PRESETS[platform];
        const isSelected = value === platform;

        return (
          <button
            key={platform}
            onClick={() => onChange(platform)}
            disabled={disabled}
            className={cn(
              "flex-1 px-2 py-1.5 rounded text-sm font-medium transition-all flex items-center justify-center gap-1",
              isSelected
                ? "bg-white text-[#171717] shadow-sm"
                : "text-[#9CA3AF] hover:text-[#171717] hover:bg-gray-200",
              disabled && "opacity-50 cursor-not-allowed"
            )}
            title={preset.name}
          >
            <span>{preset.icon}</span>
            <span className="hidden sm:inline">{preset.aspectRatio}</span>
          </button>
        );
      })}
    </div>
  );
}

// Export dimensions helper for video generation
export function getExportDimensionsForPlatform(platform: Platform): {
  width: number;
  height: number;
  aspectRatio: AspectRatio;
} {
  const preset = PLATFORM_PRESETS[platform] || PLATFORM_PRESETS.general;
  return {
    width: preset.dimensions.width,
    height: preset.dimensions.height,
    aspectRatio: preset.aspectRatio,
  };
}
