import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { protectedApi, validateBody, ApiError } from "@/lib/api-utils";
import { buildPromptSchema } from "@/lib/validations";
import { AuthenticatedRequest } from "@/lib/api-auth";
import { checkFeatureAccess } from "@/lib/feature-gate";
import { getUserApiKeysFromDB, requireApiKey } from "@/lib/api-keys";

const PROMPT_BUILDER_SYSTEM_PROMPT = `You are an expert AI image prompt engineer specializing in creating photorealistic human character images. Your prompts consistently generate high-quality, consistent character images that work well for social media content.

You understand:
- Optimal prompt structure for different AI image models
- Photography terminology (aperture, focal length, lighting)
- How to ensure character consistency across generations
- What makes images feel authentic vs artificial
- Technical quality markers that improve results

Your prompts should:
1. Be highly detailed but well-structured
2. Include specific physical characteristics for consistency
3. Use professional photography terminology
4. Include quality enhancers appropriate for the model
5. Avoid ambiguity that could cause inconsistent results

Always respond with valid JSON matching the exact structure requested.`;

interface CharacterInput {
  name?: string;
  appearance?: {
    ageRange?: string;
    gender?: string;
    ethnicity?: string;
    bodyType?: string;
    hairColor?: string;
    hairStyle?: string;
    eyeColor?: string;
    skinTone?: string;
    facialFeatures?: string[];
    distinguishingFeatures?: string[];
    styleAesthetic?: string;
    clothingStyle?: string;
    accessories?: string[];
  };
  setting?: {
    primaryLocation?: string;
    environmentType?: string;
    props?: string[];
    lighting?: string;
    mood?: string;
    colorPalette?: string[];
  };
  promptConfig?: {
    basePrompt?: string;
    negativePrompt?: string;
    styleModifiers?: string[];
    qualityModifiers?: string[];
  };
}

function buildPromptGenerationRequest(
  character: CharacterInput,
  imageType: string,
  aspectRatio: string,
  additionalElements: string | undefined,
  realism: string
): string {
  const appearance = character.appearance || {};
  const setting = character.setting || {};
  const config = character.promptConfig || {};

  return `Build optimized image generation prompts for the following character and scenario.

CHARACTER DETAILS:
${character.name ? `Name: ${character.name}` : ""}
${appearance.ageRange ? `Age Range: ${appearance.ageRange}` : ""}
${appearance.gender ? `Gender: ${appearance.gender}` : ""}
${appearance.ethnicity ? `Ethnicity: ${appearance.ethnicity}` : ""}
${appearance.bodyType ? `Body Type: ${appearance.bodyType}` : ""}
${appearance.hairColor ? `Hair Color: ${appearance.hairColor}` : ""}
${appearance.hairStyle ? `Hair Style: ${appearance.hairStyle}` : ""}
${appearance.eyeColor ? `Eye Color: ${appearance.eyeColor}` : ""}
${appearance.skinTone ? `Skin Tone: ${appearance.skinTone}` : ""}
${appearance.facialFeatures?.length ? `Facial Features: ${appearance.facialFeatures.join(", ")}` : ""}
${appearance.distinguishingFeatures?.length ? `Distinguishing Features: ${appearance.distinguishingFeatures.join(", ")}` : ""}
${appearance.styleAesthetic ? `Style Aesthetic: ${appearance.styleAesthetic}` : ""}
${appearance.clothingStyle ? `Clothing Style: ${appearance.clothingStyle}` : ""}
${appearance.accessories?.length ? `Accessories: ${appearance.accessories.join(", ")}` : ""}

SETTING/ENVIRONMENT:
${setting.primaryLocation ? `Location: ${setting.primaryLocation}` : ""}
${setting.environmentType ? `Environment: ${setting.environmentType}` : ""}
${setting.props?.length ? `Props: ${setting.props.join(", ")}` : ""}
${setting.lighting ? `Lighting: ${setting.lighting}` : ""}
${setting.mood ? `Mood: ${setting.mood}` : ""}
${setting.colorPalette?.length ? `Color Palette: ${setting.colorPalette.join(", ")}` : ""}

${config.basePrompt ? `EXISTING BASE PROMPT:\n${config.basePrompt}` : ""}
${config.negativePrompt ? `EXISTING NEGATIVE PROMPT:\n${config.negativePrompt}` : ""}

REQUEST:
Image Type: ${imageType}
Aspect Ratio: ${aspectRatio}
Realism Level: ${realism}
${additionalElements ? `Additional Elements: ${additionalElements}` : ""}

Generate prompts in this JSON structure:

{
  "primaryPrompt": "The main, comprehensive prompt optimized for this specific image type and aspect ratio. This should be 200-400 words and include all relevant character details, setting, composition, and quality markers.",
  "negativePrompt": "Elements to exclude from generation",
  "promptVariants": {
    "concise": "A shorter 50-100 word version focusing on essential elements",
    "detailed": "An extended 400-600 word version with maximum detail",
    "styleEmphasis": "A version emphasizing the stylistic and aesthetic elements"
  },
  "compositionGuidance": {
    "framing": "Recommended framing for this image type",
    "cameraAngle": "Recommended camera angle",
    "focalLength": "Recommended focal length equivalent",
    "depthOfField": "Depth of field recommendation"
  },
  "qualityMarkers": ["List of quality enhancing terms included"],
  "consistencyAnchors": ["Key elements that should remain consistent across all generations"],
  "tips": ["Specific tips for generating this type of image successfully"]
}

PROMPT BUILDING GUIDELINES:

For ${realism === "photorealistic" ? "PHOTOREALISTIC" : realism === "cinematic" ? "CINEMATIC" : "STYLIZED"} images:
${realism === "photorealistic" ? `
- Emphasize natural lighting and realistic skin textures
- Include specific camera and lens references
- Mention natural imperfections subtly (light freckles, skin texture)
- Use photography terminology extensively
- Quality markers: "professional photography", "8k", "detailed skin texture", "natural lighting"
` : realism === "cinematic" ? `
- Emphasize dramatic lighting and film-like color grading
- Reference cinema cameras and anamorphic lenses
- Include atmospheric elements
- Quality markers: "cinematic", "film grain", "anamorphic", "dramatic lighting", "movie still"
` : `
- Allow for artistic interpretation while maintaining likeness
- Include artistic style references
- Quality markers: "highly detailed", "stylized portrait", "artistic"
`}

For ${imageType.toUpperCase()} images specifically:
${imageType === "portrait" ? `
- Focus on face and upper body
- Emphasize eye contact and expression
- Use shallow depth of field
- Optimal framing: head and shoulders
` : imageType === "full_body" ? `
- Show complete figure with context
- Include posture and body language
- Environmental context important
- Allow space around the figure
` : imageType === "action" ? `
- Capture movement or activity
- Show the character doing something relevant
- Dynamic composition
- Energy and motion blur considerations
` : imageType === "lifestyle" ? `
- Natural, candid feeling
- Environment tells a story
- Character interacting with surroundings
- Aspirational but relatable
` : `
- Show character demonstrating/using a product
- Clear focus on both character and product
- Professional but approachable
- Good lighting on product
`}

Respond ONLY with valid JSON. No markdown, no explanations outside the JSON.`;
}

