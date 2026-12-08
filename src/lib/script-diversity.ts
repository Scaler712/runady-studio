/**
 * Script Diversity Engine
 *
 * Generates diverse script "slots" by cycling through orthogonal dimensions
 * (script types, hook types, life force appeals, tones) to ensure no two
 * scripts in a batch are too similar.
 *
 * Also handles deduplication via Jaccard similarity on normalized word sets.
 */

import { LIFE_FORCE_8, SCRIPT_TYPES, getLifeForcesForNiche } from './script-psychology';

// Available script types from the DB enum
export const SCRIPT_TYPE_IDS = [
  'affirmation_vision',
  'problem_solution',
  'quiet_truth',
  'pattern_interrupt',
  'story_based',
  'soft_bridge',
  'testimonial_bridge',
  'direct_ask',
] as const;

// Script psychology hook styles (mapped from SCRIPT_TYPES in script-psychology.ts)
export const HOOK_STYLES = [
  'hook_story',
  'pain_agitate',
  'transformation',
  'social_proof',
  'authority',
  'curiosity',
  'comparison',
  'lifestyle',
  'tutorial',
] as const;

export const TONES = ['warm', 'direct', 'gentle', 'authoritative'] as const;

export const EMOTIONAL_ANGLES = [
  'fear_to_relief',
  'pain_to_hope',
  'shame_to_empowerment',
  'frustration_to_clarity',
  'loneliness_to_belonging',
  'confusion_to_confidence',
] as const;

export type ScriptTypeId = (typeof SCRIPT_TYPE_IDS)[number];
export type HookStyle = (typeof HOOK_STYLES)[number];
export type Tone = (typeof TONES)[number];
export type EmotionalAngle = (typeof EMOTIONAL_ANGLES)[number];

export interface DiversityConfig {
  scriptTypes: ScriptTypeId[];
  hookStyles: HookStyle[];
  lifeForceAppeals: string[]; // IDs from LIFE_FORCE_8
  tones: Tone[];
  emotionalAngles: EmotionalAngle[];
}

export interface ScriptGenerationSlot {
  index: number;
  scriptType: ScriptTypeId;
  hookStyle: HookStyle;
  lifeForceAppeal: string;
  tone: Tone;
  emotionalAngle: EmotionalAngle;
}

// ============================================================================
// Stop Words for Text Normalization
// ============================================================================

const STOP_WORDS = new Set([
  'the',
  'a',
  'an',
  'is',
  'are',
  'was',
  'were',
  'to',
  'of',
  'in',
  'for',
  'on',
  'with',
  'at',
  'by',
  'and',
  'or',
  'but',
  'not',
  'it',
  'this',
  'that',
  'i',
  'you',
  'we',
  'they',
  'my',
  'your',
  'he',
  'she',
  'his',
  'her',
  'its',
  'our',
  'their',
  'me',
  'him',
  'us',
  'them',
  'am',
  'be',
  'been',
  'being',
  'have',
  'has',
  'had',
  'do',
  'does',
  'did',
  'will',
  'would',
  'could',
  'should',
  'shall',
  'may',
  'might',
  'can',
  'just',
  'about',
  'so',
  'if',
  'then',
  'than',
  'too',
  'very',
  'no',
  'all',
  'any',
  'each',
  'every',
  'both',
  'few',
  'more',
  'most',
  'other',
  'some',
  'such',
  'only',
  'own',
  'same',
  'also',
  'how',
  'what',
  'when',
  'where',
  'who',
  'which',
  'why',
  'up',
  'out',
  'from',
  'into',
  'over',
  'after',
  'before',
  'between',
  'under',
  'again',
  'here',
  'there',
  'once',
  'as',
]);

// ============================================================================
// Diversity Matrix Generation
// ============================================================================

/**
 * Fisher-Yates (Knuth) shuffle — mutates the array in place and returns it.
 */
