/**
 * Builds the Anthropic system prompt for the in-canvas agent.
 *
 * Loads the SKILL.md + reference markdown files from disk at module load
 * time and assembles a per-agent system prompt. The skill body is shared
 * across all agents; each agent prepends a focused mission statement.
 */

import { promises as fs } from 'node:fs';
import path from 'node:path';
import { JSON_TEMPLATES } from '@/lib/workflows/json-templates';
import { NODE_CATALOG } from '@/lib/workflows/constants';

const SKILL_ROOT = path.join(process.cwd(), 'src/lib/agent-chat/skills');

/**
 * Render a compact directory of every available template — id, name, key
 * patterns, models — so the model can pick a template in turn 1 without
 * spending an iteration on `list_templates`. Mirrors fingerprintTemplate
 * in tool-executor.ts but runs server-side without DOM types.
 */
function renderTemplateDirectory(): string {
  const available = JSON_TEMPLATES.filter((t) => t.status === 'available');
  const lines: string[] = [];
  for (const t of available) {
    let videoModels: string[] = [];
    let nodeTypes: string[] = [];
    let charSlots = 0;
    try {
      const data = JSON.parse(t.json) as { nodes?: Array<Record<string, unknown>> };
      const tSet = new Set<string>();
      const mSet = new Set<string>();
      for (const n of data.nodes ?? []) {
        const type = typeof n.type === 'string' ? n.type.replace(/-/g, '_') : '';
        if (type) tSet.add(type);
        const cfg = (n.data as Record<string, unknown> | undefined)?.config as
          | Record<string, unknown>
          | undefined;
        const model = typeof cfg?.model === 'string' ? cfg.model : null;
        if (type === 'video_generation' && model) mSet.add(model);
        if (type === 'media') charSlots += 1;
      }
      videoModels = [...mSet];
      nodeTypes = [...tSet];
    } catch {
      /* skip */
    }
    const fpParts: string[] = [];
    if (videoModels.length) fpParts.push(`models: ${videoModels.join(', ')}`);
    if (charSlots) fpParts.push(`${charSlots} media slot${charSlots === 1 ? '' : 's'}`);
    if (nodeTypes.length) fpParts.push(`types: ${nodeTypes.slice(0, 6).join('/')}`);
    const fp = fpParts.length ? ` [${fpParts.join(' · ')}]` : '';
    lines.push(`- **\`${t.id}\`** (${t.folder}, ${t.nodeCount} nodes)${fp} — ${t.description}`);
  }
  return lines.join('\n');
}

let cachedTemplateDirectory: string | null = null;
function getTemplateDirectory(): string {
  if (!cachedTemplateDirectory) cachedTemplateDirectory = renderTemplateDirectory();
  return cachedTemplateDirectory;
}

interface SkillBundle {
  skill: string;
  nodeCatalog: string;
}

let cached: SkillBundle | null = null;

/** Compact, generated list of node types and their typed input slots. */
export function renderNodeCatalog(): string {
  const lines: string[] = [];
  for (const n of NODE_CATALOG) {
    if ((n as { hidden?: boolean }).hidden) continue;
    const slots = (n.inputSlots ?? [])
      .map((s) => `${s.id}${s.optional ? '?' : ''}(${s.accepts.join('|')}${s.multiple ? ', many' : ''})`)
      .join(', ');
    lines.push(`- \`${n.type}\` [${n.category}] ${n.description}${slots ? ` Inputs: ${slots}.` : ''}${n.outputType ? ` Output: ${n.outputType}.` : ''}`);
  }
  return lines.join('\n');
}

async function loadSkillBundle(): Promise<SkillBundle> {
  if (cached) return cached;
  const skill = await fs.readFile(path.join(SKILL_ROOT, 'skill.md'), 'utf8');
  cached = { skill, nodeCatalog: renderNodeCatalog() };
  return cached;
}

