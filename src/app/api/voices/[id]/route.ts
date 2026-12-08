import { NextResponse } from "next/server";
import { protectedApi, validateBody, ApiError } from "@/lib/api-utils";
import { updateVoiceSchema } from "@/lib/validations";
import { AuthenticatedRequest } from "@/lib/api-auth";

/**
 * GET /api/voices/[id]
 * Get a single voice by ID
 */
async function handleGet(
  request: AuthenticatedRequest,
  context?: { params?: Promise<Record<string, string>> }
) {
  const params = await context?.params;
  const id = params?.id;

  if (!id) {
    throw new ApiError("Voice ID is required", 400);
  }

  const { supabase } = request;

  const { data, error } = await supabase
    .from("character_voices")
    .select("*")
    .eq("id", id)
    .eq("workspace_id", request.workspaceId)
    .single();

  if (error) {
    if (error.code === "PGRST116") {
      throw new ApiError("Voice not found", 404);
    }
    console.error("Error fetching voice:", error);
    throw new ApiError("Failed to fetch voice", 500);
  }

  return NextResponse.json({ voice: data });
}

/**
 * PATCH /api/voices/[id]
 * Update a voice
 */
async function handlePatch(
  request: AuthenticatedRequest,
  context?: { params?: Promise<Record<string, string>> }
) {
  const params = await context?.params;
  const id = params?.id;

  if (!id) {
    throw new ApiError("Voice ID is required", 400);
  }

  const body = await validateBody(request, updateVoiceSchema);

  const { supabase } = request;

  // Build update object with snake_case column names
  const updateData: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (body.provider !== undefined) updateData.provider = body.provider;
  if (body.providerVoiceId !== undefined) updateData.provider_voice_id = body.providerVoiceId;
  if (body.name !== undefined) updateData.name = body.name;
  if (body.description !== undefined) updateData.description = body.description;
  if (body.settings !== undefined) updateData.settings = body.settings;
  if (body.voiceDesignPrompt !== undefined) updateData.voice_design_prompt = body.voiceDesignPrompt;
  if (body.sampleUrl !== undefined) updateData.sample_url = body.sampleUrl;
  if (body.sampleDurationSeconds !== undefined) updateData.sample_duration_seconds = body.sampleDurationSeconds;
  if (body.isPrimary !== undefined) updateData.is_primary = body.isPrimary;
  if (body.status !== undefined) updateData.status = body.status;

  const { data, error } = await supabase
    .from("character_voices")
    .update(updateData)
    .eq("id", id)
    .eq("workspace_id", request.workspaceId)
    .select()
    .single();

  if (error) {
    if (error.code === "PGRST116") {
      throw new ApiError("Voice not found", 404);
    }
    console.error("Error updating voice:", error);
    throw new ApiError("Failed to update voice", 500);
  }

  return NextResponse.json({ voice: data });
}

/**
 * DELETE /api/voices/[id]
 * Delete a voice
 */
async function handleDelete(
  request: AuthenticatedRequest,
  context?: { params?: Promise<Record<string, string>> }
) {
  const params = await context?.params;
  const id = params?.id;

  if (!id) {
    throw new ApiError("Voice ID is required", 400);
  }

  const { supabase } = request;

  // First check if voice exists and belongs to user
  const { data: existing, error: fetchError } = await supabase
    .from("character_voices")
    .select("id")
    .eq("id", id)
    .eq("workspace_id", request.workspaceId)
    .single();

  if (fetchError || !existing) {
    throw new ApiError("Voice not found", 404);
  }

  const { error } = await supabase
    .from("character_voices")
    .delete()
    .eq("id", id)
    .eq("workspace_id", request.workspaceId);

  if (error) {
    console.error("Error deleting voice:", error);
    throw new ApiError("Failed to delete voice", 500);
  }

  return NextResponse.json({ success: true, message: "Voice deleted successfully" });
}

export const GET = protectedApi(handleGet, "default");
export const PATCH = protectedApi(handlePatch, "default");
export const DELETE = protectedApi(handleDelete, "default");
