'use client';

import { useState } from 'react';
import { Check, Zap, Star, Clock, Volume2, VolumeX } from 'lucide-react';
import { cn } from '@/lib/utils';
import { VIDEO_MODELS, type VideoModel } from '@/lib/kie-ai';
import type { VideoModelId, AspectRatio, Duration } from '@/types';

interface ModelSelectorProps {
  selectedModel: VideoModelId;
  onSelectModel: (modelId: VideoModelId) => void;
  aspectRatio: AspectRatio;
  onAspectRatioChange?: (ratio: AspectRatio) => void;
  duration: Duration;
  onDurationChange?: (duration: Duration) => void;
}

const qualityColors = {
  Premium: 'bg-gradient-to-r from-[#C15F3C] to-pink-500',
  High: 'bg-gradient-to-r from-blue-500 to-cyan-500',
  Standard: 'bg-gradient-to-r from-gray-400 to-gray-500',
};

const qualityBorders = {
  Premium: 'border-[#C15F3C]/50 hover:border-[#C15F3C]',
  High: 'border-blue-500/50 hover:border-blue-400',
  Standard: 'border-gray-300 hover:border-gray-400',
};

export function ModelSelector({
  selectedModel,
  onSelectModel,
  aspectRatio,
  onAspectRatioChange,
  duration,
  onDurationChange,
}: ModelSelectorProps) {
  const [showAllModels, setShowAllModels] = useState(false);
  const selectedModelData = VIDEO_MODELS.find((m) => m.id === selectedModel);

  // Get available durations for selected model
  const getAvailableDurations = (model: VideoModel): Duration[] => {
    const durations: Duration[] = [];
    const possibleDurations: Duration[] = [4, 5, 8, 10, 12, 15, 30];
    
    for (const d of possibleDurations) {
      if (d >= model.minDuration && d <= model.maxDuration) {
        durations.push(d);
      }
    }
    
    return durations.length > 0 ? durations : [model.defaultDuration as Duration];
  };

  // Get available aspect ratios for selected model
  const getAvailableAspectRatios = (model: VideoModel): AspectRatio[] => {
    const ratioMap: Record<string, AspectRatio> = {
      portrait: '9:16',
      landscape: '16:9',
      '16:9': '16:9',
      '9:16': '9:16',
      '1:1': '1:1',
    };
    
    const ratios = new Set<AspectRatio>();
    for (const r of model.aspectRatios) {
      const mapped = ratioMap[r];
      if (mapped) ratios.add(mapped);
    }
    
    return Array.from(ratios);
  };

  const handleModelSelect = (modelId: string) => {
    const model = VIDEO_MODELS.find((m) => m.id === modelId);
    if (!model) return;

    onSelectModel(modelId as VideoModelId);

    // Adjust duration if current is out of range
    if (onDurationChange && (duration < model.minDuration || duration > model.maxDuration)) {
      onDurationChange(model.defaultDuration as Duration);
    }

    // Adjust aspect ratio if not supported
    const availableRatios = getAvailableAspectRatios(model);
    if (onAspectRatioChange && !availableRatios.includes(aspectRatio)) {
      onAspectRatioChange(availableRatios[0]);
    }
  };

  const displayedModels = showAllModels ? VIDEO_MODELS : VIDEO_MODELS.slice(0, 3);

  return (
    <div className="space-y-6">
      {/* Model Cards */}
      <div className="space-y-3">
        <label className="text-[10px] font-medium text-[#9CA3AF] uppercase tracking-widest">AI Video Model</label>
        
        <div className="grid gap-3">
          {displayedModels.map((model) => {
            const isSelected = model.id === selectedModel;
            const availableDurations = getAvailableDurations(model);
            const availableRatios = getAvailableAspectRatios(model);

            return (
              <button
                key={model.id}
                onClick={() => handleModelSelect(model.id)}
                className={cn(
                  'relative w-full p-4 rounded-xl border-2 transition-all text-left',
                  'bg-white hover:bg-gray-50',
                  isSelected
                    ? 'border-[#C15F3C] ring-2 ring-[#C15F3C]/20'
                    : qualityBorders[model.quality]
                )}
              >
                {/* Selection indicator */}
                {isSelected && (
                  <div className="absolute top-3 right-3">
                    <div className="w-6 h-6 rounded-full bg-[#C15F3C] flex items-center justify-center">
                      <Check className="w-4 h-4 text-white" />
                    </div>
                  </div>
                )}

                <div className="flex items-start gap-4">
                  {/* Icon */}
                  <div className="text-3xl">{model.icon}</div>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="font-semibold text-[#171717]">{model.name}</h3>
                      <span
                        className={cn(
                          'px-2 py-0.5 rounded-full text-xs font-medium text-white',
                          qualityColors[model.quality]
                        )}
                      >
                        {model.quality}
                      </span>
                    </div>

                    <p className="text-sm text-[#6B7280] mb-3">{model.description}</p>

                    {/* Cost indicator */}
                    {model.costPerSecond && (
                      <div className="flex items-center gap-1 text-xs mb-2">
                        <span className="text-green-400">
                          ${(model.costPerSecond * duration).toFixed(2)}/video
                        </span>
                        <span className="text-gray-500">
                          (${model.costPerSecond}/s)
                        </span>
                      </div>
                    )}

                    {/* Specs */}
                    <div className="flex flex-wrap gap-3 text-xs">
                      <div className="flex items-center gap-1 text-[#9CA3AF]">
                        <Star className="w-3 h-3" />
                        <span>{model.resolution}</span>
                      </div>
                      <div className="flex items-center gap-1 text-[#9CA3AF]">
                        <Clock className="w-3 h-3" />
                        <span
                          className={model.maxDuration >= 30 ? 'text-green-400' : ''}
                        >
                          {model.maxDuration >= 60 ? 'Up to 60s' : 
                           model.maxDuration >= 30 ? `${model.minDuration}-${model.maxDuration}s` :
                           `${model.minDuration}-${model.maxDuration}s`}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 text-[#9CA3AF]">
                        {model.audioSupported ? (
                          <>
                            <Volume2 className="w-3 h-3 text-green-400" />
                            <span className="text-green-400">Audio</span>
                          </>
                        ) : (
                          <>
                            <VolumeX className="w-3 h-3" />
                            <span>No audio</span>
                          </>
                        )}
                      </div>
                      {model.id.includes('sequence') && (
                        <div className="flex items-center gap-1 text-gray-600">
                          <span>⚡</span>
                          <span>Auto-scenes</span>
                        </div>
                      )}
                      {model.id.includes('turbo') && (
                        <div className="flex items-center gap-1 text-yellow-400">
                          <Zap className="w-3 h-3" />
                          <span>Fast</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {VIDEO_MODELS.length > 3 && (
          <button
            onClick={() => setShowAllModels(!showAllModels)}
            className="w-full py-2 text-sm text-gray-600 hover:text-gray-500 transition-colors"
          >
            {showAllModels ? 'Show less' : `Show ${VIDEO_MODELS.length - 3} more models`}
          </button>
        )}
      </div>

      {/* Duration selector based on selected model */}
      {selectedModelData && onDurationChange && (
        <div className="space-y-3">
          <label className="text-[10px] font-medium text-[#9CA3AF] uppercase tracking-widest">Duration</label>
          <div className="flex flex-wrap gap-2">
            {getAvailableDurations(selectedModelData).map((d) => (
              <button
                key={d}
                onClick={() => onDurationChange(d)}
                className={cn(
                  'px-4 py-2 rounded-lg text-sm font-medium transition-all',
                  duration === d
                    ? 'bg-[#171717] text-white'
                    : 'bg-gray-100 text-[#374151] hover:bg-gray-200'
                )}
              >
                {d}s
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Aspect ratio selector based on selected model */}
      {selectedModelData && onAspectRatioChange && (
        <div className="space-y-3">
          <label className="text-[10px] font-medium text-[#9CA3AF] uppercase tracking-widest">Aspect Ratio</label>
          <div className="flex flex-wrap gap-2">
            {getAvailableAspectRatios(selectedModelData).map((ratio) => (
              <button
                key={ratio}
                onClick={() => onAspectRatioChange(ratio)}
                className={cn(
                  'px-4 py-2 rounded-lg text-sm font-medium transition-all',
                  aspectRatio === ratio
                    ? 'bg-[#171717] text-white'
                    : 'bg-gray-100 text-[#374151] hover:bg-gray-200'
                )}
              >
                {ratio}
                <span className="ml-1 text-xs opacity-70">
                  {ratio === '9:16' ? '(Vertical)' : ratio === '16:9' ? '(Horizontal)' : '(Square)'}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Selected model summary */}
      {selectedModelData && (
        <div className="p-4 rounded-xl bg-gray-50 border border-[rgba(34,42,53,0.06)]">
          <div className="flex items-center gap-2 mb-2">
            <span className="text-xl">{selectedModelData.icon}</span>
            <span className="font-medium text-[#171717]">{selectedModelData.name}</span>
          </div>
          <p className="text-sm text-[#6B7280]">
            Your video will be generated at {selectedModelData.resolution} resolution
            {selectedModelData.audioSupported && ' with audio support'}. 
            Estimated generation time: 1-3 minutes.
          </p>
        </div>
      )}
    </div>
  );
}
