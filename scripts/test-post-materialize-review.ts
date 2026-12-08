export {};
/**
 * Smoke test for post-materialize review — the seeded chat message + chips
 * the agent surfaces immediately after the plan lands on the canvas.
 *
 * Run: npx tsx scripts/test-post-materialize-review.ts
 */

import {
  buildPostMaterializeReview,
  formatReviewMessage,
} from '../src/lib/router/post-materialize-review';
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

function makePlan(extra: Partial<WorkflowPlan> = {}): WorkflowPlan {
  return {
    id: 'p1',
    nodes: [],
    edges: [],
    reasoning: '',
    estimatedCostUsd: 0,
    estimatedDurationSec: 0,
    skillsApplied: [],
    warnings: [],
    ...extra,
  };
}

console.log('\n[1] Empty plan → harmless review');
const empty = buildPostMaterializeReview(makePlan());
check('summary lists 0 nodes', empty.summary.includes('0 nodes'));
check('no warnings', empty.warnings.length === 0);
check('no suggestions', empty.suggestions.length === 0);

console.log('\n[2] Clean 4-scene plan → summary + Omni suggestion (multi-scene)');
const cleanPlan = makePlan({
  nodes: [
    {
      id: 'v1', type: 'video_generation', label: 'Hook',
      config: { model: 'seedance-2-i2v', duration: 10, prompt: 'She says: "okay so this little thing actually changed how my entire morning runs now and i have got to tell you about it because honestly"' },
      why: 'hook',
    },
    {
      id: 'v2', type: 'video_generation', label: 'Agitate',
      config: { model: 'seedance-2-i2v', duration: 10, prompt: 'She says: "every other planner app i tried just buried me in like fifty pointless notifications a day i was already ignoring on my phone"' },
      why: 'agitate',
    },
    {
      id: 'v3', type: 'video_generation', label: 'Solve',
      config: { model: 'seedance-2-i2v', duration: 10, prompt: 'She says: "this one sends me one quiet nudge a day and somehow that is exactly enough to actually keep me on track all week long honestly"' },
      why: 'solve',
    },
    {
      id: 'v4', type: 'video_generation', label: 'CTA',
      config: { model: 'seedance-2-i2v', duration: 10, prompt: 'She says: "go grab the link below right now and try it free for a week i promise this little tool is going to genuinely surprise you"' },
      why: 'cta',
    },
  ],
});
const clean = buildPostMaterializeReview(cleanPlan);
console.log('    summary:', clean.summary);
check('summary lists scene count', clean.summary.includes('4 scenes'));
check('summary lists total duration', clean.summary.includes('40s'));
check('summary lists model', clean.summary.includes('seedance-2-i2v'));
check('no pacing-driven suggestions when scenes are clean',
  !clean.suggestions.some((s) => s.label.startsWith('Tighten') || s.label.startsWith('Extend')));
check('Omni suggestion offered for multi-scene non-Omni plan',
  clean.suggestions.some((s) => s.label === 'Use voice cloning (Omni)'));

console.log('\n[3] Overpaced scene → "Tighten" suggestion ranked top');
const tightPlan = makePlan({
  nodes: [
    {
      id: 'v1', type: 'video_generation', label: 'Hook',
      config: { model: 'seedance-2-i2v', duration: 8,
        prompt: 'She says: "okay you absolutely need to listen because what i am about to tell you literally changed every single morning of my entire week and the way i think about my coffee setup completely"',
      },
      why: 'hook',
    },
  ],
});
const tight = buildPostMaterializeReview(tightPlan);
const tighten = tight.suggestions.find((s) => s.label.startsWith('Tighten scene'));
check('Tighten suggestion present', !!tighten);
check('reason cites word count', !!tighten && /\d+w/.test(tighten.reason));
check('prompt asks for specific word target', !!tighten && tighten.prompt.includes('words'));
check('Tighten ranked above Omni suggestion (weight=90 vs 30)',
  tight.suggestions[0].label.startsWith('Tighten'));

