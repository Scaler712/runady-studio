/**
 * AI Influencer Script Psychology Framework
 *
 * Based on Life Force 8, Mental Movies, and Reframe patterns for
 * high-converting influencer scripts.
 */

// ============================================================================
// Life Force 8 - Universal Human Desires
// ============================================================================

export interface LifeForce {
  id: string;
  name: string;
  description: string;
  triggers: string[];
  hookStarters: string[];
  niches: string[];
}

export const LIFE_FORCE_8: LifeForce[] = [
  {
    id: 'survival',
    name: 'Survival, Life Extension',
    description: 'The desire to live long, avoid death, and maintain health',
    triggers: ['health scares', 'aging fears', 'mortality reminders', 'safety concerns'],
    hookStarters: [
      'What if I told you the one thing destroying your health...',
      'The silent killer nobody talks about...',
      'I almost didn\'t catch this in time...',
    ],
    niches: ['health', 'fitness', 'nutrition', 'supplements', 'wellness'],
  },
  {
    id: 'food_drink',
    name: 'Enjoyment of Food & Drink',
    description: 'The pleasure derived from eating and drinking',
    triggers: ['cravings', 'comfort', 'social eating', 'taste memories'],
    hookStarters: [
      'This changed how I eat forever...',
      'The one food that actually...',
      'What I discovered about my relationship with food...',
    ],
    niches: ['nutrition', 'cooking', 'weight loss', 'wellness', 'lifestyle'],
  },
  {
    id: 'fear_free',
    name: 'Freedom from Fear, Pain, Danger',
    description: 'The desire to avoid pain and feel safe',
    triggers: ['anxiety', 'stress', 'overwhelm', 'uncertainty', 'fear of failure'],
    hookStarters: [
      'I was terrified until I realized...',
      'The anxiety I felt every day was...',
      'What I wish someone told me when I was scared...',
    ],
    niches: ['mindset', 'anxiety', 'personal_dev', 'spiritual', 'relationships'],
  },
  {
    id: 'sexual',
    name: 'Sexual Companionship',
    description: 'The desire for romantic and physical connection',
    triggers: ['loneliness', 'desire', 'attraction', 'connection'],
    hookStarters: [
      'The real reason your relationships struggle...',
      'What I learned about attraction the hard way...',
      'Nobody told me this about connection...',
    ],
    niches: ['relationships', 'dating', 'confidence', 'self-improvement'],
  },
  {
    id: 'comfort',
    name: 'Comfortable Living Conditions',
    description: 'The desire for physical comfort and ease',
    triggers: ['discomfort', 'inconvenience', 'frustration', 'lifestyle upgrade'],
    hookStarters: [
      'I finally stopped struggling with...',
      'The upgrade that changed my daily life...',
      'Why I wish I did this sooner...',
    ],
    niches: ['lifestyle', 'home', 'productivity', 'finance', 'business'],
  },
  {
    id: 'superiority',
    name: 'Superiority, Winning, Keeping Up',
    description: 'The desire to be better, achieve, and compete',
    triggers: ['comparison', 'achievement', 'recognition', 'status'],
    hookStarters: [
      'How I finally got ahead of everyone else...',
      'The unfair advantage nobody talks about...',
      'What separates the successful from everyone else...',
    ],
    niches: ['business', 'finance', 'fitness', 'career', 'personal_dev'],
  },
  {
    id: 'loved_ones',
    name: 'Care & Protection of Loved Ones',
    description: 'The desire to protect and provide for family',
    triggers: ['family', 'children', 'legacy', 'responsibility', 'protection'],
    hookStarters: [
      'For my kids, I had to figure this out...',
      'I couldn\'t let my family down again...',
      'What being a parent taught me about...',
    ],
    niches: ['parenting', 'finance', 'health', 'relationships', 'lifestyle'],
  },
  {
    id: 'approval',
    name: 'Social Approval',
    description: 'The desire to be accepted, respected, and valued',
    triggers: ['judgment', 'fitting in', 'reputation', 'respect', 'belonging'],
    hookStarters: [
      'I was tired of being seen as...',
      'When people started noticing the change...',
      'What they don\'t tell you about being respected...',
    ],
    niches: ['confidence', 'personal_dev', 'business', 'relationships', 'career'],
  },
];

