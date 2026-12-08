'use client';

import { useState, useEffect } from 'react';
import { X, Clock, GitBranch, RotateCcw, Loader2, Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useWorkflowStore } from '@/lib/workflows/store';
import { getWorkflowVersions, getWorkflowVersion, type WorkflowVersion } from '@/lib/supabase/workflows';
import type { WorkflowNode, WorkflowEdge } from '@/lib/workflows/types';
import { toast } from 'sonner';

interface WorkflowVersionHistoryProps {
  onClose: () => void;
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
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

export function WorkflowVersionHistory({ onClose }: WorkflowVersionHistoryProps) {
  const workflowId = useWorkflowStore((s) => s.workflowId);
  const restoreVersion = useWorkflowStore((s) => s.restoreVersion);
  const [versions, setVersions] = useState<WorkflowVersion[]>([]);
  const [loading, setLoading] = useState(true);
  const [restoring, setRestoring] = useState<string | null>(null);

  useEffect(() => {
    if (!workflowId) {
      setLoading(false);
      return;
    }
    getWorkflowVersions(workflowId).then((data) => {
      setVersions(data);
      setLoading(false);
    });
  }, [workflowId]);

  const handleRestore = async (version: WorkflowVersion) => {
    setRestoring(version.id);
    try {
      const full = await getWorkflowVersion(version.id);
      if (!full) {
        toast.error('Failed to load version data');
        return;
      }

      // Apply the version's nodes and edges to the canvas
      restoreVersion(full.nodes as WorkflowNode[], full.edges as WorkflowEdge[]);
      toast.success(`Restored version ${version.version_number}`);
      onClose();
    } catch (err) {
      console.error('Failed to restore version:', err);
      toast.error('Failed to restore version');
    } finally {
      setRestoring(null);
    }
  };

  return (
    <div className="absolute top-12 right-0 z-50 w-[360px] max-h-[500px] bg-[#1e1e1e] border border-[#333] rounded-xl shadow-2xl flex flex-col overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
        <div className="flex items-center gap-2">
          <GitBranch className="h-4 w-4 text-gray-500" />
          <span className="text-sm font-medium text-gray-900">Versions</span>
          {versions.length > 0 && (
            <span className="text-[10px] text-gray-400 bg-gray-100 rounded-full px-1.5 py-0.5">
              {versions.length}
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

      {/* Content */}
      <div className="flex-1 overflow-y-auto">
        {loading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-5 w-5 text-gray-400 animate-spin" />
          </div>
        ) : !workflowId ? (
          <div className="px-4 py-8 text-center text-sm text-gray-400">
            Save your workflow first to see versions.
          </div>
        ) : versions.length === 0 ? (
          <div className="px-4 py-8 text-center text-sm text-gray-400">
            No versions yet. Versions are created automatically when you save.
          </div>
        ) : (
          <div className="divide-y divide-gray-50">
            {versions.map((version, idx) => (
              <div
                key={version.id}
                className="flex items-center gap-3 px-4 py-2.5 hover:bg-gray-50 transition-colors"
              >
                {/* Version indicator */}
                <div className="flex flex-col items-center shrink-0">
                  <div className={cn(
                    'w-2.5 h-2.5 rounded-full',
                    idx === 0 ? 'bg-green-500' : 'bg-gray-300'
                  )} />
                  {idx < versions.length - 1 && (
                    <div className="w-px h-full bg-gray-200 mt-1" />
                  )}
                </div>

                {/* Version info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-gray-800">
                      v{version.version_number}
                    </span>
                    {idx === 0 && (
                      <span className="text-[9px] text-green-600 bg-green-50 rounded px-1 font-medium">
                        Latest
                      </span>
                    )}
                    {version.name && (
                      <span className="text-[10px] text-gray-500 truncate">
                        {version.name}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-[10px] text-gray-500 mt-0.5">
                    <Clock className="h-2.5 w-2.5" />
                    <span>{formatTime(version.created_at)}</span>
                    <span className="text-gray-300">·</span>
                    <span>{(version.nodes as unknown[]).length} nodes</span>
                  </div>
                </div>

                {/* Restore button */}
                <button
                  onClick={() => handleRestore(version)}
                  disabled={restoring !== null}
                  className={cn(
                    'flex items-center gap-1 text-[10px] font-medium px-2 py-1 rounded-md transition-colors shrink-0',
                    restoring === version.id
                      ? 'bg-gray-100 text-gray-400'
                      : 'text-gray-500 hover:text-blue-600 hover:bg-blue-50'
                  )}
                >
                  {restoring === version.id ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <RotateCcw className="h-3 w-3" />
                  )}
                  <span>Restore</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
