import { NextResponse } from "next/server";
import OpenAI from "openai";
import { z } from "zod";
import { protectedApi, validateBody, ApiError } from "@/lib/api-utils";
import { AuthenticatedRequest } from "@/lib/api-auth";
import { getUserApiKeysFromDB, requireApiKey } from "@/lib/api-keys";

export const maxDuration = 300; // 5 minutes — analysis + enhancement

const remakeVideoSchema = z.object({
  videoUrl: z.string().url(),
  frames: z.array(z.string()).min(1).max(20), // base64 JPEG frames extracted client-side
  avatarDescription: z.string().optional(),
});

const ANALYSIS_PROMPT = `You are a video prompt engineer. You are looking at frames extracted from a short video. Analyze these frames and extract a reconstruction prompt that captures the essence of this content so it can be recreated as a unique, original video using an AI video generation model.

The frames are in chronological order from the video.

Extract:
1. SCENE: Setting, environment, background details
2. SUBJECT: Person description, appearance, positioning
3. ACTION: What the person is doing, their movement, gestures (infer motion from frame differences)
4. CAMERA: Shot type, angle, movement, framing
5. STYLE: Visual mood, lighting, color palette, aesthetic
6. PACING: Energy level, tempo, transitions
7. AUDIO: Music/sound vibe (describe what fits)

Then compose a single REMAKE PROMPT that combines all elements into a clear, detailed video generation prompt. The prompt should:
- Be 3-5 sentences long
- Describe the scene cinematically
- Include specific visual details
- NOT copy the original video exactly, but capture its style and energy
- Be ready to use directly with a video generation model

Output format:
ANALYSIS:
[Your analysis]

REMAKE_PROMPT:
[Your single optimized remake prompt]`;

async function handlePost(request: AuthenticatedRequest) {
  const body = await validateBody(request, remakeVideoSchema);

  const userKeys = await getUserApiKeysFromDB(request.userId);
  const openaiResult = requireApiKey(userKeys, 'openai', 'OpenAI');
  if (!openaiResult.valid) {
    throw new ApiError(openaiResult.error, 400);
  }

  const openai = new OpenAI({ apiKey: openaiResult.key });

  // Build system prompt with optional avatar description
  let systemContent = "You are an expert video analyst and AI video prompt engineer. Your job is to analyze video frames and create optimal prompts for AI video generation that capture the essence and style of the original content.";

  if (body.avatarDescription) {
    systemContent += `\n\nIMPORTANT: When writing the remake prompt, replace the original person with this character description: ${body.avatarDescription}`;
  }

  // Deduct credits before making the API call
console.log(`[RemakeVideo] Analyzing ${body.frames.length} frames from: ${body.videoUrl.substring(0, 60)}...`);

  try {
    // Build content array: text prompt + all frames as images
    const content: OpenAI.Chat.Completions.ChatCompletionContentPart[] = [
      { type: "text", text: ANALYSIS_PROMPT },
    ];

    for (const frame of body.frames) {
      content.push({
        type: "image_url",
        image_url: {
          url: frame.startsWith("data:") ? frame : `data:image/jpeg;base64,${frame}`,
          detail: "low", // Use low detail to save tokens — we have multiple frames
        },
      });
    }

    // Step 1: Analyze frames with GPT-4o Vision
    const analysisResponse = await openai.chat.completions.create({
      model: "gpt-4o",
      max_tokens: 4000,
      messages: [
        {
          role: "system",
          content: systemContent,
        },
        {
          role: "user",
          content,
        },
      ],
    });

    const analysisText = analysisResponse.choices[0]?.message?.content;
    if (!analysisText) {
      throw new ApiError("Failed to analyze video", 500);
    }

    // Parse the analysis and remake prompt
    const remakePromptMatch = analysisText.match(/REMAKE_PROMPT:\s*([\s\S]*?)$/i);
    const analysisMatch = analysisText.match(/ANALYSIS:\s*([\s\S]*?)(?=REMAKE_PROMPT:|$)/i);

    const remakePrompt = remakePromptMatch?.[1]?.trim() || analysisText;
    const analysis = analysisMatch?.[1]?.trim() || analysisText;

    console.log(`[RemakeVideo] Done. Prompt length: ${remakePrompt.length}`);

    return NextResponse.json({
      success: true,
      analysis,
      remakePrompt,
      rawAnalysis: analysisText,
      usage: {
        promptTokens: analysisResponse.usage?.prompt_tokens,
        completionTokens: analysisResponse.usage?.completion_tokens,
        totalTokens: analysisResponse.usage?.total_tokens,
      },
    });
  } catch (error) {
    // Refund credits on failure
if (error instanceof ApiError) throw error;
    console.error("[RemakeVideo] Error:", error);
    throw new ApiError(
      `Video analysis failed: ${error instanceof Error ? error.message : "Unknown error"}`,
      500
    );
  }
}

export const POST = protectedApi(handlePost, "videoGeneration", "video");
