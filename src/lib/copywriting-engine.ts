/**
 * AI Copywriting Engine for Ad Creative Generation
 *
 * Powers all AI-generated ad copy using Claude API.
 * Combines ad copy frameworks with brand voice constraints.
 *
 * === AI INFLUENCER PSYCHOLOGY FRAMEWORKS ===
 * This file contains the core psychology from the AI Influencer system:
 * - Life-Force 8 (Biological desires hardwired into humans)
 * - Niche to Life-Force mappings
 * - Script type definitions with structures
 * - Mental movie transformations
 * - Reframe patterns
 * - CTA templates
 * - Emotional journey framework
 * - Tension-Desire-Action formula
 */

import Anthropic from '@anthropic-ai/sdk';
import {
  CORE_ANGLES,
  getAngleById,
  type AnglePattern,
} from './knowledge/angles';
import {
  HOOK_TYPES,
  getHookById,
  type HookTemplate,
  generateHookVariations,
} from './knowledge/hooks';
import {
  VISUAL_STYLES,
  getStyleById,
  type VisualStyle,
} from './knowledge/styles';
import { QUICK_REFERENCE, TESTING_PRIORITY } from './knowledge';

// ============================================================================
// AI INFLUENCER PSYCHOLOGY FRAMEWORKS
// ============================================================================

/**
 * Life-Force 8 - Biological desires hardwired into humans
 *
 * Consumer psychologists have identified 8 core desires that are biologically
 * hardwired into every human being. These aren't learned preferences.
 * They're not cultural. They're built into our DNA.
 *
 * When your content taps into any of these desires, you're not trying to
 * convince someone to care. They already care. Biologically. Unavoidably.
 */
export const LIFE_FORCE_8 = [
  {
    id: 'survival_life_extension',
    name: 'Survival & Life Extension',
    description: 'Enjoyment of life, life extension, avoiding death',
    triggers: ['health', 'longevity', 'vitality', 'energy', 'living longer'],
    niches: ['health', 'fitness', 'wellness', 'spiritual'],
  },
  {
    id: 'food_beverages',
    name: 'Enjoyment of Food & Beverages',
    description: 'Pleasure from eating and drinking',
    triggers: ['taste', 'nourishment', 'cooking', 'recipes'],
    niches: ['health', 'lifestyle'],
  },
  {
    id: 'freedom_from_fear',
    name: 'Freedom from Fear, Pain & Danger',
    description: 'Safety, security, peace of mind, relief from anxiety',
    triggers: ['peace', 'calm', 'safety', 'relief', 'anxiety-free', 'worry-free'],
    niches: ['spiritual', 'wellness', 'health', 'personal_dev'],
  },
  {
    id: 'sexual_companionship',
    name: 'Sexual Companionship',
    description: 'Romantic love, attraction, intimacy, partnership',
    triggers: ['love', 'attraction', 'partner', 'romance', 'intimacy'],
    niches: ['relationships', 'fitness', 'personal_dev'],
  },
  {
    id: 'comfortable_living',
    name: 'Comfortable Living Conditions',
    description: 'Nice home, quality of life, comfort, ease',
    triggers: ['comfort', 'home', 'lifestyle', 'quality', 'ease'],
    niches: ['business', 'lifestyle', 'personal_dev'],
  },
  {
    id: 'superiority_winning',
    name: 'Superiority & Winning',
    description: 'Being better, keeping up with others, status, achievement',
    triggers: ['success', 'winning', 'achievement', 'status', 'better than'],
    niches: ['business', 'fitness', 'personal_dev'],
  },
  {
    id: 'care_protection_loved_ones',
    name: 'Care & Protection of Loved Ones',
    description: 'Family safety, providing for others, protecting children',
    triggers: ['family', 'children', 'protect', 'provide', 'care for'],
    niches: ['relationships', 'health', 'business'],
  },
  {
    id: 'social_approval',
    name: 'Social Approval',
    description: 'Being liked, respected, admired, fitting in',
    triggers: ['respect', 'admiration', 'approval', 'recognition', 'belonging'],
    niches: ['personal_dev', 'relationships', 'business', 'fitness'],
  },
] as const;

export type LifeForceId = (typeof LIFE_FORCE_8)[number]['id'];

/**
 * Niche to Life-Force mappings (which desires resonate most)
 *
 * Your scripts should consistently touch on the 2-3 Life-Force desires
 * most relevant to your niche. Not by mentioning them directly, but by
 * painting pictures that activate them.
 */
export const NICHE_LIFE_FORCE_MAP: Record<string, LifeForceId[]> = {
  spiritual: ['freedom_from_fear', 'survival_life_extension', 'social_approval'],
  fitness: ['sexual_companionship', 'superiority_winning', 'social_approval'],
  relationships: ['sexual_companionship', 'care_protection_loved_ones', 'social_approval'],
  business: ['superiority_winning', 'comfortable_living', 'social_approval'],
  health: ['survival_life_extension', 'freedom_from_fear', 'care_protection_loved_ones'],
  personal_dev: ['superiority_winning', 'freedom_from_fear', 'social_approval'],
  wellness: ['freedom_from_fear', 'survival_life_extension', 'social_approval'],
  lifestyle: ['comfortable_living', 'social_approval', 'food_beverages'],
};

/**
 * Script type definitions with structures
 *
 * Each type serves a different purpose in your content strategy.
 */
