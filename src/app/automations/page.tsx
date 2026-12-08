'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Zap, Play, Loader2, CheckCircle2, XCircle, GitBranch, ArrowRight } from 'lucide-react';
import { AppLayout } from '@/components/app-layout';
import { AuthGuard } from '@/components/auth-guard';
import { useWorkspace } from '@/context/workspace-context';
import {
  listAutomations,
  getRecentRunsForWorkflow,
  type AutomationSummary,
  type AutomationRunSummary,
} from '@/lib/supabase/automations';
import type { WorkflowPlaceholder } from '@/lib/workflows/placeholders';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

interface RunResult {
  runId: string | null;
  status: string;
  completed_nodes: number;
  failed_nodes: number;
  total_nodes: number;
  error: string | null;
  nodes: { id: string; label: string; status: string; output: Record<string, unknown> | null; error: string | null }[];
}

function RunPanel({ automation }: { automation: AutomationSummary }) {
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(automation.placeholders.map((p) => [p.key, p.defaultValue ?? ''])),
  );
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<RunResult | null>(null);
  const [runs, setRuns] = useState<AutomationRunSummary[]>([]);

  useEffect(() => {
    setValues(Object.fromEntries(automation.placeholders.map((p) => [p.key, p.defaultValue ?? ''])));
    setResult(null);
    getRecentRunsForWorkflow(automation.id).then(setRuns);
  }, [automation]);

  const handleRun = useCallback(async () => {
    setRunning(true);
    setResult(null);
    try {
      const res = await fetch('/api/workflows/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ workflowId: automation.id, inputs: values }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Run failed');
        return;
      }
      setResult(data as RunResult);
      if (data.status === 'completed') toast.success('Automation completed');
      else if (data.failed_nodes > 0) toast.warning('Completed with errors');
      getRecentRunsForWorkflow(automation.id).then(setRuns);
    } catch {
      toast.error('Run failed — check your connection');
    } finally {
      setRunning(false);
    }
  }, [automation.id, values]);

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center justify-between gap-3 mb-1">
          <h2 className="text-lg font-semibold text-[#171717]">{automation.name}</h2>
          <Link
            href={`/workflows/${automation.id}`}
            className="text-[12px] text-[#6B7280] hover:text-[#171717] inline-flex items-center gap-1"
          >
            Edit workflow <ArrowRight className="h-3 w-3" />
          </Link>
        </div>
        {automation.description && (
          <p className="text-[13px] text-[#9CA3AF]">{automation.description}</p>
        )}
      </div>

      {/* Inputs */}
      <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-5 space-y-4" style={{ boxShadow: 'var(--shadow-card)' }}>
        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">Inputs</p>
        {automation.placeholders.map((p: WorkflowPlaceholder) => (
          <div key={p.key} className="space-y-1.5">
            <label className="text-[13px] text-[#374151] font-medium">{p.label}</label>
            <textarea
              value={values[p.key] ?? ''}
              onChange={(e) => setValues((v) => ({ ...v, [p.key]: e.target.value }))}
              placeholder={p.defaultValue || `Enter ${p.label.toLowerCase()}…`}
              rows={2}
              className="w-full bg-[#F9FAFB] border border-[rgba(34,42,53,0.08)] rounded-xl px-3 py-2 text-[13px] text-[#171717] placeholder:text-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-[#C15F3C]/20 resize-none"
            />
          </div>
        ))}
        <button
          onClick={handleRun}
          disabled={running}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#C15F3C] hover:bg-[#A8502F] text-white rounded-full text-[13px] font-semibold disabled:opacity-60 transition-colors"
        >
          {running ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
          {running ? 'Running…' : 'Run automation'}
        </button>
      </div>

      {/* Live result */}
      {result && (
        <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-5 space-y-3" style={{ boxShadow: 'var(--shadow-card)' }}>
          <div className="flex items-center gap-2">
            {result.status === 'completed' && result.failed_nodes === 0 ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            ) : (
              <XCircle className="h-4 w-4 text-red-500" />
            )}
            <p className="text-[13px] font-medium text-[#171717]">
              {result.completed_nodes}/{result.total_nodes} nodes completed
            </p>
          </div>
          <div className="space-y-1.5">
            {result.nodes.map((n) => {
              const url = (n.output?.videoUrl || n.output?.url || n.output?.imageUrl || n.output?.audioUrl) as string | undefined;
              return (
                <div key={n.id} className="flex items-center gap-2 text-[12px]">
                  <span className={cn('w-1.5 h-1.5 rounded-full',
                    n.status === 'completed' ? 'bg-emerald-500' : n.status === 'failed' ? 'bg-red-500' : 'bg-gray-300')} />
                  <span className="text-[#374151]">{n.label}</span>
                  {url && (
                    <a href={url} target="_blank" rel="noopener noreferrer" className="text-[#C15F3C] hover:underline ml-1">
                      view output
                    </a>
                  )}
                  {n.error && <span className="text-red-500 ml-1 truncate">{n.error}</span>}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Recent runs */}
      {runs.length > 0 && (
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280] mb-2">Recent runs</p>
          <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] overflow-hidden" style={{ boxShadow: 'var(--shadow-card)' }}>
            {runs.map((r) => (
              <div key={r.id} className="flex items-center gap-3 px-4 py-2.5 border-b border-[rgba(34,42,53,0.04)] last:border-b-0 text-[12px]">
                <span className={cn('w-1.5 h-1.5 rounded-full',
                  r.status === 'completed' ? 'bg-emerald-500' : r.status === 'failed' ? 'bg-red-500' : 'bg-amber-500')} />
                <span className="text-[#374151] capitalize">{r.status}</span>
                <span className="text-[#9CA3AF]">{r.completed_nodes}/{r.total_nodes} nodes</span>
                <span className="text-[#9CA3AF] ml-auto">{new Date(r.started_at).toLocaleString()}</span>
                <span className="text-[#D1D5DB] text-[11px]">{r.trigger_type}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default function AutomationsPage() {
  const { workspaceId } = useWorkspace();
  const [automations, setAutomations] = useState<AutomationSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    if (!workspaceId) return;
    let cancelled = false;
    listAutomations(workspaceId)
      .then((list) => {
        if (cancelled) return;
        setAutomations(list);
        setSelectedId((prev) => prev ?? list[0]?.id ?? null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [workspaceId]);

  const selected = useMemo(
    () => automations.find((a) => a.id === selectedId) ?? null,
    [automations, selectedId],
  );

  return (
    <AuthGuard>
      <AppLayout>
        <div className="max-w-[1100px] mx-auto px-4 md:px-8 py-6 md:py-10">
          <div className="mb-8">
            <h1 className="text-2xl md:text-3xl font-semibold text-[#171717] tracking-tight flex items-center gap-2">
              <Zap className="h-6 w-6 text-[#C15F3C]" />
              Automations
            </h1>
            <p className="text-[#9CA3AF] text-sm mt-2 max-w-2xl">
              Run any workflow with custom inputs. Define inputs in the editor (the
              <span className="text-[#6B7280]"> Workflow inputs</span> button), then fill and run them here or via the API/MCP.
            </p>
          </div>

          {loading ? (
            <div className="flex justify-center py-24">
              <Loader2 className="h-6 w-6 animate-spin text-[#ABABAB]" />
            </div>
          ) : automations.length === 0 ? (
            <div className="py-24 text-center">
              <div className="w-12 h-12 rounded-full bg-[#F3F4F6] flex items-center justify-center mx-auto mb-3">
                <Zap className="h-5 w-5 text-[#9CA3AF]" />
              </div>
              <p className="text-[#171717] text-sm font-medium">No automations yet</p>
              <p className="text-[#9CA3AF] text-xs mt-1 max-w-sm mx-auto">
                Open a workflow, click <span className="text-[#6B7280]">Workflow inputs</span> in the toolbar to expose
                fields as inputs, and it will appear here.
              </p>
              <Link
                href="/workflows"
                className="inline-flex items-center gap-1.5 mt-4 px-4 py-2 bg-[#171717] text-white rounded-full text-[12px] font-medium"
              >
                <GitBranch className="h-3.5 w-3.5" /> Go to Workflows
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-[240px_1fr] gap-6">
              {/* List */}
              <div className="space-y-1">
                {automations.map((a) => (
                  <button
                    key={a.id}
                    onClick={() => setSelectedId(a.id)}
                    className={cn(
                      'w-full text-left px-3 py-2.5 rounded-xl transition-colors',
                      a.id === selectedId ? 'bg-[#FDF3EF] text-[#171717]' : 'text-[#6B7280] hover:bg-[#F3F4F6]',
                    )}
                  >
                    <span className="block text-[13px] font-medium truncate">{a.name}</span>
                    <span className="block text-[11px] text-[#9CA3AF]">{a.placeholders.length} input{a.placeholders.length === 1 ? '' : 's'}</span>
                  </button>
                ))}
              </div>

              {/* Run panel */}
              {selected && <RunPanel automation={selected} />}
            </div>
          )}
        </div>
      </AppLayout>
    </AuthGuard>
  );
}
