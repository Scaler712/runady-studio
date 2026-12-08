/**
 * Winner Multiplier System
 *
 * Helps users iterate on winning ads using the proven testing protocol.
 * Takes a winning ad and generates variations to scale results.
 */

import Anthropic from '@anthropic-ai/sdk';
import {
  UserWinningAd,
  AdIteration,
  createAdIteration,
  getAdIterations,
  updateUserWinningAd,
} from './supabase/skills-system';
import { CopywritingEngine, CopywritingContext } from './copywriting-engine';
import { HOOK_TYPES, getHookById } from './knowledge/hooks';
import { CORE_ANGLES, getAngleById } from './knowledge/angles';
import { VISUAL_STYLES, getStyleById } from './knowledge/styles';
import { TESTING_PRIORITY, TEST_SEQUENCE } from './knowledge';

// ============================================================================
// Types & Interfaces
// ============================================================================

export interface WinnerAnalysis {
  winningElements: {
    hook: { text: string; type: string; whyItWorks: string };
    angle: { id: string; name: string; effectiveness: string };
    visualStyle: { id: string; name: string; standoutElements: string[] };
  };
  performanceMetrics: {
    ctr?: number;
    conversionRate?: number;
    roas?: number;
    cpa?: number;
  };
  iterationOpportunities: {
    hookVariations: string[];
    angleVariations: string[];
    visualVariations: string[];
    formatVariations: string[];
  };
  testingPriority: string[];
}

export interface IterationConfig {
  type: 'hook' | 'visual' | 'format' | 'angle';
  count: number;
  constraints?: {
    keepElements?: string[];
    avoidElements?: string[];
    targetAudience?: string;
  };
}

export interface GeneratedIteration {
  id: string;
  type: 'hook' | 'visual' | 'format' | 'angle';
  content: {
    hookText?: string;
    script?: string;
    visualPrompt?: string;
    videoPrompt?: string;
  };
  rationale: string;
  expectedImpact: string;
  testingNotes: string;
}

export interface HookVariation {
  text: string;
  leverUsed: string;
  rationale: string;
}

export interface VisualVariation {
  prompt: string;
  variation: string;
  rationale: string;
}

export interface FormatVariation {
  format: 'static' | 'video' | 'carousel' | 'ugc';
  adaptedContent: string;
  rationale: string;
}

export interface AngleVariation {
  angleId: string;
  adaptedHook: string;
  adaptedScript: string;
  rationale: string;
}

export interface TestSequenceItem {
  type: string;
  description: string;
  expectedImpact: string;
}

export interface TestPlanItem {
  week: string;
  action: string;
  goal: string;
}

export interface TestSequenceResult {
  nextTest: TestSequenceItem;
  testPlan: TestPlanItem[];
  progress: { completed: number; remaining: number };
}

export interface IterationComparison {
  iterationId: string;
  type: string;
  performanceChange: number;
  metrics: {
    spend?: number;
    impressions?: number;
    clicks?: number;
    conversions?: number;
    revenue?: number;
    ctr?: number;
    cpa?: number;
    roas?: number;
  };
  recommendation: 'scale' | 'test_more' | 'pause';
}

export interface TrackingResult {
  performanceVsParent: number;
  isNewWinner: boolean;
}

// ============================================================================
// WinnerMultiplier Class
// ============================================================================

export class WinnerMultiplier {
  private copywritingEngine: CopywritingEngine;
  private anthropic: Anthropic;
  private model = 'claude-sonnet-4-20250514';

  constructor(apiKey?: string) {
    this.copywritingEngine = new CopywritingEngine(apiKey);
    this.anthropic = new Anthropic({
      apiKey: apiKey,
    });
  }

  // ==========================================================================
  // Core Analysis Methods
  // ==========================================================================

