import { NextResponse } from "next/server";
import { protectedApi, validateBody, ApiError } from "@/lib/api-utils";
import { createInfluencerSchema } from "@/lib/validations";
import { AuthenticatedRequest } from "@/lib/api-auth";

/**
 * GET /api/influencers
 * List all influencers for the authenticated user
 */
async function handleGet(request: AuthenticatedRequest) {
  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status");
  const niche = searchParams.get("niche");
  const limit = parseInt(searchParams.get("limit") || "50", 10);
  const offset = parseInt(searchParams.get("offset") || "0", 10);

  const { supabase } = request;

  let query = supabase
    .from("influencers")
    .select("*", { count: "exact" })
    .eq("workspace_id", request.workspaceId)
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);

  if (status) {
    query = query.eq("status", status);
  }

  if (niche) {
    query = query.eq("niche", niche);
  }

  const { data, error, count } = await query;

  if (error) {
    console.error("Error fetching influencers:", error);
    throw new ApiError("Failed to fetch influencers", 500);
  }

  return NextResponse.json({
    influencers: data || [],
    total: count || 0,
    limit,
    offset,
  });
}

/**
 * POST /api/influencers
 * Create a new influencer
 */
async function handlePost(request: AuthenticatedRequest) {
  const body = await validateBody(request, createInfluencerSchema);

  const { supabase } = request;

  // Map request body to actual database columns
  const { data, error } = await supabase
    .from("influencers")
    .insert({
      user_id: request.userId,
      workspace_id: request.workspaceId,
      name: body.name,
      niche: body.niche,
      niche_category: body.subNiche,
      avatar_research: body.targetAudience ? { targetAudience: body.targetAudience } : null,
      niche_validation: body.monetizationModel ? {
        monetizationModel: body.monetizationModel,
        pricePoint: body.pricePoint
      } : null,
      status: body.status || "draft",
    })
    .select()
    .single();

  if (error) {
    console.error("Error creating influencer:", error);
    if (error.code === "23505") {
      throw new ApiError("An influencer with this handle already exists", 409);
    }
    throw new ApiError("Failed to create influencer", 500);
  }

  return NextResponse.json({ influencer: data }, { status: 201 });
}

export const GET = protectedApi(handleGet, "default");
export const POST = protectedApi(handlePost, "default");
