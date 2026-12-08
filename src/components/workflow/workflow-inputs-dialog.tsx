'use client';

import { useEffect, useMemo, useState } from 'react';
import { X, Plus, Trash2, Loader2, Variable, Globe, Check, Link2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useWorkflowStore } from '@/lib/workflows/store';
import {
  getWorkflowPlaceholders,
  setWorkflowPlaceholders,
} from '@/lib/supabase/automations';
import {
  getPublishState,
  publishWorkflow,
  unpublishWorkflow,
  type PublishState,
} from '@/lib/supabase/publishing';
import {
  candidateFieldsForNode,
  toPlaceholderKey,
  type WorkflowPlaceholder,
} from '@/lib/workflows/placeholders';
import { toast } from 'sonner';

// Define which node config fields become named inputs ("placeholders"). A
// workflow with placeholders becomes a re-runnable automation (fillable from
// /automations or via MCP run_automation).

export function WorkflowInputsDialog({ onClose }: { onClose: () => void }) {
  const workflowId = useWorkflowStore((s) => s.workflowId);
  const nodes = useWorkflowStore((s) => s.nodes);
  const [rows, setRows] = useState<WorkflowPlaceholder[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Publishing (mini-app)
  const [publish, setPublish] = useState<PublishState>({ isPublic: false, shareToken: null });
  const [publishing, setPublishing] = useState(false);
  const [copied, setCopied] = useState(false);
  const shareUrl =
    publish.shareToken && typeof window !== 'undefined'
      ? `${window.location.origin}/a/${publish.shareToken}`
      : '';

  // Candidate (node, field) pairs the user can expose as inputs.
  const candidates = useMemo(() => {
    const out: { nodeId: string; nodeLabel: string; path: string; label: string; type: WorkflowPlaceholder['type'] }[] = [];
    for (const n of nodes) {
      if (n.data.type === 'panel') continue;
      const fields = candidateFieldsForNode(n.data.type, n.data.config as unknown as Record<string, unknown>);
      for (const f of fields) {
        out.push({ nodeId: n.id, nodeLabel: n.data.label, path: f.path, label: f.label, type: f.type });
      }
    }
    return out;
  }, [nodes]);

  useEffect(() => {
    if (!workflowId) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    Promise.all([getWorkflowPlaceholders(workflowId), getPublishState(workflowId)])
      .then(([ph, pub]) => {
        if (cancelled) return;
        setRows(ph);
        setPublish(pub);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [workflowId]);

  const handleTogglePublish = async () => {
    if (!workflowId) {
      toast.error('Save the workflow first.');
      return;
    }
    setPublishing(true);
    try {
      if (publish.isPublic) {
        await unpublishWorkflow(workflowId);
        setPublish((p) => ({ ...p, isPublic: false }));
        toast.success('App unpublished');
      } else {
        const token = await publishWorkflow(workflowId);
        setPublish({ isPublic: true, shareToken: token });
        toast.success('Published as an app');
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Failed to update publish state');
    } finally {
      setPublishing(false);
    }
  };

  const handleCopyLink = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error('Could not copy link');
    }
  };

  const addRow = (c: (typeof candidates)[number]) => {
    if (rows.some((r) => r.nodeId === c.nodeId && r.path === c.path)) return;
    const baseKey = toPlaceholderKey(c.label);
    let key = baseKey;
    let i = 2;
    while (rows.some((r) => r.key === key)) key = `${baseKey}_${i++}`;
    setRows((prev) => [
      ...prev,
      { key, label: c.label, nodeId: c.nodeId, path: c.path, type: c.type, defaultValue: '' },
    ]);
  };

  const updateRow = (idx: number, patch: Partial<WorkflowPlaceholder>) => {
    setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  };

  const removeRow = (idx: number) => setRows((prev) => prev.filter((_, i) => i !== idx));

  const handleSave = async () => {
    if (!workflowId) {
      toast.error('Save the workflow first, then define its inputs.');
      return;
    }
    // Validate unique, non-empty keys
    const keys = rows.map((r) => toPlaceholderKey(r.key));
    if (new Set(keys).size !== keys.length) {
      toast.error('Input keys must be unique.');
      return;
    }
    const normalized = rows.map((r, i) => ({ ...r, key: keys[i] }));
    setSaving(true);
    try {
      await setWorkflowPlaceholders(workflowId, normalized);
      toast.success(`Saved ${normalized.length} input${normalized.length === 1 ? '' : 's'}`);
      onClose();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Failed to save inputs');
    } finally {
      setSaving(false);
    }
  };

  const nodeLabel = (id: string) => nodes.find((n) => n.id === id)?.data.label ?? id;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm">
      <div className="bg-[#1e1e1e] border border-[#333] rounded-2xl w-[560px] max-h-[82vh] flex flex-col" style={{ boxShadow: 'var(--shadow-card)' }}>
        <div className="flex items-center justify-between px-4 py-3 border-b border-[#333]">
          <div className="flex items-center gap-2">
            <Variable className="h-4 w-4 text-[#C15F3C]" />
            <h3 className="text-sm font-medium text-[#e0e0e0]">Workflow Inputs</h3>
          </div>
          <Button variant="ghost" size="sm" onClick={onClose} className="h-7 w-7 p-0 text-[#888] hover:text-white">
            <X className="h-4 w-4" />
          </Button>
        </div>

        <p className="px-4 pt-3 text-[12px] text-[#9ca3af] leading-relaxed">
          Expose node fields as named inputs. The workflow then becomes a re-runnable automation —
          fill the inputs on the <span className="text-[#d0d0d0]">Automations</span> page or via the API/MCP.
        </p>

        <div className="flex-1 overflow-y-auto px-4 py-3 space-y-4">
          {loading ? (
            <div className="flex justify-center py-10">
              <Loader2 className="h-5 w-5 animate-spin text-[#888]" />
            </div>
          ) : (
            <>
              {/* Defined inputs */}
              {rows.length > 0 && (
                <div className="space-y-2">
                  {rows.map((r, idx) => (
                    <div key={`${r.nodeId}-${r.path}-${idx}`} className="rounded-xl bg-[#161616] border border-[#2a2a2a] p-3 space-y-2">
                      <div className="flex items-center gap-2">
                        <input
                          value={r.label}
                          onChange={(e) => updateRow(idx, { label: e.target.value })}
                          placeholder="Label"
                          className="flex-1 bg-[#222] border border-[#333] rounded-lg px-2.5 py-1.5 text-[12px] text-[#e0e0e0] focus:outline-none focus:ring-1 focus:ring-[#C15F3C]/40"
                        />
                        <code className="text-[10px] text-[#9ca3af] bg-[#0f0f0f] rounded px-1.5 py-1 font-mono">{toPlaceholderKey(r.key)}</code>
                        <Button variant="ghost" size="sm" onClick={() => removeRow(idx)} className="h-7 w-7 p-0 text-[#888] hover:text-red-400">
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                      <div className="flex items-center gap-2 text-[11px] text-[#777]">
                        <span className="truncate">{nodeLabel(r.nodeId)} · <span className="font-mono">{r.path}</span></span>
                      </div>
                      <input
                        value={r.defaultValue ?? ''}
                        onChange={(e) => updateRow(idx, { defaultValue: e.target.value })}
                        placeholder="Default value (optional)"
                        className="w-full bg-[#222] border border-[#333] rounded-lg px-2.5 py-1.5 text-[12px] text-[#cfcfcf] placeholder:text-[#555] focus:outline-none focus:ring-1 focus:ring-[#C15F3C]/40"
                      />
                    </div>
                  ))}
                </div>
              )}

              {/* Add from candidate fields */}
              <div className="space-y-1.5">
                <p className="text-[11px] font-medium text-[#9ca3af] uppercase tracking-wider">Add an input</p>
                {candidates.length === 0 ? (
                  <p className="text-[12px] text-[#666] py-2">No text fields available. Add nodes with prompts or text first.</p>
                ) : (
                  <div className="grid grid-cols-1 gap-1.5 max-h-[180px] overflow-y-auto pr-1">
                    {candidates.map((c) => {
                      const added = rows.some((r) => r.nodeId === c.nodeId && r.path === c.path);
                      return (
                        <button
                          key={`${c.nodeId}-${c.path}`}
                          onClick={() => addRow(c)}
                          disabled={added}
                          className="flex items-center gap-2 text-left rounded-lg border border-[#2a2a2a] bg-[#161616] hover:bg-[#1c1c1c] disabled:opacity-40 disabled:cursor-not-allowed px-2.5 py-2 transition-colors"
                        >
                          <Plus className="h-3.5 w-3.5 text-[#C15F3C] shrink-0" />
                          <span className="text-[12px] text-[#d0d0d0] truncate">
                            {c.nodeLabel} <span className="text-[#777]">· {c.label}</span>
                          </span>
                          {added && <span className="ml-auto text-[10px] text-[#666]">added</span>}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* Publish as app */}
        {!loading && (
          <div className="px-4 py-3 border-t border-[#2a2a2a] bg-[#161616]">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <Globe className="h-4 w-4 text-[#9ca3af] shrink-0" />
                <div className="min-w-0">
                  <p className="text-[12px] text-[#e0e0e0] font-medium leading-tight">Share as app</p>
                  <p className="text-[11px] text-[#777] truncate">
                    {publish.isPublic ? 'Anyone with the link can add a copy.' : 'Publish a public link people can clone.'}
                  </p>
                </div>
              </div>
              <Button
                size="sm"
                onClick={handleTogglePublish}
                disabled={publishing}
                className={
                  publish.isPublic
                    ? 'h-7 px-3 bg-[#2a2a2a] hover:bg-[#333] text-[#d0d0d0] text-[11px] gap-1.5'
                    : 'h-7 px-3 bg-[#C15F3C] hover:bg-[#A8502F] text-white text-[11px] font-medium gap-1.5'
                }
              >
                {publishing ? <Loader2 className="h-3 w-3 animate-spin" /> : null}
                {publish.isPublic ? 'Unpublish' : 'Publish'}
              </Button>
            </div>
            {publish.isPublic && shareUrl && (
              <div className="mt-2.5 flex items-center gap-2">
                <div className="flex-1 flex items-center gap-1.5 bg-[#0f0f0f] border border-[#2a2a2a] rounded-lg px-2.5 py-1.5 min-w-0">
                  <Link2 className="h-3 w-3 text-[#777] shrink-0" />
                  <span className="text-[11px] text-[#9ca3af] font-mono truncate">{shareUrl}</span>
                </div>
                <Button size="sm" onClick={handleCopyLink} className="h-7 px-2.5 bg-[#2a2a2a] hover:bg-[#333] text-[#d0d0d0] text-[11px] gap-1.5">
                  {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Link2 className="h-3 w-3" />}
                  {copied ? 'Copied' : 'Copy'}
                </Button>
              </div>
            )}
          </div>
        )}

        <div className="flex items-center justify-end gap-2 px-4 py-3 border-t border-[#333]">
          <Button variant="ghost" size="sm" onClick={onClose} className="h-8 text-[12px] text-[#aaa] hover:text-white">
            Cancel
          </Button>
          <Button
            size="sm"
            onClick={handleSave}
            disabled={saving || loading}
            className="h-8 px-4 bg-[#C15F3C] hover:bg-[#A8502F] text-white text-[12px] font-medium gap-1.5"
          >
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
            Save inputs
          </Button>
        </div>
      </div>
    </div>
  );
}