  /**
   * Analyze a winning ad to understand what makes it work
   */
  async analyzeWinner(
    ad: UserWinningAd,
    context: CopywritingContext
  ): Promise<WinnerAnalysis> {
    // Get hook template if available
    const hookTemplate = ad.hook_used ? getHookById(ad.hook_used) : null;
    const angle = ad.angle_used ? getAngleById(ad.angle_used) : null;
    const style = ad.visual_style ? getStyleById(ad.visual_style) : null;

    // Calculate performance metrics
    const ctr = ad.clicks && ad.impressions ? (ad.clicks / ad.impressions) * 100 : undefined;
    const conversionRate = ad.conversions && ad.clicks ? (ad.conversions / ad.clicks) * 100 : undefined;

    // Use Claude to analyze why the winning elements work
    const analysisPrompt = `Analyze this winning ad and explain why each element works.

WINNING AD DETAILS:
- Hook: "${ad.hook_used || 'Unknown'}"
- Angle: "${ad.angle_used || 'Unknown'}"
- Visual Style: "${ad.visual_style || 'Unknown'}"

PERFORMANCE:
- Spend: $${ad.spend || 0}
- Impressions: ${ad.impressions || 0}
- Clicks: ${ad.clicks || 0}
- Conversions: ${ad.conversions || 0}
- Revenue: $${ad.revenue || 0}
- CPA: $${ad.cpa || 'N/A'}
- ROAS: ${ad.roas || 'N/A'}x

PRODUCT: ${context.product.name}
${context.product.description}

AUDIENCE: ${context.audience.description}
Temperature: ${context.audience.temperature}

Analyze:
1. HOOK ANALYSIS: What emotional trigger does this hook use? Why does it stop the scroll?
2. ANGLE EFFECTIVENESS: Why does this angle resonate with this audience?
3. VISUAL STANDOUT: What makes this visual style effective for this product?
4. ITERATION OPPORTUNITIES: What specific variations should we test?

Output in this format:
HOOK_WHY_IT_WORKS: [explanation]
ANGLE_EFFECTIVENESS: [explanation]
VISUAL_STANDOUT_ELEMENTS: [element1], [element2], [element3]
HOOK_VARIATIONS: [idea1], [idea2], [idea3]
ANGLE_VARIATIONS: [id1], [id2], [id3]
VISUAL_VARIATIONS: [idea1], [idea2], [idea3]
FORMAT_VARIATIONS: [format1], [format2]
TESTING_PRIORITY: [priority1], [priority2], [priority3]`;

    const response = await this.anthropic.messages.create({
      model: this.model,
      max_tokens: 2000,
      messages: [{ role: 'user', content: analysisPrompt }],
    });

    const responseText = response.content[0].type === 'text' ? response.content[0].text : '';

    // Parse AI response
    const hookWhyItWorks = this.extractValue(responseText, 'HOOK_WHY_IT_WORKS') ||
      hookTemplate?.why_it_works || 'Effective hook with strong emotional trigger';
    const angleEffectiveness = this.extractValue(responseText, 'ANGLE_EFFECTIVENESS') ||
      'Resonates with target audience pain points';
    const visualStandout = this.extractList(responseText, 'VISUAL_STANDOUT_ELEMENTS') ||
      style?.visual_signature.elements || [];
    const hookVariations = this.extractList(responseText, 'HOOK_VARIATIONS') || [];
    const angleVariations = this.extractList(responseText, 'ANGLE_VARIATIONS') || [];
    const visualVariations = this.extractList(responseText, 'VISUAL_VARIATIONS') || [];
    const formatVariations = this.extractList(responseText, 'FORMAT_VARIATIONS') || ['video', 'static'];
    const testingPriority = this.extractList(responseText, 'TESTING_PRIORITY') ||
      ['hook_variations', 'visual_variations', 'angle_variations'];

    return {
      winningElements: {
        hook: {
          text: ad.hook_used || '',
          type: hookTemplate?.hook_type || 'unknown',
          whyItWorks: hookWhyItWorks,
        },
        angle: {
          id: ad.angle_used || '',
          name: angle?.name || 'Unknown',
          effectiveness: angleEffectiveness,
        },
        visualStyle: {
          id: ad.visual_style || '',
          name: style?.display_name || 'Unknown',
          standoutElements: visualStandout,
        },
      },
      performanceMetrics: {
        ctr,
        conversionRate,
        roas: ad.roas || undefined,
        cpa: ad.cpa || undefined,
      },
      iterationOpportunities: {
        hookVariations,
        angleVariations,
        visualVariations,
        formatVariations,
      },
      testingPriority,
    };
  }

