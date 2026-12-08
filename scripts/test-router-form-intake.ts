export {};
/**
 * Smoke test for the structured-form intake mode of RouterPromptBar.
 *
 * Validates buildBriefFromForm() — the pure function that turns the
 * structured form fields into the brief string sent to /api/router/plan.
 *
 * Run: npx tsx scripts/test-router-form-intake.ts
 */

// Reproduce the helpers as in router-prompt-bar.tsx (browser-only file, can't
// import directly without a React build).

type FormPlatform = 'tiktok' | 'reels' | 'shorts' | 'youtube' | 'instagram-feed';
type FormLength = '15' | '30' | '45' | '60';
type FormFramework = '' | 'PAS' | 'Before/After' | 'Founder story' | 'Us vs Them' | 'Show/Demo' | 'Social proof' | 'Receipts' | 'AIDA';

interface FormState {
  productName: string;
  productUrl: string;
  platform: FormPlatform;
  length: FormLength;
  framework: FormFramework;
  tone: string;
  additionalContext: string;
}

const PLATFORM_META: Record<FormPlatform, { label: string; aspectHint: string }> = {
  tiktok: { label: 'TikTok', aspectHint: '9:16' },
  reels: { label: 'Instagram Reels', aspectHint: '9:16' },
  shorts: { label: 'YouTube Shorts', aspectHint: '9:16' },
  youtube: { label: 'YouTube', aspectHint: '16:9' },
  'instagram-feed': { label: 'Instagram Feed', aspectHint: '1:1 or 9:16' },
};

function buildBriefFromForm(f: FormState): string {
  const lines: string[] = [];
  if (f.framework) lines.push(`${f.framework}:`);
  if (f.productName) lines.push(`Product: ${f.productName}`);
  if (f.productUrl) lines.push(`URL: ${f.productUrl}`);
  const platMeta = PLATFORM_META[f.platform];
  lines.push(`Platform: ${platMeta.label} (${platMeta.aspectHint}, ${f.length}s)`);
  if (f.tone) lines.push(`Tone: ${f.tone}`);
  if (f.additionalContext) {
    lines.push('');
    lines.push('Additional context:');
    lines.push(f.additionalContext);
  }
  return lines.join('\n');
}

function isFormReady(f: FormState): boolean {
  return !!(f.productName.trim() || f.productUrl.trim() || f.additionalContext.trim());
}

const DEFAULT_FORM: FormState = {
  productName: '',
  productUrl: '',
  platform: 'tiktok',
  length: '30',
  framework: '',
  tone: '',
  additionalContext: '',
};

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

console.log('\n[1] buildBriefFromForm — minimal viable form');
const minimal: FormState = {
  ...DEFAULT_FORM,
  productName: 'Acme Bottle',
};
const minBrief = buildBriefFromForm(minimal);
console.log('    →', JSON.stringify(minBrief));
check('product line present', minBrief.includes('Product: Acme Bottle'));
check('default platform = TikTok 9:16', minBrief.includes('TikTok (9:16, 30s)'));
check('no framework prefix when blank',
  !minBrief.startsWith('PAS:') && !minBrief.startsWith('Before/After:'));
check('no tone line when blank', !minBrief.includes('Tone:'));
check('no additional-context block when blank',
  !minBrief.includes('Additional context:'));

console.log('\n[2] buildBriefFromForm — fully populated PAS brief');
const full: FormState = {
  productName: 'Acme Bottle',
  productUrl: 'https://example.com/acme-bottle',
  platform: 'reels',
  length: '30',
  framework: 'PAS',
  tone: 'casual, like a friend who tried it',
  additionalContext: 'My customers keep saying it does not spill in their gym bag.\nUse that hook.',
};
const fullBrief = buildBriefFromForm(full);
console.log('    →');
fullBrief.split('\n').forEach((l) => console.log('       ', l));

check('framework prefix triggers system-prompt rule 14', fullBrief.startsWith('PAS:'));
check('product line present', fullBrief.includes('Product: Acme Bottle'));
check('URL line present (auto-scrape trigger)',
  fullBrief.includes('URL: https://example.com/acme-bottle'));
check('Reels → 9:16 aspect hint',
  fullBrief.includes('Instagram Reels (9:16, 30s)'));
check('tone line present', fullBrief.includes('Tone: casual, like a friend who tried it'));
check('additional-context block preserves multi-line',
  fullBrief.includes('Additional context:') &&
  fullBrief.includes('My customers keep saying') &&
  fullBrief.includes('Use that hook.'));

console.log('\n[3] buildBriefFromForm — platform aspect hints');
const yt = buildBriefFromForm({ ...DEFAULT_FORM, productName: 'X', platform: 'youtube', length: '60' });
check('YouTube → 16:9, 60s', yt.includes('YouTube (16:9, 60s)'));
const ig = buildBriefFromForm({ ...DEFAULT_FORM, productName: 'X', platform: 'instagram-feed', length: '15' });
check('Instagram Feed → 1:1 or 9:16, 15s', ig.includes('Instagram Feed (1:1 or 9:16, 15s)'));
const shorts = buildBriefFromForm({ ...DEFAULT_FORM, productName: 'X', platform: 'shorts', length: '45' });
check('Shorts → 9:16, 45s', shorts.includes('YouTube Shorts (9:16, 45s)'));

console.log('\n[4] isFormReady — submit gating');
check('default form is NOT ready', !isFormReady(DEFAULT_FORM));
check('only productName → ready', isFormReady({ ...DEFAULT_FORM, productName: 'X' }));
check('only URL → ready', isFormReady({ ...DEFAULT_FORM, productUrl: 'https://x.com' }));
check('only context → ready', isFormReady({ ...DEFAULT_FORM, additionalContext: 'some context' }));
check('whitespace-only NOT ready',
  !isFormReady({ ...DEFAULT_FORM, productName: '   ', productUrl: '  ', additionalContext: '\n  ' }));
check('only tone NOT ready (tone alone is too weak)',
  !isFormReady({ ...DEFAULT_FORM, tone: 'casual' }));

console.log('\n[5] All framework values produce valid prefixed briefs');
const frameworks: FormFramework[] = ['PAS', 'Before/After', 'Founder story', 'Us vs Them', 'Show/Demo', 'Social proof', 'Receipts', 'AIDA'];
for (const fw of frameworks) {
  const b = buildBriefFromForm({ ...DEFAULT_FORM, productName: 'X', framework: fw });
  check(`framework "${fw}" → brief starts with "${fw}:"`, b.startsWith(`${fw}:`));
}

console.log('\n──────────────');
if (fail === 0) {
  console.log(`✓ All ${pass} checks passed`);
  process.exit(0);
} else {
  console.log(`✗ ${fail}/${pass + fail} checks failed:`);
  failures.forEach((f) => console.log(`   - ${f}`));
  process.exit(1);
}
