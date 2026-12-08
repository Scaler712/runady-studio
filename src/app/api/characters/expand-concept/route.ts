import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { protectedApi, validateBody, ApiError } from "@/lib/api-utils";
import { expandConceptSchema } from "@/lib/validations";
import { AuthenticatedRequest } from "@/lib/api-auth";
import { checkFeatureAccess } from "@/lib/feature-gate";
import { getUserApiKeysFromDB, requireApiKey } from "@/lib/api-keys";

const EXPAND_CONCEPT_SYSTEM_PROMPT = `You are an expert character designer and AI image prompt engineer. Your task is to take a basic character concept and expand it into a fully detailed character profile with optimized prompts for AI image generation.

You specialize in:
- Creating detailed, consistent character descriptions
- Writing highly effective AI image generation prompts
- Understanding what visual elements convey trust, authority, and relatability
- Crafting character backstories that feel authentic
- Ensuring visual consistency across multiple image generations

Your expanded profiles should enable anyone to:
1. Generate consistent, high-quality images of the character
2. Understand the character's personality for content creation
3. Maintain character consistency across all touchpoints

Always respond with valid JSON matching the exact structure requested.`;

function buildExpandPrompt(
  concept: {
    name: string;
    archetype?: string;
    description: string;
    appearance?: Record<string, unknown>;
    authoritySignals?: Record<string, unknown>;
    personality?: Record<string, unknown>;
    setting?: Record<string, unknown>;
    targetAudienceResonance?: string;
  },
  niche: string,
  targetAudience?: string,
  additionalContext?: string
): string {
  return `Expand the following character concept into a complete, detailed character profile.

CHARACTER CONCEPT:
Name: ${concept.name}
${concept.archetype ? `Archetype: ${concept.archetype}` : ""}
Description: ${concept.description}

${concept.appearance ? `Current Appearance Notes:\n${JSON.stringify(concept.appearance, null, 2)}` : ""}
${concept.authoritySignals ? `Authority Signals:\n${JSON.stringify(concept.authoritySignals, null, 2)}` : ""}
${concept.personality ? `Personality Notes:\n${JSON.stringify(concept.personality, null, 2)}` : ""}
${concept.setting ? `Setting Notes:\n${JSON.stringify(concept.setting, null, 2)}` : ""}
${concept.targetAudienceResonance ? `Target Audience Resonance: ${concept.targetAudienceResonance}` : ""}

NICHE: ${niche}
${targetAudience ? `TARGET AUDIENCE: ${targetAudience}` : ""}
${additionalContext ? `ADDITIONAL CONTEXT: ${additionalContext}` : ""}

Expand this into a complete character profile with the following JSON structure:

{
  "expandedProfile": {
    "name": "Full name",
    "conceptName": "Short memorable name for this character concept",
    "description": "Detailed 3-4 paragraph description of who they are, their journey, and what makes them unique",
    "appearance": {
      "ageRange": "specific age range",
      "gender": "male|female|non_binary|other",
      "ethnicity": "detailed ethnicity description",
      "bodyType": "detailed body type",
      "hairColor": "specific hair color",
      "hairStyle": "detailed hair style",
      "eyeColor": "specific eye color",
      "skinTone": "detailed skin tone",
      "facialFeatures": ["specific feature 1", "specific feature 2", "feature 3"],
      "distinguishingFeatures": ["memorable feature 1", "memorable feature 2"],
      "styleAesthetic": "overall visual aesthetic",
      "clothingStyle": "detailed typical clothing",
      "accessories": ["accessory 1", "accessory 2"]
    },
    "authoritySignals": {
      "credentials": ["credential 1", "credential 2"],
      "achievements": ["achievement 1", "achievement 2"],
      "socialProof": ["social proof 1", "social proof 2"],
      "expertiseAreas": ["expertise 1", "expertise 2"],
      "backstoryElements": ["key backstory point 1", "key backstory point 2"]
    },
    "personality": {
      "traits": ["trait 1", "trait 2", "trait 3", "trait 4", "trait 5"],
      "communicationStyle": "detailed communication style",
      "humor": "type of humor",
      "energy": "calm|moderate|high|intense",
      "approachability": "authoritative|friendly|relatable|aspirational",
      "quirks": ["quirk 1", "quirk 2"]
    },
    "setting": {
      "primaryLocation": "specific primary filming location",
      "environmentType": "environment type",
      "props": ["prop 1", "prop 2", "prop 3"],
      "lighting": "specific lighting style",
      "mood": "visual mood",
      "colorPalette": ["hex color 1", "hex color 2", "hex color 3"]
    }
  },
  "promptConfig": {
    "basePrompt": "A comprehensive base prompt for generating this character (300-500 words), including all visual details, style, quality markers, and technical specifications",
    "negativePrompt": "Things to exclude from generation",
    "styleModifiers": ["style modifier 1", "style modifier 2"],
    "qualityModifiers": ["8k", "photorealistic", "detailed", "professional photography"],
    "technicalParams": {
      "model": "recommended model name",
      "steps": 30,
      "cfgScale": 7.5,
      "sampler": "recommended sampler"
    }
  },
  "imagePrompts": {
    "portrait": "Optimized prompt for a professional portrait headshot",
    "fullBody": "Optimized prompt for a full body shot",
    "actionShot": "Optimized prompt for an action/lifestyle shot",
    "contentSetting": "Optimized prompt showing them in their content creation setting"
  },
  "characterBibleDraft": "A markdown-formatted character bible (1000-2000 words) covering: Overview, Visual Identity, Backstory, Personality & Voice, Authority & Credibility, Content Guidelines, Dos and Don'ts"
}

IMPORTANT GUIDELINES FOR PROMPTS:
1. Include specific details that ensure consistency (exact hair color, eye color, distinctive features)
2. Use photography terminology (aperture, focal length references, lighting terms)
3. Include ethnicity and age to reduce ambiguity
4. Specify clothing and accessories that reinforce their authority
5. Include environment/setting details
6. Add quality markers (8k, professional photography, detailed skin texture, etc.)
7. The base prompt should be comprehensive enough to generate the character consistently

Respond ONLY with valid JSON. No markdown, no explanations outside the JSON.`;
}

