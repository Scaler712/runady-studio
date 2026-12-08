import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { protectedApi, validateBody, ApiError } from "@/lib/api-utils";
import { AuthenticatedRequest } from "@/lib/api-auth";
import { getUserApiKeysFromDB, requireApiKey } from "@/lib/api-keys";

// Import knowledge base
import {
  CORE_ANGLES,
  VISUAL_STYLES,
  getAngleById,
  getStyleById,
} from "@/lib/knowledge";

// Type imports for response
import type { AnglePattern, VisualStyle } from "@/lib/knowledge";

// Kie.ai API for image generation
const KIE_BASE_URL = "https://api.kie.ai/api/v1";

// =============================================================================
// Validation Schemas
// =============================================================================

const analyzeSchema = z.object({
  action: z.literal("analyze"),
  url: z.string().url(),
  industry: z.string().min(1).max(100),
});

const generateCreativesSchema = z.object({
  action: z.literal("generate-creatives"),
  productDescription: z.string().min(1).max(5000),
  productUrl: z.string().url().optional(),
  industry: z.string().min(1).max(100),
  targetAudience: z.string().min(1).max(500),
  brandVoice: z.string().max(500).optional(),
  angleIds: z.array(z.string()).min(1).max(6),
  styleIds: z.array(z.string()).min(1).max(6),
  variationCount: z.number().min(1).max(6),
  analysisContext: z
    .object({
      productSummary: z.string(),
      keyBenefits: z.array(z.string()),
      targetAudienceInsights: z.string().optional(),
      suggestedAngles: z.array(z.string()).optional(),
      suggestedStyles: z.array(z.string()).optional(),
    })
    .optional(),
});

const generateImagesSchema = z.object({
  action: z.literal("generate-images"),
  creatives: z.array(z.object({
    id: z.string(),
    headline: z.string(),
    primaryText: z.string(),
    cta: z.string(),
    visualDescription: z.string(),
    angle: z.string(),
    style: z.string(),
  })),
  referenceImages: z.array(z.string().url()).max(10).default([]),
  aspectRatio: z.enum(["1:1", "4:5", "9:16", "16:9"]).default("1:1"),
  resolution: z.enum(["1K", "2K"]).default("2K"),
  productContext: z.string().optional(), // Product description for context
});

const postBodySchema = z.discriminatedUnion("action", [
  analyzeSchema,
  generateCreativesSchema,
  generateImagesSchema,
]);

// =============================================================================
// Response Types
// =============================================================================

interface AnalysisResponse {
  productSummary: string;
  keyBenefits: string[];
  targetAudienceInsights: string;
  suggestedAngles: string[];
  suggestedStyles: string[];
}

interface GeneratedCreative {
  id: string;
  angle: string;
  style: string;
  headline: string;
  headlineVariations: string[];
  primaryText: string;
  primaryTextVariations: string[];
  cta: string;
  ctaVariations: string[];
  visualDescription: string;
}

interface GenerateCreativesResponse {
  creatives: GeneratedCreative[];
}

interface GetOptionsResponse {
  angles: AnglePattern[];
  styles: VisualStyle[];
}

// =============================================================================
// Helper Functions
// =============================================================================

async function fetchWebsiteContent(url: string): Promise<string> {
  try {
    const response = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; Runady/1.0)",
      },
    });

    if (!response.ok) {
      return `Could not fetch website: ${response.status}`;
    }

    const html = await response.text();

    // Extract text content from HTML (basic extraction)
    const textContent = html
      .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "")
      .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 10000); // Limit to ~10k chars

    return textContent;
  } catch (error) {
    return `Failed to fetch website: ${error instanceof Error ? error.message : "Unknown error"}`;
  }
}

// =============================================================================
// Analyze Handler
// =============================================================================

