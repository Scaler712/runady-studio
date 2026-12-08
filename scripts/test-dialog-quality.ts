export {};
/**
 * Smoke test for the dialog quality gate.
 *
 * Validates the static checker (`checkDialog`) and the plan-walking helper
 * (`gatherDialogQualityWarnings`). Pure-function, no LLM calls.
 *
 * Run: npx tsx scripts/test-dialog-quality.ts
 */

import { checkDialog, gatherDialogQualityWarnings } from '../src/lib/router/dialog-quality';
import type { WorkflowPlan } from '../src/lib/router/plan-schema';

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

console.log('\n[1] checkDialog — clean lines pass through');
check('typical UGC line passes',
  checkDialog('okay so i finally found a tumbler that does not spill in my gym bag').length === 0);
check('contractions pass', checkDialog('i cannot believe how easy this is').length === 0);
check('empty string returns no issues', checkDialog('').length === 0);

console.log('\n[2] checkDialog — em-dashes flagged');
const emdashIssues = checkDialog('i love it — and you will too');
check('em-dash flagged', emdashIssues.some((i) => i.includes('em-dash')), emdashIssues);
const endashIssues = checkDialog('this is great – it really works');
check('en-dash also flagged', endashIssues.some((i) => i.includes('em-dash')), endashIssues);

console.log('\n[3] checkDialog — banned marketing phrases');
const cases: { dialog: string; expectedKeyword: string }[] = [
  { dialog: 'transform your morning routine', expectedKeyword: 'transform your' },
  { dialog: 'elevate your skincare', expectedKeyword: 'elevate your' },
  { dialog: 'discover the secret to perfect skin', expectedKeyword: 'discover the' },
  { dialog: 'unlock the power of', expectedKeyword: 'unlock the' },
  { dialog: 'unleash your potential', expectedKeyword: 'unleash' },
  { dialog: 'this is a real game-changer', expectedKeyword: 'game-changer' },
  { dialog: 'we will revolutionize the industry', expectedKeyword: 'revolutionize' },
  { dialog: 'say goodbye to bad coffee', expectedKeyword: 'say goodbye' },
  { dialog: 'introducing the new flavor', expectedKeyword: 'introducing' },
  { dialog: 'the ultimate hydration system', expectedKeyword: 'the ultimate' },
  { dialog: 'next-generation features', expectedKeyword: 'next-generation' },
  { dialog: 'level up your wardrobe', expectedKeyword: 'level up your' },
  { dialog: 'step up your game today', expectedKeyword: 'step up your' },
  { dialog: 'cutting-edge technology baked in', expectedKeyword: 'cutting-edge' },
  { dialog: 'state-of-the-art design', expectedKeyword: 'state-of-the-art' },
  { dialog: 'in just 30 seconds you can', expectedKeyword: 'in just' },
];
for (const tc of cases) {
  const issues = checkDialog(tc.dialog);
  check(
    `flags "${tc.expectedKeyword}" in: ${tc.dialog.slice(0, 50)}`,
    issues.some((i) => i.toLowerCase().includes(tc.expectedKeyword.toLowerCase())),
    issues,
  );
}

console.log('\n[4] checkDialog — semicolons + shouty caps');
const semiIssues = checkDialog('this works great; you will love it');
check('semicolon flagged', semiIssues.some((i) => i.includes('semicolon')));
const capsIssues = checkDialog('this is AMAZING and totally INCREDIBLE');
check('shouty caps flagged', capsIssues.some((i) => i.includes('shouty caps')));
const acronymOk = checkDialog('the AI does it for you');
check('short acronym AI passes (≤4 chars)',
  !acronymOk.some((i) => i.includes('shouty caps')), acronymOk);

console.log('\n[5] checkDialog — multiple issues compound');
const multi = checkDialog('TRANSFORM your routine — discover the magic');
check('multiple issues all surfaced', multi.length >= 3, multi);

console.log('\n[6] gatherDialogQualityWarnings — plan walker');
const cleanPlan: WorkflowPlan = {
  id: 'p1',
  nodes: [
    {
      id: 'v1',
      type: 'video_generation',
      label: 'Hook',
      config: { prompt: 'She says: "okay so i need to tell you about this"', duration: 8 },
      why: 'hook scene',
    },
    {
      id: 'v2',
      type: 'video_generation',
      label: 'CTA',
      config: { prompt: 'She says: "go grab one before they sell out"', duration: 5 },
      why: 'cta scene',
    },
  ],
  edges: [],
  reasoning: 'clean plan',
  estimatedCostUsd: 0.5,
  estimatedDurationSec: 60,
  skillsApplied: [],
  warnings: [],
};
check('clean plan → no warnings', gatherDialogQualityWarnings(cleanPlan).length === 0);

const dirtyPlan: WorkflowPlan = {
  ...cleanPlan,
  nodes: [
    {
      id: 'v1',
      type: 'video_generation',
      label: 'Hook',
      config: {
        prompt: 'She says: "transform your morning routine — discover the magic"',
        duration: 8,
      },
      why: 'hook scene',
    },
    {
      id: 'v2',
      type: 'video_generation',
      label: 'CTA',
      config: {
        prompt: 'She says: "say goodbye to old habits; this is the ultimate"',
        duration: 5,
      },
      why: 'cta scene',
    },
    {
      // non-video nodes ignored
      id: 'i1',
      type: 'image_generation',
      label: 'Master',
      config: { prompt: 'transform your face — its the ultimate' },
      why: 'image scene (should be ignored)',
    },
  ],
};
const dirtyWarnings = gatherDialogQualityWarnings(dirtyPlan);
console.log('    sample warnings:', dirtyWarnings);
check('dirty plan → warnings emitted', dirtyWarnings.length > 0);
check('warnings prefixed with scene label',
  dirtyWarnings.every((w) => /^(Hook|CTA) dialog:/.test(w)),
  dirtyWarnings);
check('hook scene flags transform + em-dash + discover',
  dirtyWarnings.filter((w) => w.startsWith('Hook')).length >= 3);
check('cta scene flags goodbye + semicolon + ultimate',
  dirtyWarnings.filter((w) => w.startsWith('CTA')).length >= 3);
check('image_generation node NOT walked',
  !dirtyWarnings.some((w) => w.toLowerCase().includes('master')),
  dirtyWarnings);

console.log('\n[7] gatherDialogQualityWarnings — no dialog nodes ignored');
const promptOnlyPlan: WorkflowPlan = {
  ...cleanPlan,
  nodes: [
    {
      id: 'v1',
      type: 'video_generation',
      label: 'Silent broll',
      config: { prompt: 'A cinematic shot of a tumbler on a marble counter.', duration: 8 },
      why: 'b-roll',
    },
  ],
};
check('prompt with no quoted dialog → no warnings',
  gatherDialogQualityWarnings(promptOnlyPlan).length === 0);

console.log('\n──────────────');
if (fail === 0) {
  console.log(`✓ All ${pass} checks passed`);
  process.exit(0);
} else {
  console.log(`✗ ${fail}/${pass + fail} checks failed:`);
  failures.forEach((f) => console.log(`   - ${f}`));
  process.exit(1);
}