export const SCRIPT_TYPES = {
  // === VALUE CONTENT TYPES ===
  affirmation_vision: {
    name: 'Affirmation/Vision',
    description: 'Paint a picture of their transformed future life. Heavy on hope and empowerment.',
    bestFor: ['Building emotional connection', 'High save rates', 'Morning content'],
    length: '45-90 seconds',
    structure: ['Vision opener', 'Detailed future painting', 'Affirmation close'],
    emotionFlow: 'hope → expansion → peace',
  },
  problem_solution: {
    name: 'Problem-Solution',
    description: 'Call out specific pain point, show understanding, deliver one actionable insight.',
    bestFor: ['Demonstrating authority', 'Providing value', 'Building trust'],
    length: '45-75 seconds',
    structure: ['Pain callout', 'Understanding/validation', 'Reframe', 'Relief/solution'],
    emotionFlow: 'tension → recognition → relief',
  },
  quiet_truth: {
    name: 'Quiet Truth',
    description: 'Gentle, intimate wisdom. Feels like advice from a wise friend late at night.',
    bestFor: ['Deep connection', '"I needed this today" comments', 'Intimate content'],
    length: '60-90 seconds',
    structure: ['Soft hook', 'Gentle truth', 'Sitting with it', 'Quiet close'],
    emotionFlow: 'stillness → depth → peace',
  },
  pattern_interrupt: {
    name: 'Pattern Interrupt',
    description: 'Start with something unexpected that stops the scroll, then deliver value.',
    bestFor: ['Reaching new audiences', 'Algorithm boost', 'Standing out'],
    length: '30-60 seconds',
    structure: ['Unexpected hook', 'Quick pivot', 'Value delivery', 'Close'],
    emotionFlow: 'surprise → curiosity → insight',
  },
  story_based: {
    name: 'Story-Based',
    description: 'Use brief metaphor, analogy, or mini-story to deliver the message.',
    bestFor: ['Memorable content', 'Shares', 'Explaining complex ideas'],
    length: '60-90 seconds',
    structure: ['Story setup', 'Story moment', 'Lesson extraction', 'Application'],
    emotionFlow: 'engagement → revelation → application',
  },
  // === CONVERSION TYPES ===
  soft_bridge: {
    name: 'Soft Bridge',
    description: '80% value, 20% CTA. Natural bridge to offer.',
    bestFor: ['Regular use', 'Warming audience', 'Low-pressure invitations'],
    length: '45-60 seconds',
    structure: ['Pain/desire hook', 'Value/insight', 'Natural bridge', 'Soft CTA'],
    emotionFlow: 'value → curiosity → invitation',
    conversionLevel: 1,
  },
  testimonial_bridge: {
    name: 'Testimonial Bridge',
    description: '60% proof, 40% invitation. Lead with results.',
    bestFor: ['Building credibility', 'Overcoming skepticism', 'Social proof'],
    length: '45-60 seconds',
    structure: ['Result hook', 'Testimonial story', 'Connection', 'CTA'],
    emotionFlow: 'proof → possibility → action',
    conversionLevel: 2,
  },
  direct_ask: {
    name: 'Direct Ask',
    description: '30% context, 70% offer. Clear, confident, direct.',
    bestFor: ['Launches', 'Limited-time offers', 'Warm audience'],
    length: '45-75 seconds',
    structure: ['Direct offer hook', 'What it is', 'Benefits', 'Proof', 'Why now', 'CTA'],
    emotionFlow: 'clarity → desire → urgency',
    conversionLevel: 3,
  },
} as const;

export type ScriptTypeId = keyof typeof SCRIPT_TYPES;

/**
 * Mental movie transformations (vague → visual)
 *
 * Specific visual words install images in people's minds,
 * whether they want them there or not.
 *
 * Bad script language is vague. Mental movie language is visual.
 * The more specific and visual your language, the more your content
 * occupies the viewer's brain.
 */
export const MENTAL_MOVIE_TRANSFORMS = [
  {
    vague: "You'll feel better about your life",
    visual: "You'll wake up excited about the day instead of hitting snooze three times while dreading what's ahead",
  },
  {
    vague: 'Find inner peace',
    visual: 'Feel the weight lift off your chest as you take your first calm breath in months',
  },
  {
    vague: 'Your relationships will improve',
    visual: "Watch your partner's face soften when they realize you're actually listening, really present, for the first time in years",
  },
  {
    vague: 'Be more confident',
    visual: "Walk into that room with your shoulders back, knowing you belong there, not shrinking into the corner hoping no one notices you",
  },
  {
    vague: 'Have more energy',
    visual: "Bounce out of bed before your alarm, actually wanting to start the day instead of bargaining with yourself for five more minutes",
  },
  {
    vague: 'Find your purpose',
    visual: 'Feel that spark in your chest when you realize this is what you were meant to do, the thing that makes hours feel like minutes',
  },
  {
    vague: 'Reduce stress',
    visual: 'Let your jaw unclench, your shoulders drop from your ears, and your breath finally reach the bottom of your lungs',
  },
  {
    vague: 'Sleep better',
    visual: 'Close your eyes and drift off within minutes instead of lying there for hours watching the ceiling, thoughts racing',
  },
  {
    vague: 'Lose weight',
    visual: "Catch your reflection and smile because you finally see the person you've been working to become",
  },
  {
    vague: 'Make more money',
    visual: "Check your bank account without that knot in your stomach, seeing a number that gives you options instead of anxiety",
  },
  {
    vague: 'Feel less anxious',
    visual: "Notice a stressful thought arise and watch it pass like a cloud, instead of spiraling into that familiar pit in your stomach",
  },
  {
    vague: 'Be happier',
    visual: "Feel genuine laughter bubble up from your chest, the kind you forgot you were capable of",
  },
] as const;

/**
 * Reframe patterns
 *
 * You don't have to change someone's beliefs. You just have to change
 * the importance of their beliefs. A reframe doesn't say "you're wrong."
 * It says "here's a different way to look at it."
 *
 * Reframes create "aha" moments. That feeling of "I never thought of it
 * that way" is incredibly powerful.
 */
export const REFRAME_PATTERNS = [
  {
    pattern: 'Not X, but Y',
    example: "The problem isn't sleep. It's that your mind doesn't know when to turn off.",
    useCase: 'Shifting the perceived problem',
  },
  {
    pattern: 'What seems like X is actually Y',
    example: "Your anxiety isn't weakness. It's your brain trying to protect you with outdated software.",
    useCase: 'Reframing negative self-perception',
  },
  {
    pattern: "You don't need to X, just Y",
    example: "You don't need to love yourself. You just need to stop being at war with yourself.",
    useCase: 'Reducing overwhelm, simplifying',
  },
  {
    pattern: 'X is just Y',
    example: "Thoughts are just suggestions. Your brain offers them up, but you don't have to accept every one.",
    useCase: 'Depersonalizing problems',
  },
  {
    pattern: 'The real X is Y',
    example: "The real battle isn't with your body. It's with the voice in your head telling you you're not enough.",
    useCase: 'Revealing hidden truth',
  },
  {
    pattern: "X isn't about Y, it's about Z",
    example: "Confidence isn't about knowing you'll succeed. It's about knowing you can handle failure.",
    useCase: 'Redefining concepts',
  },
  {
    pattern: 'What if X was actually Y?',
    example: "What if your sensitivity wasn't a weakness but your greatest strength, misunderstood?",
    useCase: 'Inviting new perspective',
  },
  {
    pattern: 'Most people think X, but the truth is Y',
    example: "Most people think they need more discipline. But the truth is they need more self-compassion.",
    useCase: 'Challenging common beliefs',
  },
] as const;

/**
 * CTA templates by type
 *
 * These are the mechanisms for converting attention into action.
 */
