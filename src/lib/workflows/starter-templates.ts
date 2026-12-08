/**
 * Starter templates for the /templates library (Personal, Ecommerce, SaaS).
 *
 * Every product named here is fictional. Each template only uses node types in
 * NODE_CATALOG, models the API routes accept, and provider keys that can be
 * saved in Settings > API Keys. scripts/test-templates.ts checks all of that.
 */

import type { JsonTemplate, TemplateFolderSlug } from './json-templates';

// ─── Builders ────────────────────────────────────────────────

interface TNode {
  id: string;
  type: string;
  position: { x: number; y: number };
  data: { label: string; config: Record<string, unknown>; isConfigured: boolean };
  style?: Record<string, unknown>;
}

interface TEdge {
  id: string;
  type: 'default';
  source: string;
  target: string;
  sourceHandle: string;
  targetHandle: string;
}

function n(id: string, type: string, label: string, config: Record<string, unknown>, x: number, y: number): TNode {
  const node: TNode = { id, type, position: { x, y }, data: { label, config, isConfigured: true } };
  if (type === 'text_note') node.style = { width: 360, height: 300 };
  return node;
}

function e(source: string, target: string, targetHandle: string, sourceHandle = 'circle-handle'): TEdge {
  return {
    id: `e-${source}-${target}-${targetHandle}${sourceHandle === 'circle-handle' ? '' : `-${sourceHandle}`}`,
    type: 'default',
    source,
    target,
    sourceHandle,
    targetHandle,
  };
}

function template(
  meta: { id: string; name: string; description: string; folder: TemplateFolderSlug; chain: string[] },
  nodes: TNode[],
  edges: TEdge[],
): JsonTemplate {
  return {
    ...meta,
    status: 'available',
    nodeCount: nodes.length,
    json: JSON.stringify({ nodes, edges }),
  };
}

// ─── Shared node configs ─────────────────────────────────────

const RUNNER = { mode: 'manual', maxIterations: 1, retryOnFailure: false, maxRetries: 2, timeout: 600 };
const ACTOR = { mediaItems: [], selectionMode: 'round_robin', currentIndex: 0 };
const LLM_BASE = { provider: 'anthropic', model: 'claude-sonnet-4-6', temperature: 0.8, maxTokens: 1000 };
const VOICE = {
  provider: 'elevenlabs',
  voiceId: '21m00Tcm4TlvDq8ikWAM',
  voiceName: 'Rachel',
  textSource: 'input',
  textTemplate: '',
  textFromInput: true,
  stability: 0.5,
  similarityBoost: 0.75,
};
const FABRIC = { model: 'fabric-1.0', resolution: '720p' };
const EXPORT_VIDEO = { destination: 'library', format: 'mp4', quality: 'high', fileNameTemplate: 'workflow-{{date}}-{{index}}' };

const SPOKEN_ONLY = `Return the spoken words only. The text goes straight to a text-to-speech voice, so leave out labels, stage directions, timestamps, emojis, hashtags and quotation marks.`;

const UGC_WRITER_SYSTEM = `You write scripts for talking-head video ads filmed on a phone. One person speaks straight to camera, the way a real customer would tell a friend about something that worked for them.

Rules:
- Use only facts from the product brief in the connected data. Do not invent claims, numbers, prices or reviews.
- Plain spoken language. Short sentences. Contractions are fine.
- ${SPOKEN_ONLY}`;

// ─── Longform UGC Pipeline (Personal) ────────────────────────

const LONGFORM_BRIEF = `PRODUCT BRIEF (example, replace with your own)

Product: Hearth Ceramic Pan, a 28 cm non-stick frying pan (fictional)
Who it is for: home cooks who are tired of pans that lose their coating
Main benefit: eggs slide off with no oil, and it cleans with a quick wipe
Details: oven safe to 230 C, works on induction, 2-year warranty
Offer: free shipping this week
Call to action: tap the link to get yours`;

