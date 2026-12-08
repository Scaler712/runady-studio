import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { protectedApi, ApiError } from "@/lib/api-utils";
import { AuthenticatedRequest } from "@/lib/api-auth";
import { getUserApiKeysFromDB, requireApiKey } from "@/lib/api-keys";
import {
  CORE_ANGLES,
  getAngleById,
  HOOK_TYPES,
  getHookById,
} from "@/lib/knowledge";
import {
  LIFE_FORCE_8,
  SCRIPT_TYPES,
  TONE_PRESETS,
  EMOTIONAL_JOURNEY,
  MENTAL_MOVIE_TRANSFORMS,
  REFRAME_PATTERNS,
  buildScriptStructure,
  type ScriptTypeId,
} from "@/lib/copywriting-engine";

// ============================================================================
// Schemas
// ============================================================================

const productSchema = z.object({
  name: z.string().min(1).max(200),
  description: z.string().min(1).max(2000),
  benefits: z.array(z.string()).optional(),
  price: z.string().optional(),
  url: z.string().url().optional(),
});

const audienceSchema = z.object({
  description: z.string().min(1).max(500),
  temperature: z.enum(["cold", "warm", "hot"]),
  painPoints: z.array(z.string()).optional(),
  desires: z.array(z.string()).optional(),
});

const brandSchema = z.object({
  voice: z.string().max(200).optional(),
  forbiddenWords: z.array(z.string()).optional(),
  requiredElements: z.array(z.string()).optional(),
  toneAdjectives: z.array(z.string()).optional(),
});

const generateScriptAiSchema = z.object({
  product: productSchema,
  audience: audienceSchema,
  angleId: z.string().min(1),
  hookId: z.string().optional(),
  duration: z.union([
    z.literal(15),
    z.literal(30),
    z.literal(45),
    z.literal(60),
  ]),
  includeTimingMarkers: z.boolean().optional().default(false),
  includeVisualCues: z.boolean().optional().default(false),
  includeHookVariations: z.boolean().optional().default(false),
  brand: brandSchema.optional(),
  industry: z.string().min(1).max(100),
});

type GenerateScriptAiInput = z.infer<typeof generateScriptAiSchema>;

// ============================================================================
// Duration Guidelines
// ============================================================================

const DURATION_GUIDELINES: Record<
  15 | 30 | 45 | 60,
  { wordCount: string; structure: string; bestFor: string }
> = {
  15: {
    wordCount: "35-45 words",
    structure: "Hook (3s) + Single benefit (7s) + CTA (5s)",
    bestFor: "Awareness, retargeting, simple offers",
  },
  30: {
    wordCount: "70-85 words",
    structure: "Hook (5s) + Problem (8s) + Solution (12s) + CTA (5s)",
    bestFor: "Most common format, balanced message delivery",
  },
  45: {
    wordCount: "100-120 words",
    structure:
      "Hook (5s) + Problem (10s) + Solution (15s) + Proof (10s) + CTA (5s)",
    bestFor: "Complex products, building trust, higher ticket offers",
  },
  60: {
    wordCount: "140-160 words",
    structure:
      "Hook (5s) + Problem (12s) + Mechanism (15s) + Solution (15s) + Proof (8s) + CTA (5s)",
    bestFor: "Full narrative arc, educational content, mechanism-heavy offers",
  },
};

// ============================================================================
// Script Output Types
// ============================================================================

interface ScriptOutput {
  hook: string;
  body: string;
  cta: string;
  fullScript: string;
  withTimingMarkers?: string;
}

interface VisualCue {
  timestamp: string;
  action: string;
  expression: string;
}

interface PerformanceNotes {
  energyLevel: string;
  toneShifts: string[];
  keyEmphasis: string[];
}

interface GenerateScriptAiResponse {
  script: ScriptOutput;
  metadata: {
    angleUsed: string;
    angleName: string;
    hookTypeUsed: string;
    duration: number;
    wordCount: number;
    estimatedReadTime: string;
  };
  hookVariations?: string[];
  visualCues?: VisualCue[];
  performanceNotes: PerformanceNotes;
}

// ============================================================================
// Prompt Building
// ============================================================================