export const CTA_TEMPLATES = {
  link_in_bio: [
    'Link in bio. Join us.',
    "Link in bio if you're ready.",
    "The link is in my bio when you're ready to go deeper.",
    'Link in bio for the complete guide.',
    "Everything you need is in the link in my bio.",
  ],
  dm_trigger: [
    "DM me '{WORD}' and I'll send you everything.",
    "Send me '{WORD}' and I'll reach out personally.",
    "Message me '{WORD}' for the free guide.",
    "DM '{WORD}' and I'll share the full system with you.",
    "Send me the word '{WORD}' to get started.",
  ],
  comment_trigger: [
    "Comment '{WORD}' and I'll send you the link.",
    "Drop '{WORD}' below if this hit.",
    "Comment '{WORD}' if you're ready.",
    "Type '{WORD}' in the comments for instant access.",
    "Leave '{WORD}' below and check your DMs.",
  ],
  save_follow: [
    "Save this for when you forget. I'll keep reminding you.",
    "Follow for more. I'm here every morning.",
    "Save this. You'll need it again.",
    "Follow for daily reminders like this.",
    "Save this and come back whenever you need it.",
  ],
  soft_invitation: [
    'If this resonates, follow for more.',
    'More where this came from. Stay close.',
    "I share content like this every day. You're welcome here.",
    'If you needed to hear this, maybe someone else does too. Share it.',
  ],
} as const;

export type CTAType = keyof typeof CTA_TEMPLATES;

/**
 * Trigger words by niche
 *
 * These are the words that work best for DM/comment triggers in each niche.
 */
export const TRIGGER_WORDS: Record<string, string[]> = {
  spiritual: ['PEACE', 'HEAL', 'READY', 'CALM', 'FREE', 'LIGHT', 'SOUL'],
  fitness: ['TRANSFORM', 'STRONG', 'READY', 'SHRED', 'FIT', 'POWER', 'GAINS'],
  relationships: ['LOVE', 'READY', 'CONNECT', 'ATTRACT', 'HEART', 'BOND'],
  business: ['GROW', 'READY', 'SCALE', 'FREE', 'WEALTH', 'NEXT', 'LEVEL'],
  health: ['HEAL', 'ENERGY', 'READY', 'VITAL', 'FREE', 'ALIVE', 'THRIVE'],
  personal_dev: ['GROW', 'READY', 'LEVEL', 'NEXT', 'FREE', 'RISE', 'SHIFT'],
  wellness: ['PEACE', 'BALANCE', 'READY', 'HEAL', 'RESTORE', 'CALM'],
};

/**
 * Emotional journey framework
 *
 * The most effective AI influencer scripts take viewers on an emotional journey.
 * This isn't random. It's a specific structure you can replicate.
 */
export const EMOTIONAL_JOURNEY = {
  beats: [
    {
      name: 'Recognition',
      aka: 'I See You',
      purpose: 'Viewer feels seen immediately',
      description: 'Call out their specific situation, pain, or desire in a way that makes them think "this is about me."',
      example: "You try to sleep but your mind won't let you.",
      timing: 'First 3 seconds / Hook',
    },
    {
      name: 'Understanding',
      aka: 'I Get It',
      purpose: 'Demonstrate deep understanding of their experience',
      description: "Describe their internal experience. Their failed attempts. Their secret fears. Show you know them deeply, not just superficially.",
      example: "You've tried all the tips from the internet. Nothing really works.",
      timing: 'Seconds 3-15',
    },
    {
      name: 'Hope',
      aka: "There's a Way",
      purpose: 'Pivot from pain to possibility',
      description: "Introduce the idea that things can be different. This is the promise, not the solution yet.",
      example: "Tonight, I'll show you one thing that feels like a light switch.",
      timing: 'Seconds 15-20',
    },
    {
      name: 'Insight',
      aka: "Here's How",
      purpose: 'Deliver actual value - the reframe, technique, wisdom',
      description: "This is the gift. The thing they can actually use. Make it feel like a revelation.",
      example: "Tell your brain: 'Nothing needs to be solved tonight.'",
      timing: 'Seconds 20-45',
    },
    {
      name: 'Empowerment',
      aka: 'You Can Do This',
      purpose: 'Close with emotion, leave them feeling capable',
      description: "End on emotion, not information. Leave them feeling capable, hopeful, or at peace. This is what makes them save and follow.",
      example: 'And when the brain stops working, sleep turns on like a switch.',
      timing: 'Final 5-15 seconds',
    },
  ],
} as const;

/**
 * Tension-Desire-Action Formula
 *
 * This is the simple mechanism that drives all human behavior:
 * Tension → Desire → Action to Satisfy the Desire
 *
 * Your hook creates or calls out tension.
 * Your content speaks to the desire.
 * Your close points toward action (follow, save, join).
 */
export const TENSION_DESIRE_ACTION = {
  description: 'When a need is not met, you feel tension. That tension creates desire. That desire motivates action.',
  formula: 'Tension → Desire → Action',
  application: {
    hook: 'Creates or calls out tension',
    content: 'Speaks to the desire',
    close: 'Points toward action (follow, save, join)',
  },
  examples: [
    {
      tension: "You can't sleep",
      desire: 'Rest, peace of mind',
      action: 'Follow for more sleep tips',
    },
    {
      tension: 'You feel alone in your struggles',
      desire: 'Connection, understanding',
      action: 'Join the community',
    },
    {
      tension: "Your body doesn't feel like yours",
      desire: 'Confidence, vitality',
      action: 'Start the transformation',
    },
  ],
} as const;

/**
 * CLARCCS - Six Psychological Triggers
 *
 * These come from social psychologist Robert Cialdini, adapted for content.
 * Understanding these isn't about manipulation. It's about aligning your
 * content with how humans naturally build trust and make decisions.
 */
export const CLARCCS_TRIGGERS = {
  comparison: {
    name: 'Comparison (Social Proof)',
    description: 'People look to others to determine what is valuable and correct.',
    application: 'Comments showing engagement, follower counts, saves and shares',
  },
  liking: {
    name: 'Liking',
    description: 'People are more easily persuaded by those they like.',
    application: 'Relatable personality, shared values, genuine warmth',
  },
  authority: {
    name: 'Authority',
    description: 'People defer to experts and perceived authorities.',
    application: 'Demonstrated expertise, confident delivery, specific knowledge',
  },
  reciprocity: {
    name: 'Reciprocity',
    description: 'People feel obligated to return favors.',
    application: 'Give genuine value freely, create desire to give back',
  },
  commitment: {
    name: 'Commitment & Consistency',
    description: 'People want to be consistent with past actions.',
    application: 'Small initial commitments (follow, save) lead to larger ones',
  },
  scarcity: {
    name: 'Scarcity',
    description: 'People value what seems rare or limited.',
    application: 'Limited spots, time-sensitive offers, exclusive content',
  },
} as const;

/**
 * Content Ratio Guidelines
 *
 * The ratio that works for most AI influencers.
 */
export const CONTENT_RATIO = {
  valueContent: {
    percentage: 70,
    description: 'General value content (with occasional soft CTAs)',
  },
  softSell: {
    percentage: 25,
    description: 'Soft-sell content (value-first but clearly pointing somewhere)',
  },
  directConversion: {
    percentage: 5,
    description: 'Direct conversion content (the ask is the point)',
  },
} as const;

/**
 * Tone Presets for AI Influencer Scripts
 *
 * Different tones for different content types and audiences.
 */