console.log('\n[4] Underpaced scene → "Extend" suggestion');
const shortPlan = makePlan({
  nodes: [
    {
      id: 'v1', type: 'video_generation', label: 'CTA',
      config: { model: 'seedance-2-i2v', duration: 10,
        prompt: 'She says: "buy this thing"',
      },
      why: 'cta',
    },
  ],
});
const short = buildPostMaterializeReview(shortPlan);
const extend = short.suggestions.find((s) => s.label.startsWith('Extend scene'));
check('Extend suggestion present', !!extend);
check('extend reason mentions silent stare risk',
  !!extend && extend.reason.includes('silent stare'));

console.log('\n[5] AI-slop warnings → "Make scene N more natural" suggestion');
const slopPlan = makePlan({
  nodes: [
    {
      id: 'v1', type: 'video_generation', label: 'Hook',
      config: { model: 'seedance-2-i2v', duration: 8,
        prompt: 'She says: "transform your morning routine — discover the magic"',
      },
      why: 'hook',
    },
  ],
  warnings: [
    'Hook dialog: AI-slop phrase: "transform your..." (marketing cliche)',
    'Hook dialog: contains em-dash or en-dash (use commas; em-dashes confuse native-audio models)',
    'Hook dialog: AI-slop phrase: "discover the..." (ad voice)',
  ],
});
const slop = buildPostMaterializeReview(slopPlan);
console.log('    suggestions:', slop.suggestions.map((s) => s.label));
const naturalize = slop.suggestions.find((s) => s.label === 'Make Hook more natural');
check('"Make Hook more natural" suggestion present', !!naturalize);
check('only ONE naturalize suggestion despite 3 slop warnings',
  slop.suggestions.filter((s) => s.label.startsWith('Make Hook more natural')).length === 1);
check('naturalize prompt explicitly forbids marketing language',
  !!naturalize && naturalize.prompt.includes('transform') && naturalize.prompt.includes('em-dashes'));
check('all warnings preserved verbatim', slop.warnings.length === 3);

console.log('\n[6] Suggestion list capped at 6');
const big = makePlan({
  nodes: Array.from({ length: 10 }, (_, i) => ({
    id: `v${i}`,
    type: 'video_generation',
    label: `Scene ${i + 1}`,
    config: { model: 'seedance-2-i2v', duration: 10, prompt: `She says: "${'a '.repeat(40)}"` },
    why: 'overpaced',
  })),
});
const bigReview = buildPostMaterializeReview(big);
check('suggestions capped at 6', bigReview.suggestions.length === 6, bigReview.suggestions.length);

console.log('\n[7] formatReviewMessage — markdown rendering');
const msg = formatReviewMessage(slop);
check('starts with checkmark + bold "Plan materialized"', msg.startsWith('✓ **Plan materialized**'));
check('lists at least one warning verbatim', msg.includes('AI-slop phrase'));
check('renders quick-tweak chips section', msg.includes('Quick tweaks'));
check('closer suggests Run when ready', msg.includes('Run'));

console.log('\n[8] Plan with seedance-2-ref already present → no Omni nag');
const omniPlan = makePlan({
  nodes: [
    {
      id: 'v1', type: 'video_generation', label: 'Hook',
      config: { model: 'seedance-2-ref', duration: 8, prompt: 'She says: "okay i need to tell you about this"' },
      why: 'hook',
    },
    {
      id: 'v2', type: 'video_generation', label: 'CTA',
      config: { model: 'seedance-2-ref', duration: 5, prompt: 'She says: "go grab one"' },
      why: 'cta',
    },
  ],
});
const omni = buildPostMaterializeReview(omniPlan);
check('no Omni-swap suggestion when plan already uses Omni',
  !omni.suggestions.some((s) => s.label === 'Use voice cloning (Omni)'));

console.log('\n──────────────');
if (fail === 0) {
  console.log(`✓ All ${pass} checks passed`);
  process.exit(0);
} else {
  console.log(`✗ ${fail}/${pass + fail} checks failed:`);
  failures.forEach((f) => console.log(`   - ${f}`));
  process.exit(1);
}
