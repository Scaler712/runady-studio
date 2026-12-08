'use client';

/**
 * PlanPreviewPanel — the review screen that shows the Router's proposal
 * before anything touches the canvas.
 *
 * Capabilities:
 *   - Inline edit of each planned node (expand row → change model/duration/etc.)
 *   - Lock individual steps (so regeneration preserves them)
 *   - Natural-language refinement (type "use Seedance instead" → Router regenerates)
 *   - Cost / duration / node-count summary
 *   - Cancel or Build on Canvas
 *
 * NOTE: Build on Canvas is wired to onMaterialize. Phase 4 replaces the
 * current stub materializer with the real node-graph builder.
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X as XIcon,
  Lock,
  Unlock,
  ChevronDown,
  ChevronRight,
  ArrowRight,
  Loader2,
  Info,
  RotateCw,
  Film,
  RefreshCw,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import type { WorkflowPlan, PlannedNode } from './types';

// ────────────────────────────────────────────────────────────────────────────
// Dialog + pacing helpers — surface 2.5 wps drift before materialization.

const WPS_TARGET = 2.5;

/**
 * Pull the spoken dialog out of a video_generation prompt.
 * Strategy:
 *   1. Look for the longest "..." quoted span (the canonical Runady pattern is
 *      `She says: "okay so i finally found a tumbler that does not spill..."`).
 *   2. Fall back to "She says:" / "Voiceover:" / "Voiceover continues:" suffix.
 *   3. Otherwise return empty (so we can render `—` instead of dialog).
 */