  // ==========================================================================
  // Iteration Generation Methods
  // ==========================================================================

  /**
   * Generate iterations based on the Winner Iteration Protocol
   */
  async generateIterations(
    winner: UserWinningAd,
    config: IterationConfig,
    context: CopywritingContext
  ): Promise<GeneratedIteration[]> {
    const { type, count, constraints } = config;

    switch (type) {
      case 'hook':
        const hookVars = await this.generateHookVariations(
          winner.hook_used || '',
          winner.hook_used || 'problem_solution',
          context,
          count
        );
        return hookVars.map((hv, i) => ({
          id: `hook_${Date.now()}_${i}`,
          type: 'hook' as const,
          content: { hookText: hv.text },
          rationale: hv.rationale,
          expectedImpact: '50-200% performance swing (Tier 1)',
          testingNotes: `Lever used: ${hv.leverUsed}. Test against winning hook with same creative.`,
        }));

      case 'visual':
        const visualVars = await this.generateVisualVariations(
          winner.visual_style || 'professional_mockup',
          context,
          count
        );
        return visualVars.map((vv, i) => ({
          id: `visual_${Date.now()}_${i}`,
          type: 'visual' as const,
          content: { visualPrompt: vv.prompt },
          rationale: vv.rationale,
          expectedImpact: '50-200% performance swing (Tier 1)',
          testingNotes: `Variation: ${vv.variation}. Keep winning hook and copy.`,
        }));

      case 'format':
        const formatVars = await this.generateFormatVariations(
          { hook: winner.hook_used || '', script: '' },
          context
        );
        return formatVars.map((fv, i) => ({
          id: `format_${Date.now()}_${i}`,
          type: 'format' as const,
          content: { script: fv.adaptedContent },
          rationale: fv.rationale,
          expectedImpact: '20-50% performance swing (Tier 2)',
          testingNotes: `Format: ${fv.format}. Adapted from winning content.`,
        }));

      case 'angle':
        const angleVars = await this.generateAngleVariations(
          winner.angle_used || 'problem_focused',
          context,
          count
        );
        return angleVars.map((av, i) => ({
          id: `angle_${Date.now()}_${i}`,
          type: 'angle' as const,
          content: { hookText: av.adaptedHook, script: av.adaptedScript },
          rationale: av.rationale,
          expectedImpact: '30-100% performance swing (Tier 1)',
          testingNotes: `Angle: ${av.angleId}. Same product, different messaging approach.`,
        }));

      default:
        return [];
    }
  }

  /**
   * Generate hook variations (Tier 1 - highest impact)
   */
  async generateHookVariations(
    winningHook: string,
    hookType: string,
    context: CopywritingContext,
    count: number = 5
  ): Promise<HookVariation[]> {
    const hookTemplate = getHookById(hookType);
    const variationLevers = hookTemplate?.variation_levers || {};

    // Build lever descriptions for the prompt
    const leverDescriptions = Object.entries(variationLevers)
      .map(([key, value]) => {
        if (Array.isArray(value)) {
          return `- ${key}: Options include ${value.join(', ')}`;
        }
        return `- ${key}: ${value}`;
      })
      .join('\n');

    const prompt = `Generate ${count} hook variations from this winning hook, preserving its core emotional trigger.

WINNING HOOK: "${winningHook}"
HOOK TYPE: ${hookTemplate?.name || hookType}
WHY IT WORKS: ${hookTemplate?.why_it_works || 'Strong emotional trigger with specific detail'}

VARIATION LEVERS TO APPLY:
${leverDescriptions || '- Specificity: Make numbers and details more concrete\n- Emotion: Try different emotional triggers\n- Time frame: Vary the urgency'}

PRODUCT: ${context.product.name}
${context.product.description}

KEY BENEFITS: ${context.product.keyBenefits.join(', ')}

TARGET AUDIENCE: ${context.audience.description}
Audience Temperature: ${context.audience.temperature}

RULES:
1. Keep each hook to 5-12 words
2. Maintain the core emotional trigger
3. Apply ONE specific variation lever per hook
4. Make each variation feel fresh but related
5. Keep product specificity

For each variation, output:
HOOK: [the hook text]
LEVER: [which lever was used]
RATIONALE: [why this variation might work]
---`;

    const response = await this.anthropic.messages.create({
      model: this.model,
      max_tokens: 2000,
      messages: [{ role: 'user', content: prompt }],
    });

    const responseText = response.content[0].type === 'text' ? response.content[0].text : '';
    return this.parseHookVariations(responseText);
  }

