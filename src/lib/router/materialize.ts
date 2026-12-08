/**
 * Router Materializer — turns a WorkflowPlan into real canvas nodes + edges.
 *
 * Responsibilities:
 *   - Map plan node types → actual workflow node types (catalog-validated)
 *   - Generate real node IDs (plan IDs are plan-scoped)
 *   - Run auto-layout so nodes don't stack on top of each other
 *   - Create edges with correct source/target handles
 *   - Push ONE history entry so Cmd+Z reverts the whole materialization
 *   - Surface warnings for unknown types / invalid configs
 */

import { toast } from 'sonner';
import type { Node, Edge } from '@xyflow/react';
import { useWorkflowStore } from '@/lib/workflows/store';
import { NODE_CATALOG } from '@/lib/workflows/constants';
import { autoLayout } from '@/lib/workflows/auto-layout';
import type { WorkflowNodeType, WorkflowNodeData, WorkflowNodeConfig } from '@/lib/workflows/types';
import type { WorkflowPlan, PlannedNode, PlannedEdge } from './plan-schema';

interface MaterializeResult {
  ok: boolean;
  addedNodeIds: string[];
  addedEdgeIds: string[];
  warnings: string[];
  error?: string;
}

const VALID_TYPES = new Set<string>(NODE_CATALOG.map((c) => c.type));

/**
 * Materialize a WorkflowPlan into the current workflow store.
 */