// ============================================================================
// Script Types with Structure
// ============================================================================

export interface ScriptTypeConfig {
  id: string;
  name: string;
  description: string;
  structure: {
    hook: string;
    body: string;
    close: string;
  };
  duration: string;
  bestFor: string[];
  example: string;
}

export const SCRIPT_TYPES: ScriptTypeConfig[] = [
  {
    id: 'hook_story',
    name: 'Hook-Story-Offer',
    description: 'Personal story that builds to a revelation',
    structure: {
      hook: 'Open loop or shocking statement that demands attention',
      body: 'Personal story with specific details, emotional journey, and turning point',
      close: 'Revelation/lesson + soft CTA',
    },
    duration: '45-90 seconds',
    bestFor: ['authority building', 'trust', 'complex transformations'],
    example: 'I was $50,000 in debt at 25... [story] ... Here\'s what nobody told me about money...',
  },
  {
    id: 'pain_agitate',
    name: 'Pain-Agitate-Solve',
    description: 'Identify pain, make it worse, then offer relief',
    structure: {
      hook: 'Name the specific pain they feel right now',
      body: 'Agitate by showing consequences, what happens if they don\'t solve it',
      close: 'Present solution + clear next step',
    },
    duration: '30-60 seconds',
    bestFor: ['problem-aware audience', 'direct offers', 'urgency'],
    example: 'That 3pm energy crash isn\'t normal... [agitate] ... Here\'s what actually works...',
  },
  {
    id: 'transformation',
    name: 'Before-After-Bridge',
    description: 'Show the contrast between before and after states',
    structure: {
      hook: 'Relatable "before" state they\'re currently in',
      body: 'Paint the "after" picture in vivid detail',
      close: 'Bridge: how to get from here to there',
    },
    duration: '30-60 seconds',
    bestFor: ['aspirational content', 'lifestyle', 'visual transformations'],
    example: 'This time last year I couldn\'t... Now I... The difference was...',
  },
  {
    id: 'social_proof',
    name: 'Social Proof Story',
    description: 'Use others\' success to prove possibility',
    structure: {
      hook: 'Results someone achieved (specific)',
      body: 'Their situation before + what they did',
      close: 'If they can, you can too + how to start',
    },
    duration: '30-45 seconds',
    bestFor: ['testimonials', 'case studies', 'community building'],
    example: 'My client Sarah just hit $10K months... She started with zero followers...',
  },
  {
    id: 'authority',
    name: 'Authority Drop',
    description: 'Establish credibility then deliver value',
    structure: {
      hook: 'Credential or result that demands respect',
      body: 'Insider knowledge or contrarian take',
      close: 'Action they can take right now',
    },
    duration: '30-45 seconds',
    bestFor: ['experts', 'coaches', 'thought leadership'],
    example: 'After 10 years in [industry], here\'s what I\'d tell my younger self...',
  },
  {
    id: 'curiosity',
    name: 'Curiosity Gap',
    description: 'Create an information gap they need to fill',
    structure: {
      hook: 'Incomplete information that creates tension',
      body: 'Build anticipation while providing value',
      close: 'Payoff + deeper dive opportunity',
    },
    duration: '15-30 seconds',
    bestFor: ['viral content', 'awareness', 'list building'],
    example: 'The one thing rich people do that broke people don\'t... [reveal at end]',
  },
  {
    id: 'comparison',
    name: 'This vs That',
    description: 'Compare two approaches to highlight the right one',
    structure: {
      hook: 'Common mistake vs. what works',
      body: 'Why the old way fails + why the new way wins',
      close: 'Simple switch they can make',
    },
    duration: '30-45 seconds',
    bestFor: ['educational', 'myth-busting', 'differentiation'],
    example: 'Stop doing [X], start doing [Y] instead. Here\'s why...',
  },
  {
    id: 'lifestyle',
    name: 'Day in the Life',
    description: 'Show your lifestyle to inspire aspiration',
    structure: {
      hook: 'Engaging moment from your day',
      body: 'Walk through routine with lessons woven in',
      close: 'What makes this possible + invitation',
    },
    duration: '60-90 seconds',
    bestFor: ['lifestyle branding', 'relatability', 'community'],
    example: 'My morning routine that changed everything... [walk through]',
  },
  {
    id: 'tutorial',
    name: 'Quick Tutorial',
    description: 'Teach one specific skill or hack',
    structure: {
      hook: 'Result they\'ll achieve by the end',
      body: 'Step-by-step breakdown with tips',
      close: 'Summary + share for more',
    },
    duration: '30-60 seconds',
    bestFor: ['education', 'skill-based niches', 'saves/shares'],
    example: 'In 60 seconds I\'ll show you how to... Step 1...',
  },
  {
    id: 'custom',
    name: 'Custom Script',
    description: 'Freestyle script for unique content needs',
    structure: {
      hook: 'Attention-grabbing opening',
      body: 'Value delivery in your style',
      close: 'Clear call to action',
    },
    duration: 'Variable',
    bestFor: ['experimental content', 'unique formats'],
    example: 'Custom format based on your needs',
  },
];

