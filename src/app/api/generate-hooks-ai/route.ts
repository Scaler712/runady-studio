import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { protectedApi, ApiError } from "@/lib/api-utils";
import { AuthenticatedRequest } from "@/lib/api-auth";
import { HOOK_TYPES, HookTemplate, getHookById, getHooksByIndustry } from "@/lib/knowledge/hooks";
import { getUserApiKeysFromDB, requireApiKey } from "@/lib/api-keys";

// Input schema for hook generation
const generateHooksAiSchema = z.object({
  // Product context
  product: z.string().min(1, "Product name is required").max(200),
  description: z.string().max(2000).optional(),
  benefits: z.array(z.string()).optional(),

  // Audience
  audience: z.string().min(1, "Audience description is required").max(500),
  audienceTemp: z.enum(["cold", "warm", "hot"]),

  // Generation options
  hookTypes: z.array(z.string()).optional(),
  count: z.number().int().min(1).max(20).optional().default(5),
  energyLevel: z.number().int().min(1).max(10).optional(),

  // Winning hook multiplication
  winningHook: z.string().max(500).optional(),

  // Brand constraints
  brand: z
    .object({
      voice: z.string().max(200).optional(),
      forbiddenWords: z.array(z.string()).optional(),
    })
    .optional(),

  industry: z.string().max(100).optional(),
});

type GenerateHooksAiInput = z.infer<typeof generateHooksAiSchema>;

interface GeneratedHook {
  id: string;
  text: string;
  hookType: string;
  hookTypeName: string;
  energyLevel: number;
  wordCount: number;
  whyItWorks: string;
}

interface HookGenerationResponse {
  hooks: GeneratedHook[];
  recommendations: {
    bestForCold: string[];
    bestForWarm: string[];
    bestForHot: string[];
  };
  testingTip: string;
}

function buildHookGenerationPrompt(input: GenerateHooksAiInput): string {
  const {
    product,
    description,
    benefits,
    audience,
    audienceTemp,
    hookTypes,
    count,
    energyLevel,
    winningHook,
    brand,
    industry,
  } = input;

  // Get relevant hook templates
  let templates: HookTemplate[] = [];
  if (hookTypes && hookTypes.length > 0) {
    templates = hookTypes
      .map((id) => getHookById(id))
      .filter((t): t is HookTemplate => t !== undefined);
  } else if (industry) {
    templates = getHooksByIndustry(industry);
  }
  if (templates.length === 0) {
    templates = HOOK_TYPES;
  }

  // Build context sections
  const productContext = `
PRODUCT: ${product}
${description ? `DESCRIPTION: ${description}` : ""}
${benefits && benefits.length > 0 ? `KEY BENEFITS: ${benefits.join(", ")}` : ""}
`.trim();

  const audienceContext = `
TARGET AUDIENCE: ${audience}
AUDIENCE TEMPERATURE: ${audienceTemp}
${audienceTemp === "cold" ? "They don't know you or your product yet. Focus on pain points and curiosity." : ""}
${audienceTemp === "warm" ? "They're aware of you. Focus on differentiation and social proof." : ""}
${audienceTemp === "hot" ? "They're ready to buy. Focus on urgency and clear value." : ""}
`.trim();

  const brandContext = brand
    ? `
BRAND VOICE: ${brand.voice || "Authentic, conversational"}
${brand.forbiddenWords && brand.forbiddenWords.length > 0 ? `NEVER USE THESE WORDS: ${brand.forbiddenWords.join(", ")}` : ""}
`.trim()
    : "";

  const templateExamples = templates
    .map(
      (t) => `
## ${t.name} (${t.id})
Formula: ${t.formula}
Why it works: ${t.why_it_works}
Energy Level: ${t.energy_level}/10
Examples:
${t.examples.slice(0, 3).map((e) => `- ${e}`).join("\n")}
`
    )
    .join("\n");

  const winningHookSection = winningHook
    ? `
WINNING HOOK TO MULTIPLY:
"${winningHook}"

Generate variations of this winning hook by:
1. Changing the specific details while keeping the structure
2. Adjusting the emotional intensity
3. Testing different numbers or timeframes
4. Trying different angles on the same core message
`
    : "";

  return `You are an expert direct response copywriter specializing in hook creation for video ads.

${productContext}

${audienceContext}

${brandContext}

HOOK FRAMEWORKS TO USE:
${templateExamples}

${winningHookSection}

REQUIREMENTS:
- Generate exactly ${count} hooks
- Each hook should be 5-12 words (ideal for video)
- Each hook must have: specific detail + emotional trigger + curiosity element
${energyLevel ? `- Target energy level: ${energyLevel}/10` : ""}
- Sound natural and conversational, not salesy
- Be specific, not generic

For each hook, provide:
1. The hook text
2. Which hook type template it follows
3. The energy level (1-10)
4. A brief explanation of why it works

Respond in JSON format:
{
  "hooks": [
    {
      "text": "The hook text here",
      "hookType": "problem_solution",
      "energyLevel": 7,
      "whyItWorks": "Brief explanation"
    }
  ],
  "testingTip": "One actionable tip for testing these hooks"
}`;
}

function categorizeHooksByAudience(hooks: GeneratedHook[]): {
  bestForCold: string[];
  bestForWarm: string[];
  bestForHot: string[];
} {
  const recommendations = {
    bestForCold: [] as string[],
    bestForWarm: [] as string[],
    bestForHot: [] as string[],
  };

  // Hook types best for different audience temperatures
  const coldHookTypes = ["problem_solution", "curiosity_gap", "time_specific"];
  const warmHookTypes = ["social_proof", "personal_transformation", "contrarian_authority"];
  const hotHookTypes = ["urgency", "simplicity", "social_proof"];

  hooks.forEach((hook) => {
    if (coldHookTypes.includes(hook.hookType)) {
      recommendations.bestForCold.push(hook.id);
    }
    if (warmHookTypes.includes(hook.hookType)) {
      recommendations.bestForWarm.push(hook.id);
    }
    if (hotHookTypes.includes(hook.hookType)) {
      recommendations.bestForHot.push(hook.id);
    }
  });

  return recommendations;
}

