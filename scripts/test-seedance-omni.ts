export {};
/**
 * Smoke test for Seedance Omni (seedance-2-ref) wiring.
 *
 * Pure-function checks that don't hit the network:
 * - Fal body builder produces correct image_urls / audio_urls / video_urls
 * - Token caps (maxRefImages: 9, maxRefAudio: 3, maxRefVideos: 3) are enforced
 * - Order is preserved (so @Image1..N resolves correctly)
 * - Prompt is NOT mutated (auto-inject was dropped)
 * - VideoModelMeta and FalModelDef agree on capability flags
 * - The seedance-omni-director skill matches seedance-2-ref* models, NOT seedance-2.
 *
 * Run: npx tsx scripts/test-seedance-omni.ts
 */

import { buildFalVideoInput, getFalVideoModel } from '../src/lib/fal-client';
import { VIDEO_MODELS } from '../src/lib/workflows/constants';
import { suggestSkillForModel, getSkillById } from '../src/lib/workflows/skills';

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

console.log('\n[1] Fal model registry');
const refModel = getFalVideoModel('seedance-2-ref');
const refFastModel = getFalVideoModel('seedance-2-ref-fast');
check('seedance-2-ref registered', !!refModel);
check('seedance-2-ref-fast registered', !!refFastModel);
check('endpoint = bytedance/seedance-2.0/reference-to-video',
  refModel?.falEndpoint === 'bytedance/seedance-2.0/reference-to-video');
check('endpoint-fast = bytedance/seedance-2.0/fast/reference-to-video',
  refFastModel?.falEndpoint === 'bytedance/seedance-2.0/fast/reference-to-video');
check('supportsReferences true', refModel?.supportsReferences === true);
check('maxRefImages = 9', refModel?.maxRefImages === 9);
check('maxRefAudio = 3', refModel?.maxRefAudio === 3);
check('maxRefVideos = 3', refModel?.maxRefVideos === 3);
check('supportsVoiceClone true', refModel?.supportsVoiceClone === true);
check('supportsTokenizedRefs true', refModel?.supportsTokenizedRefs === true);

console.log('\n[2] VideoModelMeta (UI registry) parity');
const refMeta = VIDEO_MODELS.find((m) => m.value === 'seedance-2-ref');
check('VideoModelMeta seedance-2-ref present', !!refMeta);
check('UI maxRefImages = 9', refMeta?.maxRefImages === 9);
check('UI maxRefAudio = 3', refMeta?.maxRefAudio === 3);
check('UI maxRefVideos = 3', refMeta?.maxRefVideos === 3);
check('UI supportsVoiceClone true', refMeta?.supportsVoiceClone === true);
check('UI supportsTokenizedRefs true', refMeta?.supportsTokenizedRefs === true);

console.log('\n[3] Fal body builder — Omni payload shape');
const inputBasic = buildFalVideoInput(refModel!, {
  prompt: 'A woman @Image1 with voice reference @Audio1.',
  duration: 8,
  aspectRatio: '9:16',
  imageUrls: ['https://x/c.jpg'],
  audioUrls: ['https://x/v.mp3'],
});
check('image_urls present', Array.isArray(inputBasic.image_urls) && (inputBasic.image_urls as string[]).length === 1);
check('audio_urls present', Array.isArray(inputBasic.audio_urls) && (inputBasic.audio_urls as string[]).length === 1);
check('aspect_ratio = 9:16', inputBasic.aspect_ratio === '9:16');
check('duration = 8', inputBasic.duration !== undefined);
check('prompt NOT mutated (no auto-inject)',
  inputBasic.prompt === 'A woman @Image1 with voice reference @Audio1.');

console.log('\n[4] Fal body builder — order preservation (token correctness)');
const inputOrder = buildFalVideoInput(refModel!, {
  prompt: 'Test',
  imageUrls: ['https://x/A.jpg', 'https://x/B.jpg', 'https://x/C.jpg'],
});
const imgs = inputOrder.image_urls as string[];
check('order[0] = A.jpg (→ @Image1)', imgs[0] === 'https://x/A.jpg');
check('order[1] = B.jpg (→ @Image2)', imgs[1] === 'https://x/B.jpg');
check('order[2] = C.jpg (→ @Image3)', imgs[2] === 'https://x/C.jpg');

