/**
 * Static checks for workflow templates. Used by scripts/test-templates.ts.
 *
 * Input is the node/edge shape the canvas receives after a template is
 * cloned (see template-prepare.ts and templates.ts → templateToJSON). Each
 * check mirrors a rule the app enforces at run time: node types the canvas
 * knows, handles that exist, models the API routes accept, keys that can be
 * saved in Settings > API Keys, and enum values the executor branches on.
 */

import {
  NODE_CATALOG,
  VIDEO_MODELS,
  IMAGE_MODELS,
  LLM_MODELS,
  LIPSYNC_MODEL_INPUT_TYPE,
  UPSCALER_ENGINES,
} from './constants';
import { ALLOWED_LLM_MODELS } from './llm-allowlist';
import { PROVIDERS } from '../provider-registry';
import { FAL_VIDEO_MODELS } from '../fal-client';
import { VIDEO_MODELS as KIE_VIDEO_MODELS } from '../kie-ai';
import { getSkillById } from './skills';
import { normalizeNodeType } from './template-prepare';

export interface TemplateIssue {
  nodeId?: string;
  message: string;
}

interface RawNode {
  id: string;
  type: string;
  label?: string;
  config?: Record<string, unknown>;
  data?: { label?: string; config?: Record<string, unknown> };
}

interface RawEdge {
  id?: string;
  source: string;
  target: string;
  sourceHandle?: string | null;
  targetHandle?: string | null;
}

/** Keys a user can save in Settings > API Keys. */
export const STORABLE_KEYS = new Set(PROVIDERS.map((p) => p.keyField));

const CATALOG = new Map(NODE_CATALOG.map((c) => [c.type as string, c]));

const ENUMS: Record<string, Record<string, readonly string[]>> = {
  runner: { mode: ['manual', 'continuous', 'scheduled'] },
  media: { selectionMode: ['sequential', 'random', 'round_robin'] },
  llm: { provider: ['anthropic', 'openai'] },
  text_splitter: { provider: ['anthropic', 'openai'] },
  text_note: { color: ['yellow', 'blue', 'green', 'pink', 'gray'], fontSize: ['sm', 'base', 'lg'] },
  audio_generation: { provider: ['elevenlabs', 'minimax', 'chatterbox'], textSource: ['template', 'input'] },
  lipsync: { resolution: ['720p', '1080p'] },
  video_generation: { sourceType: ['text_to_video', 'image_to_video', 'video_to_video'] },
  image_generation: { aspectRatio: ['9:16', '16:9', '1:1'] },
  export: {
    destination: ['library', 'download'],
    format: ['mp4', 'webm', 'png', 'jpg', 'webp', 'gif'],
    quality: ['standard', 'high'],
  },
  assembly: {
    resolution: ['square_hd', 'square', 'portrait_4_3', 'portrait_16_9', 'landscape_4_3', 'landscape_16_9', 'custom'],
  },
  mirage: { mode: ['captions', 'video', 'creator', 'ads'] },
  loop: { mode: ['count', 'array'] },
};

/** Node types whose output is a downloadable URL (what Export needs). */
const URL_OUTPUT_TYPES = new Set(['image', 'video', 'audio']);

const VIDEO_FORMATS = ['mp4', 'webm', 'gif'];
const IMAGE_FORMATS = ['png', 'jpg', 'webp'];

function nodeConfig(n: RawNode): Record<string, unknown> {
  const type = normalizeNodeType(n.type);
  const defaults = (CATALOG.get(type)?.defaultConfig ?? {}) as unknown as Record<string, unknown>;
  return { ...defaults, ...(n.data?.config ?? n.config ?? {}) };
}

