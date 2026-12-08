/**
 * Post-materialize review — derive concrete, plan-aware tweak suggestions
 * the canvas agent will surface to the user in chat right after the workflow
 * lands on the canvas.
 *
 * This is the "edit-by-chat" entry point: the agent doesn't wait silently
 * for the user to spot problems. It opens with specific, actionable
 * suggestions pulled from the same data the PlanPreviewPanel rendered
 * (warnings, word counts, model choices).
 */

import type { WorkflowPlan, PlannedNode } from './plan-schema';

const WPS_TARGET = 2.5;

function extractDialog(prompt: string | undefined): string {
  if (!prompt || typeof prompt !== 'string') return '';
  const matches = [...prompt.matchAll(/"([^"]{4,})"/g)].map((m) => m[1]);
  if (matches.length > 0) {
    return matches.reduce((a, b) => (b.length > a.length ? b : a), '');
  }
  return '';
}

function countWords(text: string): number {
  return text ? text.split(/\s+/).filter(Boolean).length : 0;
}

export interface ReviewSuggestion {
  /** Short label rendered as a chip / button in the chat panel */
  label: string;
  /** The exact natural-language refinement we send to the agent if the user clicks */
  prompt: string;
  /** Why we're suggesting it (shown as a tooltip / subtle hint) */
  reason: string;
  /** Severity for sort order — higher = surfaces first */
  weight: number;
}

export interface PostMaterializeReview {
  /** One-line summary the agent leads with (count of nodes + scene count + chosen models) */
  summary: string;
  /** Issues flagged by the dialog quality gate / pacing / low-confidence assets — copied verbatim */
  warnings: string[];
  /** Concrete one-click tweaks ranked by severity */
  suggestions: ReviewSuggestion[];
}

/**
 * Build the review packet from a freshly-materialized plan.
 * Pure function — no I/O. Caller passes plan, we return text + chips.
 */
export function buildPostMaterializeReview(plan: WorkflowPlan): PostMaterializeReview {
  const sceneNodes = plan.nodes.filter((n) => n.type === 'video_generation');
  const totalNodes = plan.nodes.length;
  const sceneCount = sceneNodes.length;
  const models = uniqueModels(sceneNodes);
  const totalDurSec = sceneNodes
    .map((n) => Number(n.config?.duration ?? 0))
    .filter((d) => Number.isFinite(d) && d > 0)
    .reduce((a, b) => a + b, 0);

  const summary = buildSummary({ totalNodes, sceneCount, models, totalDurSec });

  // Warnings carry verbatim from the plan (dialog-quality + pacing + asset
  // confirmation surfaces). Don't re-derive — single source of truth.
  const warnings = [...(plan.warnings ?? [])];

  const suggestions: ReviewSuggestion[] = [];

  // Per-scene pacing-driven suggestions
  sceneNodes.forEach((scene, i) => {
    const dialog = extractDialog(scene.config?.prompt as string | undefined);
    const words = countWords(dialog);
    const duration = Number(scene.config?.duration ?? 0);
    if (!duration || duration <= 0 || !dialog) return;
    const budget = Math.round(duration * WPS_TARGET);
    const ratio = words / budget;
    const sceneIdx = i + 1;
    if (ratio > 1.15) {
      suggestions.push({
        label: `Tighten scene ${sceneIdx}`,
        prompt: `Rewrite scene ${sceneIdx}'s dialog to fit ~${budget} words for ${duration}s at 2.5 wps. Keep the beat and intent the same — just trim ~${words - budget} words. Output the new line in lowercase, no marketing language.`,
        reason: `Scene ${sceneIdx}: ${words}w / ${budget}w budget — likely audio cutoff at the end`,
        weight: 90,
      });
    } else if (ratio < 0.7) {
      suggestions.push({
        label: `Extend scene ${sceneIdx}`,
        prompt: `Extend scene ${sceneIdx}'s dialog to ~${budget} words for ${duration}s at 2.5 wps. Add a clarifying half-thought or natural connective ("and honestly", "like", "you know"). Stay in the brand voice.`,
        reason: `Scene ${sceneIdx}: only ${words}w / ${budget}w budget — silent stare at the end`,
        weight: 80,
      });
    }
  });

  // AI-slop dialog warnings → "Make scene N more natural" suggestion
  for (const w of warnings) {
    const m = w.match(/^(?:Scene |Hook|CTA|Agitate|Solve)/i);
    if (!m) continue;
    if (w.toLowerCase().includes('ai-slop') || w.toLowerCase().includes('em-dash')) {
      const sceneRef = w.split(' dialog:')[0];
      // Avoid duplicates — one "natural rewrite" suggestion per scene
      const already = suggestions.some((s) => s.label === `Make ${sceneRef} more natural`);
      if (!already) {
        suggestions.push({
          label: `Make ${sceneRef} more natural`,
          prompt: `Rewrite the dialog of "${sceneRef}" to sound like a real person talking, not an ad. Drop any marketing phrases ("transform", "elevate", "discover", "unlock", "unleash", "the ultimate", "next-generation"), em-dashes, semicolons. Use contractions and lowercase. Keep the same intent.`,
          reason: w,
          weight: 85,
        });
      }
    }
  }

  // Low-confidence image classification → ask user to confirm
  // (warnings carry "image_role_low_confidence" when set)
  if (warnings.some((w) => /image_role_low_confidence/i.test(w))) {
    suggestions.push({
      label: 'Confirm image role',
      prompt: 'The classifier wasn\'t sure what role my uploaded image plays. Look at how it\'s wired and tell me if it\'s correct, or suggest a fix.',
      reason: 'Image role classified with low confidence',
      weight: 60,
    });
  }

  // Suggest swap to Omni when audio could improve quality
  // (only when no audio is currently in the plan)
  const hasOmni = sceneNodes.some((n) => n.config?.model === 'seedance-2-ref' || n.config?.model === 'seedance-2-ref-fast');
  const hasAudioMedia = plan.nodes.some(
    (n) => n.type === 'media' && hasAudioMediaItem(n),
  );
  if (!hasOmni && !hasAudioMedia && sceneCount >= 2) {
    suggestions.push({
      label: 'Use voice cloning (Omni)',
      prompt: 'Switch the talking-head scenes to seedance-2-ref (Seedance Omni) for voice cloning. I\'ll attach a 3–15s voice clip in Brand Kit or via the prompt-bar voice attach next time.',
      reason: 'Multiple talking-head scenes — voice cloning gives free consistency across cuts',
      weight: 30,
    });
  }

  // Always-on closer: "run as-is" is the implicit fallback (no chip needed —
  // user just doesn't click anything).

  // Sort by weight desc then preserve input order. Cap at 6 chips so the
  // chat doesn't drown the user.
  suggestions.sort((a, b) => b.weight - a.weight);
  const top = suggestions.slice(0, 6);

  return { summary, warnings, suggestions: top };
}