export const TONE_PRESETS = [
  {
    id: 'warm',
    name: 'Warm & Nurturing',
    description: 'Supportive, understanding, like a trusted friend',
    characteristics: ['empathetic', 'gentle', 'encouraging', 'patient'],
    bestFor: ['personal development', 'wellness', 'emotional content'],
  },
  {
    id: 'direct',
    name: 'Direct & Confident',
    description: 'Clear, authoritative, no-nonsense approach',
    characteristics: ['assertive', 'clear', 'bold', 'action-oriented'],
    bestFor: ['business', 'productivity', 'results-focused content'],
  },
  {
    id: 'gentle',
    name: 'Gentle & Calm',
    description: 'Soft-spoken, peaceful, calming presence',
    characteristics: ['soothing', 'calm', 'reassuring', 'mindful'],
    bestFor: ['meditation', 'anxiety', 'sleep', 'stress relief'],
  },
  {
    id: 'authoritative',
    name: 'Authoritative & Expert',
    description: 'Knowledgeable, credible, educational',
    characteristics: ['expert', 'credible', 'informative', 'professional'],
    bestFor: ['education', 'health', 'finance', 'technical topics'],
  },
  {
    id: 'energetic',
    name: 'Energetic & Motivational',
    description: 'High-energy, inspiring, pumped-up',
    characteristics: ['enthusiastic', 'exciting', 'motivating', 'dynamic'],
    bestFor: ['fitness', 'motivation', 'achievement', 'challenges'],
  },
  {
    id: 'relatable',
    name: 'Relatable & Conversational',
    description: 'Casual, friendly, like chatting with a friend',
    characteristics: ['casual', 'friendly', 'authentic', 'down-to-earth'],
    bestFor: ['lifestyle', 'relationships', 'general audience content'],
  },
] as const;

export type TonePresetId = (typeof TONE_PRESETS)[number]['id'];

// ============================================================================
// HELPER FUNCTIONS FOR PSYCHOLOGY FRAMEWORKS
// ============================================================================

/**
 * Get Life-Force desires for a specific niche
 */
export function getLifeForceForNiche(niche: string): (typeof LIFE_FORCE_8)[number][] {
  const normalizedNiche = niche.toLowerCase().replace(/[^a-z_]/g, '');
  const ids = NICHE_LIFE_FORCE_MAP[normalizedNiche] || NICHE_LIFE_FORCE_MAP.personal_dev;
  return LIFE_FORCE_8.filter((lf) => ids.includes(lf.id));
}

/**
 * Get configuration for a script type
 */
export function getScriptTypeConfig(type: string): (typeof SCRIPT_TYPES)[ScriptTypeId] | undefined {
  return SCRIPT_TYPES[type as ScriptTypeId];
}

/**
 * Get trigger words for a specific niche
 */
export function getTriggerWordsForNiche(niche: string): string[] {
  const normalizedNiche = niche.toLowerCase().replace(/[^a-z_]/g, '');
  return TRIGGER_WORDS[normalizedNiche] || TRIGGER_WORDS.personal_dev;
}

/**
 * Transform vague language to mental movie language
 */
export function transformToMentalMovie(vaguePhrase: string): string | null {
  const lowerPhrase = vaguePhrase.toLowerCase();
  const match = MENTAL_MOVIE_TRANSFORMS.find((t) =>
    lowerPhrase.includes(t.vague.toLowerCase().split(' ').slice(0, 3).join(' '))
  );
  return match?.visual || null;
}

/**
 * Get a random reframe pattern
 */
export function getRandomReframe(): (typeof REFRAME_PATTERNS)[number] {
  return REFRAME_PATTERNS[Math.floor(Math.random() * REFRAME_PATTERNS.length)];
}

/**
 * Get reframe patterns by use case
 */
export function getReframesByUseCase(useCase: string): (typeof REFRAME_PATTERNS)[number][] {
  const lowerUseCase = useCase.toLowerCase();
  return REFRAME_PATTERNS.filter((r) => r.useCase.toLowerCase().includes(lowerUseCase));
}

/**
 * Get CTA templates with trigger word replacement
 */
export function getCTATemplates(type: CTAType, triggerWord?: string): string[] {
  return CTA_TEMPLATES[type].map((t) => t.replace('{WORD}', triggerWord || 'READY'));
}

/**
 * Get the emotional journey beat for a specific stage
 */
export function getEmotionalJourneyBeat(
  beatName: string
): (typeof EMOTIONAL_JOURNEY.beats)[number] | undefined {
  return EMOTIONAL_JOURNEY.beats.find(
    (b) => b.name.toLowerCase() === beatName.toLowerCase() || b.aka.toLowerCase() === beatName.toLowerCase()
  );
}

/**
 * Get script types appropriate for conversion level
 */
export function getScriptTypesForConversionLevel(level: 1 | 2 | 3): ScriptTypeId[] {
  return (Object.entries(SCRIPT_TYPES) as [ScriptTypeId, (typeof SCRIPT_TYPES)[ScriptTypeId]][])
    .filter(([, config]) => 'conversionLevel' in config && config.conversionLevel === level)
    .map(([id]) => id);
}

/**
 * Get all value (non-conversion) script types
 */
export function getValueScriptTypes(): ScriptTypeId[] {
  return (Object.entries(SCRIPT_TYPES) as [ScriptTypeId, (typeof SCRIPT_TYPES)[ScriptTypeId]][])
    .filter(([, config]) => !('conversionLevel' in config))
    .map(([id]) => id);
}

/**
 * Build a complete script structure based on type
 */
