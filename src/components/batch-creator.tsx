'use client';

import { useState, useMemo, useCallback } from 'react';
import Image from 'next/image';
import {
  Layers,
  Check,
  ChevronDown,
  User,
  Mic,
  Settings,
  Play,
  AlertCircle,
  Loader2,
  X,
  FileText,
  Plus,
  Minus,
  DollarSign,
  Clock,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Progress } from '@/components/ui/progress';
import { Checkbox } from '@/components/ui/checkbox';
import type {
  Influencer,
  InfluencerCharacter,
} from '@/lib/supabase/influencer-types';
import type { CharacterVoice } from '@/lib/supabase/voice-types';

// ============================================================================
// Types
// ============================================================================

export interface Script {
  id: string;
  title: string;
  hook: string;
  body: string;
  close: string;
  fullScript: string;
  wordCount: number;
  estimatedDuration: number;
  scriptType: string;
}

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

export interface BatchConfig {
  scriptIds: string[];
  characterId: string | null;
  voiceId: string | null;
  videoSettings: VideoSettings;
}

interface BatchCreatorProps {
  influencers: Influencer[];
  getCharactersForInfluencer: (influencerId: string) => InfluencerCharacter[];
  getVoicesForCharacter: (characterId: string) => CharacterVoice[];
  getScriptsForInfluencer: (influencerId: string) => Script[];
  onStartBatch: (config: BatchConfig) => Promise<void>;
  onClose?: () => void;
  className?: string;
}

// ============================================================================
// Constants
// ============================================================================

const VIDEO_PROVIDERS: {
  id: VideoProvider;
  name: string;
  costPerMinute: number;
}[] = [
  { id: 'runway', name: 'Runway Gen-3', costPerMinute: 0.50 },
  { id: 'kling', name: 'Kling AI', costPerMinute: 0.30 },
  { id: 'pika', name: 'Pika Labs', costPerMinute: 0.25 },
  { id: 'veo', name: 'Google Veo', costPerMinute: 0.80 },
];

// ============================================================================
// Component
// ============================================================================

