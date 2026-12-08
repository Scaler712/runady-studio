import { NextResponse } from "next/server";
import { protectedApi, ApiError } from "@/lib/api-utils";
import { AuthenticatedRequest } from "@/lib/api-auth";
import { getUserApiKey } from "@/lib/api-keys";

/**
 * GET /api/voices/elevenlabs-voices
 * Fetch available voices from ElevenLabs API
 * This includes both library voices (pre-made) and user's cloned voices
 */
async function handleGet(request: AuthenticatedRequest) {
  const { supabase } = request;

  // Get ElevenLabs API key
  const elevenLabsApiKey = await getUserApiKey(request.userId, "elevenlabs", supabase);
  if (!elevenLabsApiKey) {
    throw new ApiError(
      "ElevenLabs API key not configured. Please add your API key in Settings.",
      400
    );
  }

  try {
    const response = await fetch("https://api.elevenlabs.io/v1/voices", {
      method: "GET",
      headers: {
        "xi-api-key": elevenLabsApiKey,
      },
    });

    if (!response.ok) {
      let errorMessage = `ElevenLabs API error: ${response.status}`;
      try {
        const errorData = await response.json();
        errorMessage = errorData.detail?.message || errorData.detail || errorMessage;
      } catch {
        // Ignore JSON parse errors
      }
      throw new ApiError(errorMessage, response.status);
    }

    const data = await response.json();

    // Map the voices to a simpler format
    const voices = (data.voices || []).map((voice: {
      voice_id: string;
      name: string;
      category?: string;
      description?: string;
      preview_url?: string;
      labels?: Record<string, string>;
    }) => ({
      voice_id: voice.voice_id,
      name: voice.name,
      category: voice.category || "premade",
      description: voice.description || null,
      preview_url: voice.preview_url || null,
      labels: voice.labels || {},
    }));

    return NextResponse.json({
      voices,
      total: voices.length,
    });
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    console.error("Error fetching ElevenLabs voices:", error);
    throw new ApiError("Failed to fetch voices from ElevenLabs", 500);
  }
}

export const GET = protectedApi(handleGet, "default");