// Simple hook variation schema for influencer scripts
const simpleHookVariationSchema = z.object({
  originalHook: z.string().min(1).max(500),
  topic: z.string().min(1).max(500).optional(),
  niche: z.string().max(200).optional(),
  tone: z.string().max(100).optional(),
  count: z.number().int().min(1).max(10).optional().default(5),
});

async function handleSimpleHookVariations(body: z.infer<typeof simpleHookVariationSchema>, anthropicKey: string) {
  const anthropic = new Anthropic({
    apiKey: anthropicKey,
  });

  const prompt = `You are an expert at creating hook variations for social media content.

ORIGINAL HOOK:
"${body.originalHook}"

${body.topic ? `TOPIC: ${body.topic}` : ""}
${body.niche ? `NICHE: ${body.niche}` : ""}
${body.tone ? `TONE: ${body.tone}` : ""}

Generate ${body.count} alternative hooks that:
1. Keep the same core emotional trigger
2. Use different words and structures
3. Feel fresh but related to the original
4. Are 5-15 words each
5. Stop the scroll in the first 3 seconds

Return ONLY a JSON array of hook strings:
["hook 1", "hook 2", "hook 3", ...]`;

  const message = await anthropic.messages.create({
    model: "claude-sonnet-4-20250514",
    max_tokens: 1000,
    messages: [{ role: "user", content: prompt }],
  });

  const content = message.content[0];
  if (content.type !== "text") {
    throw new ApiError("Unexpected response type from AI", 500);
  }

  try {
    const jsonText = content.text
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();
    const hooks = JSON.parse(jsonText);
    return NextResponse.json({ hooks });
  } catch {
    throw new ApiError("Failed to parse hooks response", 500);
  }
}

async function handlePost(request: AuthenticatedRequest) {
  const rawBody = await request.json();

  // BYOK: Get Anthropic key from user's stored keys
  const userKeys = await getUserApiKeysFromDB(request.userId);
  const anthropicKeyResult = requireApiKey(userKeys, 'anthropic', 'Anthropic');
  if (!anthropicKeyResult.valid) {
    throw new ApiError(anthropicKeyResult.error, 400);
  }

    {
    // If request has originalHook, use simple variation generation
    if (rawBody.originalHook) {
      const body = simpleHookVariationSchema.parse(rawBody);
      return handleSimpleHookVariations(body, anthropicKeyResult.key);
    }

    // Otherwise use the full hook generation
    const body = generateHooksAiSchema.parse(rawBody);

    const anthropic = new Anthropic({
      apiKey: anthropicKeyResult.key,
    });

    const prompt = buildHookGenerationPrompt(body);

    const message = await anthropic.messages.create({
      model: "claude-sonnet-4-20250514",
      max_tokens: 2000,
      messages: [{ role: "user", content: prompt }],
    });

    const content = message.content[0];
    if (content.type !== "text") {
      throw new ApiError("Unexpected response type from AI", 500);
    }

    // Parse the JSON response
    let parsedResponse: {
      hooks: Array<{
        text: string;
        hookType: string;
        energyLevel: number;
        whyItWorks: string;
      }>;
      testingTip: string;
    };

    try {
      // Extract JSON from the response (handle markdown code blocks)
      let jsonText = content.text;
      const jsonMatch = jsonText.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
      if (jsonMatch) {
        jsonText = jsonMatch[1];
      }
      parsedResponse = JSON.parse(jsonText);
    } catch {
      throw new ApiError("Failed to parse AI response", 500);
    }

    // Transform and enrich the hooks
    const enrichedHooks: GeneratedHook[] = parsedResponse.hooks.map((hook, index) => {
      const hookTemplate = getHookById(hook.hookType);
      return {
        id: `hook_${index + 1}`,
        text: hook.text,
        hookType: hook.hookType,
        hookTypeName: hookTemplate?.name || hook.hookType,
        energyLevel: hook.energyLevel,
        wordCount: hook.text.split(/\s+/).length,
        whyItWorks: hook.whyItWorks,
      };
    });

    // Sort by energy level if specified
    if (body.energyLevel) {
      enrichedHooks.sort(
        (a, b) =>
          Math.abs(a.energyLevel - body.energyLevel!) -
          Math.abs(b.energyLevel - body.energyLevel!)
      );
    }

    // Categorize hooks by audience temperature
    const recommendations = categorizeHooksByAudience(enrichedHooks);

    const response: HookGenerationResponse = {
      hooks: enrichedHooks,
      recommendations,
      testingTip: parsedResponse.testingTip,
    };

    return NextResponse.json(response);
  }
}

async function handleGet() {
  // Return available hook types with their formulas and examples
  const hookTypes = HOOK_TYPES.map((hook) => ({
    id: hook.id,
    name: hook.name,
    formula: hook.formula,
    whyItWorks: hook.why_it_works,
    energyLevel: hook.energy_level,
    examples: hook.examples,
    bestFor: hook.best_for,
  }));

  return NextResponse.json({ hookTypes });
}

export const POST = protectedApi(handlePost, "aiGeneration");

export const GET = protectedApi(async (_request: AuthenticatedRequest) => {
  return handleGet();
});
