'use client';

import { useState, useMemo } from 'react';
import {
  Search,
  Filter,
  SortAsc,
  SortDesc,
  Trash2,
  Check,
  X,
  Mic,
  Grid,
  List,
  ChevronDown,
  Plus,
} from 'lucide-react';
import { VoiceCard, VoiceCardCompact, type VoiceWithCharacter, type VoiceProvider } from './voice-card';
import { cn } from '@/lib/utils';

interface VoiceLibraryGridProps {
  voices: VoiceWithCharacter[];
  characters: { id: string; name: string }[];
  onDelete: (ids: string[]) => void;
  onVoiceClick: (voice: VoiceWithCharacter) => void;
  onSetPrimary: (voiceId: string) => void;
  onDuplicate?: (voice: VoiceWithCharacter) => void;
  onCreateNew?: () => void;
}

type SortField = 'name' | 'created_at' | 'updated_at';
type SortOrder = 'asc' | 'desc';
type ViewMode = 'grid' | 'list';

const PROVIDERS: { id: VoiceProvider | 'all'; label: string }[] = [
  { id: 'all', label: 'All Providers' },
  { id: 'elevenlabs', label: 'ElevenLabs' },
  { id: 'minimax', label: 'MiniMax' },
  { id: 'custom', label: 'Custom' },
];