function extractDialog(prompt: string | undefined): string {
  if (!prompt || typeof prompt !== 'string') return '';
  const matches = [...prompt.matchAll(/"([^"]{4,})"/g)].map((m) => m[1]);
  if (matches.length > 0) {
    return matches.reduce((a, b) => (b.length > a.length ? b : a), '');
  }
  const cuePatterns = [
    /(?:she|he|they|the (?:woman|man|host|narrator))\s+says:\s*([^\n]+)/i,
    /(?:voiceover(?:\s+continues)?)\s*:\s*([^\n]+)/i,
  ];
  for (const re of cuePatterns) {
    const m = prompt.match(re);
    if (m && m[1]) return m[1].trim().replace(/^["']|["']$/g, '');
  }
  return '';
}

function countWords(text: string): number {
  if (!text) return 0;
  return text.split(/\s+/).filter(Boolean).length;
}

interface PacingVerdict {
  badge: 'good' | 'over' | 'under' | 'no-dialog' | 'no-duration';
  ratio: number; // wps ratio = words / (duration * WPS_TARGET)
  budget: number; // target word count
}

function pacingVerdict(words: number, duration: number | undefined): PacingVerdict {
  if (!duration || duration <= 0) return { badge: 'no-duration', ratio: 0, budget: 0 };
  const budget = Math.round(duration * WPS_TARGET);
  if (words === 0) return { badge: 'no-dialog', ratio: 0, budget };
  const ratio = words / budget;
  if (ratio > 1.15) return { badge: 'over', ratio, budget };
  if (ratio < 0.7) return { badge: 'under', ratio, budget };
  return { badge: 'good', ratio, budget };
}

interface PlanPreviewPanelProps {
  plan: WorkflowPlan;
  originalBrief: string;
  originalImageContext?: string;
  onClose: () => void;
  onPlanUpdate: (plan: WorkflowPlan) => void;
  onMaterialize: (plan: WorkflowPlan) => void;
}

export function PlanPreviewPanel({
  plan,
  originalBrief,
  originalImageContext,
  onClose,
  onPlanUpdate,
  onMaterialize,
}: PlanPreviewPanelProps) {
  const [lockedIds, setLockedIds] = useState<Set<string>>(new Set());
  const [refinement, setRefinement] = useState('');
  const [refining, setRefining] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [previousPlan, setPreviousPlan] = useState<WorkflowPlan | null>(null);

  const toggleLock = useCallback((id: string) => {
    setLockedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const updateNodeConfig = useCallback(
    (nodeId: string, patch: Record<string, unknown>) => {
      const nextNodes = plan.nodes.map((n) =>
        n.id === nodeId ? { ...n, config: { ...n.config, ...patch } } : n,
      );
      onPlanUpdate({ ...plan, nodes: nextNodes });
    },
    [plan, onPlanUpdate],
  );

  const runRefinement = useCallback(
    async (refinementText: string, locks: Set<string>) => {
      if (!refinementText.trim() || refining) return;
      setRefining(true);
      setPreviousPlan(plan);
      try {
        const res = await fetch('/api/router/plan', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            brief: `${originalBrief}\n\nREFINEMENT: ${refinementText}`,
            imageContext: originalImageContext,
            previousPlan: plan,
            lockedNodeIds: Array.from(locks),
          }),
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({ error: `${res.status}` }));
          throw new Error(err.error || `Refine failed (${res.status})`);
        }
        const data = await res.json();
        onPlanUpdate(data.plan as WorkflowPlan);
        setRefinement('');
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'Refine failed');
      } finally {
        setRefining(false);
      }
    },
    [plan, originalBrief, originalImageContext, refining, onPlanUpdate],
  );

  const refine = useCallback(
    () => runRefinement(refinement, lockedIds),
    [runRefinement, refinement, lockedIds],
  );

  /**
   * Per-scene regenerate: lock every node EXCEPT the target scene, then send
   * a templated refinement asking the planner to redo just that scene's
   * dialog at the correct word count. Plan keeps everything else untouched.
   */
  const regenerateScene = useCallback(
    (sceneNodeId: string, sceneIndex: number) => {
      const targetNode = plan.nodes.find((n) => n.id === sceneNodeId);
      if (!targetNode) return;
      const duration = (targetNode.config?.duration as number | undefined) ?? 10;
      const targetWords = Math.round(duration * WPS_TARGET);
      const lockEverythingElse = new Set(
        plan.nodes.filter((n) => n.id !== sceneNodeId).map((n) => n.id),
      );
      const refinementText = `Regenerate ONLY the prompt of scene ${sceneIndex} (node id "${sceneNodeId}"). Rewrite the spoken dialog to fit ~${targetWords} words for ${duration}s at 2.5 wps. Keep it conversational, lowercase, no em-dashes, no marketing language ("transform", "elevate", "discover", "unlock", "unleash"). Keep the same beat/intent — just tighter, more human. Do NOT touch any other node.`;
      void runRefinement(refinementText, lockEverythingElse);
    },
    [plan, runRefinement],
  );

  const revertToPrevious = useCallback(() => {
    if (!previousPlan) return;
    onPlanUpdate(previousPlan);
    setPreviousPlan(null);
    toast.success('Reverted');
  }, [previousPlan, onPlanUpdate]);

  /** Build with cost-guardrail — one path used by both button and ⌘↵ */
  const buildWithGuardrail = useCallback(() => {
    if (plan.estimatedCostUsd > 5) {
      const ok = confirm(
        `This workflow will cost roughly $${plan.estimatedCostUsd.toFixed(2)} to run. Proceed?`,
      );
      if (!ok) return;
    }
    onMaterialize(plan);
  }, [plan, onMaterialize]);

  // Keyboard shortcuts — Esc to close, ⌘↵ to materialize
  useEffect(() => {
    const fn = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inField =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
        if (inField) {
          // Refinement input has its own Enter handler; don't intercept here.
          return;
        }
        e.preventDefault();
        buildWithGuardrail();
      }
    };
    document.addEventListener('keydown', fn);
    return () => document.removeEventListener('keydown', fn);
  }, [onClose, buildWithGuardrail]);

  const summary = useMemo(
    () => ({
      nodeCount: plan.nodes.length,
      edgeCount: plan.edges.length,
      cost: plan.estimatedCostUsd,
      duration: plan.estimatedDurationSec,
    }),
    [plan],
  );

  /**
   * Scene rows derived from plan nodes — every video_generation node becomes
   * one scene. Pulls dialog from the prompt, computes word count + pacing
   * verdict, surfaces the chosen model. This is what users actually need to
   * see before clicking "Build on Canvas".
   */
  const scenes = useMemo(() => {
    return plan.nodes
      .filter((n) => n.type === 'video_generation')
      .map((n, idx) => {
        const cfg = n.config || {};
        const prompt = cfg.prompt as string | undefined;
        const dialog = extractDialog(prompt);
        const words = countWords(dialog);
        const duration = cfg.duration as number | undefined;
        const verdict = pacingVerdict(words, duration);
        return {
          index: idx + 1,
          nodeId: n.id,
          label: n.label,
          model: cfg.model as string | undefined,
          duration,
          aspectRatio: cfg.aspectRatio as string | undefined,
          dialog,
          words,
          verdict,
          hasPromptFromInput: cfg.promptFromInput === true,
        };
      });
  }, [plan]);

  /** Chosen ad framework (if the planner recorded one in skillsApplied). */
  const chosenFramework = useMemo(() => {
    const raw = plan.skillsApplied || [];
    const fwSkill = raw.find((s) =>
      /^(ad-script-architect|pas|aida|before_after|social_proof|founder_story|founder|demo|comparison|receipts|raw_ugc|curiosity|free_offer|listicle)\b/i.test(s),
    );
    return fwSkill || null;
  }, [plan.skillsApplied]);

  // React Flow wraps the canvas in a transform: scale() container. That breaks
  // `position: fixed` for descendants — our panel ends up scoped to the canvas
  // viewport instead of the document viewport. Render to document.body via a
  // portal so the overlay is truly full-viewport.
  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-end bg-black/40 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="h-full w-full max-w-[560px] bg-[#1a1a1d] border-l border-white/[0.08] shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="shrink-0 px-4 py-3 border-b border-white/[0.08] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#C15F3C] to-[#A8512F] flex items-center justify-center">
              <ArrowRight className="h-3.5 w-3.5 text-white" />
            </div>
            <div>
              <p className="text-[13px] font-semibold text-white">Workflow Plan</p>
              <p className="text-[10px] text-[#666]">
                {summary.nodeCount} node{summary.nodeCount !== 1 ? 's' : ''} · {summary.edgeCount}{' '}
                edges · est. ${summary.cost.toFixed(2)} · ~
                {summary.duration < 60 ? `${summary.duration}s` : `${Math.round(summary.duration / 60)}m`}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            {previousPlan && (
              <button
                onClick={revertToPrevious}
                title="Revert last refinement"
                className="w-7 h-7 rounded-lg text-[#888] hover:text-white hover:bg-white/[0.08] flex items-center justify-center transition-colors"
              >
                <RotateCw className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              onClick={onClose}
              className="w-7 h-7 rounded-lg text-[#888] hover:text-white hover:bg-white/[0.08] flex items-center justify-center transition-colors"
            >
              <XIcon className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/*
          Single scroll column for reasoning + warnings + steps.
          Previously reasoning was shrink-0 and squeezed the step list on
          long plans — users couldn't reach the bottom of the plan.
        */}
        <div className="flex-1 overflow-y-auto px-2 py-3 space-y-2">
          {/* Framework + reasoning banner — most important context up top */}
          {(chosenFramework || plan.reasoning) && (
            <div className="mx-2 px-3 py-2 bg-[#151517] border border-white/[0.06] rounded-lg space-y-1.5">
              {chosenFramework && (
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] uppercase tracking-wide text-[#666]">Framework</span>
                  <span className="text-[11px] text-[#C15F3C] font-mono px-1.5 py-0.5 rounded bg-[#C15F3C]/10 border border-[#C15F3C]/20">
                    {chosenFramework}
                  </span>
                </div>
              )}
              {plan.reasoning && (
                <p className="text-[11px] text-[#ccc] leading-relaxed">{plan.reasoning}</p>
              )}
            </div>
          )}

          {plan.warnings && plan.warnings.length > 0 && (
            <div className="mx-2 px-3 py-2 bg-amber-500/10 border border-amber-500/20 rounded-lg space-y-1">
              {plan.warnings.map((w, i) => (
                <p key={i} className="text-[11px] text-amber-300 flex gap-1.5 items-start">
                  <Info className="h-3 w-3 shrink-0 mt-0.5" /> {w}
                </p>
              ))}
            </div>
          )}

          {/* Scenes table — the actual dialog the model will speak. */}
          {scenes.length > 0 && (
            <div className="mx-2 rounded-lg border border-white/[0.06] bg-[#151517] overflow-hidden">
              <div className="px-3 py-2 border-b border-white/[0.05] flex items-center gap-1.5">
                <Film className="h-3 w-3 text-[#C15F3C]" />
                <span className="text-[10px] uppercase tracking-wide text-[#888] font-medium">
                  Scenes ({scenes.length})
                </span>
                <span className="text-[10px] text-[#555] ml-auto">
                  pacing target: 2.5 words/s
                </span>
              </div>
              <div className="divide-y divide-white/[0.04]">
                {scenes.map((s) => (
                  <SceneRow
                    key={s.nodeId}
                    scene={s}
                    onRegenerate={() => regenerateScene(s.nodeId, s.index)}
                    disabled={refining}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Full step list — kept below for users who need the canvas detail. */}
          <div className="mx-2 mt-2 space-y-1.5">
            <div className="px-1 text-[10px] uppercase tracking-wide text-[#666] font-medium">
              All steps ({plan.nodes.length})
            </div>
            {plan.nodes.map((node, i) => (
              <PlanStepRow
                key={node.id}
                index={i + 1}
                node={node}
                locked={lockedIds.has(node.id)}
                expanded={expandedId === node.id}
                onToggleLock={() => toggleLock(node.id)}
                onToggleExpand={() =>
                  setExpandedId(expandedId === node.id ? null : node.id)
                }
                onConfigChange={(patch) => updateNodeConfig(node.id, patch)}
              />
            ))}
          </div>
        </div>

        {/* Refinement input */}
        <div className="shrink-0 border-t border-white/[0.08] px-3 py-2.5 bg-[#16161a]">
          <div className="flex items-center gap-2">
            <input
              value={refinement}
              onChange={(e) => setRefinement(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey && refinement.trim()) {
                  e.preventDefault();
                  void refine();
                }
              }}
              disabled={refining}
              placeholder={lockedIds.size > 0
                ? `Refine ${plan.nodes.length - lockedIds.size} unlocked steps…`
                : 'Refine: "use Seedance", "make it 9:16", etc.'}
              className={cn(
                'flex-1 h-8 px-2.5 bg-[#222] border border-white/[0.08] rounded-lg',
                'text-[12px] text-[#e0e0e0] placeholder:text-[#555] outline-none',
                'focus:border-[#C15F3C] focus:ring-1 focus:ring-[#C15F3C]/20 transition-colors',
                'disabled:opacity-50',
              )}
            />
            <button
              onClick={refine}
              disabled={refining || !refinement.trim()}
              className={cn(
                'h-8 px-2.5 rounded-lg flex items-center gap-1 text-[11px] font-medium transition-colors',
                'bg-[#2a2a2e] text-[#ccc] hover:bg-[#333] hover:text-white',
                'disabled:opacity-40 disabled:cursor-not-allowed',
              )}
            >
              {refining ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <ArrowRight className="h-3 w-3" />
              )}
              Refine
            </button>
          </div>
        </div>

        {/* Footer — Cancel / Build */}
        <div className="shrink-0 border-t border-white/[0.08] px-3 py-2.5 flex items-center justify-between">
          <p className="text-[10px] text-[#555]">
            Esc to cancel · ⌘↵ to build
          </p>
          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="h-8 px-3 rounded-lg text-[12px] font-medium text-[#aaa] hover:text-white hover:bg-white/[0.06] transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={buildWithGuardrail}
              className={cn(
                'h-8 px-3 rounded-lg flex items-center gap-1.5 text-[12px] font-semibold transition-all',
                'bg-gradient-to-br from-[#C15F3C] to-[#A8512F] text-white shadow-sm',
                'hover:brightness-110 active:brightness-95',
              )}
            >
              Build on Canvas
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

// ────────────────────────────────────────────────────────────────────────────

interface SceneRowProps {
  scene: {
    index: number;
    nodeId: string;
    label: string | undefined;
    model: string | undefined;
    duration: number | undefined;
    aspectRatio: string | undefined;
    dialog: string;
    words: number;
    verdict: PacingVerdict;
    hasPromptFromInput: boolean;
  };
  onRegenerate: () => void;
  disabled: boolean;
}

function SceneRow({ scene, onRegenerate, disabled }: SceneRowProps) {
  const [expanded, setExpanded] = useState(false);
  const { verdict, dialog, words, duration, model } = scene;

  const badgeStyles: Record<PacingVerdict['badge'], { bg: string; text: string; label: string }> = {
    good: { bg: 'bg-emerald-500/10 border-emerald-500/20', text: 'text-emerald-400', label: `${words}w` },
    over: { bg: 'bg-rose-500/10 border-rose-500/20', text: 'text-rose-400', label: `${words}/${verdict.budget}w` },
    under: { bg: 'bg-amber-500/10 border-amber-500/20', text: 'text-amber-400', label: `${words}/${verdict.budget}w` },
    'no-dialog': { bg: 'bg-[#222] border-white/[0.06]', text: 'text-[#666]', label: 'no dialog' },
    'no-duration': { bg: 'bg-[#222] border-white/[0.06]', text: 'text-[#666]', label: '—' },
  };
  const badge = badgeStyles[verdict.badge];

  const verdictHint: Record<PacingVerdict['badge'], string> = {
    good: `${words} words for ${duration ?? '?'}s — within 2.5 wps target`,
    over: `${words} words is over the ~${verdict.budget}-word budget for ${duration ?? '?'}s. Native audio will likely cut off mid-sentence.`,
    under: `${words} words is under the ~${verdict.budget}-word budget for ${duration ?? '?'}s. Clip will end with a silent stare.`,
    'no-dialog': scene.hasPromptFromInput
      ? 'Prompt will come from upstream — dialog not embedded in this node.'
      : 'No quoted dialog detected in the prompt. If this scene is supposed to have spoken lines, the planner missed it.',
    'no-duration': 'Duration is missing — cannot compute pacing.',
  };

  return (
    <div className="px-3 py-2 hover:bg-white/[0.02] transition-colors">
      <div className="flex items-start gap-2">
        <div className="shrink-0 w-5 h-5 rounded bg-[#2a2a2e] flex items-center justify-center mt-0.5">
          <span className="text-[10px] text-[#aaa] font-semibold">{scene.index}</span>
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[12px] font-medium text-white truncate">
              {scene.label || `Scene ${scene.index}`}
            </span>
            <span
              className={cn(
                'text-[10px] font-mono px-1.5 py-0.5 rounded border',
                badge.bg,
                badge.text,
              )}
              title={verdictHint[verdict.badge]}
            >
              {badge.label}
            </span>
            {duration !== undefined && (
              <span className="text-[10px] text-[#888] font-mono">{duration}s</span>
            )}
            {model && (
              <span className="text-[10px] text-[#666] font-mono">· {model}</span>
            )}
          </div>

          {dialog ? (
            <p
              className={cn(
                'text-[11px] leading-snug mt-0.5 cursor-pointer',
                expanded ? 'text-[#ddd]' : 'text-[#aaa] truncate',
              )}
              onClick={() => setExpanded((v) => !v)}
              title={expanded ? 'Click to collapse' : 'Click to expand'}
            >
              <span className="text-[#666]">&ldquo;</span>{dialog}<span className="text-[#666]">&rdquo;</span>
            </p>
          ) : (
            <p className="text-[11px] text-[#666] italic mt-0.5">
              {verdictHint[verdict.badge]}
            </p>
          )}

          {expanded && verdict.badge !== 'good' && verdict.badge !== 'no-duration' && (
            <p className="text-[10px] text-amber-300/80 mt-1 leading-snug">
              {verdictHint[verdict.badge]}
            </p>
          )}
        </div>

        <button
          onClick={onRegenerate}
          disabled={disabled}
          title={`Regenerate scene ${scene.index} dialog (keeps everything else locked)`}
          className={cn(
            'shrink-0 w-6 h-6 rounded flex items-center justify-center transition-colors',
            'text-[#666] hover:text-[#C15F3C] hover:bg-[#C15F3C]/10',
            'disabled:opacity-40 disabled:cursor-not-allowed',
          )}
        >
          <RefreshCw className={cn('h-3 w-3', disabled && 'animate-spin')} />
        </button>
      </div>
    </div>
  );
}

// ────────────────────────────────────────────────────────────────────────────

interface PlanStepRowProps {
  index: number;
  node: PlannedNode;
  locked: boolean;
  expanded: boolean;
  onToggleLock: () => void;
  onToggleExpand: () => void;
  onConfigChange: (patch: Record<string, unknown>) => void;
}

function PlanStepRow({
  index,
  node,
  locked,
  expanded,
  onToggleLock,
  onToggleExpand,
  onConfigChange,
}: PlanStepRowProps) {
  const summary = nodeSummary(node);

  return (
    <div
      className={cn(
        'rounded-xl border transition-colors',
        locked
          ? 'border-[#C15F3C]/40 bg-[#C15F3C]/5'
          : 'border-white/[0.06] bg-[#151517] hover:border-white/[0.12]',
      )}
    >
      <div className="flex items-start gap-2 px-2.5 py-2">
        <button
          onClick={onToggleExpand}
          className="shrink-0 mt-0.5 w-5 h-5 rounded flex items-center justify-center text-[#777] hover:text-white hover:bg-white/[0.06]"
        >
          {expanded ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
        </button>

        <div className="shrink-0 w-5 h-5 rounded bg-[#2a2a2e] flex items-center justify-center">
          <span className="text-[10px] text-[#aaa] font-semibold">{index}</span>
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[12px] font-medium text-white">
              {node.label || prettyType(node.type)}
            </span>
            <span className="text-[10px] font-mono text-[#666] bg-[#222] px-1 py-0.5 rounded">
              {node.type}
            </span>
            {summary && (
              <span className="text-[11px] text-[#aaa] truncate">· {summary}</span>
            )}
          </div>
          {node.why && (
            <p className="text-[10px] text-[#777] mt-0.5 leading-snug">
              <Info className="h-2.5 w-2.5 inline mr-1 -mt-0.5" />
              {node.why}
            </p>
          )}
        </div>

        <button
          onClick={onToggleLock}
          title={locked ? 'Unlock (allow refinement to change)' : 'Lock (refinement will preserve this step)'}
          className={cn(
            'shrink-0 w-6 h-6 rounded flex items-center justify-center transition-colors',
            locked
              ? 'text-[#C15F3C]'
              : 'text-[#555] hover:text-[#aaa] hover:bg-white/[0.04]',
          )}
        >
          {locked ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
        </button>
      </div>

      {expanded && (
        <div className="border-t border-white/[0.05] px-3 py-2.5 space-y-2">
          <ConfigEditor node={node} onChange={onConfigChange} />
        </div>
      )}
    </div>
  );
}

// ────────────────────────────────────────────────────────────────────────────

function ConfigEditor({
  node,
  onChange,
}: {
  node: PlannedNode;
  onChange: (patch: Record<string, unknown>) => void;
}) {
  const cfg = node.config || {};

  const field = (key: string, label: string, type: 'text' | 'number' = 'text') => {
    const v = cfg[key];
    return (
      <label className="block space-y-1">
        <span className="text-[10px] uppercase tracking-wide text-[#777]">{label}</span>
        <input
          value={(v as string | number | undefined) ?? ''}
          onChange={(e) => {
            const newVal = type === 'number' ? Number(e.target.value) : e.target.value;
            onChange({ [key]: newVal });
          }}
          type={type}
          className="w-full h-7 px-2 bg-[#1f1f22] border border-white/[0.08] rounded-md text-[11px] text-[#e0e0e0] outline-none focus:border-[#C15F3C]"
        />
      </label>
    );
  };

  // Show the most relevant fields per node type
  switch (node.type) {
    case 'llm':
      return (
        <>
          {field('model', 'Model')}
          {field('userPrompt', 'Prompt')}
          {field('skillId', 'Skill')}
        </>
      );
    case 'image_generation':
      return (
        <>
          {field('model', 'Model')}
          {field('aspectRatio', 'Aspect ratio')}
          {field('prompt', 'Prompt')}
        </>
      );
    case 'video_generation':
      return (
        <>
          {field('model', 'Model')}
          {field('duration', 'Duration (s)', 'number')}
          {field('aspectRatio', 'Aspect ratio')}
          {field('prompt', 'Prompt')}
        </>
      );
    case 'audio_generation':
      return (
        <>
          {field('provider', 'Provider')}
          {field('voiceId', 'Voice ID')}
          {field('textTemplate', 'Script')}
        </>
      );
    case 'character':
    case 'influencer':
      return (
        <>
          {field('name', 'Name')}
          {field('characterId', 'Character ID (library)')}
        </>
      );
    case 'text_note':
      return <>{field('content', 'Content')}</>;
    case 'image_deconstruction':
      return (
        <>
          {field('provider', 'Provider')}
          {field('format', 'Format')}
        </>
      );
    default:
      return (
        <pre className="text-[10px] font-mono text-[#888] overflow-x-auto whitespace-pre-wrap break-words">
          {JSON.stringify(cfg, null, 2)}
        </pre>
      );
  }
}

// ────────────────────────────────────────────────────────────────────────────

function nodeSummary(node: PlannedNode): string {
  const c = node.config || {};
  const bits: string[] = [];
  if (c.model) bits.push(String(c.model));
  if (c.duration) bits.push(`${c.duration}s`);
  if (c.aspectRatio) bits.push(String(c.aspectRatio));
  if (c.voiceId) bits.push(`voice: ${String(c.voiceId).slice(0, 16)}`);
  if (c.name) bits.push(String(c.name));
  return bits.join(' · ');
}

function prettyType(type: string): string {
  return type
    .split('_')
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
    .join(' ');
}