export function buildScriptStructure(
  type: ScriptTypeId
): { section: string; description: string; timing: string }[] {
  const config = SCRIPT_TYPES[type];
  const structureMap: Record<
    ScriptTypeId,
    { section: string; description: string; timing: string }[]
  > = {
    affirmation_vision: [
      { section: 'Vision Opener', description: 'Bold affirmation that paints the future', timing: '0-10s' },
      { section: 'Detailed Future', description: 'Specific mental movies of transformed life', timing: '10-60s' },
      { section: 'Affirmation Close', description: 'Circle back with deeper meaning', timing: '60-90s' },
    ],
    problem_solution: [
      { section: 'Pain Callout', description: 'Visceral hook that calls out their pain', timing: '0-5s' },
      { section: 'Understanding', description: 'Show deep understanding of their experience', timing: '5-20s' },
      { section: 'Reframe', description: 'Shift their perspective on the problem', timing: '20-35s' },
      { section: 'Relief/Solution', description: 'Deliver the actionable insight', timing: '35-75s' },
    ],
    quiet_truth: [
      { section: 'Soft Hook', description: 'Gentle opening that invites attention', timing: '0-10s' },
      { section: 'Gentle Truth', description: 'Intimate wisdom delivered softly', timing: '10-50s' },
      { section: 'Sitting With It', description: 'Let the truth land, create space', timing: '50-70s' },
      { section: 'Quiet Close', description: 'Peaceful ending that lingers', timing: '70-90s' },
    ],
    pattern_interrupt: [
      { section: 'Unexpected Hook', description: 'Something that stops the scroll', timing: '0-5s' },
      { section: 'Quick Pivot', description: 'Redirect to the real message', timing: '5-15s' },
      { section: 'Value Delivery', description: 'The insight or wisdom', timing: '15-45s' },
      { section: 'Close', description: 'Tie it together with CTA', timing: '45-60s' },
    ],
    story_based: [
      { section: 'Story Setup', description: 'Set the scene, introduce the narrative', timing: '0-15s' },
      { section: 'Story Moment', description: 'The key moment or turning point', timing: '15-40s' },
      { section: 'Lesson Extraction', description: 'What this story means for them', timing: '40-70s' },
      { section: 'Application', description: 'How they can apply this', timing: '70-90s' },
    ],
    soft_bridge: [
      { section: 'Pain/Desire Hook', description: 'Connect with what they feel', timing: '0-5s' },
      { section: 'Value/Insight', description: 'Deliver genuine value', timing: '5-35s' },
      { section: 'Natural Bridge', description: 'Transition naturally to offer', timing: '35-45s' },
      { section: 'Soft CTA', description: 'Gentle invitation to next step', timing: '45-60s' },
    ],
    testimonial_bridge: [
      { section: 'Result Hook', description: 'Lead with a specific result', timing: '0-5s' },
      { section: 'Testimonial Story', description: 'Brief story with concrete details', timing: '5-30s' },
      { section: 'Connection', description: 'Connect viewer to the testimonial', timing: '30-45s' },
      { section: 'CTA', description: 'Invite them to get the same result', timing: '45-60s' },
    ],
    direct_ask: [
      { section: 'Direct Offer Hook', description: 'Clear statement of what you have', timing: '0-5s' },
      { section: 'What It Is', description: 'Explain the offer clearly', timing: '5-15s' },
      { section: 'Benefits', description: 'Stack 2-3 key benefits', timing: '15-35s' },
      { section: 'Proof', description: 'Evidence it works', timing: '35-50s' },
      { section: 'Why Now', description: 'Urgency element if genuine', timing: '50-60s' },
      { section: 'CTA', description: 'Clear call to action', timing: '60-75s' },
    ],
  };

  return structureMap[type] || [];
}

// ============================================================================
// Types & Interfaces (Original CopywritingEngine)
// ============================================================================

export interface CopywritingContext {
  product: {
    name: string;
    description: string;
    keyBenefits: string[];
    price?: string;
    url?: string;
  };
  audience: {
    description: string;
    temperature: 'cold' | 'warm' | 'hot';
    painPoints?: string[];
    desires?: string[];
  };
  brand?: {
    voice?: string;
    forbiddenWords?: string[];
    requiredElements?: string[];
    toneAdjectives?: string[];
  };
  industry: string;
}

export interface GeneratedHook {
  text: string;
  hookType: string;
  energyLevel: number;
  wordCount: number;
}

export interface GeneratedScript {
  hook: string;
  body: string;
  cta: string;
  fullScript: string;
  duration: number;
  wordCount: number;
  angle: string;
}

export interface GeneratedVisualPrompt {
  prompt: string;
  style: string;
  aspectRatio: string;
}

export interface GenerateHooksOptions {
  hookTypes?: string[];
  count?: number;
  energyRange?: [number, number];
}

export interface GenerateScriptOptions {
  angleId: string;
  hookId?: string;
  duration?: number; // 15, 30, 45, 60 seconds
  includeTimingMarkers?: boolean;
}

export interface GenerateVisualPromptOptions {
  styleId: string;
  aspectRatio?: '1:1' | '9:16' | '16:9';
  includeTextOverlays?: boolean;
}

export interface ImproveCopyResult {
  improved: string;
  changes: string[];
}

export interface TestingRecommendations {
  priorityAngles: string[];
  priorityHooks: string[];
  priorityStyles: string[];
  testingOrder: string[];
}

// ============================================================================
// CopywritingEngine Class
// ============================================================================

export class CopywritingEngine {
  private anthropic: Anthropic;
  private model = 'claude-sonnet-4-20250514';

  constructor(apiKey?: string) {
    this.anthropic = new Anthropic({
      apiKey,
    });
  }

  // ==========================================================================
  // Public Methods
  // ==========================================================================

  /**
   * Generate multiple hook variations based on context and options
   */
  async generateHooks(
    context: CopywritingContext,
    options?: GenerateHooksOptions
  ): Promise<GeneratedHook[]> {
    const {
      hookTypes = HOOK_TYPES.map((h) => h.id),
      count = 5,
      energyRange = [4, 8],
    } = options || {};

    // Filter hook templates based on options
    const relevantHooks = HOOK_TYPES.filter(
      (h) =>
        hookTypes.includes(h.id) &&
        h.energy_level >= energyRange[0] &&
        h.energy_level <= energyRange[1]
    );

    const systemPrompt = this.buildSystemPrompt(context);
    const brandConstraints = this.buildBrandConstraints(context.brand);

    const hookFormulas = relevantHooks
      .map((h) => `- ${h.name}: ${h.formula}\n  Why it works: ${h.why_it_works}`)
      .join('\n');

    const userPrompt = `Generate ${count} scroll-stopping hooks for this product. Each hook should be 5-12 words, spoken in 3-7 seconds.

PRODUCT: ${context.product.name}
${context.product.description}

KEY BENEFITS:
${context.product.keyBenefits.map((b) => `- ${b}`).join('\n')}

TARGET AUDIENCE: ${context.audience.description}
Audience Temperature: ${context.audience.temperature}
${context.audience.painPoints?.length ? `Pain Points: ${context.audience.painPoints.join(', ')}` : ''}
${context.audience.desires?.length ? `Desires: ${context.audience.desires.join(', ')}` : ''}

HOOK FORMULAS TO USE:
${hookFormulas}

${brandConstraints}

For each hook, output in this exact format:
HOOK: [the hook text]
TYPE: [hook type id]
ENERGY: [1-10 energy level]
---

Generate ${count} diverse hooks using different formulas. Make them specific to the product, not generic.`;

    const response = await this.anthropic.messages.create({
      model: this.model,
      max_tokens: 2000,
      system: systemPrompt,
      messages: [{ role: 'user', content: userPrompt }],
    });

    const responseText =
      response.content[0].type === 'text' ? response.content[0].text : '';
    return this.parseHookResponse(responseText);
  }

