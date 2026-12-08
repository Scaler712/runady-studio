/* ─── Server-side feature gating ────────────────────────── */

import { SupabaseClient } from "@supabase/supabase-js";
import { getTier, tierHasFeature, FEATURE_LABELS, FEATURE_MIN_TIER } from "./tiers";
import type { FeatureFlag, TierId } from "./tiers";

interface FeatureAccessResult {
  allowed: boolean;
  tier: TierId;
  upgradeMessage?: string;
}

interface DailyLimitResult {
  allowed: boolean;
  remaining: number;
  limit: number;
}

interface BatchLimitResult {
  allowed: boolean;
  limit: number;
}

/**
 * Check if a workspace has access to a specific feature.
 * Reads the `plan` column from the `teams` table.
 */
export async function checkFeatureAccess(
  supabase: SupabaseClient,
  workspaceId: string,
  feature: FeatureFlag
): Promise<FeatureAccessResult> {
  const { data } = await supabase
    .from("teams")
    .select("plan")
    .eq("id", workspaceId)
    .single();

  const tierId = (data?.plan as TierId) || "free";
  const allowed = tierHasFeature(tierId, feature);

  if (!allowed) {
    const minTier = FEATURE_MIN_TIER[feature];
    const label = FEATURE_LABELS[feature];
    return {
      allowed: false,
      tier: tierId,
      upgradeMessage: `${label} requires the ${minTier.charAt(0).toUpperCase() + minTier.slice(1)} plan or higher. Upgrade in Settings → Billing.`,
    };
  }

  return { allowed: true, tier: tierId };
}

/**
 * Check daily generation limits for free tier users.
 * Uses the `daily_generation_counts` table.
 */
export async function checkDailyLimit(
  supabase: SupabaseClient,
  workspaceId: string,
  type: "video" | "image"
): Promise<DailyLimitResult> {
  // Get workspace tier
  const { data: team } = await supabase
    .from("teams")
    .select("plan")
    .eq("id", workspaceId)
    .single();

  const tier = getTier(team?.plan);
  const limit = type === "video" ? tier.videoGensPerDay : tier.imageGensPerDay;

  // 0 = unlimited
  if (limit === 0) {
    return { allowed: true, remaining: Infinity, limit: 0 };
  }

  // Get today's count
  const today = new Date().toISOString().split("T")[0];
  const countColumn = type === "video" ? "video_count" : "image_count";

  const { data: countRow } = await supabase
    .from("daily_generation_counts")
    .select("video_count, image_count")
    .eq("workspace_id", workspaceId)
    .eq("date", today)
    .single();

  const row = countRow as Record<string, number> | null;
  const currentCount = row?.[countColumn] ?? 0;
  const remaining = Math.max(0, limit - currentCount);

  return {
    allowed: remaining > 0,
    remaining,
    limit,
  };
}

/**
 * Increment the daily generation count. Call after successful generation.
 */
export async function incrementDailyCount(
  supabase: SupabaseClient,
  workspaceId: string,
  type: "video" | "image"
): Promise<void> {
  const today = new Date().toISOString().split("T")[0];
  const countColumn = type === "video" ? "video_count" : "image_count";

  // Upsert: increment existing row or insert new one
  const { data: existing } = await supabase
    .from("daily_generation_counts")
    .select("id, video_count, image_count")
    .eq("workspace_id", workspaceId)
    .eq("date", today)
    .single();

  const row = existing as Record<string, unknown> | null;

  if (row) {
    await supabase
      .from("daily_generation_counts")
      .update({ [countColumn]: ((row[countColumn] as number) ?? 0) + 1 })
      .eq("id", row.id as string);
  } else {
    await supabase
      .from("daily_generation_counts")
      .insert({
        workspace_id: workspaceId,
        date: today,
        [countColumn]: 1,
      });
  }
}

/**
 * Check if the requested batch size is within the tier's limit.
 */
export function checkBatchLimit(
  tierId: string | null | undefined,
  requestedSize: number
): BatchLimitResult {
  const tier = getTier(tierId);
  return {
    allowed: requestedSize <= tier.batchSize,
    limit: tier.batchSize,
  };
}
