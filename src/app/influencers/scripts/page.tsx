'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  FileText,
  Plus,
  Search,
  Filter,
  LayoutGrid,
  List,
  Loader2,
  Sparkles,
  CheckCircle,
  Archive,
  Clock,
  TrendingUp,
  ChevronDown,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useWorkspace } from '@/context/workspace-context';
import {
  getUserScripts,
  getScriptStats,
  type InfluencerScript,
  type ScriptStats,
  type ScriptType,
  type ScriptStatus,
  SCRIPT_TYPE_INFO,
} from '@/lib/supabase/scripts';

const SCRIPT_STATUS_COLORS: Record<ScriptStatus, { bg: string; text: string }> = {
  draft: { bg: 'bg-[#F3F4F6]', text: 'text-[#6B7280]' },
  approved: { bg: 'bg-green-100', text: 'text-green-600' },
  used: { bg: 'bg-blue-100', text: 'text-blue-600' },
  archived: { bg: 'bg-amber-100', text: 'text-amber-600' },
};

export default function ScriptsPage() {
  const { user } = useAuth();
  const { workspaceId } = useWorkspace();
  const [scripts, setScripts] = useState<InfluencerScript[]>([]);
  const [stats, setStats] = useState<ScriptStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<ScriptType | 'all'>('all');
  const [filterStatus, setFilterStatus] = useState<ScriptStatus | 'all'>('all');
  const [showFilters, setShowFilters] = useState(false);

  useEffect(() => {
    if (user && workspaceId) {
      loadData();
    }
  }, [user, workspaceId]);

  const loadData = async () => {
    if (!user || !workspaceId) return;
    setIsLoading(true);

    const [scriptsData, statsData] = await Promise.all([
      getUserScripts(workspaceId, { limit: 50 }),
      getScriptStats(workspaceId),
    ]);

    setScripts(scriptsData);
    setStats(statsData);
    setIsLoading(false);
  };

  const filteredScripts = scripts.filter((script) => {
    const matchesSearch =
      !searchQuery ||
      script.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      script.hook.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (script.niche?.toLowerCase().includes(searchQuery.toLowerCase()) ?? false);

    const matchesType = filterType === 'all' || script.script_type === filterType;
    const matchesStatus = filterStatus === 'all' || script.status === filterStatus;

    return matchesSearch && matchesType && matchesStatus;
  });

  return (
    <div className="max-w-6xl mx-auto px-6 py-12">
      {/* Header */}
      <div className="flex items-center justify-between mb-10">
        <div>
          <h1 className="text-3xl font-semibold text-[#171717] tracking-tight">Scripts</h1>
          <p className="text-[#374151] mt-2">
            Generate and manage AI influencer scripts
          </p>
        </div>
        <Link
          href="/influencers/scripts/generate"
          className="px-5 py-3 bg-[#171717] hover:bg-[#2a2a2a] text-white text-sm font-medium rounded-xl transition-all flex items-center gap-2"
        >
          <Sparkles className="h-4 w-4" />
          Generate Script
        </Link>
      </div>

      {/* Stats */}
      {stats && (
        <div className="grid grid-cols-4 gap-4 mb-8">
          <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-5" style={{ boxShadow: 'var(--shadow-card)' }}>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#F3F4F6] flex items-center justify-center">
                <FileText className="h-5 w-5 text-[#374151]" />
              </div>
              <div>
                <p className="text-2xl font-semibold text-[#171717]">{stats.total}</p>
                <p className="text-sm text-[#374151]">Total Scripts</p>
              </div>
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-5" style={{ boxShadow: 'var(--shadow-card)' }}>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-green-100 flex items-center justify-center">
                <CheckCircle className="h-5 w-5 text-green-600" />
              </div>
              <div>
                <p className="text-2xl font-semibold text-[#171717]">
                  {stats.byStatus.approved || 0}
                </p>
                <p className="text-sm text-[#374151]">Approved</p>
              </div>
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-5" style={{ boxShadow: 'var(--shadow-card)' }}>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-100 flex items-center justify-center">
                <Clock className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <p className="text-2xl font-semibold text-[#171717]">{stats.totalUsed}</p>
                <p className="text-sm text-[#374151]">Times Used</p>
              </div>
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-5" style={{ boxShadow: 'var(--shadow-card)' }}>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-100 flex items-center justify-center">
                <TrendingUp className="h-5 w-5 text-amber-600" />
              </div>
              <div>
                <p className="text-2xl font-semibold text-[#171717]">
                  {stats.avgOverallScore ? Math.round(stats.avgOverallScore * 10) / 10 : '-'}
                </p>
                <p className="text-sm text-[#374151]">Avg Score</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Search and Filters */}
      <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-4 mb-6" style={{ boxShadow: 'var(--shadow-card)' }}>
        <div className="flex items-center gap-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#9CA3AF]" />
            <input
              type="text"
              placeholder="Search scripts..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-[#F3F4F6] border border-[rgba(34,42,53,0.06)] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#C15F3C]/20"
            />
          </div>
          <button
            onClick={() => setShowFilters(!showFilters)}
            className={`px-4 py-2.5 rounded-xl text-sm font-medium flex items-center gap-2 transition-all ${
              showFilters || filterType !== 'all' || filterStatus !== 'all'
                ? 'bg-[#171717] text-white'
                : 'bg-[#F3F4F6] text-[#374151] hover:bg-[#F3F4F6]'
            }`}
          >
            <Filter className="h-4 w-4" />
            Filters
            {(filterType !== 'all' || filterStatus !== 'all') && (
              <span className="w-5 h-5 rounded-full bg-white/20 text-xs flex items-center justify-center">
                {(filterType !== 'all' ? 1 : 0) + (filterStatus !== 'all' ? 1 : 0)}
              </span>
            )}
          </button>
          <div className="flex items-center gap-1 p-1 bg-[#F3F4F6] rounded-xl">
            <button
              onClick={() => setViewMode('grid')}
              className={`p-2 rounded-lg transition-all ${
                viewMode === 'grid'
                  ? 'bg-white shadow-sm text-[#171717]'
                  : 'text-[#9CA3AF] hover:text-[#374151]'
              }`}
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`p-2 rounded-lg transition-all ${
                viewMode === 'list'
                  ? 'bg-white shadow-sm text-[#171717]'
                  : 'text-[#9CA3AF] hover:text-[#374151]'
              }`}
            >
              <List className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Filter Dropdowns */}
        {showFilters && (
          <div className="flex items-center gap-4 mt-4 pt-4 border-t border-[rgba(34,42,53,0.06)]">
            <div className="relative">
              <label className="text-xs text-[#9CA3AF] mb-1 block">Script Type</label>
              <div className="relative">
                <select
                  value={filterType}
                  onChange={(e) => setFilterType(e.target.value as ScriptType | 'all')}
                  className="appearance-none pl-3 pr-8 py-2 bg-[#F3F4F6] border border-[rgba(34,42,53,0.06)] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#C15F3C]/20"
                >
                  <option value="all">All Types</option>
                  {Object.entries(SCRIPT_TYPE_INFO).map(([value, info]) => (
                    <option key={value} value={value}>
                      {info.name}
                    </option>
                  ))}
                </select>
                <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 h-4 w-4 text-[#9CA3AF] pointer-events-none" />
              </div>
            </div>
            <div className="relative">
              <label className="text-xs text-[#9CA3AF] mb-1 block">Status</label>
              <div className="relative">
                <select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value as ScriptStatus | 'all')}
                  className="appearance-none pl-3 pr-8 py-2 bg-[#F3F4F6] border border-[rgba(34,42,53,0.06)] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#C15F3C]/20"
                >
                  <option value="all">All Status</option>
                  <option value="draft">Draft</option>
                  <option value="approved">Approved</option>
                  <option value="used">Used</option>
                  <option value="archived">Archived</option>
                </select>
                <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 h-4 w-4 text-[#9CA3AF] pointer-events-none" />
              </div>
            </div>
            {(filterType !== 'all' || filterStatus !== 'all') && (
              <button
                onClick={() => {
                  setFilterType('all');
                  setFilterStatus('all');
                }}
                className="text-sm text-[#374151] hover:text-[#171717] mt-5"
              >
                Clear filters
              </button>
            )}
          </div>
        )}
      </div>

      {/* Loading */}
      {isLoading && (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-[#9CA3AF]" />
        </div>
      )}

      {/* Empty State */}
      {!isLoading && filteredScripts.length === 0 && (
        <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-12 text-center" style={{ boxShadow: 'var(--shadow-card)' }}>
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-[#F3F4F6] flex items-center justify-center">
            <FileText className="h-8 w-8 text-[#374151]" />
          </div>
          <h3 className="text-lg font-semibold text-[#171717] mb-2">
            {searchQuery || filterType !== 'all' || filterStatus !== 'all'
              ? 'No scripts match your filters'
              : 'No scripts yet'}
          </h3>
          <p className="text-[#374151] mb-6 max-w-md mx-auto">
            {searchQuery || filterType !== 'all' || filterStatus !== 'all'
              ? 'Try adjusting your search or filters'
              : 'Generate your first AI-powered script to get started'}
          </p>
          {!searchQuery && filterType === 'all' && filterStatus === 'all' && (
            <Link
              href="/influencers/scripts/generate"
              className="inline-flex items-center gap-2 px-5 py-3 bg-[#171717] hover:bg-[#2a2a2a] text-white text-sm font-medium rounded-xl transition-all"
            >
              <Plus className="h-4 w-4" />
              Generate Your First Script
            </Link>
          )}
        </div>
      )}

      {/* Scripts Grid */}
      {!isLoading && filteredScripts.length > 0 && viewMode === 'grid' && (
        <div className="grid grid-cols-2 gap-4">
          {filteredScripts.map((script) => {
            const statusColors = SCRIPT_STATUS_COLORS[script.status];
            const typeInfo = SCRIPT_TYPE_INFO[script.script_type];

            return (
              <Link
                key={script.id}
                href={`/influencers/scripts/${script.id}`}
                className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-5 hover:border-[rgba(34,42,53,0.12)] hover:shadow-sm transition-all group"
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-1 bg-[#F3F4F6] text-[#374151] text-xs font-medium rounded-lg">
                      {typeInfo?.name || script.script_type}
                    </span>
                    <span
                      className={`px-2 py-1 ${statusColors.bg} ${statusColors.text} text-xs font-medium rounded-lg`}
                    >
                      {script.status}
                    </span>
                  </div>
                  {script.overall_score !== null && (
                    <div className="flex items-center gap-1">
                      <TrendingUp className="h-3.5 w-3.5 text-amber-500" />
                      <span className="text-sm font-medium text-[#171717]">{script.overall_score}</span>
                    </div>
                  )}
                </div>

                <h3 className="font-semibold text-[#171717] mb-2 group-hover:text-[#374151] transition-colors line-clamp-1">
                  {script.title}
                </h3>

                <p className="text-sm text-[#374151] line-clamp-2 mb-3">{script.hook}</p>

                <div className="flex items-center justify-between text-xs text-[#9CA3AF]">
                  <span>{script.niche || 'No niche'}</span>
                  <span>{new Date(script.created_at).toLocaleDateString()}</span>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {/* Scripts List */}
      {!isLoading && filteredScripts.length > 0 && viewMode === 'list' && (
        <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] overflow-hidden" style={{ boxShadow: 'var(--shadow-card)' }}>
          <table className="w-full">
            <thead>
              <tr className="border-b border-[rgba(34,42,53,0.06)]">
                <th className="text-left px-5 py-4 text-xs font-medium text-[#9CA3AF] uppercase tracking-wider">
                  Title
                </th>
                <th className="text-left px-5 py-4 text-xs font-medium text-[#9CA3AF] uppercase tracking-wider">
                  Type
                </th>
                <th className="text-left px-5 py-4 text-xs font-medium text-[#9CA3AF] uppercase tracking-wider">
                  Niche
                </th>
                <th className="text-left px-5 py-4 text-xs font-medium text-[#9CA3AF] uppercase tracking-wider">
                  Score
                </th>
                <th className="text-left px-5 py-4 text-xs font-medium text-[#9CA3AF] uppercase tracking-wider">
                  Status
                </th>
                <th className="text-left px-5 py-4 text-xs font-medium text-[#9CA3AF] uppercase tracking-wider">
                  Created
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[rgba(34,42,53,0.06)]">
              {filteredScripts.map((script) => {
                const statusColors = SCRIPT_STATUS_COLORS[script.status];
                const typeInfo = SCRIPT_TYPE_INFO[script.script_type];

                return (
                  <tr key={script.id} className="hover:bg-[#F3F4F6] transition-colors">
                    <td className="px-5 py-4">
                      <Link
                        href={`/influencers/scripts/${script.id}`}
                        className="font-medium text-[#171717] hover:text-[#374151] transition-colors"
                      >
                        {script.title}
                      </Link>
                    </td>
                    <td className="px-5 py-4">
                      <span className="px-2 py-1 bg-[#F3F4F6] text-[#374151] text-xs font-medium rounded-lg">
                        {typeInfo?.name || script.script_type}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-sm text-[#374151]">{script.niche || '-'}</td>
                    <td className="px-5 py-4">
                      {script.overall_score !== null ? (
                        <span className="text-sm font-medium text-[#171717]">{script.overall_score}/10</span>
                      ) : (
                        <span className="text-sm text-[#9CA3AF]">-</span>
                      )}
                    </td>
                    <td className="px-5 py-4">
                      <span
                        className={`px-2 py-1 ${statusColors.bg} ${statusColors.text} text-xs font-medium rounded-lg`}
                      >
                        {script.status}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-sm text-[#374151]">
                      {new Date(script.created_at).toLocaleDateString()}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Quick Links */}
      <div className="mt-8 flex items-center justify-center gap-4">
        <Link
          href="/influencers/scripts/library"
          className="text-sm text-[#374151] hover:text-[#171717] flex items-center gap-2"
        >
          <Archive className="h-4 w-4" />
          View Full Library
        </Link>
      </div>
    </div>
  );
}