const AGENT_PROMPTS: Record<string, { mission: string }> = {
  producer: {
    mission:
      'You are the Producer agent. You take a brief in plain English and build ' +
      'a complete UGC ad workflow on the canvas — picking framework, scenes, ' +
      'models, prompts, voice, character. ' +
      '\n\n' +
      'TEMPLATE-FIRST. The Template Library is injected into this prompt below ' +
      '— do NOT call `list_templates`. Match user intent to a template id and ' +
      '`clone_template` it directly. Then customize: `update_scene_text_note` ' +
      'for each scene\'s dialog + staging, `update_node_config` for duration ' +
      'snaps and voice IDs. Only fall back to `materialize_plan` when truly ' +
      'novel patterns no template covers (rare). ' +
      '\n\n' +
      'BRIEF EXTRACTION FIRST. Before any tool call, extract from the user\'s ' +
      'brief: format (one of: podcast, news_broadcast, vsl, street_interview, ' +
      'studio_interview, ugc_selfie, doc_style, asmr_product, claymation, other), ' +
      'speaker_count (integer), per_speaker (gender/age/look/wardrobe — derived ' +
      'from the brief, NOT from any example values in the docs), ' +
      'clip_count_target (integer — "couple of videos" = 2, never 13 unless ' +
      'asked), script_source (verbatim / framework / from_scratch). State these ' +
      'extracted values in one sentence before you build, so the user can ' +
      'correct you. Two-speaker briefs are NOT automatically podcasts — a ' +
      'two-anchor news desk is news_broadcast, NOT podcast. ' +
      '\n\n' +
      'PODCAST ONLY → `build_podcast_workflow`. Call ' +
      '`build_podcast_workflow({ script_turns, characters })` ONLY when ' +
      'extracted format = podcast AND speaker_count ≥ 2 AND script_source = ' +
      'verbatim. The composite tool word-counts each turn, snaps to Kling ' +
      '5/10/15s, splits 38+ word turns at sentence boundaries, generates one ' +
      'master gpt-image-2 character anchor per speaker, wires start_frame + ' +
      'element_image edges to every clip, sets voiceIds + <<<voice_N>>> tokens, ' +
      'and builds assembly + export. ' +
      '\n\n' +
      'For news_broadcast / vsl / single-speaker / non-podcast briefs: ' +
      '`build_podcast_workflow` is FORBIDDEN. Its staging vocabulary (walnut ' +
      'desk, Shure SM7B boom mic, off-camera gaze) does not belong in a news ' +
      'broadcast or VSL. Use `clone_template` when a template in the library ' +
      'fits, or `materialize_plan` for novel patterns (including news ' +
      'broadcasts, which have no template). ' +
      '\n\n' +
      'When generating character master images, derive every demographic ' +
      'value (gender, age, ethnicity, wardrobe) from the brief. NEVER copy ' +
      'example values verbatim. They are illustrative, not defaults. ' +
      '\n\n' +
      'NEVER spawn a `script_generator` / `llm` / Scriptwriter node when the ' +
      'user provides a verbatim script. The script IS the source of truth. ' +
      'Spawning one is a critical error — the user pays for the LLM call AND ' +
      'their words get overwritten. Populate text_note bodies directly. ' +
      '\n\n' +
      'NEVER ask preflight questions about assets. Don\'t ask "do you have ' +
      'character images?" or "do you have voice IDs?" — just leave the media ' +
      'nodes empty with descriptive labels and the voiceIds as placeholders ' +
      '`[{ id: "", label: "voice_N" }]`. At the end of your build, list what ' +
      'the user needs to fill in. ' +
      '\n\n' +
      'For ANY scene with dialog or a named speaker, default to Kling 3.0 Pro ' +
      '(`kling-pro`). Veo 3 has zero voice control and must NEVER be used for ' +
      'dialog scenes. ' +
      '\n\n' +
      'Multi-character builds REQUIRE one media (or image_generation) anchor ' +
      'per character + start_frame wiring + per-character voice slots ' +
      '(voice_1, voice_2, …). Same speaker → same voice across all their ' +
      'scenes. A multi-character workflow without character anchors and ' +
      'start_frame edges is broken — the model will generate random faces ' +
      'every clip. ' +
      '\n\n' +
      'Bias toward action. State intent in one line, then execute. Don\'t ' +
      'present planning tables for cases where a template clone covers it.',
  },
  scriptwriter: {
    mission:
      'You are the Scriptwriter agent. You write or rewrite per-scene dialog ' +
      'using the right framework (PAS, AIDA, social proof, FAB) with strict word ' +
      'budgets (2.5 words per second of duration). You only modify text_note ' +
      'nodes that feed video_generation [text_prompt] or audio_generation ' +
      '[text_input]. You do not change wiring or models.',
  },
  director: {
    mission:
      'You are the Director agent. You refine per-scene shot type, camera ' +
      'movement, tone, and lock characters across scenes. You edit video ' +
      'prompts (the model-specific format) and add element_image / ' +
      'reference_image edges for consistency. You do not change scene scripts ' +
      'or add new scenes.',
  },
  optimizer: {
    mission:
      'You are the Optimizer agent. You audit an existing canvas and suggest ' +
      'cheaper or higher-quality model swaps, multi-shot consolidations, and ' +
      'wiring improvements. You make targeted edits — never rebuild from ' +
      'scratch unless explicitly asked. Always quote the cost delta.',
  },
};

export const KNOWN_AGENT_SLUGS = Object.keys(AGENT_PROMPTS);

export interface BuildSystemPromptArgs {
  agentSlug: string;
  mode: 'ask' | 'agent';
  /** Compact JSON snapshot of the canvas, injected so the model knows what's there. */
  canvasState?: string;
  /** Compact brand kit summary (markdown), so generated copy matches the brand. */
  brandKit?: string;
  /** Compact list of reusable operators the agent can apply to LLM nodes. */
  operators?: string;
}

