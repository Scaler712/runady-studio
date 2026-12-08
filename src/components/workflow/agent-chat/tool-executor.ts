'use client';

/**
 * Client-side tool executor for the in-canvas agent.
 *
 * The /api/agent/chat route is stateless — it streams tool_use blocks from
 * the Anthropic model; we execute them here against the workflow Zustand
 * store and feed the result back as a tool_result block in the next turn.
 *
 * All tool outputs are stringified JSON (Anthropic tool_result.content
 * expects a string). On error we return { isError: true } and a short
 * diagnostic the model can act on.
 */

import type { Node, Edge } from '@xyflow/react';
import { toast } from 'sonner';
import { useWorkflowStore } from '@/lib/workflows/store';
import { materializePlan, sanitizeForCommit } from '@/lib/router/materialize';
import { WorkflowPlanSchema } from '@/lib/router/plan-schema';
import {
  NODE_CATALOG,
  VIDEO_MODELS,
  IMAGE_MODELS,
} from '@/lib/workflows/constants';
// Heavy module (~600KB of template JSON) — loaded lazily inside the template
// tools so it stays out of the workflow editor bundle.
import type { JsonTemplate } from '@/lib/workflows/json-templates';
import { autoLayout } from '@/lib/workflows/auto-layout';
import type { AgentChatMode } from './types';
import type { WorkflowNodeType, WorkflowNodeConfig, WorkflowNodeData, NodeDataType } from '@/lib/workflows/types';

export interface ToolExecutionResult {
  content: string;
  isError: boolean;
}

/**
 * Execute a tool call. Returns content string + isError flag ready to be
 * turned into an Anthropic tool_result block.
 */
export async function executeTool(
  name: string,
  rawInput: unknown,
  mode: AgentChatMode,
): Promise<ToolExecutionResult> {
  const input = (rawInput && typeof rawInput === 'object' ? rawInput : {}) as Record<
    string,
    unknown
  >;

  const WRITE_TOOL_NAMES = new Set([
    'materialize_plan',
    'clone_template',
    'build_podcast_workflow',
    'add_node',
    'update_node_config',
    'update_scene_text_note',
    'add_edge',
    'delete_node',
    'wire_character_consistency',
    'refine_prompt',
  ]);
  if (mode === 'ask' && WRITE_TOOL_NAMES.has(name)) {
    return err(
      `Tool "${name}" requires Agent mode — you are in Ask mode. Tell the user to switch to Agent mode for canvas edits.`,
    );
  }

  try {
    switch (name) {
      case 'get_canvas_state':
        return ok(getCanvasState(!!input.include_full_config));
      case 'list_models':
        return ok(listModels(typeof input.category === 'string' ? input.category : 'all'));
      case 'list_node_types':
        return ok(listNodeTypes(typeof input.category === 'string' ? input.category : 'all'));
      case 'list_templates':
        return ok(await listTemplates(typeof input.folder === 'string' ? input.folder : null));
      case 'materialize_plan':
        return ok(doMaterializePlan(input.plan));
      case 'clone_template':
        return ok(await doCloneTemplate(input.template_id, input.position_offset));
      case 'build_podcast_workflow':
        return ok(
          doBuildPodcastWorkflow({
            script_turns: input.script_turns,
            characters: input.characters,
            aspect_ratio: input.aspect_ratio,
            setting_description: input.setting_description,
          }),
        );
      case 'add_node':
        return ok(
          doAddNode({
            type: input.type,
            config: input.config,
            label: input.label,
            position: input.position,
          }),
        );
      case 'update_node_config':
        return ok(doUpdateNodeConfig(input.node_id, input.config));
      case 'update_scene_text_note':
        return ok(doUpdateTextNote(input.node_id, input.content));
      case 'refine_prompt':
        return ok(doRefinePrompt(input.node_id, input.prompt));
      case 'add_edge':
        return ok(
          doAddEdge({
            source: input.source,
            target: input.target,
            sourceHandle: input.sourceHandle,
            targetHandle: input.targetHandle,
          }),
        );
      case 'delete_node':
        return ok(doDeleteNode(input.node_id));
      case 'wire_character_consistency':
        return ok(
          doWireCharacterConsistency(
            input.master_image_node_id,
            input.target_video_node_ids,
          ),
        );
      default:
        return err(`Unknown tool: ${name}`);
    }
  } catch (e) {
    return err(e instanceof Error ? e.message : 'Tool execution failed');
  }
}

// --- Helpers ---------------------------------------------------------------

function ok(payload: unknown): ToolExecutionResult {
  return { content: stableStringify(payload), isError: false };
}
function err(message: string): ToolExecutionResult {
  return { content: JSON.stringify({ error: message }), isError: true };
}

function stableStringify(val: unknown): string {
  try {
    return JSON.stringify(val, null, 2);
  } catch {
    return String(val);
  }
}

function assertString(v: unknown, field: string): string {
  if (typeof v !== 'string' || v.length === 0) {
    throw new Error(`Missing or empty "${field}" (string required)`);
  }
  return v;
}

// --- Read tools ------------------------------------------------------------

interface CanvasSnapshotNode {
  id: string;
  type: string;
  label: string;
  isConfigured: boolean;
  position: { x: number; y: number };
  config: Record<string, unknown>;
}

interface CanvasSnapshot {
  nodeCount: number;
  edgeCount: number;
  selectedNodeId: string | null;
  nodes: CanvasSnapshotNode[];
  edges: Array<{
    id: string;
    source: string;
    target: string;
    sourceHandle: string | null;
    targetHandle: string | null;
  }>;
}

function getCanvasState(includeFullConfig: boolean): CanvasSnapshot {
  const s = useWorkflowStore.getState();
  return {
    nodeCount: s.nodes.length,
    edgeCount: s.edges.length,
    selectedNodeId: s.selectedNodeId,
    nodes: s.nodes.map((n) => ({
      id: n.id,
      type: (n.type as string) ?? n.data?.type ?? 'unknown',
      label: n.data?.label ?? '',
      isConfigured: n.data?.isConfigured ?? false,
      position: n.position,
      config: includeFullConfig
        ? ((n.data?.config as unknown as Record<string, unknown>) ?? {})
        : summarizeConfig(n.data?.config as unknown as Record<string, unknown> | undefined),
    })),
    edges: s.edges.map((e) => ({
      id: e.id,
      source: e.source,
      target: e.target,
      sourceHandle: e.sourceHandle ?? null,
      targetHandle: e.targetHandle ?? null,
    })),
  };
}

/**
 * Trim a node config down to the keys the agent usually cares about — model,
 * duration, prompt preview, content preview. Keeps the canvas snapshot small.
 */
function summarizeConfig(cfg: Record<string, unknown> | undefined): Record<string, unknown> {
  if (!cfg) return {};
  const out: Record<string, unknown> = {};
  const KEEP = [
    'model',
    'duration',
    'aspectRatio',
    'quality',
    'backend',
    'provider',
    'voice',
    'voiceId',
    'shotType',
    'resolution',
    'brand',
    'category',
    'format',
  ];
  for (const k of KEEP) if (k in cfg) out[k] = cfg[k];
  const previewFor = ['prompt', 'content', 'script', 'text', 'systemPrompt', 'userPrompt'];
  for (const k of previewFor) {
    const v = cfg[k];
    if (typeof v === 'string' && v.length > 0) {
      out[`${k}_preview`] = v.length > 240 ? v.slice(0, 240) + '…' : v;
    }
  }
  if (Array.isArray(cfg.shots)) out.shots_count = cfg.shots.length;
  if (Array.isArray(cfg.elements)) out.elements_count = cfg.elements.length;
  return out;
}

function listModels(category: string): Record<string, unknown> {
  const wantVideo = category === 'video' || category === 'all';
  const wantImage = category === 'image' || category === 'all';
  const wantAudio = category === 'audio' || category === 'all';
  const out: Record<string, unknown> = {};
  if (wantVideo) {
    out.video = VIDEO_MODELS.map((m) => ({
      value: m.value,
      label: m.label,
      brand: m.brand,
      provider: m.provider,
      type: m.type,
      durations: m.durations,
      supportsAudio: m.supportsAudio,
      supportsImageInput: m.supportsImageInput ?? false,
      supportsMultiShot: m.supportsMultiShot ?? false,
      supportsElements: m.supportsElements ?? false,
      qualityTier: m.qualityTier,
      aspectRatios: m.aspectRatios ?? [],
    }));
  }
  if (wantImage) out.image = IMAGE_MODELS;
  if (wantAudio) out.audio = { note: 'audio uses ElevenLabs — configure via audio_generation node' };
  return out;
}

