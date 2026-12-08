import { NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';
import { z } from 'zod';
import { protectedApi, validateBody, ApiError } from '@/lib/api-utils';
import { AuthenticatedRequest } from '@/lib/api-auth';
import { getUserApiKeysFromDB, requireApiKey } from '@/lib/api-keys';
import {
  SCRIPT_CHECKLIST,
  LIFE_FORCE_8,
  MENTAL_MOVIE_TRANSFORMS,
  REFRAME_PATTERNS,
} from '@/lib/script-psychology';

// ============================================================================
// Schemas
// ============================================================================

const validateScriptSchema = z.object({
  hook: z.string().min(1).max(1000),
  body: z.string().min(1).max(5000),
  close: z.string().min(1).max(1000),
  niche: z.string().min(1).max(200).optional(),
  tone: z.enum(['warm', 'direct', 'gentle', 'authoritative'] as const).optional(),
});

type ValidateScriptInput = z.infer<typeof validateScriptSchema>;

// ============================================================================
// Response Types
// ============================================================================

interface ValidationResult {
  scores: {
    hook_score: number;
    mental_movie_score: number;
    reframe_score: number;
    emotion_score: number;
    voice_match_score: number;
    overall_score: number;
  };
  checklist: Array<{
    id: string;
    category: string;
    question: string;
    passed: boolean;
    feedback: string;
  }>;
  strengths: string[];
  improvements: string[];
  suggestions: {
    hook_alternatives: string[];
    mental_movie_additions: string[];
    reframe_suggestions: string[];
  };
  detected_elements: {
    life_forces: string[];
    mental_movies: string[];
    reframes: string[];
  };
}

// ============================================================================
// System Prompt
// ============================================================================

const VALIDATION_SYSTEM_PROMPT = `You are an expert script validator for AI influencer content. Your job is to analyze scripts and provide detailed, actionable feedback.

## SCORING CRITERIA

### Hook Score (0-10)
- Does it stop the scroll in 3 seconds?
- Does it create curiosity or recognition?
- Is it specific rather than generic?

### Mental Movie Score (0-10)
- Does it paint a vivid picture?
- Does it engage multiple senses?
- Does it transport them to their desired future?

### Reframe Score (0-10)
- Is there a clear perspective shift?
- Does it challenge a limiting belief?
- Does it remove blame/shame effectively?

### Emotion Score (0-10)
- Does it connect with pain points?
- Does it create hope or relief?
- Does it take them on a journey?

### Voice Match Score (0-10)
- Does it sound authentic and conversational?
- Is the tone consistent throughout?
- Does it avoid corporate/salesy language?

## LIFE FORCE 8 (Detect which are present)
${LIFE_FORCE_8.map((lf) => `- ${lf.id}: ${lf.name}`).join('\n')}

## MENTAL MOVIE TECHNIQUES (Detect which are used)
${MENTAL_MOVIE_TRANSFORMS.map((mm) => `- ${mm.id}: ${mm.name}`).join('\n')}

## REFRAME PATTERNS (Detect which are used)
${REFRAME_PATTERNS.map((rp) => `- ${rp.id}: ${rp.name}`).join('\n')}

## OUTPUT FORMAT

Return a JSON object with this exact structure:
{
  "scores": {
    "hook_score": 8,
    "mental_movie_score": 7,
    "reframe_score": 8,
    "emotion_score": 9,
    "voice_match_score": 8,
    "overall_score": 8
  },
  "checklist": [
    {
      "id": "hook_stops_scroll",
      "category": "hook",
      "question": "Does the hook stop the scroll in 3 seconds?",
      "passed": true,
      "feedback": "Strong opening with specific number creates instant curiosity"
    }
  ],
  "strengths": [
    "Specific strength 1",
    "Specific strength 2"
  ],
  "improvements": [
    "Specific improvement suggestion 1",
    "Specific improvement suggestion 2"
  ],
  "suggestions": {
    "hook_alternatives": [
      "Alternative hook 1",
      "Alternative hook 2"
    ],
    "mental_movie_additions": [
      "Add sensory detail here...",
      "Paint this picture..."
    ],
    "reframe_suggestions": [
      "Consider this reframe...",
      "Try shifting the perspective to..."
    ]
  },
  "detected_elements": {
    "life_forces": ["survival", "approval"],
    "mental_movies": ["future_pace", "sensory"],
    "reframes": ["not_your_fault"]
  }
}

Be specific and actionable in your feedback. Don't just say "improve the hook" - explain exactly how.

IMPORTANT: Return ONLY valid JSON. No markdown, no explanation.`;

// ============================================================================
// Handler
// ============================================================================

async function handlePost(request: AuthenticatedRequest) {
  const input = await validateBody(request, validateScriptSchema);

  // BYOK: Get Anthropic key from user's stored keys
  const userKeys = await getUserApiKeysFromDB(request.userId);
  const anthropicKeyResult = requireApiKey(userKeys, 'anthropic', 'Anthropic');
  if (!anthropicKeyResult.valid) {
    throw new ApiError(anthropicKeyResult.error, 400);
  }

  const anthropic = new Anthropic({
    apiKey: anthropicKeyResult.key,
  });

  const fullScript = `HOOK:
${input.hook}

BODY:
${input.body}

CLOSE:
${input.close}`;

  const userPrompt = `Validate this script and provide detailed feedback:

${fullScript}

${input.niche ? `NICHE: ${input.niche}` : ''}
${input.tone ? `INTENDED TONE: ${input.tone}` : ''}

Analyze the script against the checklist criteria and provide:
1. Scores for each category (0-10)
2. Checklist results with specific feedback
3. Top strengths
4. Areas for improvement
5. Alternative hooks
6. Mental movie suggestions
7. Reframe suggestions
8. Detected psychological elements`;

  // Deduct credits with auto-refund on failure
    {
    const message = await anthropic.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 4000,
      system: VALIDATION_SYSTEM_PROMPT,
      messages: [{ role: 'user', content: userPrompt }],
    });

    const content = message.content[0];
    if (content.type !== 'text') {
      throw new ApiError('Unexpected response type from AI', 500);
    }

    let result: ValidationResult;

    try {
      const jsonText = content.text
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();

      result = JSON.parse(jsonText);
    } catch {
      throw new ApiError('Failed to parse validation response. Please try again.', 500);
    }

    return NextResponse.json({
      validation: result,
      script_analyzed: {
        hook: input.hook,
        body: input.body,
        close: input.close,
        word_count: fullScript.split(/\s+/).length,
      },
      checklist_reference: SCRIPT_CHECKLIST,
    });
  }
}