const longform = template(
  {
    id: 'longform-ugc-pipeline',
    name: 'Longform UGC Pipeline',
    description:
      'A 45 to 60 second talking video from one photo. The Script Writer reads your product brief, the voice reads the script, and Fabric 1.0 makes the person in the photo say it.',
    folder: 'personal',
    chain: ['Brief', 'Script', 'Voice', 'Lipsync', 'Export'],
  },
  [
    n('runner-ugc-1', 'runner', 'Runner', RUNNER, 0, 200),
    n('brief-ugc-1', 'text_note', 'Product Brief', { content: LONGFORM_BRIEF, fontSize: 'sm', color: 'yellow' }, 0, 360),
    n('media-ugc-1', 'media', 'Actor Image', ACTOR, 600, 0),
    n(
      'llm-ugc-1',
      'llm',
      'Script Writer',
      {
        ...LLM_BASE,
        systemPrompt: UGC_WRITER_SYSTEM,
        userPrompt: `Write a 45 to 60 second script (about 120 to 150 words) for the product in the brief.

1. Open with a hook in the first sentence: a relatable problem or a surprising result, under 12 words.
2. Tell a short personal story: what was annoying before, what changed after using the product.
3. Mention two or three concrete details from the brief.
4. End with the offer and the call to action from the brief.

Output the script only.`,
        promptFromInput: false,
      },
      400,
      240,
    ),
    n('audio-ugc-1', 'audio_generation', 'Voice / TTS', VOICE, 800, 240),
    n('lipsync-ugc-1', 'lipsync', 'Fabric 1.0', FABRIC, 1100, 120),
    n('export-ugc-1', 'export', 'Export', EXPORT_VIDEO, 1400, 120),
  ],
  [
    e('runner-ugc-1', 'llm-ugc-1', 'text_prompt'),
    e('brief-ugc-1', 'llm-ugc-1', 'text_prompt'),
    e('llm-ugc-1', 'audio-ugc-1', 'text_input'),
    e('media-ugc-1', 'lipsync-ugc-1', 'video'),
    e('audio-ugc-1', 'lipsync-ugc-1', 'audio'),
    e('lipsync-ugc-1', 'export-ugc-1', 'content'),
  ],
);

// ─── Talking Head UGC Ad (Personal) ──────────────────────────

const GLOWY_BRIEF = `PRODUCT BRIEF (example, replace with your own)

Product: Glowy Skin Serum, a lightweight vitamin C face serum (fictional)
Who it is for: people in their 20s and 30s with dull or uneven-looking skin
Main benefit: brighter-looking skin after about two weeks of daily use
Proof point: absorbs in under a minute and does not feel sticky under makeup
Offer: 20% off the first bottle
Call to action: tap the link to try it`;

const talkingHead = template(
  {
    id: 'talking-head-ugc-ad',
    name: 'Talking Head UGC Ad: image to lipsync',
    description:
      'A 20 to 25 second phone-style ad from one actor photo: product brief, script, voice, lipsync, export. Want captions? Add a Mirage node in Captions mode between Lipsync and Export and pick a style.',
    folder: 'personal',
    chain: ['Image', 'Script', 'Voice', 'Lipsync', 'Export'],
  },
  [
    n('runner-th', 'runner', 'Runner', RUNNER, 0, 200),
    n('brief-th', 'text_note', 'Product Brief', { content: GLOWY_BRIEF, fontSize: 'sm', color: 'yellow' }, 0, 360),
    n('actor-th', 'media', 'Actor Image', ACTOR, 700, 0),
    n(
      'script-th',
      'llm',
      'Script Writer',
      {
        ...LLM_BASE,
        maxTokens: 600,
        systemPrompt: UGC_WRITER_SYSTEM,
        userPrompt: `Write a 20 to 25 second script (about 55 to 65 words) for the product in the brief.

1. Hook (first sentence): a relatable problem or a surprising result, under 12 words.
2. Two or three sentences on what changed after using it, with one concrete detail from the brief.
3. Close with the offer and the call to action from the brief.

Output the script only.`,
        promptFromInput: false,
      },
      400,
      240,
    ),
    n('voice-th', 'audio_generation', 'Voice', VOICE, 800, 240),
    n('lipsync-th', 'lipsync', 'Lipsync (Fabric 1.0)', FABRIC, 1100, 120),
    n('export-th', 'export', 'Export', EXPORT_VIDEO, 1400, 120),
  ],
  [
    e('runner-th', 'script-th', 'text_prompt'),
    e('brief-th', 'script-th', 'text_prompt'),
    e('script-th', 'voice-th', 'text_input'),
    e('actor-th', 'lipsync-th', 'video'),
    e('voice-th', 'lipsync-th', 'audio'),
    e('lipsync-th', 'export-th', 'content'),
  ],
);

// ─── Product Showcase: 3 shot b-roll (Ecommerce) ─────────────

