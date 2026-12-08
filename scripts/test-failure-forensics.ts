export {};
/**
 * Smoke test for failure forensics — error classifier + message formatter.
 *
 * Run: npx tsx scripts/test-failure-forensics.ts
 */

import {
  classifyFailure,
  formatFailureMessage,
  type FailureCategory,
} from '../src/lib/router/failure-forensics';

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

function expectCategory(label: string, errorMsg: string, expected: FailureCategory) {
  const d = classifyFailure(errorMsg);
  check(`${label} → ${expected}`, d.category === expected, `got ${d.category}`);
}

console.log('\n[1] Prompt-too-long detection');
expectCategory('Fal: prompt exceeds max length', 'Prompt too long: 412 characters, max 80', 'prompt_too_long');
expectCategory('numeric variant', 'prompt has 412 chars, exceeds maximum length of 80', 'prompt_too_long');
expectCategory('max_prompt_length', 'request rejected: max_prompt_length exceeded', 'prompt_too_long');

console.log('\n[2] Audio constraints');
expectCategory('audio too short', 'Audio reference is too short — must be ≥3s', 'audio_too_short');
expectCategory('< 3s explicit', 'voice clone needs minimum 3 seconds of audio', 'audio_too_short');
expectCategory('audio too long', 'Audio exceeds 15s cap', 'audio_too_long');
expectCategory('> 15s phrasing', 'audio total > 15 s for Omni', 'audio_too_long');
expectCategory('audio invalid format', 'Audio codec not supported', 'audio_invalid');

console.log('\n[3] Image constraints');
expectCategory('image size', 'Image too large — exceeds size limit', 'image_too_large');
expectCategory('file too big', 'file too big: max file size 8MB', 'image_too_large');
expectCategory('image inaccessible 404', 'Reference image not accessible (404)', 'image_inaccessible');
expectCategory('cannot fetch', 'cannot fetch reference image url', 'image_inaccessible');

console.log('\n[4] Aspect / duration mismatches');
expectCategory('aspect 21:9 unsupported on Kling',
  'Unsupported aspect_ratio: 21:9 for kling-pro', 'aspect_ratio_unsupported');
expectCategory('duration not allowed',
  'duration must be 5, 10 or 15 for kling-pro', 'duration_unsupported');

console.log('\n[5] Model capability');
expectCategory('voice id invalid', 'voice_id not found for this account', 'invalid_voice_id');
expectCategory('audio not supported', 'model does not support generate_audio', 'model_capability_mismatch');

console.log('\n[6] Auth / quota / rate');
expectCategory('missing api key', 'Unauthorized — missing API key (401)', 'missing_api_key');
expectCategory('rate limited', 'Too many requests (429), rate limited', 'rate_limited');
expectCategory('quota exceeded', 'Insufficient credits — payment required (402)', 'quota_exceeded');

console.log('\n[7] Safety / timeout / network');
expectCategory('safety filter', 'Prompt rejected by content policy', 'safety_rejected');
expectCategory('NSFW flagged', 'image flagged by moderation system', 'safety_rejected');
expectCategory('504 timeout', 'Generation timed out after 600s (504)', 'timeout');
expectCategory('network error', 'fetch failed: ECONNREFUSED', 'network_error');

console.log('\n[8] Word-count overrun');
expectCategory('wps overrun', 'dialog exceeds 2.5 wps budget for 8s', 'word_count_overrun');

console.log('\n[9] Unknown fallback');
const unk = classifyFailure('something completely random and unrecognized broke 500');
check('unknown classified as unknown', unk.category === 'unknown');
check('unknown is retryable', unk.retryable === true);
check('unknown has problem text', unk.problem.length > 0);
check('unknown has suggestion', unk.suggestion.length > 0);

console.log('\n[10] Severity tagging');
const fatal = classifyFailure('insufficient credits — payment required');
check('quota → fatal severity', fatal.severity === 'fatal');
const transient = classifyFailure('Rate limited 429');
check('rate-limit → transient severity', transient.severity === 'transient');
check('rate-limit → retryable', transient.retryable === true);
const recoverable = classifyFailure('Audio reference too short');
check('audio-short → recoverable severity', recoverable.severity === 'recoverable');
check('audio-short → not retryable (need different file)', recoverable.retryable === false);

console.log('\n[11] Fix prompts (one-click refinements)');
const longPrompt = classifyFailure('prompt too long: 412 chars, max 80', { nodeType: 'video_generation', nodeLabel: 'Hook' });
check('video_generation prompt-too-long has fixPrompt', !!longPrompt.fixPrompt);
check('fixPrompt names the node label', longPrompt.fixPrompt!.includes('"Hook"'));
check('fixPrompt mentions 30 words / 80 words target',
  longPrompt.fixPrompt!.includes('30') && longPrompt.fixPrompt!.includes('80'));

const audioShort = classifyFailure('audio too short', { nodeType: 'video_generation', nodeLabel: 'Hook' });
check('audio-short has NO fixPrompt (file-side fix)', !audioShort.fixPrompt);

const aspect = classifyFailure('Unsupported aspect_ratio: 21:9', { nodeType: 'video_generation', nodeLabel: 'Hook' });
check('aspect-mismatch fixPrompt mentions 9:16', aspect.fixPrompt!.includes('9:16'));

console.log('\n[12] formatFailureMessage rendering');
const d = classifyFailure('prompt too long: 412 chars, max 80', { nodeType: 'video_generation', nodeLabel: 'Hook' });
const msg = formatFailureMessage({
  diagnosis: d,
  rawError: 'Prompt too long: 412 characters, max 80',
  nodeLabel: 'Hook',
});
check('starts with severity icon', /^[⛔🔄⚠]/.test(msg));
check('node label in heading', msg.includes('**Hook failed**'));
check('Try this section present', msg.includes('Try this'));
check('fixPrompt rendered as quoted block when present', msg.includes('Apply fix'));
check('raw error in <details>', msg.includes('<details>') && msg.includes('Prompt too long'));

const transient2 = classifyFailure('rate limited 429', { nodeLabel: 'Hook' });
const msgT = formatFailureMessage({ diagnosis: transient2, rawError: '429', nodeLabel: 'Hook' });
check('retryable case mentions transient hiccup hint', msgT.includes('transient'));

console.log('\n──────────────');
if (fail === 0) {
  console.log(`✓ All ${pass} checks passed`);
  process.exit(0);
} else {
  console.log(`✗ ${fail}/${pass + fail} checks failed:`);
  failures.forEach((f) => console.log(`   - ${f}`));
  process.exit(1);
}
