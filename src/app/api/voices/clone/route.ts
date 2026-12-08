import { NextResponse } from "next/server";
import { z } from "zod";
import { protectedApi, ApiError } from "@/lib/api-utils";
import type { AuthenticatedRequest } from "@/lib/api-utils";
import { getServerUserApiKeys } from "@/lib/supabase/user-api-keys";
import { checkFeatureAccess } from '@/lib/feature-gate';

const cloneVoiceSchema = z.object({
  provider: z.enum(['elevenlabs', 'minimax']),
  name: z.string().min(1, 'Voice name is required'),
  audioFile: z.string().min(1, 'Audio file (base64) is required'),
});

/**
 * POST /api/voices/clone
 * Quick voice cloning — upload audio, get back a voice_id
 *
 * Input: {
 *   provider: 'elevenlabs' | 'minimax',
 *   name: string,
 *   audioFile: string (base64)
 * }
 *
 * Output: {
 *   voiceId: string,
 *   provider: string,
 *   previewUrl?: string
 * }
 */
async function handlePost(request: AuthenticatedRequest) {
  // Feature gate: voiceCloning
  const access = await checkFeatureAccess(request.supabase, request.workspaceId, 'voiceCloning');
  if (!access.allowed) {
    return NextResponse.json({ error: access.upgradeMessage }, { status: 403 });
  }

  const body = await request.json();
  const parsed = cloneVoiceSchema.safeParse(body);
  if (!parsed.success) {
    throw new ApiError(parsed.error.issues[0]?.message || 'Invalid input', 400);
  }

  const { provider, name, audioFile } = parsed.data;

  // Get API key for the provider
  const userKeys = await getServerUserApiKeys(request.userId);
  let apiKey: string | undefined;

  if (provider === 'elevenlabs') {
    apiKey = userKeys?.elevenlabs;
  } else {
    apiKey = userKeys?.minimax;
  }

  if (!apiKey) {
    throw new ApiError(
      `${provider === 'elevenlabs' ? 'ElevenLabs' : 'MiniMax'} API key not configured. Add it in Settings or set the environment variable.`,
      400
    );
  }

  try {
    if (provider === 'elevenlabs') {
      return await cloneElevenLabs(apiKey, name.trim(), audioFile);
    } else {
      return await cloneMiniMax(apiKey, name.trim(), audioFile);
    }
  } catch (error) {
    if (error instanceof ApiError) throw error;
    console.error(`[voice-clone] ${provider} error:`, error);
    throw new ApiError(
      `Failed to clone voice with ${provider === 'elevenlabs' ? 'ElevenLabs' : 'MiniMax'}`,
      500
    );
  }
}

// ---------------------------------------------------------------------------
// ElevenLabs voice cloning
// ---------------------------------------------------------------------------

async function cloneElevenLabs(apiKey: string, name: string, audioBase64: string) {
  const audioBuffer = Buffer.from(audioBase64, "base64");
  const blob = new Blob([audioBuffer], { type: "audio/mpeg" });

  const formData = new FormData();
  formData.append("name", name);
  formData.append("files", blob, "voice_sample.mp3");

  const response = await fetch("https://api.elevenlabs.io/v1/voices/add", {
    method: "POST",
    headers: { "xi-api-key": apiKey },
    body: formData,
  });

  if (!response.ok) {
    let msg = `ElevenLabs error: ${response.status}`;
    try {
      const err = await response.json();
      msg = err.detail?.message || err.detail || msg;
    } catch { /* ignore */ }
    throw new ApiError(msg, response.status);
  }

  const data = await response.json();

  return NextResponse.json({
    voiceId: data.voice_id,
    provider: "elevenlabs",
    name,
  });
}

// ---------------------------------------------------------------------------
// MiniMax voice cloning
// ---------------------------------------------------------------------------

async function cloneMiniMax(apiKey: string, name: string, audioBase64: string) {
  // Step 1: Upload audio file to MiniMax
  const audioBuffer = Buffer.from(audioBase64, "base64");
  const blob = new Blob([audioBuffer], { type: "audio/mpeg" });

  const uploadForm = new FormData();
  uploadForm.append("file", blob, "voice_sample.mp3");
  uploadForm.append("purpose", "voice_clone");

  const uploadRes = await fetch("https://api.minimax.io/v1/files/upload", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}` },
    body: uploadForm,
  });

  if (!uploadRes.ok) {
    let msg = `MiniMax upload error: ${uploadRes.status}`;
    try {
      const err = await uploadRes.json();
      msg = err.base_resp?.status_msg || err.message || msg;
    } catch { /* ignore */ }
    throw new ApiError(msg, uploadRes.status);
  }

  const uploadData = await uploadRes.json();
  const fileId = uploadData.file?.file_id || uploadData.file_id;

  if (!fileId) {
    throw new ApiError("MiniMax file upload did not return a file_id", 500);
  }

  // Step 2: Clone the voice
  // voice_id must be >= 8 chars, start with letter, alphanumeric only
  const voiceId = `clone${Date.now().toString(36)}${Math.random().toString(36).substring(2, 6)}`;

  const cloneRes = await fetch("https://api.minimax.io/v1/voice_clone", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      file_id: fileId,
      voice_id: voiceId,
      model: "speech-2.8-hd",
      text: "Hello, this is a test of my cloned voice.",
    }),
  });

  if (!cloneRes.ok) {
    let msg = `MiniMax clone error: ${cloneRes.status}`;
    try {
      const err = await cloneRes.json();
      msg = err.base_resp?.status_msg || err.message || msg;
    } catch { /* ignore */ }
    throw new ApiError(msg, cloneRes.status);
  }

  return NextResponse.json({
    voiceId,
    provider: "minimax",
    name,
  });
}

export const POST = protectedApi(handlePost, "aiGeneration");
