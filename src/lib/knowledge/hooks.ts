/**
 * Hook Templates for Ad Creative Generation
 *
 * Hooks stop the scroll. 3-7 seconds spoken, 5-12 words written.
 * Every hook must have: specific detail + emotional trigger + curiosity element.
 */

export interface HookTemplate {
  id: string;
  hook_type: string;
  name: string;
  formula: string;
  why_it_works: string;
  variation_levers: {
    specificity?: string;
    emotion?: string[];
    number_specificity?: string;
    result_specificity?: string;
    time_frame?: string[];
    consequence_type?: string[];
    contrast_intensity?: string;
    authority_to_challenge?: string[];
    reveal_intensity?: string[];
    barriers_to_remove?: string[];
    solution_simplicity?: string[];
    situation_specificity?: string[];
    inclusion_feeling?: string[];
  };
  examples: string[];
  energy_level: number;
  best_for: string[];
}

export const HOOK_TYPES: HookTemplate[] = [
  {
    id: 'problem_solution',
    hook_type: 'problem_solution',
    name: 'Problem-Solution Hook',
    formula: '"You know how [specific relatable problem]? Here\'s [solution]"',
    why_it_works: 'Immediate identification + promise of resolution',
    variation_levers: {
      specificity: '"can\'t sleep" -> "still awake at 2am staring at your phone"',
      emotion: ['frustration', 'exhaustion', 'desperation', 'embarrassment', 'overwhelm']
    },
    examples: [
      'You know how you\'re exhausted but can\'t fall asleep? I fixed that.',
      'Tired of writing ad copy that no one clicks? Watch this.',
      'Can\'t lose weight no matter what you try? Here\'s why.',
      'Spending hours on tasks that should take minutes? There\'s a better way.',
      'Your emails going to spam? This is the fix.',
      'Still chasing clients who ghost you? Stop doing that.'
    ],
    energy_level: 6,
    best_for: ['health', 'productivity', 'courses', 'saas', 'coaching']
  },
  {
    id: 'curiosity_gap',
    hook_type: 'curiosity_gap',
    name: 'Curiosity Gap Hook',
    formula: '"There\'s a reason [problem happens], and it\'s not what you think"',
    why_it_works: 'Challenges assumptions + creates information gap they need to close',
    variation_levers: {
      authority_to_challenge: ['mattress', 'diet', 'genetics', 'algorithm', 'doctors', 'gurus'],
      reveal_intensity: ['not what you think', 'nobody talks about', 'the hidden reason', 'what they won\'t tell you']
    },
    examples: [
      'There\'s a reason you can\'t sleep, and it has nothing to do with your mattress.',
      'The real reason your ads aren\'t converting (it\'s not the copy).',
      'Why you\'re always tired even when you sleep 8 hours.',
      'The hidden reason your content isn\'t getting views.',
      'Why your "healthy" breakfast is making you fat.',
      'There\'s a reason you\'re not closing deals. It\'s not what you think.'
    ],
    energy_level: 5,
    best_for: ['courses', 'health', 'fitness', 'marketing', 'coaching']
  },
  {
    id: 'social_proof',
    hook_type: 'social_proof',
    name: 'Social Proof Hook',
    formula: '"[Specific number] people [achieved result] with [thing]"',
    why_it_works: 'FOMO + credibility through volume',
    variation_levers: {
      number_specificity: '38,000 > "thousands"',
      result_specificity: '"made $1k" > "made money"',
      time_frame: ['this month', 'in 30 days', 'last week', 'in just 7 days']
    },
    examples: [
      '38,000 people fixed their sleep with this $9 supplement.',
      '217 students made their first $1k this month using this method.',
      'This ad generated $2.3M in sales. Here\'s the exact structure.',
      '5,000+ businesses use this to automate their lead gen.',
      'Over 10,000 creators switched to this tool last quarter.',
      '847 founders built their MVP using this framework.'
    ],
    energy_level: 7,
    best_for: ['courses', 'saas', 'e-commerce', 'communities', 'coaching']
  },
  {
    id: 'urgency',
    hook_type: 'urgency',
    name: 'Urgency Hook',
    formula: '"[Negative consequence] the longer you wait"',
    why_it_works: 'Pain of inaction > pain of action',
    variation_levers: {
      consequence_type: ['health', 'money', 'time', 'opportunity', 'relationships'],
      time_frame: ['every day', 'every night', 'this week', 'each month', 'every hour']
    },
    examples: [
      'Your sleep problems get worse every night you don\'t fix this.',
      'Every day without this system, you\'re leaving $500 on the table.',
      'The algorithm is changing. Creators who don\'t adapt are dying.',
      'Your competitors are already using this. How long will you wait?',
      'Every month you delay costs you 10 potential clients.',
      'The longer you ignore this, the harder it gets to fix.'
    ],
    energy_level: 8,
    best_for: ['limited_offers', 'health', 'saas', 'coaching', 'events']
  },
  {
    id: 'personal_transformation',
    hook_type: 'personal_transformation',
    name: 'Personal Transformation Hook',
    formula: '"I [past state]. Now I [current state]. Here\'s how."',
    why_it_works: 'Proof + relatability + curiosity about the method',
    variation_levers: {
      contrast_intensity: 'bigger gap = more compelling',
      specificity: 'exact numbers, timeframes, situations add credibility'
    },
    examples: [
      'I used to lie awake for hours. Now I fall asleep in 10 minutes.',
      'I was making $3k/month. Last month I made $47k. Same product.',
      '6 months ago I was 40lbs heavier. This is what I ate.',
      'I went from 0 to 100k followers in 90 days. Here\'s the strategy.',
      'I used to work 80 hours a week. Now I work 20 and make more.',
      'My business was failing. 6 months later, I sold it for $2M.'
    ],
    energy_level: 7,
    best_for: ['courses', 'coaching', 'fitness', 'health', 'business']
  },
  {
    id: 'contrarian_authority',
    hook_type: 'contrarian_authority',
    name: 'Contrarian/Authority Hook',
    formula: '"[Authority/common belief] is wrong about [topic]"',
    why_it_works: 'Pattern interrupt + insider knowledge appeal',
    variation_levers: {
      authority_to_challenge: ['doctors', 'gurus', 'experts', 'everyone', 'your coach', 'the industry'],
      reveal_intensity: ['don\'t want you to know', 'won\'t tell you', 'is lying about', 'got completely wrong']
    },
    examples: [
      'Sleep doctors don\'t want you to know this.',
      'Everything you learned about dieting is backwards.',
      'Why I stopped following "best practices" (and 3x\'d my results).',
      'Marketing gurus are lying to you about funnels.',
      'Doctors got this completely wrong for 50 years.',
      'The advice everyone gives about pricing is destroying your business.'
    ],
    energy_level: 6,
    best_for: ['health', 'marketing', 'fitness', 'business', 'contrarian_brands']
  },
  {
    id: 'simplicity',
    hook_type: 'simplicity',
    name: 'Simplicity Hook',
    formula: '"[Desired result]. No [barrier 1]. No [barrier 2]. Just [simple solution]."',
    why_it_works: 'Removes objections before they form',
    variation_levers: {
      barriers_to_remove: ['cost', 'time', 'skill', 'equipment', 'prerequisites', 'experience', 'audience'],
      solution_simplicity: ['just this', 'one thing', '3 steps', 'this method', 'one tool']
    },
    examples: [
      'Fall asleep in 10 minutes. No pills. No meditation apps. Just this.',
      'Lose 10lbs this month. No gym. No calorie counting. Here\'s how.',
      'Make your first $1k online. No audience. No product. No experience.',
      'Build a website in 10 minutes. No code. No designers. No budget.',
      'Get 1000 followers a week. No paid ads. No viral content. Just this strategy.',
      'Close $10k deals. No cold calling. No hard selling. Just this script.'
    ],
    energy_level: 7,
    best_for: ['courses', 'saas', 'coaching', 'health', 'productivity']
  },
  {
    id: 'time_specific',
    hook_type: 'time_specific',
    name: 'Time-Specific Hook',
    formula: '"If you\'re [specific situation right now], you need this"',
    why_it_works: 'Hyper-targeting + "this is for ME" moment',
    variation_levers: {
      situation_specificity: ['time', 'location', 'recent event', 'current feeling', 'life stage'],
      inclusion_feeling: ['this is for you', 'you need this', 'don\'t scroll', 'pay attention']
    },
    examples: [
      'If you\'re reading this at 2am, you need to see this.',
      'If you just got rejected from another job, watch this.',
      'If your business made less than $10k last month, this is for you.',
      'If you\'re a new mom running on no sleep, I made this for you.',
      'If you just started your business and feel lost, don\'t scroll.',
      'If you\'ve been stuck at the same weight for months, pay attention.'
    ],
    energy_level: 6,
    best_for: ['health', 'courses', 'coaching', 'productivity', 'parenting']
  }
];

