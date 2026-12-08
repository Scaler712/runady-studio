import { NextResponse } from "next/server";
import { protectedApi, validateBody, ApiError } from "@/lib/api-utils";
import { createNicheValidationSchema } from "@/lib/validations";
import { AuthenticatedRequest } from "@/lib/api-auth";

/**
 * GET /api/niche-validation
 * List all niche validations for the authenticated user
 */
async function handleGet(request: AuthenticatedRequest) {
  const { searchParams } = new URL(request.url);
  const influencerId = searchParams.get("influencerId");
  const verdict = searchParams.get("verdict");
  const limit = parseInt(searchParams.get("limit") || "50", 10);
  const offset = parseInt(searchParams.get("offset") || "0", 10);

  const { supabase } = request;

  let query = supabase
    .from("niche_validations")
    .select(
      `
      *,
      influencer:influencers(id, name, niche, handle)
    `,
      { count: "exact" }
    )
    .eq("workspace_id", request.workspaceId)
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);

  if (influencerId) {
    query = query.eq("influencer_id", influencerId);
  }

  if (verdict) {
    query = query.eq("verdict", verdict);
  }

  const { data, error, count } = await query;

  if (error) {
    console.error("Error fetching niche validations:", error);
    throw new ApiError("Failed to fetch niche validations", 500);
  }

  return NextResponse.json({
    validations: data || [],
    total: count || 0,
    limit,
    offset,
  });
}

/**
 * POST /api/niche-validation
 * Create a new niche validation (without running validation yet)
 */
async function handlePost(request: AuthenticatedRequest) {
  const body = await validateBody(request, createNicheValidationSchema);

  const { supabase } = request;

  // Verify the influencer exists and belongs to the user
  const { data: influencer, error: influencerError } = await supabase
    .from("influencers")
    .select("id, name")
    .eq("id", body.influencerId)
    .eq("workspace_id", request.workspaceId)
    .single();

  if (influencerError || !influencer) {
    throw new ApiError("Influencer not found", 404);
  }

  const { data, error } = await supabase
    .from("niche_validations")
    .insert({
      user_id: request.userId,
      workspace_id: request.workspaceId,
      influencer_id: body.influencerId,
      niche_idea: body.nicheIdea,
      target_audience: body.targetAudience,
      transformation_promise: body.transformationPromise,
      price_point: body.pricePoint,
      existing_audience: body.existingAudience || false,
      audience_size: body.audienceSize || 0,
      status: "pending",
    })
    .select(
      `
      *,
      influencer:influencers(id, name, niche, handle)
    `
    )
    .single();

  if (error) {
    console.error("Error creating niche validation:", error);
    throw new ApiError("Failed to create niche validation", 500);
  }

  return NextResponse.json({ validation: data }, { status: 201 });
}

export const GET = protectedApi(handleGet, "default");
export const POST = protectedApi(handlePost, "default");