// ============================================================================
// GET Handler - Return checklist reference
// ============================================================================

async function handleGet() {
  return NextResponse.json({
    checklist: SCRIPT_CHECKLIST,
    score_categories: [
      { id: 'hook_score', name: 'Hook', description: 'How effectively the hook stops the scroll', weight: 25 },
      { id: 'mental_movie_score', name: 'Mental Movie', description: 'Vividness of imagery and future pacing', weight: 20 },
      { id: 'reframe_score', name: 'Reframe', description: 'Effectiveness of perspective shifts', weight: 15 },
      { id: 'emotion_score', name: 'Emotion', description: 'Emotional journey and connection', weight: 25 },
      { id: 'voice_match_score', name: 'Voice Match', description: 'Authenticity and consistency of tone', weight: 15 },
    ],
    life_forces: LIFE_FORCE_8.map((lf) => ({ id: lf.id, name: lf.name })),
    mental_movies: MENTAL_MOVIE_TRANSFORMS.map((mm) => ({ id: mm.id, name: mm.name })),
    reframes: REFRAME_PATTERNS.map((rp) => ({ id: rp.id, name: rp.name })),
  });
}

// ============================================================================
// Exports
// ============================================================================

export const POST = protectedApi(handlePost, 'aiGeneration');
export const GET = handleGet;