function buildSystemPrompt(
  input: GenerateScriptAiInput,
  angle: NonNullable<ReturnType<typeof getAngleById>>,
  hook: ReturnType<typeof getHookById>
): string {
  const durationGuide = DURATION_GUIDELINES[input.duration];

  const brandConstraints = input.brand
    ? `
BRAND CONSTRAINTS:
- Voice: ${input.brand.voice || "Natural, conversational"}
- Tone: ${input.brand.toneAdjectives?.join(", ") || "Authentic"}
- Forbidden words/phrases: ${input.brand.forbiddenWords?.join(", ") || "None specified"}
- Required elements: ${input.brand.requiredElements?.join(", ") || "None specified"}
`
    : "";

  return `You are an experienced direct-response copywriter who knows what works in UGC ads.

Your task is to write a ${input.duration}-second video ad script that converts ${input.audience.temperature} traffic.

ANGLE BEING USED: ${angle.name}
- Core approach: ${angle.description}
- Formula: ${angle.formula}
- Visual direction: ${angle.visual_direction}
- When to use: ${angle.when_to_use}

${
  hook
    ? `HOOK TYPE: ${hook.name}
- Formula: ${hook.formula}
- Why it works: ${hook.why_it_works}
- Energy level: ${hook.energy_level}/10
`
    : ""
}

DURATION REQUIREMENTS:
- Target: ${input.duration} seconds (~${durationGuide.wordCount})
- Structure: ${durationGuide.structure}
- Best for: ${durationGuide.bestFor}

AUDIENCE PROFILE:
- Description: ${input.audience.description}
- Temperature: ${input.audience.temperature}
${input.audience.painPoints?.length ? `- Pain points: ${input.audience.painPoints.join(", ")}` : ""}
${input.audience.desires?.length ? `- Desires: ${input.audience.desires.join(", ")}` : ""}

INDUSTRY: ${input.industry}

${brandConstraints}

COPYWRITING PRINCIPLES:
1. Hooks must stop the scroll in the first 3 seconds
2. Use specific details over generic claims (numbers, timeframes, exact results)
3. Build emotional resonance before logical arguments
4. Include natural speech patterns - contractions, pauses, emphasis
5. CTA should be clear, specific, and low-friction
6. Sound like a real person sharing, not a brand selling

FORMATTING RULES:
- Use [pause] for natural breaks
- Use *word* for spoken emphasis
- Keep sentences short and punchy
- Avoid jargon and corporate speak`;
}

function buildUserPrompt(
  input: GenerateScriptAiInput,
  angle: NonNullable<ReturnType<typeof getAngleById>>,
  hook: ReturnType<typeof getHookById>
): string {
  const productInfo = `
PRODUCT:
- Name: ${input.product.name}
- Description: ${input.product.description}
${input.product.benefits?.length ? `- Key benefits: ${input.product.benefits.join(", ")}` : ""}
${input.product.price ? `- Price: ${input.product.price}` : ""}
${input.product.url ? `- URL: ${input.product.url}` : ""}
`;

  const outputFormat = `
Please generate the script with this exact JSON structure:
{
  "hook": "The opening hook (first 3-5 seconds)",
  "body": "The main body of the script",
  "cta": "The call-to-action",
  "fullScript": "The complete script as one continuous piece",
  ${input.includeTimingMarkers ? '"withTimingMarkers": "The full script with [0-3s], [3-10s], etc. timing markers",' : ""}
  "performanceNotes": {
    "energyLevel": "1-10 scale with description (e.g., '7 - Enthusiastic but not over the top')",
    "toneShifts": ["Array of tone changes throughout the script"],
    "keyEmphasis": ["Words or phrases to emphasize"]
  }${input.includeVisualCues ? `,
  "visualCues": [
    {"timestamp": "0-3s", "action": "What to show", "expression": "Facial expression/body language"}
  ]` : ""}${input.includeHookVariations ? `,
  "hookVariations": ["5 alternative hook variations using the same angle but different approaches"]` : ""}
}

IMPORTANT: Return ONLY valid JSON. No markdown, no explanation, just the JSON object.`;

  return `${productInfo}

ANGLE: ${angle.name}
${hook ? `HOOK TYPE: ${hook.name}` : "Use the most effective hook for this angle and audience"}

Generate a ${input.duration}-second video ad script following the angle's formula and visual direction.

${outputFormat}`;
}

// ============================================================================
// AI Influencer Script Generation (New Schema) - Moved before handlePost
// ============================================================================

const influencerScriptSchema = z.object({
  // Required fields
  topic: z.string().min(5).max(500),
  scriptTypes: z.array(z.string()).min(1).max(3),
  lifeForces: z.array(z.string()).min(1).max(3),

  // Optional identifiers
  influencerId: z.string().optional(),
  characterId: z.string().optional(),

  // Niche info
  niche: z.string().max(200).optional(),
  nicheCategory: z.string().max(50).optional(),

  // Configuration
  tone: z.string().default("warm"),
  emotionalEmphasis: z.array(z.string()).optional(),
  additionalContext: z.string().max(1000).optional(),

  // Character context
  characterBible: z.string().optional(),
  characterName: z.string().optional(),

  // Iteration mode
  action: z.enum(["generate", "adjust_tone", "new_hook", "new_type", "punch_up", "regenerate"]).optional(),
  originalScript: z.object({
    hook: z.string(),
    body: z.string(),
    close: z.string(),
    fullScript: z.string(),
    scriptType: z.string(),
  }).optional(),
});

