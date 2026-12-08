import { NextResponse } from "next/server";
import { protectedApi, validateBody, ApiError } from "@/lib/api-utils";
import { generateVisualPromptSchema } from "@/lib/validations";
import { AuthenticatedRequest } from "@/lib/api-auth";
import {
  VISUAL_STYLES,
  getStyleById,
  VisualStyle,
} from "@/lib/knowledge/styles";
import {
  CHARACTER_PRESETS,
  getCharacterById,
  CharacterPreset,
} from "@/lib/knowledge/characters";
import {
  SETTING_PRESETS,
  LIGHTING_PRESETS,
  getSettingById,
  getLightingById,
  SettingPreset,
  LightingPreset,
} from "@/lib/knowledge/settings";

// Aspect ratio to resolution mapping
const ASPECT_RATIO_SPECS: Record<string, { resolution: string; dimensions: string }> = {
  "1:1": { resolution: "1024x1024", dimensions: "square format" },
  "9:16": { resolution: "1080x1920", dimensions: "vertical/portrait format" },
  "16:9": { resolution: "1920x1080", dimensions: "horizontal/landscape format" },
  "4:5": { resolution: "1080x1350", dimensions: "social portrait format" },
};

interface PromptContext {
  product: {
    name: string;
    description: string;
    features?: string[];
    headline?: string;
    subheadline?: string;
    cta?: string;
  };
  style: VisualStyle;
  aspectRatio: string;
  character?: CharacterPreset;
  setting?: SettingPreset;
  lighting?: LightingPreset;
  customElements?: {
    background?: string;
    props?: string[];
    mood?: string;
    colorScheme?: string[];
  };
  outputType: "image" | "video";
}

/**
 * Fill template placeholders with context data
 */
function fillTemplate(template: string, context: PromptContext): string {
  let filled = template;

  // Replace product-related placeholders
  filled = filled.replace(/\[PRODUCT\]/g, context.product.name);
  filled = filled.replace(/\[PRODUCT NAME\]/g, context.product.name);

  // Replace feature placeholders with first feature or product description
  const featureText = context.product.features?.[0] || "key feature";
  filled = filled.replace(/\[FEATURE\]/g, featureText);

  // Replace headline/CTA
  const headlineText = context.product.headline || context.product.name;
  filled = filled.replace(/\[HEADLINE\]/g, headlineText);
  filled = filled.replace(/\[CTA\]/g, context.product.cta || "Learn More");
  filled = filled.replace(/\[CTA TEXT\]/g, context.product.cta || "Learn More");

  // Replace color placeholders
  const accentColor = context.style.visual_signature.accent_colors[0] || "#3B82F6";
  filled = filled.replace(/\[ACCENT COLOR\]/g, accentColor);
  filled = filled.replace(/\[BRAND COLOR\]/g, accentColor);

  // Replace aspect ratio
  filled = filled.replace(/\[ASPECT RATIO\]/g, context.aspectRatio);

  // Replace target audience with product description if no specific placeholder
  filled = filled.replace(/\[TARGET AUDIENCE\]/g, context.product.description.slice(0, 100));

  // Remove any unfilled placeholders with sensible defaults
  filled = filled.replace(/\[BENEFIT\]/g, "improved results");
  filled = filled.replace(/\[BENEFIT DESCRIPTION\]/g, "better outcomes for users");
  filled = filled.replace(/\[UI ELEMENT\]/g, "main interface");
  filled = filled.replace(/\[DIFFERENTIATOR\]/g, "unique solution");
  filled = filled.replace(/\[KEY WORD\]/g, context.product.name.split(" ")[0]);
  filled = filled.replace(/\[BRAND\]/g, context.product.name);

  // Remove any remaining unmatched placeholders (with their content in brackets)
  filled = filled.replace(/\[[^\]]+\]/g, "");

  return filled;
}

/**
 * Build structured prompt components
 */