/**
 * POST /api/characters/expand-concept
 * Expand a basic concept into full character details with working prompts
 */
async function handlePost(request: AuthenticatedRequest) {
  const access = await checkFeatureAccess(request.supabase, request.workspaceId, 'customCharacters');
  if (!access.allowed) {
    return NextResponse.json({ error: access.upgradeMessage }, { status: 403 });
  }

  const body = await validateBody(request, expandConceptSchema);

  // BYOK: Get Anthropic key from user's stored keys
  const userKeys = await getUserApiKeysFromDB(request.userId);
  const anthropicKeyResult = requireApiKey(userKeys, 'anthropic', 'Anthropic');
  if (!anthropicKeyResult.valid) {
    throw new ApiError(anthropicKeyResult.error, 400);
  }
    {
    // Call Claude API for concept expansion
    const anthropic = new Anthropic({
      apiKey: anthropicKeyResult.key,
    });

    const userPrompt = buildExpandPrompt(
      body.concept,
      body.niche,
      body.targetAudience,
      body.additionalContext
    );

    const message = await anthropic.messages.create({
      model: "claude-sonnet-4-20250514",
      max_tokens: 8000,
      system: EXPAND_CONCEPT_SYSTEM_PROMPT,
      messages: [{ role: "user", content: userPrompt }],
    });

    const content = message.content[0];
    if (content.type !== "text") {
      throw new ApiError("Unexpected response from AI", 500);
    }

    // Parse the AI response
    let result: {
      expandedProfile: Record<string, unknown>;
      promptConfig: Record<string, unknown>;
      imagePrompts: Record<string, string>;
      characterBibleDraft: string;
    };

    try {
      result = JSON.parse(content.text);
    } catch {
      console.error("Failed to parse AI response:", content.text);
      throw new ApiError("Failed to parse AI response", 500);
    }

    // Validate the response structure
    if (!result.expandedProfile || !result.promptConfig || !result.imagePrompts) {
      throw new ApiError("AI response missing required fields", 500);
    }

    return NextResponse.json({
      expandedProfile: result.expandedProfile,
      promptConfig: result.promptConfig,
      imagePrompts: result.imagePrompts,
      characterBibleDraft: result.characterBibleDraft,
      usage: {
        inputTokens: message.usage.input_tokens,
        outputTokens: message.usage.output_tokens,
      },
    });
  }
}

export const POST = protectedApi(handlePost, "aiGeneration");
