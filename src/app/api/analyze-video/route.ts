import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { protectedApi, validateBody, ApiError } from "@/lib/api-utils";
import { AuthenticatedRequest } from "@/lib/api-auth";
import { z } from "zod";
import { getUserApiKeysFromDB, requireApiKey } from "@/lib/api-keys";

// Video analysis request schema
const analyzeVideoSchema = z.object({
  videoUrl: z.string().url(),
  productName: z.string().min(1).max(200),
  productDescription: z.string().max(2000).optional(),
  targetAudience: z.string().max(500).optional(),
});

// Structure detected in reference video
export interface VideoStructure {
  totalDuration: number; // estimated seconds
  hook: {
    timing: string; // e.g., "0-3s"
    type: string; // e.g., "question", "statement", "visual"
    description: string;
  };
  sections: Array<{
    timing: string;
    type: "problem" | "solution" | "benefit" | "social_proof" | "demo" | "testimonial" | "cta";
    description: string;
    keyMessage: string;
  }>;
  cta: {
    timing: string;
    type: string;
    text: string;
  };
  visualStyle: {
    setting: string;
    lighting: string;
    cameraWork: string;
    pacing: string;
  };
  audioStyle: {
    musicType: string;
    voiceStyle: string;
    soundEffects: string[];
  };
}

// Generated content based on analysis
export interface GeneratedContent {
  script: string;
  videoPrompt: string;
  structure: VideoStructure;
  adaptationNotes: string[];
}