function buildStructuredPrompt(context: PromptContext): {
  style: string;
  subject: string;
  composition: string;
  lighting: string;
  colors: string;
  textElements?: string;
  technicalSpecs: string;
} {
  const { style, product, character, setting, lighting, customElements, aspectRatio, outputType } =
    context;

  // Style/aesthetic description
  const styleDesc = `${style.display_name} aesthetic. ${style.when_to_use}. Visual signature: ${style.visual_signature.composition}.`;

  // Subject description
  let subjectDesc = `Main subject: ${product.name}. ${product.description}`;
  if (character) {
    subjectDesc += ` Character: ${character.full_character_prompt}`;
  }

  // Composition
  let compositionDesc = style.visual_signature.composition;
  if (setting) {
    compositionDesc += ` Setting: ${setting.description}`;
  }
  if (customElements?.background) {
    compositionDesc += ` Custom background: ${customElements.background}`;
  }

  // Lighting
  const lightingDesc = lighting
    ? `${lighting.description} Color temperature: ${lighting.color_temperature}. Mood: ${lighting.mood}.`
    : setting?.lighting_suggestion || "Professional studio lighting";

  // Colors
  let colorsDesc = `Primary palette: ${style.visual_signature.accent_colors.join(", ")}. Background: ${style.visual_signature.background}.`;
  if (customElements?.colorScheme) {
    colorsDesc += ` Custom colors: ${customElements.colorScheme.join(", ")}.`;
  }

  // Technical specs
  const specs = ASPECT_RATIO_SPECS[aspectRatio];
  let technicalSpecs = `Resolution: ${specs.resolution}. Format: ${specs.dimensions}.`;
  if (outputType === "video") {
    technicalSpecs +=
      " Optimized for video generation with smooth movement considerations.";
  } else {
    technicalSpecs += " High detail image generation with crisp rendering.";
  }

  // Text elements (if requested)
  let textElements: string | undefined;
  if (context.product.headline || context.product.cta) {
    textElements = `Text overlays: `;
    if (context.product.headline) {
      textElements += `Headline "${context.product.headline}" prominently placed. `;
    }
    if (context.product.subheadline) {
      textElements += `Subheadline "${context.product.subheadline}" below headline. `;
    }
    if (context.product.cta) {
      textElements += `CTA button or text "${context.product.cta}" at bottom.`;
    }
  }

  return {
    style: styleDesc,
    subject: subjectDesc,
    composition: compositionDesc,
    lighting: lightingDesc,
    colors: colorsDesc,
    textElements,
    technicalSpecs,
  };
}

/**
 * Build the full prompt from context
 */
function buildFullPrompt(context: PromptContext, includeTextOverlays: boolean): string {
  const structured = buildStructuredPrompt(context);
  const filledTemplate = fillTemplate(context.style.prompt_template, context);

  // Combine template with additional context
  let fullPrompt = filledTemplate;

  // Add character if provided
  if (context.character) {
    fullPrompt += `\n\nCharacter description: ${context.character.full_character_prompt}`;
  }

  // Add setting if provided
  if (context.setting) {
    fullPrompt += `\n\nSetting: ${context.setting.description}`;
  }

  // Add lighting if provided
  if (context.lighting) {
    fullPrompt += `\n\nLighting: ${context.lighting.description}`;
  }

  // Add custom elements
  if (context.customElements) {
    if (context.customElements.background) {
      fullPrompt += `\n\nCustom background: ${context.customElements.background}`;
    }
    if (context.customElements.props?.length) {
      fullPrompt += `\n\nInclude props: ${context.customElements.props.join(", ")}`;
    }
    if (context.customElements.mood) {
      fullPrompt += `\n\nMood/atmosphere: ${context.customElements.mood}`;
    }
  }

  // Add text overlay instructions if requested
  if (includeTextOverlays && structured.textElements) {
    fullPrompt += `\n\n${structured.textElements}`;
  }

  // Add video-specific instructions
  if (context.outputType === "video") {
    fullPrompt += `\n\nVideo generation notes: Include subtle movement and camera work appropriate for the scene. Consider smooth transitions and dynamic elements that work well in motion.`;
  }

  // Add technical specs
  const specs = ASPECT_RATIO_SPECS[context.aspectRatio];
  fullPrompt += `\n\nTechnical: ${specs.resolution}, ${specs.dimensions}.`;

  return fullPrompt.trim();
}

/**
 * Generate prompt variations
 */
function generateVariations(context: PromptContext): string[] {
  const variations: string[] = [];

  // Variation 1: Different composition emphasis
  let v1 = buildFullPrompt(context, false);
  v1 = v1.replace(/Central/gi, "Dynamic off-center");
  v1 += " Alternative composition with asymmetric balance and visual tension.";
  variations.push(v1);

  // Variation 2: Mood shift
  const moods = ["dramatic", "minimalist", "warm and inviting"];
  const moodIndex = Math.floor(Math.random() * moods.length);
  let v2 = buildFullPrompt(context, false);
  v2 += ` ${moods[moodIndex].charAt(0).toUpperCase() + moods[moodIndex].slice(1)} mood interpretation.`;
  variations.push(v2);

  // Variation 3: Different color emphasis
  const altColors = context.style.visual_signature.accent_colors;
  if (altColors.length > 1) {
    let v3 = buildFullPrompt(context, false);
    v3 = v3.replace(altColors[0], altColors[1] || altColors[0]);
    v3 += " Alternative color emphasis for variety.";
    variations.push(v3);
  } else {
    let v3 = buildFullPrompt(context, false);
    v3 += " High contrast variation with emphasized shadows and highlights.";
    variations.push(v3);
  }

  return variations;
}

