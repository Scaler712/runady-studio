import { NextResponse } from 'next/server';
import OpenAI from 'openai';
import { getServerUserApiKeys } from '@/lib/supabase/user-api-keys';
import { protectedApi } from '@/lib/api-utils';
import type { AuthenticatedRequest } from '@/lib/api-utils';
import { checkFeatureAccess } from '@/lib/feature-gate';

export const POST = protectedApi(async (request: AuthenticatedRequest) => {
  const access = await checkFeatureAccess(request.supabase, request.workspaceId, 'customCharacters');
  if (!access.allowed) {
    return NextResponse.json({ error: access.upgradeMessage }, { status: 403 });
  }

  try {
    // Get user's API keys
    const userKeys = await getServerUserApiKeys(request.userId);
    if (!userKeys?.openai) {
      return NextResponse.json(
        { error: 'OpenAI API key not configured. Please add your API key in settings.' },
        { status: 400 }
      );
    }
    const apiKey = userKeys.openai;

    const body = await request.json();
    const {
      name,
      concept,
      demographics,
      physicalAppearance,
      style,
      settings,
      energyPresence,
      authoritySignals,
      uniqueAngle,
    } = body;

    if (!name) {
      return NextResponse.json({ error: 'Character name is required' }, { status: 400 });
    }
    {
      const openai = new OpenAI({ apiKey });

      // Build the prompt for generating a character bible
      const prompt = `Generate a comprehensive CHARACTER BIBLE for an AI influencer character. Use the following details as input and expand upon them with creative, consistent details that would help maintain visual and personality consistency across all content.

CHARACTER NAME: ${name}

${concept ? `CORE CONCEPT: ${concept}` : ''}

${
  demographics
    ? `DEMOGRAPHICS:
- Age: ${demographics.age || 'Not specified'}
- Gender: ${demographics.gender || 'Not specified'}
- Ethnicity: ${demographics.ethnicity || 'Not specified'}
- Location/Background: ${demographics.location || 'Not specified'}`
    : ''
}

${
  physicalAppearance
    ? `PHYSICAL APPEARANCE:
- Face: ${physicalAppearance.face || 'Not specified'}
- Hair: ${physicalAppearance.hair || 'Not specified'}
- Build: ${physicalAppearance.build || 'Not specified'}
- Skin Tone: ${physicalAppearance.skin_tone || 'Not specified'}
- Eye Color: ${physicalAppearance.eye_color || 'Not specified'}
- Distinguishing Features: ${physicalAppearance.features?.join(', ') || 'Not specified'}`
    : ''
}

${
  style
    ? `STYLE:
- Typical Clothing: ${style.clothing?.join(', ') || 'Not specified'}
- Color Palette: ${style.colors?.join(', ') || 'Not specified'}
- Accessories: ${style.accessories?.join(', ') || 'Not specified'}
- Overall Aesthetic: ${style.aesthetic || 'Not specified'}`
    : ''
}

${
  settings
    ? `SETTINGS:
- Primary Setting: ${settings.primary_setting || 'Not specified'}
- Secondary Settings: ${settings.secondary_settings?.join(', ') || 'Not specified'}
- Lighting Style: ${settings.lighting || 'Not specified'}`
    : ''
}

${
  energyPresence
    ? `ENERGY & PRESENCE:
- Default Expression: ${energyPresence.expression || 'Not specified'}
- Overall Vibe: ${energyPresence.vibe || 'Not specified'}
- How They Make People Feel: ${energyPresence.feeling || 'Not specified'}`
    : ''
}

${authoritySignals?.length ? `AUTHORITY SIGNALS:\n${authoritySignals.map((s: string) => `- ${s}`).join('\n')}` : ''}

${uniqueAngle ? `UNIQUE ANGLE: ${uniqueAngle}` : ''}

---

Please generate a detailed CHARACTER BIBLE in the following format. Fill in any gaps creatively while staying consistent with the provided details. The bible should be detailed enough for AI image generation and video prompts.

# CHARACTER BIBLE: ${name}

## Core Concept
[2-3 sentence compelling description of who this character is and what they represent]

## Demographics
- Age: [specific age]
- Gender: [gender]
- Ethnicity: [detailed ethnicity/background]
- Location/Background: [where they're from, current location]

## Physical Appearance
- Face: [detailed face description - shape, bone structure, expression tendencies]
- Hair: [color, style, length, texture, how they typically wear it]
- Build: [body type, height impression, posture]
- Skin Tone: [detailed skin description]
- Eye Color: [eye color and any notable characteristics]
- Distinguishing Features: [list any birthmarks, freckles, dimples, etc.]

## Style
- Typical Clothing: [list 5-7 signature clothing items they'd wear]
- Colors: [their color palette - 4-5 colors that define their aesthetic]
- Accessories: [signature accessories they're known for]
- Overall Aesthetic: [2-3 sentence description of their visual style]

## Settings
- Primary Setting: [detailed description of their main filming/photo location]
- Secondary Settings: [list 3-4 alternative settings]
- Lighting Style: [preferred lighting - natural, warm, cool, dramatic, etc.]

## Energy & Presence
- Expression: [default facial expression and variations]
- Vibe: [overall energy they project]
- How They Make People Feel: [emotional impact on viewers]

## Authority Signals
[List 5-7 things that make this character credible in their niche - credentials, experience, style choices, etc.]

## Unique Angle
[2-3 sentences on what makes this character different from others in the space]

## Voice Notes
[How this character speaks - tone, vocabulary, common phrases, energy level, accent notes for future voice generation]

## Working Prompts

### Portrait Prompt
\`\`\`
[A detailed, ready-to-use prompt for generating a consistent portrait of this character]
\`\`\`

### Setting Variations
\`\`\`
[3-4 prompt variations for different settings/scenarios]
\`\`\`

---

Make the character feel real, relatable, and aspirational. The details should be specific enough to maintain consistency across hundreds of generated images and videos.`;

      const completion = await openai.chat.completions.create({
        model: 'gpt-4o',
        messages: [
          {
            role: 'system',
            content:
              'You are an expert character designer specializing in creating detailed, consistent character bibles for AI-generated influencer content. Your character bibles are known for being highly specific, visually coherent, and emotionally resonant. You excel at filling in creative details that make characters feel real and memorable.',
          },
          {
            role: 'user',
            content: prompt,
          },
        ],
        max_tokens: 4000,
        temperature: 0.8,
      });

      const bible = completion.choices[0]?.message?.content || '';

      return NextResponse.json({
        bible,
        usage: completion.usage,
      });
    }
  } catch (error) {
    console.error('Error generating character bible:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to generate character bible' },
      { status: 500 }
    );
  }
});
