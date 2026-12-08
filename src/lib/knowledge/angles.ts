/**
 * Core Angle Patterns for Ad Creative Generation
 *
 * Every product can be sold from 8 different angles.
 * Generate 5 minimum per product, test top 3.
 */

export interface AnglePattern {
  id: string;
  pattern_type: string;
  name: string;
  description: string;
  formula: string;
  when_to_use: string;
  visual_direction: string;
  example_hooks: string[];
  industries: string[];
  audience_temps: string[];
}

export const CORE_ANGLES: AnglePattern[] = [
  {
    id: 'problem_focused',
    pattern_type: 'problem_focused',
    name: 'Problem-Focused',
    description: 'Lead with the pain they\'re experiencing right now',
    formula: '"Still [doing frustrating thing]?" / "You know how [problem]?" / "If you\'re [suffering from X]..."',
    when_to_use: 'Aware audience who knows they have a problem but hasn\'t solved it',
    visual_direction: 'Show the struggle. Frustrated expressions, relatable scenarios, "caught in the act" moments.',
    example_hooks: [
      'Still staring at your ceiling at 2am?',
      'You know how you spend hours on ads that don\'t convert?',
      'If you\'re still manually tracking every lead...',
      'Tired of waking up exhausted every morning?',
      'Still using spreadsheets to manage your business?'
    ],
    industries: ['courses', 'health', 'productivity', 'saas', 'coaching'],
    audience_temps: ['aware', 'problem_aware']
  },
  {
    id: 'result_focused',
    pattern_type: 'result_focused',
    name: 'Result-Focused',
    description: 'Lead with the outcome they want. Skip the problem, show the destination.',
    formula: '"What [desired result] actually looks like" / "This is [outcome] in [timeframe]" / "Imagine [result]"',
    when_to_use: 'Aspirational products, transformation offers, desire-driven audiences',
    visual_direction: 'Show the "after." Happy state, achieved goal, lifestyle upgrade, tangible results.',
    example_hooks: [
      'What 8 hours of actual sleep feels like',
      'This is what $10k months actually look like',
      'Imagine waking up excited for Monday',
      'What clear skin looks like after 30 days',
      'This is your business on autopilot'
    ],
    industries: ['lifestyle', 'fitness', 'courses', 'coaching', 'luxury'],
    audience_temps: ['desire_aware', 'solution_aware']
  },
  {
    id: 'proof_focused',
    pattern_type: 'proof_focused',
    name: 'Proof-Focused',
    description: 'Lead with evidence. Testimonial, numbers, before/after, social proof.',
    formula: '"I tried [X alternatives], this actually worked" / "[Number] people [achieved result]" / "Before/after [timeframe]"',
    when_to_use: 'Skeptical audiences, saturated markets, higher price points needing credibility',
    visual_direction: 'Real results. Screenshots, transformations, faces of real customers, specific numbers.',
    example_hooks: [
      'I tried melatonin, magnesium, and those $200 mattress toppers. This $47 course actually fixed it.',
      '38,000 people fixed their sleep with this',
      'Before/after 30 days of using this system',
      'My clients added $50k in revenue using this exact strategy',
      '217 students made their first $1k this month'
    ],
    industries: ['courses', 'health', 'saas', 'coaching', 'e-commerce'],
    audience_temps: ['skeptical', 'comparison_shopping', 'solution_aware']
  },
  {
    id: 'process_focused',
    pattern_type: 'process_focused',
    name: 'Process-Focused',
    description: 'Lead with the "how." Show the method, steps, or mechanism.',
    formula: '"The [X]-step method to [result]" / "How [result] actually works" / "The system behind [outcome]"',
    when_to_use: 'Logical buyers, info products, audiences who need to understand before buying',
    visual_direction: 'Steps, frameworks, diagrams, "behind the scenes" of the method.',
    example_hooks: [
      'The 3-step protocol that fixed my sleep in 5 days (no pills, no apps)',
      'How I generate 50 leads per week on autopilot',
      'The exact system behind $100k launches',
      'Here\'s the 5-minute morning routine that changed everything',
      'The framework that turns cold traffic into buyers'
    ],
    industries: ['courses', 'saas', 'consulting', 'coaching', 'b2b'],
    audience_temps: ['analytical', 'research_mode', 'solution_aware']
  },
  {
    id: 'story_focused',
    pattern_type: 'story_focused',
    name: 'Story-Focused',
    description: 'Lead with narrative. Personal journey, customer story, origin story.',
    formula: '"I used to [past state]. Now I [current state]." / "3 months ago I was [struggle]..." / "The moment I realized..."',
    when_to_use: 'Emotional products, building connection, cold audiences who need relatability first',
    visual_direction: 'Documentary feel, personal moments, journey progression, authentic settings.',
    example_hooks: [
      '6 months ago I was falling asleep in meetings. Last week my boss asked what changed.',
      'I used to dread opening my inbox. Now I look forward to it.',
      '3 months ago I was $40k in debt. Here\'s what happened.',
      'The moment I realized everything I knew about marketing was wrong',
      'A year ago I almost quit. Then I found this.'
    ],
    industries: ['coaching', 'courses', 'health', 'personal_development', 'finance'],
    audience_temps: ['cold', 'emotional', 'skeptical']
  },
  {
    id: 'comparison_focused',
    pattern_type: 'comparison_focused',
    name: 'Comparison-Focused',
    description: 'Lead with contrast. Your solution vs alternatives, old way vs new way, you vs them.',
    formula: '"Why [alternative] doesn\'t work" / "[Your solution] vs [common alternative]" / "Stop [old way], start [new way]"',
    when_to_use: 'Competitive markets, positioning against known alternatives, price justification',
    visual_direction: 'Side-by-side comparisons, "this not that," crossing out alternatives.',
    example_hooks: [
      'Why melatonin is making your sleep worse (and what to do instead)',
      'Spreadsheets vs. This CRM (there\'s no comparison)',
      'Stop cold calling. Start doing this instead.',
      'Why your $200/month software is costing you money',
      'The difference between $5k months and $50k months'
    ],
    industries: ['saas', 'courses', 'health', 'b2b', 'e-commerce'],
    audience_temps: ['comparison_shopping', 'frustrated_with_alternatives', 'solution_aware']
  },
  {
    id: 'urgency_focused',
    pattern_type: 'urgency_focused',
    name: 'Urgency-Focused',
    description: 'Lead with time pressure. Why now, what\'s at stake, cost of waiting.',
    formula: '"The longer you wait, the worse [problem] gets" / "In [timeframe], you\'ll wish you started today" / "[Limited element] ends [when]"',
    when_to_use: 'Procrastinators, fence-sitters, limited offers, compounding problems',
    visual_direction: 'Clocks, calendars, "before it\'s too late" imagery, consequence visualization.',
    example_hooks: [
      'Every night you don\'t fix this, you\'re losing 2 IQ points to sleep debt',
      'In 6 months, you\'ll wish you started today',
      'The algorithm is changing. Creators who don\'t adapt are dying.',
      'Price goes up Friday at midnight',
      'Every day without this system costs you $500'
    ],
    industries: ['courses', 'coaching', 'saas', 'events', 'limited_offers'],
    audience_temps: ['procrastinators', 'fence_sitters', 'deadline_driven']
  },
  {
    id: 'identity_focused',
    pattern_type: 'identity_focused',
    name: 'Identity-Focused',
    description: 'Lead with who they are or want to become. Tribe, aspiration, self-image.',
    formula: '"For [identity] who want [outcome]" / "If you\'re the type who [trait]..." / "Join [number] [identity] who..."',
    when_to_use: 'Lifestyle products, community offers, status-driven purchases',
    visual_direction: 'Aspirational people, tribe imagery, "people like us" scenarios.',
    example_hooks: [
      'High performers don\'t push through exhaustion. They fix their sleep.',
      'For entrepreneurs who refuse to trade time for money',
      'If you\'re the type who always wants to optimize...',
      'Join 5,000+ founders who\'ve automated their business',
      'Built for creators who take their craft seriously'
    ],
    industries: ['lifestyle', 'luxury', 'courses', 'community', 'coaching'],
    audience_temps: ['aspirational', 'tribe_seeking', 'identity_driven']
  }
];

