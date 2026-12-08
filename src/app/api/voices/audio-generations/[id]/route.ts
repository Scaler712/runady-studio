import { NextResponse } from "next/server";
import { protectedApi, ApiError } from "@/lib/api-utils";
import { AuthenticatedRequest } from "@/lib/api-auth";

/**
 * GET /api/voices/audio-generations/[id]
 * Get a single audio generation by ID
 */
async function handleGet(
  request: AuthenticatedRequest,
  context?: { params?: Promise<Record<string, string>> }
) {
  const params = await context?.params;
  const id = params?.id;

  if (!id) {
    throw new ApiError("Generation ID is required", 400);
  }

  const { supabase } = request;

  const { data, error } = await supabase
    .from("voice_audio_generations")
    .select("*, voice:character_voices(id, name, provider, character_id)")
    .eq("id", id)
    .eq("workspace_id", request.workspaceId)
    .single();

  if (error) {
    if (error.code === "PGRST116") {
      throw new ApiError("Audio generation not found", 404);
    }
    console.error("Error fetching audio generation:", error);
    throw new ApiError("Failed to fetch audio generation", 500);
  }

  return NextResponse.json({ generation: data });
}

/**
 * DELETE /api/voices/audio-generations/[id]
 * Delete an audio generation
 */
async function handleDelete(
  request: AuthenticatedRequest,
  context?: { params?: Promise<Record<string, string>> }
) {
  const params = await context?.params;
  const id = params?.id;

  if (!id) {
    throw new ApiError("Generation ID is required", 400);
  }

  const { supabase } = request;

  // First check if generation exists and belongs to user
  const { data: existing, error: fetchError } = await supabase
    .from("voice_audio_generations")
    .select("id, audio_url")
    .eq("id", id)
    .eq("workspace_id", request.workspaceId)
    .single();

  if (fetchError || !existing) {
    throw new ApiError("Audio generation not found", 404);
  }

  // TODO: If audio_url exists, delete from storage
  // if (existing.audio_url) {
  //   await deleteFromStorage(existing.audio_url);
  // }

  const { error } = await supabase
    .from("voice_audio_generations")
    .delete()
    .eq("id", id)
    .eq("workspace_id", request.workspaceId);

  if (error) {
    console.error("Error deleting audio generation:", error);
    throw new ApiError("Failed to delete audio generation", 500);
  }

  return NextResponse.json({
    success: true,
    message: "Audio generation deleted successfully",
  });
}

export const GET = protectedApi(handleGet, "default");
export const DELETE = protectedApi(handleDelete, "default");
