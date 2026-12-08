'use client';

import { useState, useEffect, useCallback, useMemo, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import {
  Plus,
  GitBranch,
  MoreVertical,
  Copy,
  Trash2,
  Loader2,
  LayoutTemplate,
  Calendar,
  Pause,
  Play,
  CheckCircle2,
  XCircle,
  ChevronRight,
  Megaphone,
  Unlink,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useWorkspace } from '@/context/workspace-context';
import { UpgradeGate } from '@/components/upgrade-gate';
import {
  getWorkflows,
  deleteWorkflow,
  duplicateWorkflow,
  saveWorkflow,
  getWorkflowSchedules,
  getWorkflowRunStatsForUser,
  linkWorkflowToCampaign,
  unlinkWorkflowFromCampaign,
  type WorkflowListSchedule,
  type WorkflowRunStats,
} from '@/lib/supabase/workflows';
import { getCampaigns, type Campaign } from '@/lib/supabase/campaigns';
import { EmptyState } from '@/components/empty-state';
import type { Workflow } from '@/lib/supabase/types';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { toast } from 'sonner';

// ─── Format helpers ──────────────────────────────────────────
function formatRelativeDate(dateStr: string | null | undefined): string {
  if (!dateStr) return 'Never';
  const date = new Date(dateStr);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;

  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: date.getFullYear() !== now.getFullYear() ? 'numeric' : undefined,
  });
}

function formatScheduleLabel(schedule: WorkflowListSchedule): string {
  if (schedule.frequency === 'daily') {
    const time = schedule.run_times?.[0] || '09:00';
    const [h, m] = time.split(':').map(Number);
    const ampm = h >= 12 ? 'PM' : 'AM';
    const h12 = h % 12 || 12;
    const suffix = schedule.run_times.length > 1 ? ` +${schedule.run_times.length - 1}` : '';
    return `Daily ${h12}:${String(m).padStart(2, '0')} ${ampm}${suffix}`;
  }
  if (schedule.frequency === 'specific_days') {
    const dayLabels = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
    const days = (schedule.days_of_week || []).map((d) => dayLabels[d]).join(', ');
    return days;
  }
  if (schedule.frequency === 'interval') {
    const mins = schedule.interval_minutes || 60;
    if (mins < 60) return `Every ${mins}m`;
    if (mins === 60) return `Every hour`;
    return `Every ${Math.floor(mins / 60)}h${mins % 60 > 0 ? ` ${mins % 60}m` : ''}`;
  }
  return 'Manual';
}

// ─── Success Rate Bar ────────────────────────────────────────
function SuccessRateBar({ completed, total }: { completed: number; total: number }) {
  if (total === 0) {
    return <span className="text-[12px] text-[#D1D5DB]">No runs</span>;
  }
  const pct = Math.round((completed / total) * 100);
  const blocks = 10;
  const filledGreen = Math.round((completed / total) * blocks);
  const filledRed = Math.min(blocks - filledGreen, Math.round(((total - completed) / total) * blocks));

  return (
    <div className="flex items-center gap-2">
      <div className="flex gap-[2px]">
        {Array.from({ length: filledGreen }).map((_, i) => (
          <div key={`g${i}`} className="w-[5px] h-3.5 rounded-[1.5px] bg-emerald-500" />
        ))}
        {Array.from({ length: filledRed }).map((_, i) => (
          <div key={`r${i}`} className="w-[5px] h-3.5 rounded-[1.5px] bg-red-400" />
        ))}
        {Array.from({ length: blocks - filledGreen - filledRed }).map((_, i) => (
          <div key={`e${i}`} className="w-[5px] h-3.5 rounded-[1.5px] bg-[#E5E7EB]" />
        ))}
      </div>
      <span className="text-[12px] text-[#6B7280] font-medium tabular-nums">{pct}%</span>
    </div>
  );
}

