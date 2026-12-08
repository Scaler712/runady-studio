import { NextResponse } from "next/server";
import { protectedApi, validateBody, ApiError } from "@/lib/api-utils";
import { updateCharacterSchema } from "@/lib/validations";
import { AuthenticatedRequest } from "@/lib/api-auth";

/**
 * GET /api/characters/[id]
 * Get a single character by ID with all related images
 */
async function handleGet(
  request: AuthenticatedRequest,
  context?: { params?: Promise<Record<string, string>> }
) {
  const params = await context?.params;
  const id = params?.id;

  if (!id) {
    throw new ApiError("Character ID is required", 400);
  }

  const { supabase } = request;

  // Get character with join to verify ownership through influencer
  const { data, error } = await supabase
    .from("influencer_characters")
    .select(`
      *,
      influencer:influencers!inner(id, name, niche, workspace_id),
      images:influencer_character_images(
        id,
        image_url,
        image_type,
        is_primary,
        prompt,
        metadata,
        created_at
      )
    `)
    .eq("id", id)
    .eq("influencer.workspace_id", request.workspaceId)
    .single();

  if (error) {
    if (error.code === "PGRST116") {
      throw new ApiError("Character not found", 404);
    }
    console.error("Error fetching character:", error);
    throw new ApiError("Failed to fetch character", 500);
  }

  return NextResponse.json({ character: data });
}

/**
 * PATCH /api/characters/[id]
 * Update a character
 */
async function handlePatch(
  request: AuthenticatedRequest,
  context?: { params?: Promise<Record<string, string>> }
) {
  const params = await context?.params;
  const id = params?.id;

  if (!id) {
    throw new ApiError("Character ID is required", 400);
  }

  const body = await validateBody(request, updateCharacterSchema);

  const { supabase } = request;

  // First verify ownership through influencer
  const { data: existing } = await supabase
    .from("influencer_characters")
    .select("id, influencer:influencers!inner(workspace_id)")
    .eq("id", id)
    .eq("influencer.workspace_id", request.workspaceId)
    .single();

  if (!existing) {
    throw new ApiError("Character not found", 404);
  }

  // Build update object with snake_case column names matching actual schema
  const updateData: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (body.name !== undefined) updateData.name = body.name;
  if (body.conceptName !== undefined) updateData.concept = body.conceptName;

  // Map flat appearance object to database columns
  if (body.appearance !== undefined) {
    // Demographics fields
    updateData.demographics = {
      age: body.appearance.ageRange,
      gender: body.appearance.gender,
      ethnicity: body.appearance.ethnicity,
    };
    // Physical appearance fields
    updateData.physical_appearance = {
      bodyType: body.appearance.bodyType,
      hairColor: body.appearance.hairColor,
      hairStyle: body.appearance.hairStyle,
      eyeColor: body.appearance.eyeColor,
      skinTone: body.appearance.skinTone,
      facialFeatures: body.appearance.facialFeatures,
      distinguishingFeatures: body.appearance.distinguishingFeatures,
    };
    // Style fields
    updateData.style = {
      aesthetic: body.appearance.styleAesthetic,
      clothing: body.appearance.clothingStyle,
      accessories: body.appearance.accessories,
    };
  }

  if (body.authoritySignals !== undefined) updateData.authority_signals = body.authoritySignals?.expertiseAreas || [];
  if (body.personality !== undefined) updateData.energy_presence = body.personality;
  if (body.setting !== undefined) updateData.settings = body.setting;
  if (body.characterBible !== undefined) updateData.character_bible = body.characterBible;
  if (body.status !== undefined) updateData.is_active = body.status === "active";

  const { data, error } = await supabase
    .from("influencer_characters")
    .update(updateData)
    .eq("id", id)
    .select(`
      *,
      influencer:influencers(id, name, niche),
      images:influencer_character_images(id, image_url, image_type, is_primary, created_at)
    `)
    .single();

  if (error) {
    if (error.code === "PGRST116") {
      throw new ApiError("Character not found", 404);
    }
    console.error("Error updating character:", error);
    throw new ApiError("Failed to update character", 500);
  }

  return NextResponse.json({ character: data });
}

/**
 * DELETE /api/characters/[id]
 * Delete a character and all associated images
 */
async function handleDelete(
  request: AuthenticatedRequest,
  context?: { params?: Promise<Record<string, string>> }
) {
  const params = await context?.params;
  const id = params?.id;

  if (!id) {
    throw new ApiError("Character ID is required", 400);
  }

  const { supabase } = request;

  // First check if character exists and belongs to user through influencer
  const { data: existing, error: fetchError } = await supabase
    .from("influencer_characters")
    .select("id, influencer:influencers!inner(workspace_id)")
    .eq("id", id)
    .eq("influencer.workspace_id", request.workspaceId)
    .single();

  if (fetchError || !existing) {
    throw new ApiError("Character not found", 404);
  }

  // Delete associated images first (cascading should handle this, but being explicit)
  await supabase
    .from("influencer_character_images")
    .delete()
    .eq("character_id", id);

  // Delete the character
  const { error } = await supabase
    .from("influencer_characters")
    .delete()
    .eq("id", id);

  if (error) {
    console.error("Error deleting character:", error);
    throw new ApiError("Failed to delete character", 500);
  }

  return NextResponse.json({ success: true, message: "Character deleted successfully" });
}

export const GET = protectedApi(handleGet, "default");
export const PATCH = protectedApi(handlePatch, "default");
export const DELETE = protectedApi(handleDelete, "default");