function fisherYatesShuffle<T>(arr: T[]): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Generate a diversity matrix of N script generation slots.
 *
 * Each slot is assigned a script type, hook style, life force appeal, tone,
 * and emotional angle by round-robin cycling through each dimension
 * independently. Because the dimensions have different cardinalities
 * (8, 9, 8, 4, 6), the round-robin naturally produces diverse combinations.
 *
 * After generation the array is shuffled (Fisher-Yates) and a post-shuffle
 * pass ensures no two consecutive slots share the same (scriptType + lifeForceAppeal)
 * pair — if they do, the second is swapped with a later non-conflicting slot.
 *
 * @param config - The diversity configuration defining available options per dimension.
 * @param count  - How many slots to generate.
 * @returns An array of ScriptGenerationSlot objects.
 */
export function generateDiversityMatrix(
  config: DiversityConfig,
  count: number
): ScriptGenerationSlot[] {
  if (count <= 0) return [];

  // Guard against empty config dimensions — fall back to defaults
  const scriptTypes = config.scriptTypes.length > 0 ? config.scriptTypes : [...SCRIPT_TYPE_IDS];
  const hookStyles = config.hookStyles.length > 0 ? config.hookStyles : [...HOOK_STYLES];
  const lifeForceAppeals =
    config.lifeForceAppeals.length > 0
      ? config.lifeForceAppeals
      : LIFE_FORCE_8.map((lf) => lf.id);
  const tones = config.tones.length > 0 ? config.tones : [...TONES];
  const emotionalAngles =
    config.emotionalAngles.length > 0 ? config.emotionalAngles : [...EMOTIONAL_ANGLES];

  // Round-robin assignment across each dimension independently
  const slots: ScriptGenerationSlot[] = [];
  for (let i = 0; i < count; i++) {
    slots.push({
      index: i,
      scriptType: scriptTypes[i % scriptTypes.length],
      hookStyle: hookStyles[i % hookStyles.length],
      lifeForceAppeal: lifeForceAppeals[i % lifeForceAppeals.length],
      tone: tones[i % tones.length],
      emotionalAngle: emotionalAngles[i % emotionalAngles.length],
    });
  }

  // Shuffle for randomised ordering
  fisherYatesShuffle(slots);

  // Re-index after shuffle
  for (let i = 0; i < slots.length; i++) {
    slots[i].index = i;
  }

  // Post-shuffle pass: ensure no two consecutive slots share the same
  // (scriptType + lifeForceAppeal) combination. If they do, swap the later
  // one with the first non-conflicting slot found further in the array.
  for (let i = 1; i < slots.length; i++) {
    const prev = slots[i - 1];
    const curr = slots[i];

    if (prev.scriptType === curr.scriptType && prev.lifeForceAppeal === curr.lifeForceAppeal) {
      // Find a later slot that doesn't conflict with prev
      let swapped = false;
      for (let j = i + 1; j < slots.length; j++) {
        const candidate = slots[j];
        if (
          !(prev.scriptType === candidate.scriptType && prev.lifeForceAppeal === candidate.lifeForceAppeal)
        ) {
          // Swap slots[i] and slots[j]
          [slots[i], slots[j]] = [slots[j], slots[i]];
          // Update indices
          slots[i].index = i;
          slots[j].index = j;
          swapped = true;
          break;
        }
      }
      // If no swap was possible (all remaining share the combo), leave as-is.
      if (!swapped) break;
    }
  }

  return slots;
}

// ============================================================================
// Config Builders
// ============================================================================

/**
 * Build a DiversityConfig from a campaign brief and niche.
 *
 * Uses `getLifeForcesForNiche` to pick relevant life force appeals. If the
 * niche returns no matches, all 8 life forces are included.
 *
 * @param brief - Campaign brief with optional tone_of_voice, target_audience, unique_value_proposition.
 * @param niche - The niche string used to filter life force appeals.
 * @returns A DiversityConfig populated with all available options per dimension.
 */
export function buildDiversityConfigFromBrief(
  brief: {
    tone_of_voice?: string;
    target_audience?: string;
    unique_value_proposition?: string;
  },
  niche: string
): DiversityConfig {
  // Determine life force appeals from niche
  const nicheLifeForces = getLifeForcesForNiche(niche);
  const lifeForceAppeals =
    nicheLifeForces.length > 0 ? nicheLifeForces.map((lf) => lf.id) : LIFE_FORCE_8.map((lf) => lf.id);

  return {
    scriptTypes: [...SCRIPT_TYPE_IDS],
    hookStyles: [...HOOK_STYLES],
    lifeForceAppeals,
    tones: [...TONES],
    emotionalAngles: [...EMOTIONAL_ANGLES],
  };
}

