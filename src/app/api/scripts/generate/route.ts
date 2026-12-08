import { NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';
import { z } from 'zod';
import { protectedApi, validateBody, ApiError } from '@/lib/api-utils';
import { AuthenticatedRequest } from '@/lib/api-auth';
import { getUserApiKeysFromDB, requireApiKey } from '@/lib/api-keys';
import {
  LIFE_FORCE_8,
  SCRIPT_TYPES,
  MENTAL_MOVIE_TRANSFORMS,
  REFRAME_PATTERNS,
  EMOTIONAL_JOURNEY,
  getLifeForceById,
  getScriptTypeConfig,
} from '@/lib/script-psychology';
import { getInfluencer, getCharacter } from '@/lib/supabase/influencers';
import {
  SCRIPT_TYPE_INFO,
  LIFE_FORCE_INFO,
  type ScriptType,
  type LifeForceDesire,
} from '@/lib/supabase/scripts';

// ============================================================================
// Schemas
// ============================================================================

const generateScriptSchema = z.object({
  influencer_id: z.string().uuid().optional(),
  character_id: z.string().uuid().optional(),
  niche: z.string().min(1).max(200),
  topic: z.string().min(1).max(500),
  script_types: z.array(z.enum([
    'affirmation_vision',
    'problem_solution',
    'quiet_truth',
    'pattern_interrupt',
    'story_based',
    'soft_bridge',
    'testimonial_bridge',
    'direct_ask',
  ] as const)).min(1).max(5),
  life_force_appeals: z.array(z.enum([
    'survival_life_extension',
    'food_beverages',
    'freedom_from_fear',
    'sexual_companionship',
    'comfortable_living',
    'superiority_winning',
    'care_protection_loved_ones',
    'social_approval',
  ] as const)).min(1).max(3),
  tone: z.enum(['warm', 'direct', 'gentle', 'authoritative'] as const).default('warm'),
  additional_context: z.string().max(2000).optional(),
});

type GenerateScriptInput = z.infer<typeof generateScriptSchema>;

// ============================================================================
// System Prompt Builder
// ============================================================================

function buildSystemPrompt(influencerContext?: string, characterContext?: string): string {
  const lifeForceSection = LIFE_FORCE_8.map(
    (lf) => `- **${lf.name}**: ${lf.description}\n  Triggers: ${lf.triggers.join(', ')}`
  ).join('\n');

  const scriptTypesSection = Object.entries(SCRIPT_TYPE_INFO).map(
    ([id, info]) => `- **${info.name}** (${id}): ${info.description}`
  ).join('\n');

  const mentalMoviesSection = MENTAL_MOVIE_TRANSFORMS.map(
    (mm) => `- **${mm.name}**: ${mm.description}\n  Pattern: "${mm.pattern}"\n  Example: "${mm.example}"`
  ).join('\n');

  const reframesSection = REFRAME_PATTERNS.map(
    (rp) => `- **${rp.name}**: ${rp.description}\n  Pattern: "${rp.pattern}"\n  Example: "${rp.example}"`
  ).join('\n');

  const emotionalJourneySection = EMOTIONAL_JOURNEY.map(
    (ej) => `- **${ej.stage}** (${ej.emotion}): ${ej.purpose}\n  Example: "${ej.example}"`
  ).join('\n');

  return `You are an elite copywriter specializing in AI influencer scripts. You understand psychology, persuasion, and how to create content that connects emotionally while driving action.

## LIFE FORCE 8 - Universal Human Desires

These are the 8 biological drives that motivate all human behavior. Every script should tap into at least one:

${lifeForceSection}

## SCRIPT TYPES AND STRUCTURES

${scriptTypesSection}

## MENTAL MOVIE TECHNIQUES

Paint vivid pictures in the viewer's mind using these patterns:

${mentalMoviesSection}

## REFRAME PATTERNS

Shift limiting beliefs using these powerful patterns:

${reframesSection}

## EMOTIONAL JOURNEY

Every script should take the viewer through this journey:

${emotionalJourneySection}

${influencerContext ? `## INFLUENCER CONTEXT\n\n${influencerContext}\n` : ''}

${characterContext ? `## CHARACTER CONTEXT\n\n${characterContext}\n` : ''}

## YOUR TASK

Generate scripts that:
1. Open with a hook that STOPS THE SCROLL in 3 seconds
2. Use mental movies to create vivid imagery
3. Include a reframe that shifts perspective
4. Take the viewer on an emotional journey
5. Close with a soft, authentic call to action
6. Sound like a real person, not a marketer

## OUTPUT FORMAT

Return a JSON object with this exact structure for each script:
{
  "script_type": "the_type_id",
  "title": "Compelling title for the script",
  "hook": "The opening hook (first 3-5 seconds)",
  "body": "The main body of the script",
  "close": "The closing/CTA",
  "life_force_appeals": ["survival_life_extension", "sexual_companionship"],
  "reframe_used": "Description of the reframe pattern used",
  "mental_movies": ["array", "of", "mental movie techniques used"],
  "validation_scores": {
    "hook_score": 8,
    "mental_movie_score": 7,
    "reframe_score": 8,
    "emotion_score": 9,
    "voice_match_score": 8
  },
  "notes": "Brief notes on why this script works"
}

IMPORTANT: For life_force_appeals, use ONLY these exact enum values:
- survival_life_extension
- food_beverages
- freedom_from_fear
- sexual_companionship
- comfortable_living
- superiority_winning
- care_protection_loved_ones
- social_approval

IMPORTANT: Return ONLY valid JSON. No markdown, no explanation, just the JSON array of scripts.`;
}

// ============================================================================
// User Prompt Builder
// ============================================================================

function buildUserPrompt(input: GenerateScriptInput): string {
  const scriptTypeDetails = input.script_types
    .map((type) => {
      const info = SCRIPT_TYPE_INFO[type];
      return info ? `- ${info.name}: ${info.description}` : `- ${type}`;
    })
    .join('\n');

  const lifeForceDetails = input.life_force_appeals
    .map((id) => {
      const info = LIFE_FORCE_INFO[id];
      return info ? `- ${info.name}: ${info.description}` : `- ${id}`;
    })
    .join('\n');

  const toneGuides: Record<string, string> = {
    warm: 'Friendly, approachable, like a supportive friend sharing wisdom',
    direct: 'No-nonsense, straightforward, cuts through the BS',
    gentle: 'Soft, nurturing, non-judgmental, safe and welcoming',
    authoritative: 'Expert, confident, speaks from deep experience and knowledge',
  };

  return `Generate ${input.script_types.length} script(s) for the following:

## NICHE
${input.niche}

## TOPIC
${input.topic}

## SCRIPT TYPES TO GENERATE
${scriptTypeDetails}

## LIFE FORCE APPEALS TO USE
${lifeForceDetails}

## TONE
${toneGuides[input.tone]}

${input.additional_context ? `## ADDITIONAL CONTEXT\n${input.additional_context}\n` : ''}

Generate ${input.script_types.length} unique scripts, one for each script type requested. Each script should be 30-60 seconds when spoken (approximately 75-150 words).

Return a JSON array with exactly ${input.script_types.length} script objects.`;
}

// ============================================================================
// Handler
// ============================================================================

async function handlePost(request: AuthenticatedRequest) {
  const input = await validateBody(request, generateScriptSchema);

  // BYOK: Get Anthropic key from user's stored keys
  const userKeys = await getUserApiKeysFromDB(request.userId);
  const anthropicKeyResult = requireApiKey(userKeys, 'anthropic', 'Anthropic');
  if (!anthropicKeyResult.valid) {
    throw new ApiError(anthropicKeyResult.error, 400);
  }
  const apiKey = anthropicKeyResult.key;

  // Get influencer and character context if provided
  let influencerContext: string | undefined;
  let characterContext: string | undefined;

  if (input.influencer_id) {
    const influencer = await getInfluencer(input.influencer_id);
    if (influencer) {
      influencerContext = `
Influencer Name: ${influencer.name}
Niche: ${influencer.niche}
${influencer.avatar_research ? `Research Summary: ${JSON.stringify(influencer.avatar_research)}` : ''}`;
    }
  }

  if (input.character_id) {
    const character = await getCharacter(input.character_id);
    if (character) {
      characterContext = `
Character Name: ${character.name}
Concept: ${character.concept || 'Not specified'}
Demographics: ${character.demographics ? JSON.stringify(character.demographics) : 'Not specified'}
Energy/Presence: ${character.energy_presence ? JSON.stringify(character.energy_presence) : 'Not specified'}
Unique Angle: ${character.unique_angle || 'Not specified'}
${character.character_bible ? `Character Bible: ${character.character_bible}` : ''}`;
    }
  }

  const anthropic = new Anthropic({
    apiKey: apiKey,
  });

  // Deduct credits with auto-refund on failure
  const systemPrompt = buildSystemPrompt(influencerContext, characterContext);
  const userPrompt = buildUserPrompt(input);
    {
    const message = await anthropic.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 8000,
      system: systemPrompt,
      messages: [{ role: 'user', content: userPrompt }],
    });

    const content = message.content[0];
    if (content.type !== 'text') {
      throw new ApiError('Unexpected response type from AI', 500);
    }

    // Parse the JSON response
    let scripts: Array<{
      script_type: string;
      title: string;
      hook: string;
      body: string;
      close: string;
      life_force_appeals: string[];
      reframe_used: string;
      mental_movies: string[];
      validation_scores: {
        hook_score: number;
        mental_movie_score: number;
        reframe_score: number;
        emotion_score: number;
        voice_match_score: number;
      };
      notes: string;
    }>;

    try {
      // Clean up potential markdown wrapping
      const jsonText = content.text
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();

      const parsed = JSON.parse(jsonText);
      scripts = Array.isArray(parsed) ? parsed : [parsed];
    } catch {
      throw new ApiError('Failed to parse script response. Please try again.', 500);
    }

    // Add full_script and format response
    const formattedScripts = scripts.map((script) => ({
      ...script,
      niche: input.niche,
      topic: input.topic,
      tone: input.tone,
      full_script: `${script.hook}\n\n${script.body}\n\n${script.close}`,
      influencer_id: input.influencer_id || null,
      character_id: input.character_id || null,
    }));

    return NextResponse.json({
      scripts: formattedScripts,
      metadata: {
        niche: input.niche,
        topic: input.topic,
        script_types_requested: input.script_types,
        life_force_appeals: input.life_force_appeals,
        tone: input.tone,
        generated_count: formattedScripts.length,
      },
    });
  }
}

// ============================================================================
// GET Handler - Return available options
// ============================================================================

async function handleGet() {
  return NextResponse.json({
    script_types: Object.entries(SCRIPT_TYPE_INFO).map(([id, info]) => ({
      id,
      name: info.name,
      description: info.description,
    })),
    life_forces: Object.entries(LIFE_FORCE_INFO).map(([id, info]) => ({
      id,
      name: info.name,
      description: info.description,
    })),
    mental_movies: MENTAL_MOVIE_TRANSFORMS.map((mm) => ({
      id: mm.id,
      name: mm.name,
      description: mm.description,
      pattern: mm.pattern,
    })),
    reframes: REFRAME_PATTERNS.map((rp) => ({
      id: rp.id,
      name: rp.name,
      description: rp.description,
      pattern: rp.pattern,
      bestFor: rp.bestFor,
    })),
    tones: [
      { id: 'warm', name: 'Warm', description: 'Friendly, approachable, like a supportive friend' },
      { id: 'direct', name: 'Direct', description: 'No-nonsense, straightforward, cuts through BS' },
      { id: 'gentle', name: 'Gentle', description: 'Soft, nurturing, non-judgmental' },
      { id: 'authoritative', name: 'Authoritative', description: 'Expert, confident, speaks from experience' },
    ],
    emotional_journey: EMOTIONAL_JOURNEY,
  });
}

// ============================================================================
// Exports
// ============================================================================

export const POST = protectedApi(handlePost, 'aiGeneration');
export const GET = handleGet;
