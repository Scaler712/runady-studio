'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  Workflow,
  Plug,
  ArrowRight,
  Loader2,
  ExternalLink,
  Unlink,
  Plus,
  LinkIcon,
  GitBranch,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface WorkflowItem {
  id: string;
  name: string;
  description: string | null;
  nodes: unknown[];
  campaign_id: string | null;
  updated_at: string;
  created_at: string;
}

interface CampaignWorkflowsTabProps {
  campaignId: string;
  onWorkflowCountChange?: (count: number) => void;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function CampaignWorkflowsTab({
  campaignId,
  onWorkflowCountChange,
}: CampaignWorkflowsTabProps) {
  const router = useRouter();
  const [linked, setLinked] = useState<WorkflowItem[]>([]);
  const [unlinked, setUnlinked] = useState<WorkflowItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAttachDialog, setShowAttachDialog] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // -----------------------------------------------------------------------
  // Load workflows
  // -----------------------------------------------------------------------

  const loadWorkflows = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/campaigns/${campaignId}/workflows`);
      if (res.ok) {
        const data = await res.json();
        setLinked(data.linked ?? []);
        setUnlinked(data.unlinked ?? []);
        onWorkflowCountChange?.(data.linked?.length ?? 0);
      }
    } catch {
      toast.error('Failed to load workflows');
    } finally {
      setLoading(false);
    }
  }, [campaignId, onWorkflowCountChange]);

  useEffect(() => {
    loadWorkflows();
  }, [loadWorkflows]);

  // -----------------------------------------------------------------------
  // Link / Unlink
  // -----------------------------------------------------------------------

  const handleLink = async (workflowId: string) => {
    setActionLoading(workflowId);
    try {
      const res = await fetch(`/api/campaigns/${campaignId}/workflows`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workflow_id: workflowId }),
      });
      if (res.ok) {
        toast.success('Workflow linked to campaign');
        loadWorkflows();
        setShowAttachDialog(false);
      } else {
        const data = await res.json();
        toast.error(data.error || 'Failed to link workflow');
      }
    } catch {
      toast.error('Failed to link workflow');
    } finally {
      setActionLoading(null);
    }
  };

  const handleUnlink = async (workflowId: string) => {
    setActionLoading(workflowId);
    try {
      const res = await fetch(`/api/campaigns/${campaignId}/workflows`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workflow_id: workflowId }),
      });
      if (res.ok) {
        toast.success('Workflow unlinked from campaign');
        loadWorkflows();
      } else {
        toast.error('Failed to unlink workflow');
      }
    } catch {
      toast.error('Failed to unlink workflow');
    } finally {
      setActionLoading(null);
    }
  };

  // -----------------------------------------------------------------------
  // Render
  // -----------------------------------------------------------------------

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="h-6 w-6 animate-spin text-[#9CA3AF]" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-5" style={{ boxShadow: 'var(--shadow-card)' }}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-[#C15F3C]/10 rounded-xl">
              <Workflow className="h-5 w-5 text-[#C15F3C]" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-[#171717]">
                Campaign Workflows
              </h3>
              <p className="text-xs text-[#6B7280]">
                {linked.length > 0
                  ? `${linked.length} workflow${linked.length !== 1 ? 's' : ''} connected`
                  : 'Connect workflows to automate your content pipeline'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowAttachDialog(!showAttachDialog)}
              className="text-xs rounded-xl"
            >
              <LinkIcon className="h-3.5 w-3.5 mr-1.5" />
              Attach Existing
            </Button>
            <Button
              size="sm"
              onClick={() =>
                router.push(`/workflows/new?campaign_id=${campaignId}`)
              }
              className="bg-[#171717] text-white hover:bg-[#171717]/90 text-xs rounded-xl"
            >
              <Plus className="h-3.5 w-3.5 mr-1.5" />
              Create Workflow
            </Button>
          </div>
        </div>
      </div>

      {/* Attach Existing Dialog */}
      {showAttachDialog && (
        <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] overflow-hidden" style={{ boxShadow: 'var(--shadow-card)' }}>
          <div className="px-5 py-3 border-b border-[rgba(34,42,53,0.04)] flex items-center justify-between">
            <span className="text-xs font-medium text-[#171717]">
              Attach Existing Workflow
            </span>
            <button
              onClick={() => setShowAttachDialog(false)}
              className="text-xs text-[#6B7280] hover:text-[#171717]"
            >
              Cancel
            </button>
          </div>
          {unlinked.length === 0 ? (
            <div className="p-6 text-center">
              <p className="text-xs text-[#6B7280]">
                No unlinked workflows available. Create a new workflow instead.
              </p>
            </div>
          ) : (
            <div className="max-h-64 overflow-y-auto">
              {unlinked.map((wf, idx) => (
                <div
                  key={wf.id}
                  className={`px-5 py-3 flex items-center gap-3 hover:bg-[#F9FAFB] ${
                    idx < unlinked.length - 1
                      ? 'border-b border-[rgba(34,42,53,0.04)]'
                      : ''
                  }`}
                >
                  <GitBranch className="h-4 w-4 text-[#9CA3AF] flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <span className="text-sm font-medium text-[#171717] truncate block">
                      {wf.name}
                    </span>
                    {wf.description && (
                      <p className="text-[11px] text-[#9CA3AF] truncate">
                        {wf.description}
                      </p>
                    )}
                    <span className="text-[10px] text-[#D1D5DB]">
                      {Array.isArray(wf.nodes) ? wf.nodes.length : 0} nodes ·
                      Updated{' '}
                      {new Date(wf.updated_at).toLocaleDateString()}
                    </span>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleLink(wf.id)}
                    disabled={actionLoading === wf.id}
                    className="h-7 text-xs rounded-xl"
                  >
                    {actionLoading === wf.id ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <>
                        <LinkIcon className="h-3 w-3 mr-1" /> Link
                      </>
                    )}
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Linked Workflows List */}
      {linked.length > 0 ? (
        <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] overflow-hidden" style={{ boxShadow: 'var(--shadow-card)' }}>
          <div className="px-5 py-3 border-b border-[rgba(34,42,53,0.04)]">
            <span className="text-xs font-medium text-[#9CA3AF]">
              {linked.length} linked workflow
              {linked.length !== 1 ? 's' : ''}
            </span>
          </div>
          {linked.map((wf, idx) => (
            <div
              key={wf.id}
              className={`px-5 py-4 flex items-center gap-4 hover:bg-[#F9FAFB] ${
                idx < linked.length - 1
                  ? 'border-b border-[rgba(34,42,53,0.04)]'
                  : ''
              }`}
            >
              <div className="p-2 bg-[#C15F3C]/10 rounded-lg flex-shrink-0">
                <Workflow className="h-4 w-4 text-[#C15F3C]" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-[#171717] truncate">
                    {wf.name}
                  </span>
                </div>
                {wf.description && (
                  <p className="text-xs text-[#6B7280] mt-0.5 truncate">
                    {wf.description}
                  </p>
                )}
                <div className="flex items-center gap-2 mt-1">
                  <span className="text-[10px] text-[#9CA3AF] px-1.5 py-0.5 bg-[#F9FAFB] rounded">
                    {Array.isArray(wf.nodes) ? wf.nodes.length : 0} nodes
                  </span>
                  <span className="text-[10px] text-[#D1D5DB]">
                    Updated{' '}
                    {new Date(wf.updated_at).toLocaleDateString()}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => router.push(`/workflows/${wf.id}`)}
                  className="h-8 text-xs text-[#6B7280] hover:text-[#171717]"
                >
                  <ExternalLink className="h-3.5 w-3.5 mr-1" />
                  Open Editor
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => handleUnlink(wf.id)}
                  disabled={actionLoading === wf.id}
                  className="h-8 text-xs text-red-500 hover:text-red-700 hover:bg-red-50"
                >
                  {actionLoading === wf.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <>
                      <Unlink className="h-3.5 w-3.5 mr-1" />
                      Unlink
                    </>
                  )}
                </Button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        /* Empty State */
        <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-10 text-center" style={{ boxShadow: 'var(--shadow-card)' }}>
          <div className="inline-flex items-center justify-center w-16 h-16 bg-[#F9FAFB] rounded-2xl mb-4">
            <Plug className="h-8 w-8 text-[#D1D5DB]" />
          </div>
          <h4 className="text-sm font-semibold text-[#171717] mb-1">
            No workflows connected
          </h4>
          <p className="text-xs text-[#6B7280] max-w-sm mx-auto mb-6">
            Connect workflows to automate your campaign&apos;s content pipeline
            — from script generation to video production and posting. Workflows
            run on your schedule and use your campaign&apos;s brand context
            automatically.
          </p>

          {/* How it works */}
          <div className="bg-[#F9FAFB] rounded-xl p-4 max-w-md mx-auto mb-6">
            <p className="text-[10px] font-medium text-[#9CA3AF] uppercase tracking-widest mb-3">
              How it works
            </p>
            <div className="flex items-center justify-center gap-2 text-xs text-[#6B7280]">
              <span className="px-2 py-1 bg-white rounded-lg border border-[rgba(34,42,53,0.06)]">
                Generate Scripts
              </span>
              <ArrowRight className="h-3 w-3 text-[#D1D5DB]" />
              <span className="px-2 py-1 bg-white rounded-lg border border-[rgba(34,42,53,0.06)]">
                Review &amp; Approve
              </span>
              <ArrowRight className="h-3 w-3 text-[#D1D5DB]" />
              <span className="px-2 py-1 bg-white rounded-lg border border-[rgba(34,42,53,0.06)]">
                Produce Videos
              </span>
              <ArrowRight className="h-3 w-3 text-[#D1D5DB]" />
              <span className="px-2 py-1 bg-white rounded-lg border border-[rgba(34,42,53,0.06)]">
                Auto-Post
              </span>
            </div>
          </div>

          <div className="flex items-center justify-center gap-3">
            <Button
              variant="outline"
              onClick={() => setShowAttachDialog(true)}
              className="rounded-xl"
            >
              <LinkIcon className="h-4 w-4 mr-2" />
              Attach Existing
            </Button>
            <Button
              onClick={() =>
                router.push(`/workflows/new?campaign_id=${campaignId}`)
              }
              className="bg-[#171717] text-white rounded-xl hover:bg-[#171717]/90"
            >
              <Plus className="h-4 w-4 mr-2" />
              Create Workflow
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
