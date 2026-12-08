import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { protectedApi, validateBody, ApiError } from "@/lib/api-utils";
import { generateConceptsSchema, CharacterConcept } from "@/lib/validations";
import { AuthenticatedRequest } from "@/lib/api-auth";
import { checkFeatureAccess } from "@/lib/feature-gate";
import { getUserApiKeysFromDB, requireApiKey } from "@/lib/api-keys";

const CONCEPT_GENERATION_SYSTEM_PROMPT = `You are an expert character designer specializing in creating AI influencer personas for social media marketing. Your expertise spans:

- Direct response marketing psychology
- Visual character design for video content
- Authority positioning and trust building
- Audience resonance and relatability
- Social media content strategy

You create characters that:
1. Resonate deeply with specific target audiences
2. Project authentic authority and credibility
3. Have consistent, memorable visual identities
4. Feel relatable yet aspirational
5. Work well in short-form video formats

Your characters should feel like real people who have genuinely achieved transformation in their niche, not generic stock personas.

Always respond with valid JSON matching the exact structure requested.`;

interface ResearchAnalysis {
  summary?: string;
  topPainPoints?: Array<{ pain: string; intensity: string; quote: string }>;
  transformationPromise?: string;
  emotionalHooks?: string[];
  recommendedAngles?: string[];
  contentThemes?: string[];
}

function buildConceptPrompt(
  niche: string,
  nicheCategory: string | undefined,
  targetAudience: string | undefined,
  researchAnalysis: ResearchAnalysis | null,
  additionalGuidance: string | undefined
): string {
  let prompt = `Generate 5 unique character concepts for an AI influencer in the following niche.

NICHE: ${niche}
${nicheCategory ? `CATEGORY: ${nicheCategory}` : ""}
`;

  if (targetAudience) {
    prompt += `\nTARGET AUDIENCE: ${targetAudience}\n`;
  }

  if (researchAnalysis) {
    prompt += `
AVATAR RESEARCH INSIGHTS:
${researchAnalysis.summary ? `Summary: ${researchAnalysis.summary}` : ""}

${researchAnalysis.topPainPoints ? `Top Pain Points:
${researchAnalysis.topPainPoints.map((p) => `- ${p.pain} (${p.intensity}): "${p.quote}"`).join("\n")}` : ""}

${researchAnalysis.transformationPromise ? `Transformation Promise: ${researchAnalysis.transformationPromise}` : ""}

${researchAnalysis.emotionalHooks ? `Emotional Hooks: ${researchAnalysis.emotionalHooks.join(", ")}` : ""}

${researchAnalysis.recommendedAngles ? `Recommended Angles: ${researchAnalysis.recommendedAngles.join(", ")}` : ""}

${researchAnalysis.contentThemes ? `Content Themes: ${researchAnalysis.contentThemes.join(", ")}` : ""}
`;
  }

  if (additionalGuidance) {
    prompt += `\nADDITIONAL GUIDANCE: ${additionalGuidance}\n`;
  }

  prompt += `
Generate 5 DISTINCT character concepts. Each should represent a different approach to connecting with this audience. Consider:

1. **The Transformed Expert** - Someone who overcame the exact problems the audience faces
2. **The Relatable Guide** - A peer who's slightly ahead on the journey
3. **The Authority Figure** - A credentialed expert with impressive background
4. **The Insider** - Someone with unique access or perspective
5. **The Contrarian** - Someone who challenges conventional wisdom in the space

For each character, provide:

1. A compelling name (realistic, memorable)
2. An archetype label (e.g., "Transformed Expert", "Science-Backed Authority")
3. A detailed description of who they are and their story
4. Visual appearance details (be specific about features that convey trustworthiness and relatability)
5. Authority signals (credentials, achievements, social proof elements)
6. Personality traits and communication style
7. Ideal setting/environment for their content
8. Why this character would resonate with the target audience
9. A starter prompt for generating their image

Respond with this exact JSON structure:

{
  "concepts": [
    {
      "name": "Full Name",
      "archetype": "Archetype Label",
      "description": "2-3 paragraph description of who this person is, their backstory, and why they're credible",
      "appearance": {
        "ageRange": "age range like '32-38'",
        "gender": "male|female|non_binary|other",
        "ethnicity": "ethnicity description",
        "bodyType": "body type description",
        "hairColor": "hair color",
        "hairStyle": "hair style description",
        "eyeColor": "eye color",
        "skinTone": "skin tone description",
        "facialFeatures": ["feature 1", "feature 2"],
        "distinguishingFeatures": ["feature that makes them memorable"],
        "styleAesthetic": "overall visual style",
        "clothingStyle": "typical clothing description",
        "accessories": ["accessory 1", "accessory 2"]
      },
      "authoritySignals": {
        "credentials": ["credential 1", "credential 2"],
        "achievements": ["achievement 1"],
        "socialProof": ["social proof element"],
        "expertiseAreas": ["area 1", "area 2"],
        "backstoryElements": ["key backstory point"]
      },
      "personality": {
        "traits": ["trait 1", "trait 2", "trait 3"],
        "communicationStyle": "how they speak and present",
        "humor": "type of humor they use",
        "energy": "calm|moderate|high|intense",
        "approachability": "authoritative|friendly|relatable|aspirational",
        "quirks": ["endearing quirk"]
      },
      "setting": {
        "primaryLocation": "where they typically film",
        "environmentType": "type of environment",
        "props": ["prop 1", "prop 2"],
        "lighting": "lighting style",
        "mood": "visual mood",
        "colorPalette": ["color 1", "color 2", "color 3"]
      },
      "targetAudienceResonance": "Explanation of why this character would deeply connect with the target audience",
      "suggestedPromptStarter": "A starting prompt for generating this character's image"
    }
  ],
  "reasoning": "Overall explanation of the character design strategy and how these 5 concepts cover different audience segments and approaches"
}

IMPORTANT:
- Make each character distinctly different
- Ensure visual descriptions are detailed enough for AI image generation
- Authority signals should be believable and verifiable-sounding
- Characters should feel authentic, not generic
- Consider what would work well in vertical video format
- Include specific details that convey trustworthiness (warm eyes, approachable smile, etc.)

Respond ONLY with valid JSON. No markdown, no explanations outside the JSON.`;

  return prompt;
}