function uniqueModels(nodes: PlannedNode[]): string[] {
  const set = new Set<string>();
  for (const n of nodes) {
    const m = n.config?.model;
    if (typeof m === 'string' && m) set.add(m);
  }
  return [...set];
}

function buildSummary(args: {
  totalNodes: number;
  sceneCount: number;
  models: string[];
  totalDurSec: number;
}): string {
  const { totalNodes, sceneCount, models, totalDurSec } = args;
  const parts: string[] = [];
  parts.push(`${totalNodes} nodes`);
  if (sceneCount > 0) {
    parts.push(`${sceneCount} scene${sceneCount === 1 ? '' : 's'}`);
  }
  if (totalDurSec > 0) {
    parts.push(`${totalDurSec}s total`);
  }
  if (models.length > 0) {
    parts.push(models.join(' + '));
  }
  return parts.join(' · ');
}

function hasAudioMediaItem(n: PlannedNode): boolean {
  const cfg = n.config as Record<string, unknown> | undefined;
  const items = cfg?.mediaItems;
  if (!Array.isArray(items)) return false;
  return items.some((it) => {
    if (!it || typeof it !== 'object') return false;
    const t = (it as Record<string, unknown>).type;
    return t === 'audio';
  });
}

/**
 * Render the review packet as the seeded assistant message body. Plain
 * markdown so it renders cleanly in the existing AgentMarkdown component.
 */
export function formatReviewMessage(review: PostMaterializeReview): string {
  const lines: string[] = [];
  lines.push(`✓ **Plan materialized** — ${review.summary}`);
  lines.push('');
  if (review.warnings.length > 0) {
    lines.push('I noticed a few things worth tightening before you run it:');
    lines.push('');
    for (const w of review.warnings.slice(0, 8)) {
      lines.push(`- ${w}`);
    }
    if (review.warnings.length > 8) {
      lines.push(`- …and ${review.warnings.length - 8} more (see plan warnings panel)`);
    }
    lines.push('');
  }
  if (review.suggestions.length > 0) {
    lines.push('**Quick tweaks** — tap any of these and I\'ll just rewrite the affected scene:');
    lines.push('');
    for (const s of review.suggestions) {
      lines.push(`- **${s.label}** — ${s.reason}`);
    }
    lines.push('');
  }
  lines.push('Or hit **Run** on any scene node when you\'re ready to generate.');
  return lines.join('\n');
}