async function handleAnalyze(
  input: z.infer<typeof analyzeSchema>,
  anthropic: Anthropic
): Promise<AnalysisResponse> {
  // Fetch website content
  const websiteContent = await fetchWebsiteContent(input.url);

  // Build context with available options
  const anglesContext = CORE_ANGLES.map(
    (a) => `- ${a.id}: "${a.name}" - ${a.description}. Industries: ${a.industries.join(", ")}`
  ).join("\n");

  const stylesContext = VISUAL_STYLES.map(
    (s) => `- ${s.id}: "${s.display_name}" - ${s.when_to_use}. Industries: ${s.industries.join(", ")}`
  ).join("\n");

  const systemPrompt = `You are an expert advertising strategist. Analyze the website content and provide insights for creating effective ad creatives.

AVAILABLE AD ANGLES:
${anglesContext}

AVAILABLE VISUAL STYLES:
${stylesContext}

Based on the website content and industry, provide:
1. A clear product summary
2. Key benefits that resonate with customers
3. Target audience insights
4. Recommended angles (pick 2-3 best-fit angle IDs)
5. Recommended visual styles (pick 2-3 best-fit style IDs)

Respond with valid JSON only.`;

  const userPrompt = `Analyze this website for ad creative generation:

URL: ${input.url}
INDUSTRY: ${input.industry}

WEBSITE CONTENT:
${websiteContent}

Respond with this exact JSON structure:
{
  "productSummary": "2-3 sentence summary of what this product/service does and its main value proposition",
  "keyBenefits": ["benefit1", "benefit2", "benefit3", "benefit4"],
  "targetAudienceInsights": "Who would buy this and what problems are they trying to solve",
  "suggestedAngles": ["angle_id_1", "angle_id_2"],
  "suggestedStyles": ["style_id_1", "style_id_2"]
}

Use ONLY angle and style IDs from the available options above.`;

  const message = await anthropic.messages.create({
    model: "claude-sonnet-4-20250514",
    max_tokens: 2000,
    system: systemPrompt,
    messages: [{ role: "user", content: userPrompt }],
  });

  const content = message.content[0];
  if (content.type !== "text") {
    throw new ApiError("Unexpected response type from AI", 500);
  }

  try {
    let jsonText = content.text.trim();
    if (jsonText.startsWith("```json")) {
      jsonText = jsonText.slice(7);
    }
    if (jsonText.startsWith("```")) {
      jsonText = jsonText.slice(3);
    }
    if (jsonText.endsWith("```")) {
      jsonText = jsonText.slice(0, -3);
    }

    const result = JSON.parse(jsonText.trim()) as AnalysisResponse;

    // Validate that suggested IDs exist
    result.suggestedAngles = (result.suggestedAngles || []).filter((id) =>
      getAngleById(id)
    );
    result.suggestedStyles = (result.suggestedStyles || []).filter((id) =>
      getStyleById(id)
    );

    return result;
  } catch {
    console.error("Failed to parse AI response:", content.text);
    throw new ApiError("Failed to parse analysis response", 500);
  }
}

// =============================================================================
// Generate Creatives Handler
// =============================================================================