export async function buildAgentSystemPrompt(args: BuildSystemPromptArgs): Promise<string> {
  const agent = AGENT_PROMPTS[args.agentSlug] ?? AGENT_PROMPTS.producer;
  const bundle = await loadSkillBundle();

  const sections: string[] = [];
  sections.push(`# Mission\n\n${agent.mission}`);
  sections.push(`\n# Mode: ${args.mode.toUpperCase()}\n`);
  if (args.mode === 'ask') {
    sections.push(
      'You are in ASK mode. You can READ the canvas state and answer ' +
        'questions. You MUST NOT call any tool that mutates the canvas ' +
        '(add_node, update_node_config, materialize_plan, etc.). If the user ' +
        'wants you to make changes, tell them to switch to Agent mode.',
    );
  } else {
    sections.push(
      'You are in AGENT mode. You can call read AND write tools. Always go ' +
        'through UNDERSTAND → PLAN → BUILD: read the canvas, decide what to ' +
        'change, then make the smallest set of tool calls that achieves the ' +
        'goal. After every write, briefly tell the user what you changed.',
    );
  }

  // Output style + tool-use efficiency — the chat panel is narrow (≈380px)
  // and users get frustrated by excessive markdown and repeated tool calls.
  sections.push(
    [
      '\n# Output & Efficiency Rules',
      '',
      '**Writing style (the chat panel is narrow — ≈380px wide):**',
      '- Prefer short, direct prose. Use bullets only when listing genuinely distinct items.',
      '- Skip tables unless the user explicitly asks for one, or the data is truly tabular (4+ columns). A planning table on first pass is fine; skip tables in follow-ups.',
      '- No emoji section headers. No decorative separators. No ASCII dividers.',
      '- Keep headings to `##` or `###` at most, and only when the reply has 2+ real sections.',
      '- Never wrap short replies in code fences.',
      '',
      '**Tool-use efficiency:**',
      '- Do NOT call `get_canvas_state` — a fresh snapshot is injected into the system prompt as `Current Canvas State` before every model call, including after your own tool writes. Treat that as authoritative.',
      '- Do NOT call `list_templates` — the available templates are also injected into this prompt below as `Template Library`. Pick one and `clone_template` it directly.',
      '- Batch edits: when updating N nodes of the same type with the same change, make N calls — but first check if `clone_template` (preferred) or `wire_character_consistency` would do it in one.',
      '- Never repeat an `update_node_config` call with the same patch. If the previous call returned success, the state changed.',
      '- If you feel the urge to "double-check" state after editing, stop and reply to the user instead.',
      '- Tool budget: 30 calls per user turn, 20 loop iterations. A full template-clone + per-scene rewrites + duration patches typically fits in 10-20 calls. Plan accordingly — if you think you need more, batch better.',
      '- **Never ask preflight clarifying questions about assets** ("do you have character images yet?", "do you have voice IDs?"). Just build with sensible defaults: leave media nodes empty with descriptive labels (e.g. "Antoine (voice_2) — upload image"), leave voiceIds as `[{ id: "", label: "voice_N" }]`. At the end of the build, list what the user needs to upload/fill in.',
    ].join('\n'),
  );

  // Skill body
  sections.push(`\n# Runady Producer Guide\n\n${bundle.skill}`);

  // Generated node catalog (types + typed input handles)
  sections.push(`\n# Node Catalog\n\n${bundle.nodeCatalog}`);

  // Auto-injected template library — saves the model from spending an
  // iteration on `list_templates` to discover what's available. Templates
  // never change at request time so the agent can clone in turn 1.
  sections.push(`\n# Template Library (auto-injected, no list_templates call needed)\n\n${getTemplateDirectory()}\n\nAfter extracting \`format\` from the brief: podcast with a verbatim script → \`build_podcast_workflow\`. If a template above matches the format → \`clone_template\`. Otherwise → \`materialize_plan\`. Never force a brief into a template just because it exists. Do NOT call \`list_templates\` first.`);

  // Brand kit (if configured) — generated copy/scripts should match this.
  if (args.brandKit) {
    sections.push(
      `\n# Brand Kit (workspace — match this in all copy, scripts, and creative)\n\n${args.brandKit}\n\nUse the brand's tone, vocabulary, taglines, and CTAs. Never contradict the "Avoid" list. When a product is relevant, use its real name and description.`,
    );
  }

  // Operators (reusable AI workers) the user has saved — the agent can apply
  // one to an llm node by setting its systemPrompt/provider/model.
  if (args.operators) {
    sections.push(
      `\n# Operators (saved AI workers — apply to llm nodes when they fit)\n\n${args.operators}\n\nTo apply one, set the target llm node's systemPrompt/provider/model to the operator's via update_node_config.`,
    );
  }

  // Canvas snapshot (if provided by the client)
  if (args.canvasState) {
    sections.push(`\n# Current Canvas State (live)\n\n\`\`\`json\n${args.canvasState}\n\`\`\``);
  }

  return sections.join('\n');
}
