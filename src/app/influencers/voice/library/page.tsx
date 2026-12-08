'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import {
  Search,
  Filter,
  Loader2,
  Mic,
  Play,
  Pause,
  Plus,
  Star,
  Trash2,
  MoreVertical,
  CheckCircle2,
  Clock,
  Grid,
  List,
  User,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useWorkspace } from '@/context/workspace-context';
import {
  getVoicesWithCharacters,
  deleteVoice,
  setActiveVoice,
  type CharacterVoiceWithCharacter,
  type VoiceProvider,
  type VoiceStatus,
} from '@/lib/supabase/voices';

type FilterProvider = 'all' | VoiceProvider;
type FilterStatus = 'all' | VoiceStatus;
type ViewMode = 'grid' | 'list';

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

export default function VoiceLibraryPage() {
  const { user } = useAuth();
  const { workspaceId } = useWorkspace();
  const [voices, setVoices] = useState<CharacterVoiceWithCharacter[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterProvider, setFilterProvider] = useState<FilterProvider>('all');
  const [filterStatus, setFilterStatus] = useState<FilterStatus>('all');
  const [filterCharacter, setFilterCharacter] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [playingAudio, setPlayingAudio] = useState<string | null>(null);
  const [selectedVoices, setSelectedVoices] = useState<Set<string>>(new Set());
  const [showMenu, setShowMenu] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (user && workspaceId) {
      loadVoices();
    }
  }, [user, workspaceId]);

  const loadVoices = async () => {
    if (!user || !workspaceId) return;
    setIsLoading(true);
    try {
      const data = await getVoicesWithCharacters(workspaceId);
      setVoices(data);
    } catch (error) {
      console.error('Error loading voices:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handlePlaySample = (audioUrl: string, voiceId: string) => {
    if (playingAudio === voiceId) {
      audioRef.current?.pause();
      setPlayingAudio(null);
    } else {
      if (audioRef.current) {
        audioRef.current.pause();
      }
      audioRef.current = new Audio(audioUrl);
      audioRef.current.play();
      audioRef.current.onended = () => setPlayingAudio(null);
      setPlayingAudio(voiceId);
    }
  };

  const handleDelete = async (voiceId: string) => {
    if (!confirm('Are you sure you want to delete this voice?')) return;

    const success = await deleteVoice(voiceId);
    if (success) {
      setVoices(voices.filter((v) => v.id !== voiceId));
      setSelectedVoices((prev) => {
        const next = new Set(prev);
        next.delete(voiceId);
        return next;
      });
    }
    setShowMenu(null);
  };

  const handleSetActive = async (voiceId: string) => {
    const voice = voices.find((v) => v.id === voiceId);
    if (!voice) return;

    const success = await setActiveVoice(voice.character_id, voiceId);
    if (success) {
      setVoices(
        voices.map((v) => ({
          ...v,
          is_active: v.character_id === voice.character_id ? v.id === voiceId : v.is_active,
        }))
      );
    }
    setShowMenu(null);
  };

  const handleBulkDelete = async () => {
    if (!confirm(`Delete ${selectedVoices.size} selected voices?`)) return;

    for (const voiceId of selectedVoices) {
      await deleteVoice(voiceId);
    }

    setVoices(voices.filter((v) => !selectedVoices.has(v.id)));
    setSelectedVoices(new Set());
  };

  const toggleVoiceSelection = (voiceId: string) => {
    setSelectedVoices((prev) => {
      const next = new Set(prev);
      if (next.has(voiceId)) {
        next.delete(voiceId);
      } else {
        next.add(voiceId);
      }
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedVoices.size === filteredVoices.length) {
      setSelectedVoices(new Set());
    } else {
      setSelectedVoices(new Set(filteredVoices.map((v) => v.id)));
    }
  };

  const filteredVoices = voices.filter((voice) => {
    const matchesSearch =
      voice.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      voice.character?.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      voice.voice_description?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesProvider = filterProvider === 'all' || voice.provider === filterProvider;
    const matchesStatus = filterStatus === 'all' || voice.status === filterStatus;
    const matchesCharacter = !filterCharacter || voice.character_id === filterCharacter;
    return matchesSearch && matchesProvider && matchesStatus && matchesCharacter;
  });

  // Get unique characters from voices
  const uniqueCharacters = Array.from(
    new Map(
      voices
        .filter((v) => v.character)
        .map((v) => [v.character!.id, { id: v.character!.id, name: v.character!.name }])
    ).values()
  );

  const statusCounts = {
    all: voices.length,
    active: voices.filter((v) => v.status === 'active').length,
    inactive: voices.filter((v) => v.status === 'inactive').length,
    processing: voices.filter((v) => v.status === 'processing').length,
    failed: voices.filter((v) => v.status === 'failed').length,
  };

  return (
    <div className="max-w-6xl mx-auto px-6 py-12">
      {/* Header */}
      <div className="flex items-center justify-between mb-10">
        <div>
          <h1 className="text-3xl font-semibold text-[#171717] tracking-tight">Voice Library</h1>
          <p className="text-[#374151] mt-2">Browse and manage all your AI voices</p>
        </div>
        <div className="flex items-center gap-3">
          <Link
            href="/influencers/voice"
            className="px-4 py-2.5 text-[#374151] hover:text-[#171717] hover:bg-[#F3F4F6] rounded-xl transition-all flex items-center gap-2"
          >
            <Mic className="h-4 w-4" />
            Voice Studio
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

      {/* Filters */}
      <div className="flex flex-col lg:flex-row items-start lg:items-center gap-4 mb-8">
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
        <select
          value={filterProvider}
          onChange={(e) => setFilterProvider(e.target.value as FilterProvider)}
          className="px-4 py-3 bg-white border border-[rgba(34,42,53,0.06)] rounded-xl text-sm text-[#171717] focus:outline-none focus:border-[#C15F3C] transition-all"
        >
          <option value="all">All Providers</option>
          <option value="elevenlabs">ElevenLabs</option>
          <option value="minimax">MiniMax</option>
          <option value="custom">Custom</option>
        </select>

        {/* Status Filter */}
        <div className="flex items-center gap-2 bg-white p-1.5 rounded-xl border border-[rgba(34,42,53,0.06)]">
          {(['all', 'active', 'inactive'] as FilterStatus[]).map((status) => {
            const isActive = filterStatus === status;
            const icons: Record<string, React.ElementType> = {
              all: Filter,
              active: CheckCircle2,
              inactive: Clock,
              processing: Loader2,
              failed: Clock,
            };
            const Icon = icons[status] || Filter;

            return (
              <button
                key={status}
                onClick={() => setFilterStatus(status)}
                className={`px-3 py-2 text-sm rounded-lg capitalize transition-all flex items-center gap-2 ${
                  isActive
                    ? 'bg-[#171717] text-white'
                    : 'text-[#374151] hover:text-[#171717] hover:bg-[#F3F4F6]'
                }`}
              >
                <Icon className="h-4 w-4" />
                {status}
                <span
                  className={`text-xs px-1.5 py-0.5 rounded ${
                    isActive ? 'bg-white/20' : 'bg-[#F3F4F6]'
                  }`}
                >
                  {statusCounts[status] || 0}
                </span>
              </button>
            );
          })}
        </div>

        {/* View Mode Toggle */}
        <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-[rgba(34,42,53,0.06)]">
          <button
            onClick={() => setViewMode('grid')}
            className={`p-2 rounded-lg transition-all ${
              viewMode === 'grid' ? 'bg-[#171717] text-white' : 'text-[#374151] hover:text-[#171717]'
            }`}
          >
            <Grid className="h-4 w-4" />
          </button>
          <button
            onClick={() => setViewMode('list')}
            className={`p-2 rounded-lg transition-all ${
              viewMode === 'list' ? 'bg-[#171717] text-white' : 'text-[#374151] hover:text-[#171717]'
            }`}
          >
            <List className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Bulk Actions */}
      {selectedVoices.size > 0 && (
        <div className="mb-6 flex items-center gap-4 p-4 bg-[#F9FAFB] rounded-xl border border-[rgba(34,42,53,0.06)]">
          <span className="text-sm font-medium text-[#374151]">
            {selectedVoices.size} voice{selectedVoices.size > 1 ? 's' : ''} selected
          </span>
          <button
            onClick={handleBulkDelete}
            className="px-3 py-1.5 text-sm text-red-600 hover:bg-red-100 rounded-lg transition-all flex items-center gap-1"
          >
            <Trash2 className="h-4 w-4" />
            Delete Selected
          </button>
          <button
            onClick={() => setSelectedVoices(new Set())}
            className="px-3 py-1.5 text-sm text-[#374151] hover:bg-white rounded-lg transition-all"
          >
            Clear Selection
          </button>
        </div>
      )}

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
            {searchQuery || filterProvider !== 'all' || filterStatus !== 'all' || filterCharacter
              ? 'No matching voices'
              : 'No voices yet'}
          </h3>
          <p className="text-sm text-[#374151] mb-6 max-w-md mx-auto">
            {searchQuery || filterProvider !== 'all' || filterStatus !== 'all' || filterCharacter
              ? 'Try adjusting your search or filters'
              : 'Create your first AI voice to give your characters unique, consistent voices.'}
          </p>
          {!searchQuery && filterProvider === 'all' && filterStatus === 'all' && !filterCharacter && (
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

      {/* Grid View */}
      {!isLoading && filteredVoices.length > 0 && viewMode === 'grid' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredVoices.map((voice) => (
            <div
              key={voice.id}
              className={`bg-white rounded-2xl border p-5 transition-all group relative ${
                selectedVoices.has(voice.id)
                  ? 'border-[#171717] bg-[#F9FAFB]'
                  : 'border-[rgba(34,42,53,0.06)] hover:border-[rgba(34,42,53,0.12)]'
              }`}
            >
              {/* Selection Checkbox */}
              <div
                onClick={() => toggleVoiceSelection(voice.id)}
                className={`absolute top-3 left-3 w-5 h-5 rounded border-2 cursor-pointer flex items-center justify-center transition-all ${
                  selectedVoices.has(voice.id)
                    ? 'bg-[#171717] border-[#171717]'
                    : 'border-[rgba(34,42,53,0.06)] hover:border-[rgba(34,42,53,0.12)] bg-white'
                }`}
              >
                {selectedVoices.has(voice.id) && (
                  <CheckCircle2 className="h-3 w-3 text-white" />
                )}
              </div>

              <Link href={`/influencers/voice/${voice.id}`} className="block">
                <div className="flex items-start justify-between mb-4 pl-6">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#374151] to-[#374151] flex items-center justify-center">
                      <Mic className="h-6 w-6 text-white" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-[#171717] group-hover:text-[#374151] transition-colors">
                        {voice.name}
                      </h3>
                      <p className="text-sm text-[#374151]">
                        {voice.character?.name || 'No character'}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 mb-3">
                  {voice.is_active && (
                    <span className="px-2 py-0.5 bg-green-100 text-green-700 text-xs font-medium rounded flex items-center gap-1">
                      <Star className="h-3 w-3" />
                      Active
                    </span>
                  )}
                  <span className={`px-2 py-1 text-xs font-medium rounded ${PROVIDER_COLORS[voice.provider]}`}>
                    {PROVIDER_LABELS[voice.provider]}
                  </span>
                  <span className={`px-2 py-1 text-xs rounded ${
                    voice.status === 'active'
                      ? 'bg-green-100 text-green-700'
                      : 'bg-[#F3F4F6] text-[#6B7280]'
                  }`}>
                    {voice.status}
                  </span>
                </div>

                {voice.voice_description && (
                  <p className="text-sm text-[#374151] line-clamp-2">{voice.voice_description}</p>
                )}
              </Link>

              <div className="flex items-center justify-between mt-4 pt-4 border-t border-[rgba(34,42,53,0.06)]">
                {voice.sample_audio_url ? (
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
                        Pause
                      </>
                    ) : (
                      <>
                        <Play className="h-4 w-4" />
                        Play Sample
                      </>
                    )}
                  </button>
                ) : (
                  <span className="text-sm text-[#9CA3AF]">No sample</span>
                )}

                {/* Menu */}
                <div className="relative">
                  <button
                    onClick={(e) => {
                      e.preventDefault();
                      setShowMenu(showMenu === voice.id ? null : voice.id);
                    }}
                    className="p-1.5 text-[#374151] hover:text-[#171717] hover:bg-[#F3F4F6] rounded-lg transition-all"
                  >
                    <MoreVertical className="h-4 w-4" />
                  </button>

                  {showMenu === voice.id && (
                    <>
                      <div
                        className="fixed inset-0 z-10"
                        onClick={() => setShowMenu(null)}
                      />
                      <div className="absolute right-0 bottom-full mb-1 w-40 bg-white rounded-xl shadow-lg border border-[rgba(34,42,53,0.06)] py-1 z-20">
                        {!voice.is_active && (
                          <button
                            onClick={() => handleSetActive(voice.id)}
                            className="w-full flex items-center gap-2 px-3 py-2 text-sm text-[#374151] hover:bg-[#F3F4F6] hover:text-[#171717]"
                          >
                            <Star className="h-4 w-4" />
                            Set as Active
                          </button>
                        )}
                        <button
                          onClick={() => handleDelete(voice.id)}
                          className="w-full flex items-center gap-2 px-3 py-2 text-sm text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="h-4 w-4" />
                          Delete
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* List View */}
      {!isLoading && filteredVoices.length > 0 && viewMode === 'list' && (
        <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] overflow-hidden" style={{ boxShadow: 'var(--shadow-card)' }}>
          {/* Table Header */}
          <div className="grid grid-cols-12 gap-4 px-6 py-3 bg-[#F3F4F6] border-b border-[rgba(34,42,53,0.06)] text-sm font-medium text-[#374151]">
            <div className="col-span-1 flex items-center">
              <div
                onClick={toggleSelectAll}
                className={`w-5 h-5 rounded border-2 cursor-pointer flex items-center justify-center transition-all ${
                  selectedVoices.size === filteredVoices.length && filteredVoices.length > 0
                    ? 'bg-[#171717] border-[#171717]'
                    : 'border-[rgba(34,42,53,0.06)] hover:border-[rgba(34,42,53,0.12)] bg-white'
                }`}
              >
                {selectedVoices.size === filteredVoices.length && filteredVoices.length > 0 && (
                  <CheckCircle2 className="h-3 w-3 text-white" />
                )}
              </div>
            </div>
            <div className="col-span-3">Voice</div>
            <div className="col-span-2">Character</div>
            <div className="col-span-2">Provider</div>
            <div className="col-span-2">Status</div>
            <div className="col-span-2 text-right">Actions</div>
          </div>

          {/* Table Body */}
          {filteredVoices.map((voice) => (
            <div
              key={voice.id}
              className={`grid grid-cols-12 gap-4 px-6 py-4 border-b border-[rgba(34,42,53,0.06)] items-center hover:bg-[#F3F4F6] transition-all ${
                selectedVoices.has(voice.id) ? 'bg-[#F9FAFB]' : ''
              }`}
            >
              <div className="col-span-1">
                <div
                  onClick={() => toggleVoiceSelection(voice.id)}
                  className={`w-5 h-5 rounded border-2 cursor-pointer flex items-center justify-center transition-all ${
                    selectedVoices.has(voice.id)
                      ? 'bg-[#171717] border-[#171717]'
                      : 'border-[rgba(34,42,53,0.06)] hover:border-[rgba(34,42,53,0.12)] bg-white'
                  }`}
                >
                  {selectedVoices.has(voice.id) && (
                    <CheckCircle2 className="h-3 w-3 text-white" />
                  )}
                </div>
              </div>
              <div className="col-span-3">
                <Link
                  href={`/influencers/voice/${voice.id}`}
                  className="flex items-center gap-3 group"
                >
                  <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-[#374151] to-[#374151] flex items-center justify-center flex-shrink-0">
                    <Mic className="h-5 w-5 text-white" />
                  </div>
                  <div>
                    <p className="font-medium text-[#171717] group-hover:text-[#374151] transition-colors flex items-center gap-2">
                      {voice.name}
                      {voice.is_active && <Star className="h-3 w-3 text-amber-500" />}
                    </p>
                    {voice.voice_description && (
                      <p className="text-sm text-[#374151] truncate max-w-[200px]">
                        {voice.voice_description}
                      </p>
                    )}
                  </div>
                </Link>
              </div>
              <div className="col-span-2">
                {voice.character ? (
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded bg-[#F3F4F6] flex items-center justify-center">
                      <User className="h-3 w-3 text-[#9CA3AF]" />
                    </div>
                    <span className="text-sm text-[#171717]">{voice.character.name}</span>
                  </div>
                ) : (
                  <span className="text-sm text-[#9CA3AF]">-</span>
                )}
              </div>
              <div className="col-span-2">
                <span className={`px-2 py-1 text-xs font-medium rounded ${PROVIDER_COLORS[voice.provider]}`}>
                  {PROVIDER_LABELS[voice.provider]}
                </span>
              </div>
              <div className="col-span-2">
                <span className={`px-2 py-1 text-xs rounded ${
                  voice.status === 'active'
                    ? 'bg-green-100 text-green-700'
                    : voice.status === 'processing'
                    ? 'bg-amber-100 text-amber-700'
                    : voice.status === 'failed'
                    ? 'bg-red-100 text-red-700'
                    : 'bg-[#F3F4F6] text-[#6B7280]'
                }`}>
                  {voice.status}
                </span>
              </div>
              <div className="col-span-2 flex items-center justify-end gap-2">
                {voice.sample_audio_url && (
                  <button
                    onClick={() => handlePlaySample(voice.sample_audio_url!, voice.id)}
                    className="p-2 text-[#374151] hover:text-[#374151] hover:bg-[#F9FAFB] rounded-lg transition-all"
                  >
                    {playingAudio === voice.id ? (
                      <Pause className="h-4 w-4" />
                    ) : (
                      <Play className="h-4 w-4" />
                    )}
                  </button>
                )}
                <div className="relative">
                  <button
                    onClick={() => setShowMenu(showMenu === voice.id ? null : voice.id)}
                    className="p-2 text-[#374151] hover:text-[#171717] hover:bg-[#F3F4F6] rounded-lg transition-all"
                  >
                    <MoreVertical className="h-4 w-4" />
                  </button>

                  {showMenu === voice.id && (
                    <>
                      <div
                        className="fixed inset-0 z-10"
                        onClick={() => setShowMenu(null)}
                      />
                      <div className="absolute right-0 top-full mt-1 w-40 bg-white rounded-xl shadow-lg border border-[rgba(34,42,53,0.06)] py-1 z-20">
                        {!voice.is_active && (
                          <button
                            onClick={() => handleSetActive(voice.id)}
                            className="w-full flex items-center gap-2 px-3 py-2 text-sm text-[#374151] hover:bg-[#F3F4F6] hover:text-[#171717]"
                          >
                            <Star className="h-4 w-4" />
                            Set as Active
                          </button>
                        )}
                        <button
                          onClick={() => handleDelete(voice.id)}
                          className="w-full flex items-center gap-2 px-3 py-2 text-sm text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="h-4 w-4" />
                          Delete
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
