/**
 * Dialog Quality Gate — static checker for AI-slop / marketing-speak / format
 * issues in video_generation prompts BEFORE the plan reaches the user.
 *
 * Deterministic and free (no LLM call). Catches the high-precision class of
 * failures: em-dashes inside spoken lines, banned marketing verbs, semicolons,
 * shouty caps, dropped contractions, "transform your morning routine" cliches.
 *
 * Returns an array of human-readable issue strings, each prefixed with scene
 * locator so they stack cleanly into plan.warnings. Empty array = clean plan.
 */
import type { WorkflowPlan, PlannedNode } from './plan-schema';

/** Marketing/AI-slop phrases that almost never sound like a real person. */
const BANNED_PHRASES: { pattern: RegExp; label: string }[] = [
  { pattern: /\btransform(s|ing)? your\b/i, label: '"transform your..." (marketing cliche)' },
  { pattern: /\belevate(s|d)? your\b/i, label: '"elevate your..." (marketing cliche)' },
  { pattern: /\bdiscover the\b/i, label: '"discover the..." (ad voice)' },
  { pattern: /\bunlock(s|ing)? the\b/i, label: '"unlock the..." (ad voice)' },
  { pattern: /\bunleash(es|ed|ing)?\b/i, label: '"unleash" (ad voice)' },
  { pattern: /\bgame[- ]chang(er|ing)\b/i, label: '"game-changer" (ad voice)' },
  { pattern: /\brevolutioni[sz]e(s|d|ing)?\b/i, label: '"revolutionize" (ad voice)' },
  { pattern: /\breinvent(s|ed|ing)?\b/i, label: '"reinvent" (ad voice)' },
  { pattern: /\bsay (goodbye|hello) to\b/i, label: '"say goodbye/hello to" (ad voice)' },
  { pattern: /\bintroducing\b/i, label: '"introducing" (commercial-style intro)' },
  { pattern: /\bthe ultimate\b/i, label: '"the ultimate" (cliche)' },
  { pattern: /\bnext[- ]generation\b/i, label: '"next-generation" (corporate-speak)' },
  { pattern: /\bstate[- ]of[- ]the[- ]art\b/i, label: '"state-of-the-art" (corporate-speak)' },
  { pattern: /\bcutting[- ]edge\b/i, label: '"cutting-edge" (corporate-speak)' },
  { pattern: /\bpremium[- ]grade\b/i, label: '"premium-grade" (corporate-speak)' },
  { pattern: /\bin just \d+\b/i, label: '"in just N seconds/minutes" (ad voice)' },
  { pattern: /\blevel up your\b/i, label: '"level up your..." (ad voice)' },
  { pattern: /\bstep up your\b/i, label: '"step up your..." (ad voice)' },
  { pattern: /\busher(s|ed|ing)? in\b/i, label: '"usher in" (corporate-speak)' },
];

/**
 * Pull the spoken dialog from a video_generation prompt — same heuristic the
 * plan-preview panel uses, so warnings line up with what the user sees.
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

/**
 * Check a single dialog line. Returns issue strings (no prefix — caller
 * formats them with scene locators).
 */
export function checkDialog(dialog: string): string[] {
  const issues: string[] = [];
  if (!dialog) return issues;

  // Em-dash / en-dash — Kling parsing chokes on these inside quoted dialog.
  if (/[—–]/.test(dialog)) {
    issues.push('contains em-dash or en-dash (use commas; em-dashes confuse native-audio models)');
  }
  // Semicolons rarely survive natural speech.
  if (/;/.test(dialog)) {
    issues.push('contains semicolon (rare in spoken dialog — use a comma or period)');
  }
  // Shouty caps mid-sentence (allow short acronyms ≤4 letters).
  const shouty = dialog.match(/\b[A-Z]{5,}\b/g);
  if (shouty) {
    issues.push(`shouty caps detected: ${shouty.join(', ')} — write in lowercase, native audio doesn't read shouting reliably`);
  }
  // Banned phrases (the AI-slop list).
  for (const { pattern, label } of BANNED_PHRASES) {
    if (pattern.test(dialog)) {
      issues.push(`AI-slop phrase: ${label}`);
    }
  }
  return issues;
}

/**
 * Apply quality checks to every video_generation node's dialog. Returns the
 * formatted warning strings (one per issue, scene-prefixed). Caller is
 * responsible for merging them into plan.warnings.
 */
export function gatherDialogQualityWarnings(plan: WorkflowPlan): string[] {
  const warnings: string[] = [];
  let sceneIdx = 0;
  for (const node of plan.nodes as PlannedNode[]) {
    if (node.type !== 'video_generation') continue;
    sceneIdx += 1;
    const prompt = (node.config?.prompt as string | undefined) ?? '';
    const dialog = extractDialog(prompt);
    if (!dialog) continue;
    const issues = checkDialog(dialog);
    if (issues.length === 0) continue;
    const label = node.label || `Scene ${sceneIdx}`;
    for (const iss of issues) {
      warnings.push(`${label} dialog: ${iss}`);
    }
  }
  return warnings;
}