/**
 * Get hook by ID
 */
export function getHookById(id: string): HookTemplate | undefined {
  return HOOK_TYPES.find(hook => hook.id === id);
}

/**
 * Get hooks suitable for specific industries
 */
export function getHooksByIndustry(industry: string): HookTemplate[] {
  return HOOK_TYPES.filter(hook =>
    hook.best_for.includes(industry.toLowerCase())
  );
}

/**
 * Get hooks by energy level range
 */
export function getHooksByEnergyLevel(minLevel: number, maxLevel: number): HookTemplate[] {
  return HOOK_TYPES.filter(hook =>
    hook.energy_level >= minLevel && hook.energy_level <= maxLevel
  );
}

/**
 * Generate hook variations from a winning hook
 */
export function generateHookVariations(winningHook: string, hookType: string): string[] {
  const hook = getHookById(hookType);
  if (!hook) return [];

  const variations: string[] = [];
  const levers = hook.variation_levers;

  // This would be enhanced with actual variation logic
  // For now, return examples as variations
  return hook.examples.filter(ex => ex !== winningHook);
}

/**
 * Get recommended hooks for testing based on product and audience
 */
export function getRecommendedHooks(productType: string, audienceTemp: string): HookTemplate[] {
  const recommendations: Record<string, string[]> = {
    'course_cold': ['problem_solution', 'curiosity_gap', 'personal_transformation'],
    'course_warm': ['social_proof', 'simplicity', 'urgency'],
    'saas_cold': ['problem_solution', 'curiosity_gap', 'simplicity'],
    'saas_warm': ['social_proof', 'comparison', 'time_specific'],
    'coaching_cold': ['story', 'personal_transformation', 'curiosity_gap'],
    'coaching_warm': ['social_proof', 'urgency', 'simplicity'],
    'health_cold': ['problem_solution', 'curiosity_gap', 'contrarian_authority'],
    'health_warm': ['personal_transformation', 'social_proof', 'time_specific'],
  };

  const key = `${productType.toLowerCase()}_${audienceTemp.toLowerCase()}`;
  const hookIds = recommendations[key] || ['problem_solution', 'social_proof', 'simplicity'];

  return hookIds.map(id => getHookById(id)).filter((h): h is HookTemplate => h !== undefined);
}