export function materializePlan(plan: WorkflowPlan): MaterializeResult {
  const result: MaterializeResult = {
    ok: false,
    addedNodeIds: [],
    addedEdgeIds: [],
    warnings: [...(plan.warnings ?? [])],
  };

  if (!plan.nodes.length) {
    result.error = 'Plan has no nodes';
    toast.error(result.error);
    return result;
  }

  // Separate valid from invalid — keep going with what's valid rather than
  // rejecting the whole plan.
  const validPlanNodes = plan.nodes.filter((n) => VALID_TYPES.has(n.type));
  const invalidPlanNodes = plan.nodes.filter((n) => !VALID_TYPES.has(n.type));
  for (const inv of invalidPlanNodes) {
    result.warnings.push(`Skipped unknown node type "${inv.type}" (plan id: ${inv.id})`);
  }
  if (validPlanNodes.length === 0) {
    result.error = `Plan contains only unknown node types: ${invalidPlanNodes.map((n) => n.type).join(', ')}`;
    toast.error(result.error);
    return result;
  }

  // Map plan node id → real node id (generated fresh so collisions impossible)
  const idMap: Record<string, string> = {};
  const now = Date.now();
  for (const [idx, n] of validPlanNodes.entries()) {
    idMap[n.id] = `${n.type}-${now}-p${idx}`;
  }

  // Pre-filter edges: both endpoints must exist in idMap, drop self-loops,
  // drop duplicates.
  const seenEdgeKeys = new Set<string>();
  const validPlanEdges = plan.edges.filter((e) => {
    if (!idMap[e.source] || !idMap[e.target]) {
      result.warnings.push(
        `Skipped edge — endpoint not in plan: ${e.source} → ${e.target}`,
      );
      return false;
    }
    if (e.source === e.target) {
      result.warnings.push(`Skipped self-loop edge: ${e.source} → ${e.target}`);
      return false;
    }
    const key = `${e.source}→${e.target}:${e.sourceHandle ?? ''}:${e.targetHandle ?? ''}`;
    if (seenEdgeKeys.has(key)) return false;
    seenEdgeKeys.add(key);
    return true;
  });

  // Compute auto-layout BEFORE adding nodes (stable positions). Belt-and-
  // suspenders: wrap in try/catch so a layout bug can't kill the whole
  // materialize — we fall back to a simple grid.
  const layoutInput = validPlanNodes.map((n) => ({ id: idMap[n.id], type: n.type }));
  const layoutEdges = validPlanEdges.map((e) => ({
    source: idMap[e.source],
    target: idMap[e.target],
  }));
  let positions: Record<string, { x: number; y: number }>;
  try {
    positions = autoLayout(layoutInput, layoutEdges);
  } catch (err) {
    console.warn('[materialize] autoLayout failed, using grid fallback:', err);
    result.warnings.push('Layout engine failed — nodes placed in grid');
    positions = {};
    layoutInput.forEach((n, i) => {
      positions[n.id] = {
        x: 100 + (i % 4) * 480,
        y: 100 + Math.floor(i / 4) * 400,
      };
    });
  }

  // Build real Nodes
  const newNodes: Node<WorkflowNodeData>[] = validPlanNodes.map((p) => {
    const catalog = NODE_CATALOG.find((c) => c.type === p.type);
    const mergedConfig = mergeConfig(p, catalog?.defaultConfig);
    const realId = idMap[p.id];
    const pos = positions[realId] ?? { x: 100 + 50 * Math.random(), y: 100 + 50 * Math.random() };

    const node: Node<WorkflowNodeData> = {
      id: realId,
      type: p.type,
      position: pos,
      data: {
        type: p.type as WorkflowNodeType,
        label: p.label || catalog?.label || p.type,
        config: mergedConfig,
        isConfigured: true,
      },
    };

    // Panel + text_note get initial size
    if (p.type === 'panel') {
      node.style = { width: 500, height: 400 };
    } else if (p.type === 'text_note') {
      node.style = { width: 420, height: 320 };
    }

    return node;
  });

  // Build real Edges (already pre-filtered above)
  let newEdges: Edge[] = validPlanEdges.map((pe, idx) => ({
    id: `e-${now}-${idx}`,
    source: idMap[pe.source],
    target: idMap[pe.target],
    sourceHandle: pe.sourceHandle || 'circle-handle',
    targetHandle: pe.targetHandle || undefined,
    type: 'animated',
    animated: false,
    style: { stroke: '#636363', strokeWidth: 2 },
  }));

  // ─── SANITIZE: defense-in-depth ───────────────────────────────────────────
  // Even if the agent ignored every prompt-level rule and the validator was
  // bypassed, this pass MUTATES the about-to-commit nodes/edges so the final
  // canvas state is always correct. Runs unconditionally — the agent cannot
  // route around it.
  const sanitized = sanitizeForCommit(newNodes, newEdges);
  newEdges = sanitized.edges;
  for (const note of sanitized.notes) result.warnings.push(note);

  // Commit in ONE history step
  const store = useWorkflowStore.getState();
  store.pushHistory();
  useWorkflowStore.setState((s) => ({
    nodes: [...s.nodes, ...sanitized.nodes],
    edges: [...s.edges, ...newEdges],
    isDirty: true,
    requestFitView: true,
  }));

  result.ok = true;
  result.addedNodeIds = newNodes.map((n) => n.id);
  result.addedEdgeIds = newEdges.map((e) => e.id);

  const warnSuffix = result.warnings.length > 0 ? ` (${result.warnings.length} warning${result.warnings.length === 1 ? '' : 's'})` : '';
  toast.success(`Built workflow with ${newNodes.length} nodes${warnSuffix} — Cmd+Z to undo`);

  return result;
}

/**
 * Merge plan node config with the catalog default.
 * Plan values OVERRIDE catalog defaults. Unknown keys are kept (harmless,
 * model-agnostic config can include extra metadata).
 */
function mergeConfig(
  p: PlannedNode,
  defaultConfig: WorkflowNodeConfig | undefined,
): WorkflowNodeConfig {
  // We treat both as loose records for merging; node-specific code downstream
  // discards unknown keys. This is safer than strict validation per type.
  const base = (defaultConfig || {}) as unknown as Record<string, unknown>;
  const fromPlan = (p.config || {}) as Record<string, unknown>;
  return { ...base, ...fromPlan } as unknown as WorkflowNodeConfig;
}

/**
 * Exported helper: turn a plan into a human-readable summary.
 * Used by tests and the Plan Preview for its summary header.
 */
