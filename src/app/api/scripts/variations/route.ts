import { NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';
import { z } from 'zod';
import { protectedApi, validateBody, ApiError } from '@/lib/api-utils';
import { AuthenticatedRequest } from '@/lib/api-auth';
import { getUserApiKeysFromDB, requireApiKey } from '@/lib/api-keys';

// ============================================================================
// Schemas
// ============================================================================

const generateVariationsSchema = z.object({
  hook: z.string().min(1).max(1000),
  variation_type: z.enum(['hook', 'close', 'cta'] as const).default('hook'),
  count: z.number().min(1).max(10).default(5),
  niche: z.string().min(1).max(200).optional(),
  preserve: z.array(z.string()).optional(), // Elements to preserve
  style_guide: z.string().max(500).optional(),
});

type GenerateVariationsInput = z.infer<typeof generateVariationsSchema>;

// ============================================================================
// System Prompts by Variation Type
// ============================================================================

const VARIATION_PROMPTS: Record<string, string> = {
  hook: `You are an expert at creating scroll-stopping hooks. Your task is to generate variations of a hook that:
1. Maintain the core emotional trigger
2. Use different psychological levers
3. Keep the same intent but different angles
4. Stay between 5-15 words each
5. Sound authentic, not salesy

Hook variation techniques:
- Question hooks: Turn statement into compelling question
- Statistic hooks: Add specific numbers or percentages
- Contrarian hooks: Challenge conventional wisdom
- Story hooks: Hint at a story
- Pain hooks: Lead with the pain point
- Desire hooks: Lead with the aspiration
- Curiosity hooks: Create information gaps
- Authority hooks: Lead with credibility`,

  close: `You are an expert at creating compelling closes and CTAs. Your task is to generate variations that:
1. Maintain the core call to action
2. Use different urgency techniques
3. Keep the same outcome but different approaches
4. Sound natural, not pushy
5. Match the overall script tone

Close variation techniques:
- Soft ask: Gentle invitation to take action
- Direct ask: Clear, specific call to action
- Social proof close: Reference others who have acted
- Scarcity close: Limited time or availability
- Future pace close: Paint picture after taking action
- Question close: End with an engaging question`,

  cta: `You are an expert at creating effective calls to action. Your task is to generate variations that:
1. Maintain the core desired action
2. Use different motivation techniques
3. Be clear and specific
4. Match platform best practices
5. Feel authentic to the influencer voice

CTA variation techniques:
- Link in bio CTAs
- DM trigger CTAs (Comment "keyword" to get...)
- Comment trigger CTAs
- Save/follow CTAs
- Share CTAs`,
};

// ============================================================================
// Handler
// ============================================================================

async function handlePost(request: AuthenticatedRequest) {
  const input = await validateBody(request, generateVariationsSchema);

  // BYOK: Get Anthropic key from user's stored keys
  const userKeys = await getUserApiKeysFromDB(request.userId);
  const anthropicKeyResult = requireApiKey(userKeys, 'anthropic', 'Anthropic');
  if (!anthropicKeyResult.valid) {
    throw new ApiError(anthropicKeyResult.error, 400);
  }

  const anthropic = new Anthropic({
    apiKey: anthropicKeyResult.key,
  });

  const systemPrompt = VARIATION_PROMPTS[input.variation_type];

  const userPrompt = `Generate ${input.count} variations of this ${input.variation_type}:

ORIGINAL:
"${input.hook}"

${input.niche ? `NICHE: ${input.niche}` : ''}
${input.preserve?.length ? `PRESERVE THESE ELEMENTS: ${input.preserve.join(', ')}` : ''}
${input.style_guide ? `STYLE GUIDE: ${input.style_guide}` : ''}

Return a JSON array of exactly ${input.count} variations, each with this structure:
{
  "variation": "The new ${input.variation_type} text",
  "technique": "The technique used (e.g., 'question hook', 'pain-focused')",
  "why_it_works": "Brief explanation of why this variation could work"
}

IMPORTANT: Return ONLY valid JSON array. No markdown, no explanation.`;

  // Deduct credits with auto-refund on failure
    {
    const message = await anthropic.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 3000,
      system: systemPrompt,
      messages: [{ role: 'user', content: userPrompt }],
    });

    const content = message.content[0];
    if (content.type !== 'text') {
      throw new ApiError('Unexpected response type from AI', 500);
    }

    let variations: Array<{
      variation: string;
      technique: string;
      why_it_works: string;
    }>;

    try {
      const jsonText = content.text
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();

      variations = JSON.parse(jsonText);
    } catch {
      throw new ApiError('Failed to parse variations response. Please try again.', 500);
    }

    return NextResponse.json({
      original: input.hook,
      variation_type: input.variation_type,
      variations,
      metadata: {
        count: variations.length,
        niche: input.niche || null,
        preserved_elements: input.preserve || [],
      },
    });
  }
}

// ============================================================================
// GET Handler - Return variation types info
// ============================================================================

async function handleGet() {
  return NextResponse.json({
    variation_types: [
      {
        id: 'hook',
        name: 'Hook Variations',
        description: 'Generate different hooks while preserving the core message',
        techniques: [
          'Question hooks',
          'Statistic hooks',
          'Contrarian hooks',
          'Story hooks',
          'Pain hooks',
          'Desire hooks',
          'Curiosity hooks',
          'Authority hooks',
        ],
      },
      {
        id: 'close',
        name: 'Close Variations',
        description: 'Generate different closes/endings with various techniques',
        techniques: [
          'Soft ask',
          'Direct ask',
          'Social proof close',
          'Scarcity close',
          'Future pace close',
          'Question close',
        ],
      },
      {
        id: 'cta',
        name: 'CTA Variations',
        description: 'Generate different calls to action for various platforms',
        techniques: [
          'Link in bio',
          'DM trigger',
          'Comment trigger',
          'Save/follow',
          'Share',
        ],
      },
    ],
  });
}

// ============================================================================
// Exports
// ============================================================================

export const POST = protectedApi(handlePost, 'aiGeneration');
export const GET = handleGet;
