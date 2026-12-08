import { NextResponse } from "next/server";
import { protectedApi, validateBody, ApiError } from "@/lib/api-utils";
import { createCharacterSchema } from "@/lib/validations";
import { AuthenticatedRequest } from "@/lib/api-auth";

/**
 * GET /api/characters
 * List all characters for the authenticated user
 * Query params: influencer_id, status, limit, offset
 */
async function handleGet(request: AuthenticatedRequest) {
  const { searchParams } = new URL(request.url);
  const influencerId = searchParams.get("influencer_id");
  const status = searchParams.get("status");
  const limit = parseInt(searchParams.get("limit") || "50", 10);
  const offset = parseInt(searchParams.get("offset") || "0", 10);

  const { supabase } = request;

  // First get user's influencer IDs to filter characters
  const { data: userInfluencers } = await supabase
    .from("influencers")
    .select("id")
    .eq("workspace_id", request.workspaceId);

  const influencerIds = userInfluencers?.map((i: { id: string }) => i.id) || [];

  if (influencerIds.length === 0) {
    return NextResponse.json({
      characters: [],
      total: 0,
      limit,
      offset,
    });
  }

  let query = supabase
    .from("influencer_characters")
    .select(`
      *,
      influencer:influencers(id, name, niche),
      images:influencer_character_images(id, image_url, image_type, is_primary, created_at)
    `, { count: "exact" })
    .in("influencer_id", influencerIds)
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);

  if (influencerId) {
    query = query.eq("influencer_id", influencerId);
  }

  if (status) {
    query = query.eq("status", status);
  }

  const { data, error, count } = await query;

  if (error) {
    console.error("Error fetching characters:", error);
    throw new ApiError("Failed to fetch characters", 500);
  }

  return NextResponse.json({
    characters: data || [],
    total: count || 0,
    limit,
    offset,
  });
}

/**
 * POST /api/characters
 * Create a new character
 */
async function handlePost(request: AuthenticatedRequest) {
  const body = await validateBody(request, createCharacterSchema);

  const { supabase } = request;

  // Verify the influencer belongs to the user
  const { data: influencer, error: influencerError } = await supabase
    .from("influencers")
    .select("id, name")
    .eq("id", body.influencerId)
    .eq("workspace_id", request.workspaceId)
    .single();

  if (influencerError || !influencer) {
    throw new ApiError("Influencer not found or access denied", 404);
  }

  // Map the flat appearance schema to database columns
  const demographics = body.appearance ? {
    age: body.appearance.ageRange,
    gender: body.appearance.gender,
    ethnicity: body.appearance.ethnicity,
  } : {};

  const physicalAppearance = body.appearance ? {
    bodyType: body.appearance.bodyType,
    hairColor: body.appearance.hairColor,
    hairStyle: body.appearance.hairStyle,
    eyeColor: body.appearance.eyeColor,
    skinTone: body.appearance.skinTone,
    facialFeatures: body.appearance.facialFeatures,
    distinguishingFeatures: body.appearance.distinguishingFeatures,
  } : {};

  const style = body.appearance ? {
    aesthetic: body.appearance.styleAesthetic,
    clothing: body.appearance.clothingStyle,
    accessories: body.appearance.accessories,
  } : {};

  const { data, error } = await supabase
    .from("influencer_characters")
    .insert({
      influencer_id: body.influencerId,
      name: body.name,
      concept: body.conceptName,
      demographics,
      physical_appearance: physicalAppearance,
      style,
      settings: body.setting || {},
      energy_presence: body.personality || {},
      authority_signals: body.authoritySignals?.expertiseAreas || [],
      character_bible: body.characterBible,
      is_active: body.status === "active",
    })
    .select(`
      *,
      influencer:influencers(id, name, niche)
    `)
    .single();

  if (error) {
    console.error("Error creating character:", error);
    throw new ApiError("Failed to create character", 500);
  }

  return NextResponse.json({ character: data }, { status: 201 });
}

export const GET = protectedApi(handleGet, "default");
export const POST = protectedApi(handlePost, "default");
