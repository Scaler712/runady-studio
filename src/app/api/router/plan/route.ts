/**
 * POST /api/router/plan
 *
 * The Router endpoint. Takes a user brief (+ optional image context + optional
 * refinement of a previous plan) and returns a structured WorkflowPlan that
 * Phase 4's materializer translates into actual canvas nodes.
 *
 * Model: Claude Opus 4.6 with fallback to Sonnet 4.6.
 */

import { NextResponse } from 'next/server';
import { getServerAnthropicKey } from '@/lib/api-keys';
import Anthropic from '@anthropic-ai/sdk';
import { z } from 'zod';
import { protectedApi, ApiError } from '@/lib/api-utils';
import type { AuthenticatedRequest } from '@/lib/api-auth';
import { WorkflowPlanSchema, type WorkflowPlan } from '@/lib/router/plan-schema';
import { buildRouterSystemPrompt } from '@/lib/router/system-prompt';
import { gatherRouterContext } from '@/lib/router/context';
import { runPrePlan } from '@/lib/router/pre-plan';
import { gatherDialogQualityWarnings } from '@/lib/router/dialog-quality';
import { renderPrecedentsBlock, type PrecedentForPrompt } from '@/lib/router/plan-precedents';

// Opus 4.6 on complex ad briefs (20+ nodes) + image context can take 60–90s.
// Vercel Hobby caps at 300s. We use it as a ceiling, not a target.
export const maxDuration = 300;

// Sonnet 4.6 is the primary — 2-3x faster than Opus and plenty smart for
// plan generation. Opus 4.6 stays as fallback for the rare case Sonnet
// returns malformed JSON or gets rate-limited.
const ROUTER_MODEL = 'claude-sonnet-4-6';
const ROUTER_MODEL_FALLBACK = 'claude-opus-4-6';
/** Per-model timeout. Must be < maxDuration so Vercel doesn't kill us mid-retry. */
const PER_CALL_TIMEOUT_MS = 130_000;

const bodySchema = z.object({
  /** User's brief — plain English */
  brief: z.string().min(1).max(5_000),
  /** Optional: deconstructed description of an uploaded image (from /api/workflows/image-deconstruction) */
  imageContext: z.string().max(10_000).optional(),
  /** Optional: URL of uploaded image (passed through to the resulting plan) */
  imageUrl: z.string().url().optional(),
  /** Optional: pre-classified image role (from /api/router/classify-asset).
   *  When provided, pre-plan skips re-classifying the same image. */
  imageRole: z
    .object({
      role: z.enum(['character', 'product', 'style']),
      descriptor: z.string(),
      confidence: z.enum(['low', 'medium', 'high']),
    })
    .optional(),
  /** Optional: URL of uploaded voice-clone audio clip (3–15s, single speaker).
   *  When provided, the planner is told to use seedance-2-ref (Omni). */
  audioUrl: z.string().url().optional(),
  /** Optional: duration of the voice-clone clip in seconds (informational) */
  audioDurationSec: z.number().min(0).max(120).optional(),
  /** Optional: previous plan JSON — if set, Router refines it instead of planning from scratch */
  previousPlan: z.unknown().optional(),
  /** Optional: node ids in previousPlan that MUST NOT change (locked sections) */
  lockedNodeIds: z.array(z.string()).optional(),
  /** Optional: top-K most-similar past plans from this workspace (precedent
   *  examples). Sent to the Router as PATTERN reference. Cap 3 entries. */
  precedents: z
    .array(
      z.object({
        brief: z.string(),
        framework: z.string().optional(),
        sceneCount: z.number(),
        plan: z.unknown(),
      }),
    )
    .max(3)
    .optional(),
});

// Simple in-memory LRU cache (fine for single-instance Vercel functions).
const CACHE_SIZE = 64;
const CACHE_TTL_MS = 5 * 60 * 1_000; // 5 min
interface CacheEntry {
  plan: WorkflowPlan;
  at: number;
}
const cache = new Map<string, CacheEntry>();

