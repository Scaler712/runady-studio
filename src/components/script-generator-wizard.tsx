'use client';

import { useState, useCallback, useEffect } from 'react';
import Image from 'next/image';
import {
  ArrowRight,
  ArrowLeft,
  Loader2,
  Check,
  Sparkles,
  User,
  ChevronDown,
  RefreshCw,
  AlertCircle,
  FileText,
  Wand2,
  Save,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { LifeForceSelector } from './life-force-selector';
import { ScriptTypeGrid } from './script-type-card';
import { ScriptPreview, ScriptPreviewList, type GeneratedScript } from './script-preview';
import { type ValidationScores } from './script-validator-display';
import {
  TONE_PRESETS,
  EMOTIONAL_JOURNEY,
  getLifeForceForNiche,
  type ScriptTypeId,
} from '@/lib/copywriting-engine';

type TonePreset = (typeof TONE_PRESETS)[number];
import type {
  Influencer,
  InfluencerCharacter,
  NicheCategory,
} from '@/lib/supabase/influencer-types';

// ============================================================================
// Types
// ============================================================================

interface ScriptGeneratorWizardProps {
  influencers: Influencer[];
  getCharactersForInfluencer: (influencerId: string) => InfluencerCharacter[];
  onScriptSave?: (script: GeneratedScript) => void;
  onClose?: () => void;
  className?: string;
}

interface StepIndicatorProps {
  currentStep: number;
  totalSteps: number;
  stepLabels: string[];
}

interface GenerationConfig {
  influencerId: string | null;
  characterId: string | null;
  niche: string;
  nicheCategory: NicheCategory | null;
  topic: string;
  scriptTypes: ScriptTypeId[];
  lifeForces: string[];
  tone: string;
  emotionalEmphasis: string[];
  additionalContext: string;
}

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

export function ScriptGeneratorWizard({
  influencers,
  getCharactersForInfluencer,
  onScriptSave,
  onClose,
  className,
}: ScriptGeneratorWizardProps) {
  // Step state
  const [step, setStep] = useState(1);
  const totalSteps = 6;
  const stepLabels = ['Setup', 'Type', 'Psychology', 'Generate', 'Review', 'Variations'];

  // Loading and error states
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [generationProgress, setGenerationProgress] = useState(0);

  // Config state
  const [config, setConfig] = useState<GenerationConfig>({
    influencerId: null,
    characterId: null,
    niche: '',
    nicheCategory: null,
    topic: '',
    scriptTypes: [],
    lifeForces: [],
    tone: 'warm',
    emotionalEmphasis: [],
    additionalContext: '',
  });

  // Dropdown states
  const [showInfluencerDropdown, setShowInfluencerDropdown] = useState(false);
  const [showCharacterDropdown, setShowCharacterDropdown] = useState(false);
  const [showToneDropdown, setShowToneDropdown] = useState(false);

  // Generated scripts
  const [generatedScripts, setGeneratedScripts] = useState<GeneratedScript[]>([]);
  const [selectedScript, setSelectedScript] = useState<GeneratedScript | null>(null);

  // Hook variations
  const [hookVariations, setHookVariations] = useState<string[]>([]);
  const [selectedHookVariations, setSelectedHookVariations] = useState<string[]>([]);
  const [isGeneratingHooks, setIsGeneratingHooks] = useState(false);

  // Derived state
  const selectedInfluencer = influencers.find((i) => i.id === config.influencerId);
  const characters = config.influencerId
    ? getCharactersForInfluencer(config.influencerId)
    : [];
  const selectedCharacter = characters.find((c) => c.id === config.characterId);

  // Auto-fill niche when influencer is selected
  useEffect(() => {
    if (selectedInfluencer) {
      setConfig((prev) => ({
        ...prev,
        niche: selectedInfluencer.niche,
        nicheCategory: selectedInfluencer.niche_category,
        lifeForces:
          prev.lifeForces.length === 0 && selectedInfluencer.niche_category
            ? getLifeForceForNiche(selectedInfluencer.niche_category)
                .slice(0, 2)
                .map((lf) => lf.id)
            : prev.lifeForces,
      }));
    }
  }, [selectedInfluencer]);

  // ============================================================================
  // Handlers
  // ============================================================================

  const handleGenerateScripts = useCallback(async () => {
    if (config.scriptTypes.length === 0) return;

    setIsGenerating(true);
    setError(null);
    setGenerationProgress(0);

    try {
      // Simulate progress
      const progressInterval = setInterval(() => {
        setGenerationProgress((prev) => Math.min(prev + 10, 90));
      }, 300);

      const response = await fetch('/api/generate-script-ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          influencerId: config.influencerId,
          characterId: config.characterId,
          niche: config.niche,
          nicheCategory: config.nicheCategory,
          topic: config.topic,
          scriptTypes: config.scriptTypes,
          lifeForces: config.lifeForces,
          tone: config.tone,
          emotionalEmphasis: config.emotionalEmphasis,
          additionalContext: config.additionalContext,
          characterBible: selectedCharacter?.character_bible,
          characterName: selectedCharacter?.name,
        }),
      });

      clearInterval(progressInterval);

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to generate scripts');
      }

      const data = await response.json();
      setGenerationProgress(100);

      // Transform API response to GeneratedScript format
      const scripts: GeneratedScript[] = data.scripts.map(
        (s: {
          id?: string;
          hook: string;
          body: string;
          close: string;
          fullScript: string;
          wordCount?: number;
          estimatedDuration?: number;
          scriptType: string;
          lifeForces?: string[];
          tone?: string;
          validationScores?: ValidationScores;
          psychologyNotes?: string[];
        }, i: number) => ({
          id: s.id || `script-${Date.now()}-${i}`,
          hook: s.hook,
          body: s.body,
          close: s.close,
          fullScript: s.fullScript,
          wordCount: s.wordCount || s.fullScript.split(/\s+/).length,
          estimatedDuration:
            s.estimatedDuration ||
            Math.round((s.fullScript.split(/\s+/).length / 150) * 60),
          scriptType: s.scriptType,
          lifeForces: s.lifeForces || config.lifeForces,
          tone: s.tone || config.tone,
          validationScores: s.validationScores,
          psychologyNotes: s.psychologyNotes,
        })
      );

      setGeneratedScripts(scripts);
      setSelectedScript(scripts[0] || null);
      setStep(5); // Move to review step
    } catch (err) {
      console.error('Script generation failed:', err);
      setError(err instanceof Error ? err.message : 'Failed to generate scripts');
    } finally {
      setIsGenerating(false);
      setGenerationProgress(0);
    }
  }, [config, selectedCharacter]);

  const handleGenerateHookVariations = useCallback(async () => {
    if (!selectedScript) return;

    setIsGeneratingHooks(true);
    setError(null);

    try {
      const response = await fetch('/api/generate-hooks-ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          originalHook: selectedScript.hook,
          topic: config.topic,
          niche: config.niche,
          tone: config.tone,
          count: 5,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to generate hook variations');
      }

      const data = await response.json();
      setHookVariations(data.hooks);
    } catch (err) {
      console.error('Hook generation failed:', err);
      setError(
        err instanceof Error ? err.message : 'Failed to generate hook variations'
      );
    } finally {
      setIsGeneratingHooks(false);
    }
  }, [selectedScript, config]);

  const handleIterate = useCallback(
    async (action: string) => {
      if (!selectedScript) return;

      setIsGenerating(true);
      setError(null);

      try {
        const response = await fetch('/api/generate-script-ai', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action,
            originalScript: selectedScript,
            influencerId: config.influencerId,
            characterId: config.characterId,
            niche: config.niche,
            topic: config.topic,
            tone: config.tone,
            characterBible: selectedCharacter?.character_bible,
          }),
        });

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.error || 'Failed to iterate script');
        }

        const data = await response.json();
        const newScript: GeneratedScript = {
          ...data.script,
          id: `script-${Date.now()}`,
        };

        setGeneratedScripts((prev) => [...prev, newScript]);
        setSelectedScript(newScript);
      } catch (err) {
        console.error('Script iteration failed:', err);
        setError(err instanceof Error ? err.message : 'Failed to iterate script');
      } finally {
        setIsGenerating(false);
      }
    },
    [selectedScript, config, selectedCharacter]
  );

  const handleSaveScript = useCallback(() => {
    if (!selectedScript) return;

    // If hook variations were selected, update the script
    const scriptToSave: GeneratedScript =
      selectedHookVariations.length > 0
        ? {
            ...selectedScript,
            psychologyNotes: [
              ...(selectedScript.psychologyNotes || []),
              `Hook variations: ${selectedHookVariations.join(' | ')}`,
            ],
          }
        : selectedScript;

    onScriptSave?.(scriptToSave);
  }, [selectedScript, selectedHookVariations, onScriptSave]);

  // Navigation
  const canProceed = useCallback(() => {
    switch (step) {
      case 1:
        return config.influencerId && config.topic.trim().length >= 5;
      case 2:
        return config.scriptTypes.length > 0;
      case 3:
        return config.lifeForces.length > 0;
      case 4:
        return false; // Generation step
      case 5:
        return selectedScript !== null;
      case 6:
        return true;
      default:
        return false;
    }
  }, [step, config, selectedScript]);

  const handleBack = () => {
    if (step > 1) setStep(step - 1);
  };

  const handleNext = () => {
    if (step === 3) {
      // Start generation
      setStep(4);
      handleGenerateScripts();
    } else if (step === 5) {
      // Move to variations
      setStep(6);
      handleGenerateHookVariations();
    } else if (canProceed() && step < totalSteps) {
      setStep(step + 1);
      setError(null);
    }
  };

  // ============================================================================
  // Render
  // ============================================================================

  return (
    <div className={cn('w-full max-w-4xl mx-auto', className)}>
      {/* Header */}
      <div className="text-center mb-8">
        <div className="inline-flex items-center gap-2 px-4 py-2 bg-[#F3F4F6] rounded-full text-sm text-[#374151] mb-4">
          <FileText className="h-4 w-4" />
          AI Script Generator
        </div>
        <h1 className="text-2xl font-semibold text-[#171717]">
          Generate Conversion Scripts
        </h1>
        <p className="text-[#374151] mt-2">
          Create psychology-driven scripts for your AI influencer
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
        {/* Step 1: Setup */}
        {step === 1 && (
          <div className="p-6 md:p-8">
            <div className="text-center mb-6">
              <h2 className="text-xl font-semibold text-[#171717]">Setup</h2>
              <p className="text-[#374151] mt-1">
                Select your influencer and describe what you want to address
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
                    onClick={() => setShowInfluencerDropdown(!showInfluencerDropdown)}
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
                      <span className="text-[#9CA3AF]">Select an influencer...</span>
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

              {/* Character Selection (Optional) */}
              {characters.length > 0 && (
                <div>
                  <label className="block text-sm font-medium text-[#171717] mb-2">
                    Character{' '}
                    <span className="text-[#9CA3AF] font-normal">(optional)</span>
                  </label>
                  <div className="relative">
                    <button
                      onClick={() => setShowCharacterDropdown(!showCharacterDropdown)}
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
                          Use any character voice...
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
                          <button
                            onClick={() => {
                              setConfig((prev) => ({ ...prev, characterId: null }));
                              setShowCharacterDropdown(false);
                            }}
                            className={cn(
                              'w-full p-3 rounded-xl text-left transition-all',
                              !config.characterId
                                ? 'bg-[#F3F4F6] border border-[#171717]'
                                : 'hover:bg-[#F3F4F6]'
                            )}
                          >
                            <span className="text-[#374151]">
                              Use any character voice
                            </span>
                          </button>
                          {characters.map((char) => (
                            <button
                              key={char.id}
                              onClick={() => {
                                setConfig((prev) => ({
                                  ...prev,
                                  characterId: char.id,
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

              {/* Niche (auto-filled but editable) */}
              <div>
                <label className="block text-sm font-medium text-[#171717] mb-2">
                  Niche
                </label>
                <input
                  type="text"
                  value={config.niche}
                  onChange={(e) =>
                    setConfig((prev) => ({ ...prev, niche: e.target.value }))
                  }
                  placeholder="e.g., meditation for busy professionals"
                  className="w-full px-4 py-3 bg-[#F3F4F6] border border-[rgba(34,42,53,0.06)] rounded-xl text-[#171717] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#C15F3C] transition-all"
                />
              </div>

              {/* Topic/Pain Point */}
              <div>
                <label className="block text-sm font-medium text-[#171717] mb-2">
                  Topic / Pain Point <span className="text-red-500">*</span>
                </label>
                <textarea
                  value={config.topic}
                  onChange={(e) =>
                    setConfig((prev) => ({ ...prev, topic: e.target.value }))
                  }
                  placeholder="What specific problem or desire do you want to address? e.g., 'People who can't quiet their racing thoughts at night'"
                  rows={3}
                  className="w-full px-4 py-3 bg-[#F3F4F6] border border-[rgba(34,42,53,0.06)] rounded-xl text-[#171717] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#C15F3C] transition-all resize-none"
                />
                <p className="text-xs text-[#9CA3AF] mt-1">
                  Be specific. The more detail you provide, the better the script.
                </p>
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

        {/* Step 2: Script Type Selection */}
        {step === 2 && (
          <div className="p-6 md:p-8">
            <div className="text-center mb-6">
              <h2 className="text-xl font-semibold text-[#171717]">
                Select Script Type
              </h2>
              <p className="text-[#374151] mt-1">
                Choose the format(s) for your script
              </p>
            </div>

            <ScriptTypeGrid
              selectedTypes={config.scriptTypes}
              onSelectionChange={(types) =>
                setConfig((prev) => ({ ...prev, scriptTypes: types }))
              }
              multiSelect
              maxSelections={3}
            />

            {error && (
              <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-600 flex items-start gap-2">
                <AlertCircle className="h-5 w-5 flex-shrink-0" />
                <span>{error}</span>
              </div>
            )}
          </div>
        )}

        {/* Step 3: Psychology Configuration */}
        {step === 3 && (
          <div className="p-6 md:p-8">
            <div className="text-center mb-6">
              <h2 className="text-xl font-semibold text-[#171717]">
                Psychology Configuration
              </h2>
              <p className="text-[#374151] mt-1">
                Fine-tune the emotional and psychological elements
              </p>
            </div>

            <div className="space-y-8 max-w-2xl mx-auto">
              {/* Life Force Selection */}
              <LifeForceSelector
                selectedIds={config.lifeForces}
                onSelectionChange={(ids) =>
                  setConfig((prev) => ({ ...prev, lifeForces: ids }))
                }
                nicheCategory={config.nicheCategory || undefined}
                maxSelections={3}
              />

              {/* Tone Selection */}
              <div>
                <label className="block text-sm font-medium text-[#171717] mb-2">
                  Tone
                </label>
                <div className="relative">
                  <button
                    onClick={() => setShowToneDropdown(!showToneDropdown)}
                    className="w-full p-4 bg-[#F3F4F6] border border-[rgba(34,42,53,0.06)] rounded-xl text-left flex items-center justify-between hover:border-[#DCDCDC] transition-all"
                  >
                    <div>
                      <p className="font-medium text-[#171717]">
                        {TONE_PRESETS.find((t: TonePreset) => t.id === config.tone)?.name ||
                          'Select tone'}
                      </p>
                      <p className="text-xs text-[#374151]">
                        {TONE_PRESETS.find((t: TonePreset) => t.id === config.tone)
                          ?.description || ''}
                      </p>
                    </div>
                    <ChevronDown
                      className={cn(
                        'h-5 w-5 text-[#9CA3AF] transition-transform',
                        showToneDropdown && 'rotate-180'
                      )}
                    />
                  </button>

                  {showToneDropdown && (
                    <>
                      <div
                        className="fixed inset-0 z-10"
                        onClick={() => setShowToneDropdown(false)}
                      />
                      <div className="absolute z-20 top-full left-0 right-0 mt-2 p-2 bg-white border border-[rgba(34,42,53,0.06)] rounded-xl shadow-lg max-h-60 overflow-y-auto">
                        {TONE_PRESETS.map((tone: TonePreset) => (
                          <button
                            key={tone.id}
                            onClick={() => {
                              setConfig((prev) => ({ ...prev, tone: tone.id }));
                              setShowToneDropdown(false);
                            }}
                            className={cn(
                              'w-full p-3 rounded-xl text-left transition-all',
                              tone.id === config.tone
                                ? 'bg-[#F3F4F6] border border-[#171717]'
                                : 'hover:bg-[#F3F4F6]'
                            )}
                          >
                            <p className="font-medium text-[#171717]">
                              {tone.name}
                            </p>
                            <p className="text-xs text-[#374151] mt-0.5">
                              {tone.description}
                            </p>
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* Emotional Journey Emphasis */}
              <div>
                <label className="block text-sm font-medium text-[#171717] mb-2">
                  Emotional Journey Emphasis
                </label>
                <p className="text-xs text-[#374151] mb-3">
                  Select which emotional beats to emphasize
                </p>
                <div className="flex flex-wrap gap-2">
                  {EMOTIONAL_JOURNEY.beats.map((beat) => (
                    <button
                      key={beat.name}
                      onClick={() => {
                        setConfig((prev) => ({
                          ...prev,
                          emotionalEmphasis: prev.emotionalEmphasis.includes(
                            beat.name
                          )
                            ? prev.emotionalEmphasis.filter((e) => e !== beat.name)
                            : [...prev.emotionalEmphasis, beat.name],
                        }));
                      }}
                      className={cn(
                        'px-3 py-1.5 rounded-lg text-sm transition-all',
                        config.emotionalEmphasis.includes(beat.name)
                          ? 'bg-[#171717] text-white'
                          : 'bg-[#F3F4F6] text-[#374151] hover:bg-[#F3F4F6]'
                      )}
                    >
                      {beat.name}
                    </button>
                  ))}
                </div>
              </div>

              {/* Additional Context */}
              <div>
                <label className="block text-sm font-medium text-[#171717] mb-2">
                  Additional Context{' '}
                  <span className="text-[#9CA3AF] font-normal">(optional)</span>
                </label>
                <textarea
                  value={config.additionalContext}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      additionalContext: e.target.value,
                    }))
                  }
                  placeholder="Any specific phrases, stories, or elements you want included..."
                  rows={3}
                  className="w-full px-4 py-3 bg-[#F3F4F6] border border-[rgba(34,42,53,0.06)] rounded-xl text-[#171717] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#C15F3C] transition-all resize-none"
                />
              </div>

              {error && (
                <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-600 flex items-start gap-2">
                  <AlertCircle className="h-5 w-5 flex-shrink-0" />
                  <span>{error}</span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Step 4: Generation */}
        {step === 4 && (
          <div className="p-8 md:p-12">
            <div className="text-center">
              <div className="w-16 h-16 mx-auto mb-6 bg-[#F3F4F6] rounded-full flex items-center justify-center">
                {isGenerating ? (
                  <Loader2 className="h-8 w-8 animate-spin text-[#171717]" />
                ) : (
                  <Sparkles className="h-8 w-8 text-[#374151]" />
                )}
              </div>
              <h2 className="text-xl font-semibold text-[#171717] mb-2">
                {isGenerating
                  ? 'Generating Scripts...'
                  : error
                    ? 'Generation Failed'
                    : 'Scripts Generated!'}
              </h2>
              <p className="text-[#374151] max-w-md mx-auto">
                {isGenerating
                  ? `Creating ${config.scriptTypes.length} script(s) using psychology frameworks and your character's voice...`
                  : error
                    ? 'Something went wrong. Please try again.'
                    : 'Your scripts are ready for review.'}
              </p>

              {/* Progress bar */}
              {isGenerating && (
                <div className="max-w-xs mx-auto mt-6">
                  <div className="h-2 bg-[#E5E7EB] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#171717] rounded-full transition-all duration-300"
                      style={{ width: `${generationProgress}%` }}
                    />
                  </div>
                  <p className="text-xs text-[#9CA3AF] mt-2">
                    {generationProgress}% complete
                  </p>
                </div>
              )}

              {/* Error state */}
              {error && !isGenerating && (
                <div className="mt-6">
                  <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-600 max-w-md mx-auto mb-4">
                    {error}
                  </div>
                  <button
                    onClick={handleGenerateScripts}
                    className="px-6 py-3 bg-[#171717] hover:bg-[#2a2a2a] text-white font-medium rounded-xl transition-all flex items-center gap-2 mx-auto"
                  >
                    <RefreshCw className="h-4 w-4" />
                    Try Again
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Step 5: Review & Refine */}
        {step === 5 && (
          <div className="p-6 md:p-8">
            <div className="text-center mb-6">
              <h2 className="text-xl font-semibold text-[#171717]">
                Review & Refine
              </h2>
              <p className="text-[#374151] mt-1">
                Review your generated scripts and iterate as needed
              </p>
            </div>

            <div className="grid lg:grid-cols-3 gap-6">
              {/* Script List (if multiple) */}
              {generatedScripts.length > 1 && (
                <div className="lg:col-span-1">
                  <h3 className="text-sm font-medium text-[#171717] mb-3">
                    Generated Scripts
                  </h3>
                  <ScriptPreviewList
                    scripts={generatedScripts}
                    selectedScriptId={selectedScript?.id}
                    onSelectScript={setSelectedScript}
                  />
                </div>
              )}

              {/* Selected Script Preview */}
              <div
                className={
                  generatedScripts.length > 1 ? 'lg:col-span-2' : 'col-span-full'
                }
              >
                {selectedScript && (
                  <ScriptPreview
                    script={selectedScript}
                    onIterate={handleIterate}
                    showValidation
                    showPsychology
                  />
                )}
              </div>
            </div>

            {/* Loading state for iteration */}
            {isGenerating && (
              <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
                <div className="bg-white rounded-xl p-6 text-center">
                  <Loader2 className="h-8 w-8 animate-spin text-[#171717] mx-auto mb-3" />
                  <p className="text-sm text-[#374151]">Iterating script...</p>
                </div>
              </div>
            )}

            {error && (
              <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-600 flex items-start gap-2">
                <AlertCircle className="h-5 w-5 flex-shrink-0" />
                <span>{error}</span>
              </div>
            )}
          </div>
        )}

        {/* Step 6: Variations */}
        {step === 6 && (
          <div className="p-6 md:p-8">
            <div className="text-center mb-6">
              <h2 className="text-xl font-semibold text-[#171717]">
                Hook Variations
              </h2>
              <p className="text-[#374151] mt-1">
                Select alternative hooks for A/B testing
              </p>
            </div>

            <div className="max-w-2xl mx-auto space-y-6">
              {/* Original Hook */}
              {selectedScript && (
                <div className="p-4 bg-[#F3F4F6] rounded-xl">
                  <p className="text-xs font-medium text-[#9CA3AF] uppercase tracking-wider mb-2">
                    Original Hook
                  </p>
                  <p className="text-[#171717]">{selectedScript.hook}</p>
                </div>
              )}

              {/* Variations */}
              {isGeneratingHooks ? (
                <div className="text-center py-8">
                  <Loader2 className="h-8 w-8 animate-spin text-[#171717] mx-auto mb-3" />
                  <p className="text-sm text-[#374151]">
                    Generating hook variations...
                  </p>
                </div>
              ) : hookVariations.length > 0 ? (
                <div className="space-y-3">
                  <p className="text-sm font-medium text-[#171717]">
                    Alternative Hooks
                  </p>
                  {hookVariations.map((hook, i) => (
                    <button
                      key={i}
                      onClick={() => {
                        setSelectedHookVariations((prev) =>
                          prev.includes(hook)
                            ? prev.filter((h) => h !== hook)
                            : [...prev, hook]
                        );
                      }}
                      className={cn(
                        'w-full p-4 rounded-xl border-2 text-left transition-all',
                        selectedHookVariations.includes(hook)
                          ? 'border-[#171717] bg-[#F3F4F6]'
                          : 'border-[rgba(34,42,53,0.06)] hover:border-[#DCDCDC]'
                      )}
                    >
                      <div className="flex items-start gap-3">
                        <div
                          className={cn(
                            'w-6 h-6 rounded-full border-2 flex items-center justify-center flex-shrink-0 mt-0.5',
                            selectedHookVariations.includes(hook)
                              ? 'border-[#171717] bg-[#171717]'
                              : 'border-[#DCDCDC]'
                          )}
                        >
                          {selectedHookVariations.includes(hook) && (
                            <Check className="h-3.5 w-3.5 text-white" />
                          )}
                        </div>
                        <p className="text-[#171717]">{hook}</p>
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8">
                  <p className="text-sm text-[#374151]">
                    No hook variations generated yet
                  </p>
                  <button
                    onClick={handleGenerateHookVariations}
                    className="mt-3 px-4 py-2 text-sm text-[#374151] hover:text-[#171717] flex items-center gap-2 mx-auto"
                  >
                    <RefreshCw className="h-4 w-4" />
                    Generate Variations
                  </button>
                </div>
              )}

              {/* Summary */}
              {selectedHookVariations.length > 0 && (
                <div className="p-4 bg-green-50 border border-green-200 rounded-xl">
                  <p className="text-sm text-green-800">
                    {selectedHookVariations.length} hook variation(s) selected
                    for A/B testing
                  </p>
                </div>
              )}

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
            {step > 1 && step !== 4 ? (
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
              onClick={handleSaveScript}
              disabled={!selectedScript}
              className="px-6 py-3 bg-[#171717] hover:bg-[#2a2a2a] text-white font-medium rounded-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
            >
              <Save className="h-4 w-4" />
              Save Script
            </button>
          ) : step === 4 ? (
            <div />
          ) : (
            <button
              onClick={handleNext}
              disabled={!canProceed()}
              className="px-6 py-3 bg-[#171717] hover:bg-[#2a2a2a] text-white font-medium rounded-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
            >
              {step === 3 ? (
                <>
                  <Wand2 className="h-4 w-4" />
                  Generate Scripts
                </>
              ) : step === 5 ? (
                <>
                  Continue
                  <ArrowRight className="h-4 w-4" />
                </>
              ) : (
                <>
                  Continue
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default ScriptGeneratorWizard;
