import { NextResponse } from "next/server";
import { protectedApi, validateBody, ApiError } from "@/lib/api-utils";
import { createVoiceSchema } from "@/lib/validations";
import { AuthenticatedRequest } from "@/lib/api-auth";

/**
 * GET /api/voices
 * List all voices for the authenticated user
 * Optional query params: ?characterId=uuid
 */
async function handleGet(request: AuthenticatedRequest) {
  const { searchParams } = new URL(request.url);
  const characterId = searchParams.get("characterId");
  const limit = parseInt(searchParams.get("limit") || "50", 10);
  const offset = parseInt(searchParams.get("offset") || "0", 10);

  const { supabase } = request;

  let query = supabase
    .from("character_voices")
    .select("*", { count: "exact" })
    .eq("workspace_id", request.workspaceId)
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);

  if (characterId) {
    query = query.eq("character_id", characterId);
  }

  const { data, error, count } = await query;

  if (error) {
    console.error("Error fetching voices:", error);
    throw new ApiError("Failed to fetch voices", 500);
  }

  return NextResponse.json({
    voices: data || [],
    total: count || 0,
    limit,
    offset,
  });
}

/**
 * POST /api/voices
 * Create a new voice for a character
 */
async function handlePost(request: AuthenticatedRequest) {
  const body = await validateBody(request, createVoiceSchema);

  const { supabase } = request;

  // Verify the character exists and belongs to the user
  const { data: character, error: characterError } = await supabase
    .from("influencer_characters")
    .select("id, influencer_id")
    .eq("id", body.characterId)
    .single();

  if (characterError || !character) {
    throw new ApiError("Character not found", 404);
  }

  // Verify the influencer belongs to the user
  const { data: influencer, error: influencerError } = await supabase
    .from("influencers")
    .select("id")
    .eq("id", character.influencer_id)
    .eq("workspace_id", request.workspaceId)
    .single();

  if (influencerError || !influencer) {
    throw new ApiError("Character not found or access denied", 404);
  }

  // If this voice is set as active, the database trigger will handle unsetting others
  const { data, error } = await supabase
    .from("character_voices")
    .insert({
      user_id: request.userId,
      workspace_id: request.workspaceId,
      character_id: body.characterId,
      provider: body.provider,
      provider_voice_id: body.providerVoiceId || null,
      name: body.name,
      voice_description: body.description || null,
      creation_method: "design", // Default value since schema doesn't have this field
      settings: body.settings || {},
      voice_design_prompt: body.voiceDesignPrompt || null,
      sample_audio_url: body.sampleUrl || null,
      sample_duration_seconds: body.sampleDurationSeconds || null,
      is_active: body.isPrimary || false,
      status: "active",
    })
    .select()
    .single();

  if (error) {
    console.error("Error creating voice:", error);
    throw new ApiError("Failed to create voice", 500);
  }

  return NextResponse.json({ voice: data }, { status: 201 });
}

export const GET = protectedApi(handleGet, "default");
export const POST = protectedApi(handlePost, "default");