// ============================================================================
// Mental Movie Transforms
// ============================================================================

export interface MentalMovieTransform {
  id: string;
  name: string;
  description: string;
  pattern: string;
  example: string;
}

export const MENTAL_MOVIE_TRANSFORMS: MentalMovieTransform[] = [
  {
    id: 'sensory',
    name: 'Sensory Immersion',
    description: 'Paint a picture using all five senses',
    pattern: 'Imagine [seeing]... [hearing]... [feeling]...',
    example: 'Imagine waking up to the sound of waves, feeling the warm sun on your face, smelling the ocean air...',
  },
  {
    id: 'future_pace',
    name: 'Future Pacing',
    description: 'Transport them to their ideal future',
    pattern: 'Picture yourself [timeframe from now]... You\'re [doing what]... [feeling what]...',
    example: 'Picture yourself 6 months from now. You\'re checking your bank account and smiling. The stress is gone.',
  },
  {
    id: 'contrast',
    name: 'Contrast Frame',
    description: 'Show the gap between now and possibility',
    pattern: 'Right now you\'re [current state]. But imagine if [future state]...',
    example: 'Right now you\'re dreading Monday. But imagine if you actually looked forward to your work...',
  },
  {
    id: 'specific_moment',
    name: 'Specific Moment',
    description: 'Zoom into one powerful moment',
    pattern: 'That moment when [specific scenario]... That\'s when everything changes.',
    example: 'That moment when your kid looks up at you and says "I want to be like you when I grow up"... That\'s when everything changes.',
  },
  {
    id: 'day_in_life',
    name: 'Day in the Life',
    description: 'Walk through an ideal day',
    pattern: 'Your morning starts with [X]. By noon, you\'re [Y]. Evening comes and [Z]...',
    example: 'Your morning starts with energy, not dread. By noon, you\'ve done more than you used to do all day. Evening comes and you actually have time for family.',
  },
  {
    id: 'identity_shift',
    name: 'Identity Shift',
    description: 'Help them see themselves differently',
    pattern: 'You\'re not [old identity]. You\'re [new identity].',
    example: 'You\'re not someone who\'s bad with money. You\'re someone who was never taught how it really works.',
  },
];

// ============================================================================
// Reframe Patterns
// ============================================================================

export interface ReframePattern {
  id: string;
  name: string;
  description: string;
  pattern: string;
  example: string;
  bestFor: string[];
}

