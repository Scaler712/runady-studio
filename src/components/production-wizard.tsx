'use client';

import { useState, useCallback, useMemo } from 'react';
import Image from 'next/image';
import {
  ArrowRight,
  ArrowLeft,
  Check,
  Sparkles,
  User,
  ChevronDown,
  Mic,
  FileText,
  Video,
  Settings,
  Captions,
  Music,
  Play,
  Plus,
  Clock,
  DollarSign,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Progress } from '@/components/ui/progress';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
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
export type CaptionPosition = 'top' | 'middle' | 'bottom';
export type CaptionAnimation = 'none' | 'fade' | 'pop' | 'slide' | 'bounce';

export interface CaptionStyle {
  enabled: boolean;
  fontFamily: string;
  fontSize: number;
  color: string;
  backgroundColor: string;
  position: CaptionPosition;
  animation: CaptionAnimation;
}

export interface MusicSettings {
  enabled: boolean;
  trackId: string | null;
  trackName: string | null;
  volume: number;
}

export interface VideoSettings {
  provider: VideoProvider;
  aspectRatio: AspectRatio;
  resolution: Resolution;
  fps: FPS;
}

export interface ProductionConfig {
  influencerId: string | null;
  characterId: string | null;
  scriptId: string | null;
  voiceId: string | null;
  videoSettings: VideoSettings;
  captionStyle: CaptionStyle;
  musicSettings: MusicSettings;
}

interface ProductionWizardProps {
  influencers: Influencer[];
  getCharactersForInfluencer: (influencerId: string) => InfluencerCharacter[];
  getVoicesForCharacter: (characterId: string) => CharacterVoice[];
  getScriptsForInfluencer: (influencerId: string) => Script[];
  onGenerate?: (config: ProductionConfig) => void;
  onClose?: () => void;
  className?: string;
}

interface StepIndicatorProps {
  currentStep: number;
  totalSteps: number;
  stepLabels: string[];
}

// ============================================================================
// Constants
// ============================================================================

const VIDEO_PROVIDERS: {
  id: VideoProvider;
  name: string;
  description: string;
  costPerMinute: number;
}[] = [
  {
    id: 'runway',
    name: 'Runway Gen-3',
    description: 'Fast generation, good motion',
    costPerMinute: 0.50,
  },
  {
    id: 'kling',
    name: 'Kling AI',
    description: 'Realistic movements, affordable',
    costPerMinute: 0.30,
  },
  {
    id: 'pika',
    name: 'Pika Labs',
    description: 'Creative effects, stylized output',
    costPerMinute: 0.25,
  },
  {
    id: 'veo',
    name: 'Google Veo',
    description: 'High consistency, natural motion',
    costPerMinute: 0.80,
  },
];

const ASPECT_RATIOS: { id: AspectRatio; name: string; icon: string }[] = [
  { id: '9:16', name: 'Portrait', icon: '9:16' },
  { id: '16:9', name: 'Landscape', icon: '16:9' },
  { id: '1:1', name: 'Square', icon: '1:1' },
  { id: '4:5', name: 'Instagram', icon: '4:5' },
];

const RESOLUTIONS: { id: Resolution; name: string }[] = [
  { id: '720p', name: '720p HD' },
  { id: '1080p', name: '1080p Full HD' },
  { id: '4k', name: '4K Ultra HD' },
];

const FPS_OPTIONS: { id: FPS; name: string }[] = [
  { id: 24, name: '24 fps (Cinematic)' },
  { id: 30, name: '30 fps (Standard)' },
  { id: 60, name: '60 fps (Smooth)' },
];

const FONT_FAMILIES = [
  'Inter',
  'Roboto',
  'Open Sans',
  'Montserrat',
  'Poppins',
  'Bebas Neue',
  'Oswald',
];

const CAPTION_ANIMATIONS: { id: CaptionAnimation; name: string }[] = [
  { id: 'none', name: 'None' },
  { id: 'fade', name: 'Fade In' },
  { id: 'pop', name: 'Pop' },
  { id: 'slide', name: 'Slide Up' },
  { id: 'bounce', name: 'Bounce' },
];

const MUSIC_TRACKS = [
  { id: 'upbeat-1', name: 'Upbeat Energy', duration: '2:30' },
  { id: 'chill-1', name: 'Chill Vibes', duration: '3:00' },
  { id: 'motivational-1', name: 'Motivational', duration: '2:45' },
  { id: 'corporate-1', name: 'Corporate Clean', duration: '2:15' },
  { id: 'emotional-1', name: 'Emotional Journey', duration: '3:30' },
];

// ============================================================================
// Step Indicator
// ============================================================================

