/**
 * Turns template JSON into the node/edge shape the canvas stores.
 *
 * Shared by the /templates page (clone into a new workflow), the MCP
 * clone_template tool and scripts/test-templates.ts, so the test exercises the
 * exact same normalisation the app uses. Pure module: no React, no store.
 */

import type { WorkflowNodeType } from './types';

/** Legacy / hyphenated node type names → canonical catalog type. */
export const NODE_TYPE_ALIASES: Record<string, WorkflowNodeType> = {
  'image-generation': 'image_generation',
  'video-generation': 'video_generation',
  'audio-generation': 'audio_generation',
  'script-generator': 'script_generator',
  'smart-ads-generator': 'smart_ads_generator',
  'video-clone': 'video_clone',
  'video-remake': 'video_remake',
  'influencer-swap': 'influencer_swap',
  'content-reference': 'content_reference',
  'youtube-scraper': 'youtube_scraper',
  'tiktok-scraper': 'tiktok_scraper',
  'instagram-scraper': 'instagram_scraper',
  'web-scraper': 'web_scraper',
  'text-note': 'text_note',
  'face-swap': 'face_swap',
  'video-extend': 'video_extend',
  'ugc-generator': 'ugc_generator',
  'audio-video-merge': 'audio_video_merge',
  'voice-isolate': 'voice_isolate',
  'voice-clone': 'voice_clone',
  'image-deconstruction': 'image_deconstruction',
  // Legacy: removed video_output node migrates to video_generation
  'video-output': 'video_generation',
  'video_output': 'video_generation',
};

/** Canonical node type for any spelling (alias table first, then hyphens → underscores). */
export function normalizeNodeType(rawType: string): string {
  return NODE_TYPE_ALIASES[rawType] ?? rawType.replace(/-/g, '_');
}

interface SlotLike {
  id: string;
  accepts?: string[];
}

interface CatalogLike {
  type: string;
  inputSlots?: SlotLike[];
}

/**
 * Best-effort target-handle inference for template edges that do not name a
 * targetHandle. Explicit handles always win.
 */
export function inferTargetHandle(
  catalog: Map<string, CatalogLike | undefined>,
  sourceType: string,
  targetType: string,
  explicit: string | null | undefined,
): string | undefined {
  if (explicit) return explicit;
  const target = catalog.get(targetType);
  const slots = target?.inputSlots;
  if (!slots || slots.length === 0) return undefined;
  const isImage = ['image_generation', 'media'].includes(sourceType);
  const isVideo = ['video_generation', 'lipsync', 'assembly'].includes(sourceType);
  const isAudio = ['audio_generation'].includes(sourceType);
  const isText = ['llm', 'text_note', 'script_generator', 'text_splitter'].includes(sourceType);
  const findByAccept = (kind: string) => slots.find((s) => s.accepts?.includes(kind))?.id;
  if (isImage) return findByAccept('image') || slots[0]?.id;
  if (isVideo) return findByAccept('video') || slots[0]?.id;
  if (isAudio) return findByAccept('audio') || slots[0]?.id;
  if (isText) return findByAccept('text') || slots[0]?.id;
  return slots[0]?.id;
}

export interface PreparedTemplate {
  nodes: Record<string, unknown>[];
  edges: Record<string, unknown>[];
}

/**
 * Parse a JSON template and normalise it for the canvas: canonical node
 * types, default sourceHandle, inferred targetHandle. Positions are left as-is
 * (callers run auto-layout).
 */
export function prepareTemplateJson(json: string, catalogEntries: CatalogLike[]): PreparedTemplate {
  const catalog = new Map<string, CatalogLike | undefined>(catalogEntries.map((c) => [c.type, c]));
  const data = JSON.parse(json) as { nodes?: Record<string, unknown>[]; edges?: Record<string, unknown>[] };
  const nodes: Record<string, unknown>[] = (data.nodes || []).map((node) => ({
    ...node,
    type: typeof node.type === 'string' ? normalizeNodeType(node.type) : node.type,
  }));
  const typeById = new Map<string, string>(nodes.map((n) => [n.id as string, n.type as string]));
  const edges = (data.edges || []).map((edge) => {
    const sourceType = typeById.get(edge.source as string) ?? '';
    const targetType = typeById.get(edge.target as string) ?? '';
    const targetHandle = inferTargetHandle(
      catalog,
      sourceType,
      targetType,
      edge.targetHandle as string | null | undefined,
    );
    return { ...edge, sourceHandle: (edge.sourceHandle as string) || 'circle-handle', targetHandle };
  });
  return { nodes, edges };
}

/** Short chip label per node type, used on template cover cards. */
const CHAIN_LABELS: Record<string, string> = {
  media: 'Image',
  influencer: 'Actor',
  llm: 'Script',
  text_splitter: 'Split',
  script_generator: 'Hooks',
  audio_generation: 'Voice',
  lipsync: 'Lipsync',
  video_generation: 'Video',
  image_generation: 'Image Gen',
  assembly: 'Merge',
  upscaler: 'Upscale',
  mirage: 'Captions',
  export: 'Export',
  content_reference: 'Reference',
  face_swap: 'Face Swap',
};

const CHAIN_SKIP = new Set(['runner', 'text_note', 'panel']);

/**
 * Derive a short left-to-right chain of labelled steps from a template graph,
 * e.g. ['Script', 'Voice', 'Lipsync', 'Export']. Nodes are grouped by depth;
 * parallel copies of the same step collapse to "Video x3".
 */
export function deriveTemplateChain(json: string, override?: Record<string, string>): string[] {
  let data: { nodes?: { id: string; type: string; data?: { label?: string } }[]; edges?: { source: string; target: string }[] };
  try {
    data = JSON.parse(json);
  } catch {
    return [];
  }
  const nodes = (data.nodes || []).map((n) => ({ ...n, type: normalizeNodeType(n.type) }));
  const keep = new Set(nodes.filter((n) => !CHAIN_SKIP.has(n.type)).map((n) => n.id));
  const edges = (data.edges || []).filter((e) => keep.has(e.source) && keep.has(e.target));
  const depth = new Map<string, number>();
  const incoming = new Map<string, string[]>();
  for (const e of edges) incoming.set(e.target, [...(incoming.get(e.target) || []), e.source]);
  const visit = (id: string, seen: Set<string>): number => {
    if (depth.has(id)) return depth.get(id)!;
    if (seen.has(id)) return 0;
    seen.add(id);
    const parents = incoming.get(id) || [];
    const d = parents.length === 0 ? 0 : Math.max(...parents.map((p) => visit(p, seen))) + 1;
    depth.set(id, d);
    return d;
  };
  const kept = nodes.filter((n) => keep.has(n.id));
  for (const n of kept) visit(n.id, new Set());
  const levels: string[][] = [];
  for (const n of kept) {
    const d = depth.get(n.id) ?? 0;
    (levels[d] ||= []).push(n.type);
  }
  const labels = { ...CHAIN_LABELS, ...(override || {}) };
  const chain: string[] = [];
  for (const level of levels) {
    if (!level) continue;
    const counts = new Map<string, number>();
    for (const t of level) counts.set(t, (counts.get(t) || 0) + 1);
    const parts = [...counts.entries()].map(([t, c]) => {
      const label = labels[t] || t.replace(/_/g, ' ');
      return c > 1 ? `${label} x${c}` : label;
    });
    const part = parts.join(' + ');
    if (chain[chain.length - 1] !== part) chain.push(part);
  }
  return chain;
}
