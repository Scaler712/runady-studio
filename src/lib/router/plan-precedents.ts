/**
 * Plan precedents — workspace-scoped store of past plans + their briefs,
 * used to seed the Router with "here's what worked for similar briefs"
 * in-context examples.
 *
 * MVP scope: localStorage. Single user, single device, but compounds over
 * time as the user runs more workflows. Cross-device / cross-user sharing
 * is a later phase (requires a Supabase migration — out of scope here).
 *
 * Pure functions for the similarity + selection logic so they're testable
 * without touching browser globals. The localStorage helpers are gated on
 * `typeof window` and silently no-op on the server.
 */

import type { WorkflowPlan } from './plan-schema';

export interface PlanPrecedent {
  /** Stable id — generated at insert time. */
  id: string;
  /** The brief text (composed brief in form mode, raw text in quick mode). */
  brief: string;
  /** A trimmed-down plan — keeps node types, configs that matter, edges. */
  plan: WorkflowPlan;
  /** Chosen framework if the planner recorded one (e.g. "ad-script-architect-PAS"). */
  framework?: string;
  /** Number of video_generation scenes — coarse shape signal. */
  sceneCount: number;
  /** ISO timestamp when this precedent was recorded. */
  createdAt: number;
}

const STORAGE_KEY_PREFIX = 'runady:plan-precedents:v1:';
const MAX_PRECEDENTS_PER_WORKSPACE = 20;

// ────────────────────────────────────────────────────────────────────────────
// Tokenization + Jaccard similarity (pure, testable).

const STOPWORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'but', 'by', 'for', 'from', 'has',
  'have', 'i', 'in', 'is', 'it', 'its', 'of', 'on', 'or', 'so', 'than', 'that',
  'the', 'this', 'to', 'too', 'very', 'was', 'were', 'will', 'with', 'you',
  'your', 'we', 'our', 'they', 'their', 'them', 'about', 'into', 'just', 'like',
]);

export function tokenize(text: string): Set<string> {
  if (!text) return new Set();
  return new Set(
    text
      .toLowerCase()
      .replace(/https?:\/\/\S+/g, ' ') // drop URLs
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length >= 3 && !STOPWORDS.has(t)),
  );
}

export function jaccardSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 && b.size === 0) return 0;
  let inter = 0;
  for (const t of a) if (b.has(t)) inter += 1;
  const union = a.size + b.size - inter;
  return union === 0 ? 0 : inter / union;
}

/**
 * Score precedents by similarity to a new brief and return top K.
 * Pure function — accepts the precedent list, doesn't touch storage.
 */
export function rankPrecedentsForBrief(
  brief: string,
  precedents: PlanPrecedent[],
  k = 3,
  minScore = 0.05,
): { precedent: PlanPrecedent; score: number }[] {
  if (!brief.trim() || precedents.length === 0) return [];
  const briefTokens = tokenize(brief);
  if (briefTokens.size === 0) return [];

  const scored = precedents
    .map((p) => ({
      precedent: p,
      score: jaccardSimilarity(briefTokens, tokenize(p.brief)),
    }))
    .filter((entry) => entry.score >= minScore)
    .sort((a, b) => b.score - a.score);

  return scored.slice(0, k);
}

// ────────────────────────────────────────────────────────────────────────────
// localStorage I/O (browser-only — silent no-op on server).

function storageKey(workspaceId: string): string {
  return `${STORAGE_KEY_PREFIX}${workspaceId}`;
}

export function loadPrecedents(workspaceId: string): PlanPrecedent[] {
  if (typeof window === 'undefined' || !workspaceId) return [];
  try {
    const raw = window.localStorage.getItem(storageKey(workspaceId));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidPrecedent);
  } catch {
    return [];
  }
}

export function savePrecedents(workspaceId: string, precedents: PlanPrecedent[]): void {
  if (typeof window === 'undefined' || !workspaceId) return;
  try {
    const capped = precedents
      .slice()
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, MAX_PRECEDENTS_PER_WORKSPACE);
    window.localStorage.setItem(storageKey(workspaceId), JSON.stringify(capped));
  } catch {
    // quota / private mode — silent
  }
}

/**
 * Record a fresh precedent. Dedup against duplicate briefs (same workspace +
 * same brief within a short window): replace the older entry instead of
 * stacking duplicates.
 */
export function recordPrecedent(
  workspaceId: string,
  brief: string,
  plan: WorkflowPlan,
): PlanPrecedent | null {
  if (!workspaceId || !brief.trim() || !plan?.nodes?.length) return null;
  const sceneCount = plan.nodes.filter((n) => n.type === 'video_generation').length;
  const framework = (plan.skillsApplied ?? []).find((s) =>
    /^(ad-script-architect|pas|aida|before_after|social_proof|founder_story|founder|demo|comparison|receipts|raw_ugc|curiosity|free_offer|listicle)\b/i.test(s),
  );
  const entry: PlanPrecedent = {
    id: makeId(),
    brief: brief.slice(0, 4_000),
    plan: trimPlanForStorage(plan),
    framework,
    sceneCount,
    createdAt: Date.now(),
  };

  const existing = loadPrecedents(workspaceId);
  // Replace any near-duplicate brief (≥0.85 similarity) recorded in last 24h.
  const briefTokens = tokenize(brief);
  const filtered = existing.filter((e) => {
    const overlap = jaccardSimilarity(briefTokens, tokenize(e.brief));
    const recent = Date.now() - e.createdAt < 24 * 60 * 60 * 1_000;
    return !(overlap >= 0.85 && recent);
  });
  filtered.unshift(entry);
  savePrecedents(workspaceId, filtered);
  return entry;
}