export function BatchCreator({
  influencers,
  getCharactersForInfluencer,
  getVoicesForCharacter,
  getScriptsForInfluencer,
  onStartBatch,
  onClose,
  className,
}: BatchCreatorProps) {
  // Selection states
  const [selectedInfluencerId, setSelectedInfluencerId] = useState<string | null>(
    null
  );
  const [selectedCharacterId, setSelectedCharacterId] = useState<string | null>(
    null
  );
  const [selectedVoiceId, setSelectedVoiceId] = useState<string | null>(null);
  const [selectedScriptIds, setSelectedScriptIds] = useState<Set<string>>(
    new Set()
  );

  // Video settings
  const [videoSettings, setVideoSettings] = useState<VideoSettings>({
    provider: 'veo',
    aspectRatio: '9:16',
    resolution: '1080p',
    fps: 30,
  });

  // UI states
  const [showInfluencerDropdown, setShowInfluencerDropdown] = useState(false);
  const [showCharacterDropdown, setShowCharacterDropdown] = useState(false);
  const [showVoiceDropdown, setShowVoiceDropdown] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Derived data
  const selectedInfluencer = influencers.find(
    (i) => i.id === selectedInfluencerId
  );
  const characters = selectedInfluencerId
    ? getCharactersForInfluencer(selectedInfluencerId)
    : [];
  const selectedCharacter = characters.find((c) => c.id === selectedCharacterId);
  const voices = selectedCharacterId
    ? getVoicesForCharacter(selectedCharacterId)
    : [];
  const selectedVoice = voices.find((v) => v.id === selectedVoiceId);
  const scripts = selectedInfluencerId
    ? getScriptsForInfluencer(selectedInfluencerId)
    : [];
  const selectedScripts = scripts.filter((s) => selectedScriptIds.has(s.id));
  const selectedProvider = VIDEO_PROVIDERS.find(
    (p) => p.id === videoSettings.provider
  );

  // Calculations
  const totalDuration = useMemo(() => {
    return selectedScripts.reduce((acc, s) => acc + s.estimatedDuration, 0);
  }, [selectedScripts]);

  const totalCost = useMemo(() => {
    if (!selectedProvider) return 0;
    return (totalDuration / 60) * selectedProvider.costPerMinute;
  }, [totalDuration, selectedProvider]);

  // Handlers
  const toggleScript = (scriptId: string) => {
    setSelectedScriptIds((prev) => {
      const next = new Set(prev);
      if (next.has(scriptId)) {
        next.delete(scriptId);
      } else {
        next.add(scriptId);
      }
      return next;
    });
  };

  const selectAllScripts = () => {
    setSelectedScriptIds(new Set(scripts.map((s) => s.id)));
  };

  const clearAllScripts = () => {
    setSelectedScriptIds(new Set());
  };

  const handleStartBatch = useCallback(async () => {
    if (
      selectedScriptIds.size === 0 ||
      !selectedCharacterId ||
      !selectedVoiceId
    ) {
      setError('Please select scripts, a character, and a voice');
      return;
    }

    setIsStarting(true);
    setError(null);

    try {
      await onStartBatch({
        scriptIds: Array.from(selectedScriptIds),
        characterId: selectedCharacterId,
        voiceId: selectedVoiceId,
        videoSettings,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start batch');
    } finally {
      setIsStarting(false);
    }
  }, [
    selectedScriptIds,
    selectedCharacterId,
    selectedVoiceId,
    videoSettings,
    onStartBatch,
  ]);

  const canStart =
    selectedScriptIds.size > 0 && selectedCharacterId && selectedVoiceId;

  return (
    <div className={cn('w-full max-w-4xl mx-auto', className)}>
      {/* Header */}
      <div className="text-center mb-8">
        <div className="inline-flex items-center gap-2 px-4 py-2 bg-[#F8F8F7] rounded-full text-sm text-[#6B6B6B] mb-4">
          <Layers className="h-4 w-4" />
          Batch Production
        </div>
        <h1 className="text-2xl font-semibold text-[#1A1A1A]">
          Create Batch Production
        </h1>
        <p className="text-[#6B6B6B] mt-2">
          Generate multiple videos at once with the same character and settings
        </p>
      </div>

      <div className="bg-white rounded-2xl border border-[#EBEBEB] shadow-sm overflow-hidden">
        <div className="p-6 md:p-8 space-y-8">
          {/* Step 1: Select Influencer */}
          <div>
            <h3 className="text-sm font-medium text-[#1A1A1A] mb-3 flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-[#1A1A1A] text-white text-xs flex items-center justify-center">
                1
              </span>
              Select Influencer
            </h3>
            <div className="relative">
              <button
                onClick={() => setShowInfluencerDropdown(!showInfluencerDropdown)}
                className="w-full p-4 bg-[#F8F8F7] border border-[#EBEBEB] rounded-xl text-left flex items-center justify-between hover:border-[#DCDCDC] transition-all"
              >
                {selectedInfluencer ? (
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-gray-700 to-gray-700 flex items-center justify-center">
                      <User className="h-5 w-5 text-white/50" />
                    </div>
                    <div>
                      <p className="font-medium text-[#1A1A1A]">
                        {selectedInfluencer.name}
                      </p>
                      <p className="text-xs text-[#6B6B6B]">
                        {selectedInfluencer.niche}
                      </p>
                    </div>
                  </div>
                ) : (
                  <span className="text-[#ABABAB]">Select an influencer...</span>
                )}
                <ChevronDown
                  className={cn(
                    'h-5 w-5 text-[#ABABAB] transition-transform',
                    showInfluencerDropdown && 'rotate-180'
                  )}
                />
              </button>

              {showInfluencerDropdown && (
                <>
                  <div
                    className="fixed inset-0 z-10"
                    onClick={() => setShowInfluencerDropdown(false)}
                  />
                  <div className="absolute z-20 top-full left-0 right-0 mt-2 p-2 bg-white border border-[#EBEBEB] rounded-xl shadow-lg max-h-60 overflow-y-auto">
                    {influencers.map((inf) => (
                      <button
                        key={inf.id}
                        onClick={() => {
                          setSelectedInfluencerId(inf.id);
                          setSelectedCharacterId(null);
                          setSelectedVoiceId(null);
                          setSelectedScriptIds(new Set());
                          setShowInfluencerDropdown(false);
                        }}
                        className={cn(
                          'w-full p-3 rounded-xl text-left flex items-center gap-3 transition-all',
                          inf.id === selectedInfluencerId
                            ? 'bg-[#F8F8F7] border border-[#1A1A1A]'
                            : 'hover:bg-[#F8F8F7]'
                        )}
                      >
                        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-gray-700 to-gray-700 flex items-center justify-center">
                          <User className="h-4 w-4 text-white/50" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-[#1A1A1A] truncate">
                            {inf.name}
                          </p>
                          <p className="text-xs text-[#6B6B6B] truncate">
                            {inf.niche}
                          </p>
                        </div>
                        {inf.id === selectedInfluencerId && (
                          <Check className="h-5 w-5 text-[#1A1A1A]" />
                        )}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Step 2: Character & Voice */}
          {selectedInfluencerId && (
            <div className="grid grid-cols-2 gap-4">
              {/* Character */}
              <div>
                <h3 className="text-sm font-medium text-[#1A1A1A] mb-3 flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-[#1A1A1A] text-white text-xs flex items-center justify-center">
                    2
                  </span>
                  Character
                </h3>
                <div className="relative">
                  <button
                    onClick={() =>
                      setShowCharacterDropdown(!showCharacterDropdown)
                    }
                    className="w-full p-4 bg-[#F8F8F7] border border-[#EBEBEB] rounded-xl text-left flex items-center justify-between hover:border-[#DCDCDC] transition-all"
                  >
                    {selectedCharacter ? (
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-gray-100 flex items-center justify-center">
                          <User className="h-5 w-5 text-gray-400" />
                        </div>
                        <p className="font-medium text-[#1A1A1A]">
                          {selectedCharacter.name}
                        </p>
                      </div>
                    ) : (
                      <span className="text-[#ABABAB]">Select...</span>
                    )}
                    <ChevronDown
                      className={cn(
                        'h-5 w-5 text-[#ABABAB] transition-transform',
                        showCharacterDropdown && 'rotate-180'
                      )}
                    />
                  </button>

                  {showCharacterDropdown && (
                    <>
                      <div
                        className="fixed inset-0 z-10"
                        onClick={() => setShowCharacterDropdown(false)}
                      />
                      <div className="absolute z-20 top-full left-0 right-0 mt-2 p-2 bg-white border border-[#EBEBEB] rounded-xl shadow-lg max-h-60 overflow-y-auto">
                        {characters.map((char) => (
                          <button
                            key={char.id}
                            onClick={() => {
                              setSelectedCharacterId(char.id);
                              setSelectedVoiceId(null);
                              setShowCharacterDropdown(false);
                            }}
                            className={cn(
                              'w-full p-3 rounded-xl text-left flex items-center gap-3 transition-all',
                              char.id === selectedCharacterId
                                ? 'bg-[#F8F8F7] border border-[#1A1A1A]'
                                : 'hover:bg-[#F8F8F7]'
                            )}
                          >
                            <div className="w-8 h-8 rounded-lg bg-gray-100 flex items-center justify-center">
                              <User className="h-4 w-4 text-gray-400" />
                            </div>
                            <p className="font-medium text-[#1A1A1A] truncate">
                              {char.name}
                            </p>
                            {char.id === selectedCharacterId && (
                              <Check className="h-5 w-5 text-[#1A1A1A]" />
                            )}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* Voice */}
              <div>
                <h3 className="text-sm font-medium text-[#1A1A1A] mb-3 flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-[#1A1A1A] text-white text-xs flex items-center justify-center">
                    3
                  </span>
                  Voice
                </h3>
                <div className="relative">
                  <button
                    onClick={() => setShowVoiceDropdown(!showVoiceDropdown)}
                    disabled={!selectedCharacterId}
                    className={cn(
                      'w-full p-4 bg-[#F8F8F7] border border-[#EBEBEB] rounded-xl text-left flex items-center justify-between hover:border-[#DCDCDC] transition-all',
                      !selectedCharacterId && 'opacity-50 cursor-not-allowed'
                    )}
                  >
                    {selectedVoice ? (
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-green-100 flex items-center justify-center">
                          <Mic className="h-5 w-5 text-green-600" />
                        </div>
                        <p className="font-medium text-[#1A1A1A]">
                          {selectedVoice.name}
                        </p>
                      </div>
                    ) : (
                      <span className="text-[#ABABAB]">Select...</span>
                    )}
                    <ChevronDown
                      className={cn(
                        'h-5 w-5 text-[#ABABAB] transition-transform',
                        showVoiceDropdown && 'rotate-180'
                      )}
                    />
                  </button>

                  {showVoiceDropdown && (
                    <>
                      <div
                        className="fixed inset-0 z-10"
                        onClick={() => setShowVoiceDropdown(false)}
                      />
                      <div className="absolute z-20 top-full left-0 right-0 mt-2 p-2 bg-white border border-[#EBEBEB] rounded-xl shadow-lg max-h-60 overflow-y-auto">
                        {voices.length === 0 ? (
                          <p className="p-4 text-center text-sm text-[#ABABAB]">
                            No voices available
                          </p>
                        ) : (
                          voices.map((voice) => (
                            <button
                              key={voice.id}
                              onClick={() => {
                                setSelectedVoiceId(voice.id);
                                setShowVoiceDropdown(false);
                              }}
                              className={cn(
                                'w-full p-3 rounded-xl text-left flex items-center gap-3 transition-all',
                                voice.id === selectedVoiceId
                                  ? 'bg-[#F8F8F7] border border-[#1A1A1A]'
                                  : 'hover:bg-[#F8F8F7]'
                              )}
                            >
                              <div className="w-8 h-8 rounded-lg bg-green-100 flex items-center justify-center">
                                <Mic className="h-4 w-4 text-green-600" />
                              </div>
                              <p className="font-medium text-[#1A1A1A] truncate">
                                {voice.name}
                              </p>
                              {voice.id === selectedVoiceId && (
                                <Check className="h-5 w-5 text-[#1A1A1A]" />
                              )}
                            </button>
                          ))
                        )}
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Step 3: Select Scripts */}
          {selectedInfluencerId && (
            <div>
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-medium text-[#1A1A1A] flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-[#1A1A1A] text-white text-xs flex items-center justify-center">
                    4
                  </span>
                  Select Scripts ({selectedScriptIds.size}/{scripts.length})
                </h3>
                <div className="flex gap-2">
                  <button
                    onClick={selectAllScripts}
                    className="text-xs text-gray-700 hover:text-gray-800"
                  >
                    Select all
                  </button>
                  <span className="text-[#EBEBEB]">|</span>
                  <button
                    onClick={clearAllScripts}
                    className="text-xs text-[#6B6B6B] hover:text-[#1A1A1A]"
                  >
                    Clear
                  </button>
                </div>
              </div>

              {scripts.length === 0 ? (
                <div className="p-8 text-center border-2 border-dashed border-[#EBEBEB] rounded-xl">
                  <FileText className="h-8 w-8 text-[#ABABAB] mx-auto mb-2" />
                  <p className="text-sm text-[#6B6B6B]">
                    No scripts available for this influencer
                  </p>
                </div>
              ) : (
                <div className="space-y-2 max-h-60 overflow-y-auto p-1">
                  {scripts.map((script) => (
                    <button
                      key={script.id}
                      onClick={() => toggleScript(script.id)}
                      className={cn(
                        'w-full p-3 rounded-xl border-2 text-left flex items-start gap-3 transition-all',
                        selectedScriptIds.has(script.id)
                          ? 'border-[#1A1A1A] bg-[#F8F8F7]'
                          : 'border-[#EBEBEB] hover:border-[#DCDCDC]'
                      )}
                    >
                      <div
                        className={cn(
                          'w-5 h-5 rounded border-2 flex items-center justify-center flex-shrink-0 mt-0.5',
                          selectedScriptIds.has(script.id)
                            ? 'border-[#1A1A1A] bg-[#1A1A1A]'
                            : 'border-[#DCDCDC]'
                        )}
                      >
                        {selectedScriptIds.has(script.id) && (
                          <Check className="h-3 w-3 text-white" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-[#1A1A1A] truncate">
                          {script.title || 'Untitled Script'}
                        </p>
                        <p className="text-xs text-[#6B6B6B] line-clamp-1 mt-0.5">
                          {script.hook}
                        </p>
                        <div className="flex gap-3 mt-1 text-xs text-[#ABABAB]">
                          <span>{script.scriptType}</span>
                          <span>{script.wordCount} words</span>
                          <span>~{Math.round(script.estimatedDuration)}s</span>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Step 4: Video Settings */}
          {selectedScriptIds.size > 0 && (
            <div>
              <h3 className="text-sm font-medium text-[#1A1A1A] mb-3 flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-[#1A1A1A] text-white text-xs flex items-center justify-center">
                  5
                </span>
                Video Settings
              </h3>

              <div className="p-4 bg-[#F8F8F7] rounded-xl space-y-4">
                {/* Provider */}
                <div>
                  <label className="block text-xs text-[#6B6B6B] mb-2">
                    Provider
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {VIDEO_PROVIDERS.map((provider) => (
                      <button
                        key={provider.id}
                        onClick={() =>
                          setVideoSettings((prev) => ({
                            ...prev,
                            provider: provider.id,
                          }))
                        }
                        className={cn(
                          'px-3 py-2 rounded-lg text-sm transition-all',
                          videoSettings.provider === provider.id
                            ? 'bg-[#1A1A1A] text-white'
                            : 'bg-white text-[#1A1A1A] border border-[#EBEBEB] hover:border-[#DCDCDC]'
                        )}
                      >
                        {provider.name}
                        <span className="ml-1 text-xs opacity-70">
                          ${provider.costPerMinute}/m
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Aspect Ratio */}
                <div>
                  <label className="block text-xs text-[#6B6B6B] mb-2">
                    Aspect Ratio
                  </label>
                  <div className="flex gap-2">
                    {(['9:16', '16:9', '1:1', '4:5'] as AspectRatio[]).map(
                      (ratio) => (
                        <button
                          key={ratio}
                          onClick={() =>
                            setVideoSettings((prev) => ({
                              ...prev,
                              aspectRatio: ratio,
                            }))
                          }
                          className={cn(
                            'px-3 py-2 rounded-lg text-sm font-mono transition-all',
                            videoSettings.aspectRatio === ratio
                              ? 'bg-[#1A1A1A] text-white'
                              : 'bg-white text-[#1A1A1A] border border-[#EBEBEB] hover:border-[#DCDCDC]'
                          )}
                        >
                          {ratio}
                        </button>
                      )
                    )}
                  </div>
                </div>

                {/* Resolution & FPS */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs text-[#6B6B6B] mb-2">
                      Resolution
                    </label>
                    <div className="flex gap-2">
                      {(['720p', '1080p', '4k'] as Resolution[]).map((res) => (
                        <button
                          key={res}
                          onClick={() =>
                            setVideoSettings((prev) => ({
                              ...prev,
                              resolution: res,
                            }))
                          }
                          className={cn(
                            'flex-1 py-2 rounded-lg text-sm transition-all',
                            videoSettings.resolution === res
                              ? 'bg-[#1A1A1A] text-white'
                              : 'bg-white text-[#1A1A1A] border border-[#EBEBEB] hover:border-[#DCDCDC]'
                          )}
                        >
                          {res}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs text-[#6B6B6B] mb-2">
                      Frame Rate
                    </label>
                    <div className="flex gap-2">
                      {([24, 30, 60] as FPS[]).map((fps) => (
                        <button
                          key={fps}
                          onClick={() =>
                            setVideoSettings((prev) => ({ ...prev, fps }))
                          }
                          className={cn(
                            'flex-1 py-2 rounded-lg text-sm transition-all',
                            videoSettings.fps === fps
                              ? 'bg-[#1A1A1A] text-white'
                              : 'bg-white text-[#1A1A1A] border border-[#EBEBEB] hover:border-[#DCDCDC]'
                          )}
                        >
                          {fps}fps
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Summary */}
          {selectedScriptIds.size > 0 && (
            <div className="p-6 bg-gradient-to-r from-gray-50 to-gray-100 rounded-xl border border-gray-300">
              <h3 className="font-medium text-gray-900 mb-4">Batch Summary</h3>
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <p className="text-xs text-gray-700 mb-1">Videos</p>
                  <p className="text-2xl font-bold text-gray-900">
                    {selectedScriptIds.size}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-gray-700 mb-1">Total Duration</p>
                  <p className="text-2xl font-bold text-gray-900">
                    {Math.round(totalDuration / 60)}m {Math.round(totalDuration % 60)}s
                  </p>
                </div>
                <div>
                  <p className="text-xs text-gray-700 mb-1">Est. Cost</p>
                  <p className="text-2xl font-bold text-gray-900">
                    ${totalCost.toFixed(2)}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Error */}
          {error && (
            <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-600 flex items-start gap-2">
              <AlertCircle className="h-5 w-5 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 md:px-8 py-4 border-t border-[#EBEBEB]">
          {onClose && (
            <button
              onClick={onClose}
              className="px-4 py-2 text-[#6B6B6B] hover:text-[#1A1A1A]"
            >
              Cancel
            </button>
          )}
          <button
            onClick={handleStartBatch}
            disabled={!canStart || isStarting}
            className="px-6 py-3 bg-[#1A1A1A] hover:bg-[#333] text-white font-medium rounded-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 ml-auto"
          >
            {isStarting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Starting Batch...
              </>
            ) : (
              <>
                <Play className="h-4 w-4" />
                Start Batch ({selectedScriptIds.size} videos)
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

export default BatchCreator;