export const REFRAME_PATTERNS: ReframePattern[] = [
  {
    id: 'not_your_fault',
    name: 'Not Your Fault',
    description: 'Remove blame and shame from the equation',
    pattern: 'It\'s not that you\'re [negative]... You just [missing piece].',
    example: 'It\'s not that you\'re lazy... You just haven\'t found what actually motivates you.',
    bestFor: ['shame-heavy topics', 'beginners', 'trust building'],
  },
  {
    id: 'hidden_truth',
    name: 'Hidden Truth',
    description: 'Reveal information they didn\'t have',
    pattern: 'What they don\'t tell you is [truth]... The real reason is [insight].',
    example: 'What they don\'t tell you about diets is that willpower isn\'t the problem. The real reason they fail is...',
    bestFor: ['contrarian takes', 'authority building', 'education'],
  },
  {
    id: 'cost_of_inaction',
    name: 'Cost of Inaction',
    description: 'Make not changing the painful choice',
    pattern: 'Doing nothing isn\'t safe. Every day you wait, you\'re losing [specific cost].',
    example: 'Doing nothing isn\'t safe. Every day you wait, you\'re losing $300 in missed opportunities.',
    bestFor: ['urgency', 'fence-sitters', 'high-ticket'],
  },
  {
    id: 'smaller_than_thought',
    name: 'Smaller Than You Think',
    description: 'Make the solution seem achievable',
    pattern: 'This isn\'t about [big scary thing]. It\'s just about [small first step].',
    example: 'This isn\'t about completely changing your life. It\'s just about one small decision today.',
    bestFor: ['overwhelmed audience', 'beginners', 'big transformations'],
  },
  {
    id: 'identity_reframe',
    name: 'Identity Upgrade',
    description: 'Shift how they see themselves',
    pattern: 'You\'re not [limiting label]. You\'re someone who [empowering frame].',
    example: 'You\'re not bad with money. You\'re someone who\'s about to break a generational pattern.',
    bestFor: ['mindset shifts', 'long-term transformation', 'community'],
  },
  {
    id: 'comparison_flip',
    name: 'Comparison Flip',
    description: 'Turn their perceived weakness into strength',
    pattern: 'What you see as [weakness] is actually [strength].',
    example: 'What you see as being too sensitive is actually your superpower for connection.',
    bestFor: ['confidence building', 'unique positioning', 'self-acceptance'],
  },
];

// ============================================================================
// Emotional Journey
// ============================================================================

export interface EmotionalJourney {
  stage: string;
  emotion: string;
  purpose: string;
  example: string;
}

export const EMOTIONAL_JOURNEY: EmotionalJourney[] = [
  {
    stage: 'Hook',
    emotion: 'Curiosity or Recognition',
    purpose: 'Stop the scroll, create "that\'s me" moment',
    example: '"If you\'ve ever felt like you\'re working hard but going nowhere..."',
  },
  {
    stage: 'Agitation',
    emotion: 'Pain or Frustration',
    purpose: 'Make them feel the cost of the problem',
    example: '"And the worst part? Every day it gets a little worse..."',
  },
  {
    stage: 'Shift',
    emotion: 'Hope or Relief',
    purpose: 'Open the possibility of change',
    example: '"But here\'s what I discovered that changed everything..."',
  },
  {
    stage: 'Proof',
    emotion: 'Trust or Belief',
    purpose: 'Make them believe it\'s possible for them',
    example: '"And it\'s not just me - hundreds of people have..."',
  },
  {
    stage: 'Close',
    emotion: 'Motivation or Urgency',
    purpose: 'Move them to action',
    example: '"The only question is: are you ready to..."',
  },
];

// ============================================================================
// Helper Functions
// ============================================================================

export function getLifeForceById(id: string): LifeForce | undefined {
  return LIFE_FORCE_8.find((lf) => lf.id === id);
}

export function getLifeForcesForNiche(niche: string): LifeForce[] {
  const normalizedNiche = niche.toLowerCase().replace(/[^a-z]/g, '');
  return LIFE_FORCE_8.filter((lf) =>
    lf.niches.some((n) => n.includes(normalizedNiche) || normalizedNiche.includes(n))
  );
}

