export {};
/**
 * Smoke test for plan precedents — workspace-scoped past-plans store +
 * Jaccard similarity ranking + system-prompt block rendering.
 *
 * Run: npx tsx scripts/test-plan-precedents.ts
 */

import {
  tokenize,
  jaccardSimilarity,
  rankPrecedentsForBrief,
  renderPrecedentsBlock,
  type PlanPrecedent,
} from '../src/lib/router/plan-precedents';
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

console.log('\n[1] tokenize');
check('drops stopwords (the, a, is, etc.)',
  !tokenize('the cat is on the mat').has('the'));
check('lowercases', tokenize('ACME Tumbler').has('acme'));
check('drops short tokens (<3 chars)', !tokenize('an i is so').has('an'));
check('drops URLs',
  !Array.from(tokenize('check out https://example.com/foo')).some((t) => t.includes('example')));
check('keeps content words', tokenize('Acme tumbler').has('acme') && tokenize('Acme tumbler').has('tumbler'));
check('strips punctuation',
  !Array.from(tokenize('"hello"')).some((t) => t.includes('"')));

console.log('\n[2] jaccardSimilarity');
const a = tokenize('Acme tumbler bottle gym bag spill');
const b = tokenize('Acme travel bottle gym bag waterproof');
check('overlapping sets → score > 0', jaccardSimilarity(a, b) > 0);
check('identical sets → score = 1', jaccardSimilarity(a, a) === 1);
const c = tokenize('completely different topic about sourdough bread');
check('disjoint sets → score = 0', jaccardSimilarity(a, c) === 0);
check('empty + empty = 0', jaccardSimilarity(new Set(), new Set()) === 0);

const dummyPlan: WorkflowPlan = {
  id: 'p1',
  nodes: [
    { id: 'v1', type: 'video_generation', config: { model: 'seedance-2-i2v', duration: 10 }, why: 'hook' },
  ],
  edges: [],
  reasoning: '',
  estimatedCostUsd: 0,
  estimatedDurationSec: 0,
  skillsApplied: [],
  warnings: [],
};

function makePrecedent(brief: string, framework?: string, ageMs = 0): PlanPrecedent {
  return {
    id: `prec-${Math.random()}`,
    brief,
    plan: dummyPlan,
    framework,
    sceneCount: 1,
    createdAt: Date.now() - ageMs,
  };
}

console.log('\n[3] rankPrecedentsForBrief — sorts by similarity desc');
const precedents = [
  makePrecedent('Acme travel tumbler PAS ad with character refill claim'),
  makePrecedent('cocktail recipe tutorial youtube long form'),
  makePrecedent('Northpeak water bottle ad with creator gym setting'),
  makePrecedent('Zentro phone ad cinematic broll high end'),
];
const ranked = rankPrecedentsForBrief(
  'Acme tumbler ad for TikTok, character holding it, gym vibe',
  precedents,
  3,
);
check('returns up to K results', ranked.length <= 3);
check('top result is the Acme brief',
  ranked[0]?.precedent.brief.toLowerCase().includes('acme'));
check('cocktail brief excluded (low similarity)',
  !ranked.some((r) => r.precedent.brief.toLowerCase().includes('cocktail')));
check('scores monotonically descending',
  ranked.length < 2 || ranked[0].score >= ranked[1].score);

console.log('\n[4] rankPrecedentsForBrief — minScore filter');
const rankedStrict = rankPrecedentsForBrief(
  'Acme tumbler ad for TikTok',
  precedents,
  3,
  0.3, // higher threshold
);
check('all results meet minScore', rankedStrict.every((r) => r.score >= 0.3));
check('weak matches filtered out',
  !rankedStrict.some((r) => r.precedent.brief.toLowerCase().includes('zentro')));

console.log('\n[5] rankPrecedentsForBrief — empty inputs');
check('empty brief → no results', rankPrecedentsForBrief('', precedents, 3).length === 0);
check('empty precedents → no results', rankPrecedentsForBrief('Acme', [], 3).length === 0);

console.log('\n[6] renderPrecedentsBlock');
const empty = renderPrecedentsBlock([]);
check('empty list → empty string', empty === '');

const block = renderPrecedentsBlock([
  { brief: 'Acme tumbler ad', framework: 'PAS', sceneCount: 4, plan: dummyPlan },
  { brief: 'Northpeak similar ad', framework: 'PAS', sceneCount: 4, plan: dummyPlan },
]);
check('opens with <PRECEDENT_PLANS>', block.includes('<PRECEDENT_PLANS count="2">'));
check('closes with </PRECEDENT_PLANS>', block.includes('</PRECEDENT_PLANS>'));
check('PRECEDENT 1 delimiter', block.includes('--- PRECEDENT 1 ('));
check('PRECEDENT 2 delimiter', block.includes('--- PRECEDENT 2 ('));
check('framework rendered', block.includes('Framework: PAS'));
check('brief snippet rendered', block.includes('Acme tumbler ad'));
check('directive: copy SHAPE not dialog',
  block.includes('PATTERN reference') && block.includes('Do NOT copy past dialog verbatim'));

console.log('\n[7] renderPrecedentsBlock — character cap');
const huge = Array.from({ length: 3 }, (_, i) => ({
  brief: 'a'.repeat(2_000),
  framework: 'PAS',
  sceneCount: 4,
  plan: dummyPlan,
}));
const blockHuge = renderPrecedentsBlock(huge, 1_500);
check('respects maxChars cap', blockHuge.length <= 1_700, blockHuge.length);
check('truncation marker present when capped', blockHuge.includes('(truncated)'));

console.log('\n──────────────');
if (fail === 0) {
  console.log(`✓ All ${pass} checks passed`);
  process.exit(0);
} else {
  console.log(`✗ ${fail}/${pass + fail} checks failed:`);
  failures.forEach((f) => console.log(`   - ${f}`));
  process.exit(1);
}
