'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  Bot,
  MoreVertical,
  Trash2,
  Edit2,
  Play,
  Pause,
  Search,
  Plus,
  Sparkles,
  Users,
  Target,
  CheckCircle2,
} from 'lucide-react';
import type { Influencer } from '@/lib/supabase/influencers';

interface InfluencerDashboardProps {
  influencers: Influencer[];
  onDelete: (id: string) => void;
  onStatusToggle: (id: string, newStatus: 'active' | 'paused') => void;
}

const STATUS_STYLES: Record<string, { bg: string; text: string; label: string }> = {
  draft: { bg: 'bg-gray-100', text: 'text-gray-600', label: 'Draft' },
  active: { bg: 'bg-green-100', text: 'text-green-700', label: 'Active' },
  paused: { bg: 'bg-amber-100', text: 'text-amber-700', label: 'Paused' },
  archived: { bg: 'bg-red-100', text: 'text-red-700', label: 'Archived' },
};

const CATEGORY_LABELS: Record<string, string> = {
  spiritual: 'Spiritual',
  fitness: 'Fitness',
  relationships: 'Relationships',
  business: 'Business',
  health: 'Health',
  personal_dev: 'Personal Dev',
  finance: 'Finance',
  productivity: 'Productivity',
  mindset: 'Mindset',
  other: 'Other',
};

