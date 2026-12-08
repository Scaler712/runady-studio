/**
 * Ad-script framework templates.
 *
 * One per script shape in the ad-script-architect skill. The shapes are
 * generic, widely taught copywriting structures (PAS, AIDA, before/after,
 * testimonial, demo, comparison and so on).
 * Each drops a 6-node canvas skeleton the user can immediately run:
 *   runner → brand-research note → Scriptwriter LLM (ad-script-architect)
 *          → Scene LLM → video-generation (native audio) → export
 *
 * The Scriptwriter LLM has `skillId: "ad-script-architect"` AND a framework
 * directive in `userPrompt`. The architect still picks beats/hooks/body; the
 * framework is just locked in.
 */

import type { JsonTemplate } from './json-templates';

export type AdFramework =
  | 'PAS'
  | 'AIDA'
  | 'BEFORE_AFTER'
  | 'SOCIAL_PROOF'
  | 'FOUNDER_STORY'
  | 'DEMO'
  | 'COMPARISON'
  | 'RECEIPTS'
  | 'RAW_UGC'
  | 'CURIOSITY'
  | 'FREE_OFFER'
  | 'LISTICLE';

export interface FrameworkTemplateDef {
  id: string;
  name: string;
  description: string;
  framework: AdFramework;
  funnel: 'TOF' | 'MOF' | 'BOF';
  bestFor: string;
}

export const FRAMEWORKS: FrameworkTemplateDef[] = [
  {
    id: 'framework-pas',
    name: 'Framework · PAS (Problem, Agitate, Solve)',
    description:
      'Name a problem, show what it costs the viewer, then introduce the product as the fix with one proof moment. Funnel: TOF/MOF.',
    framework: 'PAS',
    funnel: 'TOF',
    bestFor: 'Most products with a clear, everyday pain',
  },
  {
    id: 'framework-aida',
    name: 'Framework · AIDA (Attention, Interest, Desire, Action)',
    description:
      'Classic four-step sales structure: grab attention, build interest with a fact or detail, make the viewer want the outcome, then ask for the action. Funnel: TOF/MOF.',
    framework: 'AIDA',
    funnel: 'MOF',
    bestFor: 'General-purpose product ads, launches',
  },
  {
    id: 'framework-before-after',
    name: 'Framework · Before / After',
    description:
      'Show life before the product, the switch, and life after. The contrast does the selling. Funnel: TOF/MOF.',
    framework: 'BEFORE_AFTER',
    funnel: 'TOF',
    bestFor: 'Skincare, fitness, cleaning, home and organisation',
  },
  {
    id: 'framework-social-proof',
    name: 'Framework · Social Proof (Testimonial)',
    description:
      'Lead with how many people already use it, stack a few short customer reactions, close by inviting the viewer to join. Funnel: MOF/BOF.',
    framework: 'SOCIAL_PROOF',
    funnel: 'MOF',
    bestFor: 'Products with many reviews or a loyal customer base',
  },
  {
    id: 'framework-founder-story',
    name: 'Framework · Founder Story',
    description:
      'The person who made it explains why: the personal problem, what they tried, what they built, and what it means for the viewer. Funnel: TOF.',
    framework: 'FOUNDER_STORY',
    funnel: 'TOF',
    bestFor: 'New brands, small teams, mission-driven products',
  },
  {
    id: 'framework-demo',
    name: 'Framework · Product Demo',
    description:
      'Show the product working, result first, then how it gets there. Minimal talking, captions readable with sound off. Funnel: TOF/MOF.',
    framework: 'DEMO',
    funnel: 'TOF',
    bestFor: 'Gadgets, kitchen tools, beauty, anything visual',
  },
  {
    id: 'framework-comparison',
    name: 'Framework · Comparison (Us vs. the Usual Way)',
    description:
      'Put the common alternative next to the product and show the difference on the things buyers care about. No competitor names. Funnel: MOF.',
    framework: 'COMPARISON',
    funnel: 'MOF',
    bestFor: 'Crowded categories where buyers compare options',
  },
  {
    id: 'framework-receipts',
    name: 'Framework · Receipts (Evidence)',
    description:
      'Back the claim with something checkable: numbers, a test, a screenshot, a side-by-side. Funnel: MOF/BOF.',
    framework: 'RECEIPTS',
    funnel: 'BOF',
    bestFor: 'Supplements, finance, software, any skeptical audience',
  },
  {
    id: 'framework-raw-ugc',
    name: 'Framework · Raw UGC (Casual Recommendation)',
    description:
      'Feels like a friend talking to their phone, not an ad. Starts mid-thought, casual delivery, the call to action is an aside. Funnel: TOF.',
    framework: 'RAW_UGC',
    funnel: 'TOF',
    bestFor: 'Everyday consumer products, impulse buys',
  },
  {
    id: 'framework-curiosity',
    name: 'Framework · Curiosity Hook',
    description:
      'Open with a question or surprising detail, answer it partly, keep one thread open until the reveal near the end. Funnel: TOF.',
    framework: 'CURIOSITY',
    funnel: 'TOF',
    bestFor: 'Products with an unusual ingredient or method',
  },
  {
    id: 'framework-free-offer',
    name: 'Framework · Free Offer',
    description:
      'Lead with what the viewer gets (a sample, a bonus, a discount), show why it is worth having, then give one simple next step. Funnel: BOF.',
    framework: 'FREE_OFFER',
    funnel: 'BOF',
    bestFor: 'Promotions, lead magnets, launches',
  },
  {
    id: 'framework-listicle',
    name: 'Framework · Listicle (3 Reasons)',
    description:
      'Numbered reasons, each one a quick beat with its own visual. The strongest reason goes first or last. Funnel: TOF/MOF.',
    framework: 'LISTICLE',
    funnel: 'TOF',
    bestFor: 'Products with several distinct benefits',
  },
];