  /**
   * Generate visual variations (Tier 1)
   */
  async generateVisualVariations(
    winningStyle: string,
    context: CopywritingContext,
    count: number = 3
  ): Promise<VisualVariation[]> {
    const style = getStyleById(winningStyle);

    if (!style) {
      // Return default variations if style not found
      return [{
        prompt: 'Professional product mockup with clean background',
        variation: 'composition',
        rationale: 'Clean layouts often perform well across audiences',
      }];
    }

    const prompt = `Generate ${count} visual prompt variations based on this winning style.

WINNING STYLE: ${style.display_name}
VISUAL SIGNATURE:
- Background: ${style.visual_signature.background}
- Accent Colors: ${style.visual_signature.accent_colors.join(', ')}
- Elements: ${style.visual_signature.elements.join(', ')}
- Composition: ${style.visual_signature.composition}

ORIGINAL PROMPT TEMPLATE:
${style.prompt_template}

PRODUCT: ${context.product.name}
${context.product.description}

INDUSTRY: ${context.industry}

Create variations by changing ONE element at a time:
1. Color variations (different accent colors)
2. Composition variations (different layouts)
3. Element variations (different visual elements)
4. Mood variations (different emotional tone)

For each variation, output:
PROMPT: [complete image generation prompt]
VARIATION: [which element was varied]
RATIONALE: [why this might perform better]
---`;

    const response = await this.anthropic.messages.create({
      model: this.model,
      max_tokens: 3000,
      messages: [{ role: 'user', content: prompt }],
    });

    const responseText = response.content[0].type === 'text' ? response.content[0].text : '';
    return this.parseVisualVariations(responseText);
  }

  /**
   * Generate format variations (Tier 2)
   */
  async generateFormatVariations(
    winningContent: { hook: string; script: string },
    context: CopywritingContext
  ): Promise<FormatVariation[]> {
    const prompt = `Adapt this winning ad content for different formats.

WINNING HOOK: "${winningContent.hook}"
WINNING SCRIPT: "${winningContent.script || 'N/A'}"

PRODUCT: ${context.product.name}
${context.product.description}

KEY BENEFITS: ${context.product.keyBenefits.join(', ')}

AUDIENCE: ${context.audience.description}

Create adaptations for each format:

1. STATIC IMAGE AD:
- Focus on the key visual moment
- Adapt hook to work as headline
- Single benefit focus

2. VIDEO AD (30 seconds):
- Full script with timing
- Hook in first 3 seconds
- Clear CTA at end

3. CAROUSEL AD (3-5 slides):
- Hook as slide 1
- Benefit breakdown
- Proof/testimonial
- CTA final slide

4. UGC STYLE:
- More conversational tone
- First-person perspective
- Authentic, not polished

For each format, output:
FORMAT: [static/video/carousel/ugc]
CONTENT: [adapted content]
RATIONALE: [why this format might work]
---`;

    const response = await this.anthropic.messages.create({
      model: this.model,
      max_tokens: 3000,
      messages: [{ role: 'user', content: prompt }],
    });

    const responseText = response.content[0].type === 'text' ? response.content[0].text : '';
    return this.parseFormatVariations(responseText);
  }