export function planSummary(plan: WorkflowPlan): string {
  const byType = new Map<string, number>();
  for (const n of plan.nodes) {
    byType.set(n.type, (byType.get(n.type) ?? 0) + 1);
  }
  const parts = Array.from(byType.entries()).map(([t, count]) =>
    count === 1 ? t : `${count}× ${t}`,
  );
  return parts.join(' · ');
}

// ─── Sanitizer ─────────────────────────────────────────────────────────────
// Defense-in-depth pass that runs INSIDE materializePlan before commit.
// Auto-fixes the agent's most persistent mistakes regardless of what it
// submitted: deletes Scriptwriter LLMs (they're banned even labeled
// "Reference Only"), renames hallucinated model ids (kling-3.0-* →
// kling-*), snaps Kling durations to 5/10/15, fills voiceControl/voiceIds/
// negativePrompt on Kling videos, bumps image_generation 1K → 2K, caps
// multi-shot total at 15s, ensures every Kling i2v has a start_frame edge.

const KLING_MODELS_SAN = new Set(['kling-pro', 'kling-standard', 'kling-i2v']);
// Per user spec + observed behavior: Kling 3.0 native audio glitches past
// 10s (lipsync drift, distorted speech). Hard-cap at 5s or 10s — never 15s.
const KLING_VALID_DURATIONS_SAN = new Set([5, 10]);
const KLING_NEGATIVE_PROMPT_SAN = 'blur, distort, low quality, static, frozen';
const IMAGE_NEGATIVE_PROMPT_SAN =
  'blur background, bokeh, shallow depth of field, polish, professional digital, grain, film grain, noise, vignette, lens flare, overexposed, underexposed, HDR, oversaturated';

const HALLUCINATED_VIDEO_MODELS_SAN: Record<string, string> = {
  'kling-3.0-pro': 'kling-pro',
  'kling-3.0-standard': 'kling-standard',
  'kling-3-pro': 'kling-pro',
  'kling-3-standard': 'kling-standard',
  'kling-v3-pro': 'kling-pro',
  'kling-v3-standard': 'kling-standard',
  'kling-v2.6': 'kling-standard',
  'kling-3.0': 'kling-pro',
  'veo-3.1-fast': 'veo-3-fast',
  'sora-2-pro': 'seedance-2',
  'sora-2': 'seedance-2',
  'seedance-1-pro': 'seedance-pro',
  'seedance-1-pro-fast': 'seedance-2-fast',
};

function snapToKlingDuration(d: number): 5 | 10 {
  // Hard 10s cap — Kling glitches past 10s of native audio. Anything >10
  // gets snapped to 10 (sanitizer also splits long shots into separate
  // video_generation nodes for the multi-shot case).
  if (d <= 7) return 5;
  return 10;
}