  /**
   * Generate a full script for a specific angle
   */
  async generateScript(
    context: CopywritingContext,
    options: GenerateScriptOptions
  ): Promise<GeneratedScript> {
    const { angleId, hookId, duration = 30, includeTimingMarkers = true } = options;

    const angle = getAngleById(angleId);
    if (!angle) {
      throw new Error(`Angle not found: ${angleId}`);
    }

    const hook = hookId ? getHookById(hookId) : null;
    const systemPrompt = this.buildSystemPrompt(context);
    const brandConstraints = this.buildBrandConstraints(context.brand);

    // Get duration structure from QUICK_REFERENCE
    const durationGuide =
      QUICK_REFERENCE.videoDuration[duration as keyof typeof QUICK_REFERENCE.videoDuration] ||
      QUICK_REFERENCE.videoDuration[30];

    const timingStructure = this.getTimingStructure(duration);

    const userPrompt = `Write a ${duration}-second video ad script using the ${angle.name} angle.

ANGLE DETAILS:
- Pattern: ${angle.formula}
- When to use: ${angle.when_to_use}
- Visual direction: ${angle.visual_direction}

PRODUCT: ${context.product.name}
${context.product.description}

KEY BENEFITS:
${context.product.keyBenefits.map((b) => `- ${b}`).join('\n')}

TARGET AUDIENCE: ${context.audience.description}
Audience Temperature: ${context.audience.temperature}
${context.audience.painPoints?.length ? `Pain Points: ${context.audience.painPoints.join(', ')}` : ''}
${context.audience.desires?.length ? `Desires: ${context.audience.desires.join(', ')}` : ''}

${hook ? `USE THIS HOOK STYLE: ${hook.name} - ${hook.formula}` : ''}

DURATION: ${duration} seconds
STRUCTURE: ${durationGuide}

${includeTimingMarkers ? `TIMING BREAKDOWN:\n${timingStructure}` : ''}

${brandConstraints}

Write the script in this exact format:
HOOK: [opening hook - grab attention in first 3 seconds]
BODY: [main content - problem, solution, proof/benefit]
CTA: [call to action - what to do next]
---
FULL_SCRIPT: [complete script as spoken, with ${includeTimingMarkers ? 'timing markers like [0-3s], [3-8s]' : 'natural flow'}]

Make it conversational, authentic UGC-style. Not salesy or corporate.`;

    const response = await this.anthropic.messages.create({
      model: this.model,
      max_tokens: 2000,
      system: systemPrompt,
      messages: [{ role: 'user', content: userPrompt }],
    });

    const responseText =
      response.content[0].type === 'text' ? response.content[0].text : '';
    return this.parseScriptResponse(responseText, angle.id, duration);
  }

  /**
   * Generate visual/image prompt from style template
   */
  async generateVisualPrompt(
    context: CopywritingContext,
    options: GenerateVisualPromptOptions
  ): Promise<GeneratedVisualPrompt> {
    const { styleId, aspectRatio = '1:1', includeTextOverlays = true } = options;

    const style = getStyleById(styleId);
    if (!style) {
      throw new Error(`Style not found: ${styleId}`);
    }

    // Fill in the style template with context
    const filledTemplate = this.fillStyleTemplate(style.prompt_template, context);

    const systemPrompt = `You are an expert at crafting AI image generation prompts. Your task is to take a template and context, and create a specific, detailed prompt that will generate a compelling ad creative.

Key principles:
- Be extremely specific with visual details
- Include color codes when relevant
- Specify text placement and styling
- Maintain the style's signature elements
- Adapt to the product and audience`;

    const userPrompt = `Create a final image generation prompt based on this template and context.

STYLE: ${style.display_name}
TEMPLATE: ${style.prompt_template}

PRODUCT: ${context.product.name}
${context.product.description}

KEY BENEFITS:
${context.product.keyBenefits.map((b) => `- ${b}`).join('\n')}

TARGET AUDIENCE: ${context.audience.description}
INDUSTRY: ${context.industry}

ASPECT RATIO: ${aspectRatio}
INCLUDE TEXT OVERLAYS: ${includeTextOverlays}

STYLE SIGNATURE:
- Background: ${style.visual_signature.background}
- Accent Colors: ${style.visual_signature.accent_colors.join(', ')}
- Elements: ${style.visual_signature.elements.join(', ')}
- Composition: ${style.visual_signature.composition}

Create a detailed, ready-to-use image prompt. Replace all placeholders with specific content for this product. Output only the final prompt, no explanations.`;

    const response = await this.anthropic.messages.create({
      model: this.model,
      max_tokens: 1500,
      system: systemPrompt,
      messages: [{ role: 'user', content: userPrompt }],
    });

    const prompt =
      response.content[0].type === 'text' ? response.content[0].text.trim() : '';

    return {
      prompt,
      style: style.display_name,
      aspectRatio,
    };
  }

  /**
   * Generate hook variations from a winning hook
   */
  async multiplyWinningHook(
    winningHook: string,
    context: CopywritingContext,
    count: number = 5
  ): Promise<GeneratedHook[]> {
    const systemPrompt = this.buildSystemPrompt(context);
    const brandConstraints = this.buildBrandConstraints(context.brand);

    // Build variation levers reference
    const variationLevers = HOOK_TYPES.map(
      (h) =>
        `${h.name} levers:\n${Object.entries(h.variation_levers)
          .map(([k, v]) => `  - ${k}: ${Array.isArray(v) ? v.join(', ') : v}`)
          .join('\n')}`
    ).join('\n\n');

    const userPrompt = `Analyze this winning hook and generate ${count} variations that preserve what makes it work.

WINNING HOOK: "${winningHook}"

PRODUCT: ${context.product.name}
${context.product.description}

TARGET AUDIENCE: ${context.audience.description}

VARIATION LEVERS TO USE:
${variationLevers}

${brandConstraints}

First, analyze what makes this hook work:
1. Emotional trigger
2. Specificity elements
3. Curiosity mechanism
4. Energy level

Then generate ${count} variations that:
- Maintain the core emotional trigger
- Use different variation levers
- Keep 5-12 words each
- Feel fresh but related

Output format for each variation:
HOOK: [the hook text]
TYPE: [hook type id that best matches]
ENERGY: [1-10 energy level]
---`;

    const response = await this.anthropic.messages.create({
      model: this.model,
      max_tokens: 2000,
      system: systemPrompt,
      messages: [{ role: 'user', content: userPrompt }],
    });

    const responseText =
      response.content[0].type === 'text' ? response.content[0].text : '';
    return this.parseHookResponse(responseText);
  }