function cacheKey(
  workspaceId: string,
  brief: string,
  imageContext?: string,
): string {
  const slim = (s?: string) => (s ? s.slice(0, 200) : '');
  return `${workspaceId}::${slim(brief)}::${slim(imageContext)}`;
}

function cacheGet(key: string): WorkflowPlan | null {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.at > CACHE_TTL_MS) {
    cache.delete(key);
    return null;
  }
  return entry.plan;
}

function cacheSet(key: string, plan: WorkflowPlan): void {
  if (cache.size >= CACHE_SIZE) {
    // Evict oldest
    const oldestKey = cache.keys().next().value;
    if (oldestKey) cache.delete(oldestKey);
  }
  cache.set(key, { plan, at: Date.now() });
}

/**
 * Extract the first valid JSON object from the model's text response.
 * Handles all these variants Opus emits:
 *   1. Pure JSON: `{...}`
 *   2. Code fence: ```json\n{...}\n```
 *   3. Code fence with trailing text
 *   4. Preamble text before fence
 *   5. Nested objects in JSON (counts braces correctly)
 */
function stripJsonFences(text: string): string {
  const trimmed = text.trim();

  // Try code fence first — ```json (or ``` alone) followed by content
  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
  if (fencedMatch) return fencedMatch[1].trim();

  // Fall back: find the first { and match braces to find the matching }
  const firstBrace = trimmed.indexOf('{');
  if (firstBrace === -1) return trimmed;
  let depth = 0;
  let inString = false;
  let escape = false;
  for (let i = firstBrace; i < trimmed.length; i++) {
    const ch = trimmed[i];
    if (escape) { escape = false; continue; }
    if (ch === '\\') { escape = true; continue; }
    if (ch === '"' && !escape) { inString = !inString; continue; }
    if (inString) continue;
    if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) return trimmed.slice(firstBrace, i + 1);
    }
  }
  return trimmed;
}