export function getScriptTypeConfig(id: string): ScriptTypeConfig | undefined {
  return SCRIPT_TYPES.find((st) => st.id === id);
}

export function getMentalMovieById(id: string): MentalMovieTransform | undefined {
  return MENTAL_MOVIE_TRANSFORMS.find((mm) => mm.id === id);
}

export function getReframeById(id: string): ReframePattern | undefined {
  return REFRAME_PATTERNS.find((rp) => rp.id === id);
}

export function getReframesForContext(context: string): ReframePattern[] {
  const normalizedContext = context.toLowerCase();
  return REFRAME_PATTERNS.filter((rp) =>
    rp.bestFor.some((bf) => normalizedContext.includes(bf) || bf.includes(normalizedContext))
  );
}

// ============================================================================
// Script Checklist for Validation
// ============================================================================

export interface ScriptChecklistItem {
  id: string;
  category: string;
  question: string;
  weight: number;
}

export const SCRIPT_CHECKLIST: ScriptChecklistItem[] = [
  // Hook (25% of score)
  { id: 'hook_stops_scroll', category: 'hook', question: 'Does the hook stop the scroll in 3 seconds?', weight: 8 },
  { id: 'hook_creates_curiosity', category: 'hook', question: 'Does it create curiosity or recognition?', weight: 8 },
  { id: 'hook_specific', category: 'hook', question: 'Is it specific rather than generic?', weight: 9 },

  // Mental Movie (20% of score)
  { id: 'mm_vivid', category: 'mental_movie', question: 'Does it paint a vivid picture?', weight: 7 },
  { id: 'mm_sensory', category: 'mental_movie', question: 'Does it engage multiple senses?', weight: 6 },
  { id: 'mm_future', category: 'mental_movie', question: 'Does it transport them to their desired future?', weight: 7 },

  // Reframe (15% of score)
  { id: 'reframe_present', category: 'reframe', question: 'Is there a clear reframe or shift in perspective?', weight: 8 },
  { id: 'reframe_belief', category: 'reframe', question: 'Does it challenge a limiting belief?', weight: 7 },

  // Emotion (25% of score)
  { id: 'emotion_journey', category: 'emotion', question: 'Does it take them on an emotional journey?', weight: 8 },
  { id: 'emotion_pain', category: 'emotion', question: 'Does it connect with their pain points?', weight: 8 },
  { id: 'emotion_hope', category: 'emotion', question: 'Does it create hope or relief?', weight: 9 },

  // Voice Match (15% of score)
  { id: 'voice_authentic', category: 'voice', question: 'Does it sound authentic and conversational?', weight: 8 },
  { id: 'voice_consistent', category: 'voice', question: 'Is the tone consistent throughout?', weight: 7 },
];

export function calculateValidationScores(
  answers: Record<string, boolean>
): { hook_score: number; mental_movie_score: number; reframe_score: number; emotion_score: number; voice_match_score: number } {
  const categories = {
    hook: { total: 0, earned: 0 },
    mental_movie: { total: 0, earned: 0 },
    reframe: { total: 0, earned: 0 },
    emotion: { total: 0, earned: 0 },
    voice: { total: 0, earned: 0 },
  };

  for (const item of SCRIPT_CHECKLIST) {
    const category = categories[item.category as keyof typeof categories];
    category.total += item.weight;
    if (answers[item.id]) {
      category.earned += item.weight;
    }
  }

  return {
    hook_score: Math.round((categories.hook.earned / categories.hook.total) * 10),
    mental_movie_score: Math.round((categories.mental_movie.earned / categories.mental_movie.total) * 10),
    reframe_score: Math.round((categories.reframe.earned / categories.reframe.total) * 10),
    emotion_score: Math.round((categories.emotion.earned / categories.emotion.total) * 10),
    voice_match_score: Math.round((categories.voice.earned / categories.voice.total) * 10),
  };
}