async function handleGenerateCreatives(
  input: z.infer<typeof generateCreativesSchema>,
  anthropic: Anthropic
): Promise<GenerateCreativesResponse> {
  // Get selected presets
  const selectedAngles = input.angleIds
    .map((id) => getAngleById(id))
    .filter((a): a is AnglePattern => a !== undefined);

  const selectedStyles = input.styleIds
    .map((id) => getStyleById(id))
    .filter((s): s is VisualStyle => s !== undefined);

  if (selectedAngles.length === 0) {
    throw new ApiError("No valid angles selected", 400);
  }
  if (selectedStyles.length === 0) {
    throw new ApiError("No valid styles selected", 400);
  }

  // Build context for angles and styles
  const anglesContext = selectedAngles
    .map(
      (a) =>
        `- ${a.id} (${a.name}): ${a.description}. Formula: ${a.formula}. Visual direction: ${a.visual_direction}`
    )
    .join("\n");

  const stylesContext = selectedStyles
    .map((s) => `- ${s.id} (${s.display_name}): ${s.when_to_use}`)
    .join("\n");

  // Include analysis context if available
  let analysisSection = "";
  if (input.analysisContext) {
    analysisSection = `

PRODUCT ANALYSIS (from URL scraping):
- Summary: ${input.analysisContext.productSummary}
- Key Benefits: ${input.analysisContext.keyBenefits.join(", ")}
${input.analysisContext.targetAudienceInsights ? `- Audience Insights: ${input.analysisContext.targetAudienceInsights}` : ""}`;
  }

  const systemPrompt = `You are an expert advertising copywriter specializing in static image ads for social media platforms (Facebook, Instagram, TikTok). You create high-converting ad copy that grabs attention and drives action.

SELECTED AD ANGLES:
${anglesContext}

SELECTED VISUAL STYLES:
${stylesContext}

BRAND VOICE: ${input.brandVoice || "Professional and friendly"}
${analysisSection}

Your job is to generate ${input.variationCount} unique ad creatives. Each creative should include:
1. A punchy headline (5-10 words max) + 2 alternative variations
2. Primary text/body copy (2-4 sentences) + 2 alternative variations
3. A CTA button text (2-4 words) + 2 alternative variations
4. A visual description for the designer

Guidelines:
- Headlines should be benefit-focused and emotionally compelling
- Use the angle's formula to craft the messaging approach
- Match the visual description to the selected style
- Make each creative distinctly different (use different angles/styles)
- Include specific details from the product description
- Write for the target audience
- Variations should be meaningfully different, not just word swaps

Respond with valid JSON only.`;

  const userPrompt = `Generate ${input.variationCount} ad creatives for:

PRODUCT/SERVICE:
${input.productDescription}

INDUSTRY: ${input.industry}
TARGET AUDIENCE: ${input.targetAudience}

Create ${input.variationCount} unique ad creatives by mixing the selected angles and styles. Each should feel fresh and different.

Respond with this exact JSON structure:
{
  "creatives": [
    {
      "id": "1",
      "angle": "angle_id_here",
      "style": "style_id_here",
      "headline": "Your Main Headline Here",
      "headlineVariations": ["Alternative headline 1", "Alternative headline 2"],
      "primaryText": "2-4 sentences of compelling body copy that builds desire.",
      "primaryTextVariations": ["Alternative body copy version 1", "Alternative body copy version 2"],
      "cta": "Get Started",
      "ctaVariations": ["Learn More", "Try Free"],
      "visualDescription": "Detailed description of what the ad image should show."
    }
  ]
}

IMPORTANT: For "angle" and "style" fields, use the EXACT IDs from the selected options above (e.g., "result_focused", "dark_mode_tech", NOT the display names).

Generate exactly ${input.variationCount} creatives, numbered 1 through ${input.variationCount}. Mix up the angles and styles.`;

  const message = await anthropic.messages.create({
    model: "claude-sonnet-4-20250514",
    max_tokens: 6000,
    system: systemPrompt,
    messages: [{ role: "user", content: userPrompt }],
  });

  const content = message.content[0];
  if (content.type !== "text") {
    throw new ApiError("Unexpected response type from AI", 500);
  }

  try {
    let jsonText = content.text.trim();
    if (jsonText.startsWith("```json")) {
      jsonText = jsonText.slice(7);
    }
    if (jsonText.startsWith("```")) {
      jsonText = jsonText.slice(3);
    }
    if (jsonText.endsWith("```")) {
      jsonText = jsonText.slice(0, -3);
    }

    const result = JSON.parse(jsonText.trim()) as GenerateCreativesResponse;

    // Validate and ensure arrays exist
    if (!result.creatives || !Array.isArray(result.creatives)) {
      throw new Error("Invalid response structure");
    }

    // Ensure all variation arrays exist
    result.creatives = result.creatives.map((c) => ({
      ...c,
      headlineVariations: c.headlineVariations || [],
      primaryTextVariations: c.primaryTextVariations || [],
      ctaVariations: c.ctaVariations || [],
    }));

    return result;
  } catch {
    console.error("Failed to parse AI response:", content.text);
    throw new ApiError("Failed to parse generation response", 500);
  }
}