type InfluencerScriptInput = z.infer<typeof influencerScriptSchema>;

type TonePreset = (typeof TONE_PRESETS)[number];

function buildInfluencerSystemPrompt(input: InfluencerScriptInput): string {
  const selectedLifeForces = LIFE_FORCE_8.filter((lf) =>
    input.lifeForces.includes(lf.id)
  );
  const tonePreset = TONE_PRESETS.find((t: TonePreset) => t.id === input.tone);
  const emphasizedBeats = input.emotionalEmphasis?.length
    ? EMOTIONAL_JOURNEY.beats.filter((b) =>
        input.emotionalEmphasis?.includes(b.name)
      )
    : [];

  return `You are an elite AI influencer scriptwriter trained in consumer psychology and direct response copywriting.

You write scripts for AI influencers that build deep emotional connections with viewers and drive action.

=== LIFE FORCE 8 DESIRES TO TAP INTO ===
These are biologically hardwired desires. Your script must activate these:
${selectedLifeForces
  .map(
    (lf) => `- ${lf.name}: ${lf.description}
  Triggers: ${lf.triggers.join(", ")}`
  )
  .join("\n")}

=== TONE ===
${tonePreset ? `${tonePreset.name}: ${tonePreset.description}
Characteristics: ${tonePreset.characteristics.join(", ")}` : "Warm and nurturing"}

=== EMOTIONAL JOURNEY FRAMEWORK ===
${EMOTIONAL_JOURNEY.beats
  .map(
    (beat) => `${beat.name} (${beat.aka}): ${beat.description}
  Example: "${beat.example}"`
  )
  .join("\n\n")}
${emphasizedBeats.length > 0 ? `\nEMPHASIZE: ${emphasizedBeats.map((b) => b.name).join(", ")}` : ""}

=== MENTAL MOVIE TECHNIQUE ===
${MENTAL_MOVIE_TRANSFORMS.slice(0, 3)
  .map((mm) => `- "${mm.vague}" → "${mm.visual}"`)
  .join("\n")}

=== REFRAME PATTERNS ===
${REFRAME_PATTERNS.slice(0, 3)
  .map((r) => `- ${r.pattern}: "${r.example}"`)
  .join("\n")}

${input.characterBible ? `=== CHARACTER VOICE ===
${input.characterName ? `Name: ${input.characterName}` : ""}
${input.characterBible}` : ""}

=== PRINCIPLES ===
1. Hook stops scroll in 3 seconds
2. Use mental movies
3. Include reframe
4. End on emotion
5. Sound human`;
}

function buildInfluencerUserPrompt(
  input: InfluencerScriptInput,
  scriptTypeId: string
): string {
  const scriptType = SCRIPT_TYPES[scriptTypeId as ScriptTypeId];
  if (!scriptType) {
    throw new ApiError(`Invalid script type: ${scriptTypeId}`, 400);
  }

  const structure = buildScriptStructure(scriptTypeId as ScriptTypeId);

  return `Generate a ${scriptType.name} script:

TOPIC: ${input.topic}
${input.niche ? `NICHE: ${input.niche}` : ""}
${input.additionalContext ? `CONTEXT: ${input.additionalContext}` : ""}

TYPE: ${scriptType.name}
- ${scriptType.description}
- Best For: ${scriptType.bestFor.join(", ")}
- Length: ${scriptType.length}

STRUCTURE:
${structure.map((s) => `[${s.timing}] ${s.section}: ${s.description}`).join("\n")}

LIFE FORCES: ${input.lifeForces.join(", ")}

Return JSON:
{
  "hook": "Opening hook (3-7 seconds)",
  "body": "Main body with value",
  "close": "Emotional closing",
  "fullScript": "Complete flowing script",
  "wordCount": number,
  "estimatedDuration": number,
  "scriptType": "${scriptTypeId}",
  "validationScores": {
    "hookStopsScroll": 1-10,
    "mentalMoviesPresent": 1-10,
    "containsReframe": 1-10,
    "endsOnEmotion": 1-10,
    "matchesCharacterVoice": 1-10
  },
  "psychologyNotes": ["Psychology notes"]
}

Return ONLY valid JSON.`;
}