export function VoiceLibraryGrid({
  voices,
  characters,
  onDelete,
  onVoiceClick,
  onSetPrimary,
  onDuplicate,
  onCreateNew,
}: VoiceLibraryGridProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCharacter, setSelectedCharacter] = useState<string | null>(
    null
  );
  const [selectedProvider, setSelectedProvider] = useState<
    VoiceProvider | 'all'
  >('all');
  const [sortField, setSortField] = useState<SortField>('created_at');
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [showFilters, setShowFilters] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>('grid');

  // Filter and sort voices
  const filteredVoices = useMemo(() => {
    let result = [...voices];

    // Search filter
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      result = result.filter(
        (voice) =>
          voice.name.toLowerCase().includes(query) ||
          voice.character?.name.toLowerCase().includes(query)
      );
    }

    // Character filter
    if (selectedCharacter) {
      result = result.filter(
        (voice) => voice.character_id === selectedCharacter
      );
    }

    // Provider filter
    if (selectedProvider !== 'all') {
      result = result.filter((voice) => voice.provider === selectedProvider);
    }

    // Sort
    result.sort((a, b) => {
      let comparison = 0;
      switch (sortField) {
        case 'name':
          comparison = a.name.localeCompare(b.name);
          break;
        case 'created_at':
          comparison =
            new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
          break;
        case 'updated_at':
          comparison =
            new Date(a.updated_at).getTime() - new Date(b.updated_at).getTime();
          break;
      }
      return sortOrder === 'asc' ? comparison : -comparison;
    });

    return result;
  }, [
    voices,
    searchQuery,
    selectedCharacter,
    selectedProvider,
    sortField,
    sortOrder,
  ]);

  const handleSelectAll = () => {
    if (selectedIds.size === filteredVoices.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredVoices.map((v) => v.id)));
    }
  };

  const handleSelect = (id: string) => {
    const newSelected = new Set(selectedIds);
    if (newSelected.has(id)) {
      newSelected.delete(id);
    } else {
      newSelected.add(id);
    }
    setSelectedIds(newSelected);
  };

  const handleBulkDelete = () => {
    if (
      confirm(
        `Are you sure you want to delete ${selectedIds.size} voice(s)? This cannot be undone.`
      )
    ) {
      onDelete(Array.from(selectedIds));
      setSelectedIds(new Set());
    }
  };

  return (
    <div className="space-y-6">
      {/* Search and Filters */}
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-4">
          {/* Search */}
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-[#9CA3AF]" />
            <input
              placeholder="Search voices..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-11 pr-4 py-3 bg-white border border-[rgba(34,42,53,0.06)] rounded-xl text-[#171717] text-sm placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#C15F3C] transition-all"
            />
          </div>

          {/* Filter Toggle */}
          <button
            onClick={() => setShowFilters(!showFilters)}
            className={cn(
              'px-4 py-3 border rounded-xl text-sm font-medium transition-all flex items-center gap-2',
              showFilters
                ? 'border-[#171717] bg-[#171717] text-white'
                : 'border-[rgba(34,42,53,0.06)] text-[#374151] hover:border-[rgba(34,42,53,0.12)] hover:text-[#171717]'
            )}
          >
            <Filter className="h-4 w-4" />
            Filters
          </button>

          {/* View Mode Toggle */}
          <div className="flex border border-[rgba(34,42,53,0.06)] rounded-xl overflow-hidden">
            <button
              onClick={() => setViewMode('grid')}
              className={cn(
                'p-3 transition-all',
                viewMode === 'grid'
                  ? 'bg-[#171717] text-white'
                  : 'text-[#374151] hover:text-[#171717] hover:bg-[#F3F4F6]'
              )}
            >
              <Grid className="h-4 w-4" />
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={cn(
                'p-3 transition-all',
                viewMode === 'list'
                  ? 'bg-[#171717] text-white'
                  : 'text-[#374151] hover:text-[#171717] hover:bg-[#F3F4F6]'
              )}
            >
              <List className="h-4 w-4" />
            </button>
          </div>

          {/* Create New Button */}
          {onCreateNew && (
            <button
              onClick={onCreateNew}
              className="px-4 py-3 bg-[#171717] text-white rounded-xl text-sm font-medium hover:bg-[#2a2a2a] transition-all flex items-center gap-2"
            >
              <Plus className="h-4 w-4" />
              New Voice
            </button>
          )}
        </div>

        {/* Expanded Filters */}
        {showFilters && (
          <div className="flex flex-wrap gap-4 p-4 bg-[#F3F4F6] rounded-xl">
            {/* Character Filter */}
            <div className="relative">
              <label className="block text-xs text-[#374151] mb-1">
                Character
              </label>
              <select
                value={selectedCharacter || ''}
                onChange={(e) => setSelectedCharacter(e.target.value || null)}
                className="appearance-none pl-4 pr-10 py-2.5 bg-white border border-[rgba(34,42,53,0.06)] rounded-xl text-[#171717] text-sm focus:outline-none focus:border-[#C15F3C] transition-all cursor-pointer"
              >
                <option value="">All Characters</option>
                {characters.map((char) => (
                  <option key={char.id} value={char.id}>
                    {char.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="absolute right-3 top-8 h-4 w-4 text-[#9CA3AF] pointer-events-none" />
            </div>

            {/* Provider Filter */}
            <div className="relative">
              <label className="block text-xs text-[#374151] mb-1">
                Provider
              </label>
              <select
                value={selectedProvider}
                onChange={(e) =>
                  setSelectedProvider(e.target.value as VoiceProvider | 'all')
                }
                className="appearance-none pl-4 pr-10 py-2.5 bg-white border border-[rgba(34,42,53,0.06)] rounded-xl text-[#171717] text-sm focus:outline-none focus:border-[#C15F3C] transition-all cursor-pointer"
              >
                {PROVIDERS.map((provider) => (
                  <option key={provider.id} value={provider.id}>
                    {provider.label}
                  </option>
                ))}
              </select>
              <ChevronDown className="absolute right-3 top-8 h-4 w-4 text-[#9CA3AF] pointer-events-none" />
            </div>

            {/* Sort */}
            <div className="relative">
              <label className="block text-xs text-[#374151] mb-1">
                Sort By
              </label>
              <div className="flex">
                <select
                  value={sortField}
                  onChange={(e) => setSortField(e.target.value as SortField)}
                  className="appearance-none pl-4 pr-10 py-2.5 bg-white border border-[rgba(34,42,53,0.06)] rounded-l-xl text-[#171717] text-sm focus:outline-none focus:border-[#C15F3C] transition-all cursor-pointer"
                >
                  <option value="created_at">Date Created</option>
                  <option value="updated_at">Date Updated</option>
                  <option value="name">Name</option>
                </select>
                <button
                  onClick={() =>
                    setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')
                  }
                  className="px-3 py-2.5 bg-white border border-l-0 border-[rgba(34,42,53,0.06)] rounded-r-xl text-[#374151] hover:text-[#171717] transition-all"
                >
                  {sortOrder === 'asc' ? (
                    <SortAsc className="h-4 w-4" />
                  ) : (
                    <SortDesc className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bulk Actions */}
      {selectedIds.size > 0 && (
        <div className="flex items-center gap-4 p-4 bg-[#F9FAFB] rounded-xl">
          <div className="flex items-center gap-2">
            <button
              onClick={handleSelectAll}
              className="w-5 h-5 rounded border-2 border-[#171717] flex items-center justify-center bg-[#171717] text-white"
            >
              {selectedIds.size === filteredVoices.length ? (
                <Check className="h-3 w-3" />
              ) : (
                <div className="w-2 h-0.5 bg-white" />
              )}
            </button>
            <span className="text-sm font-medium text-[#374151]">
              {selectedIds.size} selected
            </span>
          </div>

          <div className="flex-1" />

          <div className="flex items-center gap-2">
            <button
              onClick={handleBulkDelete}
              className="px-4 py-2 text-sm text-red-600 hover:bg-red-50 rounded-lg transition-all flex items-center gap-2"
            >
              <Trash2 className="h-4 w-4" />
              Delete
            </button>
            <button
              onClick={() => setSelectedIds(new Set())}
              className="p-2 text-[#374151] hover:text-[#171717] hover:bg-white rounded-lg transition-all"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Results Count */}
      <div className="flex items-center justify-between">
        <p className="text-sm text-[#374151]">
          {filteredVoices.length} voice{filteredVoices.length !== 1 ? 's' : ''}
        </p>
        {selectedIds.size === 0 && filteredVoices.length > 0 && (
          <button
            onClick={handleSelectAll}
            className="text-sm text-[#374151] hover:text-[#171717] transition-all"
          >
            Select All
          </button>
        )}
      </div>

      {/* Empty State */}
      {filteredVoices.length === 0 && (
        <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-16 text-center">
          <div className="w-16 h-16 bg-[#F3F4F6] rounded-2xl flex items-center justify-center mx-auto mb-5">
            <Mic className="h-7 w-7 text-[#9CA3AF]" />
          </div>
          <h3 className="text-lg font-semibold text-[#171717] mb-2">
            No voices found
          </h3>
          <p className="text-sm text-[#374151] max-w-md mx-auto mb-6">
            {searchQuery || selectedCharacter || selectedProvider !== 'all'
              ? 'Try adjusting your filters or search query.'
              : 'Create your first voice to get started.'}
          </p>
          {onCreateNew && (
            <button
              onClick={onCreateNew}
              className="px-6 py-3 bg-[#171717] text-white rounded-xl text-sm font-medium hover:bg-[#2a2a2a] transition-all inline-flex items-center gap-2"
            >
              <Plus className="h-4 w-4" />
              Create Voice
            </button>
          )}
        </div>
      )}

      {/* Voices Grid/List */}
      {filteredVoices.length > 0 && (
        <div
          className={
            viewMode === 'grid'
              ? 'grid md:grid-cols-2 lg:grid-cols-3 gap-5'
              : 'space-y-3'
          }
        >
          {filteredVoices.map((voice) =>
            viewMode === 'grid' ? (
              <VoiceCard
                key={voice.id}
                voice={voice}
                isSelected={selectedIds.has(voice.id)}
                onSelect={() => handleSelect(voice.id)}
                onEdit={() => onVoiceClick(voice)}
                onSetPrimary={() => onSetPrimary(voice.id)}
                onDuplicate={onDuplicate ? () => onDuplicate(voice) : undefined}
                onDelete={() => {
                  if (
                    confirm(
                      'Are you sure you want to delete this voice? This cannot be undone.'
                    )
                  ) {
                    onDelete([voice.id]);
                  }
                }}
              />
            ) : (
              <VoiceCardCompact
                key={voice.id}
                voice={voice}
                isSelected={selectedIds.has(voice.id)}
                onClick={() => onVoiceClick(voice)}
              />
            )
          )}
        </div>
      )}
    </div>
  );
}

export default VoiceLibraryGrid;
