'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Loader2,
  Mic,
  Upload,
  Wand2,
  Play,
  Pause,
  Volume2,
  User,
  AlertCircle,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useWorkspace } from '@/context/workspace-context';
import { getInfluencers, getCharacters, type Influencer, type InfluencerCharacter } from '@/lib/supabase/influencers';
import {
  createVoice,
  type VoiceProvider,
  type ElevenLabsSettings,
  type MiniMaxSettings,
  getDefaultSettings,
} from '@/lib/supabase/voices';

type WizardStep = 'character' | 'provider' | 'method' | 'settings' | 'test' | 'save';
type VoiceCreationMethod = 'design' | 'clone' | 'upload';

const STEPS: WizardStep[] = ['character', 'provider', 'method', 'settings', 'test', 'save'];

const STEP_LABELS: Record<WizardStep, string> = {
  character: 'Select Character',
  provider: 'Choose Provider',
  method: 'Creation Method',
  settings: 'Configure Voice',
  test: 'Test Voice',
  save: 'Save Voice',
};

const PROVIDER_INFO: Record<
  VoiceProvider,
  {
    name: string;
    description: string;
    logo: string;
    color: string;
    features: string[];
  }
> = {
  elevenlabs: {
    name: 'ElevenLabs',
    description: 'Industry-leading AI voice synthesis with natural intonation',
    logo: '/providers/elevenlabs.svg',
    color: 'neutral',
    features: ['Voice Design', 'Voice Cloning', 'Multiple Languages', 'Emotion Control'],
  },
  minimax: {
    name: 'MiniMax',
    description: 'Cost-effective voice synthesis with good quality',
    logo: '/providers/minimax.svg',
    color: 'blue',
    features: ['Voice Design', 'Voice Cloning', 'Fast Generation', 'Affordable'],
  },
  resemble: {
    name: 'Resemble AI',
    description: 'Real-time voice cloning with custom voice synthesis',
    logo: '/providers/resemble.svg',
    color: 'teal',
    features: ['Voice Cloning', 'Neural Voice', 'Localization', 'Speech-to-Speech'],
  },
  custom: {
    name: 'Custom Upload',
    description: 'Use your own pre-recorded voice samples',
    logo: '',
    color: 'gray',
    features: ['Full Control', 'Existing Voices', 'No API Cost'],
  },
};

