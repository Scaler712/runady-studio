import { NextResponse } from "next/server";
import { protectedApi, validateBody, ApiError } from "@/lib/api-utils";
import { createCharacterImageSchema } from "@/lib/validations";
import { AuthenticatedRequest } from "@/lib/api-auth";
import { getUserApiKeysFromDB, requireApiKey } from "@/lib/api-keys";

const KIE_BASE_URL = "https://api.kie.ai/api/v1";

/**
 * GET /api/characters/[id]/images
 * List all images for a character
 */
async function handleGet(
  request: AuthenticatedRequest,
  context?: { params?: Promise<Record<string, string>> }
) {
  const params = await context?.params;
  const characterId = params?.id;

  if (!characterId) {
    throw new ApiError("Character ID is required", 400);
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

  // Fetch images
  const { data: images, error } = await supabase
    .from("influencer_character_images")
    .select("*")
    .eq("character_id", characterId)
    .order("is_primary", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Error fetching character images:", error);
    throw new ApiError("Failed to fetch images", 500);
  }

  return NextResponse.json({
    images: images || [],
    total: images?.length || 0,
  });
}

/**
 * POST /api/characters/[id]/images
 * Generate a new image for a character using Fal.ai/Kie
 */
async function handlePost(
  request: AuthenticatedRequest,
  context?: { params?: Promise<Record<string, string>> }
) {
  const params = await context?.params;
  const characterId = params?.id;

  if (!characterId) {
    throw new ApiError("Character ID is required", 400);
  }

  const body = await validateBody(request, createCharacterImageSchema);

  const { supabase } = request;

  // Verify character belongs to user through influencer
  const { data: character, error: charError } = await supabase
    .from("influencer_characters")
    .select("id, name, influencer:influencers!inner(workspace_id)")
    .eq("id", characterId)
    .eq("influencer.workspace_id", request.workspaceId)
    .single();

  if (charError || !character) {
    throw new ApiError("Character not found", 404);
  }

  // Get user's API keys
  const userKeys = await getUserApiKeysFromDB(request.userId);
  const kieKeyResult = requireApiKey(userKeys, "kie", "Kie.ai");

  if (!kieKeyResult.valid) {
    throw new ApiError(kieKeyResult.error, 400);
  }

  // If this is being set as primary, unset other primary images
  if (body.isPrimary) {
    await supabase
      .from("influencer_character_images")
      .update({ is_primary: false })
      .eq("character_id", characterId);
  }

  // Map aspect ratio to API format
  const aspectRatioMap: Record<string, string> = {
    "1:1": "1:1",
    "9:16": "9:16",
    "16:9": "16:9",
    "4:5": "4:5",
    "3:4": "3:4",
  };

  const input: Record<string, string | string[]> = {
    prompt: body.prompt,
    aspect_ratio: aspectRatioMap[body.aspectRatio] || "9:16",
    resolution: body.resolution,
    output_format: "png",
  };

  const requestBody = {
    model: "nai-v3-banana-pro",
    input,
  };

  // Call Kie.ai API
  const response = await fetch(`${KIE_BASE_URL}/jobs/createTask`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${kieKeyResult.key}`,
    },
    body: JSON.stringify(requestBody),
  });

  const data = await response.json();

  if (data.code !== 200) {
    throw new ApiError(data.msg || "Failed to create image task", 400);
  }

  // Create the image record in pending state
  const { data: imageRecord, error: insertError } = await supabase
    .from("influencer_character_images")
    .insert({
      character_id: characterId,
      image_url: "", // Will be updated when generation completes
      image_type: body.imageType,
      is_primary: body.isPrimary,
      prompt: body.prompt,
      metadata: {
        taskId: data.data.taskId,
        status: "pending",
        aspectRatio: body.aspectRatio,
        resolution: body.resolution,
        model: "nai-v3-banana-pro",
        ...body.metadata,
      },
    })
    .select()
    .single();

  if (insertError) {
    console.error("Error creating image record:", insertError);
    throw new ApiError("Failed to create image record", 500);
  }

  return NextResponse.json({
    image: imageRecord,
    taskId: data.data.taskId,
    message: "Image generation started. Poll for status to get the final image URL.",
  }, { status: 202 });
}

/**
 * DELETE /api/characters/[id]/images
 * Delete all images for a character (bulk delete)
 */
async function handleDelete(
  request: AuthenticatedRequest,
  context?: { params?: Promise<Record<string, string>> }
) {
  const params = await context?.params;
  const characterId = params?.id;

  if (!characterId) {
    throw new ApiError("Character ID is required", 400);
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

  // Delete all images
  const { error } = await supabase
    .from("influencer_character_images")
    .delete()
    .eq("character_id", characterId);

  if (error) {
    console.error("Error deleting images:", error);
    throw new ApiError("Failed to delete images", 500);
  }

  return NextResponse.json({
    success: true,
    message: "All images deleted successfully",
  });
}

export const GET = protectedApi(handleGet, "default");
export const POST = protectedApi(handlePost, "imageGeneration");
export const DELETE = protectedApi(handleDelete, "default");
