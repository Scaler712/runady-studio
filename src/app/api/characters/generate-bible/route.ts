import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { protectedApi, validateBody, ApiError } from "@/lib/api-utils";
import { generateBibleSchema } from "@/lib/validations";
import { AuthenticatedRequest } from "@/lib/api-auth";
import { checkFeatureAccess } from "@/lib/feature-gate";
import { getUserApiKeysFromDB, requireApiKey } from "@/lib/api-keys";

const BIBLE_GENERATION_SYSTEM_PROMPT = `You are an expert character bible writer for AI influencer personas. Your task is to create comprehensive, professional character bibles that serve as the single source of truth for maintaining character consistency across all content.

A character bible should enable:
1. Content creators to write in the character's voice
2. Image generators to maintain visual consistency
3. Video teams to understand the character's mannerisms
4. Marketing teams to understand positioning
5. Anyone new to quickly understand the character

Your bibles should be:
- Detailed yet scannable
- Professional and well-organized
- Actionable with specific examples
- Include both dos and don'ts
- Cover visual, verbal, and behavioral consistency

Format your response in clean Markdown.`;

interface CharacterData {
  id: string;
  name: string;
  concept_name?: string;
  description?: string;
  appearance?: Record<string, unknown>;
  authority_signals?: Record<string, unknown>;
  personality?: Record<string, unknown>;
  setting?: Record<string, unknown>;
  prompt_config?: Record<string, unknown>;
  influencer?: {
    name: string;
    niche: string;
    target_audience?: string;
    brand_voice?: string;
  };
}

function buildBiblePrompt(character: CharacterData): string {
  return `Create a comprehensive character bible for the following AI influencer character.

CHARACTER DETAILS:
Name: ${character.name}
${character.concept_name ? `Concept: ${character.concept_name}` : ""}
${character.description ? `Description: ${character.description}` : ""}

${character.appearance ? `APPEARANCE:\n${JSON.stringify(character.appearance, null, 2)}` : ""}

${character.authority_signals ? `AUTHORITY SIGNALS:\n${JSON.stringify(character.authority_signals, null, 2)}` : ""}

${character.personality ? `PERSONALITY:\n${JSON.stringify(character.personality, null, 2)}` : ""}

${character.setting ? `SETTING:\n${JSON.stringify(character.setting, null, 2)}` : ""}

${character.prompt_config ? `PROMPT CONFIG:\n${JSON.stringify(character.prompt_config, null, 2)}` : ""}

${character.influencer ? `
INFLUENCER CONTEXT:
Influencer Name: ${character.influencer.name}
Niche: ${character.influencer.niche}
${character.influencer.target_audience ? `Target Audience: ${character.influencer.target_audience}` : ""}
${character.influencer.brand_voice ? `Brand Voice: ${character.influencer.brand_voice}` : ""}
` : ""}

Create a comprehensive character bible in Markdown format with the following sections:

# ${character.name} - Character Bible

## Quick Reference Card
- One-paragraph summary
- Key visual identifiers (for quick recognition)
- Voice/tone in 3 words
- Primary content themes

## Character Overview
### Who They Are
- Full backstory and journey
- What drives them
- Their mission and why it matters

### The Transformation Story
- Where they came from
- The struggle they overcame
- Where they are now
- Why this matters to the audience

## Visual Identity Guide

### Physical Appearance
- Detailed description of every visual aspect
- What makes them instantly recognizable
- Consistency markers (things that should ALWAYS be present)

### Wardrobe Guidelines
- Typical outfits by content type
- Colors that work
- Colors to avoid
- Accessories and their meaning

### Setting & Environment
- Primary filming locations
- Props and their significance
- Lighting and mood
- Background elements

### Image Generation Prompts
- Master prompt for consistency
- Portrait prompt
- Full body prompt
- Action/lifestyle prompt
- Negative prompt elements

## Voice & Personality Guide

### Communication Style
- How they speak (formal/casual, technical/simple)
- Vocabulary they use
- Phrases they say often
- How they open and close content

### Personality Traits
- Core traits with examples
- How traits manifest in content
- Emotional range

### Humor & Relatability
- Type of humor
- What they joke about
- Topics they take seriously

## Authority & Credibility

### Credentials & Background
- Qualifications to mention
- Achievements to reference
- Experience markers

### Social Proof Elements
- How to reference their success
- Testimonial themes
- Results they can claim

### Expertise Positioning
- Topics they're THE expert on
- Adjacent topics they can speak on
- Topics to avoid claiming expertise in

## Content Guidelines

### Content Pillars
- Primary content themes
- How each pillar connects to the audience
- Example content ideas for each pillar

### Dos
- Specific behaviors and phrases to include
- How to handle common scenarios
- Engagement patterns

### Don'ts
- Things this character would NEVER do or say
- Topics to avoid
- Tone mistakes to prevent

### Audience Interaction
- How they respond to comments
- How they handle criticism
- How they celebrate their community

## Appendix

### Quick Prompts by Scenario
- Product review
- Educational content
- Motivational content
- Behind-the-scenes
- Direct response ad

### Consistency Checklist
- Visual elements to verify
- Voice elements to verify
- Setting elements to verify

---
*Last Updated: ${new Date().toISOString().split('T')[0]}*
*Version: 1.0*

Make this bible thorough, professional, and immediately useful. Include specific examples where possible.`;
}

