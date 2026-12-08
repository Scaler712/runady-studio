'use client';

import { useState, useMemo } from 'react';
import {
  Search,
  Filter,
  SortAsc,
  SortDesc,
  Trash2,
  Archive,
  Check,
  X,
  Users,
  Grid,
  List,
  ChevronDown,
} from 'lucide-react';
import { CharacterCardFull } from './character-card-full';
import type {
  InfluencerCharacterWithImages,
  Influencer,
} from '@/lib/supabase/influencer-types';

interface CharacterLibraryGridProps {
  characters: InfluencerCharacterWithImages[];
  influencers: Influencer[];
  onDelete: (ids: string[]) => void;
  onArchive: (ids: string[]) => void;
  onCharacterClick: (character: InfluencerCharacterWithImages) => void;
}

type SortField = 'name' | 'created_at' | 'updated_at';
type SortOrder = 'asc' | 'desc';
type StatusFilter = 'all' | 'active' | 'inactive';
type ViewMode = 'grid' | 'list';

export function CharacterLibraryGrid({
  characters,
  influencers,
  onDelete,
  onArchive,
  onCharacterClick,
}: CharacterLibraryGridProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedInfluencer, setSelectedInfluencer] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [sortField, setSortField] = useState<SortField>('created_at');
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [showFilters, setShowFilters] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>('grid');

  // Get influencer map for quick lookup
  const influencerMap = useMemo(() => {
    return influencers.reduce(
      (acc, inf) => {
        acc[inf.id] = inf;
        return acc;
      },
      {} as Record<string, Influencer>
    );
  }, [influencers]);

  // Filter and sort characters
  const filteredCharacters = useMemo(() => {
    let result = [...characters];

    // Search filter
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      result = result.filter(
        (char) =>
          char.name.toLowerCase().includes(query) ||
          char.concept?.toLowerCase().includes(query) ||
          influencerMap[char.influencer_id]?.name.toLowerCase().includes(query)
      );
    }

    // Influencer filter
    if (selectedInfluencer) {
      result = result.filter((char) => char.influencer_id === selectedInfluencer);
    }

    // Status filter
    if (statusFilter !== 'all') {
      result = result.filter((char) =>
        statusFilter === 'active' ? char.is_active : !char.is_active
      );
    }

    // Sort
    result.sort((a, b) => {
      let comparison = 0;
      switch (sortField) {
        case 'name':
          comparison = a.name.localeCompare(b.name);
          break;
        case 'created_at':
          comparison = new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
          break;
        case 'updated_at':
          comparison = new Date(a.updated_at).getTime() - new Date(b.updated_at).getTime();
          break;
      }
      return sortOrder === 'asc' ? comparison : -comparison;
    });

    return result;
  }, [characters, searchQuery, selectedInfluencer, statusFilter, sortField, sortOrder, influencerMap]);

  const handleSelectAll = () => {
    if (selectedIds.size === filteredCharacters.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredCharacters.map((c) => c.id)));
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
      confirm(`Are you sure you want to delete ${selectedIds.size} character(s)? This cannot be undone.`)
    ) {
      onDelete(Array.from(selectedIds));
      setSelectedIds(new Set());
    }
  };

  const handleBulkArchive = () => {
    onArchive(Array.from(selectedIds));
    setSelectedIds(new Set());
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
              placeholder="Search characters..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-11 pr-4 py-3 bg-white border border-[rgba(34,42,53,0.06)] rounded-xl text-[#171717] text-sm placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#C15F3C] transition-all"
            />
          </div>

          {/* Filter Toggle */}
          <button
            onClick={() => setShowFilters(!showFilters)}
            className={`px-4 py-3 border rounded-xl text-sm font-medium transition-all flex items-center gap-2 ${
              showFilters
                ? 'border-[#171717] bg-[#171717] text-white'
                : 'border-[rgba(34,42,53,0.06)] text-[#374151] hover:border-[rgba(34,42,53,0.12)] hover:text-[#171717]'
            }`}
          >
            <Filter className="h-4 w-4" />
            Filters
          </button>

          {/* View Mode Toggle */}
          <div className="flex border border-[rgba(34,42,53,0.06)] rounded-xl overflow-hidden">
            <button
              onClick={() => setViewMode('grid')}
              className={`p-3 transition-all ${
                viewMode === 'grid'
                  ? 'bg-[#171717] text-white'
                  : 'text-[#374151] hover:text-[#171717] hover:bg-[#F3F4F6]'
              }`}
            >
              <Grid className="h-4 w-4" />
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`p-3 transition-all ${
                viewMode === 'list'
                  ? 'bg-[#171717] text-white'
                  : 'text-[#374151] hover:text-[#171717] hover:bg-[#F3F4F6]'
              }`}
            >
              <List className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Expanded Filters */}
        {showFilters && (
          <div className="flex flex-wrap gap-4 p-4 bg-[#F3F4F6] rounded-xl">
            {/* Influencer Filter */}
            <div className="relative">
              <label className="block text-xs text-[#374151] mb-1">Influencer</label>
              <select
                value={selectedInfluencer || ''}
                onChange={(e) => setSelectedInfluencer(e.target.value || null)}
                className="appearance-none pl-4 pr-10 py-2.5 bg-white border border-[rgba(34,42,53,0.06)] rounded-xl text-[#171717] text-sm focus:outline-none focus:border-[#C15F3C] transition-all cursor-pointer"
              >
                <option value="">All Influencers</option>
                {influencers.map((inf) => (
                  <option key={inf.id} value={inf.id}>
                    {inf.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="absolute right-3 top-8 h-4 w-4 text-[#9CA3AF] pointer-events-none" />
            </div>

            {/* Status Filter */}
            <div className="relative">
              <label className="block text-xs text-[#374151] mb-1">Status</label>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
                className="appearance-none pl-4 pr-10 py-2.5 bg-white border border-[rgba(34,42,53,0.06)] rounded-xl text-[#171717] text-sm focus:outline-none focus:border-[#C15F3C] transition-all cursor-pointer"
              >
                <option value="all">All Status</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
              <ChevronDown className="absolute right-3 top-8 h-4 w-4 text-[#9CA3AF] pointer-events-none" />
            </div>

            {/* Sort */}
            <div className="relative">
              <label className="block text-xs text-[#374151] mb-1">Sort By</label>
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
                  onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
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
              {selectedIds.size === filteredCharacters.length ? (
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
              onClick={handleBulkArchive}
              className="px-4 py-2 text-sm text-[#374151] hover:text-[#171717] hover:bg-white rounded-lg transition-all flex items-center gap-2"
            >
              <Archive className="h-4 w-4" />
              Archive
            </button>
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
          {filteredCharacters.length} character{filteredCharacters.length !== 1 ? 's' : ''}
        </p>
        {selectedIds.size === 0 && filteredCharacters.length > 0 && (
          <button
            onClick={handleSelectAll}
            className="text-sm text-[#374151] hover:text-[#171717] transition-all"
          >
            Select All
          </button>
        )}
      </div>

      {/* Empty State */}
      {filteredCharacters.length === 0 && (
        <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-16 text-center">
          <div className="w-16 h-16 bg-[#F3F4F6] rounded-2xl flex items-center justify-center mx-auto mb-5">
            <Users className="h-7 w-7 text-[#9CA3AF]" />
          </div>
          <h3 className="text-lg font-semibold text-[#171717] mb-2">No characters found</h3>
          <p className="text-sm text-[#374151] max-w-md mx-auto">
            {searchQuery || selectedInfluencer || statusFilter !== 'all'
              ? 'Try adjusting your filters or search query.'
              : 'Create your first character to get started.'}
          </p>
        </div>
      )}

      {/* Characters Grid/List */}
      {filteredCharacters.length > 0 && (
        <div
          className={
            viewMode === 'grid'
              ? 'grid md:grid-cols-2 lg:grid-cols-3 gap-5'
              : 'space-y-4'
          }
        >
          {filteredCharacters.map((character) => (
            <CharacterCardFull
              key={character.id}
              character={character}
              influencer={influencerMap[character.influencer_id]}
              isSelected={selectedIds.has(character.id)}
              onSelect={() => handleSelect(character.id)}
              onClick={() => onCharacterClick(character)}
              viewMode={viewMode}
            />
          ))}
        </div>
      )}
    </div>
  );
}
