import { NextResponse } from "next/server";
import { protectedApi, validateBody, ApiError } from "@/lib/api-utils";
import { generateAudioSchema } from "@/lib/validations";
import { AuthenticatedRequest } from "@/lib/api-auth";
import { getUserApiKey } from "@/lib/api-keys";
import type { VoiceProvider, VoiceSettings } from "@/lib/supabase/voice-types";

/**
 * POST /api/voices/generate-audio
 * Generate TTS audio from text using a voice
 *
 * Input: {
 *   voiceId: string,
 *   text: string,
 *   settings?: VoiceSettings
 * }
 *
 * Output: {
 *   audioUrl: string,
 *   duration: number,
 *   generationId: string
 * }
 */
async function handlePost(request: AuthenticatedRequest) {
  const body = await validateBody(request, generateAudioSchema);

  const { supabase } = request;

  // Fetch the voice
  const { data: voice, error: voiceError } = await supabase
    .from("character_voices")
    .select("*")
    .eq("id", body.voiceId)
    .eq("workspace_id", request.workspaceId)
    .single();

  if (voiceError || !voice) {
    throw new ApiError("Voice not found", 404);
  }

  if (voice.status !== "active") {
    throw new ApiError("Voice is not active", 400);
  }

  // Validate provider_voice_id exists
  if (!voice.provider_voice_id) {
    throw new ApiError(
      "Voice is not properly configured. The voice was created but no provider voice ID was set. Please recreate the voice or contact support.",
      400
    );
  }

  // Get the appropriate API key based on provider
  const provider = voice.provider as VoiceProvider;
  let apiKey: string | null = null;

  switch (provider) {
    case "elevenlabs":
      apiKey = await getUserApiKey(request.userId, "elevenlabs", supabase);
      break;
    case "minimax":
      apiKey = await getUserApiKey(request.userId, "minimax", supabase);
      break;
    case "resemble":
      apiKey = await getUserApiKey(request.userId, "resemble", supabase);
      break;
    default:
      throw new ApiError(`Unsupported voice provider: ${provider}`, 400);
  }

  if (!apiKey) {
    throw new ApiError(
      `${provider} API key not configured. Please add your API key in Settings.`,
      400
    );
  }

  // Create the audio generation record
  const { data: generation, error: genError } = await supabase
    .from("voice_audio_generations")
    .insert({
      voice_id: body.voiceId,
      user_id: request.userId,
      workspace_id: request.workspaceId,
      text: body.text,
      provider: provider,
      status: "processing",
      character_count: body.text.length,
    })
    .select()
    .single();

  if (genError) {
    console.error("Error creating generation record:", genError);
    throw new ApiError("Failed to create audio generation", 500);
  }

  try {
    // Merge settings: use provided settings, fall back to voice defaults
    const settings = body.settings || (voice.settings as VoiceSettings) || {};

    // Generate audio based on provider
    const result = await generateAudio(
      provider,
      apiKey,
      voice.provider_voice_id!,
      body.text,
      settings
    );

    // Update the generation record with success
    const { error: updateError } = await supabase
      .from("voice_audio_generations")
      .update({
        audio_url: result.audioUrl,
        duration_seconds: result.duration,
        status: "completed",
        completed_at: new Date().toISOString(),
        provider_response: result.providerResponse,
      })
      .eq("id", generation.id);

    if (updateError) {
      console.error("Error updating generation record:", updateError);
    }

    return NextResponse.json({
      audioUrl: result.audioUrl,
      duration: result.duration,
      generationId: generation.id,
      provider: provider,
      charactersUsed: body.text.length,
    });
  } catch (error) {
    // Update the generation record with failure
    const errorMessage =
      error instanceof Error ? error.message : "Unknown error";
    await supabase
      .from("voice_audio_generations")
      .update({
        status: "failed",
        error_message: errorMessage,
        completed_at: new Date().toISOString(),
      })
      .eq("id", generation.id);

    if (error instanceof ApiError) {
      throw error;
    }
    console.error("Error generating audio:", error);
    throw new ApiError("Failed to generate audio", 500);
  }
}

/**
 * Generate audio using the specified provider
 */
async function generateAudio(
  provider: VoiceProvider,
  apiKey: string,
  voiceId: string,
  text: string,
  settings: VoiceSettings
): Promise<{
  audioUrl: string;
  duration: number;
  providerResponse: Record<string, unknown>;
}> {
  switch (provider) {
    case "elevenlabs":
      return generateElevenLabsAudio(apiKey, voiceId, text, settings);
    case "minimax":
      return generateMiniMaxAudio(apiKey, voiceId, text, settings);
    case "resemble":
      return generateResembleAudio(apiKey, voiceId, text, settings);
    default:
      throw new ApiError(`Unsupported provider: ${provider}`, 400);
  }
}