/**
 * POST /api/characters/build-prompt
 * Build optimized image generation prompts for a character
 */
async function handlePost(request: AuthenticatedRequest) {
  const access = await checkFeatureAccess(request.supabase, request.workspaceId, 'customCharacters');
  if (!access.allowed) {
    return NextResponse.json({ error: access.upgradeMessage }, { status: 403 });
  }

  const body = await validateBody(request, buildPromptSchema);

  // BYOK: Get Anthropic key from user's stored keys
  const userKeys = await getUserApiKeysFromDB(request.userId);
  const anthropicKeyResult = requireApiKey(userKeys, 'anthropic', 'Anthropic');
  if (!anthropicKeyResult.valid) {
    throw new ApiError(anthropicKeyResult.error, 400);
  }
    {
    // Call Claude API for prompt building
    const anthropic = new Anthropic({
      apiKey: anthropicKeyResult.key,
    });

    const userPrompt = buildPromptGenerationRequest(
      body.character,
      body.imageType,
      body.aspectRatio,
      body.additionalElements,
      body.realism
    );

    const message = await anthropic.messages.create({
      model: "claude-sonnet-4-20250514",
      max_tokens: 4000,
      system: PROMPT_BUILDER_SYSTEM_PROMPT,
      messages: [{ role: "user", content: userPrompt }],
    });

    const content = message.content[0];
    if (content.type !== "text") {
      throw new ApiError("Unexpected response from AI", 500);
    }

    // Parse the AI response
    let result: {
      primaryPrompt: string;
      negativePrompt: string;
      promptVariants: {
        concise: string;
        detailed: string;
        styleEmphasis: string;
      };
      compositionGuidance: {
        framing: string;
        cameraAngle: string;
        focalLength: string;
        depthOfField: string;
      };
      qualityMarkers: string[];
      consistencyAnchors: string[];
      tips: string[];
    };

    try {
      result = JSON.parse(content.text);
    } catch {
      console.error("Failed to parse AI response:", content.text);
      throw new ApiError("Failed to parse AI response", 500);
    }

    // Validate the response has required fields
    if (!result.primaryPrompt) {
      throw new ApiError("AI response missing primary prompt", 500);
    }

    return NextResponse.json({
      ...result,
      requestParams: {
        imageType: body.imageType,
        aspectRatio: body.aspectRatio,
        realism: body.realism,
      },
      usage: {
        inputTokens: message.usage.input_tokens,
        outputTokens: message.usage.output_tokens,
      },
    });
  }
}

export const POST = protectedApi(handlePost, "aiGeneration");
