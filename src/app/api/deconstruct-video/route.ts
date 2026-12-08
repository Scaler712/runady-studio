import { NextResponse } from "next/server";
import OpenAI from "openai";
import { z } from "zod";
import { protectedApi, validateBody, ApiError } from "@/lib/api-utils";
import { AuthenticatedRequest } from "@/lib/api-auth";
import { getUserApiKeysFromDB, requireApiKey } from "@/lib/api-keys";

// =============================================================================
// Schema
// =============================================================================

const deconstructVideoSchema = z.object({
  videoUrl: z.string().url().optional(),
  videoBase64: z.string().optional(),
  analysisDepth: z.enum(["quick", "standard", "detailed"]).optional().default("standard"),
  focusAreas: z.array(z.enum([
    "hands",
    "face",
    "body",
    "camera",
    "lighting",
    "audio",
    "all"
  ])).optional().default(["all"]),
}).refine(
  (data) => data.videoUrl || data.videoBase64,
  { message: "Either videoUrl or videoBase64 is required" }
);

// =============================================================================
// Types
// =============================================================================

interface ActionCluster {
  timestamp: string;
  hands: string;
  head: string;
  eyes: string;
  brows: string;
  mouth: string;
  body: string;
  notes?: string;
}

interface DeconstructionResult {
  subjectDescription: {
    age: string;
    gender: string;
    appearance: string;
    clothing: string;
    setting: string;
    lighting: string;
    cameraAngle: string;
  };
  fumomziProtocol: string;
  actionBreakdown: ActionCluster[];
  scriptAndTonality: {
    transcript: string;
    toneMarkers: string[];
  };
  moodAndPacing: {
    energy: string;
    style: string;
    pace: string;
    audioNotes: string;
  };
  reconstructionPrompt: string;
  totalDuration: string;
}

// =============================================================================
// The FUMOMZI Protocol Prompt
// =============================================================================

const DECONSTRUCTION_PROMPT = `Analyze this video frame-by-frame at 15 FPS. Output a reconstruction prompt I can use to recreate this exact video with AI.

FORMAT YOUR OUTPUT EXACTLY LIKE THIS:

SUBJECT DESCRIPTION:
[Age, gender, appearance, clothing, setting, lighting, camera angle]

FUMOMZI PROTOCOL:
[Describe their default hand position when not gesturing — e.g., "Hands clasped in lap, thumbs occasionally tapping" or "Right hand holds phone, left hand rests on table"]

ACTION BREAKDOWN:

[Action]: [0.0s-0.5s] [Simultaneous Cluster: [Pre-roll buffer — describe initial state before speaking: breath, eye lock, stillness, etc.]]

[0.5s-Xs] [Simultaneous Cluster: [Hands: exact position + micro-movements] + [Head: tilt/nod/turn direction] + [Eyes: gaze/blinks] + [Brows: raised/furrowed] + [Mouth: expression]]

[Xs-Xs] [Simultaneous Cluster: ...]

Continue for entire video, breaking into 2-4 second chunks. Every cluster must include:

Hands (position, gesture, micro-movement)
Head (tilt, nod, turn, stillness)
Eyes (gaze direction, blinks, widening)
Brows (raised, furrowed, neutral)
Mouth/expression (smile, serious, talking)
Any body movement (lean, shoulder, posture shift)

SCRIPT & TONALITY:
[Full transcript with tone markers — e.g., "serious", "warming up", "emphatic"]

MOOD AND AUDIO PACING:
[Overall energy — e.g., "Calm delivery, UGC style, confident, speaks at 1.2x natural pace"]

Be extremely precise with timestamps. Capture every micro-movement — blinks, thumb taps, weight shifts, head tilts. The goal is to recreate this video exactly using AI video generation.

After providing all the above sections, also provide a FINAL RECONSTRUCTION PROMPT that combines all elements into a single, comprehensive prompt ready to be used with video generation AI (like Veo, Kling, or Runway).`;

// =============================================================================
// Handler
// =============================================================================