const NIMBUS_BRIEF = `PRODUCT BRIEF (example, replace with your own)

Product: Nimbus Running Shoe, a lightweight daily trainer (fictional)
Look: white knit upper, soft grey foam sole, small orange heel tab
Feeling to get across: light, springy, ready for an early morning run
Setting ideas: city pavement at sunrise, a wooden bench, a gym floor
Avoid: other brand logos, text on screen, people's faces`;

const SHOT_FALLBACKS = [
  'Slow push-in on the product resting on a wooden bench in soft morning light, shallow depth of field, gentle camera movement, vertical 9:16.',
  'Smooth orbit around the product on a clean surface, light catching the texture and details, calm and steady, vertical 9:16.',
  'Close-up of the product in use in a natural setting, slight handheld feel, warm daylight, vertical 9:16.',
];

const showcaseVideo = (i: number) =>
  n(
    `video-ps-${i}`,
    'video_generation',
    `Shot ${i}`,
    {
      model: 'seedance-2-i2v-fast',
      prompt: SHOT_FALLBACKS[i - 1],
      promptFromInput: true,
      duration: 5,
      aspectRatio: '9:16',
      sourceType: 'image_to_video',
      generateAudio: false,
    },
    1000,
    (i - 1) * 240,
  );

const productShowcase = template(
  {
    id: 'product-showcase-3-shot',
    name: 'Product Showcase: 3 shot b-roll',
    description:
      'Turn one product photo into a 15 second b-roll clip. A shot planner looks at the photo and brief, writes three camera moves, each becomes a 5 second image-to-video shot, and the shots are merged in order.',
    folder: 'ecommerce',
    chain: ['Image', 'Shot Plan', 'Video x3', 'Merge', 'Export'],
  },
  [
    n('runner-ps', 'runner', 'Runner', RUNNER, 0, 200),
    n('brief-ps', 'text_note', 'Product Brief', { content: NIMBUS_BRIEF, fontSize: 'sm', color: 'green' }, 0, 360),
    n('product-ps', 'media', 'Product Image', ACTOR, 0, 0),
    n(
      'planner-ps',
      'llm',
      'Shot Planner',
      {
        ...LLM_BASE,
        temperature: 0.7,
        maxTokens: 800,
        imageFromInput: true,
        systemPrompt: `You plan short product b-roll for vertical social ads. You look at the product photo and the product brief in the connected data.

Write prompts for an image-to-video model. The model starts from the product photo, so describe camera movement, light and setting, not what the product looks like from scratch. Keep the product the hero of every shot. No people's faces, no text on screen, no logos other than the product's own.`,
        userPrompt: `Write exactly three shot prompts, one per paragraph, each 25 to 40 words, for 5 second vertical (9:16) shots:

Shot 1: an establishing shot that shows the whole product.
Shot 2: a detail shot that shows texture or a feature from the brief.
Shot 3: the product in a real setting from the brief.

Output the three paragraphs only, no numbering or headings.`,
        promptFromInput: false,
      },
      400,
      200,
    ),
    n(
      'split-ps',
      'text_splitter',
      'Split Into Shots',
      {
        instruction: 'Each segment is one shot prompt. Keep the wording exactly as written.',
        splitCount: 3,
        provider: 'anthropic',
        model: 'claude-sonnet-4-6',
      },
      700,
      200,
    ),
    showcaseVideo(1),
    showcaseVideo(2),
    showcaseVideo(3),
    n('merge-ps', 'assembly', 'Merge Shots', { resolution: 'portrait_16_9', manualVideoUrls: [] }, 1300, 240),
    n('export-ps', 'export', 'Export', EXPORT_VIDEO, 1600, 240),
  ],
  [
    e('runner-ps', 'planner-ps', 'text_prompt'),
    e('brief-ps', 'planner-ps', 'text_prompt'),
    e('product-ps', 'planner-ps', 'image_input'),
    e('planner-ps', 'split-ps', 'text_input'),
    ...[1, 2, 3].flatMap((i) => [
      e('product-ps', `video-ps-${i}`, 'source_media'),
      e('split-ps', `video-ps-${i}`, 'text_prompt', `output_${i}`),
    ]),
    // Assembly merges in edge order: shot 1, 2, 3.
    e('video-ps-1', 'merge-ps', 'video'),
    e('video-ps-2', 'merge-ps', 'video'),
    e('video-ps-3', 'merge-ps', 'video'),
    e('merge-ps', 'export-ps', 'content'),
  ],
);

// ─── Hook Tester: 5 hooks, one body (Ecommerce) ──────────────

