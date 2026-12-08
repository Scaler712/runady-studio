export {};
/**
 * Smoke test for the plan-preview pacing helpers.
 *
 * Validates the dialog extractor + word counter + pacing verdict that drive
 * the per-scene word-count badges in PlanPreviewPanel.
 *
 * Run: npx tsx scripts/test-plan-preview-pacing.ts
 */

// Re-implement the exact helpers from plan-preview-panel.tsx so this script
// stays isolated from the React module (which imports browser-only modules).

const WPS_TARGET = 2.5;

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

function countWords(text: string): number {
  if (!text) return 0;
  return text.split(/\s+/).filter(Boolean).length;
}

interface PacingVerdict {
  badge: 'good' | 'over' | 'under' | 'no-dialog' | 'no-duration';
  ratio: number;
  budget: number;
}

function pacingVerdict(words: number, duration: number | undefined): PacingVerdict {
  if (!duration || duration <= 0) return { badge: 'no-duration', ratio: 0, budget: 0 };
  const budget = Math.round(duration * WPS_TARGET);
  if (words === 0) return { badge: 'no-dialog', ratio: 0, budget };
  const ratio = words / budget;
  if (ratio > 1.15) return { badge: 'over', ratio, budget };
  if (ratio < 0.7) return { badge: 'under', ratio, budget };
  return { badge: 'good', ratio, budget };
}

let pass = 0;
let fail = 0;
const failures: string[] = [];

function check(label: string, cond: boolean, ...details: unknown[]) {
  if (cond) {
    pass++;
    console.log(`  ✓ ${label}`);
  } else {
    fail++;
    failures.push(label);
    console.log(`  ✗ ${label}`, ...details);
  }
}

console.log('\n[1] extractDialog — finds quoted lines');
check('canonical pattern: She says: "..."',
  extractDialog('She says: "okay so this thing actually works"') === 'okay so this thing actually works');
check('multi-quote returns longest',
  extractDialog('Background "noise" and dialog "this is the longer one we want"') === 'this is the longer one we want');
check('no quotes → cue fallback (She says:)',
  extractDialog('She says: this works inline').includes('this works inline'));
check('voiceover pattern',
  extractDialog('Voiceover continues: this is what the narrator says').includes('this is what the narrator says'));
check('empty input → empty string', extractDialog('') === '');
check('undefined input → empty string', extractDialog(undefined) === '');
check('no dialog cues → empty', extractDialog('A cinematic shot of a tumbler.') === '');

console.log('\n[2] countWords');
check('simple sentence', countWords('one two three four five') === 5);
check('multi-space dedup', countWords('  one   two\t three\n four  ') === 4);
check('empty string → 0', countWords('') === 0);

console.log('\n[3] pacingVerdict — within ±15% of budget = good');
const v10s_25w = pacingVerdict(25, 10);
check('25 words / 10s → good (target 25)', v10s_25w.badge === 'good', v10s_25w);
const v10s_28w = pacingVerdict(28, 10);
check('28 words / 10s → good (28/25 = 1.12, within +15%)', v10s_28w.badge === 'good', v10s_28w);
const v10s_29w = pacingVerdict(29, 10);
check('29 words / 10s → over (29/25 = 1.16, just past +15% threshold)', v10s_29w.badge === 'over', v10s_29w);
const v10s_22w = pacingVerdict(22, 10);
check('22 words / 10s → good (within 15% under, 22/25 = 0.88)', v10s_22w.badge === 'good', v10s_22w);

console.log('\n[4] pacingVerdict — over budget by >15% = over');
const v10s_30w = pacingVerdict(30, 10);
check('30 words / 10s → over (30/25 = 1.2)', v10s_30w.badge === 'over', v10s_30w);
const v8s_30w = pacingVerdict(30, 8);
check('30 words / 8s → over (30/20 = 1.5, native audio cutoff risk)',
  v8s_30w.badge === 'over', v8s_30w);

console.log('\n[5] pacingVerdict — under budget by >30% = under');
const v10s_15w = pacingVerdict(15, 10);
check('15 words / 10s → under (15/25 = 0.6 — silent tail)', v10s_15w.badge === 'under', v10s_15w);
const v15s_20w = pacingVerdict(20, 15);
check('20 words / 15s → under (20/37.5 ≈ 0.53)', v15s_20w.badge === 'under', v15s_20w);

console.log('\n[6] pacingVerdict — edge cases');
check('no duration → no-duration badge', pacingVerdict(20, undefined).badge === 'no-duration');
check('zero duration → no-duration badge', pacingVerdict(20, 0).badge === 'no-duration');
check('zero words → no-dialog badge', pacingVerdict(0, 10).badge === 'no-dialog');
check('budget rounded to integer (10s)', pacingVerdict(25, 10).budget === 25);
check('budget rounded to integer (8s)', pacingVerdict(20, 8).budget === 20);
check('budget rounded to integer (15s)', pacingVerdict(37, 15).budget === 38);

console.log('\n[7] integration — realistic scene prompts');
const promptGoodPace = `A woman @Image1 with voice reference @Audio1.

Medium close-up selfie. She says: "okay so i finally found a tumbler that does not spill in my gym bag and i need to tell you about it"

Natural blinking, natural gestures.`;
const dialog = extractDialog(promptGoodPace);
const words = countWords(dialog);
const verdict = pacingVerdict(words, 10);
check('realistic 10s prompt extracts dialog', dialog.length > 30);
check('realistic 10s prompt counts ~25 words', words >= 22 && words <= 28);
check('realistic 10s prompt verdict good', verdict.badge === 'good');

const promptOverpaced = `She says: "actually you need to listen to me right now because this changed my entire morning routine and the way i think about my coffee setup forever and i cannot believe i waited this long to try it"`;
const dialog2 = extractDialog(promptOverpaced);
const words2 = countWords(dialog2);
const verdict2 = pacingVerdict(words2, 8);
check('40-word dialog @ 8s flagged over', verdict2.badge === 'over');

console.log('\n──────────────');
if (fail === 0) {
  console.log(`✓ All ${pass} checks passed`);
  process.exit(0);
} else {
  console.log(`✗ ${fail}/${pass + fail} checks failed:`);
  failures.forEach((f) => console.log(`   - ${f}`));
  process.exit(1);
}
