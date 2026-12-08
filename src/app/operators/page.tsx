'use client';

import { useCallback, useEffect, useState } from 'react';
import { Bot, Plus, Loader2, Trash2, Pencil } from 'lucide-react';
import { AppLayout } from '@/components/app-layout';
import { AuthGuard } from '@/components/auth-guard';
import { useAuth } from '@/hooks/useAuth';
import { useWorkspace } from '@/context/workspace-context';
import {
  listOperators,
  createOperator,
  updateOperator,
  deleteOperator,
  type Operator,
  type OperatorInput,
  type OperatorProvider,
  type OperatorOutputFormat,
} from '@/lib/supabase/operators';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

const EMPTY: OperatorInput = {
  name: '',
  description: '',
  system_prompt: '',
  provider: 'anthropic',
  model: 'claude-sonnet-4-6',
  output_format: 'text',
};

const MODELS: Record<OperatorProvider, string[]> = {
  anthropic: ['claude-sonnet-4-6', 'claude-opus-4-6', 'claude-haiku-4-5-20251001'],
  openai: ['gpt-4o', 'gpt-4o-mini'],
};

function OperatorForm({
  initial,
  onSave,
  onCancel,
  saving,
}: {
  initial: OperatorInput;
  onSave: (v: OperatorInput) => void;
  onCancel: () => void;
  saving: boolean;
}) {
  const [v, setV] = useState<OperatorInput>(initial);
  const set = (patch: Partial<OperatorInput>) => setV((prev) => ({ ...prev, ...patch }));

  return (
    <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-5 space-y-4" style={{ boxShadow: 'var(--shadow-card)' }}>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label className="text-[12px] font-medium text-[#374151]">Name</label>
          <input
            value={v.name}
            onChange={(e) => set({ name: e.target.value })}
            placeholder="e.g. Video Analyst"
            className="w-full bg-[#F9FAFB] border border-[rgba(34,42,53,0.08)] rounded-xl px-3 py-2 text-[13px] text-[#171717] focus:outline-none focus:ring-2 focus:ring-[#C15F3C]/20"
          />
        </div>
        <div className="space-y-1.5">
          <label className="text-[12px] font-medium text-[#374151]">Description</label>
          <input
            value={v.description ?? ''}
            onChange={(e) => set({ description: e.target.value })}
            placeholder="One line on what it does"
            className="w-full bg-[#F9FAFB] border border-[rgba(34,42,53,0.08)] rounded-xl px-3 py-2 text-[13px] text-[#171717] focus:outline-none focus:ring-2 focus:ring-[#C15F3C]/20"
          />
        </div>
      </div>
      <div className="space-y-1.5">
        <label className="text-[12px] font-medium text-[#374151]">Instructions (system prompt)</label>
        <textarea
          value={v.system_prompt ?? ''}
          onChange={(e) => set({ system_prompt: e.target.value })}
          rows={5}
          placeholder="You are a video analyst. Watch the clip and output JSON triggers for captions…"
          className="w-full bg-[#F9FAFB] border border-[rgba(34,42,53,0.08)] rounded-xl px-3 py-2 text-[13px] text-[#171717] focus:outline-none focus:ring-2 focus:ring-[#C15F3C]/20 resize-none"
        />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="space-y-1.5">
          <label className="text-[12px] font-medium text-[#374151]">Provider</label>
          <select
            value={v.provider}
            onChange={(e) => {
              const provider = e.target.value as OperatorProvider;
              set({ provider, model: MODELS[provider][0] });
            }}
            className="w-full bg-[#F9FAFB] border border-[rgba(34,42,53,0.08)] rounded-xl px-3 py-2 text-[13px] text-[#171717]"
          >
            <option value="anthropic">Anthropic</option>
            <option value="openai">OpenAI</option>
          </select>
        </div>
        <div className="space-y-1.5">
          <label className="text-[12px] font-medium text-[#374151]">Model</label>
          <select
            value={v.model}
            onChange={(e) => set({ model: e.target.value })}
            className="w-full bg-[#F9FAFB] border border-[rgba(34,42,53,0.08)] rounded-xl px-3 py-2 text-[13px] text-[#171717]"
          >
            {MODELS[v.provider ?? 'anthropic'].map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
        </div>
        <div className="space-y-1.5">
          <label className="text-[12px] font-medium text-[#374151]">Output</label>
          <select
            value={v.output_format}
            onChange={(e) => set({ output_format: e.target.value as OperatorOutputFormat })}
            className="w-full bg-[#F9FAFB] border border-[rgba(34,42,53,0.08)] rounded-xl px-3 py-2 text-[13px] text-[#171717]"
          >
            <option value="text">Text</option>
            <option value="json">JSON</option>
          </select>
        </div>
      </div>
      <div className="flex items-center gap-2 pt-1">
        <button
          onClick={() => onSave(v)}
          disabled={saving || !v.name.trim()}
          className="inline-flex items-center gap-2 px-4 py-2 bg-[#C15F3C] hover:bg-[#A8502F] text-white rounded-full text-[13px] font-semibold disabled:opacity-50"
        >
          {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
          Save operator
        </button>
        <button onClick={onCancel} className="px-4 py-2 text-[13px] text-[#6B7280] hover:text-[#171717]">
          Cancel
        </button>
      </div>
    </div>
  );
}

export default function OperatorsPage() {
  const { workspaceId } = useWorkspace();
  const { user } = useAuth();
  const [operators, setOperators] = useState<Operator[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Operator | 'new' | null>(null);
  const [saving, setSaving] = useState(false);

  const refresh = useCallback(() => {
    if (!workspaceId) return;
    listOperators(workspaceId).then(setOperators);
  }, [workspaceId]);

  useEffect(() => {
    if (!workspaceId) return;
    let cancelled = false;
    listOperators(workspaceId)
      .then((ops) => {
        if (!cancelled) setOperators(ops);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [workspaceId]);

  const handleSave = useCallback(
    async (input: OperatorInput) => {
      if (!workspaceId || !user) return;
      setSaving(true);
      try {
        if (editing && editing !== 'new') {
          await updateOperator(editing.id, input);
          toast.success('Operator updated');
        } else {
          await createOperator(workspaceId, user.id, input);
          toast.success('Operator created');
        }
        setEditing(null);
        refresh();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : 'Failed to save operator');
      } finally {
        setSaving(false);
      }
    },
    [editing, workspaceId, user, refresh],
  );

  const handleDelete = useCallback(
    async (op: Operator) => {
      await deleteOperator(op.id);
      setOperators((prev) => prev.filter((o) => o.id !== op.id));
      toast.success('Operator deleted');
    },
    [],
  );

  return (
    <AuthGuard>
      <AppLayout>
        <div className="max-w-[900px] mx-auto px-4 md:px-8 py-6 md:py-10">
          <div className="flex items-end justify-between gap-4 mb-8">
            <div>
              <h1 className="text-2xl md:text-3xl font-semibold text-[#171717] tracking-tight flex items-center gap-2">
                <Bot className="h-6 w-6 text-[#C15F3C]" />
                Operators
              </h1>
              <p className="text-[#9CA3AF] text-sm mt-2 max-w-2xl">
                Reusable AI workers — save an instruction set + model once, then apply it to any LLM node,
                the canvas agent, or via the API/MCP.
              </p>
            </div>
            {editing === null && (
              <button
                onClick={() => setEditing('new')}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#171717] text-white rounded-full text-[12px] font-medium"
              >
                <Plus className="h-3.5 w-3.5" /> New operator
              </button>
            )}
          </div>

          {editing !== null && (
            <div className="mb-6">
              <OperatorForm
                initial={
                  editing === 'new'
                    ? EMPTY
                    : {
                        name: editing.name,
                        description: editing.description,
                        system_prompt: editing.system_prompt,
                        provider: editing.provider,
                        model: editing.model,
                        output_format: editing.output_format,
                      }
                }
                onSave={handleSave}
                onCancel={() => setEditing(null)}
                saving={saving}
              />
            </div>
          )}

          {loading ? (
            <div className="flex justify-center py-24">
              <Loader2 className="h-6 w-6 animate-spin text-[#ABABAB]" />
            </div>
          ) : operators.length === 0 && editing === null ? (
            <div className="py-20 text-center">
              <div className="w-12 h-12 rounded-full bg-[#F3F4F6] flex items-center justify-center mx-auto mb-3">
                <Bot className="h-5 w-5 text-[#9CA3AF]" />
              </div>
              <p className="text-[#171717] text-sm font-medium">No operators yet</p>
              <p className="text-[#9CA3AF] text-xs mt-1">Create a reusable AI worker to apply across your workflows.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {operators.map((op) => (
                <div
                  key={op.id}
                  className="flex items-center gap-3 bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] px-4 py-3"
                  style={{ boxShadow: 'var(--shadow-card)' }}
                >
                  <span className="w-9 h-9 rounded-xl bg-[#FDF3EF] flex items-center justify-center shrink-0">
                    <Bot className="h-4 w-4 text-[#C15F3C]" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[14px] font-medium text-[#171717] truncate">{op.name}</p>
                    <p className="text-[12px] text-[#9CA3AF] truncate">
                      {op.description || op.system_prompt.slice(0, 80) || 'No description'}
                    </p>
                  </div>
                  <span className={cn(
                    'text-[10px] px-2 py-0.5 rounded-full shrink-0',
                    op.output_format === 'json' ? 'bg-[#EEF2FF] text-[#4F46E5]' : 'bg-[#F3F4F6] text-[#6B7280]',
                  )}>
                    {op.model} · {op.output_format}
                  </span>
                  <button onClick={() => setEditing(op)} className="p-2 text-[#9CA3AF] hover:text-[#171717]">
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button onClick={() => handleDelete(op)} className="p-2 text-[#9CA3AF] hover:text-red-500">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </AppLayout>
    </AuthGuard>
  );
}