  /**
   * Analyze and improve existing copy
   */
  async improveCopy(
    existingCopy: string,
    context: CopywritingContext,
    feedback?: string
  ): Promise<ImproveCopyResult> {
    const systemPrompt = this.buildSystemPrompt(context);
    const brandConstraints = this.buildBrandConstraints(context.brand);

    const userPrompt = `Analyze and improve this ad copy.

EXISTING COPY:
"${existingCopy}"

PRODUCT: ${context.product.name}
${context.product.description}

KEY BENEFITS:
${context.product.keyBenefits.map((b) => `- ${b}`).join('\n')}

TARGET AUDIENCE: ${context.audience.description}
Audience Temperature: ${context.audience.temperature}

${feedback ? `USER FEEDBACK: ${feedback}` : ''}

${brandConstraints}

IMPROVEMENT CHECKLIST:
1. Hook strength - Does it stop the scroll in 3 seconds?
2. Specificity - Are there vague words that could be more concrete?
3. Emotional triggers - Is there a clear pain/desire addressed?
4. Proof elements - Are claims supported?
5. CTA clarity - Is the next action crystal clear?
6. Authenticity - Does it sound like real person or corporate?
7. Length - Can anything be cut without losing impact?

Provide the improved copy and list the specific changes made.

Output format:
IMPROVED:
[the improved copy]

CHANGES:
- [change 1]
- [change 2]
- [change 3]
...`;

    const response = await this.anthropic.messages.create({
      model: this.model,
      max_tokens: 2000,
      system: systemPrompt,
      messages: [{ role: 'user', content: userPrompt }],
    });

    const responseText =
      response.content[0].type === 'text' ? response.content[0].text : '';
    return this.parseImprovementResponse(responseText);
  }

  /**
   * Get AI recommendations for testing priority
   */
  async getTestingRecommendations(
    context: CopywritingContext
  ): Promise<TestingRecommendations> {
    // Get recommendations from QUICK_REFERENCE based on industry and audience
    const industryKey = context.industry.toLowerCase().replace(/[^a-z]/g, '');

    // Find matching angles
    const angleRecs =
      QUICK_REFERENCE.anglesByProduct[
        industryKey as keyof typeof QUICK_REFERENCE.anglesByProduct
      ] || ['problem_focused', 'result_focused', 'proof_focused'];

    // Find matching hooks by audience temperature
    const hookRecs =
      QUICK_REFERENCE.hooksByAudience[
        context.audience.temperature as keyof typeof QUICK_REFERENCE.hooksByAudience
      ] || ['problem_solution', 'social_proof', 'simplicity'];

    // Find matching styles
    let styleRecs: string[] = ['professional_mockup', 'raw_authentic', 'dark_mode_tech'];
    for (const [audienceType, styles] of Object.entries(QUICK_REFERENCE.stylesByAudience)) {
      if (
        audienceType.toLowerCase().includes(industryKey) ||
        context.audience.description.toLowerCase().includes(audienceType.toLowerCase())
      ) {
        styleRecs = styles;
        break;
      }
    }

    // Build testing order based on TESTING_PRIORITY
    const testingOrder = [
      `1. ${TESTING_PRIORITY.tier1_highest.name}: ${TESTING_PRIORITY.tier1_highest.description}`,
      `2. ${TESTING_PRIORITY.tier1_high.name}: ${TESTING_PRIORITY.tier1_high.description}`,
      `3. ${TESTING_PRIORITY.tier2_medium.name}: ${TESTING_PRIORITY.tier2_medium.description}`,
      `4. ${TESTING_PRIORITY.tier2_medium_copy.name}: ${TESTING_PRIORITY.tier2_medium_copy.description}`,
      `5. ${TESTING_PRIORITY.tier3_lower.name}: ${TESTING_PRIORITY.tier3_lower.description}`,
      `6. ${TESTING_PRIORITY.tier3_lowest.name}: ${TESTING_PRIORITY.tier3_lowest.description}`,
    ];

    // Use AI to provide personalized recommendations
    const systemPrompt = `You are an expert performance marketer. Analyze the context and provide specific testing recommendations.`;

    const userPrompt = `Based on this context, prioritize what to test first.

PRODUCT: ${context.product.name}
INDUSTRY: ${context.industry}
AUDIENCE: ${context.audience.description}
AUDIENCE TEMP: ${context.audience.temperature}

INITIAL RECOMMENDATIONS:
- Angles: ${angleRecs.join(', ')}
- Hooks: ${hookRecs.join(', ')}
- Styles: ${styleRecs.join(', ')}

Confirm or adjust these recommendations. Consider:
1. Industry-specific patterns that work
2. Audience temperature implications
3. Product type considerations

Output format:
ANGLES: [comma-separated list of 3 angle IDs to test first]
HOOKS: [comma-separated list of 3 hook type IDs to test first]
STYLES: [comma-separated list of 3 style IDs to test first]
RATIONALE: [brief explanation]`;

    const response = await this.anthropic.messages.create({
      model: this.model,
      max_tokens: 1000,
      system: systemPrompt,
      messages: [{ role: 'user', content: userPrompt }],
    });

    const responseText =
      response.content[0].type === 'text' ? response.content[0].text : '';

    // Parse response or fall back to defaults
    const parsedAngles = this.extractListFromResponse(responseText, 'ANGLES') || angleRecs;
    const parsedHooks = this.extractListFromResponse(responseText, 'HOOKS') || hookRecs;
    const parsedStyles = this.extractListFromResponse(responseText, 'STYLES') || styleRecs;

    return {
      priorityAngles: parsedAngles,
      priorityHooks: parsedHooks,
      priorityStyles: parsedStyles,
      testingOrder,
    };
  }

  // ==========================================================================
  // Private Helper Methods
  // ==========================================================================

  /**
   * Build the system prompt
   */
  private buildSystemPrompt(context: CopywritingContext): string {
    return `You are an experienced direct response copywriter. You write ad copy that converts.

CORE PRINCIPLES:
1. HOOK FIRST - Every piece of copy must stop the scroll in 3 seconds or less
2. SPECIFICITY SELLS - "Lost 23lbs in 6 weeks" beats "Lose weight fast"
3. EMOTION DRIVES ACTION - Pain and desire are the two levers
4. AUTHENTIC VOICE - Write like a real person, not a corporation
5. ONE CLEAR CTA - Never confuse the reader about what to do next

UGC TONE GUIDELINES:
- Conversational, not scripted
- Use "I" and "you" naturally
- Include verbal fillers sparingly (okay, so, honestly, like)
- Sound like you're talking to a friend
- Avoid corporate buzzwords and marketing speak
- Be specific about results and experiences

DIRECT RESPONSE FUNDAMENTALS:
- Lead with the strongest benefit
- Agitate the problem before presenting solution
- Use social proof when available
- Create urgency when genuine
- Remove friction and objections
- Make the CTA impossible to miss

INDUSTRY CONTEXT: ${context.industry}
AUDIENCE TEMPERATURE: ${context.audience.temperature}
- Cold: They don't know they have a problem or don't know you
- Warm: They know the problem, exploring solutions
- Hot: They know you, ready to buy

Adapt your approach based on temperature:
- Cold → Focus on problem awareness and curiosity
- Warm → Focus on solution benefits and proof
- Hot → Focus on urgency and specific offer details`;
  }