async function handler(request: AuthenticatedRequest) {
  const body = await validateBody(request, deconstructVideoSchema);

  const userKeys = await getUserApiKeysFromDB(request.userId);
  const openaiResult = requireApiKey(userKeys, 'openai', 'OpenAI');
  if (!openaiResult.valid) {
    throw new ApiError(openaiResult.error, 400);
  }
    {
    const openai = new OpenAI({ apiKey: openaiResult.key });

    // Prepare the video content for analysis
    let videoContent: OpenAI.Chat.Completions.ChatCompletionContentPart[];

    if (body.videoUrl) {
      // For URL-based video, we'll use the URL directly
      videoContent = [
        {
          type: "text",
          text: DECONSTRUCTION_PROMPT,
        },
        {
          type: "image_url",
          image_url: {
            url: body.videoUrl,
            detail: body.analysisDepth === "detailed" ? "high" : "auto",
          },
        },
      ];
    } else if (body.videoBase64) {
      // For base64 video/frames
      const mediaType = body.videoBase64.includes("video/") ? "video" : "image";
      videoContent = [
        {
          type: "text",
          text: DECONSTRUCTION_PROMPT,
        },
        {
          type: "image_url",
          image_url: {
            url: body.videoBase64.startsWith("data:")
              ? body.videoBase64
              : `data:${mediaType}/mp4;base64,${body.videoBase64}`,
            detail: body.analysisDepth === "detailed" ? "high" : "auto",
          },
        },
      ];
    } else {
      throw new ApiError("No video content provided", 400);
    }

    // Add focus area instructions if specific areas requested
    if (body.focusAreas && !body.focusAreas.includes("all")) {
      const focusInstructions = `\n\nFOCUS ESPECIALLY ON: ${body.focusAreas.join(", ")}. Provide extra detail for these elements.`;
      (videoContent[0] as { type: "text"; text: string }).text += focusInstructions;
    }

    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        max_tokens: 8000,
        messages: [
          {
            role: "system",
            content: `You are an expert video analyst and AI video prompt engineer. Your job is to deconstruct videos with extreme precision so they can be recreated exactly using AI video generation tools.

You analyze videos using the FUMOMZI Protocol — capturing every micro-movement, gesture, expression, and timing detail. Your output must be detailed enough that another AI could recreate the video frame-by-frame.

Key principles:
1. PRECISION: Timestamps must be exact to 0.1 seconds
2. SIMULTANEITY: Capture what's happening with ALL body parts at each moment
3. MICRO-MOVEMENTS: Don't miss blinks, thumb taps, weight shifts, breath pauses
4. TONALITY: Capture the emotional quality, not just the words
5. RECONSTRUCTION: Your final prompt should be immediately usable

Output in clear, structured format as specified.`,
          },
          {
            role: "user",
            content: videoContent,
          },
        ],
      });

      const analysisText = response.choices[0]?.message?.content;
      if (!analysisText) {
        throw new ApiError("Failed to analyze video", 500);
      }

      // Parse the structured response
      const result = parseDeconstructionResponse(analysisText);

      return NextResponse.json({
        success: true,
        analysis: result,
        rawAnalysis: analysisText,
        usage: {
          promptTokens: response.usage?.prompt_tokens,
          completionTokens: response.usage?.completion_tokens,
          totalTokens: response.usage?.total_tokens,
        },
      });
    } catch (error) {
      if (error instanceof ApiError) throw error;

      console.error("Video deconstruction error:", error);
      throw new ApiError(
        error instanceof Error ? error.message : "Failed to analyze video",
        500
      );
    }
  }
}

// =============================================================================
// Response Parser
// =============================================================================

function parseDeconstructionResponse(text: string): DeconstructionResult {
  // Extract sections using regex
  const sections = {
    subjectDescription: extractSection(text, "SUBJECT DESCRIPTION:"),
    fumomziProtocol: extractSection(text, "FUMOMZI PROTOCOL:"),
    actionBreakdown: extractSection(text, "ACTION BREAKDOWN:"),
    scriptAndTonality: extractSection(text, "SCRIPT & TONALITY:"),
    moodAndPacing: extractSection(text, "MOOD AND AUDIO PACING:"),
    reconstructionPrompt: extractSection(text, "FINAL RECONSTRUCTION PROMPT") ||
                          extractSection(text, "RECONSTRUCTION PROMPT:"),
  };

  // Parse subject description
  const subjectDesc = parseSubjectDescription(sections.subjectDescription);

  // Parse action breakdown into clusters
  const actionClusters = parseActionBreakdown(sections.actionBreakdown);

  // Parse script and tonality
  const scriptTonality = parseScriptTonality(sections.scriptAndTonality);

  // Parse mood and pacing
  const moodPacing = parseMoodPacing(sections.moodAndPacing);

  // Calculate total duration from action clusters
  const totalDuration = calculateTotalDuration(actionClusters);

  return {
    subjectDescription: subjectDesc,
    fumomziProtocol: sections.fumomziProtocol?.trim() || "Not specified",
    actionBreakdown: actionClusters,
    scriptAndTonality: scriptTonality,
    moodAndPacing: moodPacing,
    reconstructionPrompt: sections.reconstructionPrompt?.trim() || generateReconstructionPrompt(subjectDesc, sections.fumomziProtocol, actionClusters, scriptTonality, moodPacing),
    totalDuration,
  };
}