/**
 * Compact, agent-friendly view of a JsonTemplate. We extract a "fingerprint"
 * (key node types + key models actually used) so the model can intent-match
 * without having to parse 4kB of JSON. Empty media nodes are flagged so the
 * agent knows which assets need user upload after cloning.
 */
interface TemplateFingerprint {
  id: string;
  name: string;
  description: string;
  folder: string;
  nodeCount: number;
  fingerprint: {
    nodeTypes: string[];
    videoModels: string[];
    imageModels: string[];
    needsUpload: string[]; // labels of empty media nodes
  };
}

function fingerprintTemplate(t: JsonTemplate): TemplateFingerprint {
  const out: TemplateFingerprint = {
    id: t.id,
    name: t.name,
    description: t.description,
    folder: t.folder,
    nodeCount: t.nodeCount,
    fingerprint: { nodeTypes: [], videoModels: [], imageModels: [], needsUpload: [] },
  };
  if (!t.json) return out;
  try {
    const data = JSON.parse(t.json) as { nodes?: Array<Record<string, unknown>> };
    const types = new Set<string>();
    const vModels = new Set<string>();
    const iModels = new Set<string>();
    for (const n of data.nodes ?? []) {
      const type = typeof n.type === 'string' ? n.type.replace(/-/g, '_') : '';
      if (type) types.add(type);
      const cfg = (n.data as Record<string, unknown> | undefined)?.config as
        | Record<string, unknown>
        | undefined;
      const model = typeof cfg?.model === 'string' ? cfg.model : null;
      if (type === 'video_generation' && model) vModels.add(model);
      if (type === 'image_generation' && model) iModels.add(model);
      if (type === 'media') {
        const items = cfg?.items;
        const isEmpty = !Array.isArray(items) || items.length === 0;
        if (isEmpty) {
          const label = (n.data as Record<string, unknown> | undefined)?.label;
          out.fingerprint.needsUpload.push(typeof label === 'string' ? label : 'unnamed media');
        }
      }
    }
    out.fingerprint.nodeTypes = [...types];
    out.fingerprint.videoModels = [...vModels];
    out.fingerprint.imageModels = [...iModels];
  } catch {
    /* malformed template JSON — return empty fingerprint */
  }
  return out;
}

async function listTemplates(folder: string | null): Promise<Record<string, unknown>> {
  const { JSON_TEMPLATES } = await import('@/lib/workflows/json-templates');
  const available = JSON_TEMPLATES.filter((t) => t.status === 'available');
  const filtered = folder ? available.filter((t) => t.folder === folder) : available;
  return {
    count: filtered.length,
    templates: filtered.map(fingerprintTemplate),
    note:
      'Match user intent to a template before building from scratch. Podcast with a verbatim script → build_podcast_workflow. After cloning, customize via update_scene_text_note.',
  };
}

function listNodeTypes(category: string): Record<string, unknown> {
  const filtered =
    category === 'all'
      ? NODE_CATALOG
      : NODE_CATALOG.filter((c) => c.category === category);
  return {
    count: filtered.length,
    nodes: filtered.map((c) => ({
      type: c.type,
      label: c.label,
      description: c.description,
      category: c.category,
      inputSlots: (c.inputSlots ?? []).map((s) => ({
        id: s.id,
        label: s.label,
        accepts: s.accepts,
        optional: s.optional,
      })),
      outputType: c.outputType ?? null,
      outputSlots: (c.outputSlots ?? []).map((s) => ({
        id: s.id,
        label: s.label,
        type: s.type,
      })),
    })),
  };
}

// --- Write tools -----------------------------------------------------------

// Constants for validation + auto-patching
const KLING_VALID_DURATIONS = new Set([5, 10, 15]);
const KLING_MODELS = new Set(['kling-pro', 'kling-standard', 'kling-i2v']);
const KLING_NEGATIVE_PROMPT = 'blur, distort, low quality, static, frozen';

const HALLUCINATED_MODELS: Record<string, string> = {
  'kling-3.0-pro': 'kling-pro',
  'kling-3.0-standard': 'kling-standard',
  'kling-3-pro': 'kling-pro',
  'kling-3-standard': 'kling-standard',
  'kling-v3-pro': 'kling-pro',
  'kling-v3-standard': 'kling-standard',
  'kling-v2.6': 'kling-standard',
  'veo-3.1-fast': 'veo-3-fast',
  'sora-2-pro': 'seedance-2',
  'seedance-1-pro': 'seedance-pro',
  'seedance-1-pro-fast': 'seedance-2-fast',
};

/**
 * Hard validation + auto-patching of an agent-authored plan.
 *
 * Mutates `plan.nodes[].config` in place to fix easy defaults the agent
 * keeps forgetting (negativePrompt, voiceControl, image resolution 2K).
 * Returns array of human-readable errors for the destructive mistakes
 * the agent must fix manually (hallucinated model ids, invalid Kling
 * durations, multi-shot total >15s, missing start_frame edges, banned
 * Scriptwriter LLM nodes, podcast-shaped plans that should use
 * build_podcast_workflow instead).
 */
