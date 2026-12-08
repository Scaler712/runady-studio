import { NextResponse } from "next/server";
import { protectedApi, validateBody, ApiError } from "@/lib/api-utils";
import { updateCharacterImageSchema } from "@/lib/validations";
import { AuthenticatedRequest } from "@/lib/api-auth";

/**
 * GET /api/characters/[id]/images/[imageId]
 * Get a single image by ID
 */
async function handleGet(
  request: AuthenticatedRequest,
  context?: { params?: Promise<Record<string, string>> }
) {
  const params = await context?.params;
  const characterId = params?.id;
  const imageId = params?.imageId;

  if (!characterId || !imageId) {
    throw new ApiError("Character ID and Image ID are required", 400);
  }

  const { supabase } = request;

  // Verify character belongs to user through influencer
  const { data: character, error: charError } = await supabase
    .from("influencer_characters")
    .select("id, influencer:influencers!inner(workspace_id)")
    .eq("id", characterId)
    .eq("influencer.workspace_id", request.workspaceId)
    .single();

  if (charError || !character) {
    throw new ApiError("Character not found", 404);
  }

  // Fetch the image
  const { data: image, error } = await supabase
    .from("influencer_character_images")
    .select("*")
    .eq("id", imageId)
    .eq("character_id", characterId)
    .single();

  if (error) {
    if (error.code === "PGRST116") {
      throw new ApiError("Image not found", 404);
    }
    console.error("Error fetching image:", error);
    throw new ApiError("Failed to fetch image", 500);
  }

  return NextResponse.json({ image });
}

/**
 * PATCH /api/characters/[id]/images/[imageId]
 * Update an image (set as primary, update metadata)
 */
async function handlePatch(
  request: AuthenticatedRequest,
  context?: { params?: Promise<Record<string, string>> }
) {
  const params = await context?.params;
  const characterId = params?.id;
  const imageId = params?.imageId;

  if (!characterId || !imageId) {
    throw new ApiError("Character ID and Image ID are required", 400);
  }

  const body = await validateBody(request, updateCharacterImageSchema);

  const { supabase } = request;

  // Verify character belongs to user through influencer
  const { data: character, error: charError } = await supabase
    .from("influencer_characters")
    .select("id, influencer:influencers!inner(workspace_id)")
    .eq("id", characterId)
    .eq("influencer.workspace_id", request.workspaceId)
    .single();

  if (charError || !character) {
    throw new ApiError("Character not found", 404);
  }

  // If setting as primary, unset other primary images first
  if (body.isPrimary) {
    await supabase
      .from("influencer_character_images")
      .update({ is_primary: false })
      .eq("character_id", characterId)
      .neq("id", imageId);
  }

  // Build update object
  const updateData: Record<string, unknown> = {};

  if (body.isPrimary !== undefined) {
    updateData.is_primary = body.isPrimary;
  }

  if (body.metadata !== undefined) {
    // Merge metadata with existing
    const { data: existingImage } = await supabase
      .from("influencer_character_images")
      .select("metadata")
      .eq("id", imageId)
      .single();

    updateData.metadata = {
      ...(existingImage?.metadata as Record<string, unknown> || {}),
      ...body.metadata,
    };
  }

  const { data: image, error } = await supabase
    .from("influencer_character_images")
    .update(updateData)
    .eq("id", imageId)
    .eq("character_id", characterId)
    .select()
    .single();

  if (error) {
    if (error.code === "PGRST116") {
      throw new ApiError("Image not found", 404);
    }
    console.error("Error updating image:", error);
    throw new ApiError("Failed to update image", 500);
  }

  return NextResponse.json({ image });
}

/**
 * DELETE /api/characters/[id]/images/[imageId]
 * Delete a single image
 */
async function handleDelete(
  request: AuthenticatedRequest,
  context?: { params?: Promise<Record<string, string>> }
) {
  const params = await context?.params;
  const characterId = params?.id;
  const imageId = params?.imageId;

  if (!characterId || !imageId) {
    throw new ApiError("Character ID and Image ID are required", 400);
  }

  const { supabase } = request;

  // Verify character belongs to user through influencer
  const { data: character, error: charError } = await supabase
    .from("influencer_characters")
    .select("id, influencer:influencers!inner(workspace_id)")
    .eq("id", characterId)
    .eq("influencer.workspace_id", request.workspaceId)
    .single();

  if (charError || !character) {
    throw new ApiError("Character not found", 404);
  }

  // Verify image exists
  const { data: existingImage, error: fetchError } = await supabase
    .from("influencer_character_images")
    .select("id, is_primary")
    .eq("id", imageId)
    .eq("character_id", characterId)
    .single();

  if (fetchError || !existingImage) {
    throw new ApiError("Image not found", 404);
  }

  // Delete the image
  const { error } = await supabase
    .from("influencer_character_images")
    .delete()
    .eq("id", imageId)
    .eq("character_id", characterId);

  if (error) {
    console.error("Error deleting image:", error);
    throw new ApiError("Failed to delete image", 500);
  }

  // If this was the primary image, set another one as primary
  if (existingImage.is_primary) {
    const { data: remainingImages } = await supabase
      .from("influencer_character_images")
      .select("id")
      .eq("character_id", characterId)
      .order("created_at", { ascending: false })
      .limit(1);

    if (remainingImages && remainingImages.length > 0) {
      await supabase
        .from("influencer_character_images")
        .update({ is_primary: true })
        .eq("id", remainingImages[0].id);
    }
  }

  return NextResponse.json({
    success: true,
    message: "Image deleted successfully",
  });
}

export const GET = protectedApi(handleGet, "default");
export const PATCH = protectedApi(handlePatch, "default");
export const DELETE = protectedApi(handleDelete, "default");
