import { NextResponse } from "next/server";
import { protectedApi, validateBody, ApiError } from "@/lib/api-utils";
import {
  createWinningAdSchema,
  updateWinningAdMetricsSchema,
  winningAdsQuerySchema,
} from "@/lib/validations";
import { AuthenticatedRequest } from "@/lib/api-auth";
import {
  getUserWinningAds,
  createUserWinningAd,
  updateUserWinningAd,
  markAdAsWinner,
  UserWinningAd,
} from "@/lib/supabase/skills-system";

/**
 * Calculate performance metrics from raw ad data
 */
function calculateMetrics(ad: UserWinningAd) {
  const ctr = ad.impressions && ad.impressions > 0
    ? (ad.clicks || 0) / ad.impressions
    : null;
  const cpa = ad.conversions && ad.conversions > 0
    ? (ad.spend || 0) / ad.conversions
    : null;
  const roas = ad.spend && ad.spend > 0
    ? (ad.revenue || 0) / ad.spend
    : null;

  return { ctr, cpa, roas };
}

/**
 * GET /api/winning-ads
 * List user's winning ads with optional filters
 * Query params: ?winner_only=true&angle=problem_focused&style=dark_mode_tech
 */
async function handleGet(request: AuthenticatedRequest) {
  const url = new URL(request.url);
  const params = Object.fromEntries(url.searchParams.entries());

  // Validate query params
  const parsed = winningAdsQuerySchema.safeParse(params);
  const filters = parsed.success ? parsed.data : {};

  const ads = await getUserWinningAds(request.workspaceId, {
    is_winner: filters.winner_only,
    angle_used: filters.angle,
    visual_style: filters.style,
  });

  // Calculate stats
  const winners = ads.filter(ad => ad.is_winner);
  const totalSpend = ads.reduce((sum, ad) => sum + (ad.spend || 0), 0);
  const totalRevenue = ads.reduce((sum, ad) => sum + (ad.revenue || 0), 0);
  const avgRoas = totalSpend > 0 ? totalRevenue / totalSpend : 0;

  // Find best performing ad by ROAS
  let bestPerforming: { id: string; roas: number } | null = null;
  for (const ad of ads) {
    const metrics = calculateMetrics(ad);
    if (metrics.roas !== null && (bestPerforming === null || metrics.roas > bestPerforming.roas)) {
      bestPerforming = { id: ad.id, roas: metrics.roas };
    }
  }

  return NextResponse.json({
    ads,
    stats: {
      totalAds: ads.length,
      winners: winners.length,
      totalSpend,
      avgRoas,
      bestPerforming,
    },
  });
}

/**
 * POST /api/winning-ads
 * Create/track a new ad
 */
async function handlePost(request: AuthenticatedRequest) {
  const body = await validateBody(request, createWinningAdSchema);

  // Calculate derived metrics (CTR is calculated client-side from clicks/impressions)
  const cpa = body.conversions && body.conversions > 0
    ? (body.spend || 0) / body.conversions
    : null;
  const roas = body.spend && body.spend > 0
    ? (body.revenue || 0) / body.spend
    : null;

  const newAd = await createUserWinningAd({
    user_id: request.userId,
    workspace_id: request.workspaceId,
    generation_id: body.generationId || null,
    hook_used: body.hookUsed,
    angle_used: body.angleUsed,
    visual_style: body.visualStyle,
    spend: body.spend ?? null,
    impressions: body.impressions ?? null,
    clicks: body.clicks ?? null,
    conversions: body.conversions ?? null,
    revenue: body.revenue ?? null,
    cpa,
    roas,
    is_winner: false,
    winner_threshold: 2.0, // Default ROAS threshold for winner status
    notes: body.notes ?? null,
  });

  return NextResponse.json({ ad: newAd }, { status: 201 });
}

/**
 * PATCH /api/winning-ads
 * Update ad metrics and optionally mark as winner
 */
async function handlePatch(request: AuthenticatedRequest) {
  const body = await validateBody(request, updateWinningAdMetricsSchema);

  // Verify the ad belongs to the user
  const userAds = await getUserWinningAds(request.workspaceId);
  const existingAd = userAds.find(ad => ad.id === body.adId);

  if (!existingAd) {
    throw new ApiError("Ad not found or access denied", 404);
  }

  // Merge existing metrics with updates (convert null to undefined for API compatibility)
  const mergedMetrics = {
    spend: body.metrics.spend ?? existingAd.spend ?? undefined,
    impressions: body.metrics.impressions ?? existingAd.impressions ?? undefined,
    clicks: body.metrics.clicks ?? existingAd.clicks ?? undefined,
    conversions: body.metrics.conversions ?? existingAd.conversions ?? undefined,
    revenue: body.metrics.revenue ?? existingAd.revenue ?? undefined,
  };

  // Calculate derived metrics
  const cpa = mergedMetrics.conversions && mergedMetrics.conversions > 0
    ? (mergedMetrics.spend || 0) / mergedMetrics.conversions
    : undefined;
  const roas = mergedMetrics.spend && mergedMetrics.spend > 0
    ? (mergedMetrics.revenue || 0) / mergedMetrics.spend
    : undefined;

  let updatedAd: UserWinningAd;

  if (body.markAsWinner) {
    updatedAd = await markAdAsWinner(body.adId, {
      ...mergedMetrics,
      cpa,
      roas,
    });
  } else {
    updatedAd = await updateUserWinningAd(body.adId, {
      ...mergedMetrics,
      cpa,
      roas,
    });
  }

  return NextResponse.json({
    ad: updatedAd,
    metrics: {
      ctr: mergedMetrics.impressions && mergedMetrics.impressions > 0
        ? (mergedMetrics.clicks || 0) / mergedMetrics.impressions
        : null,
      cpa,
      roas,
    },
  });
}

export const GET = protectedApi(handleGet, "default");
export const POST = protectedApi(handlePost, "default");
export const PATCH = protectedApi(handlePatch, "default");
