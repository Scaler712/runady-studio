import { NextResponse } from "next/server";
import { protectedApi, validateBody, ApiError } from "@/lib/api-utils";
import { createMiniMaxVoiceSchema } from "@/lib/validations";
import { AuthenticatedRequest } from "@/lib/api-auth";
import { getUserApiKey } from "@/lib/api-keys";

/**
 * POST /api/voices/create-minimax
 * Create a voice via MiniMax API
 *
 * Supports two methods:
 * - 'design': Create voice from text description
 * - 'clone': Clone voice from audio file
 *
 * Input: {
 *   method: 'design' | 'clone',
 *   name: string,
 *   voiceDescription?: string, // for design method
 *   audioFile?: string,        // base64 encoded audio for clone method
 *   timbre?: string,
 *   emotion?: string
 * }
 *
 * Output: {
 *   voiceId: string,
 *   previewUrl?: string,
 *   provider: 'minimax',
 *   settings: object
 * }
 */
async function handlePost(request: AuthenticatedRequest) {
  const body = await validateBody(request, createMiniMaxVoiceSchema);

  const { supabase } = request;

  // Validate method-specific requirements
  if (body.method === "design" && !body.voiceDescription) {
    throw new ApiError("Voice description is required for design method", 400);
  }

  if (body.method === "clone" && !body.audioFile) {
    throw new ApiError("Audio file is required for clone method", 400);
  }

  // Get MiniMax API key
  const minimaxApiKey = await getUserApiKey(request.userId, "minimax", supabase);
  if (!minimaxApiKey) {
    throw new ApiError(
      "MiniMax API key not configured. Please add your API key in Settings.",
      400
    );
  }

  try {
    let result: { voiceId: string; previewUrl?: string };

    if (body.method === "design") {
      result = await createVoiceFromDesign(
        minimaxApiKey,
        body.name,
        body.voiceDescription!,
        {
          timbre: body.timbre,
          emotion: body.emotion,
        }
      );
    } else {
      result = await cloneVoiceFromAudio(
        minimaxApiKey,
        body.name,
        body.audioFile!
      );
    }

    return NextResponse.json({
      voiceId: result.voiceId,
      previewUrl: result.previewUrl,
      provider: "minimax",
      name: body.name,
      method: body.method,
      settings: {
        speed: 1.0,
        pitch: 0,
        volume: 80,
        emotion: body.emotion || "neutral",
        sample_rate: 24000,
      },
    });
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    console.error("Error creating MiniMax voice:", error);
    throw new ApiError("Failed to create voice with MiniMax", 500);
  }
}

/**
 * Create a voice using MiniMax Voice Design API
 */
async function createVoiceFromDesign(
  apiKey: string,
  name: string,
  description: string,
  options: {
    timbre?: string;
    emotion?: string;
  }
): Promise<{ voiceId: string; previewUrl?: string }> {
  // TODO: Replace with real MiniMax API when ready
  // Example of what the real implementation would look like:
  //
  // const response = await fetch("https://api.minimax.chat/v1/voice/create", {
  //   method: "POST",
  //   headers: {
  //     "Authorization": `Bearer ${apiKey}`,
  //     "Content-Type": "application/json",
  //   },
  //   body: JSON.stringify({
  //     name: name,
  //     description: description,
  //     timbre: options.timbre,
  //     emotion: options.emotion,
  //   }),
  // });
  //
  // if (!response.ok) {
  //   const error = await response.json();
  //   throw new ApiError(error.message || "MiniMax API error", response.status);
  // }
  //
  // const data = await response.json();
  // return {
  //   voiceId: data.voice_id,
  //   previewUrl: data.preview_url,
  // };

  // Mock implementation for development
  console.log("Creating MiniMax voice via Design API:", {
    apiKey: "[REDACTED]",
    name,
    description: description.substring(0, 100),
    options,
  });

  // Simulate API latency
  await new Promise((resolve) => setTimeout(resolve, 500));

  const mockVoiceId = `mm_design_${Date.now()}_${Math.random().toString(36).substring(7)}`;

  return {
    voiceId: mockVoiceId,
    previewUrl: `https://api.minimax.chat/v1/voices/${mockVoiceId}/preview.mp3`,
  };
}

/**
 * Clone a voice using MiniMax Voice Cloning API
 */
async function cloneVoiceFromAudio(
  apiKey: string,
  name: string,
  audioBase64: string
): Promise<{ voiceId: string; previewUrl?: string }> {
  // TODO: Replace with real MiniMax API when ready
  // Example of what the real implementation would look like:
  //
  // const formData = new FormData();
  // formData.append("name", name);
  //
  // // Convert base64 to blob
  // const audioBuffer = Buffer.from(audioBase64, "base64");
  // const audioBlob = new Blob([audioBuffer], { type: "audio/mpeg" });
  // formData.append("audio", audioBlob, "voice_sample.mp3");
  //
  // const response = await fetch("https://api.minimax.chat/v1/voice/clone", {
  //   method: "POST",
  //   headers: {
  //     "Authorization": `Bearer ${apiKey}`,
  //   },
  //   body: formData,
  // });
  //
  // if (!response.ok) {
  //   const error = await response.json();
  //   throw new ApiError(error.message || "MiniMax API error", response.status);
  // }
  //
  // const data = await response.json();
  // return {
  //   voiceId: data.voice_id,
  // };

  // Mock implementation for development
  console.log("Cloning MiniMax voice from audio:", {
    apiKey: "[REDACTED]",
    name,
    audioSize: audioBase64.length,
  });

  // Simulate API latency
  await new Promise((resolve) => setTimeout(resolve, 500));

  const mockVoiceId = `mm_clone_${Date.now()}_${Math.random().toString(36).substring(7)}`;

  return {
    voiceId: mockVoiceId,
    previewUrl: undefined, // Clone voices don't have a preview URL immediately
  };
}

export const POST = protectedApi(handlePost, "aiGeneration");