const PILLOW_BRIEF = `PRODUCT BRIEF (example, replace with your own)

Product: Pillowtop Sleep Mask, a contoured silk sleep mask (fictional)
Who it is for: light sleepers, shift workers, people who travel
Main benefit: full blackout without pressing on the eyes
Details: adjustable strap, washable cover, comes with foam earplugs
Offer: buy one, get the travel pouch free
Call to action: tap the link to grab one`;

const HOOK_COUNT = 5;
const hookIds = Array.from({ length: HOOK_COUNT }, (_, i) => i + 1);

const hookTester = template(
  {
    id: 'hook-tester-5-hooks',
    name: 'Hook Tester: 5 hooks, one body',
    description:
      'Test five openings on the same ad. One script node writes five hooks, another writes the body once. Each hook gets its own voice and lipsync clip, then is merged in front of the shared body clip, giving five finished ads to compare.',
    folder: 'ecommerce',
    chain: ['Hooks x5 + Body', 'Voice x6', 'Lipsync x6', 'Merge x5', 'Export x5'],
  },
  [
    n('runner-ht', 'runner', 'Runner', RUNNER, 0, 400),
    n('brief-ht', 'text_note', 'Product Brief', { content: PILLOW_BRIEF, fontSize: 'sm', color: 'pink' }, 0, 560),
    n('actor-ht', 'media', 'Actor Image', ACTOR, 900, -200),
    n(
      'hooks-ht',
      'llm',
      'Hook Writer',
      {
        ...LLM_BASE,
        temperature: 0.9,
        maxTokens: 600,
        systemPrompt: UGC_WRITER_SYSTEM,
        userPrompt: `Write ${HOOK_COUNT} different opening lines (hooks) for a talking-head ad about the product in the brief. Each hook is one sentence of 6 to 14 words and must work in front of the same body.

Use a different angle for each:
1. a problem the viewer has
2. a surprising result
3. a question
4. a mistake people make
5. a quick personal confession

Output the ${HOOK_COUNT} hooks only, one per line, no numbering.`,
        promptFromInput: false,
      },
      300,
      200,
    ),
    n(
      'split-ht',
      'text_splitter',
      'Split Hooks',
      {
        instruction: 'Each segment is one hook line. Keep the wording exactly as written.',
        splitCount: HOOK_COUNT,
        provider: 'anthropic',
        model: 'claude-sonnet-4-6',
      },
      600,
      200,
    ),
    n(
      'body-ht',
      'llm',
      'Body Writer',
      {
        ...LLM_BASE,
        maxTokens: 600,
        systemPrompt: UGC_WRITER_SYSTEM,
        userPrompt: `Write the body of a talking-head ad for the product in the brief, about 15 seconds (35 to 45 words).

A separate hook plays right before this, so do not open with a hook, a greeting or the product name. Start mid-thought, as if continuing ("So I tried..." or "Turns out..."). Give one or two concrete details from the brief, then end with the offer and the call to action.

Output the body only.`,
        promptFromInput: false,
      },
      300,
      620,
    ),
    ...hookIds.map((i) => n(`voice-ht-${i}`, 'audio_generation', `Voice Hook ${i}`, VOICE, 900, (i - 1) * 160)),
    n('voice-ht-body', 'audio_generation', 'Voice Body', VOICE, 900, 860),
    ...hookIds.map((i) => n(`lipsync-ht-${i}`, 'lipsync', `Lipsync Hook ${i}`, FABRIC, 1200, (i - 1) * 160)),
    n('lipsync-ht-body', 'lipsync', 'Lipsync Body', FABRIC, 1200, 860),
    ...hookIds.map((i) =>
      n(`merge-ht-${i}`, 'assembly', `Ad ${i}: Hook ${i} + Body`, { resolution: 'portrait_16_9', manualVideoUrls: [] }, 1500, (i - 1) * 160),
    ),
    ...hookIds.map((i) => n(`export-ht-${i}`, 'export', `Export Ad ${i}`, EXPORT_VIDEO, 1800, (i - 1) * 160)),
  ],
  [
    e('runner-ht', 'hooks-ht', 'text_prompt'),
    e('runner-ht', 'body-ht', 'text_prompt'),
    e('brief-ht', 'hooks-ht', 'text_prompt'),
    e('brief-ht', 'body-ht', 'text_prompt'),
    e('hooks-ht', 'split-ht', 'text_input'),
    ...hookIds.map((i) => e('split-ht', `voice-ht-${i}`, 'text_input', `output_${i}`)),
    e('body-ht', 'voice-ht-body', 'text_input'),
    ...hookIds.flatMap((i) => [e('actor-ht', `lipsync-ht-${i}`, 'video'), e(`voice-ht-${i}`, `lipsync-ht-${i}`, 'audio')]),
    e('actor-ht', 'lipsync-ht-body', 'video'),
    e('voice-ht-body', 'lipsync-ht-body', 'audio'),
    // Assembly merges in edge order: hook clip first, then the shared body.
    ...hookIds.flatMap((i) => [e(`lipsync-ht-${i}`, `merge-ht-${i}`, 'video'), e('lipsync-ht-body', `merge-ht-${i}`, 'video')]),
    ...hookIds.map((i) => e(`merge-ht-${i}`, `export-ht-${i}`, 'content')),
  ],
);

