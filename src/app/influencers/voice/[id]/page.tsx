'use client';

import { useState, useEffect, useRef, use } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  Loader2,
  Mic,
  MoreVertical,
  Star,
  Trash2,
  Edit3,
  Play,
  Pause,
  Volume2,
  Settings,
  Clock,
  AlertCircle,
  Check,
  Copy,
  AlertTriangle,
  ChevronDown,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import {
  getVoiceWithCharacter,
  getAudioGenerations,
  updateVoice,
  deleteVoice,
  setActiveVoice,
  createAudioGeneration,
  type CharacterVoiceWithCharacter,
  type VoiceAudioGeneration,
  type ElevenLabsSettings,
  type MiniMaxSettings,
  type VoiceProvider,
} from '@/lib/supabase/voices';
import { getInfluencer, type Influencer } from '@/lib/supabase/influencers';

interface VoiceDetailPageProps {
  params: Promise<{ id: string }>;
}

const PROVIDER_LABELS: Record<VoiceProvider, string> = {
  elevenlabs: 'ElevenLabs',
  minimax: 'MiniMax',
  resemble: 'Resemble',
  custom: 'Custom',
};

const PROVIDER_COLORS: Record<VoiceProvider, string> = {
  elevenlabs: 'bg-[#F3F4F6] text-[#374151]',
  minimax: 'bg-blue-100 text-blue-700',
  resemble: 'bg-teal-100 text-teal-700',
  custom: 'bg-[#F3F4F6] text-[#374151]',
};