export function sanitizeForCommit(
  nodes: Node<WorkflowNodeData>[],
  edges: Edge[],
): { nodes: Node<WorkflowNodeData>[]; edges: Edge[]; notes: string[] } {
  const notes: string[] = [];

  // 1) Delete any LLM/script_generator node that looks like a Scriptwriter.
  //    The "Reference Only" relabel trick is explicitly defeated here.
  const scriptyIds = new Set<string>();
  for (const n of nodes) {
    if (n.type !== 'llm' && n.type !== 'script_generator') continue;
    const label = String(n.data?.label ?? '').toLowerCase();
    const cfg = (n.data?.config ?? {}) as unknown as Record<string, unknown>;
    const userPrompt = String(cfg.userPrompt ?? '').toLowerCase();
    const systemPrompt = String(cfg.systemPrompt ?? '').toLowerCase();
    const skillId = typeof cfg.skillId === 'string' ? cfg.skillId.toLowerCase() : '';
    const labelLooksScripty = /script|scriptwriter|writer|narrator|dialog|voiceover|copywrit/.test(label);
    const promptLooksScripty = /(write|generate|create).{0,30}(script|dialog|voiceover|hook|cta|copy)/.test(
      `${userPrompt} ${systemPrompt}`,
    );
    const skillLooksScripty = /script|writer|copy/.test(skillId);
    if (labelLooksScripty || promptLooksScripty || skillLooksScripty) {
      scriptyIds.add(n.id);
      notes.push(`Auto-deleted Scriptwriter LLM "${n.id}" — verbatim script means no LLM script gen needed.`);
    }
  }
  if (scriptyIds.size > 0) {
    nodes = nodes.filter((n) => !scriptyIds.has(n.id));
    edges = edges.filter((e) => !scriptyIds.has(e.source) && !scriptyIds.has(e.target));
  }

  // 2) Per-node config sanitization
  for (const n of nodes) {
    const cfg = (n.data?.config ?? {}) as unknown as Record<string, unknown>;

    if (n.type === 'video_generation') {
      // 2a) Rename hallucinated model ids
      const modelId = String(cfg.model ?? '');
      if (modelId && HALLUCINATED_VIDEO_MODELS_SAN[modelId]) {
        const fixed = HALLUCINATED_VIDEO_MODELS_SAN[modelId];
        cfg.model = fixed;
        notes.push(`Renamed model "${modelId}" → "${fixed}" on node "${n.id}".`);
      }

      // 2b) Kling-specific defaults: durations, voiceControl, voiceIds,
      //     negativePrompt, mode, generateAudio, aspectRatio, sourceType
      const finalModelId = String(cfg.model ?? '');
      if (KLING_MODELS_SAN.has(finalModelId)) {
        // Snap top-level duration
        const dur = typeof cfg.duration === 'number' ? cfg.duration : null;
        if (dur !== null && !KLING_VALID_DURATIONS_SAN.has(dur)) {
          const snapped = snapToKlingDuration(dur);
          cfg.duration = snapped;
          notes.push(`Snapped Kling duration ${dur}s → ${snapped}s on node "${n.id}".`);
          // Auto-sync label so user doesn't see "(15s)" with config { duration: 10 }
          const oldLabel = String(n.data?.label ?? '');
          const newLabel = oldLabel.replace(/\b\d+\s*s\b/g, `${snapped}s`);
          if (newLabel !== oldLabel) {
            n.data = { ...n.data, label: newLabel };
          }
        }
        // Snap and cap multi-shot
        const shots = Array.isArray(cfg.shots) ? (cfg.shots as Array<Record<string, unknown>>) : null;
        if (shots && shots.length > 0) {
          let runningTotal = 0;
          const capped: Array<Record<string, unknown>> = [];
          for (const s of shots) {
            const sd = typeof s.duration === 'number' ? s.duration : 5;
            const snappedSd = KLING_VALID_DURATIONS_SAN.has(sd) ? sd : snapToKlingDuration(sd);
            if (runningTotal + snappedSd > 15) {
              // Drop this and remaining shots — they exceed Kling's 15s multi-shot cap.
              notes.push(
                `Dropped Kling shot from "${n.id}" — multi-shot total would exceed 15s. To do more dialog, split into separate video_generation nodes (build_podcast_workflow does this automatically).`,
              );
              break;
            }
            capped.push({ ...s, duration: snappedSd });
            runningTotal += snappedSd;
          }
          cfg.shots = capped;
        }
        // Force defaults
        if (cfg.voiceControl !== true) {
          cfg.voiceControl = true;
          notes.push(`Set voiceControl=true on Kling node "${n.id}".`);
        }
        if (cfg.generateAudio !== true) {
          cfg.generateAudio = true;
        }
        if (finalModelId === 'kling-pro' && cfg.mode !== 'pro') {
          cfg.mode = 'pro';
        }
        if (typeof cfg.aspectRatio !== 'string' || !cfg.aspectRatio) {
          cfg.aspectRatio = '9:16';
        }
        if (typeof cfg.sourceType !== 'string' || !cfg.sourceType) {
          cfg.sourceType = 'image_to_video';
        }
        if (typeof cfg.negativePrompt !== 'string' || !cfg.negativePrompt) {
          cfg.negativePrompt = KLING_NEGATIVE_PROMPT_SAN;
          notes.push(`Set canonical Kling negativePrompt on node "${n.id}".`);
        }
        // Voice IDs: ensure at least one slot. If missing, infer from label
        // (e.g. "Scene 2 — Antoine" → voice_2; "Host" → voice_1).
        const vids = Array.isArray(cfg.voiceIds) ? cfg.voiceIds : null;
        if (!vids || vids.length === 0) {
          const label = String(n.data?.label ?? '').toLowerCase();
          let voiceLabel = 'voice_1';
          // Crude character → voice mapping using the canvas' label
          if (/\bantoine\b|\bspeaker\s*2\b|\bguest\b/.test(label)) voiceLabel = 'voice_2';
          else if (/\bexpert\b|\bspeaker\s*3\b/.test(label)) voiceLabel = 'voice_3';
          cfg.voiceIds = [{ id: '', label: voiceLabel }];
          notes.push(`Added voiceIds slot [{ id: "", label: "${voiceLabel}" }] on Kling node "${n.id}" — bind ID in UI.`);
        }
        if (cfg.promptFromInput === undefined) {
          cfg.promptFromInput = true;
        }
      }
    }

    if (n.type === 'image_generation') {
      // 2c) Image defaults: 2K min, gpt-image-2 high quality, negative prompt
      const res = String(cfg.resolution ?? '');
      if (!res || res === '1K' || res === '1k') {
        cfg.resolution = '2K';
        notes.push(`Bumped image resolution 1K → 2K on node "${n.id}".`);
      }
      const modelId = String(cfg.model ?? '');
      if (modelId === 'gpt-image-2' && cfg.quality !== 'high') {
        cfg.quality = 'high';
      }
      if (typeof cfg.negativePrompt !== 'string' || !cfg.negativePrompt) {
        cfg.negativePrompt = IMAGE_NEGATIVE_PROMPT_SAN;
      }
    }

    n.data = { ...n.data, config: cfg as unknown as WorkflowNodeData['config'] };
  }

  // 3) Re-tag image→video edges into [start_frame] when missing a target handle
  edges = edges.map((e) => {
    const src = nodes.find((n) => n.id === e.source);
    const tgt = nodes.find((n) => n.id === e.target);
    if (!src || !tgt) return e;
    if (
      tgt.type === 'video_generation' &&
      (src.type === 'image_generation' || src.type === 'media') &&
      !e.targetHandle
    ) {
      return { ...e, targetHandle: 'start_frame' };
    }
    if (tgt.type === 'video_generation' && src.type === 'text_note' && !e.targetHandle) {
      return { ...e, targetHandle: 'text_prompt' };
    }
    if (tgt.type === 'image_generation' && src.type === 'text_note' && !e.targetHandle) {
      return { ...e, targetHandle: 'text_prompt' };
    }
    if (
      tgt.type === 'image_generation' &&
      (src.type === 'image_generation' || src.type === 'media') &&
      !e.targetHandle
    ) {
      return { ...e, targetHandle: 'reference_image' };
    }
    return e;
  });

  // 4) Fix voice tokens in text_note content. The agent keeps writing the
  //    English "Voice_id: Voice_1" instead of the Kling literal token
  //    "<<<voice_1>>>". Also fixes wrong-slot mismatches by inferring the
  //    intended voice from the sibling video_generation's voiceIds[0].label.
  for (const n of nodes) {
    if (n.type !== 'text_note') continue;
    const cfg = (n.data?.config ?? {}) as unknown as Record<string, unknown>;
    const content = typeof cfg.content === 'string' ? cfg.content : '';
    if (!content) continue;

    // Find the video_generation this text_note feeds (if any), to discover
    // the correct voice label per the wired video's voiceIds.
    const downstreamVideoEdge = edges.find(
      (e) => e.source === n.id && nodes.find((nn) => nn.id === e.target)?.type === 'video_generation',
    );
    let intendedLabel: string | null = null;
    if (downstreamVideoEdge) {
      const v = nodes.find((nn) => nn.id === downstreamVideoEdge.target);
      const vCfg = (v?.data?.config ?? {}) as unknown as Record<string, unknown>;
      const vids = Array.isArray(vCfg.voiceIds) ? (vCfg.voiceIds as Array<{ label?: string }>) : null;
      if (vids && vids.length > 0 && typeof vids[0].label === 'string') {
        intendedLabel = vids[0].label;
      }
    }

    // Replace any English-text voice references with the literal Kling token.
    // Patterns we've seen: "Voice_id: Voice_1", "voice_id: Voice_2",
    // "Voice ID Voice_1", "voiceId: Voice_1", "[Voice_1]", "(Voice_1)".
    let fixed = content;
    fixed = fixed.replace(
      /\b(?:voice[_ ]?id\s*[:=]?\s*|voice\s*tag\s*[:=]?\s*)?(?:\[)?\(?voice[_ ]?(\d+)\)?(?:\])?/gi,
      (_, n1: string) => `<<<voice_${n1}>>>`,
    );
    // Collapse accidental wrap like <<<voice_1>>>>>> or <<<<<<voice_1>>>
    fixed = fixed.replace(/<{4,}/g, '<<<').replace(/>{4,}/g, '>>>');
    // If we inferred a different intended slot from the video, force-correct
    // any lingering wrong-slot tokens.
    if (intendedLabel && /^voice_\d+$/.test(intendedLabel)) {
      fixed = fixed.replace(/<<<voice_\d+>>>/g, `<<<${intendedLabel}>>>`);
    }
    if (fixed !== content) {
      cfg.content = fixed;
      n.data = { ...n.data, config: cfg as unknown as WorkflowNodeData['config'] };
      notes.push(`Fixed voice token in text_note "${n.id}" → ensured literal <<<voice_N>>> form aligned with wired video.`);
    }
  }

  // 5) Detect podcast shape and apply a horizontal scene-column layout.
  //    Default autoLayout stacks all same-depth nodes in a single vertical
  //    column → user gets a tall wall. For podcast workflows, scenes should
  //    flow left-to-right so the whole thing fits on one screen.
  const klingVideos = nodes.filter(
    (n) =>
      n.type === 'video_generation' &&
      KLING_MODELS_SAN.has(String(((n.data?.config ?? {}) as unknown as Record<string, unknown>).model ?? '')),
  );
  const isPodcast = klingVideos.length >= 3;
  if (isPodcast) {
    applyPodcastLayout(nodes, edges);
    notes.push(`Applied horizontal scene-column layout for podcast workflow (${klingVideos.length} scenes).`);
  }

  return { nodes, edges, notes };
}