// =============================================================================
// Generate Images Handler
// =============================================================================

// Helper to find angle by ID or name (more robust lookup)
function findAngle(angleIdOrName: string): AnglePattern | undefined {
  // Try exact ID match first
  let angle = getAngleById(angleIdOrName);
  if (angle) return angle;

  // Try case-insensitive ID match
  const lowerAngle = angleIdOrName.toLowerCase().replace(/[^a-z0-9]/g, '_');
  angle = CORE_ANGLES.find(a => a.id === lowerAngle);
  if (angle) return angle;

  // Try matching by name (case-insensitive)
  angle = CORE_ANGLES.find(a =>
    a.name.toLowerCase() === angleIdOrName.toLowerCase() ||
    a.name.toLowerCase().replace(/-/g, '_') === lowerAngle
  );
  if (angle) return angle;

  // Try partial match
  angle = CORE_ANGLES.find(a =>
    a.id.includes(lowerAngle) || lowerAngle.includes(a.id) ||
    a.name.toLowerCase().includes(angleIdOrName.toLowerCase())
  );
  return angle;
}

// Helper to find style by ID or name (more robust lookup)
function findStyle(styleIdOrName: string): VisualStyle | undefined {
  // Try exact ID match first
  let style = getStyleById(styleIdOrName);
  if (style) return style;

  // Try case-insensitive ID match
  const lowerStyle = styleIdOrName.toLowerCase().replace(/[^a-z0-9]/g, '_');
  style = VISUAL_STYLES.find(s => s.id === lowerStyle);
  if (style) return style;

  // Try matching by display name (case-insensitive)
  style = VISUAL_STYLES.find(s =>
    s.display_name.toLowerCase() === styleIdOrName.toLowerCase() ||
    s.display_name.toLowerCase().replace(/[/ ]/g, '_') === lowerStyle
  );
  if (style) return style;

  // Try partial match
  style = VISUAL_STYLES.find(s =>
    s.id.includes(lowerStyle) || lowerStyle.includes(s.id) ||
    s.display_name.toLowerCase().includes(styleIdOrName.toLowerCase())
  );
  return style;
}