  /**
   * Generate angle variations (Tier 2)
   */
  async generateAngleVariations(
    currentAngle: string,
    context: CopywritingContext,
    count: number = 3
  ): Promise<AngleVariation[]> {
    const currentAngleData = getAngleById(currentAngle);

    // Get other angles to test
    const otherAngles = CORE_ANGLES
      .filter(a => a.id !== currentAngle)
      .slice(0, count);

    const angleDescriptions = otherAngles
      .map(a => `- ${a.id}: ${a.name} - ${a.description}\n  Formula: ${a.formula}\n  When to use: ${a.when_to_use}`)
      .join('\n\n');

    const prompt = `Adapt this winning product content for different angles.

CURRENT WINNING ANGLE: ${currentAngleData?.name || currentAngle}
Current formula: ${currentAngleData?.formula || 'Problem -> Solution -> Result'}

PRODUCT: ${context.product.name}
${context.product.description}

KEY BENEFITS: ${context.product.keyBenefits.join(', ')}

AUDIENCE: ${context.audience.description}
${context.audience.painPoints?.length ? `Pain Points: ${context.audience.painPoints.join(', ')}` : ''}
${context.audience.desires?.length ? `Desires: ${context.audience.desires.join(', ')}` : ''}

OTHER ANGLES TO ADAPT:
${angleDescriptions}

For each angle, create:
1. An adapted hook (5-12 words)
2. A brief script outline (problem/solution/CTA)

Output format:
ANGLE_ID: [angle id]
HOOK: [adapted hook for this angle]
SCRIPT: [brief script outline]
RATIONALE: [why this angle might resonate]
---`;

    const response = await this.anthropic.messages.create({
      model: this.model,
      max_tokens: 3000,
      messages: [{ role: 'user', content: prompt }],
    });

    const responseText = response.content[0].type === 'text' ? response.content[0].text : '';
    return this.parseAngleVariations(responseText);
  }

  // ==========================================================================
  // Test Sequence & Tracking Methods
  // ==========================================================================

