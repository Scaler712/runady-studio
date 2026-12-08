import { NextResponse } from 'next/server';
import OpenAI from 'openai';
import { protectedApi, AuthenticatedRequest } from '@/lib/api-utils';
import { getUserApiKeysFromDB, requireApiKey } from '@/lib/api-keys';
import { checkFeatureAccess } from '@/lib/feature-gate';
import type {
  CharacterConcept,
  GenerateConceptsResponse,
  ExpandConceptRequest,
  ExpandConceptResponse,
  CharacterBible
} from '@/types/character-concept';

function generateConceptId(): string {
  return `concept-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

async function handleExpandConcept(
  openai: OpenAI,
  body: ExpandConceptRequest & { research: ExpandConceptRequest['research'] }
): Promise<NextResponse> {
  const { concept, research } = body;

  const systemPrompt = `You are an expert AI influencer character designer. Your job is to expand a character concept into a complete character bible with detailed visual and content guidelines.

You must respond with valid JSON only.`;

  const userPrompt = `Expand this character concept into a complete character bible:

CHARACTER CONCEPT:
${JSON.stringify(concept, null, 2)}

AVATAR RESEARCH CONTEXT:
- Niche: ${research.niche}
- Target Demographics: ${research.demographics.age_range} ${research.demographics.gender}
- Core Pain Points: ${research.corePainPoints.join(', ')}
- Core Desires: ${research.coreDesires.join(', ')}
- Content Themes: ${research.contentThemes.join(', ')}
- Tone: ${research.toneRecommendations.join(', ')}

Create a detailed character bible with:
1. A refined/expanded version of the character concept
2. Visual prompt for consistent AI image generation
3. Content guidelines (topics, tone, vocabulary, what to avoid)
4. Brand voice details
5. Setting descriptions for video generation

Respond with this exact JSON structure:
{
  "expandedConcept": {
    "name": "...",
    "tagline": "...",
    "demographics": { "age": 34, "gender": "...", "ethnicity": "...", "location": "..." },
    "physicalAppearance": { "face": "...", "hair": "...", "build": "...", "distinguishingFeatures": ["..."] },
    "style": { "clothing": "...", "colors": ["..."], "accessories": ["..."], "aesthetic": "..." },
    "settings": { "primary": "...", "secondary": ["..."], "lighting": "..." },
    "energyPresence": { "expression": "...", "vibe": "...", "howTheyMakePeopleFeel": "..." },
    "authoritySignals": ["..."],
    "uniqueAngle": "...",
    "whyItWorks": "..."
  },
  "characterBible": {
    "visualPrompt": "A comprehensive prompt for AI image generation that captures all visual elements consistently",
    "contentGuidelines": {
      "topics": ["List of 5-8 content topics this character should cover"],
      "tone": "Description of the overall tone",
      "vocabulary": ["Key words and phrases this character uses"],
      "avoidTopics": ["Topics or approaches to avoid"]
    },
    "brandVoice": {
      "personality": "Detailed personality description",
      "speakingStyle": "How they communicate",
      "catchphrases": ["3-5 signature phrases or expressions"]
    },
    "settingDescriptions": {
      "primary": "Detailed description of their primary filming location for visual consistency",
      "variations": ["2-3 alternative settings with descriptions"]
    }
  }
}`;

  const response = await openai.chat.completions.create({
    model: 'gpt-4o',
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
    response_format: { type: 'json_object' },
    temperature: 0.7,
    max_tokens: 3000,
  });

  const content = response.choices[0]?.message?.content;
  if (!content) {
    throw new Error('No response from AI');
  }

  const parsed = JSON.parse(content);

  const expandedConcept: CharacterConcept = {
    ...parsed.expandedConcept,
    id: concept.id,
  };

  const characterBible: CharacterBible = {
    concept: expandedConcept,
    visualPrompt: parsed.characterBible.visualPrompt,
    contentGuidelines: parsed.characterBible.contentGuidelines,
    brandVoice: parsed.characterBible.brandVoice,
    settingDescriptions: parsed.characterBible.settingDescriptions,
    generatedAt: new Date().toISOString(),
  };

  const result: ExpandConceptResponse = {
    expandedConcept,
    characterBible,
  };

  return NextResponse.json(result);
}

// Generate 5 character concepts based on avatar research
async function handlePost(request: AuthenticatedRequest) {
  const access = await checkFeatureAccess(request.supabase, request.workspaceId, 'customCharacters');
  if (!access.allowed) {
    return NextResponse.json({ error: access.upgradeMessage }, { status: 403 });
  }

  const body = await request.json();
  const { research, count = 5, action = 'generate' } = body;

  const userKeys = await getUserApiKeysFromDB(request.userId);
  const openaiKeyResult = requireApiKey(userKeys, 'openai', 'OpenAI');

  if (!openaiKeyResult.valid) {
    return NextResponse.json(
      { error: openaiKeyResult.error },
      { status: 400 }
    );
  }
    {
    const openai = new OpenAI({ apiKey: openaiKeyResult.key });

    if (action === 'expand') {
      return handleExpandConcept(openai, body as ExpandConceptRequest & { research: typeof research });
    }

    // Generate concepts
    const systemPrompt = `You are an expert AI influencer character designer. Your job is to create compelling, realistic character concepts for AI-generated video content creators.

Key principles:
1. Characters should feel authentic and relatable to the target audience
2. The influencer should be slightly OLDER than the target audience (for authority)
3. Authority signals are crucial - what makes them credible in this niche?
4. Settings should feel authentic, not perfect studio shots
5. Energy/vibe must match the niche (calm for wellness, energetic for fitness, etc.)
6. Each character should have a unique angle that differentiates them

You must respond with valid JSON only.`;

    const userPrompt = `Based on this avatar research, generate ${count} distinct character concepts for an AI influencer.

AVATAR RESEARCH:
- Niche: ${research.niche}
- Target Demographics: ${research.demographics.age_range} ${research.demographics.gender}, ${research.demographics.location}
- Target Occupation: ${research.demographics.occupation}
- Core Pain Points: ${research.corePainPoints.join(', ')}
- Core Desires: ${research.coreDesires.join(', ')}
- Emotional Triggers: ${research.emotionalTriggers.join(', ')}
- Content Themes: ${research.contentThemes.join(', ')}
- Tone Recommendations: ${research.toneRecommendations.join(', ')}
- Ideal Customer: ${research.idealCustomerAvatar}

Generate ${count} DIFFERENT character concepts. Each should:
1. Be slightly older than target audience (e.g., if targeting 25-34, character should be 32-40)
2. Have a distinct visual identity and aesthetic
3. Feel authentic to the niche (not too polished or fake)
4. Have clear authority signals (credentials, experience, lifestyle proof)
5. Have a unique angle that sets them apart

Respond with this exact JSON structure:
{
  "concepts": [
    {
      "name": "First Last",
      "tagline": "One powerful sentence hook about who they are",
      "demographics": {
        "age": 34,
        "gender": "Female",
        "ethnicity": "Mixed/Latina",
        "location": "Austin, Texas"
      },
      "physicalAppearance": {
        "face": "Warm brown eyes, defined cheekbones, natural makeup",
        "hair": "Long dark wavy hair, often pulled back casually",
        "build": "Fit and toned but not intimidating",
        "distinguishingFeatures": ["Subtle arm tattoo", "Always wearing a smartwatch"]
      },
      "style": {
        "clothing": "Athleisure meets casual professional - often in quality basics",
        "colors": ["earth tones", "sage green", "cream", "terracotta"],
        "accessories": ["Simple gold jewelry", "Apple Watch", "Scrunchie on wrist"],
        "aesthetic": "Effortlessly put-together wellness entrepreneur"
      },
      "settings": {
        "primary": "Bright home office with plants and natural light",
        "secondary": ["Kitchen preparing healthy meals", "Walking outdoors", "Yoga studio"],
        "lighting": "Warm natural light, golden hour"
      },
      "energyPresence": {
        "expression": "Calm confidence with genuine warmth",
        "vibe": "Like a supportive older sister who has figured things out",
        "howTheyMakePeopleFeel": "Understood and capable of change"
      },
      "authoritySignals": [
        "Visible certification plaques in background",
        "Professional camera setup",
        "References personal client success stories"
      ],
      "uniqueAngle": "Former corporate burnout who found balance - speaks to the overworked professional",
      "whyItWorks": "Relatable transformation story, age matches slightly older mentor, setting feels achievable not aspirational"
    }
  ]
}`;

    const response = await openai.chat.completions.create({
      model: 'gpt-4o',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      response_format: { type: 'json_object' },
      temperature: 0.8,
      max_tokens: 4000,
    });

    const content = response.choices[0]?.message?.content;
    if (!content) {
      throw new Error('No response from AI');
    }

    const parsed = JSON.parse(content);

    // Add IDs to each concept
    const conceptsWithIds: CharacterConcept[] = parsed.concepts.map((concept: Omit<CharacterConcept, 'id'>) => ({
      ...concept,
      id: generateConceptId(),
    }));

    const result: GenerateConceptsResponse = {
      concepts: conceptsWithIds,
    };

    return NextResponse.json(result);
  }
}

export const POST = protectedApi(handlePost, 'aiGeneration');