// Build a structured JSON image prompt using Claude + knowledge base definitions
// This generates the exact JSON format the user requested
async function buildStructuredImagePrompt(
  creative: {
    headline: string;
    primaryText: string;
    cta: string;
    visualDescription: string;
    angle: string;
    style: string;
  },
  productContext: string | undefined,
  anthropic: Anthropic
): Promise<string> {
  // Look up actual angle and style definitions from knowledge base (robust lookup)
  const angleDefinition = findAngle(creative.angle);
  const styleDefinition = findStyle(creative.style);

  console.log(`[Smart Ad] Building prompt with angle: ${creative.angle}, style: ${creative.style}`);
  console.log(`[Smart Ad] Angle found: ${angleDefinition?.name || "not found"}, Style found: ${styleDefinition?.display_name || "not found"}`);

  // Build detailed context from knowledge base
  const angleContext = angleDefinition ? `
ANGLE: ${angleDefinition.name}
- Description: ${angleDefinition.description}
- Formula: ${angleDefinition.formula}
- Visual Direction: ${angleDefinition.visual_direction}
- When to use: ${angleDefinition.when_to_use}
- Example hooks: ${angleDefinition.example_hooks.slice(0, 3).join(" | ")}
` : `ANGLE: ${creative.angle}`;

  const styleContext = styleDefinition ? `
VISUAL STYLE: ${styleDefinition.display_name}
- When to use: ${styleDefinition.when_to_use}
- Background: ${styleDefinition.visual_signature.background}
- Accent colors: ${styleDefinition.visual_signature.accent_colors.join(", ")}
- Key elements: ${styleDefinition.visual_signature.elements.join(", ")}
- Composition: ${styleDefinition.visual_signature.composition}
- Prompt template reference: ${styleDefinition.prompt_template.slice(0, 500)}...
` : `VISUAL STYLE: ${creative.style}`;

  const systemPrompt = `You are an expert at creating detailed image generation prompts for AI image generators.

Your task is to create a structured JSON prompt that follows this EXACT format:

{
  "image_generation_prompt": {
    "subject": {
      "description": "Detailed description of the main visual element/subject",
      "visual_approach": "How the subject embodies the advertising angle"
    },
    "setting": {
      "background": "Specific background description matching the style",
      "color_palette": "Exact colors to use",
      "key_elements": "Visual elements that define this style"
    },
    "text_overlay": {
      "headline": {
        "text": "EXACT headline text",
        "position": "where on the image",
        "typography": "font style, size, color, effects"
      },
      "description": {
        "text": "EXACT description/primary text",
        "position": "where on the image",
        "typography": "font style, size, color"
      },
      "cta_button": {
        "text": "EXACT CTA text",
        "position": "where on the image",
        "button_style": "shape, color, effects"
      }
    },
    "composition": {
      "layout": "How elements are arranged",
      "focal_point": "Where the eye is drawn",
      "visual_hierarchy": "Order of importance of elements"
    },
    "technical_specifications": {
      "resolution": "4K Ultra HD",
      "style_aesthetic": "The overall style aesthetic",
      "quality": "Professional ad creative quality"
    },
    "full_combined_prompt": "A single comprehensive prompt string combining ALL of the above into one detailed description for the image generator"
  }
}

CRITICAL RULES:
1. Use the EXACT headline, description, and CTA text provided - do not modify them
2. The style MUST match the visual style specifications provided
3. The visual approach MUST align with the angle's visual direction
4. Include ALL text elements in the full_combined_prompt
5. Be extremely specific about colors, positions, and typography
6. The full_combined_prompt should be detailed enough to generate the exact image`;

  const userPrompt = `Create a structured JSON image prompt for this ad creative:

AD COPY (use EXACTLY as provided):
- Headline: "${creative.headline}"
- Primary Text/Description: "${creative.primaryText}"
- CTA Button Text: "${creative.cta}"

${angleContext}

${styleContext}

ADDITIONAL VISUAL CONTEXT:
${creative.visualDescription}

${productContext ? `PRODUCT/SERVICE: ${productContext}` : ""}

Generate a JSON object following the exact structure specified. The full_combined_prompt should be a detailed, comprehensive prompt that an image AI can use to generate this exact ad creative with all text, styling, and visual elements.`;

  const response = await anthropic.messages.create({
    model: "claude-sonnet-4-20250514",
    max_tokens: 3000,
    messages: [{ role: "user", content: userPrompt }],
    system: systemPrompt,
  }, {
    timeout: 30_000, // 30 second timeout to prevent hanging
  });

  const content = response.content[0];
  if (content.type !== "text") {
    throw new Error("Unexpected response type from Claude");
  }

  // Parse the JSON response and extract the full_combined_prompt
  try {
    const jsonMatch = content.text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      console.error("No JSON found in Claude response:", content.text);
      return buildFallbackPrompt(creative, angleDefinition, styleDefinition, productContext);
    }

    const parsed = JSON.parse(jsonMatch[0]);
    const fullPrompt = parsed.image_generation_prompt?.full_combined_prompt;

    if (fullPrompt) {
      console.log(`[Smart Ad] Generated structured prompt (${fullPrompt.length} chars)`);
      console.log(`[Smart Ad] Prompt preview: ${fullPrompt.slice(0, 200)}...`);
      return fullPrompt;
    }

    return buildFallbackPrompt(creative, angleDefinition, styleDefinition, productContext);
  } catch (parseError) {
    console.error("Failed to parse Claude response:", parseError);
    return buildFallbackPrompt(creative, angleDefinition, styleDefinition, productContext);
  }
}

