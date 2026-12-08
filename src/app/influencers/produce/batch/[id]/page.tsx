'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  Layers,
  Video,
  Play,
  CheckCircle,
  XCircle,
  Clock,
  Loader2,
  Download,
  Trash2,
  RefreshCw,
  AlertCircle,
  ExternalLink,
  FolderDown,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useWorkspace } from '@/context/workspace-context';
import {
  getBatchWithProductions,
  updateBatch,
  deleteBatch,
  incrementRetryCount,
  startBatch,
  type BatchWithProductions,
  type InfluencerProduction,
  PRODUCTION_STATUS_INFO,
  VIDEO_PROVIDER_INFO,
} from '@/lib/supabase/productions';

const BATCH_STATUS_INFO: Record<
  string,
  { label: string; color: string; bgColor: string }
> = {
  draft: { label: 'Draft', color: 'text-[#6B7280]', bgColor: 'bg-[#F3F4F6]' },
  processing: { label: 'Processing', color: 'text-blue-600', bgColor: 'bg-blue-100' },
  completed: { label: 'Completed', color: 'text-green-600', bgColor: 'bg-green-100' },
  cancelled: { label: 'Cancelled', color: 'text-[#6B7280]', bgColor: 'bg-[#F3F4F6]' },
};

export default function BatchDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { user } = useAuth();
  const { workspaceId } = useWorkspace();
  const batchId = params.id as string;

  const [batch, setBatch] = useState<BatchWithProductions | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  useEffect(() => {
    if (user && batchId) {
      loadBatch();
    }
  }, [user, batchId]);

  // Auto-refresh while processing
  useEffect(() => {
    if (batch?.status === 'processing') {
      const interval = setInterval(loadBatch, 10000); // Refresh every 10 seconds
      return () => clearInterval(interval);
    }
  }, [batch?.status]);

  const loadBatch = async () => {
    const data = await getBatchWithProductions(batchId);
    setBatch(data);
    setIsLoading(false);
  };

  const handleCancelBatch = async () => {
    if (!confirm('Are you sure you want to cancel this batch? Pending productions will be cancelled.'))
      return;

    setActionLoading('cancel');
    await updateBatch(batchId, { status: 'cancelled' });
    await loadBatch();
    setActionLoading(null);
  };

  const handleDeleteBatch = async () => {
    if (!confirm('Are you sure you want to delete this batch and all its productions?')) return;

    setActionLoading('delete');
    const success = await deleteBatch(batchId, workspaceId!);
    if (success) {
      router.push('/influencers/produce/batch');
    } else {
      setActionLoading(null);
    }
  };

  const handleStartBatch = async () => {
    setActionLoading('start');
    await startBatch(batchId);
    await loadBatch();
    setActionLoading(null);
  };

  const handleRetryProduction = async (productionId: string) => {
    setActionLoading(productionId);
    await incrementRetryCount(productionId);
    await loadBatch();
    setActionLoading(null);
  };

  const handleDownloadAll = () => {
    if (!batch || !batch.productions) return;

    const completedVideos = batch.productions.filter(
      (p) => p.status === 'completed' && p.final_video_url
    );

    completedVideos.forEach((p, index) => {
      setTimeout(() => {
        const link = document.createElement('a');
        link.href = p.final_video_url!;
        link.download = `${batch.name}-${index + 1}.mp4`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      }, index * 500); // Stagger downloads
    });
  };

  const formatDateTime = (date: string | null): string => {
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

  const getStatusColor = (status: string): string => {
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

  const getStatusTextColor = (status: string): string => {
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

  if (isLoading) {
    return (
      <div className="max-w-5xl mx-auto px-6 py-12">
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-[#9CA3AF]" />
        </div>
      </div>
    );
  }

  if (!batch) {
    return (
      <div className="max-w-5xl mx-auto px-6 py-12">
        <div className="text-center py-20">
          <Layers className="h-16 w-16 text-[#9CA3AF] mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-[#171717] mb-2">Batch Not Found</h2>
          <p className="text-[#374151] mb-6">
            This batch may have been deleted or you don't have access to it.
          </p>
          <Link
            href="/influencers/produce/batch"
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#171717] text-white rounded-xl hover:bg-[#2a2a2a] transition-all"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Batches
          </Link>
        </div>
      </div>
    );
  }

  const statusInfo = BATCH_STATUS_INFO[batch.status] || BATCH_STATUS_INFO.draft;
  const productions = batch.productions || [];
  const completedCount = productions.filter((p) => p.status === 'completed').length;
  const failedCount = productions.filter((p) => p.status === 'failed').length;
  const pendingCount = productions.filter((p) =>
    ['draft', 'queued', 'generating_audio', 'generating_video', 'post_processing'].includes(p.status)
  ).length;
  const progress =
    batch.total_productions > 0
      ? Math.round(((completedCount + failedCount) / batch.total_productions) * 100)
      : 0;

  return (
    <div className="max-w-5xl mx-auto px-6 py-12">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-4">
          <Link
            href="/influencers/produce/batch"
            className="p-2 rounded-lg hover:bg-[#F3F4F6] transition-all"
          >
            <ArrowLeft className="h-5 w-5 text-[#374151]" />
          </Link>
          <div>
            <h1 className="text-2xl font-semibold text-[#171717] tracking-tight">{batch.name}</h1>
            <p className="text-[#374151] mt-1">Created {formatDateTime(batch.created_at)}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {batch.status === 'draft' && (
            <button
              onClick={handleStartBatch}
              disabled={!!actionLoading}
              className="px-4 py-2 bg-[#171717] hover:bg-[#2a2a2a] text-white rounded-xl text-sm font-medium transition-all flex items-center gap-2"
            >
              {actionLoading === 'start' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Play className="h-4 w-4" />
              )}
              Start Batch
            </button>
          )}
          {batch.status === 'processing' && (
            <button
              onClick={handleCancelBatch}
              disabled={!!actionLoading}
              className="px-4 py-2 text-amber-600 hover:bg-amber-50 rounded-xl text-sm font-medium transition-all flex items-center gap-2"
            >
              {actionLoading === 'cancel' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <XCircle className="h-4 w-4" />
              )}
              Cancel Batch
            </button>
          )}
          {['completed', 'cancelled'].includes(batch.status) && (
            <button
              onClick={handleDeleteBatch}
              disabled={!!actionLoading}
              className="px-4 py-2 text-red-600 hover:bg-red-50 rounded-xl text-sm font-medium transition-all flex items-center gap-2"
            >
              {actionLoading === 'delete' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Trash2 className="h-4 w-4" />
              )}
              Delete Batch
            </button>
          )}
          {completedCount > 0 && (
            <button
              onClick={handleDownloadAll}
              className="px-4 py-2 bg-[#171717] hover:bg-[#2a2a2a] text-white rounded-xl text-sm font-medium transition-all flex items-center gap-2"
            >
              <FolderDown className="h-4 w-4" />
              Download All ({completedCount})
            </button>
          )}
        </div>
      </div>

      {/* Overview Card */}
      <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-6 mb-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-[#F3F4F6] flex items-center justify-center">
              <Layers className="h-6 w-6 text-[#374151]" />
            </div>
            <div>
              <p className="text-2xl font-semibold text-[#171717]">{batch.total_productions}</p>
              <p className="text-sm text-[#374151]">Total Productions</p>
            </div>
          </div>
          <span
            className={`px-3 py-1.5 rounded-lg text-sm font-medium ${statusInfo.bgColor} ${statusInfo.color}`}
          >
            {statusInfo.label}
          </span>
        </div>

        {/* Progress Bar */}
        {batch.status === 'processing' && (
          <div className="mb-4">
            <div className="flex items-center justify-between text-sm mb-2">
              <span className="text-[#374151]">
                {completedCount} of {batch.total_productions} complete
              </span>
              <span className="text-[#171717] font-medium">{progress}%</span>
            </div>
            <div className="relative h-3 bg-[#F3F4F6] rounded-full overflow-hidden">
              <div
                className="absolute inset-y-0 left-0 bg-gradient-to-r from-[#374151] to-[#171717] rounded-full transition-all duration-500"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        )}

        {/* Stats */}
        <div className="grid grid-cols-4 gap-4">
          <div className="p-3 bg-[#F3F4F6] rounded-xl">
            <div className="flex items-center gap-2 mb-1">
              <Clock className="h-4 w-4 text-amber-500" />
              <span className="text-xs text-[#374151]">Pending</span>
            </div>
            <p className="text-lg font-semibold text-[#171717]">{pendingCount}</p>
          </div>
          <div className="p-3 bg-[#F3F4F6] rounded-xl">
            <div className="flex items-center gap-2 mb-1">
              <Loader2 className="h-4 w-4 text-blue-500" />
              <span className="text-xs text-[#374151]">Processing</span>
            </div>
            <p className="text-lg font-semibold text-[#171717]">
              {productions.filter((p) =>
                ['generating_audio', 'generating_video', 'post_processing'].includes(p.status)
              ).length}
            </p>
          </div>
          <div className="p-3 bg-[#F3F4F6] rounded-xl">
            <div className="flex items-center gap-2 mb-1">
              <CheckCircle className="h-4 w-4 text-green-500" />
              <span className="text-xs text-[#374151]">Completed</span>
            </div>
            <p className="text-lg font-semibold text-[#171717]">{completedCount}</p>
          </div>
          <div className="p-3 bg-[#F3F4F6] rounded-xl">
            <div className="flex items-center gap-2 mb-1">
              <XCircle className="h-4 w-4 text-red-500" />
              <span className="text-xs text-[#374151]">Failed</span>
            </div>
            <p className="text-lg font-semibold text-[#171717]">{failedCount}</p>
          </div>
        </div>

        {/* Settings */}
        <div className="mt-4 pt-4 border-t border-[rgba(34,42,53,0.06)]">
          <div className="flex items-center gap-6 text-sm text-[#374151]">
            <span>
              <strong className="text-[#171717]">Provider:</strong>{' '}
              {VIDEO_PROVIDER_INFO[batch.default_video_provider].name}
            </span>
            <span>
              <strong className="text-[#171717]">Format:</strong> {batch.default_aspect_ratio}
            </span>
          </div>
        </div>
      </div>

      {/* Completed Videos Grid */}
      {completedCount > 0 && (
        <div className="mb-8">
          <h2 className="text-lg font-semibold text-[#171717] mb-4">
            Completed Videos ({completedCount})
          </h2>
          <div className="grid grid-cols-3 gap-4">
            {productions
              .filter((p) => p.status === 'completed')
              .map((production, index) => (
                <Link
                  key={production.id}
                  href={`/influencers/produce/${production.id}`}
                  className="bg-white rounded-xl border border-[rgba(34,42,53,0.06)] overflow-hidden hover:border-[rgba(34,42,53,0.12)] hover:shadow-sm transition-all group"
                >
                  <div className="aspect-video bg-gradient-to-br from-[#F3F4F6] to-[#E5E7EB] relative">
                    {production.thumbnail_url ? (
                      <img
                        src={production.thumbnail_url}
                        alt={`Video ${index + 1}`}
                        loading="lazy"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="absolute inset-0 flex items-center justify-center">
                        <Video className="h-8 w-8 text-[#9CA3AF]" />
                      </div>
                    )}
                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-all flex items-center justify-center opacity-0 group-hover:opacity-100">
                      <div className="w-10 h-10 rounded-full bg-white/90 flex items-center justify-center">
                        <Play className="h-4 w-4 text-[#171717] ml-0.5" />
                      </div>
                    </div>
                    <span className="absolute top-2 left-2 px-2 py-0.5 bg-black/70 text-white text-xs rounded">
                      #{index + 1}
                    </span>
                  </div>
                  <div className="p-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-[#171717]">
                        {production.title || `Video ${index + 1}`}
                      </span>
                      {production.final_video_url && (
                        <a
                          href={production.final_video_url}
                          download
                          onClick={(e) => e.stopPropagation()}
                          className="p-1.5 text-[#9CA3AF] hover:text-[#171717] hover:bg-[#F3F4F6] rounded-lg transition-all"
                        >
                          <Download className="h-4 w-4" />
                        </a>
                      )}
                    </div>
                  </div>
                </Link>
              ))}
          </div>
        </div>
      )}

      {/* All Productions List */}
      <div>
        <h2 className="text-lg font-semibold text-[#171717] mb-4">All Productions</h2>
        <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="border-b border-[rgba(34,42,53,0.06)]">
                <th className="text-left px-5 py-4 text-xs font-medium text-[#9CA3AF] uppercase tracking-wider">
                  #
                </th>
                <th className="text-left px-5 py-4 text-xs font-medium text-[#9CA3AF] uppercase tracking-wider">
                  Production
                </th>
                <th className="text-left px-5 py-4 text-xs font-medium text-[#9CA3AF] uppercase tracking-wider">
                  Status
                </th>
                <th className="text-left px-5 py-4 text-xs font-medium text-[#9CA3AF] uppercase tracking-wider">
                  Progress
                </th>
                <th className="text-right px-5 py-4 text-xs font-medium text-[#9CA3AF] uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[rgba(34,42,53,0.06)]">
              {productions.map((production, index) => {
                const prodStatusInfo = PRODUCTION_STATUS_INFO[production.status];
                const prodProgress = getProgressPercentage(production);
                const isProcessing = [
                  'generating_audio',
                  'generating_video',
                  'post_processing',
                ].includes(production.status);

                return (
                  <tr key={production.id} className="hover:bg-[#F3F4F6] transition-colors">
                    <td className="px-5 py-4 text-sm text-[#374151]">{index + 1}</td>
                    <td className="px-5 py-4">
                      <Link
                        href={`/influencers/produce/${production.id}`}
                        className="font-medium text-[#171717] hover:text-[#374151] transition-colors"
                      >
                        {production.title || `#${production.id.slice(0, 8)}`}
                      </Link>
                    </td>
                    <td className="px-5 py-4">
                      <span
                        className={`px-2 py-1 rounded text-xs font-medium ${getStatusColor(production.status)} ${getStatusTextColor(production.status)}`}
                      >
                        {prodStatusInfo.name}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      {isProcessing || production.status === 'queued' ? (
                        <div className="w-32">
                          <div className="relative h-2 bg-[#F3F4F6] rounded-full overflow-hidden">
                            <div
                              className="absolute inset-y-0 left-0 bg-[#F9FAFB]0 rounded-full transition-all"
                              style={{ width: `${prodProgress}%` }}
                            />
                          </div>
                          <span className="text-xs text-[#374151] mt-1">{prodProgress}%</span>
                        </div>
                      ) : production.status === 'completed' ? (
                        <span className="text-sm text-green-600">Complete</span>
                      ) : production.status === 'failed' ? (
                        <span className="text-sm text-red-600">Failed</span>
                      ) : (
                        <span className="text-sm text-[#374151]">-</span>
                      )}
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center justify-end gap-1">
                        {production.status === 'failed' && (
                          <button
                            onClick={() => handleRetryProduction(production.id)}
                            disabled={actionLoading === production.id}
                            className="p-1.5 text-[#9CA3AF] hover:text-blue-500 hover:bg-blue-50 rounded-lg transition-all"
                            title="Retry"
                          >
                            {actionLoading === production.id ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <RefreshCw className="h-4 w-4" />
                            )}
                          </button>
                        )}
                        {production.status === 'completed' && production.final_video_url && (
                          <a
                            href={production.final_video_url}
                            download
                            className="p-1.5 text-[#9CA3AF] hover:text-[#171717] hover:bg-[#F3F4F6] rounded-lg transition-all"
                            title="Download"
                          >
                            <Download className="h-4 w-4" />
                          </a>
                        )}
                        <Link
                          href={`/influencers/produce/${production.id}`}
                          className="p-1.5 text-[#9CA3AF] hover:text-[#171717] hover:bg-[#F3F4F6] rounded-lg transition-all"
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
      </div>

      {/* Error Summary */}
      {failedCount > 0 && (
        <div className="mt-6 bg-red-50 border border-red-200 rounded-xl p-4">
          <div className="flex items-start gap-3">
            <AlertCircle className="h-5 w-5 text-red-600 flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-medium text-red-800">
                {failedCount} production{failedCount !== 1 ? 's' : ''} failed
              </p>
              <p className="text-sm text-red-700 mt-1">
                You can retry failed productions individually or check their error messages for more
                details.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