/**
 * POST /api/characters/generate-bible
 * Generate a complete character bible for a character
 */
async function handlePost(request: AuthenticatedRequest) {
  // Feature gate: customCharacters (Pro+)
  const access = await checkFeatureAccess(request.supabase, request.workspaceId, 'customCharacters');
  if (!access.allowed) {
    return NextResponse.json({ error: access.upgradeMessage }, { status: 403 });
  }

  const body = await validateBody(request, generateBibleSchema);

  // BYOK: Get Anthropic key from user's stored keys
  const userKeys = await getUserApiKeysFromDB(request.userId);
  const anthropicKeyResult = requireApiKey(userKeys, 'anthropic', 'Anthropic');
  if (!anthropicKeyResult.valid) {
    throw new ApiError(anthropicKeyResult.error, 400);
  }

  const { supabase } = request;

  // Fetch the character with influencer data (ownership verified via influencer join)
  const { data: character, error: fetchError } = await supabase
    .from("influencer_characters")
    .select(`
      *,
      influencer:influencers!inner(id, name, niche, target_audience, brand_voice, workspace_id)
    `)
    .eq("id", body.characterId)
    .eq("influencer.workspace_id", request.workspaceId)
    .single();

  if (fetchError || !character) {
    throw new ApiError("Character not found", 404);
  }
    {
    // Call Claude API for bible generation
    const anthropic = new Anthropic({
      apiKey: anthropicKeyResult.key,
    });

    const userPrompt = buildBiblePrompt(character as unknown as CharacterData);

    const message = await anthropic.messages.create({
      model: "claude-sonnet-4-20250514",
      max_tokens: 8000,
      system: BIBLE_GENERATION_SYSTEM_PROMPT,
      messages: [{ role: "user", content: userPrompt }],
    });

    const content = message.content[0];
    if (content.type !== "text") {
      throw new ApiError("Unexpected response from AI", 500);
    }

    const characterBible = content.text;

    // Update the character with the new bible
    const { data: updatedCharacter, error: updateError } = await supabase
      .from("influencer_characters")
      .update({
        character_bible: characterBible,
        updated_at: new Date().toISOString(),
      })
      .eq("id", body.characterId)
      .eq("workspace_id", request.workspaceId)
      .select(`
        *,
        influencer:influencers(id, name, niche)
      `)
      .single();

    if (updateError) {
      console.error("Failed to save character bible:", updateError);
      // Still return the bible even if save failed
    }

    return NextResponse.json({
      characterBible,
      character: updatedCharacter || character,
      usage: {
        inputTokens: message.usage.input_tokens,
        outputTokens: message.usage.output_tokens,
      },
    });
  }
}

export const POST = protectedApi(handlePost, "aiGeneration");