/**
 * Generate audio using ElevenLabs TTS API
 */
async function generateElevenLabsAudio(
  apiKey: string,
  voiceId: string,
  text: string,
  settings: VoiceSettings
): Promise<{
  audioUrl: string;
  duration: number;
  providerResponse: Record<string, unknown>;
}> {
  // Extract ElevenLabs-specific settings
  const elevenLabsSettings = settings as {
    model_id?: string;
    stability?: number;
    similarity_boost?: number;
    style?: number;
    use_speaker_boost?: boolean;
  };

  const response = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`,
    {
      method: "POST",
      headers: {
        "xi-api-key": apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        text: text,
        model_id: elevenLabsSettings.model_id || "eleven_turbo_v2_5",
        voice_settings: {
          stability: elevenLabsSettings.stability ?? 0.5,
          similarity_boost: elevenLabsSettings.similarity_boost ?? 0.75,
          style: elevenLabsSettings.style ?? 0,
          use_speaker_boost: elevenLabsSettings.use_speaker_boost ?? true,
        },
      }),
    }
  );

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

  // Get the audio data
  const audioBuffer = await response.arrayBuffer();

  let audioUrl: string;

  // Try to upload to Supabase storage for a public URL (required for Lipsync.dev)
  if (process.env.SUPABASE_SERVICE_ROLE_KEY && process.env.NEXT_PUBLIC_SUPABASE_URL) {
    try {
      const { createClient } = await import("@supabase/supabase-js");
      const supabaseAdmin = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL,
        process.env.SUPABASE_SERVICE_ROLE_KEY
      );

      const fileName = `audio-${Date.now()}-${Math.random().toString(36).substring(7)}.mp3`;
      const filePath = `voice-generations/${fileName}`;

      const { error: uploadError } = await supabaseAdmin.storage
        .from("Media")
        .upload(filePath, Buffer.from(audioBuffer), {
          contentType: "audio/mpeg",
          upsert: false,
        });

      if (uploadError) {
        console.error("Error uploading audio to storage:", uploadError);
        // Fallback to base64 data URL
        const base64Audio = Buffer.from(audioBuffer).toString("base64");
        audioUrl = `data:audio/mpeg;base64,${base64Audio}`;
      } else {
        // Get public URL
        const { data: publicUrlData } = supabaseAdmin.storage
          .from("Media")
          .getPublicUrl(filePath);
        audioUrl = publicUrlData.publicUrl;
      }
    } catch (storageError) {
      console.error("Error with storage upload:", storageError);
      // Fallback to base64 data URL
      const base64Audio = Buffer.from(audioBuffer).toString("base64");
      audioUrl = `data:audio/mpeg;base64,${base64Audio}`;
    }
  } else {
    // No service role key - use base64 data URL
    console.log("SUPABASE_SERVICE_ROLE_KEY not set, using base64 data URL");
    const base64Audio = Buffer.from(audioBuffer).toString("base64");
    audioUrl = `data:audio/mpeg;base64,${base64Audio}`;
  }

  // Estimate duration: roughly 150 words per minute, 5 characters per word
  const wordCount = text.length / 5;
  const durationMinutes = wordCount / 150;
  const durationSeconds = Math.round(durationMinutes * 60 * 10) / 10;

  return {
    audioUrl,
    duration: durationSeconds,
    providerResponse: {
      provider: "elevenlabs",
      voiceId,
      model_id: elevenLabsSettings.model_id || "eleven_turbo_v2_5",
      charactersUsed: text.length,
    },
  };
}

/**
 * Generate audio using MiniMax TTS API
 */
async function generateMiniMaxAudio(
  apiKey: string,
  voiceId: string,
  text: string,
  settings: VoiceSettings
): Promise<{
  audioUrl: string;
  duration: number;
  providerResponse: Record<string, unknown>;
}> {
  // Extract MiniMax-specific settings
  const miniMaxSettings = settings as {
    speed?: number;
    pitch?: number;
    volume?: number;
    emotion?: string;
  };

  // MiniMax T2A API (Text-to-Audio)
  const response = await fetch(
    "https://api.minimax.io/v1/t2a_v2",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "speech-01-turbo",
        text: text,
        voice_setting: {
          voice_id: voiceId || "male-qn-qingse",
          speed: miniMaxSettings.speed ?? 1.0,
          vol: miniMaxSettings.volume ?? 1.0,
          pitch: miniMaxSettings.pitch ?? 0,
        },
        audio_setting: {
          sample_rate: 32000,
          bitrate: 128000,
          format: "mp3",
        },
      }),
    }
  );

  if (!response.ok) {
    let errorMessage = `MiniMax API error: ${response.status}`;
    try {
      const errorData = await response.json();
      errorMessage = errorData.base_resp?.status_msg || errorData.message || errorMessage;
    } catch {
      // Ignore JSON parse errors
    }
    throw new ApiError(errorMessage, response.status);
  }

  const data = await response.json();

  if (data.base_resp?.status_code !== 0) {
    throw new ApiError(
      data.base_resp?.status_msg || "MiniMax generation failed",
      400
    );
  }

  // MiniMax returns audio as hex string, convert to base64
  const audioHex = data.data?.audio;
  if (!audioHex) {
    throw new ApiError("No audio data returned from MiniMax", 500);
  }

  // Convert hex to buffer
  const audioBuffer = Buffer.from(audioHex, "hex");

  let audioUrl: string;

  // Try to upload to Supabase storage for a public URL
  if (process.env.SUPABASE_SERVICE_ROLE_KEY && process.env.NEXT_PUBLIC_SUPABASE_URL) {
    try {
      const { createClient } = await import("@supabase/supabase-js");
      const supabaseAdmin = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL,
        process.env.SUPABASE_SERVICE_ROLE_KEY
      );

      const fileName = `audio-${Date.now()}-${Math.random().toString(36).substring(7)}.mp3`;
      const filePath = `voice-generations/${fileName}`;

      const { error: uploadError } = await supabaseAdmin.storage
        .from("Media")
        .upload(filePath, audioBuffer, {
          contentType: "audio/mpeg",
          upsert: false,
        });

      if (uploadError) {
        console.error("Error uploading audio to storage:", uploadError);
        const base64Audio = audioBuffer.toString("base64");
        audioUrl = `data:audio/mpeg;base64,${base64Audio}`;
      } else {
        const { data: publicUrlData } = supabaseAdmin.storage
          .from("Media")
          .getPublicUrl(filePath);
        audioUrl = publicUrlData.publicUrl;
      }
    } catch (storageError) {
      console.error("Error with storage upload:", storageError);
      const base64Audio = audioBuffer.toString("base64");
      audioUrl = `data:audio/mpeg;base64,${base64Audio}`;
    }
  } else {
    const base64Audio = audioBuffer.toString("base64");
    audioUrl = `data:audio/mpeg;base64,${base64Audio}`;
  }

  // Estimate duration
  const wordCount = text.length / 5;
  const durationMinutes = wordCount / 150;
  const durationSeconds = Math.round(durationMinutes * 60 * 10) / 10;

  return {
    audioUrl,
    duration: durationSeconds,
    providerResponse: {
      provider: "minimax",
      voiceId,
      charactersUsed: text.length,
    },
  };
}

/**
 * Generate audio using Resemble.AI TTS API
 */
async function generateResembleAudio(
  apiKey: string,
  voiceId: string,
  text: string,
  settings: VoiceSettings
): Promise<{
  audioUrl: string;
  duration: number;
  providerResponse: Record<string, unknown>;
}> {
  // Resemble AI Sync API
  const response = await fetch(
    "https://app.resemble.ai/api/v2/projects/default/clips",
    {
      method: "POST",
      headers: {
        Authorization: `Token token=${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        voice_uuid: voiceId,
        body: text,
        is_public: false,
        is_archived: false,
        output_format: "mp3",
      }),
    }
  );

  if (!response.ok) {
    let errorMessage = `Resemble API error: ${response.status}`;
    try {
      const errorData = await response.json();
      errorMessage = errorData.message || errorData.error || errorMessage;
    } catch {
      // Ignore JSON parse errors
    }
    throw new ApiError(errorMessage, response.status);
  }

  const data = await response.json();

  if (!data.item?.audio_src) {
    // Resemble might return async job, poll for completion
    if (data.item?.uuid) {
      // Poll for completion (up to 30 seconds)
      const clipUuid = data.item.uuid;
      let audioUrl: string | null = null;

      for (let i = 0; i < 30; i++) {
        await new Promise((resolve) => setTimeout(resolve, 1000));

        const pollResponse = await fetch(
          `https://app.resemble.ai/api/v2/projects/default/clips/${clipUuid}`,
          {
            headers: {
              Authorization: `Token token=${apiKey}`,
            },
          }
        );

        if (pollResponse.ok) {
          const pollData = await pollResponse.json();
          if (pollData.item?.audio_src) {
            audioUrl = pollData.item.audio_src;
            break;
          }
        }
      }

      if (!audioUrl) {
        throw new ApiError("Resemble audio generation timed out", 504);
      }

      // Fetch the audio
      const audioResponse = await fetch(audioUrl);
      const audioBuffer = await audioResponse.arrayBuffer();

      let finalAudioUrl: string;

      // Try to upload to Supabase storage
      if (process.env.SUPABASE_SERVICE_ROLE_KEY && process.env.NEXT_PUBLIC_SUPABASE_URL) {
        try {
          const { createClient } = await import("@supabase/supabase-js");
          const supabaseAdmin = createClient(
            process.env.NEXT_PUBLIC_SUPABASE_URL,
            process.env.SUPABASE_SERVICE_ROLE_KEY
          );

          const fileName = `audio-${Date.now()}-${Math.random().toString(36).substring(7)}.mp3`;
          const filePath = `voice-generations/${fileName}`;

          const { error: uploadError } = await supabaseAdmin.storage
            .from("Media")
            .upload(filePath, Buffer.from(audioBuffer), {
              contentType: "audio/mpeg",
              upsert: false,
            });

          if (uploadError) {
            console.error("Error uploading audio to storage:", uploadError);
            const base64Audio = Buffer.from(audioBuffer).toString("base64");
            finalAudioUrl = `data:audio/mpeg;base64,${base64Audio}`;
          } else {
            const { data: publicUrlData } = supabaseAdmin.storage
              .from("Media")
              .getPublicUrl(filePath);
            finalAudioUrl = publicUrlData.publicUrl;
          }
        } catch (storageError) {
          console.error("Error with storage upload:", storageError);
          const base64Audio = Buffer.from(audioBuffer).toString("base64");
          finalAudioUrl = `data:audio/mpeg;base64,${base64Audio}`;
        }
      } else {
        const base64Audio = Buffer.from(audioBuffer).toString("base64");
        finalAudioUrl = `data:audio/mpeg;base64,${base64Audio}`;
      }

      const wordCount = text.length / 5;
      const durationMinutes = wordCount / 150;
      const durationSeconds = Math.round(durationMinutes * 60 * 10) / 10;

      return {
        audioUrl: finalAudioUrl,
        duration: durationSeconds,
        providerResponse: {
          provider: "resemble",
          voiceId,
          clipUuid,
          charactersUsed: text.length,
        },
      };
    }

    throw new ApiError("No audio data returned from Resemble", 500);
  }

  // Direct audio URL returned - fetch it
  const audioResponse = await fetch(data.item.audio_src);
  const audioBuffer = await audioResponse.arrayBuffer();

  let audioUrl: string;

  // Try to upload to Supabase storage
  if (process.env.SUPABASE_SERVICE_ROLE_KEY && process.env.NEXT_PUBLIC_SUPABASE_URL) {
    try {
      const { createClient } = await import("@supabase/supabase-js");
      const supabaseAdmin = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL,
        process.env.SUPABASE_SERVICE_ROLE_KEY
      );

      const fileName = `audio-${Date.now()}-${Math.random().toString(36).substring(7)}.mp3`;
      const filePath = `voice-generations/${fileName}`;

      const { error: uploadError } = await supabaseAdmin.storage
        .from("Media")
        .upload(filePath, Buffer.from(audioBuffer), {
          contentType: "audio/mpeg",
          upsert: false,
        });

      if (uploadError) {
        console.error("Error uploading audio to storage:", uploadError);
        const base64Audio = Buffer.from(audioBuffer).toString("base64");
        audioUrl = `data:audio/mpeg;base64,${base64Audio}`;
      } else {
        const { data: publicUrlData } = supabaseAdmin.storage
          .from("Media")
          .getPublicUrl(filePath);
        audioUrl = publicUrlData.publicUrl;
      }
    } catch (storageError) {
      console.error("Error with storage upload:", storageError);
      const base64Audio = Buffer.from(audioBuffer).toString("base64");
      audioUrl = `data:audio/mpeg;base64,${base64Audio}`;
    }
  } else {
    const base64Audio = Buffer.from(audioBuffer).toString("base64");
    audioUrl = `data:audio/mpeg;base64,${base64Audio}`;
  }

  const wordCount = text.length / 5;
  const durationMinutes = wordCount / 150;
  const durationSeconds = Math.round(durationMinutes * 60 * 10) / 10;

  return {
    audioUrl,
    duration: durationSeconds,
    providerResponse: {
      provider: "resemble",
      voiceId,
      charactersUsed: text.length,
    },
  };
}

export const POST = protectedApi(handlePost, "aiGeneration");