function extractSection(text: string, sectionName: string): string {
  const regex = new RegExp(`${sectionName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*([\\s\\S]*?)(?=\\n[A-Z][A-Z\\s&]+:|$)`, "i");
  const match = text.match(regex);
  return match ? match[1].trim() : "";
}

function parseSubjectDescription(text: string): DeconstructionResult["subjectDescription"] {
  // Try to extract structured info, fallback to defaults
  const ageMatch = text.match(/(?:age|aged?)[:\s]*(\d+(?:-\d+)?(?:\s*(?:years?\s*old|y\.?o\.?))?|young|middle[- ]aged?|older|elderly)/i);
  const genderMatch = text.match(/(?:gender|sex)[:\s]*(male|female|man|woman|non-binary)/i) ||
                      text.match(/\b(male|female|man|woman)\b/i);

  return {
    age: ageMatch ? ageMatch[1] : extractFirstMatch(text, /(\d+(?:-\d+)?\s*(?:years?\s*old)?|young\s*(?:adult)?|middle[- ]aged?|older)/i) || "Not specified",
    gender: genderMatch ? genderMatch[1] : "Not specified",
    appearance: extractFirstMatch(text, /appearance[:\s]*([^,\n]+)/i) || text.split(",")[0]?.trim() || "Not specified",
    clothing: extractFirstMatch(text, /(?:clothing|wearing|dressed\s*in)[:\s]*([^,\n]+)/i) || "Not specified",
    setting: extractFirstMatch(text, /(?:setting|location|background)[:\s]*([^,\n]+)/i) || "Not specified",
    lighting: extractFirstMatch(text, /(?:lighting|lit\s*by)[:\s]*([^,\n]+)/i) || "Natural lighting",
    cameraAngle: extractFirstMatch(text, /(?:camera\s*angle|shot|framing)[:\s]*([^,\n]+)/i) || "Medium shot",
  };
}

function extractFirstMatch(text: string, regex: RegExp): string | null {
  const match = text.match(regex);
  return match ? match[1].trim() : null;
}

function parseActionBreakdown(text: string): ActionCluster[] {
  const clusters: ActionCluster[] = [];

  // Match timestamp patterns like [0.0s-0.5s], 0.0s-0.5s, (0.0-0.5s)
  const timestampPattern = /\[?(\d+\.?\d*s?)-(\d+\.?\d*s?)\]?/g;
  const lines = text.split("\n").filter(line => line.trim());

  let currentCluster: Partial<ActionCluster> = {};
  let currentTimestamp = "";

  for (const line of lines) {
    const timestampMatch = line.match(timestampPattern);

    if (timestampMatch) {
      // Save previous cluster if exists
      if (currentTimestamp && Object.keys(currentCluster).length > 1) {
        clusters.push({
          timestamp: currentTimestamp,
          hands: currentCluster.hands || "Not visible/specified",
          head: currentCluster.head || "Neutral",
          eyes: currentCluster.eyes || "Forward gaze",
          brows: currentCluster.brows || "Neutral",
          mouth: currentCluster.mouth || "Neutral",
          body: currentCluster.body || "Still",
          notes: currentCluster.notes,
        });
      }

      currentTimestamp = timestampMatch[0];
      currentCluster = {};
    }

    // Extract body part descriptions
    const handsMatch = line.match(/hands?[:\s]+([^+\n]+)/i);
    const headMatch = line.match(/head[:\s]+([^+\n]+)/i);
    const eyesMatch = line.match(/eyes?[:\s]+([^+\n]+)/i);
    const browsMatch = line.match(/brows?[:\s]+([^+\n]+)/i);
    const mouthMatch = line.match(/mouth[:\s]+([^+\n]+)/i) || line.match(/expression[:\s]+([^+\n]+)/i);
    const bodyMatch = line.match(/body[:\s]+([^+\n]+)/i) || line.match(/posture[:\s]+([^+\n]+)/i);

    if (handsMatch) currentCluster.hands = handsMatch[1].trim();
    if (headMatch) currentCluster.head = headMatch[1].trim();
    if (eyesMatch) currentCluster.eyes = eyesMatch[1].trim();
    if (browsMatch) currentCluster.brows = browsMatch[1].trim();
    if (mouthMatch) currentCluster.mouth = mouthMatch[1].trim();
    if (bodyMatch) currentCluster.body = bodyMatch[1].trim();

    // Capture Simultaneous Cluster content
    const clusterMatch = line.match(/Simultaneous Cluster[:\s]+(.+)/i);
    if (clusterMatch) {
      currentCluster.notes = clusterMatch[1].trim();
    }
  }

  // Don't forget the last cluster
  if (currentTimestamp && Object.keys(currentCluster).length > 1) {
    clusters.push({
      timestamp: currentTimestamp,
      hands: currentCluster.hands || "Not visible/specified",
      head: currentCluster.head || "Neutral",
      eyes: currentCluster.eyes || "Forward gaze",
      brows: currentCluster.brows || "Neutral",
      mouth: currentCluster.mouth || "Neutral",
      body: currentCluster.body || "Still",
      notes: currentCluster.notes,
    });
  }

  // If no structured clusters found, create a single cluster from the text
  if (clusters.length === 0 && text.trim()) {
    clusters.push({
      timestamp: "0.0s-end",
      hands: "See raw analysis",
      head: "See raw analysis",
      eyes: "See raw analysis",
      brows: "See raw analysis",
      mouth: "See raw analysis",
      body: "See raw analysis",
      notes: text.trim().slice(0, 500),
    });
  }

  return clusters;
}