function buildTemplate(def: FrameworkTemplateDef): JsonTemplate {
  const ts = Date.now();
  const prefix = `${def.id}-${ts}`;
  const runnerId = `runner-${prefix}`;
  const researchNoteId = `text-note-${prefix}-research`;
  const scriptwriterId = `llm-${prefix}-scriptwriter`;
  const sceneId = `llm-${prefix}-scene`;
  const videoId = `video-generation-${prefix}`;
  const exportId = `export-${prefix}`;

  const researchNoteContent = `BRAND RESEARCH (placeholder)

Fill this in, or set Brand Kit → Brand Research in the sidebar — the Scriptwriter reads from here.

Shape:
  Pain points:
    - …
  Desires:
    - …
  Objections (script must address):
    - …
  Golden nuggets (verbatim customer quotes):
    - …
  Language notes:
    …`;

  const scriptwriterSystemPrompt = `You are the Ad Script Architect writing a ${def.framework} framework script (funnel: ${def.funnel}).

LOCK framework to ${def.framework}. Do NOT pick a different framework even if the brief drifts.

Follow the three-part flow (opening, middle, close) and emit the JSON schema from the ad-script-architect skill.

Read ANY connected text input (brand research, brief, image deconstruction) and ground hooks/body/CTA in verbatim language from it. If no research, mark confidence LOW and include a warning.`;

  const scriptwriterUserPrompt = `Write a ${def.framework} ad script. Brief: the product is defined by the user's project context + any connected brand research. Default to a 10-second UGC scene (~25 spoken words). Emit the complete ad-script-architect JSON spec.`;

  const sceneSystemPrompt = `You turn the Ad Script Architect's JSON output into ONE runnable video-generation prompt.

Input: the Scriptwriter's full JSON (framework, hooks, body, cta, beats, shotlist, research_used).

Output: a SINGLE video prompt string (no JSON, no commentary) for a 10-second 9:16 UGC clip.
Rules:
  - Include spoken dialog inline in quotes for native-audio models (~22–28 words at 2.5 wps).
  - Use beat 0–2 as visual/action; beats 2–8 as the pitch; beats 8–10 as the CTA.
  - Specify camera profile (selfie_front, mirror, rear_cam, handheld, or static) consistent with the shotlist.
  - Reference 2–3 realism anchors (skin pores, stray hairs, mixed lighting, fabric texture) for UGC realism.

Output the single video prompt text ONLY.`;

  const videoPromptFallback = `10-second UGC selfie ad in 9:16. Talking head, selfie_front camera, natural window light, messy real environment. Native audio. Script follows the ${def.framework} framework — author says hook, body, CTA in ~25 words at 2.5 wps. Visible skin pores, mixed lighting, lived-in clothing — authentic not polished.`;

  const nodes = [
    {
      id: runnerId,
      data: {
        icon: 'play',
        label: 'Runner',
        config: {
          runMode: 'manual',
          maxRetries: 2,
          timeoutUnit: 'minutes',
          timeoutValue: 10,
          retryOnFailure: false,
          runsPerSchedule: 1,
          retryDelaySeconds: 5,
        },
        isConfigured: false,
      },
      type: 'runner',
      position: { x: 0, y: 280 },
    },
    {
      id: researchNoteId,
      data: {
        icon: 'FileText',
        label: 'Brand Research (edit or pull from Brand Kit)',
        config: { content: researchNoteContent, fontSize: 'sm', color: 'yellow' },
        isConfigured: true,
      },
      type: 'text-note',
      position: { x: 0, y: 520 },
      style: { width: 380, height: 360 },
    },
    {
      id: scriptwriterId,
      data: {
        icon: 'MessageSquare',
        label: `Scriptwriter · ${def.framework}`,
        config: {
          provider: 'anthropic',
          model: 'claude-sonnet-4-6',
          systemPrompt: scriptwriterSystemPrompt,
          userPrompt: scriptwriterUserPrompt,
          temperature: 0.7,
          maxTokens: 3000,
          skillId: 'ad-script-architect',
          promptFromInput: false,
        },
        isConfigured: true,
      },
      type: 'llm',
      position: { x: 500, y: 320 },
    },
    {
      id: sceneId,
      data: {
        icon: 'MessageSquare',
        label: 'Scene Prompt Writer',
        config: {
          provider: 'anthropic',
          model: 'claude-sonnet-4-6',
          systemPrompt: sceneSystemPrompt,
          userPrompt: '',
          temperature: 0.6,
          maxTokens: 800,
          promptFromInput: true,
        },
        isConfigured: true,
      },
      type: 'llm',
      position: { x: 1000, y: 320 },
    },
    {
      id: videoId,
      data: {
        icon: 'video',
        label: 'Video Generation (10s · native audio)',
        config: {
          model: 'seedance-2',
          prompt: videoPromptFallback,
          promptFromInput: true,
          duration: 10,
          aspectRatio: '9:16',
          sourceType: 'text_to_video',
          generateAudio: true,
        },
        isConfigured: true,
      },
      type: 'video-generation',
      position: { x: 1500, y: 320 },
    },
    {
      id: exportId,
      data: {
        icon: 'upload',
        label: 'Export',
        config: {
          destination: 'library',
          format: 'mp4',
          quality: 'high',
        },
        isConfigured: true,
      },
      type: 'export',
      position: { x: 2000, y: 320 },
    },
  ];

  const edges = [
    {
      id: `edge-${prefix}-runner-scriptwriter`,
      type: 'default',
      source: runnerId,
      target: scriptwriterId,
      sourceHandle: 'circle-handle',
    },
    {
      id: `edge-${prefix}-research-scriptwriter`,
      type: 'default',
      source: researchNoteId,
      target: scriptwriterId,
      sourceHandle: 'circle-handle',
    },
    {
      id: `edge-${prefix}-scriptwriter-scene`,
      type: 'default',
      source: scriptwriterId,
      target: sceneId,
      sourceHandle: 'circle-handle',
    },
    {
      id: `edge-${prefix}-scene-video`,
      type: 'default',
      source: sceneId,
      target: videoId,
      sourceHandle: 'circle-handle',
    },
    {
      id: `edge-${prefix}-video-export`,
      type: 'default',
      source: videoId,
      target: exportId,
      sourceHandle: 'circle-handle',
    },
  ];

  return {
    id: def.id,
    name: def.name,
    description: `${def.description}\n\nBest for: ${def.bestFor}`,
    folder: 'ad-frameworks',
    status: 'available',
    chain: ['Research', 'Script', 'Scene Prompt', 'Video', 'Export'],
    nodeCount: nodes.length,
    json: JSON.stringify({ nodes, edges }),
  };
}

export const FRAMEWORK_TEMPLATES: JsonTemplate[] = FRAMEWORKS.map(buildTemplate);
