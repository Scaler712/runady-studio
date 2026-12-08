'use client';

import { useState, useCallback, useEffect } from 'react';
import Image from 'next/image';
import {
  ArrowRight,
  ArrowLeft,
  Loader2,
  Check,
  Upload,
  Mic,
  Sparkles,
  User,
  ChevronDown,
  Play,
  RefreshCw,
  AlertCircle,
  Wand2,
  FileAudio,
} from 'lucide-react';
import { AudioPlayer } from './audio-player';
import { VoiceSettingsEditor } from './voice-settings-editor';
import { VoiceDescriptionGenerator, type VoiceDescription } from './voice-description-generator';
import type { VoiceProvider, VoiceSettings } from './voice-card';
import { cn } from '@/lib/utils';

// ============================================================================
// Types
// ============================================================================

interface VoiceCreatorWizardProps {
  characters: CharacterOption[];
  onVoiceCreated?: (voice: CreatedVoice) => void;
  onCancel?: () => void;
}

interface CharacterOption {
  id: string;
  name: string;
  image_url?: string;
  concept?: string;
  character_bible?: string;
}

interface CreatedVoice {
  name: string;
  provider: VoiceProvider;
  provider_voice_id: string;
  character_id: string | null;
  settings: VoiceSettings;
  sample_url: string;
  is_primary: boolean;
}

interface GeneratedVoiceOption {
  id: string;
  provider_voice_id: string;
  sample_url: string;
  description: string;
}

type CreationMethod = 'design' | 'clone';

// ============================================================================
// Subcomponents
// ============================================================================

interface StepIndicatorProps {
  currentStep: number;
  totalSteps: number;
  stepLabels: string[];
}

