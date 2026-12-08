'use client';

import { useState, useEffect } from 'react';
import { Search, Filter, Clock, TrendingUp, Trash2, Eye, Plus } from 'lucide-react';
import { NicheScoreCardCompact } from './niche-score-card';

export interface ValidationHistoryItem {
  id: string;
  nicheIdea: string;
  category: string;
  overallScore: number;
  verdict: string;
  createdAt: string;
  criteria?: Record<string, unknown>;
  competitors?: unknown[];
}

interface ValidationHistoryProps {
  validations: ValidationHistoryItem[];
  onSelect?: (validation: ValidationHistoryItem) => void;
  onDelete?: (id: string) => void;
  onNewValidation?: () => void;
}

const CATEGORY_OPTIONS = [
  { id: 'all', name: 'All Categories' },
  { id: 'spiritual', name: 'Spiritual/Wellness' },
  { id: 'fitness', name: 'Fitness' },
  { id: 'relationships', name: 'Relationships' },
  { id: 'business', name: 'Business/Money' },
  { id: 'health', name: 'Health' },
  { id: 'personal_dev', name: 'Personal Development' },
];

const SORT_OPTIONS = [
  { id: 'recent', name: 'Most Recent', icon: Clock },
  { id: 'score', name: 'Highest Score', icon: TrendingUp },
];

