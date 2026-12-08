'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import {
  Plus,
  Search,
  Loader2,
  Mic,
  Play,
  Pause,
  Clock,
  Volume2,
  Users,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useWorkspace } from '@/context/workspace-context';
import {
  getVoicesWithCharacters,
  getVoiceStats,
  getRecentAudioGenerations,
  type CharacterVoiceWithCharacter,
  type VoiceProvider,
} from '@/lib/supabase/voices';

type FilterProvider = 'all' | VoiceProvider;

export default function VoiceStudioPage() {
  const { user } = useAuth();
  const { workspaceId } = useWorkspace();
  const [voices, setVoices] = useState<CharacterVoiceWithCharacter[]>([]);
  const [recentGenerations, setRecentGenerations] = useState<
    Array<{
      id: string;
      text: string;
      audio_url: string | null;
      created_at: string;
      voice_name?: string;
      character_name?: string;
    }>
  >([]);
  const [stats, setStats] = useState<{
    total: number;
    byProvider: Record<VoiceProvider, number>;
    active: number;
    totalGenerations: number;
  } | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterProvider, setFilterProvider] = useState<FilterProvider>('all');
  const [filterCharacter, setFilterCharacter] = useState<string | null>(null);
  const [playingAudio, setPlayingAudio] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (user && workspaceId) {
      loadData();
    }
  }, [user, workspaceId]);

  const loadData = async () => {
    if (!user || !workspaceId) return;
    setIsLoading(true);

    try {
      const [voicesData, statsData, generationsData] = await Promise.all([
        getVoicesWithCharacters(workspaceId),
        getVoiceStats(workspaceId),
        getRecentAudioGenerations(workspaceId, 5),
      ]);

      setVoices(voicesData);
      setStats(statsData);
      setRecentGenerations(generationsData);
    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handlePlaySample = (audioUrl: string, id: string) => {
    if (playingAudio === id) {
      audioRef.current?.pause();
      setPlayingAudio(null);
    } else {
      if (audioRef.current) {
        audioRef.current.pause();
      }
      audioRef.current = new Audio(audioUrl);
      audioRef.current.play();
      audioRef.current.onended = () => setPlayingAudio(null);
      setPlayingAudio(id);
    }
  };

  const filteredVoices = voices.filter((voice) => {
    const matchesSearch =
      voice.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      voice.character?.name.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesProvider = filterProvider === 'all' || voice.provider === filterProvider;
    const matchesCharacter = !filterCharacter || voice.character_id === filterCharacter;
    return matchesSearch && matchesProvider && matchesCharacter;
  });

  // Get unique characters from voices
  const uniqueCharacters = Array.from(
    new Map(
      voices
        .filter((v) => v.character)
        .map((v) => [v.character!.id, { id: v.character!.id, name: v.character!.name }])
    ).values()
  );

  const providerLabels: Record<VoiceProvider, string> = {
    elevenlabs: 'ElevenLabs',
    minimax: 'MiniMax',
    resemble: 'Resemble',
    custom: 'Custom',
  };

  const providerColors: Record<VoiceProvider, string> = {
    elevenlabs: 'bg-[#F3F4F6] text-[#374151]',
    minimax: 'bg-blue-100 text-blue-700',
    resemble: 'bg-teal-100 text-teal-700',
    custom: 'bg-[#F3F4F6] text-[#374151]',
  };

  return (
    <div className="max-w-6xl mx-auto px-6 py-12">
      {/* Header */}
      <div className="flex items-center justify-between mb-10">
        <div>
          <h1 className="text-3xl font-semibold text-[#171717] tracking-tight">Voice Studio</h1>
          <p className="text-[#374151] mt-2">Create and manage AI voices for your characters</p>
        </div>
        <div className="flex items-center gap-3">
          <Link
            href="/influencers/voice/library"
            className="px-4 py-2.5 text-[#374151] hover:text-[#171717] hover:bg-[#F3F4F6] rounded-xl transition-all flex items-center gap-2"
          >
            <Volume2 className="h-4 w-4" />
            Voice Library
          </Link>
          <Link
            href="/influencers/voice/create"
            className="px-5 py-3 bg-[#171717] hover:bg-[#2a2a2a] text-white text-sm font-medium rounded-xl transition-all flex items-center gap-2"
          >
            <Plus className="h-4 w-4" />
            Create Voice
          </Link>
        </div>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-4 gap-4 mb-10">
        <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-5" style={{ boxShadow: 'var(--shadow-card)' }}>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#F3F4F6] flex items-center justify-center">
              <Mic className="h-5 w-5 text-[#374151]" />
            </div>
            <div>
              <p className="text-2xl font-semibold text-[#171717]">{stats?.total || 0}</p>
              <p className="text-sm text-[#374151]">Total Voices</p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-5" style={{ boxShadow: 'var(--shadow-card)' }}>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-green-100 flex items-center justify-center">
              <Volume2 className="h-5 w-5 text-green-600" />
            </div>
            <div>
              <p className="text-2xl font-semibold text-[#171717]">{stats?.active || 0}</p>
              <p className="text-sm text-[#374151]">Active Voices</p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-5" style={{ boxShadow: 'var(--shadow-card)' }}>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-100 flex items-center justify-center">
              <Users className="h-5 w-5 text-blue-600" />
            </div>
            <div>
              <p className="text-2xl font-semibold text-[#171717]">
                {stats?.byProvider.elevenlabs || 0}
              </p>
              <p className="text-sm text-[#374151]">ElevenLabs</p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-5" style={{ boxShadow: 'var(--shadow-card)' }}>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-100 flex items-center justify-center">
              <Clock className="h-5 w-5 text-amber-600" />
            </div>
            <div>
              <p className="text-2xl font-semibold text-[#171717]">
                {stats?.totalGenerations || 0}
              </p>
              <p className="text-sm text-[#374151]">Generations</p>
            </div>
          </div>
        </div>
      </div>

      {/* Recent Audio Generations */}
      {recentGenerations.length > 0 && (
        <div className="mb-10">
          <h2 className="text-sm font-medium text-[#9CA3AF] uppercase tracking-wide mb-4">
            Recent Generations
          </h2>
          <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] divide-y divide-[rgba(34,42,53,0.06)]">
            {recentGenerations.map((gen) => (
              <div key={gen.id} className="p-4 flex items-center gap-4">
                {gen.audio_url ? (
                  <button
                    onClick={() => handlePlaySample(gen.audio_url!, gen.id)}
                    className="w-10 h-10 rounded-full bg-[#F3F4F6] flex items-center justify-center hover:bg-[#E5E7EB] transition-all"
                  >
                    {playingAudio === gen.id ? (
                      <Pause className="h-4 w-4 text-[#374151]" />
                    ) : (
                      <Play className="h-4 w-4 text-[#374151] ml-0.5" />
                    )}
                  </button>
                ) : (
                  <div className="w-10 h-10 rounded-full bg-[#F3F4F6] flex items-center justify-center">
                    <Loader2 className="h-4 w-4 text-[#9CA3AF] animate-spin" />
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-[#171717] truncate">{gen.text}</p>
                  <p className="text-xs text-[#9CA3AF] mt-0.5">
                    {gen.voice_name} - {gen.character_name}
                  </p>
                </div>
                <span className="text-xs text-[#9CA3AF]">
                  {new Date(gen.created_at).toLocaleDateString()}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 mb-8">
        <div className="flex-1 relative max-w-md w-full">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-[#9CA3AF]" />
          <input
            placeholder="Search voices..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-11 pr-4 py-3 bg-white border border-[rgba(34,42,53,0.06)] rounded-xl text-[#171717] text-sm placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#C15F3C] transition-all"
          />
        </div>

        {/* Character Filter */}
        {uniqueCharacters.length > 1 && (
          <select
            value={filterCharacter || ''}
            onChange={(e) => setFilterCharacter(e.target.value || null)}
            className="px-4 py-3 bg-white border border-[rgba(34,42,53,0.06)] rounded-xl text-sm text-[#171717] focus:outline-none focus:border-[#C15F3C] transition-all"
          >
            <option value="">All Characters</option>
            {uniqueCharacters.map((char) => (
              <option key={char.id} value={char.id}>
                {char.name}
              </option>
            ))}
          </select>
        )}

        {/* Provider Filter */}
        <div className="flex items-center gap-2 bg-white p-1.5 rounded-xl border border-[rgba(34,42,53,0.06)]">
          {(['all', 'elevenlabs', 'minimax', 'custom'] as FilterProvider[]).map((provider) => {
            const isActive = filterProvider === provider;

            return (
              <button
                key={provider}
                onClick={() => setFilterProvider(provider)}
                className={`px-3 py-2 text-sm rounded-lg capitalize transition-all ${
                  isActive
                    ? 'bg-[#171717] text-white'
                    : 'text-[#374151] hover:text-[#171717] hover:bg-[#F3F4F6]'
                }`}
              >
                {provider === 'all' ? 'All' : providerLabels[provider]}
              </button>
            );
          })}
        </div>
      </div>

      {/* Loading State */}
      {isLoading && (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-[#9CA3AF]" />
        </div>
      )}

      {/* Empty State */}
      {!isLoading && filteredVoices.length === 0 && (
        <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-16 text-center" style={{ boxShadow: 'var(--shadow-card)' }}>
          <div className="w-16 h-16 bg-[#F3F4F6] rounded-2xl flex items-center justify-center mx-auto mb-5">
            <Mic className="h-7 w-7 text-[#9CA3AF]" />
          </div>
          <h3 className="text-lg font-semibold text-[#171717] mb-2">
            {searchQuery || filterProvider !== 'all' || filterCharacter
              ? 'No matching voices'
              : 'No voices yet'}
          </h3>
          <p className="text-sm text-[#374151] mb-6 max-w-md mx-auto">
            {searchQuery || filterProvider !== 'all' || filterCharacter
              ? 'Try adjusting your search or filters'
              : 'Create your first AI voice to give your characters unique, consistent voices across all content.'}
          </p>
          {!searchQuery && filterProvider === 'all' && !filterCharacter && (
            <Link
              href="/influencers/voice/create"
              className="px-5 py-3 bg-[#171717] hover:bg-[#2a2a2a] text-white text-sm font-medium rounded-xl transition-all inline-flex items-center gap-2"
            >
              <Plus className="h-4 w-4" />
              Create Voice
            </Link>
          )}
        </div>
      )}

      {/* Voices Grid */}
      {!isLoading && filteredVoices.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredVoices.map((voice) => (
            <Link
              key={voice.id}
              href={`/influencers/voice/${voice.id}`}
              className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-5 hover:border-[rgba(34,42,53,0.12)] transition-all group"
            >
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#374151] to-[#374151] flex items-center justify-center">
                    <Mic className="h-6 w-6 text-white" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-[#171717] group-hover:text-[#374151] transition-colors">
                      {voice.name}
                    </h3>
                    <p className="text-sm text-[#374151]">{voice.character?.name || 'No character'}</p>
                  </div>
                </div>
                {voice.is_active && (
                  <span className="px-2 py-1 bg-green-100 text-green-700 text-xs font-medium rounded">
                    Active
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2 mb-3">
                <span
                  className={`px-2 py-1 text-xs font-medium rounded ${providerColors[voice.provider]}`}
                >
                  {providerLabels[voice.provider]}
                </span>
                <span className="text-xs text-[#9CA3AF] capitalize">{voice.creation_method}</span>
              </div>

              {voice.voice_description && (
                <p className="text-sm text-[#374151] line-clamp-2">{voice.voice_description}</p>
              )}

              {voice.sample_audio_url && (
                <div className="mt-4 pt-4 border-t border-[rgba(34,42,53,0.06)]">
                  <button
                    onClick={(e) => {
                      e.preventDefault();
                      handlePlaySample(voice.sample_audio_url!, voice.id);
                    }}
                    className="flex items-center gap-2 text-sm text-[#374151] hover:text-[#374151]"
                  >
                    {playingAudio === voice.id ? (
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
                </div>
              )}
            </Link>
          ))}
        </div>
      )}

      {/* Tips Section */}
      {!isLoading && voices.length > 0 && (
        <div className="mt-12 bg-gradient-to-br from-[#F9FAFB] to-[#F3F4F6] rounded-2xl border border-[rgba(34,42,53,0.06)] p-6">
          <div className="flex items-start gap-4">
            <div className="w-10 h-10 rounded-xl bg-[#F3F4F6] flex items-center justify-center flex-shrink-0">
              <Sparkles className="h-5 w-5 text-[#374151]" />
            </div>
            <div>
              <h3 className="font-semibold text-[#171717] mb-2">Voice Tips</h3>
              <ul className="text-sm text-[#374151] space-y-2">
                <li>
                  <strong>Consistency:</strong> Use the same voice across all content for a
                  character to build audience recognition and trust.
                </li>
                <li>
                  <strong>Voice Design:</strong> For best results with voice design, describe the
                  voice in detail - age, accent, emotion, speaking style.
                </li>
                <li>
                  <strong>Voice Cloning:</strong> Upload 30+ seconds of clear audio without
                  background noise for the best clone quality.
                </li>
                <li>
                  <strong>Settings:</strong> Lower stability creates more expressive voices, higher
                  stability is more consistent.
                </li>
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