async function handlePost(request: AuthenticatedRequest) {
  const body = await request.json();
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    throw new ApiError(`Invalid body: ${parsed.error.message}`, 400);
  }
  const { brief, imageContext, imageUrl, imageRole: clientImageRole, audioUrl, audioDurationSec, previousPlan, lockedNodeIds, precedents } = parsed.data;

  // Cache only first-pass plans (not refinements)
  const isRefinement = !!previousPlan;
  const key = cacheKey(request.workspaceId || 'anon', brief, imageContext);
  if (!isRefinement) {
    const hit = cacheGet(key);
    if (hit) {
      return NextResponse.json({ plan: hit, cached: true });
    }
  }

  // ─── Podcast fast-path (no LLM call) ──────────────────────────────────────
  // If the brief looks like a verbatim podcast/interview script with named
  // speakers, parse it deterministically server-side and return a marker
  // payload telling the client to call build_podcast_workflow. Avoids the
  // 130s Anthropic timeout on long scripts entirely.
  if (!isRefinement) {
    const podcast = detectPodcastBrief(brief);
    if (podcast) {
      return NextResponse.json({
        delegate: 'build_podcast_workflow',
        args: podcast,
        cached: false,
        note:
          'Podcast script detected — bypassing the Router LLM and delegating to the deterministic build_podcast_workflow tool. No Anthropic call made.',
      });
    }
  }

  // Server-side Anthropic key
  const apiKey = await getServerAnthropicKey(request.workspaceId);
  if (!apiKey) {
    throw new ApiError(
      'No Anthropic key. Set ANTHROPIC_API_KEY on the server or add an Anthropic key in Settings > API Keys.',
      503,
    );
  }

  // Gather planning context (Brand Kit research, character library, catalog)
  const ctx = await gatherRouterContext(request.supabase, request.workspaceId);

  // Pre-plan enrichment (Phase 3):
  //   - If the brief contains a product URL AND Brand Kit research is empty,
  //     scrape it and have Haiku extract research. Cached by URL hash.
  //   - If an image was attached, classify its role (character/product/style)
  //     with a quick Haiku vision call so the Router wires it correctly.
  // Both failures are silent — the Router still plans without them.
  // If the client already classified the image (via /api/router/classify-asset),
  // honour their result and skip re-classifying — avoids a duplicate Haiku call.
  if (clientImageRole) {
    ctx.imageRole = clientImageRole;
  }
  if (!isRefinement) {
    try {
      const enrichment = await runPrePlan({
        brief,
        // skip re-classification if client already provided one
        imageUrl: clientImageRole ? undefined : imageUrl,
        hasBrandKitResearch: !!ctx.brandResearch,
        anthropicApiKey: apiKey,
      });
      if (enrichment.scrapedResearch) ctx.scrapedResearch = enrichment.scrapedResearch;
      if (enrichment.imageRole && !clientImageRole) ctx.imageRole = enrichment.imageRole;
    } catch {
      // non-fatal — proceed without enrichment
    }
  }

  const systemPrompt = buildRouterSystemPrompt(ctx);

  // Build user message
  const userMessageParts: string[] = [];
  userMessageParts.push(`BRIEF:\n${brief}`);
  if (imageContext) {
    userMessageParts.push(`\nIMAGE CONTEXT (from deconstruction of uploaded image):\n${imageContext}`);
  }
  if (imageUrl) {
    userMessageParts.push(`\nImage URL (pass through to relevant nodes): ${imageUrl}`);
  }
  if (audioUrl) {
    const dur = audioDurationSec ? ` (duration ~${audioDurationSec.toFixed(1)}s)` : '';
    userMessageParts.push(
      `\nVOICE-CLONE AUDIO ATTACHED: ${audioUrl}${dur}\n` +
      `→ Use model "seedance-2-ref" (Seedance Omni) for the talking-head video_generation node(s). ` +
      `Wire the audio media node into the video_generation's "reference_audio" slot. ` +
      `Reference it in the prompt as @Audio1. The seedance-omni-director skill handles prompt authoring.`,
    );
  }
  if (isRefinement) {
    userMessageParts.push(`\nPREVIOUS PLAN (JSON — refine this, don't start fresh):\n${JSON.stringify(previousPlan, null, 2)}`);
    if (lockedNodeIds && lockedNodeIds.length > 0) {
      userMessageParts.push(`\nLOCKED NODE IDS (do NOT modify these nodes — keep them exactly as-is):\n${lockedNodeIds.join(', ')}`);
    }
  }
  // Precedent plans — only on fresh plans, not refinements (refinement
  // already has the previous plan as context).
  if (!isRefinement && precedents && precedents.length > 0) {
    const renderable: PrecedentForPrompt[] = precedents.map((p) => ({
      brief: p.brief,
      framework: p.framework,
      sceneCount: p.sceneCount,
      plan: p.plan as WorkflowPlan,
    }));
    userMessageParts.push(renderPrecedentsBlock(renderable));
  }
  userMessageParts.push('\nEmit the WorkflowPlan JSON now.');

  const client = new Anthropic({ apiKey });

  /**
   * Each attempt gets its OWN AbortController. Previously Opus and Sonnet
   * shared one — so the 45s Opus timeout aborted the controller, which meant
   * the Sonnet fallback threw `APIUserAbortError("Request was aborted.")`
   * immediately without ever making a network call. That surfaced to users
   * as "Router call failed: Request was aborted."
   */
  async function callModel(model: string): Promise<{ text: string; stopReason: string | null }> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), PER_CALL_TIMEOUT_MS);
    try {
      const res = await client.messages.create(
        {
          model,
          // Large plans easily exceed 8K tokens. 16K leaves headroom for
          // complex multi-shot workflows (20+ nodes with full configs).
          max_tokens: 16_000,
          // cache_control on the system prompt means repeat briefs from the
          // same workspace reuse the ~5-10k-token system prompt at 90% off
          // input pricing AND ~5x faster TTFT. 5-min TTL is fine for typical
          // "try a few briefs back to back" user behaviour.
          system: [
            { type: 'text', text: systemPrompt, cache_control: { type: 'ephemeral' } },
          ],
          messages: [
            {
              role: 'user',
              content: userMessageParts.join('\n'),
            },
          ],
        },
        { signal: controller.signal },
      );
      const first = res.content[0];
      if (!first || first.type !== 'text') {
        throw new Error('Router returned no text');
      }
      return { text: first.text, stopReason: res.stop_reason };
    } finally {
      clearTimeout(timeout);
    }
  }

  function isAbortErr(e: unknown): boolean {
    if (!(e instanceof Error)) return false;
    return e.name === 'APIUserAbortError' || /abort/i.test(e.message);
  }

  let rawText: string;
  let modelUsed: string;
  let stopReason: string | null = null;
  try {
    const r = await callModel(ROUTER_MODEL);
    rawText = r.text;
    stopReason = r.stopReason;
    modelUsed = ROUTER_MODEL;
  } catch (err) {
    console.warn('[router/plan] Opus failed, trying Sonnet:', err);
    try {
      const r = await callModel(ROUTER_MODEL_FALLBACK);
      rawText = r.text;
      stopReason = r.stopReason;
      modelUsed = ROUTER_MODEL_FALLBACK;
    } catch (err2) {
      // If BOTH models timed out, give a user-actionable message instead of
      // the cryptic SDK "Request was aborted." string.
      if (isAbortErr(err) && isAbortErr(err2)) {
        throw new ApiError(
          `Planning timed out after ${PER_CALL_TIMEOUT_MS / 1000}s on both Opus and Sonnet. Try a shorter brief or break it into phases.`,
          504,
        );
      }
      const msg = err2 instanceof Error ? err2.message : 'Unknown';
      throw new ApiError(`Router call failed: ${msg}`, 502);
    }
  }

  // If the model hit max_tokens, the JSON is almost certainly truncated
  if (stopReason === 'max_tokens') {
    throw new ApiError(
      'Router response was truncated (max_tokens). Try a shorter, simpler brief or break into phases.',
      502,
    );
  }

  // Parse + validate
  const jsonText = stripJsonFences(rawText);
  let parsedPlan: unknown;
  try {
    parsedPlan = JSON.parse(jsonText);
  } catch (err) {
    throw new ApiError(
      `Router produced invalid JSON. First 500 chars: ${jsonText.slice(0, 500)}`,
      502,
    );
  }

  const planResult = WorkflowPlanSchema.safeParse(parsedPlan);
  if (!planResult.success) {
    throw new ApiError(
      `Router plan schema invalid: ${planResult.error.message}. First 500 chars: ${jsonText.slice(0, 500)}`,
      502,
    );
  }
  const plan = planResult.data;

  // Ensure id is set
  if (!plan.id) {
    plan.id = `plan-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  }

  // Dialog quality gate — append AI-slop / format warnings so the user
  // sees them in the plan-preview panel before materializing. Per-scene
  // Regenerate is the one-click fix.
  const dialogWarnings = gatherDialogQualityWarnings(plan);
  if (dialogWarnings.length > 0) {
    plan.warnings = [...(plan.warnings ?? []), ...dialogWarnings];
  }

  // Cache first-pass
  if (!isRefinement) cacheSet(key, plan);

  // Best-effort: log Router call for cost tracking (table created in Phase 2 migration; graceful on miss)
  if (request.supabase && request.workspaceId) {
    try {
      await request.supabase.from('router_calls').insert({
        workspace_id: request.workspaceId,
        user_id: request.userId,
        brief: brief.slice(0, 500),
        node_count: plan.nodes.length,
        estimated_cost_usd: plan.estimatedCostUsd,
        model_used: modelUsed,
        is_refinement: isRefinement,
      });
    } catch {
      // Table may not exist yet — not fatal
    }
  }

  return NextResponse.json({ plan, cached: false, modelUsed });
}

export const POST = protectedApi(handlePost, 'default');

/**
 * Detect a verbatim podcast/interview script in the brief. Returns parsed
 * { script_turns, characters } if found — caller delegates straight to
 * build_podcast_workflow. Returns null otherwise → falls through to the
 * Router LLM as normal.
 *
 * Recognized patterns (any one is enough):
 *   "Speaker 1 (Host): line"          ← user's exact format
 *   "Speaker 2 (Antoine): line"
 *   "Host: line"                       ← simple colon format
 *   "Antoine: line"
 *   "Q: line" / "A: line"
 *
 * Requires at least 3 turns AND at least 2 distinct named speakers AND a
 * total of 50+ words to count as "podcast intent" (avoids false-positives
 * on a single quoted line in a brief).
 */
interface PodcastBriefArgs {
  script_turns: Array<{ speaker: string; line: string }>;
  characters: Array<{ name: string; image_description?: string }>;
  aspect_ratio: '9:16';
  setting_description?: string;
}

function detectPodcastBrief(brief: string): PodcastBriefArgs | null {
  if (!brief || brief.length < 100) return null;

  // Find every speaker prefix ANYWHERE in the brief — not just at line
  // starts. Critical: the user's brief often has the FIRST speaker prefix
  // mid-line after a preamble like "...input them inside: Speaker 1 (Host):
  // You have...". A line-anchored regex would silently drop that turn.
  //
  // Recognized prefixes:
  //   "Speaker 1 (Host): line"      ← parenthesized speaker name
  //   "Speaker 2 (Antoine): line"
  //   "Host: line"                   ← bareword (capitalized 2-30 chars)
  //   "Antoine: line"
  //   "Q: line" / "A: line"
  //
  // Negative-filter words that are clearly NOT speaker names (note, brief,
  // setting, etc) — these would otherwise cause false-positives.
  const SPEAKER_BLOCKLIST = new Set([
    'note', 'notes', 'brief', 'briefly', 'context', 'setting', 'settings',
    'tone', 'tones', 'style', 'styles', 'background', 'backgrounds',
    'description', 'descriptions', 'asset', 'assets', 'product', 'products',
    'brand', 'brands', 'cta', 'hook', 'hooks', 'reference', 'references',
    'goal', 'goals', 'objective', 'objectives', 'audience', 'platform',
    'duration', 'format', 'aspect', 'voice', 'voices', 'character',
    'characters', 'scene', 'scenes', 'clip', 'clips', 'shot', 'shots',
    'camera', 'subject', 'subjects', 'example', 'examples', 'instructions',
    'instruction', 'rule', 'rules', 'system', 'user', 'assistant',
    'speaker', // bare "Speaker:" without a number isn't useful
    'inside', 'output', 'input', 'header', 'footer',
  ]);

  // Two passes — first match parenthesized form (Speaker N (Name)), then
  // bareword form (Name:). Run each globally with positions.
  interface SpeakerHit { idx: number; speaker: string; matchLen: number; }
  const hits: SpeakerHit[] = [];

  // Pass 1: "Speaker N (Name):"
  const parenRegex = /speaker\s*\d+\s*\(([^)]+)\)\s*[:：]/gi;
  let m: RegExpExecArray | null;
  while ((m = parenRegex.exec(brief)) !== null) {
    const name = m[1].trim();
    if (!name || SPEAKER_BLOCKLIST.has(name.toLowerCase())) continue;
    hits.push({ idx: m.index, speaker: name, matchLen: m[0].length });
  }

  // Pass 2: "Name:" — bareword speaker. Must:
  //   - Be at the start of a line OR preceded by whitespace/punctuation
  //   - Not be inside a hit from pass 1 (already counted)
  //   - Capitalized, 2-30 chars
  //   - Not be in the blocklist
  const barewordRegex = /(?:^|[\s\n.;,!?])([A-Z][a-zA-Z0-9_-]{1,30})\s*[:：]/g;
  while ((m = barewordRegex.exec(brief)) !== null) {
    const name = m[1].trim();
    if (!name || SPEAKER_BLOCKLIST.has(name.toLowerCase())) continue;
    // Position of the speaker name (after the leading whitespace/punctuation)
    const nameStart = m.index + m[0].indexOf(name);
    // Skip if it falls inside a parenthesized hit
    const insideParen = hits.some(
      (h) => h.idx <= nameStart && nameStart < h.idx + h.matchLen,
    );
    if (insideParen) continue;
    hits.push({ idx: nameStart, speaker: name, matchLen: m[0].length - m[0].indexOf(name) });
  }
  // Also pick up Q/A speaker prefixes
  const qaRegex = /(?:^|[\s\n.;,!?])(Q|A)\s*[:：]/g;
  while ((m = qaRegex.exec(brief)) !== null) {
    const name = m[1].trim();
    const nameStart = m.index + m[0].indexOf(name);
    const insideParen = hits.some(
      (h) => h.idx <= nameStart && nameStart < h.idx + h.matchLen,
    );
    if (insideParen) continue;
    hits.push({ idx: nameStart, speaker: name, matchLen: m[0].length - m[0].indexOf(name) });
  }

  // Sort by position, dedupe near-identical positions (within 2 chars).
  hits.sort((a, b) => a.idx - b.idx);
  const dedupedHits: SpeakerHit[] = [];
  for (const h of hits) {
    if (dedupedHits.length && Math.abs(dedupedHits[dedupedHits.length - 1].idx - h.idx) < 2) continue;
    dedupedHits.push(h);
  }

  // Extract dialog: text between this hit's end and the next hit's start.
  // Trim each turn at the first blank-line break — guards against trailing
  // meta-instructions polluting the LAST turn (e.g. "also please write good
  // prompts" appearing after Host's CTA in the brief).
  const turns: Array<{ speaker: string; line: string }> = [];
  for (let i = 0; i < dedupedHits.length; i++) {
    const h = dedupedHits[i];
    const start = h.idx + h.matchLen;
    const end = i + 1 < dedupedHits.length ? dedupedHits[i + 1].idx : brief.length;
    const rawSegment = brief.slice(start, end);
    // Stop at first blank line — dialog doesn't span paragraph breaks
    const firstParagraph = rawSegment.split(/\n\s*\n/)[0] ?? rawSegment;
    const line = firstParagraph.trim().replace(/\s+/g, ' ');
    // Trim stray colon/quote artifacts at start
    const cleaned = line.replace(/^[\s:："'`]+/, '').trim();
    if (cleaned.length < 5) continue;
    turns.push({ speaker: h.speaker, line: cleaned });
  }

  if (turns.length < 3) return null;

  // Distinct speakers
  const distinctSpeakers = Array.from(new Set(turns.map((t) => t.speaker)));
  if (distinctSpeakers.length < 2) return null;

  // Total word count
  const totalWords = turns.reduce((acc, t) => acc + t.line.split(/\s+/).length, 0);
  if (totalWords < 50) return null;

  // Try to extract per-character descriptions if the user included them in
  // the brief BEFORE the script (e.g. "Host: Male, mid-30s, dark hair...").
  // Heuristic: anything before the first turn that mentions the speaker name
  // by colon prefix is treated as the character description.
  const characters: Array<{ name: string; image_description?: string }> = [];
  for (const name of distinctSpeakers) {
    // Look for "<Name>:" lines BEFORE the script that aren't dialog turns —
    // i.e. in the part of the brief before turns[0].line first appears.
    const firstLineIdx = brief.indexOf(turns[0].line);
    const preface = firstLineIdx > 0 ? brief.slice(0, firstLineIdx) : '';
    const descRegex = new RegExp(
      `(?:^|\\n)\\s*${name}\\s*[:：]\\s*([^\\n]{30,400})`,
      'i',
    );
    const dm = descRegex.exec(preface);
    characters.push({
      name,
      image_description: dm ? dm[1].trim() : undefined,
    });
  }

  // Try to find a setting description in the preface ("Setting:" / "Studio:")
  const settingMatch = brief.match(/(?:setting|studio|environment|location)\s*[:：]\s*([^\n]{20,400})/i);
  const setting_description = settingMatch ? settingMatch[1].trim() : undefined;

  return {
    script_turns: turns,
    characters,
    aspect_ratio: '9:16',
    setting_description,
  };
}