function buildIterationPrompt(
  input: InfluencerScriptInput,
  action: string
): string {
  if (!input.originalScript) {
    throw new ApiError("Original script required for iteration", 400);
  }

  const prompts: Record<string, string> = {
    adjust_tone: `Adjust tone to be ${input.tone === "warm" ? "more direct" : "warmer"}. Keep structure.`,
    new_hook: `Keep body/close, generate 3 different hooks using different approaches.`,
    new_type: `Convert to ${input.scriptTypes[0]} script type. Same topic.`,
    punch_up: `Make language more visual and visceral. Transform vague to specific.`,
    regenerate: `Generate completely new script. Fresh angles. Same topic: ${input.topic}`,
  };

  return `${prompts[action] || prompts.regenerate}

ORIGINAL:
Hook: ${input.originalScript.hook}
Body: ${input.originalScript.body}
Close: ${input.originalScript.close}

Return same JSON structure.`;
}

async function handleInfluencerScript(body: InfluencerScriptInput, userId: string, workspaceId: string, supabase: import("@supabase/supabase-js").SupabaseClient) {
  // BYOK: Get Anthropic key from user's stored keys
  const userKeys = await getUserApiKeysFromDB(userId);
  const anthropicKeyResult = requireApiKey(userKeys, 'anthropic', 'Anthropic');
  if (!anthropicKeyResult.valid) {
    throw new ApiError(anthropicKeyResult.error, 400);
  }

  const anthropic = new Anthropic({
    apiKey: anthropicKeyResult.key,
  });

  const systemPrompt = buildInfluencerSystemPrompt(body);
  const isIteration = body.action && body.action !== "generate" && body.originalScript;

  // Deduct credits before API calls (1 per script to generate) with automatic refund on failure
  const scriptCount = isIteration ? 1 : body.scriptTypes.length;
    {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const scripts: any[] = [];
    if (isIteration) {
      const userPrompt = buildIterationPrompt(body, body.action!);
      const message = await anthropic.messages.create({
        model: "claude-sonnet-4-20250514",
        max_tokens: 3000,
        system: systemPrompt,
        messages: [{ role: "user", content: userPrompt }],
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
        scripts.push(JSON.parse(jsonText));
      } catch {
        throw new ApiError("Failed to parse script response", 500);
      }
    } else {
      for (const scriptTypeId of body.scriptTypes) {
        const userPrompt = buildInfluencerUserPrompt(body, scriptTypeId);
        const message = await anthropic.messages.create({
          model: "claude-sonnet-4-20250514",
          max_tokens: 3000,
          system: systemPrompt,
          messages: [{ role: "user", content: userPrompt }],
        });

        const content = message.content[0];
        if (content.type !== "text") continue;

        try {
          const jsonText = content.text
            .replace(/^```json\s*/i, "")
            .replace(/^```\s*/i, "")
            .replace(/\s*```$/i, "")
            .trim();
          scripts.push({
            ...JSON.parse(jsonText),
            lifeForces: body.lifeForces,
            tone: body.tone,
          });
        } catch {
          console.error(`Failed to parse script for type ${scriptTypeId}`);
        }
      }
    }

    if (scripts.length === 0) {
      throw new ApiError("Failed to generate scripts", 500);
    }

    return NextResponse.json({
      scripts,
      metadata: {
        topic: body.topic,
        niche: body.niche,
        scriptTypes: body.scriptTypes,
        lifeForces: body.lifeForces,
        tone: body.tone,
        characterName: body.characterName,
      },
    });
  }
}

// ============================================================================
// API Handlers
// ============================================================================

async function handlePost(request: AuthenticatedRequest) {
  const body = await request.json();

  // If request has scriptTypes and lifeForces, use influencer script generation
  if (body.scriptTypes && body.lifeForces) {
    const input = influencerScriptSchema.parse(body);
    return handleInfluencerScript(input, request.userId, request.workspaceId, request.supabase);
  }

  // Otherwise, use the original ad script generation
  const input = generateScriptAiSchema.parse(body);

  // Validate angle exists
  const angle = getAngleById(input.angleId);
  if (!angle) {
    throw new ApiError(
      `Invalid angleId: ${input.angleId}. Use GET to see available angles.`,
      400
    );
  }

  // Get hook if specified
  const hook = input.hookId ? getHookById(input.hookId) : undefined;
  if (input.hookId && !hook) {
    throw new ApiError(
      `Invalid hookId: ${input.hookId}. Use GET to see available hooks.`,
      400
    );
  }

  // BYOK: Get Anthropic key from user's stored keys
  const userKeys = await getUserApiKeysFromDB(request.userId);
  const anthropicKeyResult = requireApiKey(userKeys, 'anthropic', 'Anthropic');
  if (!anthropicKeyResult.valid) {
    throw new ApiError(anthropicKeyResult.error, 400);
  }

  const anthropic = new Anthropic({
    apiKey: anthropicKeyResult.key,
  });

  const systemPrompt = buildSystemPrompt(input, angle, hook);
  const userPrompt = buildUserPrompt(input, angle, hook);

  // Deduct credits before API call with automatic refund on failure
    {
    const message = await anthropic.messages.create({
      model: "claude-sonnet-4-20250514",
      max_tokens: 2500,
      system: systemPrompt,
      messages: [{ role: "user", content: userPrompt }],
    });

    const content = message.content[0];
    if (content.type !== "text") {
      throw new ApiError("Unexpected response type from AI", 500);
    }

    // Parse the JSON response
    let parsed: {
      hook: string;
      body: string;
      cta: string;
      fullScript: string;
      withTimingMarkers?: string;
      performanceNotes: PerformanceNotes;
      visualCues?: VisualCue[];
      hookVariations?: string[];
    };

    try {
      // Clean up potential markdown wrapping
      const jsonText = content.text
        .replace(/^```json\s*/i, "")
        .replace(/^```\s*/i, "")
        .replace(/\s*```$/i, "")
        .trim();
      parsed = JSON.parse(jsonText);
    } catch {
      throw new ApiError(
        "Failed to parse script response. Please try again.",
        500
      );
    }

    // Calculate word count
    const wordCount = parsed.fullScript
      .replace(/\[.*?\]/g, "") // Remove timing markers
      .replace(/\*.*?\*/g, (match) => match.slice(1, -1)) // Remove emphasis markers
      .split(/\s+/)
      .filter(Boolean).length;

    // Estimate read time (average speaking pace is ~150 words per minute)
    const readTimeSeconds = Math.round((wordCount / 150) * 60);

    const response: GenerateScriptAiResponse = {
      script: {
        hook: parsed.hook,
        body: parsed.body,
        cta: parsed.cta,
        fullScript: parsed.fullScript,
        ...(input.includeTimingMarkers && parsed.withTimingMarkers
          ? { withTimingMarkers: parsed.withTimingMarkers }
          : {}),
      },
      metadata: {
        angleUsed: input.angleId,
        angleName: angle.name,
        hookTypeUsed: input.hookId || "auto-selected",
        duration: input.duration,
        wordCount,
        estimatedReadTime: `${readTimeSeconds}s`,
      },
      performanceNotes: parsed.performanceNotes,
      ...(input.includeVisualCues && parsed.visualCues
        ? { visualCues: parsed.visualCues }
        : {}),
      ...(input.includeHookVariations && parsed.hookVariations
        ? { hookVariations: parsed.hookVariations }
        : {}),
    };

    return NextResponse.json(response);
  }
}

async function handleGet() {
  // Build angle info for GET response
  const angles = CORE_ANGLES.map((angle) => ({
    id: angle.id,
    name: angle.name,
    description: angle.description,
    formula: angle.formula,
    whenToUse: angle.when_to_use,
    visualDirection: angle.visual_direction,
    exampleHooks: angle.example_hooks,
    industries: angle.industries,
  }));

  // Build hook info for GET response
  const hooks = HOOK_TYPES.map((hook) => ({
    id: hook.id,
    name: hook.name,
    formula: hook.formula,
    whyItWorks: hook.why_it_works,
    energyLevel: hook.energy_level,
    examples: hook.examples,
    bestFor: hook.best_for,
  }));

  // Duration info
  const durations = Object.entries(DURATION_GUIDELINES).map(
    ([seconds, info]) => ({
      seconds: parseInt(seconds),
      wordCount: info.wordCount,
      structure: info.structure,
      bestFor: info.bestFor,
    })
  );

  return NextResponse.json({
    angles,
    hooks,
    durations,
    audienceTemperatures: [
      {
        value: "cold",
        description:
          "Never heard of you. Need problem awareness and trust building.",
      },
      {
        value: "warm",
        description:
          "Knows the problem, exploring solutions. Ready for proof and differentiation.",
      },
      {
        value: "hot",
        description:
          "Ready to buy, just needs the push. Focus on urgency and social proof.",
      },
    ],
  });
}

// ============================================================================
// Exports
// ============================================================================

export const POST = protectedApi(handlePost, "aiGeneration");

export const GET = protectedApi(async (_request: AuthenticatedRequest) => {
  return handleGet();
});