/** Which provider keys a node needs at run time (each inner array is "any one of"). */
function requiredKeys(type: string, c: Record<string, unknown>): string[][] {
  switch (type) {
    case 'llm':
    case 'text_splitter':
      return [[String(c.provider)]];
    case 'script_generator':
      return [['openai']];
    case 'audio_generation':
      return [[c.provider === 'chatterbox' ? 'replicate' : String(c.provider)]];
    case 'lipsync':
    case 'assembly':
      return [['fal']];
    case 'video_generation': {
      const meta = VIDEO_MODELS.find((m) => m.value === c.model);
      if (!meta) return [];
      if (meta.backend === 'fal') return [['fal']];
      if (meta.backend === 'piapi') return [['piapi']];
      return [['kie', 'fal']];
    }
    case 'image_generation':
      return [[c.model === 'z-image-turbo' ? 'wavespeed' : 'fal']];
    case 'upscaler':
      return [[c.engine === 'wavespeed-ultimate' ? 'wavespeed' : 'fal']];
    case 'mirage':
      return [['mirage']];
    case 'smart_ads_generator':
      return [['anthropic'], ['kie']];
    case 'video_remake':
      return [['openai']];
    case 'instagram_scraper':
    case 'tiktok_scraper':
      return [['apify']];
    default:
      return [];
  }
}

