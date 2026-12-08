'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  FileText,
  Search,
  Download,
  Trash2,
  Archive,
  CheckCircle,
  Loader2,
  ChevronDown,
  MoreHorizontal,
  X,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useWorkspace } from '@/context/workspace-context';
import {
  getUserScripts,
  bulkUpdateScriptStatus,
  bulkDeleteScripts,
  exportScriptToMarkdown,
  type InfluencerScript,
  type ScriptType,
  type ScriptStatus,
  SCRIPT_TYPE_INFO,
} from '@/lib/supabase/scripts';
import { getInfluencers, type Influencer } from '@/lib/supabase/influencers';

export default function ScriptLibraryPage() {
  const { user } = useAuth();
  const { workspaceId } = useWorkspace();
  const [scripts, setScripts] = useState<InfluencerScript[]>([]);
  const [influencers, setInfluencers] = useState<Influencer[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isBulkProcessing, setIsBulkProcessing] = useState(false);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<ScriptType | 'all'>('all');
  const [filterStatus, setFilterStatus] = useState<ScriptStatus | 'all'>('all');
  const [filterInfluencer, setFilterInfluencer] = useState<string | 'all'>('all');
  const [sortBy, setSortBy] = useState<'created_at' | 'title' | 'score'>('created_at');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  useEffect(() => {
    if (user && workspaceId) {
      loadData();
    }
  }, [user, workspaceId]);

  const loadData = async () => {
    if (!user || !workspaceId) return;
    setIsLoading(true);

    const [scriptsData, influencersData] = await Promise.all([
      getUserScripts(workspaceId, { limit: 200 }),
      getInfluencers(workspaceId),
    ]);

    setScripts(scriptsData);
    setInfluencers(influencersData);
    setIsLoading(false);
  };

  const filteredScripts = scripts
    .filter((script) => {
      const matchesSearch =
        !searchQuery ||
        script.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        script.hook.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (script.niche?.toLowerCase().includes(searchQuery.toLowerCase()) ?? false);

      const matchesType = filterType === 'all' || script.script_type === filterType;
      const matchesStatus = filterStatus === 'all' || script.status === filterStatus;
      const matchesInfluencer =
        filterInfluencer === 'all' || script.influencer_id === filterInfluencer;

      return matchesSearch && matchesType && matchesStatus && matchesInfluencer;
    })
    .sort((a, b) => {
      let comparison = 0;

      if (sortBy === 'created_at') {
        comparison = new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
      } else if (sortBy === 'title') {
        comparison = a.title.localeCompare(b.title);
      } else if (sortBy === 'score') {
        const scoreA = a.overall_score || 0;
        const scoreB = b.overall_score || 0;
        comparison = scoreA - scoreB;
      }

      return sortOrder === 'asc' ? comparison : -comparison;
    });

  const toggleSelectAll = () => {
    if (selectedIds.size === filteredScripts.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredScripts.map((s) => s.id)));
    }
  };

  const toggleSelect = (id: string) => {
    const newSelected = new Set(selectedIds);
    if (newSelected.has(id)) {
      newSelected.delete(id);
    } else {
      newSelected.add(id);
    }
    setSelectedIds(newSelected);
  };

  const handleBulkStatusChange = async (status: ScriptStatus) => {
    if (selectedIds.size === 0) return;

    setIsBulkProcessing(true);
    const success = await bulkUpdateScriptStatus(Array.from(selectedIds), status);
    if (success) {
      setScripts(
        scripts.map((s) =>
          selectedIds.has(s.id) ? { ...s, status } : s
        )
      );
      setSelectedIds(new Set());
    }
    setIsBulkProcessing(false);
  };

  const handleBulkDelete = async () => {
    if (selectedIds.size === 0) return;

    if (!confirm(`Delete ${selectedIds.size} script(s)? This cannot be undone.`)) return;

    setIsBulkProcessing(true);
    const success = await bulkDeleteScripts(Array.from(selectedIds));
    if (success) {
      setScripts(scripts.filter((s) => !selectedIds.has(s.id)));
      setSelectedIds(new Set());
    }
    setIsBulkProcessing(false);
  };

  const handleExportSelected = () => {
    if (selectedIds.size === 0) return;

    const selectedScripts = scripts.filter((s) => selectedIds.has(s.id));
    const markdown = selectedScripts.map((s) => exportScriptToMarkdown(s)).join('\n\n---\n\n');

    const blob = new Blob([markdown], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `scripts-export-${new Date().toISOString().split('T')[0]}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const clearFilters = () => {
    setSearchQuery('');
    setFilterType('all');
    setFilterStatus('all');
    setFilterInfluencer('all');
  };

  const hasActiveFilters =
    searchQuery || filterType !== 'all' || filterStatus !== 'all' || filterInfluencer !== 'all';

  return (
    <div className="max-w-6xl mx-auto px-6 py-12">
      {/* Header */}
      <div className="flex items-center gap-4 mb-8">
        <Link
          href="/influencers/scripts"
          className="p-2 rounded-xl hover:bg-[#F3F4F6] transition-all"
        >
          <ArrowLeft className="h-5 w-5 text-[#374151]" />
        </Link>
        <div className="flex-1">
          <h1 className="text-2xl font-semibold text-[#171717] tracking-tight">Script Library</h1>
          <p className="text-[#374151] mt-1">
            {scripts.length} total scripts &bull; {filteredScripts.length} shown
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-4 mb-6" style={{ boxShadow: 'var(--shadow-card)' }}>
        <div className="flex items-center gap-4 flex-wrap">
          <div className="flex-1 min-w-[200px] relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#9CA3AF]" />
            <input
              type="text"
              placeholder="Search scripts..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-[#F3F4F6] border border-[rgba(34,42,53,0.06)] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#C15F3C]/20"
            />
          </div>

          <div className="relative">
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value as ScriptType | 'all')}
              className="appearance-none pl-3 pr-8 py-2.5 bg-[#F3F4F6] border border-[rgba(34,42,53,0.06)] rounded-xl text-sm focus:outline-none"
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

          <div className="relative">
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value as ScriptStatus | 'all')}
              className="appearance-none pl-3 pr-8 py-2.5 bg-[#F3F4F6] border border-[rgba(34,42,53,0.06)] rounded-xl text-sm focus:outline-none"
            >
              <option value="all">All Status</option>
              <option value="draft">Draft</option>
              <option value="approved">Approved</option>
              <option value="used">Used</option>
              <option value="archived">Archived</option>
            </select>
            <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 h-4 w-4 text-[#9CA3AF] pointer-events-none" />
          </div>

          {influencers.length > 0 && (
            <div className="relative">
              <select
                value={filterInfluencer}
                onChange={(e) => setFilterInfluencer(e.target.value)}
                className="appearance-none pl-3 pr-8 py-2.5 bg-[#F3F4F6] border border-[rgba(34,42,53,0.06)] rounded-xl text-sm focus:outline-none"
              >
                <option value="all">All Influencers</option>
                {influencers.map((inf) => (
                  <option key={inf.id} value={inf.id}>
                    {inf.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 h-4 w-4 text-[#9CA3AF] pointer-events-none" />
            </div>
          )}

          <div className="relative">
            <select
              value={`${sortBy}-${sortOrder}`}
              onChange={(e) => {
                const [by, order] = e.target.value.split('-');
                setSortBy(by as 'created_at' | 'title' | 'score');
                setSortOrder(order as 'asc' | 'desc');
              }}
              className="appearance-none pl-3 pr-8 py-2.5 bg-[#F3F4F6] border border-[rgba(34,42,53,0.06)] rounded-xl text-sm focus:outline-none"
            >
              <option value="created_at-desc">Newest First</option>
              <option value="created_at-asc">Oldest First</option>
              <option value="title-asc">Title A-Z</option>
              <option value="title-desc">Title Z-A</option>
              <option value="score-desc">Highest Score</option>
              <option value="score-asc">Lowest Score</option>
            </select>
            <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 h-4 w-4 text-[#9CA3AF] pointer-events-none" />
          </div>

          {hasActiveFilters && (
            <button
              onClick={clearFilters}
              className="text-sm text-[#374151] hover:text-[#171717] flex items-center gap-1"
            >
              <X className="h-4 w-4" />
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Bulk Actions */}
      {selectedIds.size > 0 && (
        <div className="bg-[#171717] text-white rounded-2xl p-4 mb-6 flex items-center justify-between">
          <span className="text-sm">{selectedIds.size} selected</span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => handleBulkStatusChange('approved')}
              disabled={isBulkProcessing}
              className="px-3 py-1.5 bg-green-500 hover:bg-green-600 text-white text-sm rounded-lg transition-all flex items-center gap-1 disabled:opacity-50"
            >
              <CheckCircle className="h-4 w-4" />
              Approve
            </button>
            <button
              onClick={() => handleBulkStatusChange('archived')}
              disabled={isBulkProcessing}
              className="px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-white text-sm rounded-lg transition-all flex items-center gap-1 disabled:opacity-50"
            >
              <Archive className="h-4 w-4" />
              Archive
            </button>
            <button
              onClick={handleExportSelected}
              disabled={isBulkProcessing}
              className="px-3 py-1.5 bg-white/20 hover:bg-white/30 text-white text-sm rounded-lg transition-all flex items-center gap-1 disabled:opacity-50"
            >
              <Download className="h-4 w-4" />
              Export
            </button>
            <button
              onClick={handleBulkDelete}
              disabled={isBulkProcessing}
              className="px-3 py-1.5 bg-red-500 hover:bg-red-600 text-white text-sm rounded-lg transition-all flex items-center gap-1 disabled:opacity-50"
            >
              <Trash2 className="h-4 w-4" />
              Delete
            </button>
            <button
              onClick={() => setSelectedIds(new Set())}
              className="px-3 py-1.5 text-white/70 hover:text-white text-sm transition-all"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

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
            {hasActiveFilters ? 'No scripts match your filters' : 'No scripts yet'}
          </h3>
          <p className="text-[#374151] mb-6 max-w-md mx-auto">
            {hasActiveFilters
              ? 'Try adjusting your search or filters'
              : 'Generate your first AI-powered script to get started'}
          </p>
          {hasActiveFilters && (
            <button
              onClick={clearFilters}
              className="text-[#374151] hover:text-[#374151] text-sm font-medium"
            >
              Clear all filters
            </button>
          )}
        </div>
      )}

      {/* Table */}
      {!isLoading && filteredScripts.length > 0 && (
        <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] overflow-hidden" style={{ boxShadow: 'var(--shadow-card)' }}>
          <table className="w-full">
            <thead>
              <tr className="border-b border-[rgba(34,42,53,0.06)]">
                <th className="text-left px-5 py-4 w-12">
                  <input
                    type="checkbox"
                    checked={selectedIds.size === filteredScripts.length}
                    onChange={toggleSelectAll}
                    className="rounded border-[rgba(34,42,53,0.06)]"
                  />
                </th>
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
                <th className="w-12"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[rgba(34,42,53,0.06)]">
              {filteredScripts.map((script) => {
                const influencer = influencers.find((i) => i.id === script.influencer_id);
                const typeInfo = SCRIPT_TYPE_INFO[script.script_type];

                return (
                  <tr
                    key={script.id}
                    className={`hover:bg-[#F3F4F6] transition-colors ${
                      selectedIds.has(script.id) ? 'bg-[#F9FAFB]' : ''
                    }`}
                  >
                    <td className="px-5 py-4">
                      <input
                        type="checkbox"
                        checked={selectedIds.has(script.id)}
                        onChange={() => toggleSelect(script.id)}
                        className="rounded border-[rgba(34,42,53,0.06)]"
                      />
                    </td>
                    <td className="px-5 py-4">
                      <Link
                        href={`/influencers/scripts/${script.id}`}
                        className="font-medium text-[#171717] hover:text-[#374151] transition-colors"
                      >
                        {script.title}
                      </Link>
                      {influencer && (
                        <p className="text-xs text-[#9CA3AF] mt-0.5">{influencer.name}</p>
                      )}
                    </td>
                    <td className="px-5 py-4">
                      <span className="px-2 py-1 bg-[#F3F4F6] text-[#374151] text-xs font-medium rounded-lg">
                        {typeInfo?.name || script.script_type}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-sm text-[#374151]">{script.niche || '-'}</td>
                    <td className="px-5 py-4">
                      {script.overall_score !== null ? (
                        <span
                          className={`text-sm font-medium ${
                            script.overall_score >= 8
                              ? 'text-green-600'
                              : script.overall_score >= 6
                              ? 'text-amber-600'
                              : 'text-red-600'
                          }`}
                        >
                          {script.overall_score}/10
                        </span>
                      ) : (
                        <span className="text-sm text-[#9CA3AF]">-</span>
                      )}
                    </td>
                    <td className="px-5 py-4">
                      <span
                        className={`px-2 py-1 text-xs font-medium rounded-lg ${
                          script.status === 'approved'
                            ? 'bg-green-100 text-green-700'
                            : script.status === 'used'
                            ? 'bg-blue-100 text-blue-700'
                            : script.status === 'archived'
                            ? 'bg-amber-100 text-amber-700'
                            : 'bg-[#F3F4F6] text-[#374151]'
                        }`}
                      >
                        {script.status}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-sm text-[#374151]">
                      {new Date(script.created_at).toLocaleDateString()}
                    </td>
                    <td className="px-5 py-4">
                      <Link
                        href={`/influencers/scripts/${script.id}`}
                        className="p-2 text-[#9CA3AF] hover:text-[#171717] hover:bg-[#F3F4F6] rounded-lg transition-all inline-flex"
                      >
                        <MoreHorizontal className="h-4 w-4" />
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