  /**
   * Build brand voice constraints section
   */
  private buildBrandConstraints(brand?: CopywritingContext['brand']): string {
    if (!brand) return '';

    const constraints: string[] = ['BRAND CONSTRAINTS:'];

    if (brand.voice) {
      constraints.push(`Voice: ${brand.voice}`);
    }

    if (brand.toneAdjectives?.length) {
      constraints.push(`Tone: ${brand.toneAdjectives.join(', ')}`);
    }

    if (brand.forbiddenWords?.length) {
      constraints.push(`NEVER use these words: ${brand.forbiddenWords.join(', ')}`);
    }

    if (brand.requiredElements?.length) {
      constraints.push(`MUST include: ${brand.requiredElements.join(', ')}`);
    }

    return constraints.length > 1 ? constraints.join('\n') : '';
  }

  /**
   * Parse hook generation response into structured format
   */
  private parseHookResponse(response: string): GeneratedHook[] {
    const hooks: GeneratedHook[] = [];
    const hookBlocks = response.split('---').filter((b) => b.trim());

    for (const block of hookBlocks) {
      const hookMatch = block.match(/HOOK:\s*([\s\S]+?)(?=\n|TYPE:|$)/i);
      const typeMatch = block.match(/TYPE:\s*([\s\S]+?)(?=\n|ENERGY:|$)/i);
      const energyMatch = block.match(/ENERGY:\s*(\d+)/i);

      if (hookMatch) {
        const text = hookMatch[1].trim().replace(/^["']|["']$/g, '');
        const hookType = typeMatch ? typeMatch[1].trim().toLowerCase().replace(/\s+/g, '_') : 'unknown';
        const energyLevel = energyMatch ? parseInt(energyMatch[1], 10) : 5;

        hooks.push({
          text,
          hookType,
          energyLevel,
          wordCount: text.split(/\s+/).length,
        });
      }
    }

    return hooks;
  }

  /**
   * Parse script generation response into structured format
   */
  private parseScriptResponse(
    response: string,
    angleId: string,
    duration: number
  ): GeneratedScript {
    const hookMatch = response.match(/HOOK:\s*([\s\S]+?)(?=\nBODY:|$)/i);
    const bodyMatch = response.match(/BODY:\s*([\s\S]+?)(?=\nCTA:|$)/i);
    const ctaMatch = response.match(/CTA:\s*([\s\S]+?)(?=\n---|$)/i);
    const fullScriptMatch = response.match(/FULL_SCRIPT:\s*([\s\S]+?)$/i);

    const hook = hookMatch ? hookMatch[1].trim() : '';
    const body = bodyMatch ? bodyMatch[1].trim() : '';
    const cta = ctaMatch ? ctaMatch[1].trim() : '';
    const fullScript = fullScriptMatch
      ? fullScriptMatch[1].trim()
      : `${hook}\n\n${body}\n\n${cta}`;

    return {
      hook,
      body,
      cta,
      fullScript,
      duration,
      wordCount: fullScript.split(/\s+/).length,
      angle: angleId,
    };
  }

  /**
   * Parse improvement response into structured format
   */
  private parseImprovementResponse(response: string): ImproveCopyResult {
    const improvedMatch = response.match(/IMPROVED:\s*([\s\S]+?)(?=\nCHANGES:|$)/i);
    const changesMatch = response.match(/CHANGES:\s*([\s\S]+?)$/i);

    const improved = improvedMatch ? improvedMatch[1].trim() : response;
    const changesText = changesMatch ? changesMatch[1].trim() : '';
    const changes = changesText
      .split('\n')
      .map((line) => line.replace(/^[-•*]\s*/, '').trim())
      .filter((line) => line.length > 0);

    return { improved, changes };
  }

  /**
   * Fill style template placeholders with context
   */
  private fillStyleTemplate(template: string, context: CopywritingContext): string {
    let filled = template;

    // Replace common placeholders
    const replacements: Record<string, string> = {
      '[PRODUCT]': context.product.name,
      '[PRODUCT NAME]': context.product.name,
      '[BRAND]': context.product.name,
      '[TARGET AUDIENCE]': context.audience.description,
      '[INDUSTRY]': context.industry,
    };

    // Add benefits as features
    if (context.product.keyBenefits.length >= 1) {
      replacements['[FEATURE 1]'] = context.product.keyBenefits[0];
      replacements['[BENEFIT 1]'] = context.product.keyBenefits[0];
    }
    if (context.product.keyBenefits.length >= 2) {
      replacements['[FEATURE 2]'] = context.product.keyBenefits[1];
      replacements['[BENEFIT 2]'] = context.product.keyBenefits[1];
    }
    if (context.product.keyBenefits.length >= 3) {
      replacements['[FEATURE 3]'] = context.product.keyBenefits[2];
      replacements['[BENEFIT 3]'] = context.product.keyBenefits[2];
    }

    for (const [placeholder, value] of Object.entries(replacements)) {
      filled = filled.replace(new RegExp(placeholder.replace(/[[\]]/g, '\\$&'), 'gi'), value);
    }

    return filled;
  }

  /**
   * Get timing structure for a given duration
   */
  private getTimingStructure(duration: number): string {
    const structures: Record<number, string> = {
      15: `[0-3s] HOOK: Stop the scroll, create curiosity
[3-10s] BENEFIT: Single strongest benefit with specificity
[10-15s] CTA: Clear call to action`,
      30: `[0-3s] HOOK: Stop the scroll, create curiosity
[3-8s] PROBLEM: Agitate the pain point
[8-20s] SOLUTION: Present the product as the answer
[20-27s] PROOF/BENEFIT: Show result or key benefit
[27-30s] CTA: Clear call to action`,
      45: `[0-3s] HOOK: Stop the scroll, create curiosity
[3-10s] PROBLEM: Agitate the pain point deeply
[10-20s] SOLUTION: Present the product as the answer
[20-30s] PROOF: Social proof, testimonial, or result
[30-40s] BENEFIT: Key benefit reinforcement
[40-45s] CTA: Clear call to action with urgency`,
      60: `[0-3s] HOOK: Stop the scroll, create curiosity
[3-12s] PROBLEM: Deep problem agitation
[12-25s] MECHANISM: Explain how/why it works
[25-40s] SOLUTION + PROOF: Present product with evidence
[40-52s] BENEFITS: Stack 2-3 key benefits
[52-60s] CTA: Clear call to action with urgency`,
    };

    return structures[duration] || structures[30];
  }

  /**
   * Extract comma-separated list from AI response
   */
  private extractListFromResponse(response: string, label: string): string[] | null {
    const match = response.match(new RegExp(`${label}:\\s*(.+?)(?=\\n|$)`, 'i'));
    if (!match) return null;

    return match[1]
      .split(',')
      .map((item) => item.trim().toLowerCase().replace(/\s+/g, '_'))
      .filter((item) => item.length > 0);
  }
}

// ============================================================================
// Exports
// ============================================================================

export {
  CORE_ANGLES,
  getAngleById,
  type AnglePattern,
  HOOK_TYPES,
  getHookById,
  type HookTemplate,
  generateHookVariations,
  VISUAL_STYLES,
  getStyleById,
  type VisualStyle,
  QUICK_REFERENCE,
  TESTING_PRIORITY,
};