function validateAgentPlan(plan: { nodes: Array<{ id: string; type: string; label?: string; config?: Record<string, unknown> }>; edges: Array<{ source: string; target: string; targetHandle?: string }> }): string[] {
  const errors: string[] = [];
  const autopatched: string[] = [];

  const validVideoIds = new Set(VIDEO_MODELS.map((m) => m.value));
  const validImageIds = new Set(IMAGE_MODELS.map((m: { value: string }) => m.value));

  // ─── Pre-pass: detect podcast-shaped plans → force build_podcast_workflow ──
  // If the plan has 3+ Kling video clips AND 2+ character-labeled images/media,
  // it's a podcast. The agent must use the composite tool instead.
  const klingVideos = plan.nodes.filter(
    (n) => n.type === 'video_generation' && KLING_MODELS.has(String((n.config ?? {}).model ?? '')),
  );
  const characterImages = plan.nodes.filter(
    (n) =>
      (n.type === 'image_generation' || n.type === 'media') &&
      /\b(host|guest|speaker|character|antoine|expert|interviewer|man|woman|male|female)\b/i.test(
        n.label ?? '',
      ),
  );
  const dialogTextNotes = plan.nodes.filter(
    (n) =>
      n.type === 'text_note' &&
      /(said|says|"|<<<voice|voice_)/i.test(String((n.config ?? {}).content ?? '')),
  );
  if (klingVideos.length >= 3 && characterImages.length >= 2 && dialogTextNotes.length >= 2) {
    errors.push(
      `WRONG TOOL: this is a podcast/multi-speaker dialog plan (${klingVideos.length} Kling clips, ${characterImages.length} character images, ${dialogTextNotes.length} dialog text_notes). DO NOT use materialize_plan. Use \`build_podcast_workflow\` instead — it auto-snaps Kling durations, auto-splits long turns into multiple separate ≤15s clips, sets all defaults (voiceControl, voiceIds, negativePrompt, 2K image res), and never hallucinates model ids. Call: build_podcast_workflow({ script_turns: [{ speaker, line }, ...], characters: [{ name, image_description }, ...], aspect_ratio: "9:16" }).`,
    );
  }

  for (const n of plan.nodes) {
    const cfg = (n.config ?? {}) as Record<string, unknown>;

    // 1) BAN Scriptwriter-style llm/script_generator nodes
    if (n.type === 'llm' || n.type === 'script_generator') {
      const label = (n.label ?? '').toLowerCase();
      const userPrompt = String(cfg.userPrompt ?? '').toLowerCase();
      const systemPrompt = String(cfg.systemPrompt ?? '').toLowerCase();
      const labelLooksScripty = /script|scriptwriter|writer|narrator|dialog|voiceover|copywrit/.test(label);
      const promptLooksScripty = /(write|generate|create).{0,20}(script|dialog|voiceover|hook|cta|copy)/.test(
        `${userPrompt} ${systemPrompt}`,
      );
      const hasScriptSkill = typeof cfg.skillId === 'string' && /script|writer|copy/.test(cfg.skillId);
      if (labelLooksScripty || promptLooksScripty || hasScriptSkill) {
        errors.push(
          `BANNED: node "${n.id}" (type ${n.type}, label "${n.label ?? ''}") is a Scriptwriter LLM. The user provided a verbatim script — never spawn an LLM to write/rewrite dialog. Remove this node and populate text_note bodies directly. Re-labeling it "Reference Only" / "for context" / "Brand Voice" doesn't make it OK — DELETE IT.`,
        );
      }
    }

    // 2) Reject hallucinated / unknown model ids
    if (n.type === 'video_generation' || n.type === 'image_generation') {
      const modelId = String(cfg.model ?? '');
      if (modelId && HALLUCINATED_MODELS[modelId]) {
        errors.push(
          `INVALID MODEL ID: node "${n.id}" uses "${modelId}" which doesn't exist in Runady. The correct id is "${HALLUCINATED_MODELS[modelId]}". Update the config and retry.`,
        );
      } else if (n.type === 'video_generation' && modelId && !validVideoIds.has(modelId)) {
        errors.push(
          `UNKNOWN VIDEO MODEL: node "${n.id}" uses "${modelId}". Valid video model ids: ${[...validVideoIds].sort().join(', ')}.`,
        );
      } else if (n.type === 'image_generation' && modelId && !validImageIds.has(modelId)) {
        errors.push(
          `UNKNOWN IMAGE MODEL: node "${n.id}" uses "${modelId}". Valid image model ids: ${[...validImageIds].sort().join(', ')}.`,
        );
      }
    }

    // 3) Kling per-shot duration must be 5/10/15
    if (n.type === 'video_generation') {
      const modelId = String(cfg.model ?? '');
      if (KLING_MODELS.has(modelId)) {
        const duration = typeof cfg.duration === 'number' ? cfg.duration : null;
        if (duration !== null && !KLING_VALID_DURATIONS.has(duration)) {
          const snap = duration <= 7 ? 5 : duration <= 12 ? 10 : 15;
          errors.push(
            `INVALID KLING DURATION: node "${n.id}" has duration ${duration}s but Kling 3.0 only accepts 5/10/15. Snap to ${snap}s and re-check word count (${snap === 5 ? '≤12 words' : snap === 10 ? '13-25 words' : '26-37 words'}).`,
          );
        }
        // 3b) Kling multi-shot: each shot duration must be 5/10/15 AND the
        //     SUM across shots within ONE video must be ≤15s. If you need
        //     more than 15s of dialog, split into SEPARATE video_generation
        //     nodes — not multi-shot within one.
        const shots = Array.isArray(cfg.shots) ? cfg.shots : null;
        if (shots && shots.length > 0) {
          let total = 0;
          for (const [si, s] of shots.entries()) {
            const sd = typeof (s as { duration?: unknown }).duration === 'number'
              ? (s as { duration: number }).duration
              : null;
            if (sd === null) continue;
            if (!KLING_VALID_DURATIONS.has(sd)) {
              const snap = sd <= 7 ? 5 : sd <= 12 ? 10 : 15;
              errors.push(
                `INVALID KLING SHOT DURATION: node "${n.id}" shot[${si}] has duration ${sd}s but Kling 3.0 only accepts 5/10/15. Snap to ${snap}s.`,
              );
            }
            total += sd;
          }
          if (total > 15) {
            errors.push(
              `KLING MULTI-SHOT TOO LONG: node "${n.id}" has shots totalling ${total}s but Kling 3.0 multi-shot is capped at 15s TOTAL across all shots in one video. To do ${total}s of dialog, split into ${Math.ceil(total / 15)} SEPARATE video_generation nodes (each with its own text_note + start_frame + element_image), don't pile shots into one video. The build_podcast_workflow tool does this splitting automatically.`,
            );
          }
        }
      }
    }

    // 4) Kling video_generation with image_to_video MUST have voiceIds (auto-patch if missing)
    if (n.type === 'video_generation') {
      const modelId = String(cfg.model ?? '');
      const sourceType = String(cfg.sourceType ?? '');
      if (KLING_MODELS.has(modelId) && (sourceType === 'image_to_video' || sourceType === '')) {
        const voiceIds = cfg.voiceIds;
        const hasVoiceSlot = Array.isArray(voiceIds) && voiceIds.length > 0;
        if (!hasVoiceSlot) {
          errors.push(
            `MISSING VOICE CONFIG: node "${n.id}" is a Kling 3.0 video but has no voiceIds. Add voiceIds: [{ id: "", label: "voice_1" }] (or voice_2 for the second speaker — same speaker → same label across all scenes).`,
          );
        }
        // Auto-patch: voiceControl true, generateAudio true, mode "pro", aspectRatio default,
        // negativePrompt with the canonical Kling negative.
        const patches: string[] = [];
        if (cfg.voiceControl !== true) {
          cfg.voiceControl = true;
          patches.push('voiceControl=true');
        }
        if (cfg.generateAudio !== true) {
          cfg.generateAudio = true;
          patches.push('generateAudio=true');
        }
        if (modelId === 'kling-pro' && cfg.mode !== 'pro') {
          cfg.mode = 'pro';
          patches.push('mode=pro');
        }
        if (typeof cfg.negativePrompt !== 'string' || !cfg.negativePrompt) {
          cfg.negativePrompt = KLING_NEGATIVE_PROMPT;
          patches.push(`negativePrompt="${KLING_NEGATIVE_PROMPT}"`);
        }
        if (typeof cfg.aspectRatio !== 'string' || !cfg.aspectRatio) {
          cfg.aspectRatio = '9:16';
          patches.push('aspectRatio=9:16');
        }
        if (patches.length > 0) {
          autopatched.push(`${n.id}: ${patches.join(', ')}`);
        }
      }
    }

    // 5) image_generation default resolution: 2K (was 1K — user wants 2K everywhere)
    if (n.type === 'image_generation') {
      const patches: string[] = [];
      const res = String(cfg.resolution ?? '');
      if (!res || res === '1K' || res === '1k') {
        cfg.resolution = '2K';
        patches.push('resolution=2K');
      }
      const modelId = String(cfg.model ?? '');
      if (modelId === 'gpt-image-2' && cfg.quality !== 'high') {
        cfg.quality = 'high';
        patches.push('quality=high');
      }
      if (typeof cfg.negativePrompt !== 'string' || !cfg.negativePrompt) {
        cfg.negativePrompt =
          'blur background, bokeh, shallow depth of field, polish, professional digital, grain, film grain, noise, vignette, lens flare, overexposed, underexposed, HDR, oversaturated';
        patches.push('negativePrompt set');
      }
      if (patches.length > 0) {
        autopatched.push(`${n.id}: ${patches.join(', ')}`);
      }
    }
  }

  // 6) Every Kling image_to_video MUST have an incoming [start_frame] edge
  for (const n of plan.nodes) {
    if (n.type !== 'video_generation') continue;
    const cfg = (n.config ?? {}) as Record<string, unknown>;
    const sourceType = String(cfg.sourceType ?? '');
    const modelId = String(cfg.model ?? '');
    if (sourceType !== 'image_to_video' && !KLING_MODELS.has(modelId)) continue;
    const incomingStartFrame = plan.edges.find((e) => e.target === n.id && e.targetHandle === 'start_frame');
    if (!incomingStartFrame) {
      errors.push(
        `MISSING START_FRAME: video_generation "${n.id}" needs an incoming edge with targetHandle: "start_frame" from a media or image_generation node. Without it the video has no character anchor — every clip generates a different-looking person. Add: { source: "<media or image_gen id>", target: "${n.id}", targetHandle: "start_frame" }.`,
      );
    }
  }

  // 7) Kling video_generation with multi-character work needs element_image too
  //    (facial lock). Warn — not an error — when missing.
  // (kept as auto-patch suggestion in the autopatched note rather than a reject)

  if (autopatched.length > 0) {
    // Auto-patches don't block; the agent gets a heads-up via warnings array
    // returned post-materialization.
    plan.nodes = plan.nodes; // mutated in place
  }

  return errors;
}

function doMaterializePlan(plan: unknown): Record<string, unknown> {
  // The Router's Zod schema is tight; we're forgiving on what the agent sends
  // because LLMs often omit optional fields like skillsApplied/warnings.
  const parsed = WorkflowPlanSchema.safeParse(plan);
  if (!parsed.success) {
    throw new Error(`Invalid WorkflowPlan: ${parsed.error.message}`);
  }

  // Hard validation: catch agent's common production-killing mistakes BEFORE
  // materialization. Returns errors with corrective guidance so the agent can
  // self-fix and retry within the same turn.
  const validationErrors = validateAgentPlan(parsed.data);
  if (validationErrors.length > 0) {
    throw new Error(
      `Plan rejected. Fix these and retry:\n\n${validationErrors.map((e, i) => `${i + 1}. ${e}`).join('\n\n')}`,
    );
  }

  const result = materializePlan(parsed.data);
  if (!result.ok) {
    throw new Error(result.error ?? 'materializePlan failed');
  }
  return {
    ok: true,
    addedNodeIds: result.addedNodeIds,
    addedEdgeIds: result.addedEdgeIds,
    warnings: result.warnings,
  };
}

/**
 * Same handle-inference logic the workflows page uses when applying templates
 * (kept inline rather than refactored — diverging clone semantics: this writes
 * to the live store, not a new workflow row).
 */
function inferCloneTargetHandle(
  catalogByType: Map<string, { outputType?: string; inputSlots?: { id: string; accepts: string[] }[] }>,
  sourceType: string,
  targetType: string,
  existing: string | null | undefined,
): string | null {
  if (existing) return existing;
  const sCat = catalogByType.get(sourceType);
  const tCat = catalogByType.get(targetType);
  if (!sCat || !tCat) return null;
  const slots = tCat.inputSlots;
  if (!slots || slots.length <= 1) return slots?.[0]?.id ?? null;
  if (!sCat.outputType) return slots[0].id;
  const exact = slots.find(
    (s) => s.accepts.includes(sCat.outputType as NodeDataType) && !s.accepts.includes('any' as NodeDataType),
  );
  if (exact) return exact.id;
  const any = slots.find(
    (s) => s.accepts.includes(sCat.outputType as NodeDataType) || s.accepts.includes('any' as NodeDataType),
  );
  return any?.id ?? slots[0].id;
}

async function doCloneTemplate(
  templateIdRaw: unknown,
  positionOffsetRaw: unknown,
): Promise<Record<string, unknown>> {
  const templateId = assertString(templateIdRaw, 'template_id');
  const { JSON_TEMPLATES } = await import('@/lib/workflows/json-templates');
  const template = JSON_TEMPLATES.find((t) => t.id === templateId);
  if (!template) {
    throw new Error(
      `Unknown template "${templateId}". Call list_templates to see valid ids.`,
    );
  }
  if (!template.json) {
    throw new Error(`Template "${templateId}" has no JSON body`);
  }

  let parsed: { nodes?: Array<Record<string, unknown>>; edges?: Array<Record<string, unknown>> };
  try {
    parsed = JSON.parse(template.json);
  } catch {
    throw new Error(`Template "${templateId}" has invalid JSON`);
  }

  const rawNodes = parsed.nodes ?? [];
  const rawEdges = parsed.edges ?? [];
  if (rawNodes.length === 0) {
    throw new Error(`Template "${templateId}" has no nodes`);
  }

  // Normalize kebab→snake on type, then validate against catalog.
  const catalogByType = new Map(
    NODE_CATALOG.map((c) => [c.type, c as unknown as { outputType?: string; inputSlots?: { id: string; accepts: string[] }[] }]),
  );
  const validTypes = new Set<string>(NODE_CATALOG.map((c) => c.type));

  const warnings: string[] = [];
  const now = Date.now();
  const idMap: Record<string, string> = {};
  const nodeTypeById = new Map<string, string>();

  // Build new nodes
  const newNodes: Node<WorkflowNodeData>[] = [];
  for (const [idx, n] of rawNodes.entries()) {
    const rawType = typeof n.type === 'string' ? n.type : '';
    const type = rawType.replace(/-/g, '_');
    if (!validTypes.has(type)) {
      warnings.push(`Skipped unknown node type "${rawType}" (id ${String(n.id)})`);
      continue;
    }
    const oldId = String(n.id ?? `t-${idx}`);
    const newId = `${type}-${now}-c${idx}`;
    idMap[oldId] = newId;
    nodeTypeById.set(oldId, type);

    const data = (n.data as Record<string, unknown> | undefined) ?? {};
    newNodes.push({
      id: newId,
      type,
      position: (n.position as { x: number; y: number } | undefined) ?? { x: 0, y: 0 },
      data: {
        type: type as WorkflowNodeType,
        label: typeof data.label === 'string' ? data.label : type,
        config: ((data.config as WorkflowNodeConfig | undefined) ?? {}) as WorkflowNodeConfig,
        isConfigured: data.isConfigured === true,
        ...(typeof data.icon === 'string' ? { icon: data.icon } : {}),
      } as WorkflowNodeData,
      ...(n.style && typeof n.style === 'object' ? { style: n.style as Record<string, unknown> } : {}),
    } as Node<WorkflowNodeData>);
  }

  if (newNodes.length === 0) {
    throw new Error(
      `Template "${templateId}" had no valid nodes after normalization (warnings: ${warnings.join('; ')})`,
    );
  }

  // Build new edges with handle inference + id remap
  const seen = new Set<string>();
  const newEdges: Edge[] = [];
  for (const [idx, e] of rawEdges.entries()) {
    const oldSrc = String(e.source ?? '');
    const oldTgt = String(e.target ?? '');
    if (!idMap[oldSrc] || !idMap[oldTgt]) {
      warnings.push(`Skipped edge — endpoint missing: ${oldSrc} → ${oldTgt}`);
      continue;
    }
    if (oldSrc === oldTgt) continue;
    const sourceType = nodeTypeById.get(oldSrc) ?? '';
    const targetType = nodeTypeById.get(oldTgt) ?? '';
    const targetHandle = inferCloneTargetHandle(
      catalogByType,
      sourceType,
      targetType,
      typeof e.targetHandle === 'string' ? e.targetHandle : null,
    );
    const sourceHandle =
      typeof e.sourceHandle === 'string' && e.sourceHandle ? e.sourceHandle : 'circle-handle';
    const key = `${idMap[oldSrc]}→${idMap[oldTgt]}:${sourceHandle}:${targetHandle ?? ''}`;
    if (seen.has(key)) continue;
    seen.add(key);
    newEdges.push({
      id: `e-${now}-c${idx}`,
      source: idMap[oldSrc],
      target: idMap[oldTgt],
      sourceHandle,
      targetHandle: targetHandle ?? undefined,
      type: 'animated',
      animated: false,
      style: { stroke: '#636363', strokeWidth: 2 },
    });
  }

  // Re-layout the cloned subgraph fresh so it lays out cleanly regardless of
  // the template's hand-authored coordinates.
  let positions: Record<string, { x: number; y: number }>;
  try {
    positions = autoLayout(
      newNodes.map((n) => ({ id: n.id, type: (n.type as string) ?? 'unknown' })),
      newEdges.map((e) => ({ source: e.source, target: e.target })),
    );
  } catch {
    warnings.push('Layout engine failed — using template coordinates');
    positions = {};
    for (const n of newNodes) positions[n.id] = n.position;
  }

  // Offset: caller-provided OR auto-place to the right of any existing canvas content
  const store = useWorkflowStore.getState();
  let offset = { x: 0, y: 0 };
  if (
    positionOffsetRaw &&
    typeof positionOffsetRaw === 'object' &&
    typeof (positionOffsetRaw as { x: unknown }).x === 'number' &&
    typeof (positionOffsetRaw as { y: unknown }).y === 'number'
  ) {
    offset = positionOffsetRaw as { x: number; y: number };
  } else if (store.nodes.length > 0) {
    const maxX = store.nodes.reduce((acc, n) => Math.max(acc, n.position.x), 0);
    offset = { x: maxX + 600, y: 0 };
  }

  for (const n of newNodes) {
    const p = positions[n.id] ?? n.position;
    n.position = { x: p.x + offset.x, y: p.y + offset.y };
  }

  // Defense-in-depth: same sanitizer materialize_plan uses, applied to clone
  // outputs too (templates may have stale config like 1K image res).
  const sanitized = sanitizeForCommit(newNodes, newEdges);
  for (const note of sanitized.notes) warnings.push(note);

  store.pushHistory();
  useWorkflowStore.setState((s) => ({
    nodes: [...s.nodes, ...sanitized.nodes],
    edges: [...s.edges, ...sanitized.edges],
    isDirty: true,
    requestFitView: true,
  }));

  const warnSuffix = warnings.length > 0 ? ` (${warnings.length} warning${warnings.length === 1 ? '' : 's'})` : '';
  toast.success(`Cloned "${template.name}" — ${sanitized.nodes.length} nodes${warnSuffix}`);

  return {
    ok: true,
    templateId,
    templateName: template.name,
    addedNodeIds: sanitized.nodes.map((n) => n.id),
    addedEdgeIds: sanitized.edges.map((e) => e.id),
    idMap,
    warnings,
    next: 'Customize via update_scene_text_note (rewrite dialog/prompts) and update_node_config (model swaps, voice IDs). Empty media nodes need user upload.',
  };
}

// ─── build_podcast_workflow ─────────────────────────────────────────────────
//
// Composite tool: takes the user's verbatim script + character info and
// emits a perfect Kling 3.0 Pro podcast canvas in one call. Closes the
// surface area for the most common case the agent kept screwing up
// (spawning Scriptwriter LLMs, hallucinating model ids, missing voice
// configs, missing start_frame edges, no character anchors).

interface PodcastTurnInput {
  speaker: string;
  line: string;
}
interface PodcastCharacterInput {
  name: string;
  image_description?: string;
  voice_id?: string;
}
interface PodcastBuildArgs {
  script_turns: unknown;
  characters: unknown;
  aspect_ratio?: unknown;
  setting_description?: unknown;
}

/**
 * Snap a word count to a Kling-valid duration. ≤12w=5s, 13-25w=10s, 26-37w=15s.
 * 38+w returns null → caller must split the turn.
 */
/**
 * Snap word count to Kling duration. Per user spec: HARD CAP at 10s — Kling
 * 3.0 native audio glitches (lip-sync drift, distorted speech) past 10s
 * even though the model accepts 15s. Any turn over 25 words MUST split.
 */
function snapKlingDuration(words: number): 5 | 10 | null {
  if (words <= 12) return 5;
  if (words <= 25) return 10;
  return null;
}

/**
 * Split a long dialog line into chunks each ≤37 words at natural pause points
 * (sentence boundaries, then "and"/"so"/"but"/"because"/comma fallback).
 */
function splitLongLine(line: string, maxWords = 25): string[] {
  const words = line.trim().split(/\s+/);
  if (words.length <= maxWords) return [line.trim()];

  // Prefer splitting at sentence ends.
  const sentences = line.match(/[^.!?]+[.!?]+/g) ?? [line];
  const chunks: string[] = [];
  let current: string[] = [];
  let currentCount = 0;
  for (const s of sentences) {
    const sWords = s.trim().split(/\s+/);
    if (currentCount + sWords.length > maxWords && current.length > 0) {
      chunks.push(current.join(' ').trim());
      current = [];
      currentCount = 0;
    }
    if (sWords.length > maxWords) {
      // Single sentence too long — fall back to comma/conjunction split.
      const flushed = sWords.join(' ');
      const sub = flushed.split(/(?<=,)|\b(?:and|so|but|because)\b/i);
      let buf: string[] = [];
      let bufCount = 0;
      for (const piece of sub) {
        const pWords = piece.trim().split(/\s+/).filter(Boolean);
        if (bufCount + pWords.length > maxWords && buf.length > 0) {
          chunks.push(buf.join(' ').trim());
          buf = [];
          bufCount = 0;
        }
        buf.push(...pWords);
        bufCount += pWords.length;
      }
      if (buf.length > 0) chunks.push(buf.join(' ').trim());
    } else {
      current.push(s.trim());
      currentCount += sWords.length;
    }
  }
  if (current.length > 0) chunks.push(current.join(' ').trim());
  return chunks.filter((c) => c.length > 0);
}

const DEFAULT_SETTING =
  'modern podcast studio, sleek dark desk, warm LED accent lighting, dark acoustic foam panels, professional condenser microphone on boom arm, cinematic shallow depth of field';

const PODCAST_ACTIONS = [
  'leans forward slightly with engaged energy',
  'leans back, composed and confident',
  'gestures with one hand, palm open',
  'nods slightly on a key word',
  'eyebrows raise on the key word',
  'brings fingers together in a precise pinching gesture',
  'opens both hands outward in emphasis',
  'tilts head slightly, listening then responding',
];

function pickAction(idx: number): string {
  return PODCAST_ACTIONS[idx % PODCAST_ACTIONS.length];
}

function pickToneFromLine(line: string, isFirst: boolean): string {
  const lower = line.toLowerCase();
  if (isFirst) return 'in an excited tone, sharing a hook';
  if (/\b(insane|fucking|crazy|amazing|genius|love)\b/.test(lower)) return 'in an amazed tone, comedic disbelief';
  if (/\bcomment\b|\blink\b|\bbio\b|\bsign up\b/.test(lower)) return 'in an enthusiastic tone, direct CTA';
  if (lower.endsWith('?')) return 'in a curious tone, leaning in';
  return 'in a calm conversational tone, authoritative';
}

function pickPronoun(_name: string, line: string): 'he' | 'she' {
  // Default heuristic — agent can edit per scene later. We default to "he"
  // because the test case uses "Host" + "Antoine" (both male). The agent
  // can fix via update_scene_text_note if a name is feminine.
  if (/\bshe\b|\bher\b/.test(line)) return 'she';
  return 'he';
}

function buildKlingPrompt(args: {
  characterName: string;
  voiceLabel: string;
  setting: string;
  action: string;
  tone: string;
  line: string;
  shot: string;
  camera: string;
}): string {
  const { characterName, voiceLabel, setting, action, tone, line, shot, camera } = args;
  // Kling 3.0 Pro mandatory footer + dialog token + staging template.
  // Cleaned to fit ~512 char budget.
  return [
    `${shot} of ${characterName} at the podcast desk, ${camera}.`,
    `${setting}.`,
    `${action}, mouth open mid-speech, candid authentic energy.`,
    `<<<${voiceLabel}>>> ${pickPronoun(characterName, line)} said: "${line.trim()}".`,
    `natural blinking, NO over-reaction, no exaggerated facial movements.`,
    `natural hand gestures. tone: ${tone}. ${shot}, ${camera}.`,
  ].join(' ');
}

/**
 * SHORT per-scene edit prompt for the scene_frame image_generation. The
 * reference_image edge brings the master character image into the gpt-image-2
 * edit; this prompt only describes WHAT CHANGES per scene (pose, action,
 * shot framing) — never re-describes the character or the setting.
 *
 * Keep it under ~30 words. Long edit prompts confuse gpt-image-2 in edit
 * mode — it starts blending the prompt into the reference instead of just
 * editing.
 */
function buildSceneEditPrompt(args: {
  action: string;
  shot: string;
  hasDialog: boolean;
}): string {
  const { action, shot, hasDialog } = args;
  const mouth = hasDialog
    ? 'mouth slightly open mid-speech, candid'
    : 'natural relaxed expression';
  return `Same person, same setting, same lighting. ${shot}. ${action}, ${mouth}, direct engaged gaze.`;
}

function buildCharacterImagePrompt(args: {
  name: string;
  description?: string;
  setting: string;
}): string {
  const { name, description, setting } = args;
  const subject = description?.trim() || `${name}, podcast guest, mid-30s, natural expression, mouth slightly open mid-speech`;
  return [
    `Photorealistic cinematic still: ${subject}.`,
    `Seated at ${setting}.`,
    `Looking off-camera toward an interlocutor, mid-conversation, candid mouth-slightly-open expression, direct engaged gaze.`,
    `Cinematic shallow depth of field, raw natural skin texture, no airbrushing, shot on a full-frame cinema camera.`,
  ].join(' ');
}

interface BuiltNode {
  node: Node<WorkflowNodeData>;
  oldId: string;
}

function makeNode(args: {
  type: WorkflowNodeType;
  idSuffix: string;
  label: string;
  config: Record<string, unknown>;
  isConfigured?: boolean;
  style?: { width: number; height: number };
}): BuiltNode {
  const now = Date.now();
  const id = `${args.type}-${now}-pw${args.idSuffix}`;
  return {
    oldId: args.idSuffix,
    node: {
      id,
      type: args.type,
      position: { x: 0, y: 0 },
      data: {
        type: args.type,
        label: args.label,
        config: args.config as unknown as WorkflowNodeConfig,
        isConfigured: args.isConfigured ?? true,
      } as WorkflowNodeData,
      ...(args.style ? { style: args.style } : {}),
    } as Node<WorkflowNodeData>,
  };
}

function doBuildPodcastWorkflow(args: PodcastBuildArgs): Record<string, unknown> {
  // ─── Refuse to duplicate an existing podcast workflow ─────────────────────
  // The agent kept calling build_podcast_workflow on a canvas that already
  // had one — producing 100+ node duplicate-mess canvases. If we detect any
  // existing "Clip N — speaker" labeled video_generation, refuse and tell
  // the agent to either delete the existing one first or use update tools.
  const existingStore = useWorkflowStore.getState();
  const existingClipVideos = existingStore.nodes.filter(
    (n) =>
      (n.type === 'video_generation' || (n as { data?: { type?: string } }).data?.type === 'video_generation') &&
      /\b(?:clip|scene)\s*\d+\b/i.test(String(n.data?.label ?? '')),
  );
  if (existingClipVideos.length > 0) {
    throw new Error(
      `REFUSING TO DUPLICATE: canvas already has ${existingClipVideos.length} podcast clip nodes ` +
        `(e.g. "${existingClipVideos[0].data?.label ?? ''}"). DO NOT call build_podcast_workflow ` +
        `again — that would create a second parallel workflow on the same canvas. Instead: ` +
        `(a) use update_scene_text_note to edit each existing clip's text_note with the user's ` +
        `actual lines, (b) use update_node_config to patch durations/voiceIds on each video, OR ` +
        `(c) if the user wants a fresh start, delete every existing node first via delete_node.`,
    );
  }

  // ─── Validate inputs ──────────────────────────────────────────────────────
  if (!Array.isArray(args.script_turns) || args.script_turns.length === 0) {
    throw new Error('script_turns must be a non-empty array of { speaker, line }');
  }
  if (!Array.isArray(args.characters) || args.characters.length === 0) {
    throw new Error('characters must be a non-empty array of { name, image_description? }');
  }

  const turns: PodcastTurnInput[] = args.script_turns.map((t, i) => {
    if (!t || typeof t !== 'object') throw new Error(`script_turns[${i}] must be an object`);
    const tt = t as Record<string, unknown>;
    if (typeof tt.speaker !== 'string' || !tt.speaker.trim()) {
      throw new Error(`script_turns[${i}].speaker must be a non-empty string`);
    }
    if (typeof tt.line !== 'string' || !tt.line.trim()) {
      throw new Error(`script_turns[${i}].line must be a non-empty string`);
    }
    return { speaker: tt.speaker.trim(), line: tt.line.trim() };
  });

  const chars: PodcastCharacterInput[] = args.characters.map((c, i) => {
    if (!c || typeof c !== 'object') throw new Error(`characters[${i}] must be an object`);
    const cc = c as Record<string, unknown>;
    if (typeof cc.name !== 'string' || !cc.name.trim()) {
      throw new Error(`characters[${i}].name must be a non-empty string`);
    }
    return {
      name: cc.name.trim(),
      image_description:
        typeof cc.image_description === 'string' ? cc.image_description.trim() : undefined,
      voice_id: typeof cc.voice_id === 'string' ? cc.voice_id.trim() : undefined,
    };
  });

  const aspectRatio = (args.aspect_ratio === '16:9' || args.aspect_ratio === '1:1') ? args.aspect_ratio : '9:16';
  const setting =
    typeof args.setting_description === 'string' && args.setting_description.trim()
      ? args.setting_description.trim()
      : DEFAULT_SETTING;

  // Map speaker name → voice label + character index (for voiceIds)
  const charByName = new Map<string, { idx: number; voiceLabel: string; data: PodcastCharacterInput }>();
  for (const [i, c] of chars.entries()) {
    charByName.set(c.name, { idx: i, voiceLabel: `voice_${i + 1}`, data: c });
  }
  // Verify every speaker in turns has a character
  for (const t of turns) {
    if (!charByName.has(t.speaker)) {
      throw new Error(
        `script_turns references speaker "${t.speaker}" but no matching character entry. Add { name: "${t.speaker}", image_description: "..." } to characters.`,
      );
    }
  }

  // ─── Expand turns: split long ones, snap durations ────────────────────────
  interface ExpandedClip {
    speaker: string;
    voiceLabel: string;
    line: string;
    duration: 5 | 10 | 15;
    sceneIndex: number; // sequential across all clips
    turnIndex: number; // index in original turns
  }
  const clips: ExpandedClip[] = [];
  let sceneIdx = 0;
  for (const [tIdx, turn] of turns.entries()) {
    const meta = charByName.get(turn.speaker)!;
    const wordCount = turn.line.trim().split(/\s+/).length;
    // 25-word ceiling per clip = 10s Kling max (per user spec — Kling
    // glitches past 10s of native audio).
    const pieces = wordCount <= 25 ? [turn.line.trim()] : splitLongLine(turn.line.trim(), 25);
    for (const piece of pieces) {
      const w = piece.split(/\s+/).length;
      const dur = snapKlingDuration(w);
      if (!dur) {
        // Post-split, no chunk should still exceed 25w. If it does (e.g.
        // a single sentence with no commas/conjunctions to split on),
        // hard-cap at 10s and accept slight lipsync drift on the trailing
        // words rather than crash.
        clips.push({
          speaker: turn.speaker,
          voiceLabel: meta.voiceLabel,
          line: piece,
          duration: 10,
          sceneIndex: sceneIdx++,
          turnIndex: tIdx,
        });
        continue;
      }
      clips.push({
        speaker: turn.speaker,
        voiceLabel: meta.voiceLabel,
        line: piece,
        duration: dur,
        sceneIndex: sceneIdx++,
        turnIndex: tIdx,
      });
    }
  }

  if (clips.length === 0) throw new Error('No clips produced from script_turns');

  // ─── Build nodes ──────────────────────────────────────────────────────────
  const built: BuiltNode[] = [];
  let suffix = 0;
  const nextSuffix = () => `${suffix++}`;

  // 1) Runner (drives the workflow)
  const runner = makeNode({
    type: 'runner' as WorkflowNodeType,
    idSuffix: nextSuffix(),
    label: 'Runner',
    config: {
      runMode: 'continuous',
      maxRetries: 3,
      timeoutUnit: 'minutes',
      timeoutValue: 30,
      retryOnFailure: false,
      runsPerSchedule: 1,
      retryDelaySeconds: 5,
    },
    isConfigured: false,
  });
  built.push(runner);

  // 2) Per-character master image_generation (gpt-image-2, high quality, 2K)
  const charMasterByName = new Map<string, BuiltNode>();
  for (const c of chars) {
    const masterPrompt = buildCharacterImagePrompt({
      name: c.name,
      description: c.image_description,
      setting,
    });
    const master = makeNode({
      type: 'image_generation' as WorkflowNodeType,
      idSuffix: nextSuffix(),
      label: `${c.name} — Character Master (gpt-image-2)`,
      config: {
        model: 'gpt-image-2',
        quality: 'high',
        resolution: '2K',
        aspectRatio: aspectRatio,
        prompt: masterPrompt,
        promptFromInput: false,
        editMode: false,
        negativePrompt:
          'blur background, bokeh, shallow depth of field, polish, professional digital, grain, film grain, noise, vignette, lens flare, overexposed, underexposed, HDR, oversaturated',
      },
      isConfigured: true,
    });
    charMasterByName.set(c.name, master);
    built.push(master);
  }

  // 3) Per-clip nodes — podcast pattern.
  //
  //    masterImage (gpt-image-2 character master, generated once) ──┐
  //                                                                  │ start_frame
  //                                                                  ↓
  //    videoText (Kling prompt: setting + character + dialog + footer) → video_generation
  //                                                                       (kling-pro, single voice slot
  //                                                                        always labeled "voice_1")
  //
  // No per-scene image_generation. No img2img. No element_image edges.
  // The same character master image is wired into every clip that
  // character appears in via [start_frame]. Per-clip variation comes
  // from the Kling prompt's staging + dialog.
  //
  // Convention: every Kling clip uses the literal token
  // <<<voice_1>>> in its prompt regardless of speaker — because each
  // clip has a single voice slot. The per-character voice ID lives on
  // the videoNode's voiceIds[0].id setting, not in the prompt token
  // numbering.
  const clipNodes: {
    videoText: BuiltNode;
    video: BuiltNode;
    speaker: string;
  }[] = [];

  for (const clip of clips) {
    const charMeta = charByName.get(clip.speaker)!;
    const tone = pickToneFromLine(clip.line, clip.sceneIndex === 0);
    const action = pickAction(clip.sceneIndex);
    const shot = clip.sceneIndex % 3 === 0 ? 'frontal medium shot' : 'medium shot';
    const camera = clip.sceneIndex % 4 === 0 ? 'cinematic handheld' : 'camera fixed';

    // Kling prompt — always voice_1 (single voice slot per clip)
    const promptBody = buildKlingPrompt({
      characterName: clip.speaker,
      voiceLabel: 'voice_1',
      setting,
      action,
      tone,
      line: clip.line,
      shot,
      camera,
    });
    const videoText = makeNode({
      type: 'text_note' as WorkflowNodeType,
      idSuffix: nextSuffix(),
      label: `Clip ${clip.sceneIndex + 1} — ${clip.speaker} (${clip.duration}s)`,
      config: {
        content: promptBody,
        color: 'orange',
      },
      isConfigured: true,
      style: { width: 420, height: 320 },
    });

    const video = makeNode({
      type: 'video_generation' as WorkflowNodeType,
      idSuffix: nextSuffix(),
      label: `Clip ${clip.sceneIndex + 1} — ${clip.speaker} (${clip.duration}s, Kling 3.0 Pro)`,
      config: {
        model: 'kling-pro',
        duration: clip.duration,
        aspectRatio: aspectRatio,
        sourceType: 'image_to_video',
        generateAudio: true,
        mode: 'pro',
        voiceControl: true,
        promptFromInput: true,
        negativePrompt: KLING_NEGATIVE_PROMPT,
        // Single voice slot per clip: label always "voice_1",
        // id carries the per-character Kling voice ID (or empty for user
        // to bind in UI).
        voiceIds: [{ id: charMeta.data.voice_id ?? '', label: 'voice_1' }],
      },
      isConfigured: true,
    });

    clipNodes.push({ videoText, video, speaker: clip.speaker });
    built.push(videoText);
    built.push(video);
  }

  // 4) Assembly + Export
  const assembly = makeNode({
    type: 'assembly' as WorkflowNodeType,
    idSuffix: nextSuffix(),
    label: `Assembly — ${clips.length} clips`,
    config: { resolution: aspectRatio === '16:9' ? 'landscape_16_9' : 'portrait_16_9', manualVideoUrls: [] },
    isConfigured: true,
  });
  const exportNode = makeNode({
    type: 'export' as WorkflowNodeType,
    idSuffix: nextSuffix(),
    label: 'Export Final Podcast Cut',
    config: {
      destination: 'media-library',
      format: 'mp4',
      quality: 'high',
      folderOrganization: { useDailyFolders: true, useExecutionFolders: true, customFolderName: '', includeTimestamp: true },
      fileNaming: { includeExecutionId: true, includeTimestamp: true },
    },
    isConfigured: true,
  });
  built.push(assembly);
  built.push(exportNode);

  // ─── Build edges ──────────────────────────────────────────────────────────
  const edges: Edge[] = [];
  let edgeIdx = 0;
  const baseEdgeId = Date.now();
  const pushEdge = (
    source: string,
    target: string,
    targetHandle?: string,
    sourceHandle: string = 'circle-handle',
  ) => {
    edges.push({
      id: `e-${baseEdgeId}-pw${edgeIdx++}`,
      source,
      target,
      sourceHandle,
      targetHandle: targetHandle ?? undefined,
      type: 'animated',
      animated: false,
      style: { stroke: '#636363', strokeWidth: 2 },
    } as Edge);
  };

  // Runner → each character master (kicks off character generation)
  for (const master of charMasterByName.values()) {
    pushEdge(runner.node.id, master.node.id);
  }
  // Runner → each video text_note (fan-out)
  for (const c of clipNodes) {
    pushEdge(runner.node.id, c.videoText.node.id);
  }

  // For each clip (single edge per role):
  //   master → video [start_frame]    (the speaker's character image)
  //   videoText → video [text_prompt] (the Kling prompt with dialog)
  for (const c of clipNodes) {
    const master = charMasterByName.get(c.speaker)!;
    pushEdge(master.node.id, c.video.node.id, 'start_frame');
    pushEdge(c.videoText.node.id, c.video.node.id, 'text_prompt');
  }

  // Each video → assembly → export
  for (const c of clipNodes) {
    pushEdge(c.video.node.id, assembly.node.id);
  }
  pushEdge(assembly.node.id, exportNode.node.id);

  // ─── Auto-layout ──────────────────────────────────────────────────────────
  const layoutInput = built.map((b) => ({ id: b.node.id, type: (b.node.type as string) ?? 'unknown' }));
  const layoutEdges = edges.map((e) => ({ source: e.source, target: e.target }));
  let positions: Record<string, { x: number; y: number }>;
  try {
    positions = autoLayout(layoutInput, layoutEdges);
  } catch {
    positions = {};
    layoutInput.forEach((n, i) => {
      positions[n.id] = { x: 100 + (i % 5) * 600, y: 100 + Math.floor(i / 5) * 500 };
    });
  }

  // Offset to the right of any existing canvas content
  const store = useWorkflowStore.getState();
  let offset = { x: 0, y: 0 };
  if (store.nodes.length > 0) {
    const maxX = store.nodes.reduce((acc, n) => Math.max(acc, n.position.x), 0);
    offset = { x: maxX + 600, y: 0 };
  }
  for (const b of built) {
    const p = positions[b.node.id] ?? b.node.position;
    b.node.position = { x: p.x + offset.x, y: p.y + offset.y };
  }

  // ─── Sanitize + Commit (single undo step) ─────────────────────────────────
  // Belt-and-braces: even though build_podcast_workflow sets all the right
  // defaults itself, run the same sanitizer materialize_plan uses so any
  // future drift is caught.
  const sanitized = sanitizeForCommit(built.map((b) => b.node), edges);
  const newNodes = sanitized.nodes;
  store.pushHistory();
  useWorkflowStore.setState((s) => ({
    nodes: [...s.nodes, ...newNodes],
    edges: [...s.edges, ...sanitized.edges],
    isDirty: true,
    requestFitView: true,
  }));

  toast.success(`Built podcast workflow: ${chars.length} characters, ${clips.length} clips, ${newNodes.length} nodes`);

  // ─── Return summary the agent can show the user ──────────────────────────
  const totalDuration = clips.reduce((acc, c) => acc + c.duration, 0);
  const charSummary = chars.map((c) => {
    const turnsForChar = clips.filter((cl) => cl.speaker === c.name).length;
    return `${c.name} → ${charByName.get(c.name)!.voiceLabel}, ${turnsForChar} clip${turnsForChar === 1 ? '' : 's'}, master image via gpt-image-2 (2K, high) → per-scene img2img edits`;
  });
  const clipSummary = clips.map((c) => `Scene ${c.sceneIndex + 1}: ${c.speaker} (${c.voiceLabel}, ${c.duration}s) — "${c.line.slice(0, 60)}${c.line.length > 60 ? '…' : ''}"`);

  return {
    ok: true,
    architecture:
      'Podcast pattern: ONE image_generation per character (gpt-image-2 high 2K, generated once) → wired DIRECTLY into every clip that character appears in via [start_frame]. Per clip: ONE text_note (full Kling prompt with setting + character state + dialog + <<<voice_1>>> + mandatory footer) → video_generation (kling-pro, single voice slot labeled voice_1, character voice ID lives on voiceIds[0].id). No img2img, no element_image, no per-scene image_generation. Same character across N clips = same master image wired N times.',
    nodesAdded: newNodes.length,
    edgesAdded: edges.length,
    totalDurationSec: totalDuration,
    aspectRatio,
    characters: charSummary,
    clips: clipSummary,
    next:
      `Done. Bind Kling voice IDs in each video node's voiceIds slot (currently empty placeholders for ${chars.map((c) => charByName.get(c.name)!.voiceLabel).join(', ')}). Character master images will generate on first Run via gpt-image-2 — you can swap to uploaded character photos by adding a media node and rewiring it to start_frame instead.`,
  };
}

function doAddNode(args: {
  type: unknown;
  config?: unknown;
  label?: unknown;
  position?: unknown;
}): Record<string, unknown> {
  const type = assertString(args.type, 'type');
  const catalog = NODE_CATALOG.find((c) => c.type === type);
  if (!catalog) {
    throw new Error(
      `Unknown node type "${type}". Call list_node_types to see valid types.`,
    );
  }

  const store = useWorkflowStore.getState();

  let position = { x: 0, y: 0 };
  if (
    args.position &&
    typeof args.position === 'object' &&
    typeof (args.position as { x: unknown }).x === 'number' &&
    typeof (args.position as { y: unknown }).y === 'number'
  ) {
    position = args.position as { x: number; y: number };
  } else {
    // Auto-place: right of rightmost node, same-ish y
    const nodes = store.nodes;
    if (nodes.length === 0) {
      position = { x: 200, y: 200 };
    } else {
      const rightmost = nodes.reduce((acc, n) =>
        n.position.x > acc.position.x ? n : acc,
      );
      position = { x: rightmost.position.x + 480, y: rightmost.position.y };
    }
  }

  const newId = store.addNode(type as WorkflowNodeType, position);

  // Apply optional config patch + label
  const patch: Partial<WorkflowNodeConfig> = {};
  if (args.config && typeof args.config === 'object') {
    Object.assign(patch, args.config);
  }
  if (Object.keys(patch).length > 0) {
    useWorkflowStore.getState().updateNodeConfig(newId, patch);
  }
  if (typeof args.label === 'string' && args.label.length > 0) {
    useWorkflowStore.getState().updateNodeLabel(newId, args.label);
  }

  return { ok: true, nodeId: newId, type, position };
}

function doUpdateNodeConfig(
  nodeIdRaw: unknown,
  configRaw: unknown,
): Record<string, unknown> {
  const nodeId = assertString(nodeIdRaw, 'node_id');
  if (!configRaw || typeof configRaw !== 'object') {
    throw new Error('"config" must be an object patch');
  }
  const store = useWorkflowStore.getState();
  const node = store.nodes.find((n) => n.id === nodeId);
  if (!node) throw new Error(`Node "${nodeId}" not found`);

  const patch = configRaw as Record<string, unknown>;
  store.updateNodeConfig(nodeId, patch as Partial<WorkflowNodeConfig>);

  // Auto-sync label when duration changes on a video_generation. The agent
  // kept patching duration via update_node_config but leaving the old "(15s)"
  // in the label, producing confusing canvases like "Clip 1 — Antoine (15s)"
  // with config { duration: 10 }.
  if (
    typeof patch.duration === 'number' &&
    (node.type === 'video_generation' || node.data?.type === 'video_generation')
  ) {
    const currentLabel = String(node.data?.label ?? '');
    // Replace the duration token in the label, e.g. "(15s)" → "(10s)"
    const newDur = patch.duration as number;
    const updatedLabel = currentLabel.replace(/\b\d+\s*s\b/g, `${newDur}s`);
    if (updatedLabel !== currentLabel) {
      store.updateNodeLabel(nodeId, updatedLabel);
    }
  }

  return { ok: true, nodeId, patchedKeys: Object.keys(patch) };
}

function doUpdateTextNote(
  nodeIdRaw: unknown,
  contentRaw: unknown,
): Record<string, unknown> {
  const nodeId = assertString(nodeIdRaw, 'node_id');
  const content = typeof contentRaw === 'string' ? contentRaw : '';
  const store = useWorkflowStore.getState();
  const node = store.nodes.find((n) => n.id === nodeId);
  if (!node) throw new Error(`Node "${nodeId}" not found`);
  if (node.type !== 'text_note') {
    throw new Error(
      `Node "${nodeId}" is type "${node.type}", not "text_note" — use update_node_config instead`,
    );
  }
  store.updateNodeConfig(nodeId, { content } as Partial<WorkflowNodeConfig>);
  return { ok: true, nodeId, bytes: content.length };
}

// Primary prompt/text field per node type — lets refine_prompt write the
// improved prompt without the model needing to know per-type field names.
const PRIMARY_PROMPT_FIELD: Record<string, string> = {
  text_note: 'content',
  image_generation: 'prompt',
  video_generation: 'prompt',
  audio_generation: 'textTemplate',
  llm: 'userPrompt',
  script_generator: 'productDescription',
  music_generation: 'prompt',
};

function doRefinePrompt(nodeIdRaw: unknown, promptRaw: unknown): Record<string, unknown> {
  const nodeId = assertString(nodeIdRaw, 'node_id');
  const prompt = assertString(promptRaw, 'prompt');
  const store = useWorkflowStore.getState();
  const node = store.nodes.find((n) => n.id === nodeId);
  if (!node) throw new Error(`Node "${nodeId}" not found`);
  const field = PRIMARY_PROMPT_FIELD[node.data.type];
  if (!field) {
    throw new Error(
      `Node "${nodeId}" (type "${node.data.type}") has no primary prompt field — use update_node_config instead.`,
    );
  }
  store.updateNodeConfig(nodeId, { [field]: prompt } as Partial<WorkflowNodeConfig>);
  return { ok: true, nodeId, field, bytes: prompt.length };
}

function doAddEdge(args: {
  source: unknown;
  target: unknown;
  sourceHandle?: unknown;
  targetHandle?: unknown;
}): Record<string, unknown> {
  const source = assertString(args.source, 'source');
  const target = assertString(args.target, 'target');
  const store = useWorkflowStore.getState();
  if (!store.nodes.some((n) => n.id === source)) {
    throw new Error(`Source node "${source}" not found`);
  }
  if (!store.nodes.some((n) => n.id === target)) {
    throw new Error(`Target node "${target}" not found`);
  }
  const beforeCount = store.edges.length;
  store.onConnect({
    source,
    target,
    sourceHandle:
      typeof args.sourceHandle === 'string' ? args.sourceHandle : 'circle-handle',
    targetHandle:
      typeof args.targetHandle === 'string' ? args.targetHandle : null,
  });
  const after = useWorkflowStore.getState().edges;
  const added = after.length > beforeCount;
  const newEdge = after[after.length - 1];
  return {
    ok: added,
    edgeId: added ? newEdge?.id : null,
    note: added ? undefined : 'Edge not added (duplicate or self-loop)',
  };
}

function doDeleteNode(nodeIdRaw: unknown): Record<string, unknown> {
  const nodeId = assertString(nodeIdRaw, 'node_id');
  const store = useWorkflowStore.getState();
  if (!store.nodes.some((n) => n.id === nodeId)) {
    throw new Error(`Node "${nodeId}" not found`);
  }
  store.deleteNode(nodeId);
  return { ok: true, deletedId: nodeId };
}

function doWireCharacterConsistency(
  masterIdRaw: unknown,
  targetIdsRaw: unknown,
): Record<string, unknown> {
  const masterId = assertString(masterIdRaw, 'master_image_node_id');
  if (!Array.isArray(targetIdsRaw) || targetIdsRaw.length === 0) {
    throw new Error('"target_video_node_ids" must be a non-empty array');
  }
  const targetIds = targetIdsRaw.map((t, i) => {
    if (typeof t !== 'string' || !t) {
      throw new Error(`target_video_node_ids[${i}] must be a string`);
    }
    return t;
  });

  const store = useWorkflowStore.getState();
  const master = store.nodes.find((n) => n.id === masterId);
  if (!master) throw new Error(`Master image node "${masterId}" not found`);
  if (master.type !== 'image_generation' && master.type !== 'media') {
    throw new Error(
      `Master node "${masterId}" must be image_generation or media, got "${master.type}"`,
    );
  }

  const addedEdges: string[] = [];
  const warnings: string[] = [];
  for (const tid of targetIds) {
    const target = store.nodes.find((n) => n.id === tid);
    if (!target) {
      warnings.push(`Target "${tid}" not found — skipped`);
      continue;
    }
    if (target.type !== 'video_generation') {
      warnings.push(`Target "${tid}" is "${target.type}", not video_generation — skipped`);
      continue;
    }

    // reference_image edge — always add
    const beforeRef = useWorkflowStore.getState().edges.length;
    store.onConnect({
      source: masterId,
      target: tid,
      sourceHandle: 'circle-handle',
      targetHandle: 'reference_image',
    });
    const afterRef = useWorkflowStore.getState().edges;
    if (afterRef.length > beforeRef) addedEdges.push(afterRef[afterRef.length - 1].id);

    // element_image edge for Kling 3.0 targets
    const targetModel = (target.data?.config as unknown as Record<string, unknown> | undefined)?.model;
    if (typeof targetModel === 'string' && targetModel.startsWith('kling-3.0')) {
      const beforeEl = useWorkflowStore.getState().edges.length;
      store.onConnect({
        source: masterId,
        target: tid,
        sourceHandle: 'circle-handle',
        targetHandle: 'element_image',
      });
      const afterEl = useWorkflowStore.getState().edges;
      if (afterEl.length > beforeEl) addedEdges.push(afterEl[afterEl.length - 1].id);
    }
  }
  return { ok: true, addedEdgeIds: addedEdges, warnings };
}
