import { NextResponse } from "next/server";
import { protectedApi, ApiError } from "@/lib/api-utils";
import { AuthenticatedRequest } from "@/lib/api-auth";

/**
 * POST /api/voices/[id]/set-primary
 * Set this voice as the primary voice for its character
 * The database trigger will automatically unset other primary voices
 */
async function handlePost(
  request: AuthenticatedRequest,
  context?: { params?: Promise<Record<string, string>> }
) {
  const params = await context?.params;
  const id = params?.id;

  if (!id) {
    throw new ApiError("Voice ID is required", 400);
  }

  const { supabase } = request;

  // First verify the voice exists and belongs to user
  const { data: existingVoice, error: fetchError } = await supabase
    .from("character_voices")
    .select("id, character_id")
    .eq("id", id)
    .eq("workspace_id", request.workspaceId)
    .single();

  if (fetchError || !existingVoice) {
    throw new ApiError("Voice not found", 404);
  }

  // Set the voice as primary
  // The database trigger will automatically unset other primary voices for this character
  const { data, error } = await supabase
    .from("character_voices")
    .update({
      is_primary: true,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("workspace_id", request.workspaceId)
    .select()
    .single();

  if (error) {
    console.error("Error setting primary voice:", error);
    throw new ApiError("Failed to set primary voice", 500);
  }

  return NextResponse.json({
    success: true,
    message: "Voice set as primary successfully",
    voice: data,
  });
}

export const POST = protectedApi(handlePost, "default");
