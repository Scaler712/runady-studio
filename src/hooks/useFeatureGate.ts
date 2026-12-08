"use client";

import { useMemo } from "react";
import { useWorkspace } from "@/context/workspace-context";
import { getTier, tierHasFeature } from "@/lib/tiers";
import type { FeatureFlag, TierId } from "@/lib/tiers";

export function useFeatureGate() {
  const { workspace } = useWorkspace();

  const tier = useMemo(
    () => getTier(workspace?.plan as TierId | undefined),
    [workspace?.plan]
  );

  const canAccess = useMemo(
    () => (feature: FeatureFlag) => tierHasFeature(workspace?.plan as TierId | undefined, feature),
    [workspace?.plan]
  );

  const getBatchLimit = useMemo(() => () => tier.batchSize, [tier]);
  const getCampaignLimit = useMemo(() => () => tier.campaigns, [tier]);
  const getSeatLimit = useMemo(() => () => tier.seats, [tier]);
  const isWatermarked = useMemo(() => tier.watermarked, [tier]);

  return {
    tier,
    tierId: tier.id,
    canAccess,
    getBatchLimit,
    getCampaignLimit,
    getSeatLimit,
    isWatermarked,
  };
}