/**
 * POST /api/characters/generate-concepts
 * Generate 5 character concepts using Claude AI based on influencer/avatar research
 */
async function handlePost(request: AuthenticatedRequest) {
  const access = await checkFeatureAccess(request.supabase, request.workspaceId, 'customCharacters');
  if (!access.allowed) {
    return NextResponse.json({ error: access.upgradeMessage }, { status: 403 });
  }

  const body = await validateBody(request, generateConceptsSchema);

  // BYOK: Get Anthropic key from user's stored keys
  const userKeys = await getUserApiKeysFromDB(request.userId);
  const anthropicKeyResult = requireApiKey(userKeys, 'anthropic', 'Anthropic');
  if (!anthropicKeyResult.valid) {
    throw new ApiError(anthropicKeyResult.error, 400);
  }

  const { supabase } = request;

  let targetAudience: string | undefined;
  let researchAnalysis: ResearchAnalysis | null = null;

  // If avatar research ID is provided, fetch the research data
  if (body.avatarResearchId) {
    const { data: research, error: researchError } = await supabase
      .from("avatar_research")
      .select(`
        *,
        influencer:influencers(id, name, niche, target_audience)
      `)
      .eq("id", body.avatarResearchId)
      .eq("workspace_id", request.workspaceId)
      .single();

    if (researchError || !research) {
      throw new ApiError("Avatar research not found", 404);
    }

    targetAudience = research.influencer?.target_audience;
    researchAnalysis = research.analysis_result as ResearchAnalysis;
  }

  // If influencer ID is provided, fetch influencer data
  if (body.influencerId) {
    const { data: influencer, error: influencerError } = await supabase
      .from("influencers")
      .select("id, name, niche, target_audience")
      .eq("id", body.influencerId)
      .eq("workspace_id", request.workspaceId)
      .single();

    if (influencerError || !influencer) {
      throw new ApiError("Influencer not found", 404);
    }

    if (!targetAudience) {
      targetAudience = influencer.target_audience;
    }

    // Also check if there's a completed avatar research for this influencer
    if (!researchAnalysis) {
      const { data: research } = await supabase
        .from("avatar_research")
        .select("analysis_result")
        .eq("influencer_id", body.influencerId)
        .eq("status", "completed")
        .order("created_at", { ascending: false })
        .limit(1)
        .single();

      if (research?.analysis_result) {
        researchAnalysis = research.analysis_result as ResearchAnalysis;
      }
    }
  }
    {
    // Call Claude API for concept generation
    const anthropic = new Anthropic({
      apiKey: anthropicKeyResult.key,
    });

    const userPrompt = buildConceptPrompt(
      body.niche,
      body.nicheCategory,
      targetAudience,
      researchAnalysis,
      body.additionalGuidance
    );

    const message = await anthropic.messages.create({
      model: "claude-sonnet-4-20250514",
      max_tokens: 8000,
      system: CONCEPT_GENERATION_SYSTEM_PROMPT,
      messages: [{ role: "user", content: userPrompt }],
    });

    const content = message.content[0];
    if (content.type !== "text") {
      throw new ApiError("Unexpected response from AI", 500);
    }

    // Parse the AI response
    let result: { concepts: CharacterConcept[]; reasoning: string };
    try {
      result = JSON.parse(content.text);
    } catch {
      console.error("Failed to parse AI response:", content.text);
      throw new ApiError("Failed to parse AI response", 500);
    }

    // Validate we got concepts
    if (!result.concepts || !Array.isArray(result.concepts) || result.concepts.length === 0) {
      throw new ApiError("AI did not generate valid character concepts", 500);
    }

    return NextResponse.json({
      concepts: result.concepts,
      reasoning: result.reasoning,
      usage: {
        inputTokens: message.usage.input_tokens,
        outputTokens: message.usage.output_tokens,
      },
    });
  }
}

export const POST = protectedApi(handlePost, "aiGeneration");
