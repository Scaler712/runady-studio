// UGC vocabulary guardrail for the video prompt builder.
// Video models drift toward stock-ad polish if the prompt contains cinematic
// jargon. We strip banned terms from builder-emitted strings (never
// from user-authored script) and enforce a small set of UGC keywords
// in the style list.

export const BANNED_CINEMATIC_TERMS: readonly string[] = [
  "cinematic",
  "ARRI",
  "RED camera",
  "Blackmagic",
  "anamorphic",
  "film grain",
  "dramatic lighting",
  "speed ramp",
  "bloom flash",
  "lens flare",
  "whip pan",
  "crane shot",
  "dolly",
  "steadicam",
  "gimbal",
  "Dutch angle",
  "color grade",
  "color-grade",
  "LUT",
  "bokeh",
  "epic",
  "breathtaking",
  "stunning",
];

export const UGC_REQUIRED_TERMS: readonly string[] = [
  "iPhone handheld",
  "natural lighting",
  "UGC style",
  "slight camera shake",
  "casual",
  "authentic",
  "9:16",
];

function escapeRegExp(term: string): string {
  return term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Match whole words only so "epicenter" isn't stripped for containing "epic".
// Each term becomes its own case-insensitive regex.
const BANNED_PATTERNS: RegExp[] = BANNED_CINEMATIC_TERMS.map(
  (term) => new RegExp(`\\b${escapeRegExp(term)}\\b`, "gi"),
);

export interface SanitizeResult {
  sanitized: string;
  removed: string[];
}

/**
 * Removes banned cinematic terms from a string and collapses the
 * resulting double-spaces/commas. Intended for builder-composed text
 * only — never run on user-authored scripts or dialogue.
 */
export function stripCinematicTerms(text: string): SanitizeResult {
  const removed = new Set<string>();
  let sanitized = text;

  for (let i = 0; i < BANNED_PATTERNS.length; i++) {
    const pattern = BANNED_PATTERNS[i];
    if (pattern.test(sanitized)) {
      removed.add(BANNED_CINEMATIC_TERMS[i]);
      // Reset regex state (pattern has /g flag) before replace.
      pattern.lastIndex = 0;
      sanitized = sanitized.replace(pattern, "");
    }
  }

  // Tidy up the gaps left behind.
  sanitized = sanitized
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\s+,/g, ",")
    .replace(/,\s*,/g, ",")
    .replace(/,\s*$/gm, "")
    .replace(/^\s*,\s*/gm, "");

  return { sanitized, removed: Array.from(removed) };
}

/**
 * De-dupes the keyword list and appends any required UGC terms that
 * aren't already represented (case-insensitive match).
 */
export function ensureUgcVocabulary(keywords: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];

  for (const k of keywords) {
    const key = k.trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(k.trim());
  }

  for (const required of UGC_REQUIRED_TERMS) {
    const key = required.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(required);
    }
  }

  return out;
}
