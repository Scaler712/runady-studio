"use client";

import { useFeatureGate } from "@/hooks/useFeatureGate";
import { FEATURE_LABELS, FEATURE_MIN_TIER, getTier } from "@/lib/tiers";
import type { FeatureFlag } from "@/lib/tiers";
import Link from "next/link";
import { Lock, Check } from "lucide-react";

const FEATURE_COPY: Partial<Record<FeatureFlag, { tagline: string; perks: string[] }>> = {
  workflows: {
    tagline: "Drag-and-drop pipelines that run your entire content production.",
    perks: ["37 node types", "Scheduled runs", "Batch generation", "Any model → any output"],
  },
  customCharacters: {
    tagline: "Custom AI characters with consistent identity across every video.",
    perks: ["Persistent faces & voices", "Character bible", "Multi-character roster", "Brand-safe personas"],
  },
  voiceCloning: {
    tagline: "Clone any voice from a sample. Use it everywhere.",
    perks: ["Instant cloning", "ElevenLabs & MiniMax", "Works in workflows", "Unlimited generations"],
  },
  researchScrapers: {
    tagline: "See what's converting in your niche before you create.",
    perks: ["Instagram & TikTok", "Meta Ad Library", "YouTube analysis", "Feed into workflows"],
  },
  mcpAccess: {
    tagline: "Control Runady from Claude Desktop with natural language.",
    perks: ["40+ tools", "Full API access", "Natural language", "Real-time status"],
  },
};

interface UpgradeGateProps {
  feature: FeatureFlag;
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

export function UpgradeGate({ feature, children, fallback }: UpgradeGateProps) {
  const { canAccess, tierId } = useFeatureGate();

  if (canAccess(feature)) {
    return <>{children}</>;
  }

  if (fallback) {
    return <>{fallback}</>;
  }

  const minTier = FEATURE_MIN_TIER[feature];
  const label = FEATURE_LABELS[feature];
  const tierConfig = getTier(minTier);
  const copy = FEATURE_COPY[feature];

  return (
    <div className="flex items-center justify-center" style={{ minHeight: 'calc(100vh - 120px)' }}>
      <div className="text-center max-w-[380px] px-6">
        {/* Subtle lock */}
        <div className="mx-auto w-12 h-12 rounded-full bg-[#F3F4F6] flex items-center justify-center mb-6">
          <Lock className="h-5 w-5 text-[#9CA3AF]" />
        </div>

        {/* Headline */}
        <h2 className="text-[20px] font-semibold text-[#171717] tracking-tight leading-snug">
          {label}
        </h2>

        <p className="text-[13px] text-[#9CA3AF] mt-2 leading-relaxed">
          {copy?.tagline || `Requires the ${tierConfig.name} plan.`}
        </p>

        {/* Perks — tight horizontal pills */}
        {copy?.perks && (
          <div className="flex flex-wrap justify-center gap-1.5 mt-5">
            {copy.perks.map((perk) => (
              <span
                key={perk}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F9FAFB] border border-[rgba(34,42,53,0.06)] text-[11px] text-[#6B7280]"
              >
                <Check className="h-3 w-3 text-[#C15F3C]" />
                {perk}
              </span>
            ))}
          </div>
        )}

        {/* CTA */}
        <Link
          href="/settings?tab=billing"
          className="mt-6 inline-flex items-center px-6 py-2.5 bg-[#171717] hover:bg-[#2a2a2a] text-white text-[13px] font-medium rounded-full transition-colors"
        >
          Upgrade to {tierConfig.name} — ${tierConfig.priceMonthly}/mo
        </Link>

        {tierId && tierId !== minTier && (
          <p className="text-[11px] text-[#D1D5DB] mt-3">
            You&apos;re on {tierId.charAt(0).toUpperCase() + tierId.slice(1)}
          </p>
        )}
      </div>
    </div>
  );
}
