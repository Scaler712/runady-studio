'use client';

import { useState, useEffect, useMemo } from 'react';
import { X, Check, AlertTriangle, Clock, ChevronDown, ChevronRight, SkipForward, Loader2, PlayCircle, Image as ImageIcon, Video } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useWorkflowStore } from '@/lib/workflows/store';
import { getWorkflowRuns, getWorkflowRunNodes, type WorkflowRun, type WorkflowRunNode } from '@/lib/supabase/workflows';

type StatusFilter = 'all' | 'completed' | 'failed';

const PAGE_SIZE = 50;

interface WorkflowRunHistoryProps {
  onClose: () => void;
  onRerun?: () => void;
}

function formatDuration(ms?: number): string {
  if (!ms) return '-';
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60_000) return `${(ms / 1000).toFixed(1)}s`;
  return `${Math.floor(ms / 60_000)}m ${Math.round((ms % 60_000) / 1000)}s`;
}

function formatTime(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffMin = Math.floor(diffMs / 60_000);
  const diffHour = Math.floor(diffMs / 3_600_000);
  const diffDay = Math.floor(diffMs / 86_400_000);

  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  if (diffHour < 24) return `${diffHour}h ago`;
  if (diffDay < 7) return `${diffDay}d ago`;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function StatusIcon({ status }: { status: string }) {
  switch (status) {
    case 'completed':
      return <div className="w-4 h-4 rounded-full bg-green-500 flex items-center justify-center"><Check className="h-2.5 w-2.5 text-white" /></div>;
    case 'failed':
      return <div className="w-4 h-4 rounded-full bg-red-500 flex items-center justify-center"><X className="h-2.5 w-2.5 text-white" /></div>;
    case 'running':
      return <div className="w-4 h-4 rounded-full bg-blue-500 flex items-center justify-center"><Loader2 className="h-2.5 w-2.5 text-white animate-spin" /></div>;
    case 'skipped':
      return <div className="w-4 h-4 rounded-full bg-gray-400 flex items-center justify-center"><SkipForward className="h-2.5 w-2.5 text-white" /></div>;
    default:
      return <div className="w-4 h-4 rounded-full bg-gray-300 flex items-center justify-center"><Clock className="h-2.5 w-2.5 text-white" /></div>;
  }
}

/** Extract media URLs from node output_summary */
function extractMediaUrls(summary?: Record<string, unknown>): { url: string; type: 'image' | 'video' }[] {
  if (!summary) return [];
  const urls: { url: string; type: 'image' | 'video' }[] = [];

  const checkUrl = (val: unknown) => {
    if (typeof val !== 'string' || !val.startsWith('http')) return;
    const lower = val.toLowerCase();
    if (lower.match(/\.(jpg|jpeg|png|webp|gif)/) || lower.includes('/image')) {
      urls.push({ url: val, type: 'image' });
    } else if (lower.match(/\.(mp4|webm|mov)/) || lower.includes('/video')) {
      urls.push({ url: val, type: 'video' });
    }
  };

  if (summary.url) checkUrl(summary.url);
  if (summary.imageUrl) checkUrl(summary.imageUrl);
  if (summary.videoUrl) checkUrl(summary.videoUrl);
  if (Array.isArray(summary.urls)) {
    for (const u of summary.urls) checkUrl(u);
  }

  return urls.slice(0, 3); // Max 3 thumbnails
}

/** Timeline bar showing relative execution time per node */
function ExecutionTimeline({ nodes }: { nodes: WorkflowRunNode[] }) {
  const execNodes = nodes.filter((n) => n.duration_ms && n.duration_ms > 0);
  if (execNodes.length === 0) return null;
  const totalMs = execNodes.reduce((sum, n) => sum + (n.duration_ms || 0), 0);
  if (totalMs === 0) return null;

  const STATUS_COLORS: Record<string, string> = {
    completed: 'bg-green-400',
    failed: 'bg-red-400',
    skipped: 'bg-gray-300',
    running: 'bg-blue-400',
  };

  return (
    <div className="mt-2 mb-1">
      <div className="flex h-1.5 rounded-full overflow-hidden bg-gray-100">
        {execNodes.map((node) => {
          const pct = Math.max(2, ((node.duration_ms || 0) / totalMs) * 100);
          return (
            <div
              key={node.id}
              className={cn('transition-all', STATUS_COLORS[node.status] || 'bg-gray-300')}
              style={{ width: `${pct}%` }}
              title={`${node.node_label}: ${formatDuration(node.duration_ms)}`}
            />
          );
        })}
      </div>
      <div className="flex justify-between mt-0.5">
        <span className="text-[9px] text-gray-400">{execNodes.length} nodes</span>
        <span className="text-[9px] text-gray-400">{formatDuration(totalMs)}</span>
      </div>
    </div>
  );
}

export function WorkflowRunHistory({ onClose, onRerun }: WorkflowRunHistoryProps) {
  const workflowId = useWorkflowStore((s) => s.workflowId);
  const [runs, setRuns] = useState<WorkflowRun[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [expandedRunId, setExpandedRunId] = useState<string | null>(null);
  const [runNodes, setRunNodes] = useState<Record<string, WorkflowRunNode[]>>({});
  const [loadingNodes, setLoadingNodes] = useState<string | null>(null);
  const [filter, setFilter] = useState<StatusFilter>('all');

  // Fetch runs on mount
  useEffect(() => {
    if (!workflowId) {
      setLoading(false);
      return;
    }
    getWorkflowRuns(workflowId, PAGE_SIZE).then((data) => {
      setRuns(data);
      setHasMore(data.length >= PAGE_SIZE);
      setLoading(false);
    });
  }, [workflowId]);

  // Load more runs
  const loadMore = async () => {
    if (!workflowId || loadingMore) return;
    setLoadingMore(true);
    const offset = runs.length;
    const moreRuns = await getWorkflowRuns(workflowId, PAGE_SIZE, offset);
    setRuns((prev) => [...prev, ...moreRuns]);
    setHasMore(moreRuns.length >= PAGE_SIZE);
    setLoadingMore(false);
  };

  // Fetch node details when a run is expanded
  const toggleExpand = async (runId: string) => {
    if (expandedRunId === runId) {
      setExpandedRunId(null);
      return;
    }
    setExpandedRunId(runId);
    if (!runNodes[runId]) {
      setLoadingNodes(runId);
      const nodes = await getWorkflowRunNodes(runId);
      setRunNodes((prev) => ({ ...prev, [runId]: nodes }));
      setLoadingNodes(null);
    }
  };

  // Filter runs
  const filteredRuns = useMemo(() => {
    if (filter === 'all') return runs;
    return runs.filter((r) => r.status === filter);
  }, [runs, filter]);

  // Tab counts
  const counts = useMemo(() => ({
    all: runs.length,
    completed: runs.filter((r) => r.status === 'completed').length,
    failed: runs.filter((r) => r.status === 'failed').length,
  }), [runs]);

  return (
    <div className="absolute top-12 right-0 z-50 w-[400px] max-h-[560px] bg-[#1e1e1e] border border-[#333] rounded-xl shadow-2xl flex flex-col overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
        <div className="flex items-center gap-2">
          <Clock className="h-4 w-4 text-gray-500" />
          <span className="text-sm font-medium text-gray-900">Run History</span>
          {runs.length > 0 && (
            <span className="text-[10px] text-gray-400 bg-gray-100 rounded-full px-1.5 py-0.5">
              {runs.length}
            </span>
          )}
        </div>
        <button
          onClick={onClose}
          className="text-gray-400 hover:text-gray-600 transition-colors"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Filter tabs */}
      {runs.length > 0 && (
        <div className="flex items-center gap-1 px-4 py-2 border-b border-gray-50">
          {(['all', 'completed', 'failed'] as StatusFilter[]).map((tab) => (
            <button
              key={tab}
              onClick={() => setFilter(tab)}
              className={cn(
                'text-[11px] font-medium px-2.5 py-1 rounded-md transition-colors capitalize',
                filter === tab
                  ? 'bg-gray-900 text-white'
                  : 'text-gray-500 hover:bg-gray-100'
              )}
            >
              {tab === 'all' ? 'All' : tab}
              <span className="ml-1 text-[10px] opacity-60">{counts[tab]}</span>
            </button>
          ))}
        </div>
      )}

      {/* Content */}
      <div className="flex-1 overflow-y-auto">
        {loading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-5 w-5 text-gray-400 animate-spin" />
          </div>
        ) : !workflowId ? (
          <div className="px-4 py-8 text-center text-sm text-gray-400">
            Save your workflow first to see run history.
          </div>
        ) : filteredRuns.length === 0 ? (
          <div className="px-4 py-8 text-center text-sm text-gray-400">
            {filter === 'all'
              ? 'No runs yet. Click "Run All" to execute your workflow.'
              : `No ${filter} runs.`}
          </div>
        ) : (
          <div className="divide-y divide-gray-50">
            {filteredRuns.map((run) => (
              <div key={run.id}>
                {/* Run row */}
                <button
                  onClick={() => toggleExpand(run.id)}
                  className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-gray-50 transition-colors text-left"
                >
                  <StatusIcon status={run.status} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-medium text-gray-800">
                        {run.status === 'completed' ? 'Completed' : run.status === 'failed' ? 'Failed' : run.status}
                      </span>
                      <span className="text-[10px] text-gray-400">
                        {formatTime(run.started_at)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-[10px] text-gray-500 mt-0.5">
                      <span className="text-green-600">{run.completed_nodes} ✓</span>
                      {run.failed_nodes > 0 && <span className="text-red-500">{run.failed_nodes} ✗</span>}
                      {run.skipped_nodes > 0 && <span className="text-gray-400">{run.skipped_nodes} skipped</span>}
                      <span>· {formatDuration(run.duration_ms)}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {/* Re-run button */}
                    {onRerun && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onRerun();
                        }}
                        className="p-1 rounded-md hover:bg-green-50 text-gray-400 hover:text-green-600 transition-colors"
                        title="Re-run workflow"
                      >
                        <PlayCircle className="h-3.5 w-3.5" />
                      </button>
                    )}
                    {expandedRunId === run.id ? (
                      <ChevronDown className="h-3.5 w-3.5 text-gray-400" />
                    ) : (
                      <ChevronRight className="h-3.5 w-3.5 text-gray-400" />
                    )}
                  </div>
                </button>

                {/* Expanded node details */}
                {expandedRunId === run.id && (
                  <div className="bg-gray-50/60 border-t border-gray-100 px-4 py-2">
                    {loadingNodes === run.id ? (
                      <div className="flex items-center justify-center py-3">
                        <Loader2 className="h-4 w-4 text-gray-400 animate-spin" />
                      </div>
                    ) : (runNodes[run.id] || []).length === 0 ? (
                      <div className="text-[11px] text-gray-400 py-2">No node details available</div>
                    ) : (
                      <div className="space-y-1.5">
                        {/* Timeline bar */}
                        <ExecutionTimeline nodes={runNodes[run.id] || []} />

                        {(runNodes[run.id] || []).map((node) => {
                          const mediaUrls = extractMediaUrls(node.output_summary);
                          return (
                            <div key={node.id} className="space-y-1">
                              <div className="flex items-center gap-2">
                                <StatusIcon status={node.status} />
                                <span className="text-[11px] font-medium text-gray-700 truncate flex-1 min-w-0">
                                  {node.node_label}
                                </span>
                                {node.retry_count > 0 && (
                                  <span className="text-[9px] text-amber-600 bg-amber-50 rounded px-1">
                                    {node.retry_count} retry
                                  </span>
                                )}
                                <span className="text-[10px] text-gray-400 shrink-0">
                                  {formatDuration(node.duration_ms)}
                                </span>
                              </div>
                              {/* Media thumbnails */}
                              {mediaUrls.length > 0 && (
                                <div className="flex gap-1.5 ml-6">
                                  {mediaUrls.map((media, i) => (
                                    <a
                                      key={i}
                                      href={media.url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="relative w-10 h-10 rounded-md overflow-hidden border border-[#333] bg-gray-100 hover:ring-2 hover:ring-blue-300 transition-all shrink-0"
                                    >
                                      {media.type === 'image' ? (
                                        // eslint-disable-next-line @next/next/no-img-element
                                        <img src={media.url} alt="" loading="lazy" className="w-full h-full object-cover" />
                                      ) : (
                                        <div className="w-full h-full flex items-center justify-center bg-gray-200">
                                          <Video className="h-3.5 w-3.5 text-gray-500" />
                                        </div>
                                      )}
                                      <div className="absolute bottom-0 right-0 p-0.5">
                                        {media.type === 'image' ? (
                                          <ImageIcon className="h-2 w-2 text-white drop-shadow" />
                                        ) : (
                                          <Video className="h-2 w-2 text-white drop-shadow" />
                                        )}
                                      </div>
                                    </a>
                                  ))}
                                </div>
                              )}
                              {/* Node error */}
                              {node.error && (
                                <div className="ml-6 rounded bg-red-50 border border-red-100 px-2 py-1 flex items-start gap-1.5">
                                  <AlertTriangle className="h-2.5 w-2.5 text-red-500 shrink-0 mt-0.5" />
                                  <span className="text-[9px] text-red-700 line-clamp-2">{node.error}</span>
                                </div>
                              )}
                            </div>
                          );
                        })}
                        {run.error && (
                          <div className="mt-1.5 rounded bg-red-50 border border-red-100 px-2 py-1.5 flex items-start gap-1.5">
                            <AlertTriangle className="h-3 w-3 text-red-500 shrink-0 mt-0.5" />
                            <span className="text-[10px] text-red-700 line-clamp-2">{run.error}</span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Load more */}
        {hasMore && (
          <div className="px-4 py-2 border-t border-gray-50">
            <button
              onClick={loadMore}
              disabled={loadingMore}
              className="w-full text-[11px] text-gray-500 hover:text-gray-700 font-medium py-1.5 rounded-md hover:bg-gray-50 transition-colors flex items-center justify-center gap-1.5"
            >
              {loadingMore ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                'Load more runs'
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