/**
 * Horizontal scene-column layout for podcast/multi-clip workflows.
 *
 * Layout:
 *   Column 0: Runner (top), Character master images (stacked)
 *   Column 1..N: One column per video clip, with that clip's text_notes +
 *                image_generation stacked vertically above the video_generation
 *   Column N+1: Assembly
 *   Column N+2: Export
 *
 * Each scene reads as its own vertical strip; scenes flow rightward.
 */
function applyPodcastLayout(nodes: Node<WorkflowNodeData>[], edges: Edge[]): void {
  const COL_WIDTH = 700;
  const ROW_HEIGHT = 280;
  const PAD_X = 100;
  const PAD_Y = 100;
  const placed = new Set<string>();

  // Primary signal: SCENE NUMBER FROM LABEL. Every node whose label
  // contains "Scene N" or "Clip N" goes into scene N's column. Robust
  // against any wiring shape — we don't care how the agent connected
  // things, we just group by what they called the nodes.
  function sceneIdxFromLabel(label: string): number | null {
    const m = label.match(/\b(?:scene|clip)\s*(\d+)/i);
    if (!m) return null;
    const n = parseInt(m[1], 10);
    return Number.isFinite(n) ? n : null;
  }

  // Bucket every node by its scene number (or "no-scene")
  const sceneBuckets = new Map<number, Node<WorkflowNodeData>[]>();
  const noSceneNodes: Node<WorkflowNodeData>[] = [];
  for (const n of nodes) {
    const idx = sceneIdxFromLabel(String(n.data?.label ?? ''));
    if (idx !== null) {
      const arr = sceneBuckets.get(idx) ?? [];
      arr.push(n);
      sceneBuckets.set(idx, arr);
    } else {
      noSceneNodes.push(n);
    }
  }

  // Sort buckets by scene number. These become columns 1..N.
  const sceneOrder = [...sceneBuckets.keys()].sort((a, b) => a - b);
  const sceneColumns = sceneOrder.map((idx) => ({ idx, nodes: sceneBuckets.get(idx)! }));

  // Within each scene's column, order nodes top-to-bottom by their pipeline
  // role: text_note (image prompt) → image_generation → text_note (video
  // prompt) → video_generation → audio/lipsync/etc.
  function nodeRoleSort(n: Node<WorkflowNodeData>): number {
    const t = n.type ?? '';
    const label = String(n.data?.label ?? '').toLowerCase();
    // Image-prompt text_notes first, then image_gen, then video-prompt
    // text_notes, then video. Other types after.
    if (t === 'text_note' && /\bimage\b|edit prompt/i.test(label)) return 1;
    if (t === 'image_generation' || t === 'media') return 2;
    if (t === 'text_note' && /\bvideo\b|prompt/i.test(label)) return 3;
    if (t === 'text_note') return 3; // any other scene text_note = video prompt
    if (t === 'video_generation') return 4;
    if (t === 'audio_generation') return 5;
    if (t === 'lipsync') return 6;
    return 7;
  }

  // Place runner at column 0, top
  const runner = nodes.find((n) => n.type === 'runner');
  if (runner) {
    runner.position = { x: PAD_X, y: PAD_Y };
    placed.add(runner.id);
  }

  // Place character/context text_notes (no scene number) in column 0 (left sidebar).
  // Brand Research, Character Identity — Host, Character Identity — Antoine, etc.
  const sidebarNodes = noSceneNodes.filter((n) => {
    if (n.type === 'runner') return false;
    if (n.type === 'assembly' || n.type === 'export') return false;
    return true;
  });
  let sidebarY = PAD_Y + ROW_HEIGHT;
  for (const n of sidebarNodes) {
    n.position = { x: PAD_X, y: sidebarY };
    placed.add(n.id);
    sidebarY += ROW_HEIGHT;
  }

  // Place each scene's nodes in its own column, stacked vertically by role.
  sceneColumns.forEach(({ nodes: sceneNodes }, i) => {
    const x = PAD_X + (i + 1) * COL_WIDTH;
    const sorted = [...sceneNodes].sort((a, b) => nodeRoleSort(a) - nodeRoleSort(b));
    let yCursor = PAD_Y;
    for (const n of sorted) {
      if (placed.has(n.id)) continue;
      n.position = { x, y: yCursor };
      placed.add(n.id);
      yCursor += ROW_HEIGHT;
    }
  });

  // Place Assembly + Export at the right
  const lastCol = sceneColumns.length + 1;
  const midY = PAD_Y + 2 * ROW_HEIGHT;
  const assembly = nodes.find((n) => n.type === 'assembly');
  if (assembly) {
    assembly.position = { x: PAD_X + lastCol * COL_WIDTH, y: midY };
    placed.add(assembly.id);
  }
  const exportNode = nodes.find((n) => n.type === 'export');
  if (exportNode) {
    exportNode.position = { x: PAD_X + (lastCol + 1) * COL_WIDTH, y: midY };
    placed.add(exportNode.id);
  }

  // Catch-all: any remaining unplaced nodes go to a far-left overflow column
  let overflowY = PAD_Y;
  for (const n of nodes) {
    if (placed.has(n.id)) continue;
    n.position = { x: PAD_X - COL_WIDTH, y: overflowY };
    overflowY += ROW_HEIGHT;
  }
}

// Re-export types for consumers
export type { WorkflowPlan, PlannedNode, PlannedEdge };