// Fallback prompt that uses knowledge base definitions
function buildFallbackPrompt(
  creative: {
    headline: string;
    primaryText: string;
    cta: string;
    visualDescription: string;
  },
  angleDefinition?: AnglePattern,
  styleDefinition?: VisualStyle,
  productContext?: string
): string {
  // Build style-specific elements
  let backgroundStyle = "clean professional background";
  let colorScheme = "modern color palette";
  let visualElements = "professional design elements";
  let composition = "balanced advertising layout";

  if (styleDefinition?.visual_signature) {
    const sig = styleDefinition.visual_signature;
    backgroundStyle = `${sig.background} background`;
    colorScheme = `accent colors: ${sig.accent_colors.join(", ")}`;
    visualElements = sig.elements.join(", ");
    composition = sig.composition;
  }

  // Build angle-specific visual direction
  let visualDirection = "Show the value proposition clearly";
  if (angleDefinition?.visual_direction) {
    visualDirection = angleDefinition.visual_direction;
  }

  return `{
  "image_generation_prompt": {
    "subject": {
      "description": "${productContext || creative.visualDescription}",
      "context": "${angleDefinition?.description || "Compelling advertising approach"}"
    },
    "setting": {
      "background": "${backgroundStyle}",
      "color_scheme": "${colorScheme}",
      "visual_elements": "${visualElements}"
    },
    "text_overlay": {
      "headline": {
        "text": "${creative.headline}",
        "position": "top-center",
        "style": "Bold, large, high-contrast text with shadow for readability"
      },
      "description": {
        "text": "${creative.primaryText}",
        "position": "center",
        "style": "Medium weight, smaller than headline, clear and readable"
      },
      "cta_button": {
        "text": "${creative.cta}",
        "position": "bottom-center",
        "style": "Prominent button shape with contrasting color, bold text"
      }
    },
    "layout": {
      "composition": "${composition}",
      "visual_approach": "${visualDirection}",
      "style_name": "${styleDefinition?.display_name || "Professional"}"
    },
    "technical_specifications": {
      "quality": "4K Ultra HD, highly detailed, professional ad creative",
      "style": "${styleDefinition?.when_to_use || "Professional advertising design"}",
      "format": "Social media advertisement, ready to use"
    },
    "full_combined_prompt": "Create a professional ${styleDefinition?.display_name || "advertisement"} style ad creative. Background: ${backgroundStyle}. Visual elements: ${visualElements}. Composition: ${composition}. At the TOP of the image, display the headline '${creative.headline}' in bold, large, high-contrast text. In the CENTER, show the description text '${creative.primaryText}' in smaller but clear font. At the BOTTOM, include a prominent CTA button with the text '${creative.cta}'. Visual approach: ${visualDirection}. Color scheme uses ${colorScheme}. The image should be 4K quality, professional advertising aesthetic, with all text clearly readable against the background."
  }
}`;
}

