import { NextResponse } from "next/server";
import { protectedApi, validateBody, ApiError } from "@/lib/api-utils";
import { createAudioGenerationSchema } from "@/lib/validations";
import { AuthenticatedRequest } from "@/lib/api-auth";

/**
 * GET /api/voices/audio-generations
 * List audio generations for the authenticated user
 * Optional query params: ?voiceId=uuid&limit=50&offset=0
 */
async function handleGet(request: AuthenticatedRequest) {
  const { searchParams } = new URL(request.url);
  const voiceId = searchParams.get("voiceId");
  const status = searchParams.get("status");
  const limit = parseInt(searchParams.get("limit") || "50", 10);
  const offset = parseInt(searchParams.get("offset") || "0", 10);

  const { supabase } = request;

  let query = supabase
    .from("voice_audio_generations")
    .select("*, voice:character_voices(id, name, provider)", { count: "exact" })
    .eq("workspace_id", request.workspaceId)
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);

  if (voiceId) {
    query = query.eq("voice_id", voiceId);
  }

  if (status) {
    query = query.eq("status", status);
  }

  const { data, error, count } = await query;

  if (error) {
    console.error("Error fetching audio generations:", error);
    throw new ApiError("Failed to fetch audio generations", 500);
  }

  return NextResponse.json({
    generations: data || [],
    total: count || 0,
    limit,
    offset,
  });
}

/**
 * POST /api/voices/audio-generations
 * Create a new audio generation record
 * Note: This is typically called internally by /api/voices/generate-audio
 * but can be used to create a record for tracking purposes
 */
async function handlePost(request: AuthenticatedRequest) {
  const body = await validateBody(request, createAudioGenerationSchema);

  const { supabase } = request;

  // Verify the voice exists and belongs to the user
  const { data: voice, error: voiceError } = await supabase
    .from("character_voices")
    .select("id, provider")
    .eq("id", body.voiceId)
    .eq("workspace_id", request.workspaceId)
    .single();

  if (voiceError || !voice) {
    throw new ApiError("Voice not found", 404);
  }

  const { data, error } = await supabase
    .from("voice_audio_generations")
    .insert({
      voice_id: body.voiceId,
      user_id: request.userId,
      workspace_id: request.workspaceId,
      text: body.inputText,
      script_id: body.scriptId || null,
      provider: body.provider || voice.provider,
      status: "pending",
      character_count: body.inputText.length,
    })
    .select()
    .single();

  if (error) {
    console.error("Error creating audio generation:", error);
    throw new ApiError("Failed to create audio generation record", 500);
  }

  return NextResponse.json({ generation: data }, { status: 201 });
}

export const GET = protectedApi(handleGet, "default");
export const POST = protectedApi(handlePost, "default");
