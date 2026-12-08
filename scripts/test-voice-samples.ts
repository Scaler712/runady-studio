export {};
/**
 * Smoke test for brand voice samples → Router system prompt.
 *
 * Validates the end-to-end pipe: a BrandResearchForRouter with voice_samples
 * populated produces the <BRAND_VOICE_SAMPLES> block AND the rule 11b
 * imitation directive in the rendered system prompt.
 *
 * Run: npx tsx scripts/test-voice-samples.ts
 */

import { buildRouterSystemPrompt, type RouterContext } from '../src/lib/router/system-prompt';
import { NODE_CATALOG } from '../src/lib/workflows/constants';
import { listSkills } from '../src/lib/workflows/skills';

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

const baseCtx: RouterContext = {
  catalog: NODE_CATALOG,
  skills: listSkills(),
};

console.log('\n[1] No voice samples → no BRAND_VOICE_SAMPLES block, rule 11b shows fallback hint');
const promptNone = buildRouterSystemPrompt(baseCtx);
check('no <BRAND_VOICE_SAMPLES> block when absent', !promptNone.includes('<BRAND_VOICE_SAMPLES'));
check('rule 11b fallback hint present', promptNone.includes('No voice samples attached'));
check('rule 11b mentions Brand Kit → Voice Samples',
  promptNone.includes('Brand Kit → Voice Samples'));

console.log('\n[2] Voice samples present → block rendered + imitation directive active');
const ctxWithSamples: RouterContext = {
  ...baseCtx,
  brandResearch: {
    voice_samples: [
      'okay so i finally found a tumbler that does not spill in my gym bag and i need to tell you about it',
      'this product just lives in my car now. i cannot recommend it enough.',
    ],
  },
};
const promptWith = buildRouterSystemPrompt(ctxWithSamples);
check('<BRAND_VOICE_SAMPLES count="2"> tag rendered',
  promptWith.includes('<BRAND_VOICE_SAMPLES count="2">'));
check('--- SAMPLE 1 --- delimiter present',
  promptWith.includes('--- SAMPLE 1 ---'));
check('--- SAMPLE 2 --- delimiter present',
  promptWith.includes('--- SAMPLE 2 ---'));
check('first sample text included',
  promptWith.includes('okay so i finally found a tumbler'));
check('second sample text included',
  promptWith.includes('this product just lives in my car'));
check('closing </BRAND_VOICE_SAMPLES> tag present',
  promptWith.includes('</BRAND_VOICE_SAMPLES>'));

console.log('\n[3] Rule 11b imitation directive triggered');
check('rule 11b active branch present',
  promptWith.includes('highest-authority tone reference'));
check('directive: mimic cadence/vocabulary/sentence structure',
  promptWith.includes('mimic the voice samples'));
check('directive: do NOT copy phrases verbatim',
  promptWith.includes('Do NOT copy phrases verbatim'));
check('Scriptwriter userPrompt directive included',
  promptWith.includes('BRAND VOICE SAMPLES (authoritative tone reference'));
check('reasoning mention required',
  promptWith.includes('plan.reasoning that voice samples were applied'));

console.log('\n[4] Voice samples + brand_research coexist (no conflict)');
const ctxBoth: RouterContext = {
  ...baseCtx,
  brandResearch: {
    pain_points: ['water bottles spill in my gym bag'],
    voice_samples: ['look this thing actually works'],
  },
};
const promptBoth = buildRouterSystemPrompt(ctxBoth);
check('BRAND_RESEARCH block rendered', promptBoth.includes('<BRAND_RESEARCH'));
check('BRAND_VOICE_SAMPLES block also rendered',
  promptBoth.includes('<BRAND_VOICE_SAMPLES count="1">'));
// Use lastIndexOf so we measure the actual appended blocks at the end of
// the prompt, not the rule-text mentions earlier inside the rule body.
check('voice block (appended) ordered AFTER research block (appended)',
  promptBoth.lastIndexOf('<BRAND_VOICE_SAMPLES') > promptBoth.lastIndexOf('<BRAND_RESEARCH'));

console.log('\n[5] Empty / whitespace-only samples filtered out');
const ctxFiltered: RouterContext = {
  ...baseCtx,
  brandResearch: {
    voice_samples: ['valid sample one', '', '   ', 'valid sample two'],
  },
};
const promptFiltered = buildRouterSystemPrompt(ctxFiltered);
check('empty entries filtered (count=2 not 4)',
  promptFiltered.includes('<BRAND_VOICE_SAMPLES count="2">'),
  promptFiltered.match(/count="(\d+)"/)?.[1]);

console.log('\n[6] Cap at 2000 chars per sample');
const longSample = 'a'.repeat(3000);
const ctxLong: RouterContext = {
  ...baseCtx,
  brandResearch: { voice_samples: [longSample] },
};
const promptLong = buildRouterSystemPrompt(ctxLong);
const samplePart = promptLong.match(/--- SAMPLE 1 ---\n(a+)/);
check('sample truncated at 2000 chars',
  !!samplePart && samplePart[1].length === 2000,
  samplePart?.[1].length);

console.log('\n──────────────');
if (fail === 0) {
  console.log(`✓ All ${pass} checks passed`);
  process.exit(0);
} else {
  console.log(`✗ ${fail}/${pass + fail} checks failed:`);
  failures.forEach((f) => console.log(`   - ${f}`));
  process.exit(1);
}