async function handleGenerateImages(
  input: z.infer<typeof generateImagesSchema>,
  kieApiKey: string,
  anthropic: Anthropic
): Promise<{ taskIds: { creativeId: string; taskId: string }[] }> {
  const taskIds: { creativeId: string; taskId: string }[] = [];

  // Generate an image for each creative
  for (const creative of input.creatives) {
    // Build a detailed structured prompt using Claude + knowledge base definitions
    let imagePrompt: string;
    try {
      imagePrompt = await buildStructuredImagePrompt(
        creative,
        input.productContext,
        anthropic
      );
    } catch (err) {
      console.error(`[Smart Ad] buildStructuredImagePrompt failed for creative ${creative.id}:`, err);
      // Use fallback prompt instead of throwing - prevent hanging
      imagePrompt = buildFallbackPrompt(creative, undefined, undefined, input.productContext);
    }

    const requestBody: {
      model: string;
      input: {
        prompt: string;
        aspect_ratio: string;
        resolution: string;
        output_format: string;
        image_input?: string[];
      };
    } = {
      model: "nano-banana-2",
      input: {
        prompt: imagePrompt,
        aspect_ratio: input.aspectRatio,
        resolution: input.resolution,
        output_format: "png",
      },
    };

    // Add reference images if provided (omni-reference for style/consistency)
    if (input.referenceImages && input.referenceImages.length > 0) {
      requestBody.input.image_input = input.referenceImages;
    }

    console.log(`[Smart Ad] Creating image task for creative ${creative.id}`, {
      model: requestBody.model,
      aspectRatio: input.aspectRatio,
      promptLength: imagePrompt.length,
      hasReferenceImages: (input.referenceImages?.length || 0) > 0,
    });

    const response = await fetch(`${KIE_BASE_URL}/jobs/createTask`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${kieApiKey}`,
      },
      body: JSON.stringify(requestBody),
    });

    const data = await response.json();

    if (data.code !== 200) {
      console.error(`Failed to create image task for creative ${creative.id}:`, data);
      throw new ApiError(data.msg || "Failed to create image task", 400);
    }

    taskIds.push({
      creativeId: creative.id,
      taskId: data.data.taskId,
    });
  }

  return { taskIds };
}

// =============================================================================
// Route Handlers
// =============================================================================

/**
 * GET /api/generate-smart-ad
 * Returns all available options for the Smart Ad Wizard
 */
export const GET = protectedApi(async (_request: AuthenticatedRequest): Promise<NextResponse<GetOptionsResponse>> => {
  return NextResponse.json({
    angles: CORE_ANGLES,
    styles: VISUAL_STYLES,
  });
});

/**
 * POST /api/generate-smart-ad
 * Handles analyze, generate-creatives, and generate-images actions
 */
async function handlePost(request: AuthenticatedRequest) {
  const body = await validateBody(request, postBodySchema);

  // BYOK: Get Anthropic key from user's stored keys
  const userKeys = await getUserApiKeysFromDB(request.userId);
  const anthropicResult = requireApiKey(userKeys, 'anthropic', 'Anthropic');
  if (!anthropicResult.valid) {
    return NextResponse.json({ error: anthropicResult.error }, { status: 400 });
  }
  const anthropic = new Anthropic({ apiKey: anthropicResult.key });

  // For image generation, we need the Kie API key + Anthropic for structured prompts
  if (body.action === "generate-images") {
    console.log("[Smart Ad] generate-images action started for user:", request.userId);

    const userKeys = await getUserApiKeysFromDB(request.userId);
    console.log("[Smart Ad] User keys retrieved:", Object.keys(userKeys || {}));

    const kieKeyResult = requireApiKey(userKeys, "kie", "Kie.ai");

    if (!kieKeyResult.valid) {
      console.error("[Smart Ad] Kie API key not valid:", kieKeyResult.error);
      throw new ApiError(kieKeyResult.error, 400);
    }

    console.log("[Smart Ad] Kie API key valid, generating images for", body.creatives.length, "creatives");

    {
      const result = await handleGenerateImages(body, kieKeyResult.key, anthropic);
      console.log("[Smart Ad] Image tasks created:", result.taskIds.length);
      return NextResponse.json(result);
    }
  }

  if (body.action === "analyze") {
    {
      const result = await handleAnalyze(body, anthropic);
      return NextResponse.json(result);
    }
  }

  if (body.action === "generate-creatives") {
    {
      const result = await handleGenerateCreatives(body, anthropic);
      return NextResponse.json(result);
    }
  }

  throw new ApiError("Invalid action", 400);
}

export const POST = protectedApi(handlePost, "videoGeneration", "video");
