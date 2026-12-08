import { NextResponse } from "next/server";
import { protectedApi, validateBody } from '@/lib/api-utils';
import type { AuthenticatedRequest } from '@/lib/api-utils';
import { textToSpeechSchema } from '@/lib/validations';
import { getUserApiKeysFromDB, requireApiKey } from '@/lib/api-keys';

// ElevenLabs voices
const VOICES = {
  // Female voices
  "rachel": "21m00Tcm4TlvDq8ikWAM", // American, calm
  "domi": "AZnzlk1XvdvUeBnXmlld",   // American, confident
  "bella": "EXAVITQu4vr4xnSDxMaL",  // American, soft
  "elli": "MF3mGyEYCl7XYWbV9V6O",   // American, young
  "nicole": "piTKgcLEGmPE4e6mEKli", // American, whisper

  // Male voices
  "adam": "pNInz6obpgDQGcFmaJgB",   // American, deep
  "antoni": "ErXwobaYiN019PkySvjV", // American, well-rounded
  "josh": "TxGEqnHWrfWFTfGW9XjX",   // American, young
  "arnold": "VR6AewLTigWG4xSOukaG", // American, crisp
  "sam": "yoZ06aMxZJJ28mfd3POQ",    // American, raspy
};

export const POST = protectedApi(async (request: AuthenticatedRequest) => {
  try {
    const body = await validateBody(request, textToSpeechSchema);
    const {
      text,
      voice,
      stability,
      similarityBoost,
      provider,
      // Chatterbox-specific
      audioUrl,
      temperature,
      cfg,
      exaggeration,
      isPreview,
    } = body;

    // ─────────────────────────────────────────────────────────────────────────
    // Chatterbox TTS (via Replicate API - chatterbox-turbo)
    // ─────────────────────────────────────────────────────────────────────────
    if (provider === "chatterbox") {
      const userKeys = await getUserApiKeysFromDB(request.userId);
      const replicateResult = requireApiKey(userKeys, 'replicate', 'Replicate');
      if (!replicateResult.valid) {
        return NextResponse.json(
          { error: replicateResult.error },
          { status: 400 }
        );
      }
      const replicateKey = replicateResult.key;

      console.log("[tts] Calling Chatterbox-Turbo via Replicate:", { text: text.substring(0, 50), audioUrl, temperature });

      // Replicate API: https://replicate.com/resemble-ai/chatterbox-turbo
      const replicateInput: Record<string, unknown> = {
        text,
        temperature: temperature ?? 0.8,
        top_p: 0.95,
        top_k: 1000,
        repetition_penalty: 1.2,
      };

      // Voice cloning: provide reference audio (overrides voice selection)
      if (audioUrl) {
        replicateInput.reference_audio = audioUrl;
      } else {
        // Use default voice if no reference audio provided
        replicateInput.voice = voice || "Andy";
      }

      // Deduct credits with automatic refund on failure (skip for previews)
      const chatterboxGeneration = async () => {
        // Start prediction
        const createResponse = await fetch("https://api.replicate.com/v1/predictions", {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${replicateKey}`,
            "Content-Type": "application/json",
            "Prefer": "wait", // Wait for result instead of polling
          },
          body: JSON.stringify({
            version: "95c87b883ff3e842a1643044dff67f9d204f70a80228f24ff64bffe4a4b917d4", // chatterbox-turbo
            input: replicateInput,
          }),
        });

        if (!createResponse.ok) {
          const errorText = await createResponse.text();
          console.error("[tts] Replicate create error:", errorText);
          return NextResponse.json(
            { error: `Replicate error: ${createResponse.status} - ${errorText}` },
            { status: createResponse.status }
          );
        }

        const prediction = await createResponse.json();
        console.log("[tts] Replicate prediction:", prediction.status, prediction.id);

        // If still processing, poll for completion
        let result = prediction;
        let attempts = 0;
        const maxAttempts = 60; // 60 seconds max

        while (result.status !== "succeeded" && result.status !== "failed" && attempts < maxAttempts) {
          await new Promise(r => setTimeout(r, 1000));
          const pollResponse = await fetch(`https://api.replicate.com/v1/predictions/${result.id}`, {
            headers: { "Authorization": `Bearer ${replicateKey}` },
          });
          result = await pollResponse.json();
          attempts++;
        }

        if (result.status === "failed") {
          console.error("[tts] Replicate failed:", result.error);
          return NextResponse.json(
            { error: `Chatterbox generation failed: ${result.error}` },
            { status: 500 }
          );
        }

        if (result.status !== "succeeded") {
          return NextResponse.json(
            { error: "Chatterbox generation timed out" },
            { status: 504 }
          );
        }

        // result.output is the audio URL
        const audioOutputUrl = result.output;
        console.log("[tts] Chatterbox output URL:", audioOutputUrl);

        // Fetch the actual audio file
        const audioResponse = await fetch(audioOutputUrl);
        if (!audioResponse.ok) {
          return NextResponse.json(
            { error: "Failed to fetch generated audio" },
            { status: 500 }
          );
        }

        const audioBuffer = await audioResponse.arrayBuffer();
        const contentType = audioResponse.headers.get("content-type") || "audio/wav";

        return new NextResponse(audioBuffer, {
          headers: {
            "Content-Type": contentType,
            "Content-Length": audioBuffer.byteLength.toString(),
          },
        });
      };

      if (!isPreview) {
return await chatterboxGeneration();
      }
      return await chatterboxGeneration();
    }

    // ─────────────────────────────────────────────────────────────────────────
    // MiniMax TTS
    // ─────────────────────────────────────────────────────────────────────────
    if (provider === "minimax") {
      const mmUserKeys = await getUserApiKeysFromDB(request.userId);
      const minimaxResult = requireApiKey(mmUserKeys, 'minimax', 'MiniMax');
      if (!minimaxResult.valid) {
        return NextResponse.json(
          { error: minimaxResult.error },
          { status: 400 }
        );
      }
      const minimaxKey = minimaxResult.key;

      // voice param is the MiniMax voice_id (e.g. "Wise_Woman", "Deep_Voice_Man")
      const minimaxVoiceId = voice || "Wise_Woman";

      console.log("[tts] Calling MiniMax TTS:", { voice: minimaxVoiceId, textLen: text.length });

      const minimaxGeneration = async () => {
        const mmResponse = await fetch(
          "https://api.minimax.io/v1/t2a_v2",
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${minimaxKey}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              model: "speech-02-hd",
              text,
              voice_setting: {
                voice_id: minimaxVoiceId,
                speed: 1.0,
                vol: 1.0,
                pitch: 0,
              },
              audio_setting: {
                sample_rate: 32000,
                bitrate: 128000,
                format: "mp3",
              },
            }),
          }
        );

        if (!mmResponse.ok) {
          const errorText = await mmResponse.text();
          console.error("[tts] MiniMax error:", mmResponse.status, errorText);
          let errorMsg = `MiniMax error: ${mmResponse.status}`;
          try {
            const errJson = JSON.parse(errorText);
            errorMsg = errJson.base_resp?.status_msg || errJson.message || errorMsg;
          } catch { /* use default */ }
          return NextResponse.json(
            { error: errorMsg },
            { status: mmResponse.status }
          );
        }

        const mmData = await mmResponse.json();

        if (mmData.base_resp?.status_code !== 0) {
          return NextResponse.json(
            { error: mmData.base_resp?.status_msg || "MiniMax generation failed" },
            { status: 400 }
          );
        }

        const audioHex = mmData.data?.audio;
        if (!audioHex) {
          return NextResponse.json(
            { error: "No audio data returned from MiniMax" },
            { status: 500 }
          );
        }

        const mmAudioBuffer = Buffer.from(audioHex, "hex");

        return new NextResponse(mmAudioBuffer, {
          headers: {
            "Content-Type": "audio/mpeg",
            "Content-Length": mmAudioBuffer.byteLength.toString(),
          },
        });
      };

      // Deduct credits with automatic refund on failure (skip for previews)
      if (!isPreview) {
return await minimaxGeneration();
      }
      return await minimaxGeneration();
    }

    // ─────────────────────────────────────────────────────────────────────────
    // ElevenLabs TTS (default)
    // ─────────────────────────────────────────────────────────────────────────
    const elUserKeys = await getUserApiKeysFromDB(request.userId);
    const elevenlabsResult = requireApiKey(elUserKeys, 'elevenlabs', 'ElevenLabs');
    if (!elevenlabsResult.valid) {
      return NextResponse.json(
        { error: elevenlabsResult.error },
        { status: 400 }
      );
    }
    const elevenLabsKey = elevenlabsResult.key;

    // Get voice ID - accept either preset name or direct ElevenLabs voice ID
    const voiceId = VOICES[voice as keyof typeof VOICES] || voice || VOICES.rachel;

    // Call ElevenLabs TTS API
    const elevenLabsGeneration = async () => {
      const response = await fetch(
        `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "xi-api-key": elevenLabsKey,
          },
          body: JSON.stringify({
            text,
            model_id: "eleven_turbo_v2_5",
            voice_settings: {
              stability,
              similarity_boost: similarityBoost,
              style: 0.0,
              use_speaker_boost: true,
            },
          }),
        }
      );

      if (!response.ok) {
        const errorText = await response.text();
        console.error("[tts] ElevenLabs error:", errorText);
        return NextResponse.json(
          { error: `ElevenLabs error: ${response.status}` },
          { status: response.status }
        );
      }

      // Return audio as blob
      const audioBuffer = await response.arrayBuffer();

      return new NextResponse(audioBuffer, {
        headers: {
          "Content-Type": "audio/mpeg",
          "Content-Length": audioBuffer.byteLength.toString(),
        },
      });
    };

    // Deduct credits with automatic refund on failure (skip for previews)
    if (!isPreview) {
return await elevenLabsGeneration();
    }
    return await elevenLabsGeneration();
  } catch (error) {
    console.error("[tts] Error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to generate speech" },
      { status: 500 }
    );
  }
});

// Get available voices
export const GET = protectedApi(async (_request: AuthenticatedRequest) => {
  return NextResponse.json({
    voices: Object.entries(VOICES).map(([name, id]) => ({
      id,
      name: name.charAt(0).toUpperCase() + name.slice(1),
      gender: ["rachel", "domi", "bella", "elli", "nicole"].includes(name) ? "female" : "male",
    })),
  });
});
