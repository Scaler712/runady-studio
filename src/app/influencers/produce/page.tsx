'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Video,
  Plus,
  Layers,
  ListOrdered,
  Play,
  Pause,
  CheckCircle,
  XCircle,
  Clock,
  Loader2,
  Search,
  Filter,
  ChevronDown,
  RefreshCw,
  Trash2,
  ExternalLink,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useWorkspace } from '@/context/workspace-context';
import {
  getUserProductions,
  getProductionStats,
  getProductionsInProgress,
  getRecentCompletedProductions,
  updateProductionStatus,
  incrementRetryCount,
  deleteProduction,
  type InfluencerProduction,
  type ProductionStats,
  type ProductionStatus,
  PRODUCTION_STATUS_INFO,
  VIDEO_PROVIDER_INFO,
} from '@/lib/supabase/productions';

export default function ProductionDashboard() {
  const { user } = useAuth();
  const { workspaceId } = useWorkspace();
  const [stats, setStats] = useState<ProductionStats | null>(null);
  const [activeProductions, setActiveProductions] = useState<InfluencerProduction[]>([]);
  const [recentCompleted, setRecentCompleted] = useState<InfluencerProduction[]>([]);
  const [allProductions, setAllProductions] = useState<InfluencerProduction[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState<ProductionStatus | 'all'>('all');
  const [showFilters, setShowFilters] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  useEffect(() => {
    if (user && workspaceId) {
      loadData();
    }
  }, [user, workspaceId]);

  const loadData = async () => {
    if (!user || !workspaceId) return;
    setIsLoading(true);

    try {
      const [statsData, activeData, completedData, allData] = await Promise.all([
        getProductionStats(workspaceId),
        getProductionsInProgress(workspaceId),
        getRecentCompletedProductions(workspaceId, 6),
        getUserProductions(workspaceId, { limit: 50 }),
      ]);

      setStats(statsData);
      setActiveProductions(activeData);
      setRecentCompleted(completedData);
      setAllProductions(allData);
    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCancel = async (id: string) => {
    setActionLoading(id);
    await updateProductionStatus(id, 'cancelled');
    await loadData();
    setActionLoading(null);
  };

  const handleRetry = async (id: string) => {
    setActionLoading(id);
    await incrementRetryCount(id);
    await loadData();
    setActionLoading(null);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this production?')) return;
    setActionLoading(id);
    await deleteProduction(id, workspaceId!);
    await loadData();
    setActionLoading(null);
  };

  const filteredProductions = allProductions.filter((p) => {
    const matchesStatus = filterStatus === 'all' || p.status === filterStatus;
    const matchesSearch =
      !searchQuery ||
      p.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.title.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesStatus && matchesSearch;
  });

  const formatDuration = (seconds: number | null): string => {
    if (!seconds) return '-';
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const formatTime = (date: string | null): string => {
    if (!date) return '-';
    return new Date(date).toLocaleString();
  };

  const getProgressPercentage = (production: InfluencerProduction): number => {
    if (production.status === 'completed') return 100;
    if (production.status === 'failed' || production.status === 'cancelled') return 0;

    const stageProgress: Record<string, number> = {
      draft: 0,
      queued: 10,
      generating_audio: 30,
      generating_video: 60,
      post_processing: 85,
    };
    return stageProgress[production.status] || 0;
  };

  const getStatusColor = (status: ProductionStatus): string => {
    const colors: Record<string, string> = {
      draft: 'bg-[#F3F4F6]',
      queued: 'bg-blue-100',
      generating_audio: 'bg-yellow-100',
      generating_video: 'bg-yellow-100',
      post_processing: 'bg-orange-100',
      completed: 'bg-green-100',
      failed: 'bg-red-100',
      cancelled: 'bg-[#F3F4F6]',
    };
    return colors[status] || 'bg-[#F3F4F6]';
  };

  const getStatusTextColor = (status: ProductionStatus): string => {
    const colors: Record<string, string> = {
      draft: 'text-[#6B7280]',
      queued: 'text-blue-600',
      generating_audio: 'text-yellow-600',
      generating_video: 'text-yellow-600',
      post_processing: 'text-orange-600',
      completed: 'text-green-600',
      failed: 'text-red-600',
      cancelled: 'text-[#6B7280]',
    };
    return colors[status] || 'text-[#6B7280]';
  };

  return (
    <div className="max-w-6xl mx-auto px-6 py-12">
      {/* Header */}
      <div className="flex items-center justify-between mb-10">
        <div>
          <h1 className="text-3xl font-semibold text-[#171717] tracking-tight">Production</h1>
          <p className="text-[#374151] mt-2">Generate and manage AI influencer videos</p>
        </div>
        <div className="flex items-center gap-3">
          <Link
            href="/influencers/produce/queue"
            className="px-4 py-2.5 text-[#374151] hover:text-[#171717] hover:bg-[#F3F4F6] rounded-xl transition-all flex items-center gap-2"
          >
            <ListOrdered className="h-4 w-4" />
            View Queue
          </Link>
          <Link
            href="/influencers/produce/batch"
            className="px-4 py-2.5 text-[#374151] hover:text-[#171717] hover:bg-[#F3F4F6] rounded-xl transition-all flex items-center gap-2"
          >
            <Layers className="h-4 w-4" />
            Batch Generate
          </Link>
          <Link
            href="/influencers/produce/new"
            className="px-5 py-3 bg-[#171717] hover:bg-[#2a2a2a] text-white text-sm font-medium rounded-xl transition-all flex items-center gap-2"
          >
            <Plus className="h-4 w-4" />
            New Production
          </Link>
        </div>
      </div>

      {/* Stats */}
      {stats && (
        <div className="grid grid-cols-4 gap-4 mb-10">
          <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#F3F4F6] flex items-center justify-center">
                <Video className="h-5 w-5 text-[#374151]" />
              </div>
              <div>
                <p className="text-2xl font-semibold text-[#171717]">{stats.total}</p>
                <p className="text-sm text-[#374151]">Total Productions</p>
              </div>
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-100 flex items-center justify-center">
                <Loader2 className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <p className="text-2xl font-semibold text-[#171717]">{stats.inProgress}</p>
                <p className="text-sm text-[#374151]">In Progress</p>
              </div>
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-green-100 flex items-center justify-center">
                <CheckCircle className="h-5 w-5 text-green-600" />
              </div>
              <div>
                <p className="text-2xl font-semibold text-[#171717]">{stats.completed}</p>
                <p className="text-sm text-[#374151]">Completed</p>
              </div>
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-100 flex items-center justify-center">
                <XCircle className="h-5 w-5 text-red-600" />
              </div>
              <div>
                <p className="text-2xl font-semibold text-[#171717]">{stats.failed}</p>
                <p className="text-sm text-[#374151]">Failed</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Loading */}
      {isLoading && (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-[#9CA3AF]" />
        </div>
      )}

      {!isLoading && (
        <>
          {/* Active Queue */}
          {activeProductions.length > 0 && (
            <div className="mb-10">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-[#171717]">Active Queue</h2>
                <Link
                  href="/influencers/produce/queue"
                  className="text-sm text-[#374151] hover:text-[#374151] flex items-center gap-1"
                >
                  View All
                  <ExternalLink className="h-3 w-3" />
                </Link>
              </div>
              <div className="space-y-3">
                {activeProductions.slice(0, 5).map((production) => {
                  const statusInfo = PRODUCTION_STATUS_INFO[production.status];
                  const progress = getProgressPercentage(production);

                  return (
                    <div
                      key={production.id}
                      className="bg-white rounded-xl border border-[rgba(34,42,53,0.06)] p-4"
                    >
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-8 h-8 rounded-lg ${getStatusColor(production.status)} flex items-center justify-center`}
                          >
                            {production.status === 'draft' && (
                              <Clock className={`h-4 w-4 ${getStatusTextColor(production.status)}`} />
                            )}
                            {production.status === 'queued' && (
                              <ListOrdered className={`h-4 w-4 ${getStatusTextColor(production.status)}`} />
                            )}
                            {['generating_audio', 'generating_video', 'post_processing'].includes(
                              production.status
                            ) && (
                              <Loader2 className={`h-4 w-4 ${getStatusTextColor(production.status)} animate-spin`} />
                            )}
                          </div>
                          <div>
                            <p className="font-medium text-[#171717] text-sm">
                              {production.title || `Production #${production.id.slice(0, 8)}`}
                            </p>
                            <p className="text-xs text-[#9CA3AF]">
                              {production.video_provider ? VIDEO_PROVIDER_INFO[production.video_provider].name : 'No provider'} -{' '}
                              {production.aspect_ratio}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span
                            className={`px-2 py-1 rounded text-xs font-medium ${getStatusColor(production.status)} ${getStatusTextColor(production.status)}`}
                          >
                            {statusInfo.name}
                          </span>
                          <button
                            onClick={() => handleCancel(production.id)}
                            disabled={actionLoading === production.id}
                            className="p-1.5 text-[#9CA3AF] hover:text-red-500 rounded-lg hover:bg-red-50 transition-all"
                            title="Cancel"
                          >
                            {actionLoading === production.id ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <XCircle className="h-4 w-4" />
                            )}
                          </button>
                        </div>
                      </div>
                      <div className="relative h-2 bg-[#F3F4F6] rounded-full overflow-hidden">
                        <div
                          className="absolute inset-y-0 left-0 bg-[#F9FAFB]0 rounded-full transition-all duration-500"
                          style={{ width: `${progress}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between mt-2">
                        <span className="text-xs text-[#9CA3AF]">
                          {statusInfo.description}
                        </span>
                        <span className="text-xs text-[#9CA3AF]">{progress}%</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Recent Completed */}
          {recentCompleted.length > 0 && (
            <div className="mb-10">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-[#171717]">Recently Completed</h2>
              </div>
              <div className="grid grid-cols-3 gap-4">
                {recentCompleted.map((production) => (
                  <Link
                    key={production.id}
                    href={`/influencers/produce/${production.id}`}
                    className="bg-white rounded-xl border border-[rgba(34,42,53,0.06)] overflow-hidden hover:border-[rgba(34,42,53,0.12)] hover:shadow-sm transition-all group"
                  >
                    <div className="aspect-video bg-gradient-to-br from-[#F3F4F6] to-[#E5E7EB] relative">
                      {production.thumbnail_url ? (
                        <img
                          src={production.thumbnail_url}
                          alt="Video thumbnail"
                          loading="lazy"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="absolute inset-0 flex items-center justify-center">
                          <Video className="h-8 w-8 text-[#9CA3AF]" />
                        </div>
                      )}
                      <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-all flex items-center justify-center opacity-0 group-hover:opacity-100">
                        <div className="w-12 h-12 rounded-full bg-white/90 flex items-center justify-center">
                          <Play className="h-5 w-5 text-[#171717] ml-0.5" />
                        </div>
                      </div>
                      {production.audio_duration_seconds && (
                        <span className="absolute bottom-2 right-2 px-2 py-0.5 bg-black/70 text-white text-xs rounded">
                          {formatDuration(production.audio_duration_seconds)}
                        </span>
                      )}
                    </div>
                    <div className="p-3">
                      <p className="font-medium text-sm text-[#171717] truncate">
                        {production.title || `Production #${production.id.slice(0, 8)}`}
                      </p>
                      <p className="text-xs text-[#9CA3AF] mt-0.5">
                        {formatTime(production.completed_at)}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* All Productions */}
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-[#171717]">All Productions</h2>
              <button
                onClick={loadData}
                className="p-2 text-[#9CA3AF] hover:text-[#171717] hover:bg-[#F3F4F6] rounded-lg transition-all"
                title="Refresh"
              >
                <RefreshCw className="h-4 w-4" />
              </button>
            </div>

            {/* Search and Filters */}
            <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-4 mb-4">
              <div className="flex items-center gap-4">
                <div className="flex-1 relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#9CA3AF]" />
                  <input
                    type="text"
                    placeholder="Search productions..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 bg-[#F3F4F6] border border-[rgba(34,42,53,0.06)] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#C15F3C]/20"
                  />
                </div>
                <button
                  onClick={() => setShowFilters(!showFilters)}
                  className={`px-4 py-2.5 rounded-xl text-sm font-medium flex items-center gap-2 transition-all ${
                    showFilters || filterStatus !== 'all'
                      ? 'bg-[#171717] text-white'
                      : 'bg-[#F3F4F6] text-[#374151] hover:bg-[#F3F4F6]'
                  }`}
                >
                  <Filter className="h-4 w-4" />
                  Filters
                </button>
              </div>

              {showFilters && (
                <div className="flex items-center gap-4 mt-4 pt-4 border-t border-[rgba(34,42,53,0.06)]">
                  <div className="relative">
                    <label className="text-xs text-[#9CA3AF] mb-1 block">Status</label>
                    <div className="relative">
                      <select
                        value={filterStatus}
                        onChange={(e) =>
                          setFilterStatus(e.target.value as ProductionStatus | 'all')
                        }
                        className="appearance-none pl-3 pr-8 py-2 bg-[#F3F4F6] border border-[rgba(34,42,53,0.06)] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#C15F3C]/20"
                      >
                        <option value="all">All Status</option>
                        <option value="draft">Draft</option>
                        <option value="queued">Queued</option>
                        <option value="generating_audio">Generating Audio</option>
                        <option value="generating_video">Generating Video</option>
                        <option value="post_processing">Post-Processing</option>
                        <option value="completed">Completed</option>
                        <option value="failed">Failed</option>
                        <option value="cancelled">Cancelled</option>
                      </select>
                      <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 h-4 w-4 text-[#9CA3AF] pointer-events-none" />
                    </div>
                  </div>
                  {filterStatus !== 'all' && (
                    <button
                      onClick={() => setFilterStatus('all')}
                      className="text-sm text-[#374151] hover:text-[#171717] mt-5"
                    >
                      Clear filters
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Productions List */}
            {filteredProductions.length === 0 ? (
              <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-12 text-center">
                <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-[#F3F4F6] flex items-center justify-center">
                  <Video className="h-8 w-8 text-[#374151]" />
                </div>
                <h3 className="text-lg font-semibold text-[#171717] mb-2">
                  {searchQuery || filterStatus !== 'all'
                    ? 'No productions match your filters'
                    : 'No productions yet'}
                </h3>
                <p className="text-[#374151] mb-6 max-w-md mx-auto">
                  {searchQuery || filterStatus !== 'all'
                    ? 'Try adjusting your search or filters'
                    : 'Create your first AI influencer video to get started'}
                </p>
                {!searchQuery && filterStatus === 'all' && (
                  <Link
                    href="/influencers/produce/new"
                    className="inline-flex items-center gap-2 px-5 py-3 bg-[#171717] hover:bg-[#2a2a2a] text-white text-sm font-medium rounded-xl transition-all"
                  >
                    <Plus className="h-4 w-4" />
                    Create Your First Production
                  </Link>
                )}
              </div>
            ) : (
              <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] overflow-hidden">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-[rgba(34,42,53,0.06)]">
                      <th className="text-left px-5 py-4 text-xs font-medium text-[#9CA3AF] uppercase tracking-wider">
                        Production
                      </th>
                      <th className="text-left px-5 py-4 text-xs font-medium text-[#9CA3AF] uppercase tracking-wider">
                        Provider
                      </th>
                      <th className="text-left px-5 py-4 text-xs font-medium text-[#9CA3AF] uppercase tracking-wider">
                        Format
                      </th>
                      <th className="text-left px-5 py-4 text-xs font-medium text-[#9CA3AF] uppercase tracking-wider">
                        Status
                      </th>
                      <th className="text-left px-5 py-4 text-xs font-medium text-[#9CA3AF] uppercase tracking-wider">
                        Created
                      </th>
                      <th className="text-right px-5 py-4 text-xs font-medium text-[#9CA3AF] uppercase tracking-wider">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[rgba(34,42,53,0.06)]">
                    {filteredProductions.map((production) => {
                      const statusInfo = PRODUCTION_STATUS_INFO[production.status];

                      return (
                        <tr key={production.id} className="hover:bg-[#F3F4F6] transition-colors">
                          <td className="px-5 py-4">
                            <Link
                              href={`/influencers/produce/${production.id}`}
                              className="font-medium text-[#171717] hover:text-[#374151] transition-colors"
                            >
                              {production.title || `#${production.id.slice(0, 8)}`}
                            </Link>
                          </td>
                          <td className="px-5 py-4">
                            <span className="text-sm text-[#374151]">
                              {production.video_provider ? VIDEO_PROVIDER_INFO[production.video_provider].name : '-'}
                            </span>
                          </td>
                          <td className="px-5 py-4">
                            <span className="text-sm text-[#374151]">
                              {production.aspect_ratio} / {production.resolution}
                            </span>
                          </td>
                          <td className="px-5 py-4">
                            <span
                              className={`px-2 py-1 rounded text-xs font-medium ${getStatusColor(production.status)} ${getStatusTextColor(production.status)}`}
                            >
                              {statusInfo.name}
                            </span>
                          </td>
                          <td className="px-5 py-4 text-sm text-[#374151]">
                            {new Date(production.created_at).toLocaleDateString()}
                          </td>
                          <td className="px-5 py-4">
                            <div className="flex items-center justify-end gap-1">
                              {production.status === 'failed' && (
                                <button
                                  onClick={() => handleRetry(production.id)}
                                  disabled={actionLoading === production.id}
                                  className="p-1.5 text-[#9CA3AF] hover:text-blue-500 rounded-lg hover:bg-blue-50 transition-all"
                                  title="Retry"
                                >
                                  {actionLoading === production.id ? (
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                  ) : (
                                    <RefreshCw className="h-4 w-4" />
                                  )}
                                </button>
                              )}
                              {['draft', 'queued'].includes(production.status) && (
                                <button
                                  onClick={() => handleCancel(production.id)}
                                  disabled={actionLoading === production.id}
                                  className="p-1.5 text-[#9CA3AF] hover:text-amber-500 rounded-lg hover:bg-amber-50 transition-all"
                                  title="Cancel"
                                >
                                  {actionLoading === production.id ? (
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                  ) : (
                                    <Pause className="h-4 w-4" />
                                  )}
                                </button>
                              )}
                              {['completed', 'failed', 'cancelled'].includes(production.status) && (
                                <button
                                  onClick={() => handleDelete(production.id)}
                                  disabled={actionLoading === production.id}
                                  className="p-1.5 text-[#9CA3AF] hover:text-red-500 rounded-lg hover:bg-red-50 transition-all"
                                  title="Delete"
                                >
                                  {actionLoading === production.id ? (
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                  ) : (
                                    <Trash2 className="h-4 w-4" />
                                  )}
                                </button>
                              )}
                              <Link
                                href={`/influencers/produce/${production.id}`}
                                className="p-1.5 text-[#9CA3AF] hover:text-[#171717] rounded-lg hover:bg-[#F3F4F6] transition-all"
                                title="View Details"
                              >
                                <ExternalLink className="h-4 w-4" />
                              </Link>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