/**
 * Get angle by ID
 */
export function getAngleById(id: string): AnglePattern | undefined {
  return CORE_ANGLES.find(angle => angle.id === id);
}

/**
 * Get angles suitable for a specific industry
 */
export function getAnglesByIndustry(industry: string): AnglePattern[] {
  return CORE_ANGLES.filter(angle =>
    angle.industries.includes(industry.toLowerCase())
  );
}

/**
 * Get angles suitable for a specific audience temperature
 */
export function getAnglesByAudienceTemp(temp: string): AnglePattern[] {
  return CORE_ANGLES.filter(angle =>
    angle.audience_temps.includes(temp.toLowerCase())
  );
}

/**
 * Get recommended test order based on product type
 */
export function getRecommendedTestOrder(productType: string): string[] {
  const recommendations: Record<string, string[]> = {
    course: ['problem_focused', 'proof_focused', 'story_focused'],
    saas: ['problem_focused', 'process_focused', 'comparison_focused'],
    coaching: ['story_focused', 'result_focused', 'proof_focused'],
    health: ['problem_focused', 'proof_focused', 'result_focused'],
    lifestyle: ['result_focused', 'identity_focused', 'story_focused'],
    b2b: ['process_focused', 'proof_focused', 'comparison_focused'],
    ecommerce: ['proof_focused', 'comparison_focused', 'urgency_focused'],
  };

  return recommendations[productType.toLowerCase()] || ['problem_focused', 'result_focused', 'proof_focused'];
}