export default function CreateVoicePage() {
  const router = useRouter();
  const { user } = useAuth();
  const { workspaceId } = useWorkspace();
  const [currentStep, setCurrentStep] = useState<WizardStep>('character');
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Data
  const [influencers, setInfluencers] = useState<Influencer[]>([]);
  const [characters, setCharacters] = useState<InfluencerCharacter[]>([]);
  const [filteredCharacters, setFilteredCharacters] = useState<InfluencerCharacter[]>([]);

  // Form state
  const [selectedInfluencer, setSelectedInfluencer] = useState<string | null>(null);
  const [selectedCharacter, setSelectedCharacter] = useState<InfluencerCharacter | null>(null);
  const [selectedProvider, setSelectedProvider] = useState<VoiceProvider | null>(null);
  const [creationMethod, setCreationMethod] = useState<VoiceCreationMethod | null>(null);
  const [voiceDescription, setVoiceDescription] = useState('');
  const [uploadedAudio, setUploadedAudio] = useState<File | null>(null);
  const [uploadedAudioUrl, setUploadedAudioUrl] = useState<string | null>(null);
  const [settings, setSettings] = useState<ElevenLabsSettings | MiniMaxSettings>(getDefaultSettings('elevenlabs') as ElevenLabsSettings);
  const [voiceName, setVoiceName] = useState('');
  const [testText, setTestText] = useState(
    'Hello, this is a test of my new AI voice. I hope it sounds natural and engaging!'
  );
  const [generatedAudioUrl, setGeneratedAudioUrl] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (user && workspaceId) {
      loadData();
    }
  }, [user, workspaceId]);

  useEffect(() => {
    if (selectedInfluencer) {
      setFilteredCharacters(characters.filter((c) => c.influencer_id === selectedInfluencer));
    } else {
      setFilteredCharacters(characters);
    }
  }, [selectedInfluencer, characters]);

  useEffect(() => {
    if (selectedProvider) {
      setSettings(getDefaultSettings(selectedProvider) as ElevenLabsSettings | MiniMaxSettings);
    }
  }, [selectedProvider]);

  const loadData = async () => {
    if (!user || !workspaceId) return;
    setIsLoading(true);

    try {
      const influencersData = await getInfluencers(workspaceId);
      setInfluencers(influencersData);

      // Load all characters for all influencers
      const allCharacters: InfluencerCharacter[] = [];
      for (const influencer of influencersData) {
        const chars = await getCharacters(influencer.id);
        allCharacters.push(...chars);
      }
      setCharacters(allCharacters);
      setFilteredCharacters(allCharacters);
    } catch (err) {
      console.error('Error loading data:', err);
      setError('Failed to load characters');
    } finally {
      setIsLoading(false);
    }
  };

  const currentStepIndex = STEPS.indexOf(currentStep);
  const canGoBack = currentStepIndex > 0;
  const canGoNext = () => {
    switch (currentStep) {
      case 'character':
        return selectedCharacter !== null;
      case 'provider':
        return selectedProvider !== null;
      case 'method':
        return creationMethod !== null;
      case 'settings':
        if (creationMethod === 'design') {
          return voiceDescription.length > 10;
        } else if (creationMethod === 'clone' || creationMethod === 'upload') {
          return uploadedAudio !== null;
        }
        return true;
      case 'test':
        return true;
      case 'save':
        return voiceName.length > 0;
      default:
        return false;
    }
  };

  const goBack = () => {
    if (canGoBack) {
      setCurrentStep(STEPS[currentStepIndex - 1]);
    }
  };

  const goNext = () => {
    if (canGoNext() && currentStepIndex < STEPS.length - 1) {
      setCurrentStep(STEPS[currentStepIndex + 1]);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setUploadedAudio(file);
      setUploadedAudioUrl(URL.createObjectURL(file));
    }
  };

  const handlePlayAudio = (url: string) => {
    if (isPlaying) {
      audioRef.current?.pause();
      setIsPlaying(false);
    } else {
      if (audioRef.current) {
        audioRef.current.pause();
      }
      audioRef.current = new Audio(url);
      audioRef.current.play();
      audioRef.current.onended = () => setIsPlaying(false);
      setIsPlaying(true);
    }
  };

  const handleGenerateTest = async () => {
    if (!selectedProvider || !testText) return;

    setIsGenerating(true);
    setError(null);

    try {
      // For testing during voice creation, we'll use the text-to-speech endpoint
      // with a default voice from the provider
      const response = await fetch('/api/text-to-speech', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          text: testText,
          voice: selectedProvider === 'elevenlabs' ? 'rachel' : 'default',
          stability: (settings as { stability?: number }).stability ?? 0.5,
          similarityBoost: (settings as { similarity_boost?: number }).similarity_boost ?? 0.75,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || `Failed to generate audio: ${response.status}`);
      }

      // Convert the audio response to a blob URL
      const audioBlob = await response.blob();
      const audioUrl = URL.createObjectURL(audioBlob);
      setGeneratedAudioUrl(audioUrl);
    } catch (err) {
      console.error('Error generating test audio:', err);
      setError(err instanceof Error ? err.message : 'Failed to generate test audio');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSave = async () => {
    if (!user || !selectedCharacter || !selectedProvider || !creationMethod || !voiceName) return;

    setIsSaving(true);
    setError(null);

    try {
      const voice = await createVoice({
        character_id: selectedCharacter.id,
        user_id: user.id,
        workspace_id: workspaceId ?? undefined,
        name: voiceName,
        provider: selectedProvider,
        voice_description: voiceDescription || undefined,
        voice_design_prompt: creationMethod === 'design' ? voiceDescription : undefined,
        settings,
        sample_audio_url: uploadedAudioUrl || generatedAudioUrl || undefined,
        is_active: true,
      });

      if (voice) {
        router.push(`/influencers/voice/${voice.id}`);
      } else {
        setError('Failed to create voice');
      }
    } catch (err) {
      console.error('Error creating voice:', err);
      setError('Failed to create voice');
    } finally {
      setIsSaving(false);
    }
  };

  const renderStepContent = () => {
    switch (currentStep) {
      case 'character':
        return (
          <div className="space-y-6">
            <div>
              <h2 className="text-xl font-semibold text-[#171717] mb-2">Select a Character</h2>
              <p className="text-[#374151]">
                Choose which character this voice will belong to. The voice will be used across all
                content for this character.
              </p>
            </div>

            {/* Influencer Filter */}
            {influencers.length > 1 && (
              <div>
                <label className="block text-sm font-medium text-[#171717] mb-2">
                  Filter by Influencer
                </label>
                <select
                  value={selectedInfluencer || ''}
                  onChange={(e) => {
                    setSelectedInfluencer(e.target.value || null);
                    setSelectedCharacter(null);
                  }}
                  className="w-full px-4 py-3 bg-white border border-[rgba(34,42,53,0.06)] rounded-xl text-[#171717] focus:outline-none focus:border-[#C15F3C] transition-all"
                >
                  <option value="">All Influencers</option>
                  {influencers.map((inf) => (
                    <option key={inf.id} value={inf.id}>
                      {inf.name} - {inf.niche}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Character Grid */}
            <div className="grid grid-cols-2 gap-4">
              {filteredCharacters.map((character) => {
                const isSelected = selectedCharacter?.id === character.id;
                const influencer = influencers.find((i) => i.id === character.influencer_id);

                return (
                  <button
                    key={character.id}
                    onClick={() => setSelectedCharacter(character)}
                    className={`p-4 rounded-xl border-2 text-left transition-all ${
                      isSelected
                        ? 'border-[#171717] bg-[#F9FAFB]'
                        : 'border-[rgba(34,42,53,0.06)] hover:border-[rgba(34,42,53,0.12)]'
                    }`}
                  >
                    <div className="flex items-center gap-3 mb-2">
                      <div className="w-12 h-12 rounded-xl bg-[#F3F4F6] flex items-center justify-center">
                        <User className="h-6 w-6 text-[#9CA3AF]" />
                      </div>
                      <div>
                        <h3 className="font-semibold text-[#171717]">{character.name}</h3>
                        <p className="text-sm text-[#374151]">{influencer?.name}</p>
                      </div>
                      {isSelected && (
                        <Check className="h-5 w-5 text-[#374151] ml-auto" />
                      )}
                    </div>
                    {character.concept && (
                      <p className="text-sm text-[#374151] line-clamp-2">{character.concept}</p>
                    )}
                  </button>
                );
              })}
            </div>

            {filteredCharacters.length === 0 && (
              <div className="text-center py-12">
                <User className="h-12 w-12 text-[#9CA3AF] mx-auto mb-4" />
                <p className="text-[#374151]">No characters found</p>
                <Link
                  href="/influencers/characters/new"
                  className="text-[#374151] hover:text-[#374151] font-medium mt-2 inline-block"
                >
                  Create a character first
                </Link>
              </div>
            )}
          </div>
        );

      case 'provider':
        return (
          <div className="space-y-6">
            <div>
              <h2 className="text-xl font-semibold text-[#171717] mb-2">Choose Voice Provider</h2>
              <p className="text-[#374151]">
                Select the AI voice provider for generating audio.
              </p>
            </div>

            <div className="space-y-4">
              {(Object.keys(PROVIDER_INFO) as VoiceProvider[]).map((provider) => {
                const info = PROVIDER_INFO[provider];
                const isSelected = selectedProvider === provider;

                return (
                  <button
                    key={provider}
                    onClick={() => setSelectedProvider(provider)}
                    className={`w-full p-6 rounded-xl border-2 text-left transition-all ${
                      isSelected
                        ? 'border-[#171717] bg-[#F9FAFB]'
                        : 'border-[rgba(34,42,53,0.06)] hover:border-[rgba(34,42,53,0.12)]'
                    }`}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-4">
                        <div
                          className={`w-14 h-14 rounded-xl flex items-center justify-center ${
                            provider === 'elevenlabs'
                              ? 'bg-[#F3F4F6]'
                              : provider === 'minimax'
                              ? 'bg-blue-100'
                              : 'bg-[#F3F4F6]'
                          }`}
                        >
                          <Mic
                            className={`h-7 w-7 ${
                              provider === 'elevenlabs'
                                ? 'text-[#374151]'
                                : provider === 'minimax'
                                ? 'text-blue-600'
                                : 'text-[#6B7280]'
                            }`}
                          />
                        </div>
                        <div>
                          <h3 className="font-semibold text-[#171717] text-lg">{info.name}</h3>
                          <p className="text-[#374151] text-sm mt-1">{info.description}</p>
                        </div>
                      </div>
                      {isSelected && <Check className="h-6 w-6 text-[#374151] flex-shrink-0" />}
                    </div>
                    <div className="flex flex-wrap gap-2 mt-4">
                      {info.features.map((feature) => (
                        <span
                          key={feature}
                          className="px-3 py-1 bg-white border border-[rgba(34,42,53,0.06)] rounded-full text-xs text-[#374151]"
                        >
                          {feature}
                        </span>
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        );

      case 'method':
        return (
          <div className="space-y-6">
            <div>
              <h2 className="text-xl font-semibold text-[#171717] mb-2">Voice Creation Method</h2>
              <p className="text-[#374151]">
                Choose how you want to create your voice.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4">
              {selectedProvider !== 'custom' && (
                <>
                  <button
                    onClick={() => setCreationMethod('design')}
                    className={`p-6 rounded-xl border-2 text-left transition-all ${
                      creationMethod === 'design'
                        ? 'border-[#171717] bg-[#F9FAFB]'
                        : 'border-[rgba(34,42,53,0.06)] hover:border-[rgba(34,42,53,0.12)]'
                    }`}
                  >
                    <div className="flex items-start gap-4">
                      <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#374151] to-[#374151] flex items-center justify-center">
                        <Wand2 className="h-6 w-6 text-white" />
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center justify-between">
                          <h3 className="font-semibold text-[#171717]">Voice Design</h3>
                          {creationMethod === 'design' && (
                            <Check className="h-5 w-5 text-[#374151]" />
                          )}
                        </div>
                        <p className="text-[#374151] text-sm mt-1">
                          Describe your ideal voice and AI will generate it. Great for creating
                          unique, synthetic voices.
                        </p>
                      </div>
                    </div>
                  </button>

                  <button
                    onClick={() => setCreationMethod('clone')}
                    className={`p-6 rounded-xl border-2 text-left transition-all ${
                      creationMethod === 'clone'
                        ? 'border-[#171717] bg-[#F9FAFB]'
                        : 'border-[rgba(34,42,53,0.06)] hover:border-[rgba(34,42,53,0.12)]'
                    }`}
                  >
                    <div className="flex items-start gap-4">
                      <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-500 to-cyan-600 flex items-center justify-center">
                        <Mic className="h-6 w-6 text-white" />
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center justify-between">
                          <h3 className="font-semibold text-[#171717]">Voice Clone</h3>
                          {creationMethod === 'clone' && (
                            <Check className="h-5 w-5 text-[#374151]" />
                          )}
                        </div>
                        <p className="text-[#374151] text-sm mt-1">
                          Upload audio samples to clone an existing voice. Best for replicating
                          specific voices.
                        </p>
                      </div>
                    </div>
                  </button>
                </>
              )}

              <button
                onClick={() => setCreationMethod('upload')}
                className={`p-6 rounded-xl border-2 text-left transition-all ${
                  creationMethod === 'upload'
                    ? 'border-[#171717] bg-[#F9FAFB]'
                    : 'border-[rgba(34,42,53,0.06)] hover:border-[rgba(34,42,53,0.12)]'
                }`}
              >
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#374151] to-[#4B5563] flex items-center justify-center">
                    <Upload className="h-6 w-6 text-white" />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center justify-between">
                      <h3 className="font-semibold text-[#171717]">Upload Sample</h3>
                      {creationMethod === 'upload' && (
                        <Check className="h-5 w-5 text-[#374151]" />
                      )}
                    </div>
                    <p className="text-[#374151] text-sm mt-1">
                      Upload an existing voice sample to use as reference. Good for using
                      pre-recorded voices.
                    </p>
                  </div>
                </div>
              </button>
            </div>
          </div>
        );

      case 'settings':
        return (
          <div className="space-y-6">
            <div>
              <h2 className="text-xl font-semibold text-[#171717] mb-2">Configure Voice</h2>
              <p className="text-[#374151]">
                {creationMethod === 'design'
                  ? 'Describe your ideal voice and adjust settings.'
                  : 'Upload your audio sample and configure settings.'}
              </p>
            </div>

            {creationMethod === 'design' ? (
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-[#171717] mb-2">
                    Voice Description
                  </label>
                  <textarea
                    value={voiceDescription}
                    onChange={(e) => setVoiceDescription(e.target.value)}
                    placeholder="Describe your ideal voice... (e.g., 'A warm, friendly female voice in her 30s with a slight British accent. Calm and reassuring tone, perfect for meditation content.')"
                    rows={4}
                    className="w-full px-4 py-3 bg-white border border-[rgba(34,42,53,0.06)] rounded-xl text-[#171717] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#C15F3C] transition-all resize-none"
                  />
                  <p className="text-xs text-[#9CA3AF] mt-2">
                    Be specific about age, gender, accent, emotion, and speaking style.
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-[#171717] mb-2">
                    Upload Audio Sample
                  </label>
                  <div
                    onClick={() => fileInputRef.current?.click()}
                    className="border-2 border-dashed border-[rgba(34,42,53,0.06)] rounded-xl p-8 text-center cursor-pointer hover:border-[rgba(34,42,53,0.12)] transition-all"
                  >
                    {uploadedAudio ? (
                      <div className="space-y-3">
                        <div className="w-16 h-16 bg-green-100 rounded-xl flex items-center justify-center mx-auto">
                          <Check className="h-8 w-8 text-green-600" />
                        </div>
                        <p className="font-medium text-[#171717]">{uploadedAudio.name}</p>
                        <p className="text-sm text-[#374151]">
                          {(uploadedAudio.size / (1024 * 1024)).toFixed(2)} MB
                        </p>
                        {uploadedAudioUrl && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handlePlayAudio(uploadedAudioUrl);
                            }}
                            className="inline-flex items-center gap-2 px-4 py-2 bg-[#F3F4F6] text-[#374151] rounded-lg hover:bg-[#E5E7EB] transition-all"
                          >
                            {isPlaying ? (
                              <>
                                <Pause className="h-4 w-4" />
                                Pause
                              </>
                            ) : (
                              <>
                                <Play className="h-4 w-4" />
                                Preview
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <div className="w-16 h-16 bg-[#F3F4F6] rounded-xl flex items-center justify-center mx-auto">
                          <Upload className="h-8 w-8 text-[#9CA3AF]" />
                        </div>
                        <p className="font-medium text-[#171717]">Click to upload audio</p>
                        <p className="text-sm text-[#374151]">MP3, WAV, M4A up to 10MB</p>
                        <p className="text-xs text-[#9CA3AF]">
                          For best results, upload 30+ seconds of clear audio without background
                          noise.
                        </p>
                      </div>
                    )}
                  </div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="audio/*"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </div>
              </div>
            )}

            {/* Voice Settings */}
            <div className="space-y-4 pt-4 border-t border-[rgba(34,42,53,0.06)]">
              <h3 className="font-medium text-[#171717]">Voice Settings</h3>

              {selectedProvider === 'elevenlabs' && (
                <>
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="text-sm text-[#374151]">Stability</label>
                      <span className="text-sm font-medium text-[#171717]">
                        {Math.round(((settings as ElevenLabsSettings).stability || 0.5) * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="1"
                      step="0.01"
                      value={(settings as ElevenLabsSettings).stability || 0.5}
                      onChange={(e) =>
                        setSettings({ ...settings, stability: parseFloat(e.target.value) })
                      }
                      className="w-full h-2 bg-[#E5E7EB] rounded-lg appearance-none cursor-pointer accent-[#C15F3C]"
                    />
                    <p className="text-xs text-[#9CA3AF] mt-1">
                      Lower = more expressive, Higher = more consistent
                    </p>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="text-sm text-[#374151]">Similarity Boost</label>
                      <span className="text-sm font-medium text-[#171717]">
                        {Math.round(((settings as ElevenLabsSettings).similarity_boost || 0.75) * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="1"
                      step="0.01"
                      value={(settings as ElevenLabsSettings).similarity_boost || 0.75}
                      onChange={(e) =>
                        setSettings({ ...settings, similarity_boost: parseFloat(e.target.value) })
                      }
                      className="w-full h-2 bg-[#E5E7EB] rounded-lg appearance-none cursor-pointer accent-[#C15F3C]"
                    />
                    <p className="text-xs text-[#9CA3AF] mt-1">How closely to match the original voice</p>
                  </div>
                </>
              )}

              {selectedProvider === 'minimax' && (
                <>
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="text-sm text-[#374151]">Speed</label>
                      <span className="text-sm font-medium text-[#171717]">
                        {(settings as MiniMaxSettings).speed || 1}x
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0.5"
                      max="2"
                      step="0.1"
                      value={(settings as MiniMaxSettings).speed || 1}
                      onChange={(e) =>
                        setSettings({ ...settings, speed: parseFloat(e.target.value) })
                      }
                      className="w-full h-2 bg-[#E5E7EB] rounded-lg appearance-none cursor-pointer accent-[#C15F3C]"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="text-sm text-[#374151]">Pitch</label>
                      <span className="text-sm font-medium text-[#171717]">
                        {(settings as MiniMaxSettings).pitch || 0}
                      </span>
                    </div>
                    <input
                      type="range"
                      min="-12"
                      max="12"
                      step="1"
                      value={(settings as MiniMaxSettings).pitch || 0}
                      onChange={(e) =>
                        setSettings({ ...settings, pitch: parseInt(e.target.value) })
                      }
                      className="w-full h-2 bg-[#E5E7EB] rounded-lg appearance-none cursor-pointer accent-[#C15F3C]"
                    />
                  </div>
                </>
              )}
            </div>
          </div>
        );

      case 'test':
        return (
          <div className="space-y-6">
            <div>
              <h2 className="text-xl font-semibold text-[#171717] mb-2">Test Your Voice</h2>
              <p className="text-[#374151]">
                Generate a sample to preview how your voice sounds.
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-[#171717] mb-2">Test Text</label>
              <textarea
                value={testText}
                onChange={(e) => setTestText(e.target.value)}
                rows={3}
                className="w-full px-4 py-3 bg-white border border-[rgba(34,42,53,0.06)] rounded-xl text-[#171717] focus:outline-none focus:border-[#C15F3C] transition-all resize-none"
              />
            </div>

            <button
              onClick={handleGenerateTest}
              disabled={isGenerating || testText.length < 10}
              className="w-full px-5 py-4 bg-gradient-to-r from-[#374151] to-[#374151] hover:from-[#374151] hover:to-[#374151] disabled:from-[#D1D5DB] disabled:to-[#D1D5DB] text-white font-medium rounded-xl transition-all flex items-center justify-center gap-2"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" />
                  Generating...
                </>
              ) : (
                <>
                  <Volume2 className="h-5 w-5" />
                  Generate Test Audio
                </>
              )}
            </button>

            {generatedAudioUrl && (
              <div className="bg-[#F9FAFB] rounded-xl p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-medium text-[#171717]">Generated Audio</h3>
                    <p className="text-sm text-[#374151] mt-1">Click to preview your voice</p>
                  </div>
                  <button
                    onClick={() => handlePlayAudio(generatedAudioUrl)}
                    className="w-14 h-14 rounded-full bg-[#171717] hover:bg-[#2a2a2a] flex items-center justify-center transition-all"
                  >
                    {isPlaying ? (
                      <Pause className="h-6 w-6 text-white" />
                    ) : (
                      <Play className="h-6 w-6 text-white ml-1" />
                    )}
                  </button>
                </div>
              </div>
            )}

            <p className="text-sm text-[#9CA3AF] text-center">
              You can skip this step and test your voice later.
            </p>
          </div>
        );

      case 'save':
        return (
          <div className="space-y-6">
            <div>
              <h2 className="text-xl font-semibold text-[#171717] mb-2">Save Your Voice</h2>
              <p className="text-[#374151]">Give your voice a name and save it to your library.</p>
            </div>

            <div>
              <label className="block text-sm font-medium text-[#171717] mb-2">Voice Name</label>
              <input
                type="text"
                value={voiceName}
                onChange={(e) => setVoiceName(e.target.value)}
                placeholder={`${selectedCharacter?.name}'s Voice`}
                className="w-full px-4 py-3 bg-white border border-[rgba(34,42,53,0.06)] rounded-xl text-[#171717] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#C15F3C] transition-all"
              />
            </div>

            {/* Summary */}
            <div className="bg-[#F3F4F6] rounded-xl p-5 space-y-3">
              <h3 className="font-medium text-[#171717]">Voice Summary</h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-[#374151]">Character</span>
                  <span className="font-medium text-[#171717]">{selectedCharacter?.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#374151]">Provider</span>
                  <span className="font-medium text-[#171717]">
                    {selectedProvider && PROVIDER_INFO[selectedProvider].name}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#374151]">Method</span>
                  <span className="font-medium text-[#171717] capitalize">{creationMethod}</span>
                </div>
              </div>
            </div>

            {error && (
              <div className="flex items-center gap-2 text-red-600 bg-red-50 px-4 py-3 rounded-xl">
                <AlertCircle className="h-5 w-5 flex-shrink-0" />
                <p className="text-sm">{error}</p>
              </div>
            )}

            <button
              onClick={handleSave}
              disabled={isSaving || voiceName.length === 0}
              className="w-full px-5 py-4 bg-[#171717] hover:bg-[#2a2a2a] disabled:bg-[#D1D5DB] text-white font-medium rounded-xl transition-all flex items-center justify-center gap-2"
            >
              {isSaving ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" />
                  Creating Voice...
                </>
              ) : (
                <>
                  <Check className="h-5 w-5" />
                  Create Voice
                </>
              )}
            </button>
          </div>
        );

      default:
        return null;
    }
  };

  if (isLoading || !workspaceId) {
    return (
      <div className="min-h-screen bg-[#F3F4F6] flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-[#9CA3AF]" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F3F4F6]">
      {/* Header */}
      <div className="sticky top-0 z-20 bg-white border-b border-[rgba(34,42,53,0.06)]">
        <div className="max-w-3xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <button
                onClick={() => router.push('/influencers/voice')}
                className="p-2 text-[#374151] hover:text-[#171717] hover:bg-[#F3F4F6] rounded-lg transition-all"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
              <div>
                <h1 className="text-lg font-semibold text-[#171717]">Create Voice</h1>
                <p className="text-sm text-[#374151]">
                  Step {currentStepIndex + 1} of {STEPS.length}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Progress Steps */}
      <div className="bg-white border-b border-[rgba(34,42,53,0.06)]">
        <div className="max-w-3xl mx-auto px-6 py-4">
          <div className="flex items-center gap-2">
            {STEPS.map((step, index) => {
              const isCompleted = index < currentStepIndex;
              const isCurrent = index === currentStepIndex;

              return (
                <div key={step} className="flex items-center gap-2 flex-1">
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium transition-all ${
                      isCompleted
                        ? 'bg-green-500 text-white'
                        : isCurrent
                        ? 'bg-[#171717] text-white'
                        : 'bg-[#E5E7EB] text-[#9CA3AF]'
                    }`}
                  >
                    {isCompleted ? <Check className="h-4 w-4" /> : index + 1}
                  </div>
                  {index < STEPS.length - 1 && (
                    <div
                      className={`flex-1 h-1 rounded ${
                        isCompleted ? 'bg-green-500' : 'bg-[#E5E7EB]'
                      }`}
                    />
                  )}
                </div>
              );
            })}
          </div>
          <div className="flex justify-between mt-2">
            {STEPS.map((step, index) => (
              <span
                key={step}
                className={`text-xs ${
                  index === currentStepIndex ? 'text-[#171717] font-medium' : 'text-[#9CA3AF]'
                }`}
              >
                {STEP_LABELS[step]}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-3xl mx-auto px-6 py-8">
        <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-8" style={{ boxShadow: 'var(--shadow-card)' }}>
          {renderStepContent()}
        </div>

        {/* Navigation */}
        <div className="flex items-center justify-between mt-6">
          <button
            onClick={goBack}
            disabled={!canGoBack}
            className={`px-5 py-3 rounded-xl font-medium transition-all flex items-center gap-2 ${
              canGoBack
                ? 'text-[#171717] hover:bg-white'
                : 'text-[#9CA3AF] cursor-not-allowed'
            }`}
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </button>

          {currentStep !== 'save' && (
            <button
              onClick={goNext}
              disabled={!canGoNext()}
              className={`px-5 py-3 rounded-xl font-medium transition-all flex items-center gap-2 ${
                canGoNext()
                  ? 'bg-[#171717] hover:bg-[#2a2a2a] text-white'
                  : 'bg-[#E5E7EB] text-[#9CA3AF] cursor-not-allowed'
              }`}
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