// ─── Founder Story Ad (SaaS) ─────────────────────────────────

const FOUNDER_NOTES = `FOUNDER NOTES (example, replace with your own)

Product: Sprout Budget, a budgeting app for freelancers (fictional)
Founder: Maya, a former freelance designer
The problem she had: irregular income made it hard to know what she could spend each month
What she tried: spreadsheets and two general budgeting apps, none handled uneven pay
What she built: an app that averages past income and sets a safe monthly spend
What it means for the viewer: fewer surprise tax bills, calmer months
Offer: 30-day free trial
Call to action: tap the link to start the trial`;

const founderStory = template(
  {
    id: 'founder-story-ad',
    name: 'Founder Story Ad',
    description:
      'A 30 second talking-head ad where the founder explains why the product exists. The Scriptwriter is locked to the Founder Story framework, a second step keeps only the spoken lines, then voice and lipsync turn the founder photo into the ad.',
    folder: 'saas',
    chain: ['Notes', 'Founder Story', 'Lines', 'Voice', 'Lipsync', 'Export'],
  },
  [
    n('runner-fs', 'runner', 'Runner', RUNNER, 0, 200),
    n('notes-fs', 'text_note', 'Founder Notes', { content: FOUNDER_NOTES, fontSize: 'sm', color: 'blue' }, 0, 360),
    n('photo-fs', 'media', 'Founder Photo', ACTOR, 1000, 0),
    n(
      'script-fs',
      'llm',
      'Scriptwriter · FOUNDER_STORY',
      {
        ...LLM_BASE,
        temperature: 0.7,
        maxTokens: 3000,
        skillId: 'ad-script-architect',
        systemPrompt: `LOCK the framework to FOUNDER_STORY. Do not pick a different framework even if the notes drift.

The founder speaks to camera in first person. Ground the story in the founder notes in the connected data: the personal problem, what they tried, what they built, what it means for the viewer. Do not invent numbers, awards or customer quotes.`,
        userPrompt: `Write a FOUNDER_STORY ad script for a 30 second talking-head video (about 75 words spoken). Emit the complete ad-script-architect JSON spec.`,
        promptFromInput: false,
      },
      350,
      240,
    ),
    n(
      'lines-fs',
      'llm',
      'Spoken Lines',
      {
        ...LLM_BASE,
        temperature: 0.2,
        maxTokens: 600,
        systemPrompt: `You receive an ad script as JSON with "hooks", "body" and "cta". Join hooks[0], then body, then cta into one script the founder reads out loud. Keep the wording. ${SPOKEN_ONLY}`,
        userPrompt: '',
        promptFromInput: true,
      },
      650,
      240,
    ),
    n('voice-fs', 'audio_generation', 'Founder Voice', VOICE, 900, 240),
    n('lipsync-fs', 'lipsync', 'Lipsync (Fabric 1.0)', FABRIC, 1200, 120),
    n('export-fs', 'export', 'Export', EXPORT_VIDEO, 1500, 120),
  ],
  [
    e('runner-fs', 'script-fs', 'text_prompt'),
    e('notes-fs', 'script-fs', 'text_prompt'),
    e('script-fs', 'lines-fs', 'text_prompt'),
    e('lines-fs', 'voice-fs', 'text_input'),
    e('photo-fs', 'lipsync-fs', 'video'),
    e('voice-fs', 'lipsync-fs', 'audio'),
    e('lipsync-fs', 'export-fs', 'content'),
  ],
);

export const STARTER_TEMPLATES: JsonTemplate[] = [longform, talkingHead, productShowcase, hookTester, founderStory];