export function ValidationHistory({
  validations,
  onSelect,
  onDelete,
  onNewValidation,
}: ValidationHistoryProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [sortBy, setSortBy] = useState('recent');
  const [showFilters, setShowFilters] = useState(false);

  // Filter and sort validations
  const filteredValidations = validations
    .filter((v) => {
      const matchesSearch =
        searchQuery === '' ||
        v.nicheIdea.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesCategory =
        selectedCategory === 'all' || v.category === selectedCategory;
      return matchesSearch && matchesCategory;
    })
    .sort((a, b) => {
      if (sortBy === 'score') {
        return b.overallScore - a.overallScore;
      }
      // Default: recent first
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

  // Stats
  const stats = {
    total: validations.length,
    excellent: validations.filter((v) => v.verdict === 'excellent').length,
    good: validations.filter((v) => v.verdict === 'good').length,
    needsWork: validations.filter((v) => v.verdict === 'needs_work').length,
    risky: validations.filter((v) => v.verdict === 'risky').length,
    avgScore: validations.length > 0
      ? Math.round(validations.reduce((acc, v) => acc + v.overallScore, 0) / validations.length)
      : 0,
  };

  return (
    <div className="space-y-6">
      {/* Header Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-[#EBEBEB] p-4">
          <p className="text-2xl font-bold text-[#1A1A1A]">{stats.total}</p>
          <p className="text-xs text-[#6B6B6B]">Total Validations</p>
        </div>
        <div className="bg-white rounded-xl border border-[#EBEBEB] p-4">
          <p className="text-2xl font-bold text-[#1A1A1A]">{stats.avgScore}</p>
          <p className="text-xs text-[#6B6B6B]">Average Score</p>
        </div>
        <div className="bg-green-50 rounded-xl border border-green-100 p-4">
          <p className="text-2xl font-bold text-green-600">{stats.excellent}</p>
          <p className="text-xs text-green-700">Excellent Niches</p>
        </div>
        <div className="bg-blue-50 rounded-xl border border-blue-100 p-4">
          <p className="text-2xl font-bold text-blue-600">{stats.good}</p>
          <p className="text-xs text-blue-700">Good Potential</p>
        </div>
      </div>

      {/* Search and Filters */}
      <div className="bg-white rounded-xl border border-[#EBEBEB] p-4">
        <div className="flex items-center gap-3">
          {/* Search */}
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#ABABAB]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search validations..."
              className="w-full pl-10 pr-4 py-2.5 bg-[#F8F8F7] border border-[#EBEBEB] rounded-lg text-sm text-[#1A1A1A] placeholder:text-[#ABABAB] focus:outline-none focus:border-[#1A1A1A] transition-all"
            />
          </div>

          {/* Filter Toggle */}
          <button
            onClick={() => setShowFilters(!showFilters)}
            className={`px-4 py-2.5 rounded-lg border text-sm font-medium transition-all flex items-center gap-2 ${
              showFilters
                ? 'bg-[#1A1A1A] text-white border-[#1A1A1A]'
                : 'bg-white text-[#6B6B6B] border-[#EBEBEB] hover:border-[#DCDCDC]'
            }`}
          >
            <Filter className="h-4 w-4" />
            Filters
          </button>

          {/* New Validation Button */}
          {onNewValidation && (
            <button
              onClick={onNewValidation}
              className="px-4 py-2.5 bg-[#1A1A1A] text-white rounded-lg text-sm font-medium hover:bg-[#333] transition-all flex items-center gap-2"
            >
              <Plus className="h-4 w-4" />
              New
            </button>
          )}
        </div>

        {/* Expanded Filters */}
        {showFilters && (
          <div className="mt-4 pt-4 border-t border-[#EBEBEB] flex flex-wrap gap-4">
            {/* Category Filter */}
            <div>
              <label className="block text-xs text-[#6B6B6B] mb-1.5">Category</label>
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="px-3 py-2 bg-[#F8F8F7] border border-[#EBEBEB] rounded-lg text-sm text-[#1A1A1A] focus:outline-none focus:border-[#1A1A1A]"
              >
                {CATEGORY_OPTIONS.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Sort By */}
            <div>
              <label className="block text-xs text-[#6B6B6B] mb-1.5">Sort By</label>
              <div className="flex gap-1">
                {SORT_OPTIONS.map((option) => (
                  <button
                    key={option.id}
                    onClick={() => setSortBy(option.id)}
                    className={`px-3 py-2 rounded-lg text-sm font-medium transition-all flex items-center gap-1.5 ${
                      sortBy === option.id
                        ? 'bg-[#1A1A1A] text-white'
                        : 'bg-[#F8F8F7] text-[#6B6B6B] hover:bg-[#F0F0EF]'
                    }`}
                  >
                    <option.icon className="h-3.5 w-3.5" />
                    {option.name}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Validation List */}
      {filteredValidations.length === 0 ? (
        <div className="text-center py-12 bg-white rounded-xl border border-[#EBEBEB]">
          {validations.length === 0 ? (
            <>
              <div className="w-16 h-16 mx-auto bg-[#F8F8F7] rounded-full flex items-center justify-center mb-4">
                <Search className="h-8 w-8 text-[#ABABAB]" />
              </div>
              <h3 className="text-lg font-medium text-[#1A1A1A] mb-2">No validations yet</h3>
              <p className="text-sm text-[#6B6B6B] mb-4">
                Start by validating your first niche idea
              </p>
              {onNewValidation && (
                <button
                  onClick={onNewValidation}
                  className="px-6 py-3 bg-[#1A1A1A] text-white rounded-xl text-sm font-medium hover:bg-[#333] transition-all"
                >
                  Validate a Niche
                </button>
              )}
            </>
          ) : (
            <>
              <Search className="h-8 w-8 mx-auto text-[#ABABAB] mb-2" />
              <p className="text-sm text-[#6B6B6B]">No validations match your filters</p>
            </>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {filteredValidations.map((validation) => (
            <div key={validation.id} className="relative group">
              <NicheScoreCardCompact
                overallScore={validation.overallScore}
                verdict={validation.verdict}
                nicheIdea={validation.nicheIdea}
                category={
                  CATEGORY_OPTIONS.find((c) => c.id === validation.category)?.name ||
                  validation.category
                }
                createdAt={new Date(validation.createdAt).toLocaleDateString()}
                onClick={() => onSelect?.(validation)}
              />
              {onDelete && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onDelete(validation.id);
                  }}
                  className="absolute top-4 right-4 p-2 bg-white rounded-lg border border-[#EBEBEB] opacity-0 group-hover:opacity-100 transition-opacity hover:border-red-200 hover:text-red-500"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Results count */}
      {filteredValidations.length > 0 && (
        <p className="text-xs text-[#ABABAB] text-center">
          Showing {filteredValidations.length} of {validations.length} validations
        </p>
      )}
    </div>
  );
}

export default ValidationHistory;