export default function VoiceDetailPage({ params }: VoiceDetailPageProps) {
  const { id } = use(params);
  const router = useRouter();
  const { user } = useAuth();
  const [voice, setVoice] = useState<CharacterVoiceWithCharacter | null>(null);
  const [influencer, setInfluencer] = useState<Influencer | null>(null);
  const [generations, setGenerations] = useState<VoiceAudioGeneration[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [playingAudio, setPlayingAudio] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Edit form state
  const [editName, setEditName] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editSettings, setEditSettings] = useState<ElevenLabsSettings | MiniMaxSettings>({});

  // Generate audio state
  const [generateText, setGenerateText] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);

  // ElevenLabs voice selection state
  const [elevenlabsVoices, setElevenlabsVoices] = useState<Array<{
    voice_id: string;
    name: string;
    category: string;
    description: string | null;
    preview_url: string | null;
    labels: Record<string, string>;
  }>>([]);
  const [isLoadingVoices, setIsLoadingVoices] = useState(false);
  const [showVoiceSelector, setShowVoiceSelector] = useState(false);
  const [selectedElevenlabsVoice, setSelectedElevenlabsVoice] = useState<string | null>(null);
  const [isAssigningVoice, setIsAssigningVoice] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (user && id) {
      loadVoice();
    }
  }, [user, id]);

  const loadVoice = async () => {
    setIsLoading(true);
    try {
      const voiceData = await getVoiceWithCharacter(id);
      if (voiceData) {
        setVoice(voiceData);
        setEditName(voiceData.name);
        setEditDescription(voiceData.voice_description || '');
        setEditSettings(voiceData.settings as ElevenLabsSettings | MiniMaxSettings);

        // Load influencer info
        if (voiceData.character) {
          const influencerData = await getInfluencer(voiceData.character.influencer_id);
          setInfluencer(influencerData);
        }

        // Load generations
        const generationsData = await getAudioGenerations(id, {
          limit: 20,
        });
        setGenerations(generationsData);
      }
    } catch (error) {
      console.error('Error loading voice:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handlePlayAudio = (audioUrl: string, audioId: string) => {
    if (playingAudio === audioId) {
      audioRef.current?.pause();
      setPlayingAudio(null);
    } else {
      if (audioRef.current) {
        audioRef.current.pause();
      }
      audioRef.current = new Audio(audioUrl);
      audioRef.current.play();
      audioRef.current.onended = () => setPlayingAudio(null);
      setPlayingAudio(audioId);
    }
  };

  const handleSaveEdit = async () => {
    if (!voice) return;

    setIsSaving(true);
    try {
      const updated = await updateVoice(voice.id, {
        name: editName,
        voice_description: editDescription || null,
        settings: editSettings,
      });

      if (updated) {
        setVoice({ ...voice, ...updated });
        setIsEditing(false);
      }
    } catch (error) {
      console.error('Error updating voice:', error);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!voice || !confirm('Are you sure you want to delete this voice? This cannot be undone.')) {
      return;
    }

    const success = await deleteVoice(voice.id);
    if (success) {
      router.push('/influencers/voice');
    } else {
      alert('Failed to delete voice');
    }
  };

  const handleSetActive = async () => {
    if (!voice) return;

    const success = await setActiveVoice(voice.character_id, voice.id);
    if (success) {
      setVoice({ ...voice, is_active: true });
      setShowMenu(false);
    }
  };

  const handleGenerateAudio = async () => {
    if (!voice || !user || generateText.length < 5) return;

    setIsGenerating(true);
    try {
      // Call the actual TTS API
      const response = await fetch('/api/voices/generate-audio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          voiceId: voice.id,
          text: generateText,
          settings: voice.settings,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || `Generation failed: ${response.status}`);
      }

      // Reload generations to show the new one
      const generationsData = await getAudioGenerations(voice.id, { limit: 20 });
      setGenerations(generationsData);
      setGenerateText('');
    } catch (error) {
      console.error('Error generating audio:', error);
      alert(error instanceof Error ? error.message : 'Failed to generate audio');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopySettings = () => {
    if (!voice) return;
    navigator.clipboard.writeText(JSON.stringify(voice.settings, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Load ElevenLabs voices for selection
  const loadElevenlabsVoices = async () => {
    if (elevenlabsVoices.length > 0) {
      setShowVoiceSelector(true);
      return;
    }

    setIsLoadingVoices(true);
    try {
      const response = await fetch('/api/voices/elevenlabs-voices');
      if (response.ok) {
        const data = await response.json();
        setElevenlabsVoices(data.voices || []);
        setShowVoiceSelector(true);
      } else {
        const errorData = await response.json();
        alert(errorData.error || 'Failed to load ElevenLabs voices');
      }
    } catch (error) {
      console.error('Error loading ElevenLabs voices:', error);
      alert('Failed to load ElevenLabs voices');
    } finally {
      setIsLoadingVoices(false);
    }
  };

  // Assign an ElevenLabs voice to this voice record
  const handleAssignVoice = async (voiceId: string) => {
    if (!voice) return;

    setIsAssigningVoice(true);
    try {
      const response = await fetch(`/api/voices/${voice.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          providerVoiceId: voiceId,
        }),
      });

      if (response.ok) {
        const data = await response.json();
        setVoice({ ...voice, provider_voice_id: voiceId });
        setShowVoiceSelector(false);
        setSelectedElevenlabsVoice(null);
        alert('Voice assigned successfully! You can now generate audio.');
      } else {
        const errorData = await response.json();
        alert(errorData.error || 'Failed to assign voice');
      }
    } catch (error) {
      console.error('Error assigning voice:', error);
      alert('Failed to assign voice');
    } finally {
      setIsAssigningVoice(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#F3F4F6] flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-[#9CA3AF]" />
      </div>
    );
  }

  if (!voice) {
    return (
      <div className="min-h-screen bg-[#F3F4F6] flex items-center justify-center">
        <div className="text-center">
          <AlertCircle className="h-12 w-12 text-[#9CA3AF] mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-[#171717] mb-2">Voice not found</h2>
          <p className="text-[#374151] mb-4">This voice may have been deleted.</p>
          <Link
            href="/influencers/voice"
            className="text-[#374151] hover:text-[#374151] font-medium"
          >
            Back to Voice Studio
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F3F4F6]">
      {/* Header */}
      <div className="sticky top-0 z-20 bg-white border-b border-[rgba(34,42,53,0.06)]">
        <div className="max-w-5xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <button
                onClick={() => router.push('/influencers/voice')}
                className="p-2 text-[#374151] hover:text-[#171717] hover:bg-[#F3F4F6] rounded-lg transition-all"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#374151] to-[#374151] flex items-center justify-center">
                  <Mic className="h-6 w-6 text-white" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h1 className="text-lg font-semibold text-[#171717]">{voice.name}</h1>
                    {voice.is_active && (
                      <span className="px-2 py-0.5 bg-green-100 text-green-700 text-xs font-medium rounded flex items-center gap-1">
                        <Star className="h-3 w-3" />
                        Active
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-[#374151]">
                    {voice.character?.name} - {influencer?.name}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {isSaving && (
                <span className="text-sm text-[#9CA3AF] flex items-center gap-1">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  Saving...
                </span>
              )}

              {voice.sample_audio_url && (
                <button
                  onClick={() => handlePlayAudio(voice.sample_audio_url!, 'sample')}
                  className="px-4 py-2 text-[#374151] hover:text-[#171717] hover:bg-[#F3F4F6] rounded-xl transition-all flex items-center gap-2"
                >
                  {playingAudio === 'sample' ? (
                    <>
                      <Pause className="h-4 w-4" />
                      Pause Sample
                    </>
                  ) : (
                    <>
                      <Play className="h-4 w-4" />
                      Play Sample
                    </>
                  )}
                </button>
              )}

              {/* More Menu */}
              <div className="relative">
                <button
                  onClick={() => setShowMenu(!showMenu)}
                  className="p-2 text-[#374151] hover:text-[#171717] hover:bg-[#F3F4F6] rounded-lg transition-all"
                >
                  <MoreVertical className="h-5 w-5" />
                </button>

                {showMenu && (
                  <>
                    <div className="fixed inset-0 z-10" onClick={() => setShowMenu(false)} />
                    <div className="absolute right-0 top-full mt-1 w-48 bg-white rounded-xl shadow-lg border border-[rgba(34,42,53,0.06)] py-1 z-20">
                      <button
                        onClick={() => {
                          setIsEditing(true);
                          setShowMenu(false);
                        }}
                        className="w-full flex items-center gap-2 px-4 py-2 text-sm text-[#374151] hover:bg-[#F3F4F6] hover:text-[#171717]"
                      >
                        <Edit3 className="h-4 w-4" />
                        Edit Voice
                      </button>
                      {!voice.is_active && (
                        <button
                          onClick={handleSetActive}
                          className="w-full flex items-center gap-2 px-4 py-2 text-sm text-[#374151] hover:bg-[#F3F4F6] hover:text-[#171717]"
                        >
                          <Star className="h-4 w-4" />
                          Set as Active
                        </button>
                      )}
                      <hr className="my-1 border-[rgba(34,42,53,0.06)]" />
                      <button
                        onClick={handleDelete}
                        className="w-full flex items-center gap-2 px-4 py-2 text-sm text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="h-4 w-4" />
                        Delete Voice
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-5xl mx-auto px-6 py-8">
        <div className="grid grid-cols-3 gap-8">
          {/* Main Content */}
          <div className="col-span-2 space-y-8">
            {/* Voice Info */}
            <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-[#171717]">Voice Information</h2>
                {isEditing ? (
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setIsEditing(false)}
                      className="px-3 py-1.5 text-sm text-[#374151] hover:text-[#171717]"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleSaveEdit}
                      disabled={isSaving}
                      className="px-4 py-1.5 bg-[#171717] hover:bg-[#2a2a2a] text-white text-sm font-medium rounded-lg transition-all flex items-center gap-1"
                    >
                      {isSaving ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Check className="h-3 w-3" />
                      )}
                      Save
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setIsEditing(true)}
                    className="text-sm text-[#374151] hover:text-[#374151]"
                  >
                    Edit
                  </button>
                )}
              </div>

              {isEditing ? (
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-[#171717] mb-2">Name</label>
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="w-full px-4 py-2 bg-white border border-[rgba(34,42,53,0.06)] rounded-lg text-[#171717] focus:outline-none focus:border-[#C15F3C] transition-all"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-[#171717] mb-2">
                      Description
                    </label>
                    <textarea
                      value={editDescription}
                      onChange={(e) => setEditDescription(e.target.value)}
                      rows={3}
                      className="w-full px-4 py-2 bg-white border border-[rgba(34,42,53,0.06)] rounded-lg text-[#171717] focus:outline-none focus:border-[#C15F3C] transition-all resize-none"
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-center gap-2">
                    <span className={`px-3 py-1 text-sm font-medium rounded ${PROVIDER_COLORS[voice.provider]}`}>
                      {PROVIDER_LABELS[voice.provider]}
                    </span>
                    <span className={`px-3 py-1 text-sm rounded ${
                      voice.status === 'active'
                        ? 'bg-green-100 text-green-700'
                        : voice.status === 'processing'
                        ? 'bg-amber-100 text-amber-700'
                        : 'bg-red-100 text-red-700'
                    }`}>
                      {voice.status}
                    </span>
                  </div>

                  {voice.voice_description && (
                    <p className="text-[#374151]">{voice.voice_description}</p>
                  )}

                  {voice.voice_design_prompt && (
                    <div>
                      <h3 className="text-sm font-medium text-[#9CA3AF] uppercase tracking-wide mb-2">
                        Voice Design Prompt
                      </h3>
                      <p className="text-sm text-[#374151] bg-[#F3F4F6] rounded-lg p-3">
                        {voice.voice_design_prompt}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Missing Provider Voice ID Warning */}
            {voice.provider === 'elevenlabs' && !voice.provider_voice_id && (
              <div className="bg-amber-50 border border-amber-200 rounded-2xl p-6">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="h-5 w-5 text-amber-600 flex-shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <h3 className="font-semibold text-amber-800 mb-1">Voice Not Configured</h3>
                    <p className="text-sm text-amber-700 mb-4">
                      This voice doesn&apos;t have an ElevenLabs voice ID assigned. You need to select a voice from ElevenLabs to generate audio.
                    </p>

                    {!showVoiceSelector ? (
                      <button
                        onClick={loadElevenlabsVoices}
                        disabled={isLoadingVoices}
                        className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white font-medium rounded-lg transition-all flex items-center gap-2"
                      >
                        {isLoadingVoices ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            Loading Voices...
                          </>
                        ) : (
                          <>
                            <Mic className="h-4 w-4" />
                            Select ElevenLabs Voice
                          </>
                        )}
                      </button>
                    ) : (
                      <div className="space-y-3">
                        <div className="relative">
                          <select
                            value={selectedElevenlabsVoice || ''}
                            onChange={(e) => setSelectedElevenlabsVoice(e.target.value)}
                            className="w-full px-4 py-3 bg-white border border-amber-300 rounded-lg text-[#171717] appearance-none cursor-pointer focus:outline-none focus:border-amber-500"
                          >
                            <option value="">Select a voice...</option>
                            {elevenlabsVoices.map((v) => (
                              <option key={v.voice_id} value={v.voice_id}>
                                {v.name} {v.labels?.gender ? `(${v.labels.gender})` : ''} - {v.category}
                              </option>
                            ))}
                          </select>
                          <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 h-5 w-5 text-[#374151] pointer-events-none" />
                        </div>

                        {selectedElevenlabsVoice && (
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => handleAssignVoice(selectedElevenlabsVoice)}
                              disabled={isAssigningVoice}
                              className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white font-medium rounded-lg transition-all flex items-center gap-2"
                            >
                              {isAssigningVoice ? (
                                <>
                                  <Loader2 className="h-4 w-4 animate-spin" />
                                  Assigning...
                                </>
                              ) : (
                                <>
                                  <Check className="h-4 w-4" />
                                  Assign Voice
                                </>
                              )}
                            </button>
                            <button
                              onClick={() => {
                                setShowVoiceSelector(false);
                                setSelectedElevenlabsVoice(null);
                              }}
                              className="px-4 py-2 text-[#374151] hover:text-[#171717] transition-all"
                            >
                              Cancel
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Generate Audio Section */}
            <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-6">
              <h2 className="text-lg font-semibold text-[#171717] mb-4">Generate Audio</h2>
              <div className="space-y-4">
                <textarea
                  value={generateText}
                  onChange={(e) => setGenerateText(e.target.value)}
                  placeholder="Enter text to convert to speech..."
                  rows={4}
                  className="w-full px-4 py-3 bg-white border border-[rgba(34,42,53,0.06)] rounded-xl text-[#171717] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#C15F3C] transition-all resize-none"
                  disabled={voice.provider === 'elevenlabs' && !voice.provider_voice_id}
                />
                <div className="flex items-center justify-between">
                  <span className="text-sm text-[#9CA3AF]">
                    {generateText.length} characters
                  </span>
                  <button
                    onClick={handleGenerateAudio}
                    disabled={isGenerating || generateText.length < 5 || (voice.provider === 'elevenlabs' && !voice.provider_voice_id)}
                    className="px-5 py-3 bg-gradient-to-r from-[#374151] to-[#374151] hover:from-[#374151] hover:to-[#374151] disabled:from-[#D1D5DB] disabled:to-[#D1D5DB] text-white font-medium rounded-xl transition-all flex items-center gap-2"
                  >
                    {isGenerating ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Generating...
                      </>
                    ) : (
                      <>
                        <Volume2 className="h-4 w-4" />
                        Generate Audio
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>

            {/* Audio Generation History */}
            <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-6">
              <h2 className="text-lg font-semibold text-[#171717] mb-4">Generation History</h2>

              {generations.length === 0 ? (
                <div className="text-center py-8">
                  <Clock className="h-10 w-10 text-[#9CA3AF] mx-auto mb-3" />
                  <p className="text-[#374151]">No audio generations yet</p>
                  <p className="text-sm text-[#9CA3AF] mt-1">
                    Generate your first audio using the form above
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {generations.map((gen) => (
                    <div
                      key={gen.id}
                      className="flex items-center gap-4 p-4 bg-[#F3F4F6] rounded-xl"
                    >
                      {gen.audio_url && gen.status === 'completed' ? (
                        <button
                          onClick={() => handlePlayAudio(gen.audio_url!, gen.id)}
                          className="w-10 h-10 rounded-full bg-[#F3F4F6] flex items-center justify-center hover:bg-[#E5E7EB] transition-all flex-shrink-0"
                        >
                          {playingAudio === gen.id ? (
                            <Pause className="h-4 w-4 text-[#374151]" />
                          ) : (
                            <Play className="h-4 w-4 text-[#374151] ml-0.5" />
                          )}
                        </button>
                      ) : gen.status === 'pending' || gen.status === 'processing' ? (
                        <div className="w-10 h-10 rounded-full bg-amber-100 flex items-center justify-center flex-shrink-0">
                          <Loader2 className="h-4 w-4 text-amber-600 animate-spin" />
                        </div>
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center flex-shrink-0">
                          <AlertCircle className="h-4 w-4 text-red-600" />
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-[#171717] line-clamp-2">{gen.text}</p>
                        <div className="flex items-center gap-2 mt-1">
                          <span className={`text-xs px-1.5 py-0.5 rounded ${
                            gen.status === 'completed'
                              ? 'bg-green-100 text-green-700'
                              : gen.status === 'processing' || gen.status === 'pending'
                              ? 'bg-amber-100 text-amber-700'
                              : 'bg-red-100 text-red-700'
                          }`}>
                            {gen.status}
                          </span>
                          {gen.duration_seconds && (
                            <span className="text-xs text-[#9CA3AF]">
                              {gen.duration_seconds.toFixed(1)}s
                            </span>
                          )}
                          <span className="text-xs text-[#9CA3AF]">
                            {new Date(gen.created_at).toLocaleDateString()}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Settings Card */}
            <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-5">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold text-[#171717] flex items-center gap-2">
                  <Settings className="h-4 w-4" />
                  Voice Settings
                </h3>
                <button
                  onClick={handleCopySettings}
                  className="text-xs text-[#374151] hover:text-[#171717] flex items-center gap-1"
                >
                  {copied ? (
                    <>
                      <Check className="h-3 w-3" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      Copy
                    </>
                  )}
                </button>
              </div>

              {voice.provider === 'elevenlabs' && (
                <div className="space-y-3">
                  <div>
                    <div className="flex items-center justify-between text-sm mb-1">
                      <span className="text-[#374151]">Stability</span>
                      <span className="font-medium text-[#171717]">
                        {Math.round(((voice.settings as ElevenLabsSettings).stability || 0.5) * 100)}%
                      </span>
                    </div>
                    <div className="h-2 bg-[#E5E7EB] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#F9FAFB]0 rounded-full"
                        style={{
                          width: `${((voice.settings as ElevenLabsSettings).stability || 0.5) * 100}%`,
                        }}
                      />
                    </div>
                  </div>
                  <div>
                    <div className="flex items-center justify-between text-sm mb-1">
                      <span className="text-[#374151]">Similarity</span>
                      <span className="font-medium text-[#171717]">
                        {Math.round(((voice.settings as ElevenLabsSettings).similarity_boost || 0.75) * 100)}%
                      </span>
                    </div>
                    <div className="h-2 bg-[#E5E7EB] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#F9FAFB]0 rounded-full"
                        style={{
                          width: `${((voice.settings as ElevenLabsSettings).similarity_boost || 0.75) * 100}%`,
                        }}
                      />
                    </div>
                  </div>
                  {(voice.settings as ElevenLabsSettings).model_id && (
                    <div className="pt-2 border-t border-[rgba(34,42,53,0.06)]">
                      <span className="text-xs text-[#9CA3AF]">Model</span>
                      <p className="text-sm text-[#171717] font-mono">
                        {(voice.settings as ElevenLabsSettings).model_id}
                      </p>
                    </div>
                  )}
                </div>
              )}

              {voice.provider === 'minimax' && (
                <div className="space-y-3">
                  <div>
                    <div className="flex items-center justify-between text-sm mb-1">
                      <span className="text-[#374151]">Speed</span>
                      <span className="font-medium text-[#171717]">
                        {(voice.settings as MiniMaxSettings).speed || 1}x
                      </span>
                    </div>
                  </div>
                  <div>
                    <div className="flex items-center justify-between text-sm mb-1">
                      <span className="text-[#374151]">Pitch</span>
                      <span className="font-medium text-[#171717]">
                        {(voice.settings as MiniMaxSettings).pitch || 0}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Character Info */}
            {voice.character && (
              <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-5">
                <h3 className="font-semibold text-[#171717] mb-3">Character</h3>
                <Link
                  href={`/influencers/characters/${voice.character.id}`}
                  className="flex items-center gap-3 p-3 bg-[#F3F4F6] rounded-xl hover:bg-[#F3F4F6] transition-all"
                >
                  <div className="w-10 h-10 rounded-lg bg-[#F3F4F6] flex items-center justify-center">
                    <Mic className="h-5 w-5 text-[#374151]" />
                  </div>
                  <div>
                    <p className="font-medium text-[#171717]">{voice.character.name}</p>
                    <p className="text-sm text-[#374151]">{influencer?.niche}</p>
                  </div>
                </Link>
              </div>
            )}

            {/* Timestamps */}
            <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-5">
              <h3 className="font-semibold text-[#171717] mb-3">Timestamps</h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-[#374151]">Created</span>
                  <span className="text-[#171717]">
                    {new Date(voice.created_at).toLocaleDateString()}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#374151]">Updated</span>
                  <span className="text-[#171717]">
                    {new Date(voice.updated_at).toLocaleDateString()}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
