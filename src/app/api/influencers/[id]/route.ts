import { NextResponse } from "next/server";
import { protectedApi, validateBody, ApiError } from "@/lib/api-utils";
import { updateInfluencerSchema } from "@/lib/validations";
import { AuthenticatedRequest } from "@/lib/api-auth";

/**
 * GET /api/influencers/[id]
 * Get a single influencer by ID
 */
async function handleGet(
  request: AuthenticatedRequest,
  context?: { params?: Promise<Record<string, string>> }
) {
  const params = await context?.params;
  const id = params?.id;

  if (!id) {
    throw new ApiError("Influencer ID is required", 400);
  }

  const { supabase } = request;

  const { data, error } = await supabase
    .from("influencers")
    .select("*")
    .eq("id", id)
    .eq("workspace_id", request.workspaceId)
    .single();

  if (error) {
    if (error.code === "PGRST116") {
      throw new ApiError("Influencer not found", 404);
    }
    console.error("Error fetching influencer:", error);
    throw new ApiError("Failed to fetch influencer", 500);
  }

  return NextResponse.json({ influencer: data });
}

/**
 * PATCH /api/influencers/[id]
 * Update an influencer
 */
async function handlePatch(
  request: AuthenticatedRequest,
  context?: { params?: Promise<Record<string, string>> }
) {
  const params = await context?.params;
  const id = params?.id;

  if (!id) {
    throw new ApiError("Influencer ID is required", 400);
  }

  const body = await validateBody(request, updateInfluencerSchema);

  const { supabase } = request;

  // Build update object matching actual database schema
  const updateData: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (body.name !== undefined) updateData.name = body.name;
  if (body.niche !== undefined) updateData.niche = body.niche;
  if (body.subNiche !== undefined) updateData.niche_category = body.subNiche;
  if (body.status !== undefined) updateData.status = body.status;

  // Store additional fields in JSONB columns
  if (body.targetAudience !== undefined) {
    updateData.avatar_research = { targetAudience: body.targetAudience };
  }
  if (body.monetizationModel !== undefined || body.pricePoint !== undefined) {
    updateData.niche_validation = {
      monetizationModel: body.monetizationModel,
      pricePoint: body.pricePoint
    };
  }

  const { data, error } = await supabase
    .from("influencers")
    .update(updateData)
    .eq("id", id)
    .eq("workspace_id", request.workspaceId)
    .select()
    .single();

  if (error) {
    if (error.code === "PGRST116") {
      throw new ApiError("Influencer not found", 404);
    }
    console.error("Error updating influencer:", error);
    throw new ApiError("Failed to update influencer", 500);
  }

  return NextResponse.json({ influencer: data });
}

/**
 * DELETE /api/influencers/[id]
 * Delete an influencer
 */
async function handleDelete(
  request: AuthenticatedRequest,
  context?: { params?: Promise<Record<string, string>> }
) {
  const params = await context?.params;
  const id = params?.id;

  if (!id) {
    throw new ApiError("Influencer ID is required", 400);
  }

  const { supabase } = request;

  // First check if influencer exists and belongs to user
  const { data: existing, error: fetchError } = await supabase
    .from("influencers")
    .select("id")
    .eq("id", id)
    .eq("workspace_id", request.workspaceId)
    .single();

  if (fetchError || !existing) {
    throw new ApiError("Influencer not found", 404);
  }

  const { error } = await supabase
    .from("influencers")
    .delete()
    .eq("id", id)
    .eq("workspace_id", request.workspaceId);

  if (error) {
    console.error("Error deleting influencer:", error);
    throw new ApiError("Failed to delete influencer", 500);
  }

  return NextResponse.json({ success: true, message: "Influencer deleted successfully" });
}

export const GET = protectedApi(handleGet, "default");
export const PATCH = protectedApi(handlePatch, "default");
export const DELETE = protectedApi(handleDelete, "default");