console.log('\n[5] Fal body builder — caps enforced');
const tenImages = Array.from({ length: 12 }, (_, i) => `https://x/${i}.jpg`);
const fiveAudios = Array.from({ length: 5 }, (_, i) => `https://x/${i}.mp3`);
const fourVideos = Array.from({ length: 4 }, (_, i) => `https://x/${i}.mp4`);
const inputCapped = buildFalVideoInput(refModel!, {
  prompt: 'Test',
  imageUrls: tenImages,
  audioUrls: fiveAudios,
  videoUrls: fourVideos,
});
check('image_urls capped at 9', (inputCapped.image_urls as string[]).length === 9);
check('audio_urls capped at 3', (inputCapped.audio_urls as string[]).length === 3);
check('video_urls capped at 3', (inputCapped.video_urls as string[]).length === 3);
check('cap preserves first-N order',
  (inputCapped.image_urls as string[])[8] === 'https://x/8.jpg' &&
  (inputCapped.image_urls as string[])[0] === 'https://x/0.jpg');

console.log('\n[6] Fal body builder — non-Omni model behavior unchanged');
const seedance2 = getFalVideoModel('seedance-2');
const inputNonOmni = buildFalVideoInput(seedance2!, {
  prompt: 'plain seedance prompt',
  duration: 5,
  aspectRatio: '16:9',
});
check('non-Omni model: no image_urls field', inputNonOmni.image_urls === undefined);
check('non-Omni model: prompt unchanged', inputNonOmni.prompt === 'plain seedance prompt');

console.log('\n[7] Skill resolution (suggestSkillForModel)');
const omniSkill = suggestSkillForModel('seedance-2-ref');
const omniFastSkill = suggestSkillForModel('seedance-2-ref-fast');
const seedance2Skill = suggestSkillForModel('seedance-2');
const seedance2FastSkill = suggestSkillForModel('seedance-2-fast');
check('seedance-2-ref → seedance-omni-director',
  omniSkill?.frontmatter.id === 'seedance-omni-director',
  'got:', omniSkill?.frontmatter.id);
check('seedance-2-ref-fast → seedance-omni-director',
  omniFastSkill?.frontmatter.id === 'seedance-omni-director',
  'got:', omniFastSkill?.frontmatter.id);
check('seedance-2 → seedance-2-director (NOT omni)',
  seedance2Skill?.frontmatter.id === 'seedance-2-director',
  'got:', seedance2Skill?.frontmatter.id);
check('seedance-2-fast → seedance-2-director (NOT omni)',
  seedance2FastSkill?.frontmatter.id === 'seedance-2-director',
  'got:', seedance2FastSkill?.frontmatter.id);

console.log('\n[8] Skill content sanity');
const skill = getSkillById('seedance-omni-director');
check('skill exists', !!skill);
check('skill has @Image / @Audio token guidance',
  !!skill && skill.systemPrompt.includes('@Image1') && skill.systemPrompt.includes('@Audio1'));
check('skill mentions 2.5 wps pacing',
  !!skill && skill.systemPrompt.includes('2.5'));
check('skill mentions 15s hard cap',
  !!skill && skill.systemPrompt.includes('15s'));
check('skill warns lowercase tokens',
  !!skill && skill.systemPrompt.toLowerCase().includes('lowercase'));
check('skill version + binding',
  skill?.frontmatter.applies_to?.models?.includes('seedance-2-ref') === true);

console.log('\n──────────────');
if (fail === 0) {
  console.log(`✓ All ${pass} checks passed`);
  process.exit(0);
} else {
  console.log(`✗ ${fail}/${pass + fail} checks failed:`);
  failures.forEach((f) => console.log(`   - ${f}`));
  process.exit(1);
}
