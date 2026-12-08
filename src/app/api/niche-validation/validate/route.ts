import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { protectedApi, validateBody, ApiError } from "@/lib/api-utils";
import { validateNicheSchema, NicheValidationResult } from "@/lib/validations";
import { AuthenticatedRequest } from "@/lib/api-auth";
import { z } from "zod";
import { getUserApiKeysFromDB, requireApiKey } from "@/lib/api-keys";

// Extended schema that includes optional validation ID for saving
const validateNicheWithIdSchema = validateNicheSchema.extend({
  validationId: z.string().uuid().optional(),
});

const VALIDATION_SYSTEM_PROMPT = `You are an expert AI influencer niche validator specializing in the creator economy and digital marketing. Your role is to evaluate niche ideas for AI influencer personas based on proven success criteria.

You evaluate niches based on 5 key criteria:
1. SPECIFIC TRANSFORMATION: Is the promised outcome measurable and specific?
2. DAILY PAIN: Does the audience experience recurring daily struggles?
3. AGE DEMOGRAPHIC: Is the target 30+ with disposable income?
4. MONETIZATION PATH: Are there clear paid offer opportunities?
5. OFFER FIT: Does a natural product/community fit exist?

You are honest and direct. If a niche is weak, you say so clearly. Your goal is to help creators avoid wasting time on niches that won't work.

Always respond with valid JSON matching the exact structure requested.`;

function buildValidationPrompt(
  nicheIdea: string,
  targetAudience: string,
  transformationPromise: string | undefined,
  pricePoint: string | undefined,
  existingAudience: boolean | undefined,
  audienceSize: number | undefined
): string {
  return `Evaluate this AI influencer niche idea against the 5 validation criteria.

NICHE IDEA: ${nicheIdea}

TARGET AUDIENCE: ${targetAudience}

TRANSFORMATION PROMISE: ${transformationPromise || "Not specified - evaluate if one is obvious from the niche"}

PRICE POINT: ${pricePoint || "Not specified"}

EXISTING AUDIENCE: ${existingAudience ? `Yes, approximately ${audienceSize || "unknown"} followers` : "No existing audience"}

Evaluate this niche and provide your analysis in the following JSON structure:

{
  "overallScore": <number 1-10, calculated as average of the 5 criteria>,
  "scores": {
    "specificTransformation": {
      "score": <number 1-10>,
      "reasoning": "Explanation of why this score. A 10 means very specific and measurable transformation. A 1 means vague or no clear transformation."
    },
    "dailyPain": {
      "score": <number 1-10>,
      "reasoning": "Explanation. A 10 means the audience struggles with this daily. A 1 means it's an occasional or non-urgent problem."
    },
    "ageDemographic": {
      "score": <number 1-10>,
      "reasoning": "Explanation. A 10 means clearly 30+ audience with disposable income. A 1 means young audience with no spending power."
    },
    "monetizationPath": {
      "score": <number 1-10>,
      "reasoning": "Explanation. A 10 means multiple clear monetization options. A 1 means no obvious way to monetize."
    },
    "offerFit": {
      "score": <number 1-10>,
      "reasoning": "Explanation. A 10 means obvious product/course/community fit. A 1 means hard to package into an offer."
    }
  },
  "strengths": ["List 3-5 specific strengths of this niche"],
  "weaknesses": ["List 3-5 specific weaknesses or risks"],
  "opportunities": ["List 3-5 specific opportunities to explore"],
  "competitorExamples": [
    {
      "name": "Known AI influencer or creator name in this space",
      "platform": "Primary platform they're on",
      "notes": "What makes them successful or notable"
    }
  ],
  "recommendedAngles": [
    "5 specific positioning ideas or content angles that could work for this niche"
  ],
  "verdict": "highly_recommended|recommended|proceed_with_caution|not_recommended",
  "summary": "2-3 paragraph honest assessment of this niche. Be direct about whether this is a good idea or not. Include specific recommendations for moving forward or pivoting."
}

SCORING GUIDELINES:
- 8-10: Excellent - This aspect is a major strength
- 6-7: Good - Solid but could be stronger
- 4-5: Mediocre - Significant concerns
- 1-3: Poor - This is a major weakness

VERDICT GUIDELINES:
- "highly_recommended": Overall score 8+, no scores below 6
- "recommended": Overall score 6-7, no more than one score below 5
- "proceed_with_caution": Overall score 4-5, or has significant weaknesses
- "not_recommended": Overall score below 4, or multiple critical weaknesses

For competitor examples, include real AI influencers, virtual creators, or human creators who have successfully addressed this audience if you know of any. If you don't know specific examples, provide general descriptions of the type of creators succeeding in this space.

Respond ONLY with valid JSON. No markdown, no explanations outside the JSON.`;
}

/**
 * POST /api/niche-validation/validate
 * Validate a niche idea using Claude AI
 */
async function handlePost(request: AuthenticatedRequest) {
  const body = await validateBody(request, validateNicheWithIdSchema);

  // BYOK: Get Anthropic key from user's stored keys
  const userKeys = await getUserApiKeysFromDB(request.userId);
  const anthropicKeyResult = requireApiKey(userKeys, 'anthropic', 'Anthropic');
  if (!anthropicKeyResult.valid) {
    throw new ApiError(anthropicKeyResult.error, 400);
  }

  const { supabase } = request;

  // If validationId provided, verify it exists
  if (body.validationId) {
    const { data: existingValidation, error: fetchError } = await supabase
      .from("niche_validations")
      .select("id")
      .eq("id", body.validationId)
      .eq("workspace_id", request.workspaceId)
      .single();

    if (fetchError || !existingValidation) {
      throw new ApiError("Validation record not found", 404);
    }
  }

  // Deduct credits with auto-refund on failure
    {
    // Call Claude API for validation
    const anthropic = new Anthropic({
      apiKey: anthropicKeyResult.key,
    });

    const userPrompt = buildValidationPrompt(
      body.nicheIdea,
      body.targetAudience,
      body.transformationPromise,
      body.pricePoint,
      body.existingAudience,
      body.audienceSize
    );

    const message = await anthropic.messages.create({
      model: "claude-sonnet-4-20250514",
      max_tokens: 3000,
      system: VALIDATION_SYSTEM_PROMPT,
      messages: [{ role: "user", content: userPrompt }],
    });

    const content = message.content[0];
    if (content.type !== "text") {
      throw new ApiError("Unexpected response from AI", 500);
    }

    // Parse the AI response
    let validationResult: NicheValidationResult;
    try {
      validationResult = JSON.parse(content.text);
    } catch {
      console.error("Failed to parse AI response:", content.text);
      throw new ApiError("Failed to parse AI validation result", 500);
    }

    // Save the validation result if validationId provided
    let savedValidation = null;
    if (body.validationId) {
      const { data: updated, error: updateError } = await supabase
        .from("niche_validations")
        .update({
          validation_result: validationResult,
          overall_score: validationResult.overallScore,
          verdict: validationResult.verdict,
          status: "completed",
          validated_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq("id", body.validationId)
        .eq("workspace_id", request.workspaceId)
        .select(
          `
          *,
          influencer:influencers(id, name, niche, handle)
        `
        )
        .single();

      if (updateError) {
        console.error("Failed to save validation result:", updateError);
      } else {
        savedValidation = updated;
      }
    }

    return NextResponse.json({
      validation: validationResult,
      savedValidation,
      usage: {
        inputTokens: message.usage.input_tokens,
        outputTokens: message.usage.output_tokens,
      },
    });
  }
}

export const POST = protectedApi(handlePost, "aiGeneration");