function parseScriptTonality(text: string): DeconstructionResult["scriptAndTonality"] {
  // Extract tone markers in brackets or parentheses
  const toneMarkers = text.match(/\[([^\]]+)\]/g)?.map(m => m.slice(1, -1)) ||
                      text.match(/\(([^)]+tone[^)]*)\)/gi)?.map(m => m.slice(1, -1)) ||
                      [];

  // Clean transcript (remove tone markers for clean version)
  const transcript = text
    .replace(/\[[^\]]+\]/g, "")
    .replace(/\([^)]*tone[^)]*\)/gi, "")
    .trim();

  return {
    transcript: transcript || text.trim(),
    toneMarkers: toneMarkers.length > 0 ? toneMarkers : ["See raw analysis for tone details"],
  };
}

function parseMoodPacing(text: string): DeconstructionResult["moodAndPacing"] {
  return {
    energy: extractFirstMatch(text, /energy[:\s]*([^,\n]+)/i) ||
            extractFirstMatch(text, /^([^,\n]+)/i) || "Moderate",
    style: extractFirstMatch(text, /style[:\s]*([^,\n]+)/i) || "UGC",
    pace: extractFirstMatch(text, /pace[:\s]*([^,\n]+)/i) ||
          extractFirstMatch(text, /(\d+\.?\d*x?\s*(?:natural\s*)?(?:pace|speed))/i) || "Natural pace",
    audioNotes: text.trim(),
  };
}

function calculateTotalDuration(clusters: ActionCluster[]): string {
  if (clusters.length === 0) return "Unknown";

  let maxEnd = 0;
  for (const cluster of clusters) {
    const endMatch = cluster.timestamp.match(/(\d+\.?\d*)\s*s?\s*$/);
    if (endMatch) {
      const endTime = parseFloat(endMatch[1]);
      if (endTime > maxEnd) maxEnd = endTime;
    }
  }

  return maxEnd > 0 ? `${maxEnd}s` : "Unknown";
}

function generateReconstructionPrompt(
  subject: DeconstructionResult["subjectDescription"],
  fumomzi: string,
  clusters: ActionCluster[],
  script: DeconstructionResult["scriptAndTonality"],
  mood: DeconstructionResult["moodAndPacing"]
): string {
  const clusterDescriptions = clusters.slice(0, 5).map(c =>
    `[${c.timestamp}]: ${c.notes || `Hands: ${c.hands}, Head: ${c.head}, Expression: ${c.mouth}`}`
  ).join("\n");

  return `Create a UGC-style video advertisement.

SUBJECT: ${subject.age} ${subject.gender}, ${subject.appearance}. Wearing ${subject.clothing}.

SETTING: ${subject.setting}. ${subject.lighting}. Camera: ${subject.cameraAngle}.

DEFAULT POSITION (FUMOMZI): ${fumomzi}

PERFORMANCE BREAKDOWN:
${clusterDescriptions}

SCRIPT: "${script.transcript.slice(0, 500)}${script.transcript.length > 500 ? '...' : ''}"

DELIVERY: ${mood.energy}. ${mood.style} style. ${mood.pace}.

IMPORTANT:
- Maintain natural micro-movements throughout
- Return to FUMOMZI default position between gestures
- Keep authentic, unpolished feel
- Direct eye contact with camera during key moments`;
}

export const POST = protectedApi(handler, "videoGeneration");
