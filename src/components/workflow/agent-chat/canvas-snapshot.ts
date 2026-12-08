'use client';

/**
 * Builds a compact JSON snapshot of the current canvas for injection into
 * the agent system prompt. Must stay well under the 40 KB server cap
 * (bodySchema.canvasState max 40_000 chars).
 *
 * We include node ids, types, labels, a config digest, and edges — enough
 * for the model to "see" the graph without blowing context.
 */

import { useWorkflowStore } from '@/lib/workflows/store';

const MAX_CHARS = 32_000;

export function buildCanvasSnapshot(): string {
  const s = useWorkflowStore.getState();
  const snapshot = {
    nodeCount: s.nodes.length,
    edgeCount: s.edges.length,
    selectedNodeId: s.selectedNodeId,
    nodes: s.nodes.map((n) => ({
      id: n.id,
      type: (n.type as string) ?? n.data?.type ?? 'unknown',
      label: n.data?.label ?? '',
      isConfigured: n.data?.isConfigured ?? false,
      config: digestConfig(n.data?.config as unknown as Record<string, unknown> | undefined),
    })),
    edges: s.edges.map((e) => ({
      source: e.source,
      target: e.target,
      sourceHandle: e.sourceHandle ?? null,
      targetHandle: e.targetHandle ?? null,
    })),
  };

  let json = JSON.stringify(snapshot);
  if (json.length <= MAX_CHARS) return json;

  // Too large — drop config digests and retry.
  json = JSON.stringify({
    ...snapshot,
    nodes: snapshot.nodes.map((n) => ({ id: n.id, type: n.type, label: n.label })),
    _truncated: 'configs omitted to fit token budget',
  });
  return json.slice(0, MAX_CHARS);
}

function digestConfig(
  cfg: Record<string, unknown> | undefined,
): Record<string, unknown> {
  if (!cfg) return {};
  const out: Record<string, unknown> = {};
  const KEEP = [
    'model',
    'duration',
    'aspectRatio',
    'quality',
    'voice',
    'voiceId',
    'backend',
    'provider',
    'format',
    'resolution',
    'shotType',
  ];
  for (const k of KEEP) if (k in cfg) out[k] = cfg[k];
  const PREVIEW = ['prompt', 'content', 'script', 'systemPrompt', 'userPrompt'];
  for (const k of PREVIEW) {
    const v = cfg[k];
    if (typeof v === 'string' && v.length > 0) {
      out[`${k}_preview`] = v.length > 160 ? v.slice(0, 160) + '…' : v;
    }
  }
  if (Array.isArray(cfg.shots)) out.shots_count = cfg.shots.length;
  if (Array.isArray(cfg.elements)) out.elements_count = cfg.elements.length;
  return out;
}