function StepIndicator({
  currentStep,
  totalSteps,
  stepLabels,
}: StepIndicatorProps) {
  return (
    <div className="flex items-center justify-center gap-1 mb-6">
      {Array.from({ length: totalSteps }, (_, i) => {
        const stepNum = i + 1;
        const isActive = stepNum === currentStep;
        const isCompleted = stepNum < currentStep;

        return (
          <div key={stepNum} className="flex items-center">
            <div className="flex flex-col items-center">
              <div
                className={cn(
                  'w-8 h-8 rounded-full flex items-center justify-center text-xs font-medium transition-all',
                  isActive
                    ? 'bg-[#171717] text-white'
                    : isCompleted
                      ? 'bg-green-500 text-white'
                      : 'bg-[#F3F4F6] text-[#9CA3AF] border border-[rgba(34,42,53,0.06)]'
                )}
              >
                {isCompleted ? <Check className="h-4 w-4" /> : stepNum}
              </div>
              <span
                className={cn(
                  'text-[10px] mt-1 max-w-[60px] text-center',
                  isActive ? 'text-[#171717] font-medium' : 'text-[#9CA3AF]'
                )}
              >
                {stepLabels[i]}
              </span>
            </div>
            {stepNum < totalSteps && (
              <div
                className={cn(
                  'w-6 h-0.5 mx-0.5 mb-5',
                  isCompleted ? 'bg-green-500' : 'bg-[#E5E7EB]'
                )}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

// ============================================================================
// Main Component
// ============================================================================

export function ProductionWizard({
  influencers,
  getCharactersForInfluencer,
  getVoicesForCharacter,
  getScriptsForInfluencer,
  onGenerate,
  onClose,
  className,
}: ProductionWizardProps) {
  // Step state
  const [step, setStep] = useState(1);
  const totalSteps = 6;
  const stepLabels = ['Character', 'Script', 'Voice', 'Video', 'Post', 'Review'];

  // Loading and error states
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Dropdown states
  const [showInfluencerDropdown, setShowInfluencerDropdown] = useState(false);
  const [showCharacterDropdown, setShowCharacterDropdown] = useState(false);
  const [showVoiceDropdown, setShowVoiceDropdown] = useState(false);
  const [showScriptDropdown, setShowScriptDropdown] = useState(false);

  // Config state
  const [config, setConfig] = useState<ProductionConfig>({
    influencerId: null,
    characterId: null,
    scriptId: null,
    voiceId: null,
    videoSettings: {
      provider: 'veo',
      aspectRatio: '9:16',
      resolution: '1080p',
      fps: 30,
    },
    captionStyle: {
      enabled: true,
      fontFamily: 'Inter',
      fontSize: 24,
      color: '#FFFFFF',
      backgroundColor: '#000000',
      position: 'bottom',
      animation: 'pop',
    },
    musicSettings: {
      enabled: false,
      trackId: null,
      trackName: null,
      volume: 30,
    },
  });

  // Derived state
  const selectedInfluencer = influencers.find(
    (i) => i.id === config.influencerId
  );
  const characters = config.influencerId
    ? getCharactersForInfluencer(config.influencerId)
    : [];
  const selectedCharacter = characters.find((c) => c.id === config.characterId);
  const voices = config.characterId
    ? getVoicesForCharacter(config.characterId)
    : [];
  const selectedVoice = voices.find((v) => v.id === config.voiceId);
  const scripts = config.influencerId
    ? getScriptsForInfluencer(config.influencerId)
    : [];
  const selectedScript = scripts.find((s) => s.id === config.scriptId);
  const selectedProvider = VIDEO_PROVIDERS.find(
    (p) => p.id === config.videoSettings.provider
  );

  // Cost estimation
  const estimatedCost = useMemo(() => {
    if (!selectedScript || !selectedProvider) return 0;
    const durationMinutes = selectedScript.estimatedDuration / 60;
    return durationMinutes * selectedProvider.costPerMinute;
  }, [selectedScript, selectedProvider]);

  // Navigation
  const canProceed = useCallback(() => {
    switch (step) {
      case 1:
        return config.influencerId && config.characterId;
      case 2:
        return config.scriptId;
      case 3:
        return config.voiceId;
      case 4:
        return true;
      case 5:
        return true;
      case 6:
        return true;
      default:
        return false;
    }
  }, [step, config]);

  const handleBack = () => {
    if (step > 1) setStep(step - 1);
  };

  const handleNext = () => {
    if (canProceed() && step < totalSteps) {
      setStep(step + 1);
      setError(null);
    }
  };

  const handleGenerate = useCallback(async () => {
    setIsGenerating(true);
    setError(null);
    try {
      await onGenerate?.(config);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Generation failed');
    } finally {
      setIsGenerating(false);
    }
  }, [config, onGenerate]);

  // ============================================================================
  // Render
  // ============================================================================

  return (
    <div className={cn('w-full max-w-4xl mx-auto', className)}>
      {/* Header */}
      <div className="text-center mb-8">
        <div className="inline-flex items-center gap-2 px-4 py-2 bg-[#F3F4F6] rounded-full text-sm text-[#374151] mb-4">
          <Video className="h-4 w-4" />
          Video Production
        </div>
        <h1 className="text-2xl font-semibold text-[#171717]">
          Create New Production
        </h1>
        <p className="text-[#374151] mt-2">
          Configure your AI influencer video settings
        </p>
      </div>

      {/* Progress */}
      <StepIndicator
        currentStep={step}
        totalSteps={totalSteps}
        stepLabels={stepLabels}
      />

      {/* Content */}
      <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] shadow-sm overflow-hidden">
        {/* Step 1: Select Influencer & Character */}
        {step === 1 && (
          <div className="p-6 md:p-8">
            <div className="text-center mb-6">
              <h2 className="text-xl font-semibold text-[#171717]">
                Select Character
              </h2>
              <p className="text-[#374151] mt-1">
                Choose the influencer and character for this video
              </p>
            </div>

            <div className="space-y-6 max-w-xl mx-auto">
              {/* Influencer Selection */}
              <div>
                <label className="block text-sm font-medium text-[#171717] mb-2">
                  Influencer <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <button
                    onClick={() =>
                      setShowInfluencerDropdown(!showInfluencerDropdown)
                    }
                    className="w-full p-4 bg-[#F3F4F6] border border-[rgba(34,42,53,0.06)] rounded-xl text-left flex items-center justify-between hover:border-[#DCDCDC] transition-all"
                  >
                    {selectedInfluencer ? (
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#374151] to-[#374151] flex items-center justify-center">
                          <User className="h-5 w-5 text-white/50" />
                        </div>
                        <div>
                          <p className="font-medium text-[#171717]">
                            {selectedInfluencer.name}
                          </p>
                          <p className="text-xs text-[#374151]">
                            {selectedInfluencer.niche}
                          </p>
                        </div>
                      </div>
                    ) : (
                      <span className="text-[#9CA3AF]">
                        Select an influencer...
                      </span>
                    )}
                    <ChevronDown
                      className={cn(
                        'h-5 w-5 text-[#9CA3AF] transition-transform',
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
                      <div className="absolute z-20 top-full left-0 right-0 mt-2 p-2 bg-white border border-[rgba(34,42,53,0.06)] rounded-xl shadow-lg max-h-60 overflow-y-auto">
                        {influencers.length === 0 ? (
                          <p className="p-4 text-center text-sm text-[#9CA3AF]">
                            No influencers available
                          </p>
                        ) : (
                          <div className="space-y-1">
                            {influencers.map((inf) => (
                              <button
                                key={inf.id}
                                onClick={() => {
                                  setConfig((prev) => ({
                                    ...prev,
                                    influencerId: inf.id,
                                    characterId: null,
                                    voiceId: null,
                                    scriptId: null,
                                  }));
                                  setShowInfluencerDropdown(false);
                                }}
                                className={cn(
                                  'w-full p-3 rounded-xl text-left flex items-center gap-3 transition-all',
                                  inf.id === config.influencerId
                                    ? 'bg-[#F3F4F6] border border-[#171717]'
                                    : 'hover:bg-[#F3F4F6]'
                                )}
                              >
                                <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#374151] to-[#374151] flex items-center justify-center">
                                  <User className="h-4 w-4 text-white/50" />
                                </div>
                                <div className="flex-1 min-w-0">
                                  <p className="font-medium text-[#171717] truncate">
                                    {inf.name}
                                  </p>
                                  <p className="text-xs text-[#374151] truncate">
                                    {inf.niche}
                                  </p>
                                </div>
                                {inf.id === config.influencerId && (
                                  <Check className="h-5 w-5 text-[#171717] flex-shrink-0" />
                                )}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* Character Selection */}
              {characters.length > 0 && (
                <div>
                  <label className="block text-sm font-medium text-[#171717] mb-2">
                    Character <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <button
                      onClick={() =>
                        setShowCharacterDropdown(!showCharacterDropdown)
                      }
                      className="w-full p-4 bg-[#F3F4F6] border border-[rgba(34,42,53,0.06)] rounded-xl text-left flex items-center justify-between hover:border-[#DCDCDC] transition-all"
                    >
                      {selectedCharacter ? (
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl overflow-hidden bg-[#F3F4F6]">
                            {selectedCharacter.settings?.primary_setting ? (
                              <Image
                                src="/placeholder-character.jpg"
                                alt={selectedCharacter.name}
                                width={40}
                                height={40}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center">
                                <User className="h-5 w-5 text-[#9CA3AF]" />
                              </div>
                            )}
                          </div>
                          <div>
                            <p className="font-medium text-[#171717]">
                              {selectedCharacter.name}
                            </p>
                            {selectedCharacter.concept && (
                              <p className="text-xs text-[#374151] truncate max-w-[200px]">
                                {selectedCharacter.concept}
                              </p>
                            )}
                          </div>
                        </div>
                      ) : (
                        <span className="text-[#9CA3AF]">
                          Select a character...
                        </span>
                      )}
                      <ChevronDown
                        className={cn(
                          'h-5 w-5 text-[#9CA3AF] transition-transform',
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
                        <div className="absolute z-20 top-full left-0 right-0 mt-2 p-2 bg-white border border-[rgba(34,42,53,0.06)] rounded-xl shadow-lg max-h-60 overflow-y-auto">
                          {characters.map((char) => (
                            <button
                              key={char.id}
                              onClick={() => {
                                setConfig((prev) => ({
                                  ...prev,
                                  characterId: char.id,
                                  voiceId: null,
                                }));
                                setShowCharacterDropdown(false);
                              }}
                              className={cn(
                                'w-full p-3 rounded-xl text-left flex items-center gap-3 transition-all',
                                char.id === config.characterId
                                  ? 'bg-[#F3F4F6] border border-[#171717]'
                                  : 'hover:bg-[#F3F4F6]'
                              )}
                            >
                              <div className="w-8 h-8 rounded-lg bg-[#F3F4F6] flex items-center justify-center">
                                <User className="h-4 w-4 text-[#9CA3AF]" />
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="font-medium text-[#171717] truncate">
                                  {char.name}
                                </p>
                                {char.concept && (
                                  <p className="text-xs text-[#374151] truncate">
                                    {char.concept}
                                  </p>
                                )}
                              </div>
                              {char.id === config.characterId && (
                                <Check className="h-5 w-5 text-[#171717]" />
                              )}
                            </button>
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                </div>
              )}

              {config.influencerId && characters.length === 0 && (
                <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-sm text-amber-700 flex items-center gap-2">
                  <AlertCircle className="h-5 w-5 flex-shrink-0" />
                  <span>No characters found. Create a character first.</span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Step 2: Select Script */}
        {step === 2 && (
          <div className="p-6 md:p-8">
            <div className="text-center mb-6">
              <h2 className="text-xl font-semibold text-[#171717]">
                Select Script
              </h2>
              <p className="text-[#374151] mt-1">
                Choose an existing script or create a new one
              </p>
            </div>

            <div className="space-y-6 max-w-xl mx-auto">
              <div className="relative">
                <button
                  onClick={() => setShowScriptDropdown(!showScriptDropdown)}
                  className="w-full p-4 bg-[#F3F4F6] border border-[rgba(34,42,53,0.06)] rounded-xl text-left flex items-center justify-between hover:border-[#DCDCDC] transition-all"
                >
                  {selectedScript ? (
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-blue-100 flex items-center justify-center">
                        <FileText className="h-5 w-5 text-blue-600" />
                      </div>
                      <div>
                        <p className="font-medium text-[#171717]">
                          {selectedScript.title || 'Untitled Script'}
                        </p>
                        <p className="text-xs text-[#374151]">
                          {selectedScript.wordCount} words ~
                          {Math.round(selectedScript.estimatedDuration)}s
                        </p>
                      </div>
                    </div>
                  ) : (
                    <span className="text-[#9CA3AF]">Select a script...</span>
                  )}
                  <ChevronDown
                    className={cn(
                      'h-5 w-5 text-[#9CA3AF] transition-transform',
                      showScriptDropdown && 'rotate-180'
                    )}
                  />
                </button>

                {showScriptDropdown && (
                  <>
                    <div
                      className="fixed inset-0 z-10"
                      onClick={() => setShowScriptDropdown(false)}
                    />
                    <div className="absolute z-20 top-full left-0 right-0 mt-2 bg-white border border-[rgba(34,42,53,0.06)] rounded-xl shadow-lg max-h-80 overflow-y-auto">
                      <div className="p-2 border-b border-[rgba(34,42,53,0.06)]">
                        <button className="w-full p-3 rounded-xl text-left flex items-center gap-3 text-[#374151] hover:bg-[#F9FAFB] transition-all">
                          <Plus className="h-5 w-5" />
                          <span className="font-medium">Create New Script</span>
                        </button>
                      </div>
                      <div className="p-2">
                        {scripts.length === 0 ? (
                          <p className="p-4 text-center text-sm text-[#9CA3AF]">
                            No scripts available
                          </p>
                        ) : (
                          <div className="space-y-1">
                            {scripts.map((script) => (
                              <button
                                key={script.id}
                                onClick={() => {
                                  setConfig((prev) => ({
                                    ...prev,
                                    scriptId: script.id,
                                  }));
                                  setShowScriptDropdown(false);
                                }}
                                className={cn(
                                  'w-full p-3 rounded-xl text-left flex items-center gap-3 transition-all',
                                  script.id === config.scriptId
                                    ? 'bg-[#F3F4F6] border border-[#171717]'
                                    : 'hover:bg-[#F3F4F6]'
                                )}
                              >
                                <div className="w-8 h-8 rounded-lg bg-blue-100 flex items-center justify-center">
                                  <FileText className="h-4 w-4 text-blue-600" />
                                </div>
                                <div className="flex-1 min-w-0">
                                  <p className="font-medium text-[#171717] truncate">
                                    {script.title || 'Untitled Script'}
                                  </p>
                                  <p className="text-xs text-[#374151]">
                                    {script.scriptType} - {script.wordCount}{' '}
                                    words
                                  </p>
                                </div>
                                {script.id === config.scriptId && (
                                  <Check className="h-5 w-5 text-[#171717]" />
                                )}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </>
                )}
              </div>

              {/* Script Preview */}
              {selectedScript && (
                <div className="p-4 bg-[#F3F4F6] rounded-xl space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-[#9CA3AF] uppercase tracking-wider">
                      Script Preview
                    </span>
                    <span className="text-xs text-[#374151]">
                      <Clock className="inline h-3 w-3 mr-1" />
                      {Math.round(selectedScript.estimatedDuration)}s
                    </span>
                  </div>
                  <div className="space-y-2">
                    <div>
                      <p className="text-xs text-[#374151] font-medium mb-1">
                        Hook
                      </p>
                      <p className="text-sm text-[#171717]">
                        {selectedScript.hook}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-blue-600 font-medium mb-1">
                        Body
                      </p>
                      <p className="text-sm text-[#171717] line-clamp-3">
                        {selectedScript.body}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-green-600 font-medium mb-1">
                        Close
                      </p>
                      <p className="text-sm text-[#171717]">
                        {selectedScript.close}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Step 3: Select Voice */}
        {step === 3 && (
          <div className="p-6 md:p-8">
            <div className="text-center mb-6">
              <h2 className="text-xl font-semibold text-[#171717]">
                Select Voice
              </h2>
              <p className="text-[#374151] mt-1">
                Choose the voice for your video narration
              </p>
            </div>

            <div className="space-y-6 max-w-xl mx-auto">
              <div className="relative">
                <button
                  onClick={() => setShowVoiceDropdown(!showVoiceDropdown)}
                  className="w-full p-4 bg-[#F3F4F6] border border-[rgba(34,42,53,0.06)] rounded-xl text-left flex items-center justify-between hover:border-[#DCDCDC] transition-all"
                >
                  {selectedVoice ? (
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-green-100 flex items-center justify-center">
                        <Mic className="h-5 w-5 text-green-600" />
                      </div>
                      <div>
                        <p className="font-medium text-[#171717]">
                          {selectedVoice.name}
                        </p>
                        <p className="text-xs text-[#374151]">
                          {selectedVoice.provider}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <span className="text-[#9CA3AF]">Select a voice...</span>
                  )}
                  <ChevronDown
                    className={cn(
                      'h-5 w-5 text-[#9CA3AF] transition-transform',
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
                    <div className="absolute z-20 top-full left-0 right-0 mt-2 bg-white border border-[rgba(34,42,53,0.06)] rounded-xl shadow-lg max-h-80 overflow-y-auto">
                      <div className="p-2 border-b border-[rgba(34,42,53,0.06)]">
                        <button className="w-full p-3 rounded-xl text-left flex items-center gap-3 text-[#374151] hover:bg-[#F9FAFB] transition-all">
                          <Plus className="h-5 w-5" />
                          <span className="font-medium">Create New Voice</span>
                        </button>
                      </div>
                      <div className="p-2">
                        {voices.length === 0 ? (
                          <p className="p-4 text-center text-sm text-[#9CA3AF]">
                            No voices available for this character
                          </p>
                        ) : (
                          <div className="space-y-1">
                            {voices.map((voice) => (
                              <button
                                key={voice.id}
                                onClick={() => {
                                  setConfig((prev) => ({
                                    ...prev,
                                    voiceId: voice.id,
                                  }));
                                  setShowVoiceDropdown(false);
                                }}
                                className={cn(
                                  'w-full p-3 rounded-xl text-left flex items-center gap-3 transition-all',
                                  voice.id === config.voiceId
                                    ? 'bg-[#F3F4F6] border border-[#171717]'
                                    : 'hover:bg-[#F3F4F6]'
                                )}
                              >
                                <div className="w-8 h-8 rounded-lg bg-green-100 flex items-center justify-center">
                                  <Mic className="h-4 w-4 text-green-600" />
                                </div>
                                <div className="flex-1 min-w-0">
                                  <p className="font-medium text-[#171717] truncate">
                                    {voice.name}
                                  </p>
                                  <p className="text-xs text-[#374151]">
                                    {voice.provider}
                                  </p>
                                </div>
                                {voice.sample_audio_url && (
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      // Play audio preview
                                    }}
                                    className="p-2 rounded-lg bg-[#E5E7EB] hover:bg-[#DCDCDC] transition-all"
                                  >
                                    <Play className="h-3 w-3 text-[#171717]" />
                                  </button>
                                )}
                                {voice.id === config.voiceId && (
                                  <Check className="h-5 w-5 text-[#171717]" />
                                )}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </>
                )}
              </div>

              {/* Voice Preview */}
              {selectedVoice && selectedVoice.sample_audio_url && (
                <div className="p-4 bg-[#F3F4F6] rounded-xl">
                  <p className="text-xs font-medium text-[#9CA3AF] uppercase tracking-wider mb-3">
                    Voice Preview
                  </p>
                  <div className="flex items-center gap-4">
                    <button className="w-12 h-12 rounded-full bg-green-500 text-white flex items-center justify-center hover:bg-green-600 transition-all">
                      <Play className="h-5 w-5" />
                    </button>
                    <div className="flex-1">
                      <div className="h-2 bg-[#E5E7EB] rounded-full overflow-hidden">
                        <div
                          className="h-full bg-green-500 rounded-full"
                          style={{ width: '0%' }}
                        />
                      </div>
                      <p className="text-xs text-[#374151] mt-1">
                        {selectedVoice.sample_duration_seconds || 0}s sample
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Step 4: Video Settings */}
        {step === 4 && (
          <div className="p-6 md:p-8">
            <div className="text-center mb-6">
              <h2 className="text-xl font-semibold text-[#171717]">
                Video Settings
              </h2>
              <p className="text-[#374151] mt-1">
                Configure your video generation settings
              </p>
            </div>

            <div className="space-y-8 max-w-2xl mx-auto">
              {/* Provider Selection */}
              <div>
                <label className="block text-sm font-medium text-[#171717] mb-3">
                  Video Provider
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {VIDEO_PROVIDERS.map((provider) => (
                    <button
                      key={provider.id}
                      onClick={() =>
                        setConfig((prev) => ({
                          ...prev,
                          videoSettings: {
                            ...prev.videoSettings,
                            provider: provider.id,
                          },
                        }))
                      }
                      className={cn(
                        'p-4 rounded-xl border-2 text-left transition-all',
                        config.videoSettings.provider === provider.id
                          ? 'border-[#171717] bg-[#F3F4F6]'
                          : 'border-[rgba(34,42,53,0.06)] hover:border-[#DCDCDC]'
                      )}
                    >
                      <p className="font-medium text-[#171717]">
                        {provider.name}
                      </p>
                      <p className="text-xs text-[#374151] mt-1">
                        {provider.description}
                      </p>
                      <p className="text-xs text-[#374151] mt-2">
                        ${provider.costPerMinute.toFixed(2)}/min
                      </p>
                    </button>
                  ))}
                </div>
              </div>

              {/* Aspect Ratio */}
              <div>
                <label className="block text-sm font-medium text-[#171717] mb-3">
                  Aspect Ratio
                </label>
                <div className="flex gap-3">
                  {ASPECT_RATIOS.map((ratio) => (
                    <button
                      key={ratio.id}
                      onClick={() =>
                        setConfig((prev) => ({
                          ...prev,
                          videoSettings: {
                            ...prev.videoSettings,
                            aspectRatio: ratio.id,
                          },
                        }))
                      }
                      className={cn(
                        'flex-1 py-3 px-4 rounded-xl border-2 text-center transition-all',
                        config.videoSettings.aspectRatio === ratio.id
                          ? 'border-[#171717] bg-[#F3F4F6]'
                          : 'border-[rgba(34,42,53,0.06)] hover:border-[#DCDCDC]'
                      )}
                    >
                      <p className="text-lg font-mono text-[#171717]">
                        {ratio.icon}
                      </p>
                      <p className="text-xs text-[#374151] mt-1">{ratio.name}</p>
                    </button>
                  ))}
                </div>
              </div>

              {/* Resolution & FPS */}
              <div className="grid grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-[#171717] mb-3">
                    Resolution
                  </label>
                  <div className="space-y-2">
                    {RESOLUTIONS.map((res) => (
                      <button
                        key={res.id}
                        onClick={() =>
                          setConfig((prev) => ({
                            ...prev,
                            videoSettings: {
                              ...prev.videoSettings,
                              resolution: res.id,
                            },
                          }))
                        }
                        className={cn(
                          'w-full py-2 px-4 rounded-xl border-2 text-left transition-all',
                          config.videoSettings.resolution === res.id
                            ? 'border-[#171717] bg-[#F3F4F6]'
                            : 'border-[rgba(34,42,53,0.06)] hover:border-[#DCDCDC]'
                        )}
                      >
                        <p className="text-sm font-medium text-[#171717]">
                          {res.name}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#171717] mb-3">
                    Frame Rate
                  </label>
                  <div className="space-y-2">
                    {FPS_OPTIONS.map((fps) => (
                      <button
                        key={fps.id}
                        onClick={() =>
                          setConfig((prev) => ({
                            ...prev,
                            videoSettings: {
                              ...prev.videoSettings,
                              fps: fps.id,
                            },
                          }))
                        }
                        className={cn(
                          'w-full py-2 px-4 rounded-xl border-2 text-left transition-all',
                          config.videoSettings.fps === fps.id
                            ? 'border-[#171717] bg-[#F3F4F6]'
                            : 'border-[rgba(34,42,53,0.06)] hover:border-[#DCDCDC]'
                        )}
                      >
                        <p className="text-sm font-medium text-[#171717]">
                          {fps.name}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Step 5: Post-Processing */}
        {step === 5 && (
          <div className="p-6 md:p-8">
            <div className="text-center mb-6">
              <h2 className="text-xl font-semibold text-[#171717]">
                Post-Processing
              </h2>
              <p className="text-[#374151] mt-1">
                Configure captions and background music
              </p>
            </div>

            <div className="space-y-8 max-w-2xl mx-auto">
              {/* Captions */}
              <div className="p-6 bg-[#F3F4F6] rounded-xl">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <Captions className="h-5 w-5 text-[#171717]" />
                    <span className="font-medium text-[#171717]">Captions</span>
                  </div>
                  <Switch
                    checked={config.captionStyle.enabled}
                    onCheckedChange={(enabled) =>
                      setConfig((prev) => ({
                        ...prev,
                        captionStyle: { ...prev.captionStyle, enabled },
                      }))
                    }
                  />
                </div>

                {config.captionStyle.enabled && (
                  <div className="space-y-4 pt-4 border-t border-[rgba(34,42,53,0.06)]">
                    {/* Font Family */}
                    <div>
                      <label className="block text-xs font-medium text-[#374151] mb-2">
                        Font Family
                      </label>
                      <div className="flex flex-wrap gap-2">
                        {FONT_FAMILIES.map((font) => (
                          <button
                            key={font}
                            onClick={() =>
                              setConfig((prev) => ({
                                ...prev,
                                captionStyle: {
                                  ...prev.captionStyle,
                                  fontFamily: font,
                                },
                              }))
                            }
                            className={cn(
                              'px-3 py-1.5 rounded-lg text-sm transition-all',
                              config.captionStyle.fontFamily === font
                                ? 'bg-[#171717] text-white'
                                : 'bg-white text-[#374151] hover:bg-[#F3F4F6]'
                            )}
                            style={{ fontFamily: font }}
                          >
                            {font}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Font Size */}
                    <div>
                      <label className="block text-xs font-medium text-[#374151] mb-2">
                        Font Size: {config.captionStyle.fontSize}px
                      </label>
                      <Slider
                        value={[config.captionStyle.fontSize]}
                        onValueChange={([value]) =>
                          setConfig((prev) => ({
                            ...prev,
                            captionStyle: {
                              ...prev.captionStyle,
                              fontSize: value,
                            },
                          }))
                        }
                        min={16}
                        max={48}
                        step={2}
                        className="w-full"
                      />
                    </div>

                    {/* Colors */}
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-[#374151] mb-2">
                          Text Color
                        </label>
                        <input
                          type="color"
                          value={config.captionStyle.color}
                          onChange={(e) =>
                            setConfig((prev) => ({
                              ...prev,
                              captionStyle: {
                                ...prev.captionStyle,
                                color: e.target.value,
                              },
                            }))
                          }
                          className="w-full h-10 rounded-lg cursor-pointer"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#374151] mb-2">
                          Background Color
                        </label>
                        <input
                          type="color"
                          value={config.captionStyle.backgroundColor}
                          onChange={(e) =>
                            setConfig((prev) => ({
                              ...prev,
                              captionStyle: {
                                ...prev.captionStyle,
                                backgroundColor: e.target.value,
                              },
                            }))
                          }
                          className="w-full h-10 rounded-lg cursor-pointer"
                        />
                      </div>
                    </div>

                    {/* Position */}
                    <div>
                      <label className="block text-xs font-medium text-[#374151] mb-2">
                        Position
                      </label>
                      <div className="flex gap-2">
                        {(['top', 'middle', 'bottom'] as CaptionPosition[]).map(
                          (pos) => (
                            <button
                              key={pos}
                              onClick={() =>
                                setConfig((prev) => ({
                                  ...prev,
                                  captionStyle: {
                                    ...prev.captionStyle,
                                    position: pos,
                                  },
                                }))
                              }
                              className={cn(
                                'flex-1 py-2 rounded-lg text-sm capitalize transition-all',
                                config.captionStyle.position === pos
                                  ? 'bg-[#171717] text-white'
                                  : 'bg-white text-[#374151] hover:bg-[#F3F4F6]'
                              )}
                            >
                              {pos}
                            </button>
                          )
                        )}
                      </div>
                    </div>

                    {/* Animation */}
                    <div>
                      <label className="block text-xs font-medium text-[#374151] mb-2">
                        Animation
                      </label>
                      <div className="flex flex-wrap gap-2">
                        {CAPTION_ANIMATIONS.map((anim) => (
                          <button
                            key={anim.id}
                            onClick={() =>
                              setConfig((prev) => ({
                                ...prev,
                                captionStyle: {
                                  ...prev.captionStyle,
                                  animation: anim.id,
                                },
                              }))
                            }
                            className={cn(
                              'px-3 py-1.5 rounded-lg text-sm transition-all',
                              config.captionStyle.animation === anim.id
                                ? 'bg-[#171717] text-white'
                                : 'bg-white text-[#374151] hover:bg-[#F3F4F6]'
                            )}
                          >
                            {anim.name}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Music */}
              <div className="p-6 bg-[#F3F4F6] rounded-xl">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <Music className="h-5 w-5 text-[#171717]" />
                    <span className="font-medium text-[#171717]">
                      Background Music
                    </span>
                  </div>
                  <Switch
                    checked={config.musicSettings.enabled}
                    onCheckedChange={(enabled) =>
                      setConfig((prev) => ({
                        ...prev,
                        musicSettings: { ...prev.musicSettings, enabled },
                      }))
                    }
                  />
                </div>

                {config.musicSettings.enabled && (
                  <div className="space-y-4 pt-4 border-t border-[rgba(34,42,53,0.06)]">
                    {/* Track Selection */}
                    <div className="space-y-2">
                      {MUSIC_TRACKS.map((track) => (
                        <button
                          key={track.id}
                          onClick={() =>
                            setConfig((prev) => ({
                              ...prev,
                              musicSettings: {
                                ...prev.musicSettings,
                                trackId: track.id,
                                trackName: track.name,
                              },
                            }))
                          }
                          className={cn(
                            'w-full p-3 rounded-xl border-2 text-left flex items-center justify-between transition-all',
                            config.musicSettings.trackId === track.id
                              ? 'border-[#171717] bg-white'
                              : 'border-transparent bg-white hover:border-[rgba(34,42,53,0.06)]'
                          )}
                        >
                          <div className="flex items-center gap-3">
                            <button className="w-8 h-8 rounded-full bg-[#E5E7EB] flex items-center justify-center hover:bg-[#DCDCDC] transition-all">
                              <Play className="h-3 w-3 text-[#171717]" />
                            </button>
                            <span className="text-sm text-[#171717]">
                              {track.name}
                            </span>
                          </div>
                          <span className="text-xs text-[#9CA3AF]">
                            {track.duration}
                          </span>
                        </button>
                      ))}
                    </div>

                    {/* Volume */}
                    <div>
                      <label className="block text-xs font-medium text-[#374151] mb-2">
                        Volume: {config.musicSettings.volume}%
                      </label>
                      <Slider
                        value={[config.musicSettings.volume]}
                        onValueChange={([value]) =>
                          setConfig((prev) => ({
                            ...prev,
                            musicSettings: {
                              ...prev.musicSettings,
                              volume: value,
                            },
                          }))
                        }
                        min={0}
                        max={100}
                        step={5}
                        className="w-full"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Step 6: Review */}
        {step === 6 && (
          <div className="p-6 md:p-8">
            <div className="text-center mb-6">
              <h2 className="text-xl font-semibold text-[#171717]">
                Review & Generate
              </h2>
              <p className="text-[#374151] mt-1">
                Confirm your settings before generating
              </p>
            </div>

            <div className="max-w-2xl mx-auto space-y-4">
              {/* Summary Cards */}
              <div className="grid grid-cols-2 gap-4">
                {/* Character */}
                <div className="p-4 bg-[#F3F4F6] rounded-xl">
                  <p className="text-xs font-medium text-[#9CA3AF] uppercase tracking-wider mb-2">
                    Character
                  </p>
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#374151] to-[#374151] flex items-center justify-center">
                      <User className="h-5 w-5 text-white/50" />
                    </div>
                    <div>
                      <p className="font-medium text-[#171717]">
                        {selectedCharacter?.name || 'Not selected'}
                      </p>
                      <p className="text-xs text-[#374151]">
                        {selectedInfluencer?.name}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Script */}
                <div className="p-4 bg-[#F3F4F6] rounded-xl">
                  <p className="text-xs font-medium text-[#9CA3AF] uppercase tracking-wider mb-2">
                    Script
                  </p>
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-blue-100 flex items-center justify-center">
                      <FileText className="h-5 w-5 text-blue-600" />
                    </div>
                    <div>
                      <p className="font-medium text-[#171717]">
                        {selectedScript?.title || 'Not selected'}
                      </p>
                      <p className="text-xs text-[#374151]">
                        {selectedScript
                          ? `${selectedScript.wordCount} words`
                          : ''}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Voice */}
                <div className="p-4 bg-[#F3F4F6] rounded-xl">
                  <p className="text-xs font-medium text-[#9CA3AF] uppercase tracking-wider mb-2">
                    Voice
                  </p>
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-green-100 flex items-center justify-center">
                      <Mic className="h-5 w-5 text-green-600" />
                    </div>
                    <div>
                      <p className="font-medium text-[#171717]">
                        {selectedVoice?.name || 'Not selected'}
                      </p>
                      <p className="text-xs text-[#374151]">
                        {selectedVoice?.provider}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Video Settings */}
                <div className="p-4 bg-[#F3F4F6] rounded-xl">
                  <p className="text-xs font-medium text-[#9CA3AF] uppercase tracking-wider mb-2">
                    Video
                  </p>
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-orange-100 flex items-center justify-center">
                      <Settings className="h-5 w-5 text-orange-600" />
                    </div>
                    <div>
                      <p className="font-medium text-[#171717]">
                        {selectedProvider?.name}
                      </p>
                      <p className="text-xs text-[#374151]">
                        {config.videoSettings.aspectRatio} -{' '}
                        {config.videoSettings.resolution} -{' '}
                        {config.videoSettings.fps}fps
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Post-Processing Summary */}
              <div className="p-4 bg-[#F3F4F6] rounded-xl">
                <p className="text-xs font-medium text-[#9CA3AF] uppercase tracking-wider mb-3">
                  Post-Processing
                </p>
                <div className="flex gap-4">
                  <div className="flex items-center gap-2">
                    <Captions className="h-4 w-4 text-[#374151]" />
                    <span className="text-sm text-[#171717]">
                      Captions:{' '}
                      {config.captionStyle.enabled ? 'Enabled' : 'Disabled'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Music className="h-4 w-4 text-[#374151]" />
                    <span className="text-sm text-[#171717]">
                      Music:{' '}
                      {config.musicSettings.enabled
                        ? config.musicSettings.trackName || 'Selected'
                        : 'Disabled'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Cost Estimate */}
              <div className="p-6 bg-gradient-to-r from-[#F9FAFB] to-[#F3F4F6] rounded-xl border border-[rgba(34,42,53,0.06)]">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-[#171717]">
                      Estimated Cost
                    </p>
                    <p className="text-xs text-[#374151] mt-1">
                      Based on ~
                      {selectedScript
                        ? Math.round(selectedScript.estimatedDuration)
                        : 0}
                      s video duration
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <DollarSign className="h-6 w-6 text-[#374151]" />
                    <span className="text-3xl font-bold text-[#171717]">
                      {estimatedCost.toFixed(2)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Error */}
              {error && (
                <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-600 flex items-start gap-2">
                  <AlertCircle className="h-5 w-5 flex-shrink-0" />
                  <span>{error}</span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Navigation */}
        <div className="flex items-center justify-between px-6 md:px-8 py-4 border-t border-[rgba(34,42,53,0.06)]">
          <div className="flex gap-2">
            {step > 1 ? (
              <button
                onClick={handleBack}
                className="px-4 py-2 text-[#374151] hover:text-[#171717] flex items-center gap-2"
              >
                <ArrowLeft className="h-4 w-4" />
                Back
              </button>
            ) : (
              onClose && (
                <button
                  onClick={onClose}
                  className="px-4 py-2 text-[#374151] hover:text-[#171717]"
                >
                  Cancel
                </button>
              )
            )}
          </div>

          {step === 6 ? (
            <button
              onClick={handleGenerate}
              disabled={isGenerating}
              className="px-6 py-3 bg-[#171717] hover:bg-[#2a2a2a] text-white font-medium rounded-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Generating...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  Generate Video
                </>
              )}
            </button>
          ) : (
            <button
              onClick={handleNext}
              disabled={!canProceed()}
              className="px-6 py-3 bg-[#171717] hover:bg-[#2a2a2a] text-white font-medium rounded-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
            >
              Continue
              <ArrowRight className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default ProductionWizard;
