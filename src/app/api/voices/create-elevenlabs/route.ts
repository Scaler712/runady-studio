import { NextResponse } from "next/server";
import { protectedApi, validateBody, ApiError } from "@/lib/api-utils";
import { createElevenLabsVoiceSchema } from "@/lib/validations";
import { AuthenticatedRequest } from "@/lib/api-auth";
import { getUserApiKey } from "@/lib/api-keys";

/**
 * POST /api/voices/create-elevenlabs
 * Create a voice via ElevenLabs API
 *
 * Supports two methods:
 * - 'design': Create voice from text description using Voice Design
 * - 'clone': Clone voice from audio file using Voice Cloning
 *
 * Input: {
 *   method: 'design' | 'clone',
 *   name: string,
 *   voiceDescription?: string, // for design method
 *   audioFile?: string,        // base64 encoded audio for clone method
 *   gender?: 'male' | 'female' | 'neutral',
 *   age?: 'young' | 'middle_aged' | 'old',
 *   accent?: string,
 *   accentStrength?: number
 * }
 *
 * Output: {
 *   voiceId: string,
 *   previewUrl?: string,
 *   provider: 'elevenlabs',
 *   settings: object
 * }
 */
async function handlePost(request: AuthenticatedRequest) {
  const body = await validateBody(request, createElevenLabsVoiceSchema);

  const { supabase } = request;

  // Validate method-specific requirements
  if (body.method === "design" && !body.voiceDescription) {
    throw new ApiError("Voice description is required for design method", 400);
  }

  if (body.method === "clone" && !body.audioFile) {
    throw new ApiError("Audio file is required for clone method", 400);
  }

  // Get ElevenLabs API key
  const elevenLabsApiKey = await getUserApiKey(request.userId, "elevenlabs", supabase);
  if (!elevenLabsApiKey) {
    throw new ApiError(
      "ElevenLabs API key not configured. Please add your API key in Settings.",
      400
    );
  }

  try {
    let result: { voiceId: string; previewUrl?: string };

    if (body.method === "design") {
      result = await createVoiceFromDesign(
        elevenLabsApiKey,
        body.name,
        body.voiceDescription!,
        {
          gender: body.gender,
          age: body.age,
          accent: body.accent,
          accentStrength: body.accentStrength,
        }
      );
    } else {
      result = await cloneVoiceFromAudio(
        elevenLabsApiKey,
        body.name,
        body.audioFile!
      );
    }

    return NextResponse.json({
      voiceId: result.voiceId,
      previewUrl: result.previewUrl,
      provider: "elevenlabs",
      name: body.name,
      method: body.method,
      settings: {
        stability: 0.5,
        similarity_boost: 0.75,
        style: 0,
        use_speaker_boost: true,
        model_id: "eleven_multilingual_v2",
      },
    });
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    console.error("Error creating ElevenLabs voice:", error);
    throw new ApiError("Failed to create voice with ElevenLabs", 500);
  }
}

/**
 * Create a voice using ElevenLabs Voice Design API
 */
async function createVoiceFromDesign(
  apiKey: string,
  name: string,
  description: string,
  options: {
    gender?: "male" | "female" | "neutral";
    age?: "young" | "middle_aged" | "old";
    accent?: string;
    accentStrength?: number;
  }
): Promise<{ voiceId: string; previewUrl?: string }> {
  console.log("Creating ElevenLabs voice via Design API:", {
    apiKey: "[REDACTED]",
    name,
    description: description.substring(0, 100),
    options,
  });

  // Use ElevenLabs text-to-voice generation API
  // First, generate audio preview with the voice description
  const response = await fetch("https://api.elevenlabs.io/v1/text-to-voice/create-previews", {
    method: "POST",
    headers: {
      "xi-api-key": apiKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      voice_description: description,
      text: "Hello! This is a preview of my voice. I hope you like how I sound.",
    }),
  });

  if (!response.ok) {
    let errorMessage = `ElevenLabs API error: ${response.status}`;
    try {
      const errorData = await response.json();
      errorMessage = errorData.detail?.message || errorData.detail || errorData.message || errorMessage;
    } catch {
      // Ignore JSON parse errors
    }
    throw new ApiError(errorMessage, response.status);
  }

  const data = await response.json();

  // The create-previews endpoint returns preview data
  // We need to then create the voice from the preview
  if (data.previews && data.previews.length > 0) {
    const preview = data.previews[0];

    // Now create the actual voice from the preview
    const createVoiceResponse = await fetch("https://api.elevenlabs.io/v1/text-to-voice/create-voice-from-preview", {
      method: "POST",
      headers: {
        "xi-api-key": apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        voice_name: name,
        voice_description: description,
        generated_voice_id: preview.generated_voice_id,
        labels: {
          accent: options.accent || "american",
          age: options.age || "middle_aged",
          gender: options.gender || "female",
        },
      }),
    });

    if (!createVoiceResponse.ok) {
      let errorMessage = `ElevenLabs create voice error: ${createVoiceResponse.status}`;
      try {
        const errorData = await createVoiceResponse.json();
        errorMessage = errorData.detail?.message || errorData.detail || errorData.message || errorMessage;
      } catch {
        // Ignore JSON parse errors
      }
      throw new ApiError(errorMessage, createVoiceResponse.status);
    }

    const voiceData = await createVoiceResponse.json();

    return {
      voiceId: voiceData.voice_id,
      previewUrl: preview.audio_base_url ? `${preview.audio_base_url}` : undefined,
    };
  }

  throw new ApiError("No voice previews generated", 500);
}

/**
 * Clone a voice using ElevenLabs Voice Cloning API
 */
async function cloneVoiceFromAudio(
  apiKey: string,
  name: string,
  audioBase64: string
): Promise<{ voiceId: string; previewUrl?: string }> {
  console.log("Cloning ElevenLabs voice from audio:", {
    apiKey: "[REDACTED]",
    name,
    audioSize: audioBase64.length,
  });

  // Convert base64 to blob
  const audioBuffer = Buffer.from(audioBase64, "base64");

  // Create FormData for the multipart request
  const formData = new FormData();
  formData.append("name", name);
  formData.append("files", new Blob([audioBuffer], { type: "audio/mpeg" }), "voice_sample.mp3");

  const response = await fetch("https://api.elevenlabs.io/v1/voices/add", {
    method: "POST",
    headers: {
      "xi-api-key": apiKey,
    },
    body: formData,
  });

  if (!response.ok) {
    let errorMessage = `ElevenLabs clone voice error: ${response.status}`;
    try {
      const errorData = await response.json();
      errorMessage = errorData.detail?.message || errorData.detail || errorData.message || errorMessage;
    } catch {
      // Ignore JSON parse errors
    }
    throw new ApiError(errorMessage, response.status);
  }

  const data = await response.json();

  return {
    voiceId: data.voice_id,
    previewUrl: undefined, // Clone voices don't have a preview URL immediately
  };
}

export const POST = protectedApi(handlePost, "aiGeneration");