async function handlePost(request: AuthenticatedRequest) {
  const body = await validateBody(request, analyzeVideoSchema);
  const { videoUrl, productName, productDescription, targetAudience } = body;

  // BYOK: Get Anthropic key from user's stored keys
  const userKeys = await getUserApiKeysFromDB(request.userId);
  const anthropicKeyResult = requireApiKey(userKeys, 'anthropic', 'Anthropic');
  if (!anthropicKeyResult.valid) {
    throw new ApiError(anthropicKeyResult.error, 400);
  }
    {
    const anthropic = new Anthropic({
      apiKey: anthropicKeyResult.key,
    });

    // First, analyze the reference video structure
    const analysisPrompt = `You are a professional UGC video analyst. Analyze this reference video URL and extract its structure for recreation.

VIDEO URL: ${videoUrl}

Note: You cannot actually view the video, but based on the URL and common patterns for this platform, provide a realistic analysis of what a successful ad video from this source would typically look like. Use your knowledge of viral UGC ad patterns.

If the URL is from:
- TikTok: Assume fast-paced, hook-heavy, 15-30s format
- YouTube: Could be Shorts (vertical, 60s max) or standard (horizontal, longer)
- Instagram Reels: Similar to TikTok, 15-90s, trend-focused
- Facebook: Could be feed video (square/vertical) or Reels

Analyze and provide a detailed breakdown of the likely video structure:

1. HOOK ANALYSIS (first 3 seconds)
   - Type of hook used (question, shocking statement, visual, etc.)
   - Why it works to stop the scroll

2. BODY STRUCTURE
   - Break down each section with timing
   - Identify the flow: problem → agitation → solution → proof → CTA

3. VISUAL STYLE
   - Setting/location description
   - Lighting style
   - Camera movements and angles
   - Pacing (cuts per section)

4. AUDIO STYLE
   - Background music type
   - Voice-over style (energetic, calm, conversational)
   - Any sound effects

5. CTA ANALYSIS
   - When the CTA appears
   - What type (urgency, simple, offer-based)
   - The exact phrasing pattern

Respond in this exact JSON format:
\`\`\`json
{
  "totalDuration": 30,
  "hook": {
    "timing": "0-3s",
    "type": "question",
    "description": "Opens with relatable question about common problem"
  },
  "sections": [
    {
      "timing": "3-8s",
      "type": "problem",
      "description": "Shows the struggle/pain point",
      "keyMessage": "You know how frustrating it is when..."
    },
    {
      "timing": "8-15s",
      "type": "solution",
      "description": "Introduces the product naturally",
      "keyMessage": "I found something that actually works..."
    },
    {
      "timing": "15-22s",
      "type": "benefit",
      "description": "Shows results/transformation",
      "keyMessage": "Now I can finally..."
    },
    {
      "timing": "22-30s",
      "type": "cta",
      "description": "Clear call to action",
      "keyMessage": "Link in bio to try it yourself"
    }
  ],
  "cta": {
    "timing": "25-30s",
    "type": "urgency",
    "text": "Limited time offer - link in bio"
  },
  "visualStyle": {
    "setting": "Home environment, casual setting",
    "lighting": "Natural daylight, soft and flattering",
    "cameraWork": "Handheld selfie style, occasional cuts to product shots",
    "pacing": "Medium - 2-3 second shots, faster during demo"
  },
  "audioStyle": {
    "musicType": "Upbeat trending audio, subtle volume",
    "voiceStyle": "Conversational, authentic, slightly energetic",
    "soundEffects": ["subtle whoosh on transitions"]
  }
}
\`\`\``;

    const analysisResponse = await anthropic.messages.create({
      model: "claude-sonnet-4-20250514",
      max_tokens: 2000,
      messages: [{ role: "user", content: analysisPrompt }],
    });

    const analysisContent = analysisResponse.content[0];
    if (analysisContent.type !== "text") {
      throw new Error("Unexpected response type");
    }

    // Extract JSON from response
    let structure: VideoStructure;
    try {
      const jsonMatch = analysisContent.text.match(/```json\n?([\s\S]*?)\n?```/);
      if (jsonMatch) {
        structure = JSON.parse(jsonMatch[1]);
      } else {
        // Try to parse the entire response as JSON
        structure = JSON.parse(analysisContent.text);
      }
    } catch {
      throw new ApiError("Failed to parse video structure analysis", 500);
    }

    // Now generate adapted content for the user's product
    const adaptationPrompt = `Based on this successful video structure, create an adapted version for a new product.

REFERENCE VIDEO STRUCTURE:
${JSON.stringify(structure, null, 2)}

NEW PRODUCT DETAILS:
- Product: ${productName}
- Description: ${productDescription || "A product that solves a common problem"}
- Target Audience: ${targetAudience || "General consumers"}

Create:

1. ADAPTED SCRIPT
Write a complete script following the same structure but for the new product. Match the timing, energy, and style of each section.

2. VIDEO GENERATION PROMPT
Write a detailed prompt for an AI video generator (Veo, Kling, Runway, etc.) that recreates the visual style with the new product context. Include:
- Character description
- Setting/location
- Lighting and mood
- Camera movements
- Pacing and energy
- Key visual moments

3. ADAPTATION NOTES
- What elements were kept from the original
- What was modified for the new product
- Tips for performance/delivery

Format your response as:

---SCRIPT---
[The complete spoken script with timing markers]

---VIDEO_PROMPT---
[The video generation prompt]

---NOTES---
[Bullet points of adaptation notes]`;

    const adaptationResponse = await anthropic.messages.create({
      model: "claude-sonnet-4-20250514",
      max_tokens: 3000,
      messages: [{ role: "user", content: adaptationPrompt }],
    });

    const adaptationContent = adaptationResponse.content[0];
    if (adaptationContent.type !== "text") {
      throw new Error("Unexpected response type");
    }

    // Parse the adaptation response
    const text = adaptationContent.text;

    const scriptMatch = text.match(/---SCRIPT---\n?([\s\S]*?)(?=---VIDEO_PROMPT---|$)/);
    const promptMatch = text.match(/---VIDEO_PROMPT---\n?([\s\S]*?)(?=---NOTES---|$)/);
    const notesMatch = text.match(/---NOTES---\n?([\s\S]*?)$/);

    const script = scriptMatch ? scriptMatch[1].trim() : "";
    const videoPrompt = promptMatch ? promptMatch[1].trim() : "";
    const notesText = notesMatch ? notesMatch[1].trim() : "";

    const adaptationNotes = notesText
      .split("\n")
      .filter((line) => line.trim().startsWith("-") || line.trim().startsWith("•"))
      .map((line) => line.replace(/^[-•]\s*/, "").trim());

    const result: GeneratedContent = {
      script,
      videoPrompt,
      structure,
      adaptationNotes,
    };

    return NextResponse.json(result);
  }
}

export const POST = protectedApi(handlePost, "default");