export function InfluencerDashboard({
  influencers,
  onDelete,
  onStatusToggle,
}: InfluencerDashboardProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  const filteredInfluencers = influencers.filter(
    (inf) =>
      inf.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      inf.niche.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleDelete = (id: string) => {
    if (confirm('Are you sure you want to delete this influencer? This cannot be undone.')) {
      onDelete(id);
    }
    setOpenMenuId(null);
  };

  // Calculate niche validation score if available
  const getValidationScore = (influencer: Influencer): number | null => {
    if (!influencer.niche_validation?.overall_score) return null;
    return influencer.niche_validation.overall_score;
  };

  return (
    <div className="space-y-6">
      {/* Search */}
      <div className="relative max-w-md">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-[#9CA3AF]" />
        <input
          placeholder="Search influencers..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full pl-11 pr-4 py-3 bg-white border border-[rgba(34,42,53,0.06)] rounded-xl text-[#171717] text-sm placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#1A1A1A] transition-all"
        />
      </div>

      {/* Empty State */}
      {filteredInfluencers.length === 0 && (
        <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-16 text-center">
          <div className="w-16 h-16 bg-[#FCFCFC] rounded-2xl flex items-center justify-center mx-auto mb-5">
            <Users className="h-7 w-7 text-[#9CA3AF]" />
          </div>
          <h3 className="text-lg font-semibold text-[#171717] mb-2">No influencers yet</h3>
          <p className="text-sm text-[#6B7280] mb-6 max-w-md mx-auto">
            Create your first AI influencer by designing a character with a unique persona
            and visual identity.
          </p>
          <Link
            href="/influencers/characters/new"
            className="px-5 py-3 bg-[#171717] hover:bg-[#333] text-white text-sm font-medium rounded-xl transition-all inline-flex items-center gap-2"
          >
            <Sparkles className="h-4 w-4" />
            Create Character
          </Link>
        </div>
      )}

      {/* Influencers Grid */}
      {filteredInfluencers.length > 0 && (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredInfluencers.map((influencer) => {
            const status = STATUS_STYLES[influencer.status];
            const validationScore = getValidationScore(influencer);
            const categoryLabel = influencer.niche_category
              ? CATEGORY_LABELS[influencer.niche_category] || influencer.niche_category
              : null;

            return (
              <div
                key={influencer.id}
                className="group bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] hover:shadow-md transition-all overflow-hidden"
              >
                {/* Avatar Header */}
                <div className="h-32 bg-gradient-to-br from-gray-700 to-gray-700 relative">
                  <div className="w-full h-full flex items-center justify-center">
                    <Bot className="h-12 w-12 text-white/50" />
                  </div>

                  {/* Status Badge */}
                  <div className="absolute top-3 right-3">
                    <span className={`px-2.5 py-1 text-xs font-medium rounded-lg ${status.bg} ${status.text}`}>
                      {status.label}
                    </span>
                  </div>

                  {/* Category Badge */}
                  {categoryLabel && (
                    <div className="absolute top-3 left-3">
                      <span className="px-2.5 py-1 text-xs font-medium rounded-lg bg-white/90 text-[#6B7280]">
                        {categoryLabel}
                      </span>
                    </div>
                  )}
                </div>

                <div className="p-5">
                  {/* Header */}
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex-1 min-w-0">
                      <Link href={`/influencers/${influencer.id}`}>
                        <h3 className="font-semibold text-[#171717] hover:text-[#6B7280] transition-colors truncate">
                          {influencer.name}
                        </h3>
                      </Link>
                      <p className="text-sm text-[#6B7280] truncate">{influencer.niche || 'No niche set'}</p>
                    </div>

                    {/* Menu */}
                    <div className="relative ml-2">
                      <button
                        onClick={() => setOpenMenuId(openMenuId === influencer.id ? null : influencer.id)}
                        className="p-2 text-[#9CA3AF] hover:text-[#6B7280] hover:bg-[#FCFCFC] rounded-lg transition-all"
                      >
                        <MoreVertical className="h-4 w-4" />
                      </button>

                      {openMenuId === influencer.id && (
                        <>
                          <div className="fixed inset-0 z-10" onClick={() => setOpenMenuId(null)} />
                          <div className="absolute right-0 top-8 z-20 w-44 bg-white rounded-xl shadow-lg border border-[rgba(34,42,53,0.06)] py-1.5">
                            <Link
                              href={`/influencers/${influencer.id}`}
                              className="w-full px-4 py-2.5 text-left text-sm text-[#6B7280] hover:text-[#171717] hover:bg-[#FCFCFC] flex items-center gap-2 transition-all"
                              onClick={() => setOpenMenuId(null)}
                            >
                              <Edit2 className="h-4 w-4" />
                              Edit
                            </Link>
                            <button
                              onClick={() => {
                                onStatusToggle(
                                  influencer.id,
                                  influencer.status === 'active' ? 'paused' : 'active'
                                );
                                setOpenMenuId(null);
                              }}
                              className="w-full px-4 py-2.5 text-left text-sm text-[#6B7280] hover:text-[#171717] hover:bg-[#FCFCFC] flex items-center gap-2 transition-all"
                            >
                              {influencer.status === 'active' ? (
                                <>
                                  <Pause className="h-4 w-4" /> Pause
                                </>
                              ) : (
                                <>
                                  <Play className="h-4 w-4" /> Activate
                                </>
                              )}
                            </button>
                            <button
                              onClick={() => handleDelete(influencer.id)}
                              className="w-full px-4 py-2.5 text-left text-sm text-red-500 hover:bg-red-50 flex items-center gap-2 transition-all"
                            >
                              <Trash2 className="h-4 w-4" />
                              Delete
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Status Indicators */}
                  <div className="flex flex-wrap gap-2 mb-4">
                    {validationScore !== null && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-blue-50 text-blue-700 text-xs rounded-lg">
                        <Target className="h-3 w-3" />
                        Score: {validationScore}/5
                      </span>
                    )}
                    {influencer.status === 'active' && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-gray-50 text-gray-800 text-xs rounded-lg">
                        <CheckCircle2 className="h-3 w-3" />
                        Ready
                      </span>
                    )}
                  </div>

                  {/* Validation Score Bar */}
                  {validationScore !== null && (
                    <div className="mb-4">
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="text-[#6B7280]">Niche Score</span>
                        <span className="text-[#171717] font-medium">{validationScore}/5</span>
                      </div>
                      <div className="h-1.5 bg-[#FCFCFC] rounded-full overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-gray-500 to-gray-700 rounded-full transition-all"
                          style={{ width: `${(validationScore / 5) * 100}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {/* Updated */}
                  <p className="text-xs text-[#9CA3AF] pt-3 border-t border-[rgba(34,42,53,0.06)]">
                    Updated {new Date(influencer.updated_at).toLocaleDateString()}
                  </p>
                </div>
              </div>
            );
          })}

          {/* Add New Card */}
          <Link
            href="/influencers/characters/new"
            className="group bg-white rounded-2xl border-2 border-dashed border-[rgba(34,42,53,0.06)] hover:border-[#C15F3C] transition-all flex flex-col items-center justify-center min-h-[320px] text-center p-6"
          >
            <div className="w-14 h-14 bg-[#FCFCFC] group-hover:bg-[#171717] rounded-2xl flex items-center justify-center mb-4 transition-all">
              <Plus className="h-6 w-6 text-[#9CA3AF] group-hover:text-white transition-all" />
            </div>
            <h3 className="font-semibold text-[#171717] mb-1">Create New Influencer</h3>
            <p className="text-sm text-[#6B7280]">Design a character</p>
          </Link>
        </div>
      )}
    </div>
  );
}