  /**
   * Get the recommended test sequence based on current winner
   */
  getTestSequence(
    winner: UserWinningAd,
    completedTests: AdIteration[]
  ): TestSequenceResult {
    // Count completed tests by type
    const completedByType = completedTests.reduce((acc, test) => {
      acc[test.iteration_type] = (acc[test.iteration_type] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    // Determine what phase we're in based on completed tests
    const hookTests = completedByType['hook'] || 0;
    const visualTests = completedByType['visual'] || 0;
    const formatTests = completedByType['format'] || 0;
    const angleTests = completedByType['angle'] || 0;

    // Define test sequence based on TESTING_PRIORITY
    const testSequence: TestSequenceItem[] = [
      {
        type: 'hook',
        description: TESTING_PRIORITY.tier1_highest.description,
        expectedImpact: TESTING_PRIORITY.tier1_highest.impact,
      },
      {
        type: 'visual',
        description: 'Test visual variations within winning hook',
        expectedImpact: TESTING_PRIORITY.tier1_highest.impact,
      },
      {
        type: 'angle',
        description: TESTING_PRIORITY.tier1_high.description,
        expectedImpact: TESTING_PRIORITY.tier1_high.impact,
      },
      {
        type: 'format',
        description: TESTING_PRIORITY.tier2_medium.description,
        expectedImpact: TESTING_PRIORITY.tier2_medium.impact,
      },
    ];

    // Determine next test
    let nextTestIndex = 0;
    if (hookTests >= 5) nextTestIndex = 1;
    if (hookTests >= 5 && visualTests >= 3) nextTestIndex = 2;
    if (hookTests >= 5 && visualTests >= 3 && angleTests >= 3) nextTestIndex = 3;

    const nextTest = testSequence[Math.min(nextTestIndex, testSequence.length - 1)];

    // Build test plan from TEST_SEQUENCE
    const testPlan: TestPlanItem[] = TEST_SEQUENCE.map(item => ({
      week: item.week,
      action: item.action,
      goal: item.goal,
    }));

    // Calculate progress
    const totalTests = hookTests + visualTests + formatTests + angleTests;
    const minRecommendedTests = 5 + 3 + 3 + 2; // hook + visual + angle + format

    return {
      nextTest,
      testPlan,
      progress: {
        completed: totalTests,
        remaining: Math.max(0, minRecommendedTests - totalTests),
      },
    };
  }

  /**
   * Track iteration performance
   */
  async trackIterationPerformance(
    iterationId: string,
    metrics: {
      spend?: number;
      impressions?: number;
      clicks?: number;
      conversions?: number;
      revenue?: number;
    }
  ): Promise<TrackingResult> {
    // Calculate derived metrics
    const cpa = metrics.conversions && metrics.spend
      ? metrics.spend / metrics.conversions
      : undefined;
    const roas = metrics.revenue && metrics.spend
      ? metrics.revenue / metrics.spend
      : undefined;
    const ctr = metrics.clicks && metrics.impressions
      ? (metrics.clicks / metrics.impressions) * 100
      : undefined;

    // This would typically fetch the parent ad and compare
    // For now, we return a placeholder comparison
    const performanceVsParent = roas ? (roas - 1) * 100 : 0; // Placeholder: % change vs 1x ROAS baseline

    // An iteration is a "new winner" if it beats the parent by 20%+
    const isNewWinner = performanceVsParent >= 20;

    return {
      performanceVsParent,
      isNewWinner,
    };
  }

  /**
   * Get performance comparison between iterations
   */
  getIterationComparison(
    parentAd: UserWinningAd,
    iterations: AdIteration[]
  ): IterationComparison[] {
    const parentCpa = parentAd.cpa || 0;
    const parentRoas = parentAd.roas || 1;
    const parentCtr = parentAd.clicks && parentAd.impressions
      ? (parentAd.clicks / parentAd.impressions) * 100
      : 0;

    return iterations.map(iteration => {
      const performanceChange = iteration.performance_vs_parent || 0;

      // Determine recommendation based on performance
      let recommendation: 'scale' | 'test_more' | 'pause';
      if (performanceChange >= 20) {
        recommendation = 'scale';
      } else if (performanceChange >= -10 && performanceChange < 20) {
        recommendation = 'test_more';
      } else {
        recommendation = 'pause';
      }

      return {
        iterationId: iteration.id,
        type: iteration.iteration_type,
        performanceChange,
        metrics: {
          // Note: In production, these would be fetched from the iteration's ad data
          // For now, we estimate based on performance_vs_parent
          cpa: parentCpa > 0 ? parentCpa * (1 - performanceChange / 100) : undefined,
          roas: parentRoas > 0 ? parentRoas * (1 + performanceChange / 100) : undefined,
          ctr: parentCtr > 0 ? parentCtr * (1 + performanceChange / 100) : undefined,
        },
        recommendation,
      };
    });
  }

  // ==========================================================================
  // Private Helper Methods
  // ==========================================================================

  private extractValue(text: string, label: string): string | null {
    const match = text.match(new RegExp(`${label}:\\s*([\\s\\S]+?)(?=\\n[A-Z_]+:|$)`));
    return match ? match[1].trim() : null;
  }

  private extractList(text: string, label: string): string[] {
    const match = text.match(new RegExp(`${label}:\\s*([\\s\\S]+?)(?=\\n[A-Z_]+:|$)`));
    if (!match) return [];

    return match[1]
      .split(/[,\n]/)
      .map(item => item.trim().replace(/^[-•*]\s*/, ''))
      .filter(item => item.length > 0);
  }

  private parseHookVariations(response: string): HookVariation[] {
    const variations: HookVariation[] = [];
    const blocks = response.split('---').filter(b => b.trim());

    for (const block of blocks) {
      const hookMatch = block.match(/HOOK:\s*(.+?)(?=\n|LEVER:|$)/i);
      const leverMatch = block.match(/LEVER:\s*(.+?)(?=\n|RATIONALE:|$)/i);
      const rationaleMatch = block.match(/RATIONALE:\s*([\s\S]+?)$/i);

      if (hookMatch) {
        variations.push({
          text: hookMatch[1].trim().replace(/^["']|["']$/g, ''),
          leverUsed: leverMatch ? leverMatch[1].trim() : 'general',
          rationale: rationaleMatch ? rationaleMatch[1].trim() : 'Variation of winning hook',
        });
      }
    }

    return variations;
  }

  private parseVisualVariations(response: string): VisualVariation[] {
    const variations: VisualVariation[] = [];
    const blocks = response.split('---').filter(b => b.trim());

    for (const block of blocks) {
      const promptMatch = block.match(/PROMPT:\s*([\s\S]+?)(?=\nVARIATION:|$)/i);
      const variationMatch = block.match(/VARIATION:\s*(.+?)(?=\n|RATIONALE:|$)/i);
      const rationaleMatch = block.match(/RATIONALE:\s*([\s\S]+?)$/i);

      if (promptMatch) {
        variations.push({
          prompt: promptMatch[1].trim(),
          variation: variationMatch ? variationMatch[1].trim() : 'general',
          rationale: rationaleMatch ? rationaleMatch[1].trim() : 'Visual variation for testing',
        });
      }
    }

    return variations;
  }

  private parseFormatVariations(response: string): FormatVariation[] {
    const variations: FormatVariation[] = [];
    const blocks = response.split('---').filter(b => b.trim());

    for (const block of blocks) {
      const formatMatch = block.match(/FORMAT:\s*(.+?)(?=\n|CONTENT:|$)/i);
      const contentMatch = block.match(/CONTENT:\s*([\s\S]+?)(?=\nRATIONALE:|$)/i);
      const rationaleMatch = block.match(/RATIONALE:\s*([\s\S]+?)$/i);

      if (formatMatch && contentMatch) {
        const formatStr = formatMatch[1].trim().toLowerCase();
        let format: 'static' | 'video' | 'carousel' | 'ugc' = 'static';
        if (formatStr.includes('video')) format = 'video';
        else if (formatStr.includes('carousel')) format = 'carousel';
        else if (formatStr.includes('ugc')) format = 'ugc';

        variations.push({
          format,
          adaptedContent: contentMatch[1].trim(),
          rationale: rationaleMatch ? rationaleMatch[1].trim() : 'Format adaptation',
        });
      }
    }

    return variations;
  }

  private parseAngleVariations(response: string): AngleVariation[] {
    const variations: AngleVariation[] = [];
    const blocks = response.split('---').filter(b => b.trim());

    for (const block of blocks) {
      const angleMatch = block.match(/ANGLE_ID:\s*(.+?)(?=\n|HOOK:|$)/i);
      const hookMatch = block.match(/HOOK:\s*(.+?)(?=\n|SCRIPT:|$)/i);
      const scriptMatch = block.match(/SCRIPT:\s*([\s\S]+?)(?=\nRATIONALE:|$)/i);
      const rationaleMatch = block.match(/RATIONALE:\s*([\s\S]+?)$/i);

      if (angleMatch && hookMatch) {
        variations.push({
          angleId: angleMatch[1].trim().toLowerCase().replace(/\s+/g, '_'),
          adaptedHook: hookMatch[1].trim().replace(/^["']|["']$/g, ''),
          adaptedScript: scriptMatch ? scriptMatch[1].trim() : '',
          rationale: rationaleMatch ? rationaleMatch[1].trim() : 'Angle variation',
        });
      }
    }

    return variations;
  }
}

// ============================================================================
// Exports
// ============================================================================

export type { UserWinningAd, AdIteration };
export { createAdIteration, getAdIterations, updateUserWinningAd };