// ─── Status Badge ────────────────────────────────────────────
function StatusBadge({ schedule, lastStatus }: { schedule?: WorkflowListSchedule; lastStatus?: string | null }) {
  if (schedule?.is_active) {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-medium">
        <span className="relative flex h-1.5 w-1.5">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
          <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-500" />
        </span>
        Active
      </span>
    );
  }

  if (schedule && !schedule.is_active) {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 text-[11px] font-medium">
        <Pause className="h-3 w-3" />
        Paused
      </span>
    );
  }

  if (lastStatus === 'completed') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F3F4F6] text-[#6B7280] text-[11px] font-medium">
        <CheckCircle2 className="h-3 w-3 text-emerald-500" />
        Completed
      </span>
    );
  }
  if (lastStatus === 'failed') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-red-50 text-red-600 text-[11px] font-medium">
        <XCircle className="h-3 w-3" />
        Failed
      </span>
    );
  }
  if (lastStatus === 'running') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-50 text-blue-600 text-[11px] font-medium">
        <Loader2 className="h-3 w-3 animate-spin" />
        Running
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F3F4F6] text-[#9CA3AF] text-[11px] font-medium">
      Idle
    </span>
  );
}

// ─── Page ─────────────────────────────────────────────────────
export default function WorkflowsPage() {
  const { user } = useAuth();
  const { workspaceId } = useWorkspace();
  const router = useRouter();
  const [workflows, setWorkflows] = useState<Workflow[]>([]);
  const [schedules, setSchedules] = useState<WorkflowListSchedule[]>([]);
  const [runStats, setRunStats] = useState<WorkflowRunStats[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const loadWorkflows = useCallback(async () => {
    // Fire as soon as a workspaceId is known (cached from localStorage on
    // first paint). Auth gate is enforced by Supabase RLS; no need to wait
    // for useAuth to resolve before starting queries.
    if (!workspaceId) return;
    setIsLoading(true);
    try {
      // Kick off workflows + schedules + campaigns in parallel.
      // Render the list as soon as workflows resolve; stats/campaigns fold in.
      const workflowsPromise = getWorkflows(workspaceId);
      const schedulesPromise = getWorkflowSchedules(workspaceId);
      const campaignsPromise = getCampaigns(workspaceId);

      const data = await workflowsPromise;
      setWorkflows(data ?? []);
      setIsLoading(false);

      const workflowIds = (data ?? []).map((w) => w.id);
      const [scheds, stats, campaignData] = await Promise.all([
        schedulesPromise,
        getWorkflowRunStatsForUser(workspaceId, workflowIds),
        campaignsPromise,
      ]);
      setSchedules(scheds);
      setRunStats(stats);
      setCampaigns(campaignData);
    } catch (err) {
      console.error('Failed to load workflows:', err);
      toast.error('Failed to load workflows. Please refresh.');
      setWorkflows([]);
      setIsLoading(false);
    }
  }, [workspaceId]);

  useEffect(() => {
    loadWorkflows();
  }, [loadWorkflows]);

  // Build lookup maps
  const scheduleMap = useMemo(
    () => new Map(schedules.map((s) => [s.workflow_id, s])),
    [schedules],
  );
  const statsMap = useMemo(
    () => new Map(runStats.map((s) => [s.workflow_id, s])),
    [runStats],
  );

  // Separate active & other
  const activeWorkflows = useMemo(
    () => workflows.filter((w) => scheduleMap.get(w.id)?.is_active),
    [workflows, scheduleMap],
  );
  const otherWorkflows = useMemo(
    () => workflows.filter((w) => !scheduleMap.get(w.id)?.is_active),
    [workflows, scheduleMap],
  );

  const handleCreate = () => router.push('/workflows/new');
  const handleOpen = (id: string) => router.push(`/workflows/${id}`);

  const handleDuplicate = async (id: string) => {
    if (!user) return;
    const result = await duplicateWorkflow(id, user.id);
    if (result) {
      toast.success('Workflow duplicated');
      loadWorkflows();
    } else {
      toast.error('Failed to duplicate workflow');
    }
  };

  const handleDelete = async (id: string) => {
    const ok = await deleteWorkflow(id);
    if (ok) {
      toast.success('Workflow deleted');
      setWorkflows((prev) => prev.filter((w) => w.id !== id));
    } else {
      toast.error('Failed to delete workflow');
    }
  };

  const [togglingSchedule, setTogglingSchedule] = useState<string | null>(null);

  const handleToggleSchedule = async (workflowId: string, activate: boolean) => {
    setTogglingSchedule(workflowId);
    try {
      const res = await fetch('/api/workflows/schedules', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workflowId, isActive: activate }),
      });
      const data = await res.json();
      if (data.schedule) {
        // Update local schedule state immediately
        setSchedules((prev) => prev.map((s) =>
          s.workflow_id === workflowId ? { ...s, is_active: data.schedule.is_active, next_run_at: data.schedule.next_run_at } : s
        ));
        toast.success(activate ? 'Schedule activated' : 'Schedule paused');
      } else {
        toast.error(data.error || 'Failed to update schedule');
      }
    } catch {
      toast.error('Failed to update schedule');
    } finally {
      setTogglingSchedule(null);
    }
  };

  const handleLinkCampaign = async (workflowId: string, campaignId: string) => {
    const ok = await linkWorkflowToCampaign(workflowId, campaignId);
    if (ok) {
      const campaign = campaigns.find((c) => c.id === campaignId);
      setWorkflows((prev) =>
        prev.map((w) =>
          w.id === workflowId
            ? { ...w, campaigns: campaign ? { id: campaign.id, name: campaign.name, color: campaign.color } : null } as typeof w
            : w,
        ),
      );
      toast.success('Workflow linked to campaign');
    } else {
      toast.error('Failed to link workflow to campaign');
    }
  };

  const handleUnlinkCampaign = async (workflowId: string) => {
    const ok = await unlinkWorkflowFromCampaign(workflowId);
    if (ok) {
      setWorkflows((prev) =>
        prev.map((w) =>
          w.id === workflowId ? { ...w, campaigns: null } as typeof w : w,
        ),
      );
      toast.success('Campaign removed from workflow');
    } else {
      toast.error('Failed to remove campaign from workflow');
    }
  };

  const getNodeCount = (workflow: Workflow): number => {
    const nodes = workflow.nodes as unknown[];
    return Array.isArray(nodes) ? nodes.length : 0;
  };

  // ─── Workflow Table Row ──────────────────────────────────────
  const WorkflowRow = ({ workflow }: { workflow: Workflow & { campaigns?: { id: string; name: string; color: string } | null } }) => {
    const schedule = scheduleMap.get(workflow.id);
    const stats = statsMap.get(workflow.id);
    const lastRunAt = stats?.last_run_at || schedule?.last_run_at;
    const campaign = workflow.campaigns;

    return (
      <tr
        className="group border-b border-[rgba(34,42,53,0.06)] last:border-0 hover:bg-[#F9FAFB] cursor-pointer transition-colors"
        onClick={() => handleOpen(workflow.id)}
      >
        {/* Workflow Name */}
        <td className="py-3.5 px-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="shrink-0 w-8 h-8 rounded-lg bg-[#F3F4F6] flex items-center justify-center">
              <GitBranch className="h-4 w-4 text-[#6B7280]" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <p className="text-[13px] font-medium text-[#171717] truncate max-w-[220px]">
                  {workflow.name}
                </p>
                {campaign && (
                  <span
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[9px] font-semibold rounded-full text-white shrink-0"
                    style={{ backgroundColor: campaign.color || '#9333EA' }}
                  >
                    {campaign.name}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-[#9CA3AF]">
                {getNodeCount(workflow)} nodes
              </p>
            </div>
          </div>
        </td>

        {/* Last Run */}
        <td className="py-3.5 px-4">
          <span className="text-[12px] text-[#6B7280]">
            {formatRelativeDate(lastRunAt)}
          </span>
        </td>

        {/* Schedule */}
        <td className="py-3.5 px-4">
          {schedule ? (
            <div className="flex items-center gap-1.5">
              <Calendar className="h-3 w-3 text-[#9CA3AF]" />
              <span className="text-[12px] text-[#6B7280]">
                {formatScheduleLabel(schedule)}
              </span>
            </div>
          ) : (
            <span className="text-[12px] text-[#D1D5DB]">—</span>
          )}
        </td>

        {/* Success Rate */}
        <td className="py-3.5 px-4">
          <SuccessRateBar
            completed={stats?.completed_runs || 0}
            total={stats?.total_runs || 0}
          />
        </td>

        {/* Status + Toggle */}
        <td className="py-3.5 px-4">
          <div className="flex items-center gap-2">
            <StatusBadge schedule={schedule} lastStatus={stats?.last_status} />
            {schedule && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handleToggleSchedule(workflow.id, !schedule.is_active);
                }}
                disabled={togglingSchedule === workflow.id}
                className={`
                  shrink-0 h-7 w-7 rounded-lg flex items-center justify-center transition-all
                  ${togglingSchedule === workflow.id
                    ? 'opacity-50 cursor-not-allowed'
                    : schedule.is_active
                      ? 'bg-[#F3F4F6] hover:bg-red-50 text-[#9CA3AF] hover:text-red-500'
                      : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-600'
                  }
                `}
                title={schedule.is_active ? 'Pause schedule' : 'Activate schedule'}
              >
                {togglingSchedule === workflow.id ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : schedule.is_active ? (
                  <Pause className="h-3.5 w-3.5" />
                ) : (
                  <Play className="h-3.5 w-3.5" />
                )}
              </button>
            )}
          </div>
        </td>

        {/* Actions */}
        <td className="py-3.5 px-4 text-right">
          <div className="flex items-center justify-end gap-1">
            <DropdownMenu>
              <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 w-7 p-0 opacity-0 group-hover:opacity-100 transition-opacity"
                >
                  <MoreVertical className="h-3.5 w-3.5 text-[#9CA3AF]" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {schedule && (
                  <DropdownMenuItem
                    onClick={(e) => {
                      e.stopPropagation();
                      handleToggleSchedule(workflow.id, !schedule.is_active);
                    }}
                  >
                    {schedule.is_active ? (
                      <><Pause className="h-4 w-4 mr-2" /> Pause Schedule</>
                    ) : (
                      <><Play className="h-4 w-4 mr-2" /> Activate Schedule</>
                    )}
                  </DropdownMenuItem>
                )}
                {campaigns.length > 0 && (
                  <DropdownMenuSub>
                    <DropdownMenuSubTrigger onClick={(e) => e.stopPropagation()}>
                      <Megaphone className="h-4 w-4 mr-2" /> Campaign
                    </DropdownMenuSubTrigger>
                    <DropdownMenuSubContent>
                      {campaigns.map((c) => (
                        <DropdownMenuItem
                          key={c.id}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleLinkCampaign(workflow.id, c.id);
                          }}
                        >
                          <span
                            className="inline-block w-2.5 h-2.5 rounded-full mr-2 shrink-0"
                            style={{ backgroundColor: c.color || '#6B7280' }}
                          />
                          <span className="truncate">{c.name}</span>
                          {campaign?.id === c.id && (
                            <CheckCircle2 className="h-3.5 w-3.5 ml-auto text-emerald-500 shrink-0" />
                          )}
                        </DropdownMenuItem>
                      ))}
                      {campaign && (
                        <>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            onClick={(e) => {
                              e.stopPropagation();
                              handleUnlinkCampaign(workflow.id);
                            }}
                            className="text-red-600"
                          >
                            <Unlink className="h-4 w-4 mr-2" /> Remove Campaign
                          </DropdownMenuItem>
                        </>
                      )}
                    </DropdownMenuSubContent>
                  </DropdownMenuSub>
                )}
                <DropdownMenuItem
                  onClick={(e) => { e.stopPropagation(); handleDuplicate(workflow.id); }}
                >
                  <Copy className="h-4 w-4 mr-2" /> Duplicate
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={(e) => { e.stopPropagation(); handleDelete(workflow.id); }}
                  className="text-red-600"
                >
                  <Trash2 className="h-4 w-4 mr-2" /> Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <ChevronRight className="h-3.5 w-3.5 text-[#D1D5DB] opacity-0 group-hover:opacity-100 transition-opacity" />
          </div>
        </td>
      </tr>
    );
  };

  // ─── Workflow Table ──────────────────────────────────────────
  const WorkflowTable = ({ workflows: wfs, title, icon }: { workflows: Workflow[]; title: string; icon: ReactNode }) => {
    if (wfs.length === 0) return null;
    return (
      <div className="mb-6">
        <div className="flex items-center gap-2 mb-3">
          {icon}
          <h2 className="text-[10px] font-medium text-[#9CA3AF] uppercase tracking-widest">
            {title}
          </h2>
          <span className="text-[10px] text-[#9CA3AF] bg-[#F3F4F6] rounded-full px-2 py-0.5">
            {wfs.length}
          </span>
        </div>

        <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] overflow-hidden" style={{ boxShadow: 'var(--shadow-card)' }}>
          <table className="w-full">
            <thead>
              <tr className="border-b border-[rgba(34,42,53,0.06)]">
                <th className="text-left text-[10px] font-medium text-[#9CA3AF] uppercase tracking-widest py-2.5 px-4">
                  Workflow Name
                </th>
                <th className="text-left text-[10px] font-medium text-[#9CA3AF] uppercase tracking-widest py-2.5 px-4">
                  Last Run
                </th>
                <th className="text-left text-[10px] font-medium text-[#9CA3AF] uppercase tracking-widest py-2.5 px-4">
                  Schedule
                </th>
                <th className="text-left text-[10px] font-medium text-[#9CA3AF] uppercase tracking-widest py-2.5 px-4">
                  Success Rate
                </th>
                <th className="text-left text-[10px] font-medium text-[#9CA3AF] uppercase tracking-widest py-2.5 px-4">
                  Status
                </th>
                <th className="w-16" />
              </tr>
            </thead>
            <tbody>
              {wfs.map((w) => <WorkflowRow key={w.id} workflow={w} />)}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  return (
    <UpgradeGate feature="workflows">
    <div className="p-6 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-semibold text-[#171717] tracking-tight">Workflows</h1>
          <p className="text-sm text-[#374151] mt-1">
            Build automated content production pipelines
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Button
            variant="outline"
            onClick={() => router.push('/templates')}
            className="border-[rgba(34,42,53,0.06)] text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#171717] rounded-xl"
          >
            <LayoutTemplate className="h-4 w-4 mr-2" />
            Templates
          </Button>
          <Button onClick={handleCreate} className="bg-[#171717] hover:bg-[#333] text-white rounded-xl">
            <Plus className="h-4 w-4 mr-2" />
            New Workflow
          </Button>
        </div>
      </div>

      {/* ── Loading ──────────────────────────────────────────── */}
      {isLoading && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 animate-pulse">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="rounded-2xl border bg-white p-4" style={{ borderColor: 'rgba(34,42,53,0.06)' }}>
              <div className="h-24 bg-[#F3F4F6] rounded-xl mb-3" />
              <div className="h-4 bg-[#F3F4F6] rounded w-2/3 mb-2" />
              <div className="h-3 bg-[#F3F4F6] rounded w-1/3" />
            </div>
          ))}
        </div>
      )}

      {/* ── Empty state ─────────────────────────────────────── */}
      {!isLoading && workflows.length === 0 && (
        <EmptyState
          icon={GitBranch}
          title="No workflows yet"
          description="Create your first workflow to automate content generation. Connect AI models, scripts, and video generation into a single pipeline."
          actionLabel="Create your first workflow"
          onAction={handleCreate}
          tips={[
            "Connect LLM, image, and video nodes to build end-to-end pipelines",
            "Use Templates to get started with pre-built pipelines",
            "Run workflows to generate multiple assets at once",
          ]}
        />
      )}

      {/* ── Workflow Tables ──────────────────────────────────── */}
      {!isLoading && workflows.length > 0 && (
        <>
          {/* Active/Scheduled Workflows */}
          <WorkflowTable
            workflows={activeWorkflows}
            title="Active Workflows"
            icon={
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
              </span>
            }
          />

          {/* All Other Workflows */}
          <WorkflowTable
            workflows={activeWorkflows.length > 0 ? otherWorkflows : workflows}
            title={activeWorkflows.length > 0 ? 'Other Workflows' : 'Your Workflows'}
            icon={<GitBranch className="h-4 w-4 text-[#9CA3AF]" />}
          />
        </>
      )}
    </div>
    </UpgradeGate>
  );
}
