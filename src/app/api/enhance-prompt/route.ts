import { NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';
import { protectedApi } from '@/lib/api-utils';
import type { AuthenticatedRequest } from '@/lib/api-utils';
import { getUserApiKeysFromDB, requireApiKey } from '@/lib/api-keys';

const SYSTEM_PROMPT = `You are an expert UGC (User-Generated Content) video prompt engineer specializing in creating prompts for AI text-to-video models.

Your task is to take a user's script and requirements and transform them into a highly detailed, UGC-style video prompt that will generate authentic UGC content.

Key principles:
1. ALWAYS include iPhone 15 Pro front-camera specifications (9:16 vertical, 1080x1920, 30fps)
2. Include a realistic filename like "IMG_XXXX.MOV" 
3. Describe the character in EXTREME detail - age, ethnicity, hair (length, style, color, texture), eyes (color, shape, details), face (shape, features), skin (tone, texture), build, voice (type, accent, speech patterns)
4. Describe clothing and accessories in detail
5. Describe the setting/location with specific lighting (type, quality, direction), shadows, color palette
6. Include cinematography details - shot type, camera angle, framing, depth of field, camera motion
7. Break the script into specific ACTIONS with gestures, facial expressions, and emotions
8. Include ambient audio description (room sounds, background noise)
9. Add UGC authenticity keywords at the end
10. Add universal quality control negatives

The prompt should feel like it could create a real TikTok/Instagram video that someone actually filmed on their phone. Make it extremely detailed and specific.`;

export const POST = protectedApi(async (request: AuthenticatedRequest) => {
  try {
    const body = await request.json();
    const { script, characterType, location, tone, duration, currentPrompt } = body;

    // BYOK: Get Anthropic key from user's stored keys
    const userKeys = await getUserApiKeysFromDB(request.userId);
    const anthropicKeyResult = requireApiKey(userKeys, 'anthropic', 'Anthropic');
    if (!anthropicKeyResult.valid) {
      return NextResponse.json(
        { error: anthropicKeyResult.error },
        { status: 400 }
      );
    }

    const anthropic = new Anthropic({ apiKey: anthropicKeyResult.key });

    const userMessage = currentPrompt 
      ? `Here is a current prompt that needs enhancement. Make it more detailed, more specific, and more authentic in a natural UGC style:

Current prompt:
${currentPrompt}

Script: ${script}
Character Type: ${characterType}
Location: ${location}
Tone: ${tone}
Duration: ${duration} seconds

Enhance this prompt with MORE detail on:
- Character physical appearance (be extremely specific about hair, eyes, skin, features)
- Clothing and accessories
- Exact lighting and shadows
- Camera work
- Actions and gestures for each line of dialogue
- Ambient sounds

Return ONLY the enhanced prompt, no explanations.`
      : `Create a complete UGC-style video prompt with the following:

Script/Dialogue:
${script}

Character Type: ${characterType}
Location: ${location}  
Tone: ${tone}
Duration: ${duration} seconds

Create an extremely detailed prompt following the UGC template structure. Include ALL details: character appearance, clothing, lighting, cinematography, actions for each line, audio, UGC keywords, and negatives.

Return ONLY the prompt, no explanations.`;
    {
      const message = await anthropic.messages.create({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 4000,
        messages: [
          {
            role: 'user',
            content: userMessage,
          },
        ],
        system: SYSTEM_PROMPT,
      });

      const enhancedPrompt = message.content[0].type === 'text'
        ? message.content[0].text
        : '';

      return NextResponse.json({
        success: true,
        enhancedPrompt,
      });
    }
  } catch (error) {
    console.error('[enhance-prompt] Error:', error);
    
    const errorMessage = error instanceof Error ? error.message : 'Failed to enhance prompt';
    
    return NextResponse.json(
      { error: errorMessage },
      { status: 500 }
    );
  }
});
