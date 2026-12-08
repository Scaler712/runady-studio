import { NextResponse } from "next/server";
import OpenAI from "openai";
import { protectedApi, validateBody, ApiError } from "@/lib/api-utils";
import { generateVoiceDescriptionSchema } from "@/lib/validations";
import { AuthenticatedRequest } from "@/lib/api-auth";
import { getUserApiKey } from "@/lib/api-keys";

/**
 * POST /api/voices/generate-description
 * Generate a voice description from character data using GPT-4o
 *
 * Input: { characterId, characterImage?, characterBio? }
 * Output: {
 *   description: string,
 *   voiceDesignPrompt: string,
 *   characteristics: {
 *     age: string,
 *     gender: string,
 *     tone: string,
 *     pace: string,
 *     accent: string,
 *     texture: string,
 *     energy: string
 *   }
 * }
 */
async function handlePost(request: AuthenticatedRequest) {
  const body = await validateBody(request, generateVoiceDescriptionSchema);

  const { supabase } = request;

  // Fetch the character with its influencer
  const { data: character, error: characterError } = await supabase
    .from("influencer_characters")
    .select(`
      *,
      influencer:influencers(*)
    `)
    .eq("id", body.characterId)
    .single();

  if (characterError || !character) {
    throw new ApiError("Character not found", 404);
  }

  // Verify the influencer belongs to the user
  const influencer = character.influencer as { workspace_id: string; niche?: string; target_audience?: string } | null;
  if (!influencer || influencer.workspace_id !== request.workspaceId) {
    throw new ApiError("Character not found or access denied", 404);
  }

  // Get API key
  const openaiApiKey = await getUserApiKey(request.userId, "openai", supabase);
  if (!openaiApiKey) {
    throw new ApiError(
      "OpenAI API key not configured. Please add your API key in Settings.",
      400
    );
  }

  const openai = new OpenAI({ apiKey: openaiApiKey });

  // Build context about the character
  const characterContext = buildCharacterContext(character, influencer, body.characterBio);

  // Prepare messages for GPT-4o
  const messages: OpenAI.Chat.ChatCompletionMessageParam[] = [
    {
      role: "system",
      content: `You are an expert voice designer who creates detailed voice descriptions for AI influencers.
Your task is to analyze a character and generate a comprehensive voice description that would be used to create a synthetic voice.

You must output a JSON object with the following structure:
{
  "description": "A detailed 2-3 paragraph description of the voice, including personality, emotional range, and how it should sound in different contexts",
  "voiceDesignPrompt": "A concise 1-2 sentence prompt optimized for ElevenLabs Voice Design API that captures the essential voice characteristics",
  "characteristics": {
    "age": "Specific age range (e.g., '35-45', '25-30')",
    "gender": "male/female/neutral",
    "tone": "Primary tonal qualities (e.g., 'warm, nurturing', 'authoritative, confident')",
    "pace": "Speaking rhythm (e.g., 'measured, deliberate', 'energetic, quick')",
    "accent": "Accent details (e.g., 'neutral American', 'British RP', 'subtle southern warmth')",
    "texture": "Voice texture (e.g., 'smooth with gentle rasp', 'clear and bright', 'deep and resonant')",
    "energy": "Energy level (e.g., 'calm, grounded', 'enthusiastic, motivating', 'intense, passionate')"
  }
}

Consider the character's:
- Age and appearance
- Personality traits
- Professional background and expertise
- Target audience they speak to
- The emotions they need to convey
- Their niche and content type`,
    },
    {
      role: "user",
      content: characterContext,
    },
  ];

  // If character image is provided, add it for visual analysis
  if (body.characterImage) {
    messages.push({
      role: "user",
      content: [
        {
          type: "image_url",
          image_url: {
            url: body.characterImage,
            detail: "high",
          },
        },
        {
          type: "text",
          text: "Based on this character image, refine your voice description to match the visual appearance and presence of this character.",
        },
      ],
    });
  }

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages,
      response_format: { type: "json_object" },
      max_tokens: 1500,
      temperature: 0.7,
    });

    const content = response.choices[0]?.message?.content;
    if (!content) {
      throw new ApiError("Failed to generate voice description", 500);
    }

    const result = JSON.parse(content);

    // Validate the response has the expected structure
    if (!result.description || !result.voiceDesignPrompt || !result.characteristics) {
      throw new ApiError("Invalid response structure from AI", 500);
    }

    return NextResponse.json({
      description: result.description,
      voiceDesignPrompt: result.voiceDesignPrompt,
      characteristics: result.characteristics,
      characterId: body.characterId,
      characterName: character.name,
    });
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    console.error("Error generating voice description:", error);
    throw new ApiError("Failed to generate voice description", 500);
  }
}

/**
 * Build context string about the character for the AI
 */
function buildCharacterContext(
  character: Record<string, unknown>,
  influencer: { niche?: string; target_audience?: string },
  additionalBio?: string
): string {
  const parts: string[] = [];

  parts.push(`Character Name: ${character.name || "Unknown"}`);

  if (character.description) {
    parts.push(`Description: ${character.description}`);
  }

  if (character.appearance) {
    const appearance = character.appearance as Record<string, unknown>;
    parts.push(`Appearance: ${JSON.stringify(appearance, null, 2)}`);
  }

  if (character.personality) {
    const personality = character.personality as Record<string, unknown>;
    parts.push(`Personality: ${JSON.stringify(personality, null, 2)}`);
  }

  if (character.authority_signals) {
    const authority = character.authority_signals as Record<string, unknown>;
    parts.push(`Authority & Expertise: ${JSON.stringify(authority, null, 2)}`);
  }

  if (influencer.niche) {
    parts.push(`Niche/Industry: ${influencer.niche}`);
  }

  if (influencer.target_audience) {
    parts.push(`Target Audience: ${influencer.target_audience}`);
  }

  if (additionalBio) {
    parts.push(`Additional Background: ${additionalBio}`);
  }

  if (character.character_bible) {
    // Include a summary from the character bible if available
    const bible = character.character_bible as string;
    if (bible.length > 500) {
      parts.push(`Character Bible Summary: ${bible.substring(0, 500)}...`);
    } else {
      parts.push(`Character Bible: ${bible}`);
    }
  }

  return parts.join("\n\n");
}

export const POST = protectedApi(handlePost, "aiGeneration");
