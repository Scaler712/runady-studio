import { NextResponse } from "next/server";
import { protectedApi, validateBody, ApiError } from "@/lib/api-utils";
import type { AuthenticatedRequest } from "@/lib/api-utils";
import { getServerUserApiKeys } from "@/lib/supabase/user-api-keys";
import { z } from "zod";
import { checkFeatureAccess } from '@/lib/feature-gate';

export const maxDuration = 120;

const cloneFromUrlSchema = z.object({
  provider: z.enum(["elevenlabs", "minimax"]),
  name: z.string().min(1),
  audioUrl: z.string().url(),
  removeBackgroundNoise: z.boolean().optional().default(false),
});

/**
 * POST /api/voices/clone-from-url
 * Voice cloning from a URL — downloads audio, then clones via ElevenLabs/MiniMax
 */
async function handlePost(request: AuthenticatedRequest) {
  // Feature gate: voiceCloning
  const access = await checkFeatureAccess(request.supabase, request.workspaceId, 'voiceCloning');
  if (!access.allowed) {
    return NextResponse.json({ error: access.upgradeMessage }, { status: 403 });
  }

  const body = await validateBody(request, cloneFromUrlSchema);
  const { provider, name, audioUrl, removeBackgroundNoise } = body;

  // Get API key
  const userKeys = await getServerUserApiKeys(request.userId);
  let apiKey: string | undefined;

  if (provider === "elevenlabs") {
    apiKey = userKeys?.elevenlabs;
  } else {
    apiKey = userKeys?.minimax;
  }

  if (!apiKey) {
    throw new ApiError(
      `${provider === "elevenlabs" ? "ElevenLabs" : "MiniMax"} API key not configured.`,
      400
    );
  }

  // Download audio from URL
  const audioResponse = await fetch(audioUrl);
  if (!audioResponse.ok) {
    throw new ApiError(`Failed to download audio from URL: ${audioResponse.status}`, 400);
  }

  const audioBytes = new Uint8Array(await audioResponse.arrayBuffer());

  // Determine content type
  const contentType = audioResponse.headers.get("content-type") || "audio/mpeg";
  const ext = contentType.includes("wav") ? "wav" : contentType.includes("ogg") ? "ogg" : "mp3";

  if (provider === "elevenlabs") {
    return await cloneElevenLabs(apiKey, name, audioBytes, ext, removeBackgroundNoise);
  } else {
    return await cloneMiniMax(apiKey, name, audioBytes);
  }
}

async function cloneElevenLabs(
  apiKey: string,
  name: string,
  audioBytes: Uint8Array,
  ext: string,
  removeBackgroundNoise: boolean,
) {
  const blob = new Blob([audioBytes as BlobPart], { type: `audio/${ext === "mp3" ? "mpeg" : ext}` });

  const formData = new FormData();
  formData.append("name", name);
  formData.append("files", blob, `voice_sample.${ext}`);
  if (removeBackgroundNoise) {
    formData.append("remove_background_noise", "true");
  }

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

async function cloneMiniMax(apiKey: string, name: string, audioBytes: Uint8Array) {
  const blob = new Blob([audioBytes as BlobPart], { type: "audio/mpeg" });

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
