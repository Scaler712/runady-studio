import { NextResponse } from "next/server";
import { protectedApi, ApiError } from "@/lib/api-utils";
import { AuthenticatedRequest } from "@/lib/api-auth";

/**
 * GET /api/niche-validation/[id]
 * Get a single niche validation by ID
 */
async function handleGet(
  request: AuthenticatedRequest,
  context?: { params?: Promise<Record<string, string>> }
) {
  const params = await context?.params;
  const id = params?.id;

  if (!id) {
    throw new ApiError("Validation ID is required", 400);
  }

  const { supabase } = request;

  const { data, error } = await supabase
    .from("niche_validations")
    .select(
      `
      *,
      influencer:influencers(id, name, niche, handle, target_audience)
    `
    )
    .eq("id", id)
    .eq("workspace_id", request.workspaceId)
    .single();

  if (error) {
    if (error.code === "PGRST116") {
      throw new ApiError("Niche validation not found", 404);
    }
    console.error("Error fetching niche validation:", error);
    throw new ApiError("Failed to fetch niche validation", 500);
  }

  return NextResponse.json({ validation: data });
}

/**
 * DELETE /api/niche-validation/[id]
 * Delete a niche validation
 */
async function handleDelete(
  request: AuthenticatedRequest,
  context?: { params?: Promise<Record<string, string>> }
) {
  const params = await context?.params;
  const id = params?.id;

  if (!id) {
    throw new ApiError("Validation ID is required", 400);
  }

  const { supabase } = request;

  // First check if validation exists and belongs to user
  const { data: existing, error: fetchError } = await supabase
    .from("niche_validations")
    .select("id")
    .eq("id", id)
    .eq("workspace_id", request.workspaceId)
    .single();

  if (fetchError || !existing) {
    throw new ApiError("Niche validation not found", 404);
  }

  const { error } = await supabase
    .from("niche_validations")
    .delete()
    .eq("id", id)
    .eq("workspace_id", request.workspaceId);

  if (error) {
    console.error("Error deleting niche validation:", error);
    throw new ApiError("Failed to delete niche validation", 500);
  }

  return NextResponse.json({ success: true, message: "Niche validation deleted successfully" });
}

export const GET = protectedApi(handleGet, "default");
export const DELETE = protectedApi(handleDelete, "default");