export function validateTemplateGraph(rawNodes: RawNode[], rawEdges: RawEdge[]): TemplateIssue[] {
  const issues: TemplateIssue[] = [];
  const add = (message: string, nodeId?: string) => issues.push({ message, nodeId });

  const nodes = rawNodes.map((n) => ({ ...n, type: normalizeNodeType(n.type), cfg: nodeConfig(n) }));
  const byId = new Map(nodes.map((n) => [n.id, n]));
  if (byId.size !== nodes.length) add('duplicate node ids');

  // ── Node types ─────────────────────────────────────────────
  for (const n of nodes) {
    if (!CATALOG.has(n.type)) add(`unknown node type "${n.type}"`, n.id);
  }

  // ── Edges: endpoints, handles, data types ──────────────────
  const inbound = new Map<string, { edge: RawEdge; slot: string | undefined; srcType: string }[]>();
  for (const e of rawEdges) {
    const src = byId.get(e.source);
    const tgt = byId.get(e.target);
    if (!src || !tgt) {
      add(`edge ${e.source} -> ${e.target} points at a missing node`);
      continue;
    }
    const srcCat = CATALOG.get(src.type);
    const tgtCat = CATALOG.get(tgt.type);
    if (!srcCat || !tgtCat) continue;
    if (!tgtCat.hasTarget) add(`"${tgt.type}" has no input handle but ${src.id} is wired into it`, tgt.id);

    // Source handle: default handle, or a named output slot that exists.
    let srcType: string = srcCat.outputType ?? 'any';
    // Media holds whatever the user uploads (image or video); Face Swap
    // outputs the kind of target it swaps into.
    if (src.type === 'media') srcType = 'any';
    if (src.type === 'face_swap') srcType = src.cfg.targetType === 'video' ? 'video' : 'image';
    const sh = e.sourceHandle || 'circle-handle';
    if (sh !== 'circle-handle') {
      const outSlot = srcCat.outputSlots?.find((s) => s.id === sh);
      if (!outSlot) add(`source handle "${sh}" does not exist on ${src.type}`, src.id);
      else srcType = outSlot.type;
      if (src.type === 'text_splitter' && outSlot) {
        const idx = Number(sh.replace('output_', ''));
        if (idx > Number(src.cfg.splitCount)) add(`uses ${sh} but splitCount is ${src.cfg.splitCount}`, src.id);
      }
    }

    // Target handle: explicit handle must exist; a missing handle is only
    // unambiguous when the target has a single input slot.
    const slots = tgtCat.inputSlots ?? [];
    let slotId = e.targetHandle ?? undefined;
    if (slotId) {
      if (!slots.some((s) => s.id === slotId)) {
        add(`target handle "${slotId}" does not exist on ${tgt.type} (has: ${slots.map((s) => s.id).join(', ') || 'none'})`, tgt.id);
        slotId = undefined;
      }
    } else if (slots.length === 1) {
      slotId = slots[0].id;
    } else if (slots.length > 1) {
      add(`edge from ${src.id} into ${tgt.type} has no target handle and ${tgt.type} has ${slots.length} inputs`, tgt.id);
    }
    const slot = slots.find((s) => s.id === slotId);
    if (slot && srcType !== 'any' && !slot.accepts?.some((a) => a === 'any' || a === srcType)) {
      add(`${src.type} (${srcType}) wired into "${slot.id}" which accepts ${slot.accepts?.join('/')}`, tgt.id);
    }
    if (tgt.type === 'export' && srcType !== 'any' && !URL_OUTPUT_TYPES.has(srcType)) {
      add(`Export receives ${srcType} from ${src.type}; Export saves files, so it needs an image, video or audio`, tgt.id);
    }
    const list = inbound.get(tgt.id) ?? [];
    list.push({ edge: e, slot: slotId, srcType });
    inbound.set(tgt.id, list);
  }

  // ── Graph shape: cycles and loose nodes ────────────────────
  const connected = new Set<string>();
  for (const e of rawEdges) {
    connected.add(e.source);
    connected.add(e.target);
  }
  if (nodes.length > 1) {
    for (const n of nodes) if (!connected.has(n.id)) add('node is not connected (the canvas warns on run)', n.id);
  }
  {
    const indeg = new Map(nodes.map((n) => [n.id, 0]));
    for (const e of rawEdges) if (indeg.has(e.target)) indeg.set(e.target, (indeg.get(e.target) ?? 0) + 1);
    const queue = [...indeg.entries()].filter(([, d]) => d === 0).map(([id]) => id);
    let seen = 0;
    while (queue.length) {
      const id = queue.shift()!;
      seen++;
      for (const e of rawEdges) {
        if (e.source !== id || !indeg.has(e.target)) continue;
        indeg.set(e.target, (indeg.get(e.target) ?? 0) - 1);
        if (indeg.get(e.target) === 0) queue.push(e.target);
      }
    }
    if (seen !== nodes.length) add('graph contains a cycle');
  }

  // ── Per-node rules ─────────────────────────────────────────
  for (const n of nodes) {
    const cat = CATALOG.get(n.type);
    if (!cat) continue;
    const c = n.cfg;
    const ins = inbound.get(n.id) ?? [];
    const hasTextIn = ins.some((i) => i.srcType === 'text');
    const inSlot = (id: string) => ins.filter((i) => i.slot === id);

    for (const slot of cat.inputSlots ?? []) {
      if (!slot.optional && inSlot(slot.id).length === 0) add(`required input "${slot.label}" is not connected`, n.id);
    }

    for (const [field, allowed] of Object.entries(ENUMS[n.type] ?? {})) {
      if (c[field] !== undefined && !allowed.includes(String(c[field]))) {
        add(`${field} "${String(c[field])}" is not one of ${allowed.join(', ')}`, n.id);
      }
    }

    for (const group of requiredKeys(n.type, c)) {
      if (!group.some((k) => STORABLE_KEYS.has(k))) {
        add(`needs a ${group.join(' or ')} key, which Settings > API Keys cannot store`, n.id);
      }
    }

    switch (n.type) {
      case 'llm':
      case 'text_splitter': {
        const provider = String(c.provider) as 'anthropic' | 'openai';
        const model = String(c.model);
        if (!ALLOWED_LLM_MODELS[provider]?.includes(model)) add(`model "${model}" is rejected by /api/workflows/llm for ${provider}`, n.id);
        if (!LLM_MODELS[provider]?.some((m) => m.value === model)) add(`model "${model}" is not in the node's model dropdown`, n.id);
        if (n.type === 'llm') {
          const userPrompt = String(c.userPrompt ?? '').trim();
          if (c.promptFromInput && !hasTextIn) add('promptFromInput is on but no text input is connected', n.id);
          if (!c.promptFromInput && !userPrompt) add('no user prompt and promptFromInput is off', n.id);
          if (c.skillId && !getSkillById(String(c.skillId))) add(`unknown skillId "${String(c.skillId)}"`, n.id);
          if (c.imageFromInput && !ins.some((i) => i.srcType === 'image' || i.srcType === 'any')) add('imageFromInput is on but no image is connected', n.id);
        } else {
          const count = Number(c.splitCount);
          if (!(count >= 1 && count <= 5)) add(`splitCount ${count} must be 1 to 5`, n.id);
          if (!hasTextIn) add('Text Splitter has no text input', n.id);
        }
        break;
      }
      case 'script_generator':
        if (c.textFromInput ? !hasTextIn : !String(c.productDescription ?? '').trim()) {
          add('Script Generator has no product description (set one or connect text with textFromInput)', n.id);
        }
        break;
      case 'audio_generation':
        if (c.textFromInput && !hasTextIn) add('textFromInput is on but no text input is connected', n.id);
        if (!c.textFromInput && !String(c.textTemplate ?? '').trim()) {
          add(hasTextIn ? 'text is connected but textFromInput is off, so the voice reads an empty template' : 'no text to read', n.id);
        }
        if (c.provider === 'elevenlabs' && !String(c.voiceId ?? '').trim()) add('ElevenLabs voiceId is empty', n.id);
        break;
      case 'lipsync': {
        const model = String(c.model);
        const need = LIPSYNC_MODEL_INPUT_TYPE[model];
        if (!need) add(`lipsync model "${model}" is unknown`, n.id);
        if (model === 'fabric-1.0' && c.resolution !== '720p') add('Fabric 1.0 accepts 720p (or 480p) only', n.id);
        const visual = inSlot('video')[0];
        if (need && visual && visual.srcType !== 'any' && visual.srcType !== need) {
          add(`lipsync model "${model}" needs a ${need} but gets a ${visual.srcType}`, n.id);
        }
        break;
      }
      case 'video_generation': {
        const meta = VIDEO_MODELS.find((m) => m.value === c.model);
        if (!meta) {
          add(`video model "${String(c.model)}" is not in VIDEO_MODELS`, n.id);
          break;
        }
        if (!meta.durations.includes(Number(c.duration))) add(`duration ${String(c.duration)} not in ${meta.durations.join('/')} for ${meta.value}`, n.id);
        if (meta.aspectRatios && !meta.aspectRatios.includes(String(c.aspectRatio))) add(`aspect ratio ${String(c.aspectRatio)} not supported by ${meta.value}`, n.id);
        if (meta.backend === 'fal' && !FAL_VIDEO_MODELS.some((m) => m.id === meta.value)) add(`no fal.ai mapping for ${meta.value}`, n.id);
        if (meta.backend === 'kie' && !KIE_VIDEO_MODELS.some((m) => m.id === (meta.kieModelId || meta.value))) add(`no Kie.ai mapping for ${meta.value}`, n.id);
        if (c.promptFromInput ? !hasTextIn : !String(c.prompt ?? '').trim()) add('video node has no prompt', n.id);
        if (meta.type === 'image_to_video' || c.sourceType === 'image_to_video') {
          if (!ins.some((i) => (i.srcType === 'image' || i.srcType === 'any') && (!i.slot || ['source_media', 'start_frame', 'reference_image'].includes(i.slot)))) {
            add('image-to-video node has no image input', n.id);
          }
          if (!meta.supportsImageInput) add(`${meta.value} does not take an image`, n.id);
        }
        break;
      }
      case 'image_generation':
        if (!IMAGE_MODELS.some((m) => m.value === c.model)) add(`image model "${String(c.model)}" is unknown`, n.id);
        if (c.promptFromInput ? !hasTextIn : !String(c.prompt ?? '').trim()) add('image node has no prompt', n.id);
        break;
      case 'upscaler':
        if (!UPSCALER_ENGINES.some((e) => e.value === c.engine)) add(`upscaler engine "${String(c.engine)}" is unknown`, n.id);
        break;
      case 'assembly':
        if (inSlot('video').length + ((c.manualVideoUrls as unknown[]) ?? []).length < 2) add('Assembly needs at least 2 videos', n.id);
        break;
      case 'export': {
        const fmt = String(c.format);
        const kinds = new Set(ins.map((i) => i.srcType));
        if (kinds.has('video') && !VIDEO_FORMATS.includes(fmt)) add(`exports a video as .${fmt}`, n.id);
        if (kinds.has('image') && !IMAGE_FORMATS.includes(fmt)) add(`exports an image as .${fmt}`, n.id);
        if (kinds.has('audio')) add('Export has no audio format (mp3); end the chain at the voice node instead', n.id);
        if (ins.length > 1) add('Export saves only the first connected input; use one Export per output', n.id);
        break;
      }
      case 'mirage':
        if (c.mode === 'captions' && !String(c.templateId ?? '').trim()) add('Mirage captions needs a templateId', n.id);
        break;
    }
  }

  return issues;
}