/**
 * Get tips for the selected style
 */
function getStyleTips(style: VisualStyle, outputType: "image" | "video"): string[] {
  const tips: string[] = [];

  // General style tips
  tips.push(`Best for: ${style.when_to_use}`);
  tips.push(
    `Use accent colors ${style.visual_signature.accent_colors.join(", ")} for visual consistency`
  );
  tips.push(`Key elements to include: ${style.visual_signature.elements.join(", ")}`);

  // Output-specific tips
  if (outputType === "video") {
    tips.push(
      "For video: Consider adding subtle movement to text and UI elements"
    );
    tips.push(
      "Video tip: Plan for 2-3 second holds on key information for readability"
    );
  } else {
    tips.push("For images: Ensure text is large enough to read on mobile");
    tips.push("Image tip: Leave breathing room around key elements");
  }

  // Industry-specific tips
  if (style.industries.includes("saas") || style.industries.includes("tech")) {
    tips.push("Tech tip: Show real UI/dashboard elements for credibility");
  }
  if (style.industries.includes("lifestyle") || style.industries.includes("health")) {
    tips.push("Lifestyle tip: Include human elements for emotional connection");
  }

  return tips;
}

async function handlePost(request: AuthenticatedRequest) {
  const body = await validateBody(request, generateVisualPromptSchema);

  const {
    product,
    styleId,
    aspectRatio,
    includeTextOverlays = false,
    characterId,
    settingId,
    lightingId,
    customElements,
    outputType,
  } = body;

  // Get the selected style
  const style = getStyleById(styleId);
  if (!style) {
    throw new ApiError(`Style '${styleId}' not found`, 400);
  }

  // Get optional presets
  const character = characterId ? getCharacterById(characterId) : undefined;
  const setting = settingId ? getSettingById(settingId) : undefined;
  const lighting = lightingId ? getLightingById(lightingId) : undefined;

  // Validate optional presets exist
  if (characterId && !character) {
    throw new ApiError(`Character '${characterId}' not found`, 400);
  }
  if (settingId && !setting) {
    throw new ApiError(`Setting '${settingId}' not found`, 400);
  }
  if (lightingId && !lighting) {
    throw new ApiError(`Lighting '${lightingId}' not found`, 400);
  }

  // Build context
  const context: PromptContext = {
    product,
    style,
    aspectRatio,
    character,
    setting,
    lighting,
    customElements,
    outputType,
  };

  // Generate the prompts
  const fullPrompt = buildFullPrompt(context, includeTextOverlays);
  const structured = buildStructuredPrompt(context);
  const variations = generateVariations(context);
  const tips = getStyleTips(style, outputType);

  return NextResponse.json({
    prompt: {
      full: fullPrompt,
      structured,
    },
    style: {
      id: style.id,
      name: style.style_name,
      signature: style.visual_signature,
    },
    variations,
    tips,
  });
}

async function handleGet() {
  // Return available styles, characters, settings, and lightings
  return NextResponse.json({
    styles: VISUAL_STYLES.map((style) => ({
      id: style.id,
      name: style.style_name,
      displayName: style.display_name,
      whenToUse: style.when_to_use,
      visualSignature: style.visual_signature,
      promptTemplate: style.prompt_template,
      industries: style.industries,
    })),
    characters: CHARACTER_PRESETS.map((char) => ({
      id: char.id,
      name: char.name,
      gender: char.gender,
      ageRange: char.age_range,
      styleKeywords: char.style_keywords,
      bestFor: char.best_for,
    })),
    settings: SETTING_PRESETS.map((setting) => ({
      id: setting.id,
      name: setting.name,
      displayName: setting.display_name,
      category: setting.category,
      bestFor: setting.best_for,
    })),
    lightings: LIGHTING_PRESETS.map((lighting) => ({
      id: lighting.id,
      name: lighting.name,
      displayName: lighting.display_name,
      mood: lighting.mood,
      bestFor: lighting.best_for,
    })),
  });
}

export const POST = protectedApi(handlePost, "aiGeneration");
export const GET = handleGet;