/**
 * Build a default DiversityConfig that includes every option for each dimension.
 *
 * @returns A DiversityConfig with all script types, hook styles, life forces, tones, and emotional angles.
 */
export function buildDefaultDiversityConfig(): DiversityConfig {
  return {
    scriptTypes: [...SCRIPT_TYPE_IDS],
    hookStyles: [...HOOK_STYLES],
    lifeForceAppeals: LIFE_FORCE_8.map((lf) => lf.id),
    tones: [...TONES],
    emotionalAngles: [...EMOTIONAL_ANGLES],
  };
}

// ============================================================================
// Text Normalization & Deduplication
// ============================================================================

/**
 * Normalize a script's text for deduplication comparison.
 *
 * Lowercases the input, strips punctuation, removes common English stop words,
 * then returns a sorted array of unique remaining words.
 *
 * @param text - Raw script text.
 * @returns A sorted, deduplicated array of meaningful words.
 */
export function normalizeText(text: string): string[] {
  const cleaned = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '') // Remove all punctuation and special characters
    .split(/\s+/)
    .filter((word) => word.length > 0 && !STOP_WORDS.has(word));

  // Deduplicate and sort
  return Array.from(new Set(cleaned)).sort();
}

/**
 * Compute a similarity "hash" for a script text.
 *
 * The hash is the normalized word list joined by single spaces. This is not a
 * true cryptographic hash — it preserves the word set so that Jaccard
 * similarity can be computed by splitting back into words.
 *
 * @param text - Raw script text.
 * @returns A string of normalized, sorted, unique words separated by spaces.
 */
export function computeSimilarityHash(text: string): string {
  return normalizeText(text).join(' ');
}

/**
 * Compute the Jaccard similarity between two similarity hashes.
 *
 * Jaccard similarity = |intersection| / |union| of the two word sets.
 * Returns a value between 0 (completely different) and 1 (identical sets).
 *
 * @param a - First similarity hash (space-separated normalized words).
 * @param b - Second similarity hash (space-separated normalized words).
 * @returns A number between 0 and 1 representing the Jaccard similarity.
 */
export function jaccardSimilarity(a: string, b: string): number {
  const setA = new Set(a.split(/\s+/).filter((w) => w.length > 0));
  const setB = new Set(b.split(/\s+/).filter((w) => w.length > 0));

  // Handle edge case where both are empty
  if (setA.size === 0 && setB.size === 0) return 1;
  if (setA.size === 0 || setB.size === 0) return 0;

  let intersectionSize = 0;
  setA.forEach((word) => {
    if (setB.has(word)) {
      intersectionSize++;
    }
  });

  const unionSize = setA.size + setB.size - intersectionSize;

  return unionSize === 0 ? 0 : intersectionSize / unionSize;
}

/**
 * Check whether a new script text is too similar to any existing scripts.
 *
 * Computes the Jaccard similarity between the new script's hash and each
 * existing hash. If any similarity exceeds the threshold, the script is
 * considered a duplicate.
 *
 * @param newScriptText   - The raw text of the new script to check.
 * @param existingHashes  - Array of similarity hashes for previously accepted scripts.
 * @param threshold       - Jaccard similarity threshold above which a script is a duplicate (default 0.6).
 * @returns An object indicating whether the script is a duplicate, the highest similarity found, and the index of the most similar existing script.
 */
export function checkDuplication(
  newScriptText: string,
  existingHashes: string[],
  threshold: number = 0.6
): { isDuplicate: boolean; highestSimilarity: number; mostSimilarIndex: number } {
  const newHash = computeSimilarityHash(newScriptText);

  let highestSimilarity = 0;
  let mostSimilarIndex = -1;

  for (let i = 0; i < existingHashes.length; i++) {
    const similarity = jaccardSimilarity(newHash, existingHashes[i]);
    if (similarity > highestSimilarity) {
      highestSimilarity = similarity;
      mostSimilarIndex = i;
    }
  }

  return {
    isDuplicate: highestSimilarity >= threshold,
    highestSimilarity,
    mostSimilarIndex,
  };
}