function StepIndicator({
  currentStep,
  totalSteps,
  stepLabels,
}: StepIndicatorProps) {
  return (
    <div className="flex items-center gap-2 mb-6">
      {Array.from({ length: totalSteps }, (_, i) => {
        const stepNum = i + 1;
        const isActive = stepNum === currentStep;
        const isCompleted = stepNum < currentStep;

        return (
          <div key={stepNum} className="flex items-center gap-2">
            <div className="flex flex-col items-center">
              <div
                className={cn(
                  'w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium transition-all',
                  isActive
                    ? 'bg-[#171717] text-white'
                    : isCompleted
                      ? 'bg-[#171717] text-white'
                      : 'bg-[#F3F4F6] text-[#374151] border border-[rgba(34,42,53,0.06)]'
                )}
              >
                {isCompleted ? <Check className="h-4 w-4" /> : stepNum}
              </div>
              <span
                className={cn(
                  'text-xs mt-1',
                  isActive ? 'text-[#171717] font-medium' : 'text-[#9CA3AF]'
                )}
              >
                {stepLabels[i]}
              </span>
            </div>
            {stepNum < totalSteps && (
              <div
                className={cn(
                  'w-8 h-0.5 mb-5',
                  isCompleted ? 'bg-[#171717]' : 'bg-[#E5E7EB]'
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

export function VoiceCreatorWizard({
  characters,
  onVoiceCreated,
  onCancel,
}: VoiceCreatorWizardProps) {
  // Step state
  const [step, setStep] = useState(1);
  const totalSteps = 6;
  const stepLabels = [
    'Character',
    'Provider',
    'Method',
    'Settings',
    'Test',
    'Save',
  ];

  // Loading and error states
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Step 1: Character Selection
  const [selectedCharacterId, setSelectedCharacterId] = useState<string | null>(
    null
  );
  const [showCharacterDropdown, setShowCharacterDropdown] = useState(false);

  // Step 2: Provider Selection
  const [selectedProvider, setSelectedProvider] = useState<VoiceProvider>('elevenlabs');

  // Step 3: Creation Method
  const [creationMethod, setCreationMethod] = useState<CreationMethod>('design');
  const [voiceDescription, setVoiceDescription] = useState<VoiceDescription | null>(null);
  const [cloneAudioFile, setCloneAudioFile] = useState<File | null>(null);
  const [cloneAudioUrl, setCloneAudioUrl] = useState<string | null>(null);

  // Step 3b: Voice Design Options (generated)
  const [generatedVoiceOptions, setGeneratedVoiceOptions] = useState<
    GeneratedVoiceOption[]
  >([]);
  const [selectedVoiceOption, setSelectedVoiceOption] =
    useState<GeneratedVoiceOption | null>(null);
  const [isGeneratingOptions, setIsGeneratingOptions] = useState(false);

  // Step 4: Settings
  const [voiceSettings, setVoiceSettings] = useState<VoiceSettings>({
    stability: 0.5,
    similarity_boost: 0.75,
    style: 0,
    use_speaker_boost: true,
  });

  // Step 5: Test
  const [testText, setTestText] = useState(
    'Hello! This is a test of my new voice. I hope you like how I sound!'
  );
  const [testAudioUrl, setTestAudioUrl] = useState<string | null>(null);
  const [isGeneratingTest, setIsGeneratingTest] = useState(false);

  // Step 6: Save
  const [voiceName, setVoiceName] = useState('');
  const [isPrimary, setIsPrimary] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Get selected character
  const selectedCharacter = characters.find(
    (c) => c.id === selectedCharacterId
  );

  // ============================================================================
  // Handlers
  // ============================================================================

  // Handle file upload for voice clone
  const handleFileUpload = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;

      // Validate file type
      const validTypes = ['audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/x-m4a', 'audio/mp4'];
      if (!validTypes.includes(file.type)) {
        setError('Please upload an MP3, WAV, or M4A file');
        return;
      }

      // Validate file size (max 10MB)
      if (file.size > 10 * 1024 * 1024) {
        setError('File size must be less than 10MB');
        return;
      }

      setCloneAudioFile(file);
      setCloneAudioUrl(URL.createObjectURL(file));
      setError(null);
    },
    []
  );

  // Generate voice options from description
  const handleGenerateVoiceOptions = useCallback(async () => {
    if (!voiceDescription) return;

    setIsGeneratingOptions(true);
    setError(null);

    try {
      const response = await fetch('/api/generate-voice-options', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider: selectedProvider,
          description: voiceDescription.elevenlabs_prompt,
          characterId: selectedCharacterId,
          count: 3,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to generate voice options');
      }

      const data = await response.json();
      setGeneratedVoiceOptions(data.voices);
    } catch (err) {
      console.error('Voice option generation failed:', err);
      setError(
        err instanceof Error ? err.message : 'Failed to generate voice options'
      );
    } finally {
      setIsGeneratingOptions(false);
    }
  }, [voiceDescription, selectedProvider, selectedCharacterId]);

  // Clone voice from audio sample
  const handleCloneVoice = useCallback(async () => {
    if (!cloneAudioFile) return;

    setIsLoading(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append('audio', cloneAudioFile);
      formData.append('provider', selectedProvider);
      formData.append('name', voiceName || `Clone_${Date.now()}`);

      const response = await fetch('/api/clone-voice', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to clone voice');
      }

      const data = await response.json();
      setSelectedVoiceOption({
        id: data.voiceId,
        provider_voice_id: data.providerVoiceId,
        sample_url: data.sampleUrl || cloneAudioUrl || '',
        description: 'Cloned voice',
      });
    } catch (err) {
      console.error('Voice cloning failed:', err);
      setError(err instanceof Error ? err.message : 'Failed to clone voice');
    } finally {
      setIsLoading(false);
    }
  }, [cloneAudioFile, cloneAudioUrl, selectedProvider, voiceName]);

  // Generate test audio
  const handleGenerateTest = useCallback(async () => {
    if (!selectedVoiceOption || !testText.trim()) return;

    setIsGeneratingTest(true);
    setError(null);

    try {
      const response = await fetch('/api/text-to-speech', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: testText,
          voice: selectedVoiceOption.provider_voice_id,
          provider: selectedProvider,
          ...voiceSettings,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || 'Failed to generate test audio');
      }

      const audioBlob = await response.blob();
      const audioUrl = URL.createObjectURL(audioBlob);
      setTestAudioUrl(audioUrl);
    } catch (err) {
      console.error('Test generation failed:', err);
      setError(
        err instanceof Error ? err.message : 'Failed to generate test audio'
      );
    } finally {
      setIsGeneratingTest(false);
    }
  }, [selectedVoiceOption, testText, selectedProvider, voiceSettings]);

  // Preview callback for settings editor
  const handleSettingsPreview = useCallback(
    async (text: string): Promise<string> => {
      if (!selectedVoiceOption) {
        throw new Error('No voice selected');
      }

      const response = await fetch('/api/text-to-speech', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text,
          voice: selectedVoiceOption.provider_voice_id,
          provider: selectedProvider,
          ...voiceSettings,
        }),
      });

      if (!response.ok) {
        throw new Error('Preview generation failed');
      }

      const audioBlob = await response.blob();
      return URL.createObjectURL(audioBlob);
    },
    [selectedVoiceOption, selectedProvider, voiceSettings]
  );

  // Save voice
  const handleSave = useCallback(async () => {
    if (!selectedVoiceOption || !voiceName.trim()) return;

    setIsSaving(true);
    setError(null);

    try {
      const createdVoice: CreatedVoice = {
        name: voiceName.trim(),
        provider: selectedProvider,
        provider_voice_id: selectedVoiceOption.provider_voice_id,
        character_id: selectedCharacterId,
        settings: voiceSettings,
        sample_url: testAudioUrl || selectedVoiceOption.sample_url,
        is_primary: isPrimary,
      };

      onVoiceCreated?.(createdVoice);
    } catch (err) {
      console.error('Save failed:', err);
      setError(err instanceof Error ? err.message : 'Failed to save voice');
      setIsSaving(false);
    }
  }, [
    selectedVoiceOption,
    voiceName,
    selectedProvider,
    selectedCharacterId,
    voiceSettings,
    testAudioUrl,
    isPrimary,
    onVoiceCreated,
  ]);

  // Navigation
  const canProceed = useCallback(() => {
    switch (step) {
      case 1:
        return !!selectedCharacterId;
      case 2:
        return !!selectedProvider;
      case 3:
        if (creationMethod === 'design') {
          return !!selectedVoiceOption;
        }
        return !!cloneAudioFile && !!selectedVoiceOption;
      case 4:
        return true; // Settings are optional
      case 5:
        return !!testAudioUrl;
      case 6:
        return voiceName.trim().length > 0;
      default:
        return false;
    }
  }, [
    step,
    selectedCharacterId,
    selectedProvider,
    creationMethod,
    selectedVoiceOption,
    cloneAudioFile,
    testAudioUrl,
    voiceName,
  ]);

  const handleBack = () => {
    if (step > 1) setStep(step - 1);
  };

  const handleNext = () => {
    if (canProceed() && step < totalSteps) {
      setStep(step + 1);
      setError(null);
    }
  };

  // Set default voice name when character changes
  useEffect(() => {
    if (selectedCharacter && !voiceName) {
      setVoiceName(`${selectedCharacter.name}'s Voice`);
    }
  }, [selectedCharacter, voiceName]);

  // Cleanup URLs on unmount
  useEffect(() => {
    return () => {
      if (cloneAudioUrl) URL.revokeObjectURL(cloneAudioUrl);
      if (testAudioUrl) URL.revokeObjectURL(testAudioUrl);
    };
  }, [cloneAudioUrl, testAudioUrl]);

  // ============================================================================
  // Render
  // ============================================================================

  return (
    <div className="w-full max-w-3xl mx-auto">
      {/* Header */}
      <div className="text-center mb-8">
        <div className="inline-flex items-center gap-2 px-4 py-2 bg-[#F3F4F6] rounded-full text-sm text-[#374151] mb-4">
          <Mic className="h-4 w-4" />
          Voice Creator
        </div>
        <h1 className="text-2xl font-semibold text-[#171717]">
          Create a New Voice
        </h1>
        <p className="text-[#374151] mt-2">
          Design or clone a custom voice for your character
        </p>
      </div>

      {/* Progress */}
      <div className="flex justify-center mb-8">
        <StepIndicator
          currentStep={step}
          totalSteps={totalSteps}
          stepLabels={stepLabels}
        />
      </div>

      {/* Content */}
      <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] shadow-sm overflow-hidden">
        {/* Step 1: Select Character */}
        {step === 1 && (
          <div className="p-6 md:p-8">
            <div className="text-center mb-6">
              <h2 className="text-xl font-semibold text-[#171717]">
                Select Character
              </h2>
              <p className="text-[#374151] mt-1">
                Choose the character this voice belongs to
              </p>
            </div>

            <div className="max-w-md mx-auto">
              {/* Character Dropdown */}
              <div className="relative">
                <button
                  onClick={() =>
                    setShowCharacterDropdown(!showCharacterDropdown)
                  }
                  className="w-full p-4 bg-[#F3F4F6] border border-[rgba(34,42,53,0.06)] rounded-xl text-left flex items-center justify-between hover:border-[#DCDCDC] transition-all"
                >
                  {selectedCharacter ? (
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#374151] to-[#374151] flex items-center justify-center overflow-hidden flex-shrink-0">
                        {selectedCharacter.image_url ? (
                          <Image
                            src={selectedCharacter.image_url}
                            alt={selectedCharacter.name}
                            width={48}
                            height={48}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <User className="h-6 w-6 text-white/50" />
                        )}
                      </div>
                      <div>
                        <p className="font-medium text-[#171717]">
                          {selectedCharacter.name}
                        </p>
                        {selectedCharacter.concept && (
                          <p className="text-sm text-[#374151] line-clamp-1">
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
                    <div className="absolute z-20 top-full left-0 right-0 mt-2 p-2 bg-white border border-[rgba(34,42,53,0.06)] rounded-xl shadow-lg max-h-80 overflow-y-auto">
                      {characters.length === 0 ? (
                        <p className="p-4 text-center text-sm text-[#9CA3AF]">
                          No characters available
                        </p>
                      ) : (
                        <div className="space-y-1">
                          {characters.map((char) => (
                            <button
                              key={char.id}
                              onClick={() => {
                                setSelectedCharacterId(char.id);
                                setShowCharacterDropdown(false);
                              }}
                              className={cn(
                                'w-full p-3 rounded-xl text-left flex items-center gap-3 transition-all',
                                char.id === selectedCharacterId
                                  ? 'bg-[#F3F4F6] border border-[#171717]'
                                  : 'hover:bg-[#F3F4F6]'
                              )}
                            >
                              <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-[#374151] to-[#374151] flex items-center justify-center overflow-hidden flex-shrink-0">
                                {char.image_url ? (
                                  <Image
                                    src={char.image_url}
                                    alt={char.name}
                                    width={40}
                                    height={40}
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  <User className="h-5 w-5 text-white/50" />
                                )}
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
                              {char.id === selectedCharacterId && (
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
          </div>
        )}

        {/* Step 2: Select Provider */}
        {step === 2 && (
          <div className="p-6 md:p-8">
            <div className="text-center mb-6">
              <h2 className="text-xl font-semibold text-[#171717]">
                Select Voice Provider
              </h2>
              <p className="text-[#374151] mt-1">
                Choose the AI service for voice generation
              </p>
            </div>

            <div className="grid gap-4 max-w-lg mx-auto">
              {/* ElevenLabs */}
              <button
                onClick={() => setSelectedProvider('elevenlabs')}
                className={cn(
                  'p-5 rounded-2xl border-2 text-left transition-all',
                  selectedProvider === 'elevenlabs'
                    ? 'border-[#171717] bg-[#F3F4F6]'
                    : 'border-[rgba(34,42,53,0.06)] hover:border-[#DCDCDC]'
                )}
              >
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 bg-[#F3F4F6] rounded-xl flex items-center justify-center flex-shrink-0">
                    <Sparkles className="h-6 w-6 text-[#374151]" />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <h3 className="font-semibold text-[#171717]">
                        ElevenLabs
                      </h3>
                      <span className="px-2 py-0.5 bg-green-100 text-green-700 text-xs rounded-lg">
                        Recommended
                      </span>
                    </div>
                    <p className="text-sm text-[#374151] mt-1">
                      Industry-leading voice quality with voice design and
                      cloning capabilities
                    </p>
                  </div>
                  {selectedProvider === 'elevenlabs' && (
                    <Check className="h-5 w-5 text-[#171717] flex-shrink-0" />
                  )}
                </div>
              </button>

              {/* MiniMax */}
              <button
                onClick={() => setSelectedProvider('minimax')}
                className={cn(
                  'p-5 rounded-2xl border-2 text-left transition-all',
                  selectedProvider === 'minimax'
                    ? 'border-[#171717] bg-[#F3F4F6]'
                    : 'border-[rgba(34,42,53,0.06)] hover:border-[#DCDCDC]'
                )}
              >
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center flex-shrink-0">
                    <Mic className="h-6 w-6 text-blue-600" />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <h3 className="font-semibold text-[#171717]">MiniMax</h3>
                      <span className="px-2 py-0.5 bg-blue-100 text-blue-700 text-xs rounded-lg">
                        Budget
                      </span>
                    </div>
                    <p className="text-sm text-[#374151] mt-1">
                      Cost-effective option with good quality and fast
                      generation
                    </p>
                  </div>
                  {selectedProvider === 'minimax' && (
                    <Check className="h-5 w-5 text-[#171717] flex-shrink-0" />
                  )}
                </div>
              </button>

              {/* Custom */}
              <button
                onClick={() => setSelectedProvider('custom')}
                className={cn(
                  'p-5 rounded-2xl border-2 text-left transition-all',
                  selectedProvider === 'custom'
                    ? 'border-[#171717] bg-[#F3F4F6]'
                    : 'border-[rgba(34,42,53,0.06)] hover:border-[#DCDCDC]'
                )}
              >
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 bg-[#F3F4F6] rounded-xl flex items-center justify-center flex-shrink-0">
                    <Wand2 className="h-6 w-6 text-[#6B7280]" />
                  </div>
                  <div className="flex-1">
                    <h3 className="font-semibold text-[#171717]">
                      Custom Provider
                    </h3>
                    <p className="text-sm text-[#374151] mt-1">
                      Connect your own TTS provider or use a pre-configured
                      voice
                    </p>
                  </div>
                  {selectedProvider === 'custom' && (
                    <Check className="h-5 w-5 text-[#171717] flex-shrink-0" />
                  )}
                </div>
              </button>
            </div>
          </div>
        )}

        {/* Step 3: Creation Method */}
        {step === 3 && (
          <div className="p-6 md:p-8">
            <div className="text-center mb-6">
              <h2 className="text-xl font-semibold text-[#171717]">
                Voice Creation Method
              </h2>
              <p className="text-[#374151] mt-1">
                Design a new voice or clone from an audio sample
              </p>
            </div>

            {/* Method Tabs */}
            <div className="flex gap-2 p-1 bg-[#F3F4F6] rounded-xl mb-6 max-w-md mx-auto">
              <button
                onClick={() => setCreationMethod('design')}
                className={cn(
                  'flex-1 px-4 py-3 rounded-lg text-sm font-medium transition-all flex items-center justify-center gap-2',
                  creationMethod === 'design'
                    ? 'bg-white text-[#171717] shadow-sm'
                    : 'text-[#374151] hover:text-[#171717]'
                )}
              >
                <Wand2 className="h-4 w-4" />
                Voice Design
              </button>
              <button
                onClick={() => setCreationMethod('clone')}
                className={cn(
                  'flex-1 px-4 py-3 rounded-lg text-sm font-medium transition-all flex items-center justify-center gap-2',
                  creationMethod === 'clone'
                    ? 'bg-white text-[#171717] shadow-sm'
                    : 'text-[#374151] hover:text-[#171717]'
                )}
              >
                <FileAudio className="h-4 w-4" />
                Voice Clone
              </button>
            </div>

            {/* Voice Design Flow */}
            {creationMethod === 'design' && (
              <div className="space-y-6">
                {/* Step 1: Generate Description */}
                {!voiceDescription && (
                  <VoiceDescriptionGenerator
                    characterImage={selectedCharacter?.image_url}
                    characterBio={selectedCharacter?.character_bible || selectedCharacter?.concept}
                    characterName={selectedCharacter?.name}
                    onDescriptionGenerated={setVoiceDescription}
                  />
                )}

                {/* Step 2: Generate Voice Options */}
                {voiceDescription && generatedVoiceOptions.length === 0 && (
                  <div className="space-y-4">
                    <div className="p-4 bg-green-50 border border-green-200 rounded-xl">
                      <div className="flex items-center gap-2 mb-2">
                        <Check className="h-4 w-4 text-green-600" />
                        <span className="font-medium text-green-800">
                          Voice Description Ready
                        </span>
                      </div>
                      <p className="text-sm text-green-700">
                        {voiceDescription.summary}
                      </p>
                    </div>

                    <button
                      onClick={handleGenerateVoiceOptions}
                      disabled={isGeneratingOptions}
                      className="w-full px-6 py-4 bg-[#171717] hover:bg-[#2a2a2a] text-white font-medium rounded-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                    >
                      {isGeneratingOptions ? (
                        <>
                          <Loader2 className="h-5 w-5 animate-spin" />
                          Generating 3 Voice Options...
                        </>
                      ) : (
                        <>
                          <Sparkles className="h-5 w-5" />
                          Generate Voice Options
                        </>
                      )}
                    </button>
                  </div>
                )}

                {/* Step 3: Select Voice Option */}
                {generatedVoiceOptions.length > 0 && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h4 className="font-medium text-[#171717]">
                        Select a Voice
                      </h4>
                      <button
                        onClick={handleGenerateVoiceOptions}
                        disabled={isGeneratingOptions}
                        className="text-sm text-[#374151] hover:text-[#171717] flex items-center gap-1"
                      >
                        <RefreshCw className="h-4 w-4" />
                        Regenerate
                      </button>
                    </div>

                    <div className="grid gap-3">
                      {generatedVoiceOptions.map((option, index) => (
                        <button
                          key={option.id}
                          onClick={() => setSelectedVoiceOption(option)}
                          className={cn(
                            'p-4 rounded-xl border-2 text-left transition-all',
                            selectedVoiceOption?.id === option.id
                              ? 'border-[#171717] bg-[#F3F4F6]'
                              : 'border-[rgba(34,42,53,0.06)] hover:border-[#DCDCDC]'
                          )}
                        >
                          <div className="flex items-center gap-4">
                            <div className="w-10 h-10 rounded-full bg-[#F3F4F6] flex items-center justify-center flex-shrink-0">
                              <span className="text-sm font-semibold text-[#374151]">
                                {index + 1}
                              </span>
                            </div>
                            <div className="flex-1">
                              <p className="font-medium text-[#171717]">
                                Voice Option {index + 1}
                              </p>
                              <p className="text-sm text-[#374151]">
                                {option.description}
                              </p>
                            </div>
                            {option.sample_url && (
                              <AudioPlayer
                                src={option.sample_url}
                                variant="compact"
                                showDownload={false}
                                className="flex-shrink-0"
                              />
                            )}
                            {selectedVoiceOption?.id === option.id && (
                              <Check className="h-5 w-5 text-[#171717] flex-shrink-0" />
                            )}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Voice Clone Flow */}
            {creationMethod === 'clone' && (
              <div className="space-y-6">
                <div className="text-center">
                  <p className="text-sm text-[#374151] mb-4">
                    Upload a 10-30 second audio sample of the voice you want to
                    clone
                  </p>

                  {!cloneAudioFile ? (
                    <label
                      className={cn(
                        'flex flex-col items-center justify-center w-full aspect-video max-w-md mx-auto rounded-xl border-2 border-dashed cursor-pointer transition-all',
                        'border-[rgba(34,42,53,0.06)] hover:border-[#DCDCDC] bg-[#F3F4F6]'
                      )}
                    >
                      <Upload className="h-10 w-10 mb-3 text-[#9CA3AF]" />
                      <p className="text-sm text-[#374151]">
                        <span className="font-medium">Click to upload</span> or
                        drag and drop
                      </p>
                      <p className="text-xs text-[#9CA3AF] mt-1">
                        MP3, WAV, or M4A (max 10MB)
                      </p>
                      <input
                        type="file"
                        className="hidden"
                        accept="audio/mpeg,audio/mp3,audio/wav,audio/x-m4a,audio/mp4"
                        onChange={handleFileUpload}
                      />
                    </label>
                  ) : (
                    <div className="max-w-md mx-auto space-y-4">
                      <div className="p-4 bg-[#F3F4F6] rounded-xl">
                        <div className="flex items-center gap-3 mb-3">
                          <FileAudio className="h-5 w-5 text-[#374151]" />
                          <span className="text-sm font-medium text-[#171717] truncate">
                            {cloneAudioFile.name}
                          </span>
                          <button
                            onClick={() => {
                              setCloneAudioFile(null);
                              if (cloneAudioUrl)
                                URL.revokeObjectURL(cloneAudioUrl);
                              setCloneAudioUrl(null);
                            }}
                            className="ml-auto text-[#9CA3AF] hover:text-red-500"
                          >
                            Remove
                          </button>
                        </div>
                        {cloneAudioUrl && (
                          <AudioPlayer
                            src={cloneAudioUrl}
                            variant="compact"
                            showDownload={false}
                          />
                        )}
                      </div>

                      {!selectedVoiceOption && (
                        <button
                          onClick={handleCloneVoice}
                          disabled={isLoading}
                          className="w-full px-6 py-4 bg-[#171717] hover:bg-[#2a2a2a] text-white font-medium rounded-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                        >
                          {isLoading ? (
                            <>
                              <Loader2 className="h-5 w-5 animate-spin" />
                              Creating Cloned Voice...
                            </>
                          ) : (
                            <>
                              <Mic className="h-5 w-5" />
                              Clone This Voice
                            </>
                          )}
                        </button>
                      )}

                      {selectedVoiceOption && (
                        <div className="p-4 bg-green-50 border border-green-200 rounded-xl">
                          <div className="flex items-center gap-2">
                            <Check className="h-4 w-4 text-green-600" />
                            <span className="font-medium text-green-800">
                              Voice Cloned Successfully
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Error */}
            {error && (
              <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-600 flex items-start gap-2 mt-4">
                <AlertCircle className="h-5 w-5 flex-shrink-0" />
                <span>{error}</span>
              </div>
            )}
          </div>
        )}

        {/* Step 4: Configure Settings */}
        {step === 4 && (
          <div className="p-6 md:p-8">
            <div className="text-center mb-6">
              <h2 className="text-xl font-semibold text-[#171717]">
                Configure Voice Settings
              </h2>
              <p className="text-[#374151] mt-1">
                Fine-tune how your voice sounds
              </p>
            </div>

            <VoiceSettingsEditor
              provider={selectedProvider}
              settings={voiceSettings}
              onChange={setVoiceSettings}
              voiceId={selectedVoiceOption?.provider_voice_id}
              onPreview={handleSettingsPreview}
            />
          </div>
        )}

        {/* Step 5: Test Voice */}
        {step === 5 && (
          <div className="p-6 md:p-8">
            <div className="text-center mb-6">
              <h2 className="text-xl font-semibold text-[#171717]">
                Test Your Voice
              </h2>
              <p className="text-[#374151] mt-1">
                Generate a sample to hear how it sounds
              </p>
            </div>

            <div className="space-y-6 max-w-lg mx-auto">
              <div>
                <label className="block text-sm font-medium text-[#171717] mb-2">
                  Test Text
                </label>
                <textarea
                  value={testText}
                  onChange={(e) => setTestText(e.target.value)}
                  placeholder="Enter text to test the voice..."
                  rows={4}
                  className="w-full px-4 py-3 bg-[#F3F4F6] border border-[rgba(34,42,53,0.06)] rounded-xl text-[#171717] text-sm placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#C15F3C] transition-all resize-none"
                />
              </div>

              <button
                onClick={handleGenerateTest}
                disabled={isGeneratingTest || !testText.trim()}
                className="w-full px-6 py-4 bg-[#171717] hover:bg-[#2a2a2a] text-white font-medium rounded-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {isGeneratingTest ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin" />
                    Generating Test Audio...
                  </>
                ) : testAudioUrl ? (
                  <>
                    <RefreshCw className="h-5 w-5" />
                    Regenerate
                  </>
                ) : (
                  <>
                    <Play className="h-5 w-5" />
                    Generate Test Audio
                  </>
                )}
              </button>

              {error && (
                <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-600 flex items-start gap-2">
                  <AlertCircle className="h-5 w-5 flex-shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {testAudioUrl && (
                <AudioPlayer
                  src={testAudioUrl}
                  title="Test Audio"
                  variant="full"
                  showWaveform
                />
              )}
            </div>
          </div>
        )}

        {/* Step 6: Save Voice */}
        {step === 6 && (
          <div className="p-6 md:p-8">
            <div className="text-center mb-6">
              <h2 className="text-xl font-semibold text-[#171717]">
                Save Your Voice
              </h2>
              <p className="text-[#374151] mt-1">
                Give your voice a name and save it
              </p>
            </div>

            <div className="space-y-6 max-w-lg mx-auto">
              <div>
                <label className="block text-sm font-medium text-[#171717] mb-2">
                  Voice Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={voiceName}
                  onChange={(e) => setVoiceName(e.target.value)}
                  placeholder="e.g., Sarah's Warm Voice"
                  className="w-full px-4 py-3 bg-[#F3F4F6] border border-[rgba(34,42,53,0.06)] rounded-xl text-[#171717] text-sm placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#C15F3C] transition-all"
                />
              </div>

              <div className="flex items-center justify-between p-4 bg-[#F3F4F6] rounded-xl">
                <div>
                  <p className="font-medium text-[#171717]">
                    Set as Primary Voice
                  </p>
                  <p className="text-sm text-[#374151]">
                    Use this voice by default for{' '}
                    {selectedCharacter?.name || 'this character'}
                  </p>
                </div>
                <button
                  onClick={() => setIsPrimary(!isPrimary)}
                  className={cn(
                    'w-12 h-6 rounded-full transition-all relative',
                    isPrimary ? 'bg-[#171717]' : 'bg-[#DCDCDC]'
                  )}
                >
                  <div
                    className={cn(
                      'absolute top-1 w-4 h-4 bg-white rounded-full transition-all',
                      isPrimary ? 'left-7' : 'left-1'
                    )}
                  />
                </button>
              </div>

              {/* Summary */}
              <div className="p-4 bg-[#F3F4F6] rounded-xl space-y-3">
                <h4 className="font-medium text-[#171717]">Voice Summary</h4>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-[#374151]">Character</span>
                    <span className="text-[#171717]">
                      {selectedCharacter?.name}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#374151]">Provider</span>
                    <span className="text-[#171717]">
                      {selectedProvider === 'elevenlabs'
                        ? 'ElevenLabs'
                        : selectedProvider === 'minimax'
                          ? 'MiniMax'
                          : 'Custom'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#374151]">Method</span>
                    <span className="text-[#171717]">
                      {creationMethod === 'design'
                        ? 'Voice Design'
                        : 'Voice Clone'}
                    </span>
                  </div>
                </div>
              </div>

              {testAudioUrl && (
                <div>
                  <p className="text-sm text-[#374151] mb-2">Sample Preview</p>
                  <AudioPlayer
                    src={testAudioUrl}
                    variant="compact"
                    showDownload={false}
                  />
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
            {step > 1 ? (
              <button
                onClick={handleBack}
                className="px-4 py-2 text-[#374151] hover:text-[#171717] flex items-center gap-2"
              >
                <ArrowLeft className="h-4 w-4" />
                Back
              </button>
            ) : (
              onCancel && (
                <button
                  onClick={onCancel}
                  className="px-4 py-2 text-[#374151] hover:text-[#171717]"
                >
                  Cancel
                </button>
              )
            )}
          </div>

          {step < totalSteps ? (
            <button
              onClick={handleNext}
              disabled={!canProceed()}
              className="px-6 py-3 bg-[#171717] hover:bg-[#2a2a2a] text-white font-medium rounded-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
            >
              Continue
              <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              onClick={handleSave}
              disabled={!canProceed() || isSaving}
              className="px-6 py-3 bg-[#171717] hover:bg-[#2a2a2a] text-white font-medium rounded-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
            >
              {isSaving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Check className="h-4 w-4" />
                  Save Voice
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default VoiceCreatorWizard;
