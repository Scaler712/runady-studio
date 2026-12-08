'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ListOrdered,
  Play,
  Pause,
  Trash2,
  Clock,
  ChevronUp,
  ChevronDown,
  AlertCircle,
  Loader2,
  Video,
  Zap,
  Calendar,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useWorkspace } from '@/context/workspace-context';
import {
  getUserQueue,
  getProductionsInProgress,
  removeFromQueue,
  updateQueuePriority,
  updateProductionStatus,
  type ProductionQueueWithProduction,
  type InfluencerProduction,
  PRODUCTION_STATUS_INFO,
  VIDEO_PROVIDER_INFO,
} from '@/lib/supabase/productions';

export default function QueuePage() {
  const { user } = useAuth();
  const { workspaceId } = useWorkspace();
  const [queueItems, setQueueItems] = useState<ProductionQueueWithProduction[]>([]);
  const [activeProductions, setActiveProductions] = useState<InfluencerProduction[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    if (user && workspaceId) {
      loadData();
    }
  }, [user, workspaceId]);

  const loadData = async () => {
    if (!user || !workspaceId) return;
    setIsLoading(true);

    try {
      const [queueData, productionsData] = await Promise.all([
        getUserQueue(workspaceId),
        getProductionsInProgress(workspaceId),
      ]);

      setQueueItems(queueData);
      setActiveProductions(productionsData);
    } catch (error) {
      console.error('Error loading queue data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleRemoveFromQueue = async (productionId: string) => {
    setActionLoading(productionId);
    await removeFromQueue(productionId, workspaceId!);
    await loadData();
    setActionLoading(null);
  };

  const handleCancelProduction = async (productionId: string) => {
    setActionLoading(productionId);
    await updateProductionStatus(productionId, 'cancelled');
    await loadData();
    setActionLoading(null);
  };

  const handleUpdatePriority = async (queueId: string, priority: number) => {
    setActionLoading(queueId);
    await updateQueuePriority(queueId, priority);
    await loadData();
    setActionLoading(null);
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

  const formatTime = (date: string | null): string => {
    if (!date) return '-';
    return new Date(date).toLocaleTimeString();
  };

  const estimateTotalTime = (): string => {
    // Rough estimate: 2-5 minutes per production
    const pendingCount = activeProductions.filter(
      (p) => !['completed', 'failed', 'cancelled'].includes(p.status)
    ).length;
    if (pendingCount === 0) return 'Queue empty';
    const minMinutes = pendingCount * 2;
    const maxMinutes = pendingCount * 5;
    return `~${minMinutes}-${maxMinutes} min remaining`;
  };

  return (
    <div className="max-w-5xl mx-auto px-6 py-12">
      {/* Header */}
      <div className="flex items-center justify-between mb-10">
        <div className="flex items-center gap-4">
          <Link
            href="/influencers/produce"
            className="p-2 rounded-lg hover:bg-[#F3F4F6] transition-all"
          >
            <ArrowLeft className="h-5 w-5 text-[#374151]" />
          </Link>
          <div>
            <h1 className="text-2xl font-semibold text-[#171717] tracking-tight">
              Production Queue
            </h1>
            <p className="text-[#374151] mt-1">Manage and prioritize your video production queue</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setIsPaused(!isPaused)}
            className={`px-4 py-2.5 rounded-xl text-sm font-medium flex items-center gap-2 transition-all ${
              isPaused
                ? 'bg-amber-100 text-amber-700 hover:bg-amber-200'
                : 'bg-[#F3F4F6] text-[#374151] hover:bg-[#F3F4F6]'
            }`}
          >
            {isPaused ? (
              <>
                <Play className="h-4 w-4" />
                Resume Queue
              </>
            ) : (
              <>
                <Pause className="h-4 w-4" />
                Pause Queue
              </>
            )}
          </button>
          <Link
            href="/influencers/produce/new"
            className="px-5 py-2.5 bg-[#171717] hover:bg-[#2a2a2a] text-white text-sm font-medium rounded-xl transition-all flex items-center gap-2"
          >
            <Zap className="h-4 w-4" />
            Add to Queue
          </Link>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-4 gap-4 mb-8">
        <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-100 flex items-center justify-center">
              <ListOrdered className="h-5 w-5 text-blue-600" />
            </div>
            <div>
              <p className="text-2xl font-semibold text-[#171717]">
                {queueItems.length}
              </p>
              <p className="text-sm text-[#374151]">In Queue</p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#F3F4F6] flex items-center justify-center">
              <Video className="h-5 w-5 text-[#374151]" />
            </div>
            <div>
              <p className="text-2xl font-semibold text-[#171717]">
                {activeProductions.filter((p) =>
                  ['generating_audio', 'generating_video', 'post_processing'].includes(p.status)
                ).length}
              </p>
              <p className="text-sm text-[#374151]">Processing</p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-100 flex items-center justify-center">
              <Clock className="h-5 w-5 text-amber-600" />
            </div>
            <div>
              <p className="text-2xl font-semibold text-[#171717]">
                {activeProductions.filter((p) => ['draft', 'queued'].includes(p.status)).length}
              </p>
              <p className="text-sm text-[#374151]">Waiting</p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-green-100 flex items-center justify-center">
              <Calendar className="h-5 w-5 text-green-600" />
            </div>
            <div>
              <p className="text-lg font-semibold text-[#171717]">{estimateTotalTime()}</p>
              <p className="text-sm text-[#374151]">Est. Time</p>
            </div>
          </div>
        </div>
      </div>

      {/* Loading */}
      {isLoading && (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-[#9CA3AF]" />
        </div>
      )}

      {/* Queue Paused Notice */}
      {!isLoading && isPaused && activeProductions.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 mb-6 flex items-center gap-3">
          <AlertCircle className="h-5 w-5 text-amber-600 flex-shrink-0" />
          <div>
            <p className="text-sm font-medium text-amber-800">Queue Paused</p>
            <p className="text-sm text-amber-700">
              New productions will not start until you resume the queue. Currently processing
              items will complete.
            </p>
          </div>
        </div>
      )}

      {/* Empty State */}
      {!isLoading && activeProductions.length === 0 && queueItems.length === 0 && (
        <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-12 text-center">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-[#F3F4F6] flex items-center justify-center">
            <ListOrdered className="h-8 w-8 text-[#374151]" />
          </div>
          <h3 className="text-lg font-semibold text-[#171717] mb-2">Queue is Empty</h3>
          <p className="text-[#374151] mb-6 max-w-md mx-auto">
            No productions are currently queued. Start a new production to add it to the queue.
          </p>
          <Link
            href="/influencers/produce/new"
            className="inline-flex items-center gap-2 px-5 py-3 bg-[#171717] hover:bg-[#2a2a2a] text-white text-sm font-medium rounded-xl transition-all"
          >
            <Zap className="h-4 w-4" />
            Start New Production
          </Link>
        </div>
      )}

      {/* Active Productions List */}
      {!isLoading && activeProductions.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-lg font-semibold text-[#171717] mb-4">Active Productions</h2>
          {activeProductions.map((production, index) => {
            const statusInfo = PRODUCTION_STATUS_INFO[production.status];
            const progress = getProgressPercentage(production);
            const isProcessing = ['generating_audio', 'generating_video', 'post_processing'].includes(
              production.status
            );

            return (
              <div
                key={production.id}
                className="bg-white rounded-xl border border-[rgba(34,42,53,0.06)] p-4 hover:border-[rgba(34,42,53,0.12)] transition-all"
              >
                <div className="flex items-center gap-4">
                  {/* Position */}
                  <div className="flex flex-col items-center gap-1">
                    <button
                      disabled={index === 0 || isProcessing}
                      className="p-1 text-[#9CA3AF] hover:text-[#171717] disabled:opacity-30 disabled:cursor-not-allowed"
                    >
                      <ChevronUp className="h-4 w-4" />
                    </button>
                    <span className="text-sm font-medium text-[#374151] w-6 text-center">
                      {index + 1}
                    </span>
                    <button
                      disabled={index === activeProductions.length - 1 || isProcessing}
                      className="p-1 text-[#9CA3AF] hover:text-[#171717] disabled:opacity-30 disabled:cursor-not-allowed"
                    >
                      <ChevronDown className="h-4 w-4" />
                    </button>
                  </div>

                  {/* Main Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-3 mb-2">
                      <Link
                        href={`/influencers/produce/${production.id}`}
                        className="font-medium text-[#171717] hover:text-[#374151] transition-colors"
                      >
                        {production.title || `Production #${production.id.slice(0, 8)}`}
                      </Link>
                      <span
                        className={`px-2 py-0.5 rounded text-xs font-medium ${getStatusColor(production.status)} ${getStatusTextColor(production.status)}`}
                      >
                        {statusInfo.name}
                      </span>
                    </div>

                    <div className="flex items-center gap-4 text-xs text-[#374151]">
                      <span>{production.video_provider ? VIDEO_PROVIDER_INFO[production.video_provider].name : '-'}</span>
                      <span>{production.aspect_ratio}</span>
                      <span>{production.resolution}</span>
                      {production.started_at && (
                        <span>Started: {formatTime(production.started_at)}</span>
                      )}
                    </div>

                    {/* Progress Bar */}
                    {isProcessing && (
                      <div className="mt-3">
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="text-[#374151]">
                            {statusInfo.description}
                          </span>
                          <span className="text-[#171717] font-medium">{progress}%</span>
                        </div>
                        <div className="relative h-2 bg-[#F3F4F6] rounded-full overflow-hidden">
                          <div
                            className="absolute inset-y-0 left-0 bg-[#F9FAFB]0 rounded-full transition-all duration-500"
                            style={{ width: `${progress}%` }}
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-1">
                    {!isProcessing && (
                      <button
                        onClick={() => handleCancelProduction(production.id)}
                        disabled={actionLoading === production.id}
                        className="p-2 text-[#9CA3AF] hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                        title="Cancel production"
                      >
                        {actionLoading === production.id ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Trash2 className="h-4 w-4" />
                        )}
                      </button>
                    )}
                    {isProcessing && (
                      <div className="p-2">
                        <Loader2 className="h-4 w-4 animate-spin text-[#374151]" />
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Queue Items */}
      {!isLoading && queueItems.length > 0 && (
        <div className="mt-8">
          <h2 className="text-lg font-semibold text-[#171717] mb-4">Queue Items</h2>
          <div className="space-y-3">
            {queueItems.map((item, index) => {
              const production = item.production;
              if (!production) return null;

              const statusInfo = PRODUCTION_STATUS_INFO[production.status];

              return (
                <div
                  key={item.id}
                  className="bg-white rounded-xl border border-[rgba(34,42,53,0.06)] p-4 hover:border-[rgba(34,42,53,0.12)] transition-all"
                >
                  <div className="flex items-center gap-4">
                    <span className="text-sm font-medium text-[#374151] w-6 text-center">
                      {item.position || index + 1}
                    </span>
                    <div className="flex-1">
                      <Link
                        href={`/influencers/produce/${production.id}`}
                        className="font-medium text-[#171717] hover:text-[#374151] transition-colors"
                      >
                        {production.title || `Production #${production.id.slice(0, 8)}`}
                      </Link>
                      <p className="text-xs text-[#374151] mt-0.5">
                        Priority: {item.priority}
                      </p>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded text-xs font-medium ${getStatusColor(production.status)} ${getStatusTextColor(production.status)}`}
                    >
                      {statusInfo.name}
                    </span>
                    <button
                      onClick={() => handleRemoveFromQueue(production.id)}
                      disabled={actionLoading === production.id}
                      className="p-2 text-[#9CA3AF] hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                      title="Remove from queue"
                    >
                      {actionLoading === production.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Trash2 className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Tips */}
      {!isLoading && (activeProductions.length > 0 || queueItems.length > 0) && (
        <div className="mt-8 bg-gradient-to-br from-[#F9FAFB] to-[#F3F4F6] rounded-2xl border border-[rgba(34,42,53,0.06)] p-6">
          <h3 className="font-semibold text-[#171717] mb-3">Queue Tips</h3>
          <ul className="text-sm text-[#374151] space-y-2">
            <li>
              <strong>Priority:</strong> Higher priority items process first. Use higher values for
              time-sensitive content.
            </li>
            <li>
              <strong>Reorder:</strong> Use the up/down arrows to manually adjust queue position.
            </li>
            <li>
              <strong>Pause:</strong> Pausing the queue prevents new items from starting but
              doesn't stop items already processing.
            </li>
          </ul>
        </div>
      )}
    </div>
  );
}