export function clearPrecedents(workspaceId: string): void {
  if (typeof window === 'undefined' || !workspaceId) return;
  try {
    window.localStorage.removeItem(storageKey(workspaceId));
  } catch {
    // ignore
  }
}

function makeId(): string {
  return `prec-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function isValidPrecedent(x: unknown): x is PlanPrecedent {
  if (!x || typeof x !== 'object') return false;
  const o = x as Record<string, unknown>;
  return (
    typeof o.id === 'string' &&
    typeof o.brief === 'string' &&
    typeof o.createdAt === 'number' &&
    typeof o.sceneCount === 'number' &&
    !!o.plan &&
    typeof o.plan === 'object'
  );
}

/**
 * Trim a plan for storage: keep node types, key config fields, edges. Strip
 * verbose `why` strings and oversized prompts. Reduces payload size +
 * keeps the in-context example concise when sent back to the LLM.
 */
function trimPlanForStorage(plan: WorkflowPlan): WorkflowPlan {
  return {
    ...plan,
    nodes: plan.nodes.map((n) => ({
      ...n,
      // Drop the long-form "why" — it inflates the in-context example
      // without informing pattern-matching.
      why: '',
      // Compress oversized prompts so 3 examples fit comfortably in context.
      config: trimNodeConfig(n.type, n.config),
    })),
  };
}

function trimNodeConfig(
  type: string,
  config: Record<string, unknown> | undefined,
): Record<string, unknown> {
  if (!config || typeof config !== 'object') return {};
  const out: Record<string, unknown> = {};
  // Always preserve the model + key shape signals.
  for (const k of ['model', 'duration', 'aspectRatio', 'sourceType', 'generateAudio', 'skillId', 'provider']) {
    if (config[k] !== undefined) out[k] = config[k];
  }
  // Truncate prompts to 320 chars — enough to capture voice/structure
  // without bloating context.
  for (const k of ['prompt', 'systemPrompt', 'userPrompt', 'content', 'textTemplate']) {
    const v = config[k];
    if (typeof v === 'string') out[k] = v.length > 320 ? v.slice(0, 320) + '…' : v;
  }
  // For text_note / media nodes, label is the relevant signal.
  if (type === 'text_note' || type === 'media') {
    if (config.label !== undefined) out.label = config.label;
  }
  return out;
}

// ────────────────────────────────────────────────────────────────────────────
// Server-side rendering — turn ranked precedents into a system-prompt block.

export interface PrecedentForPrompt {
  brief: string;
  framework?: string;
  sceneCount: number;
  plan: WorkflowPlan;
}

export function renderPrecedentsBlock(
  precedents: PrecedentForPrompt[],
  maxChars = 4_000,
): string {
  if (precedents.length === 0) return '';

  const blocks: string[] = [];
  for (const [i, p] of precedents.entries()) {
    const briefSnippet = p.brief.slice(0, 400);
    const planSnippet = JSON.stringify({
      nodes: p.plan.nodes.map((n) => ({ type: n.type, label: n.label, config: n.config })),
      edges: p.plan.edges,
    });
    const fwLine = p.framework ? `Framework: ${p.framework}\n` : '';
    blocks.push(
      `--- PRECEDENT ${i + 1} (${p.sceneCount} scenes) ---\n` +
      `${fwLine}Brief: ${briefSnippet}\nPlan shape: ${planSnippet.slice(0, 1_200)}`,
    );
  }
  const header = `\n<PRECEDENT_PLANS count="${precedents.length}">\nThese are past plans the same workspace ran for similar briefs. Use them as PATTERN reference — copy the SHAPE (node count, framework, model choice, scene structure) when it makes sense, but author fresh dialog and fresh configs for the new brief. Do NOT copy past dialog verbatim.\n\n`;
  const footer = `\n</PRECEDENT_PLANS>`;
  const truncationMarker = '\n…(truncated)';
  const overhead = header.length + footer.length;
  // Reserve room for header + footer + (potential) truncation marker.
  const innerBudget = Math.max(64, maxChars - overhead - truncationMarker.length);
  let joined = blocks.join('\n\n');
  let truncated = false;
  if (joined.length > innerBudget) {
    joined = joined.slice(0, innerBudget);
    truncated = true;
  }
  return `${header}${joined}${truncated ? truncationMarker : ''}${footer}`;
}
