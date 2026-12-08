'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Trophy,
  TrendingUp,
  TrendingDown,
  Copy,
  Zap,
  RefreshCw,
  ChevronRight,
  ChevronDown,
  BarChart3,
  Target,
  Layers,
  DollarSign,
  Eye,
  MousePointer,
  ShoppingCart,
  Check,
  Loader2,
  Plus,
  ArrowUpRight,
} from 'lucide-react';
import {
  getUserWinningAds,
  getAdIterations,
  createAdIteration,
  type UserWinningAd,
  type AdIteration,
} from '@/lib/supabase/skills-system';

// ============================================================================
// Types
// ============================================================================

interface WinnerDashboardProps {
  userId: string;
}

interface GeneratedIteration {
  id: string;
  type: 'hook' | 'visual' | 'format' | 'angle';
  content: string;
  rationale: string;
  expectedImpact: 'high' | 'medium' | 'low';
}

interface StatsOverview {
  totalAds: number;
  totalWinners: number;
  totalSpend: number;
  averageRoas: number;
  bestPerformingAd: UserWinningAd | null;
}

type IterationType = 'hook' | 'visual' | 'format' | 'angle';
type ViewTab = 'winners' | 'iterations';

// ============================================================================
// Mock Data for Development
// ============================================================================

const MOCK_WINNING_ADS: UserWinningAd[] = [
  {
    id: '1',
    user_id: 'user-1',
    generation_id: 'gen-1',
    hook_used: 'problem_agitation',
    angle_used: 'Problem-Focused',
    visual_style: 'ugc_testimonial',
    spend: 1250.00,
    impressions: 125000,
    clicks: 3750,
    conversions: 187,
    revenue: 9350.00,
    cpa: 6.68,
    roas: 7.48,
    is_winner: true,
    winner_threshold: 3.0,
    notes: 'Best performing ad this month',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: '2',
    user_id: 'user-1',
    generation_id: 'gen-2',
    hook_used: 'curiosity_gap',
    angle_used: 'Transformation',
    visual_style: 'lifestyle_aspirational',
    spend: 890.00,
    impressions: 89000,
    clicks: 2670,
    conversions: 107,
    revenue: 5350.00,
    cpa: 8.32,
    roas: 6.01,
    is_winner: true,
    winner_threshold: 3.0,
    notes: null,
    created_at: new Date(Date.now() - 86400000 * 3).toISOString(),
    updated_at: new Date(Date.now() - 86400000 * 3).toISOString(),
  },
  {
    id: '3',
    user_id: 'user-1',
    generation_id: 'gen-3',
    hook_used: 'social_proof',
    angle_used: 'Authority',
    visual_style: 'professional_demo',
    spend: 560.00,
    impressions: 56000,
    clicks: 1120,
    conversions: 45,
    revenue: 2250.00,
    cpa: 12.44,
    roas: 4.02,
    is_winner: true,
    winner_threshold: 3.0,
    notes: null,
    created_at: new Date(Date.now() - 86400000 * 7).toISOString(),
    updated_at: new Date(Date.now() - 86400000 * 7).toISOString(),
  },
];

// ============================================================================
// Utility Functions
// ============================================================================

function formatCurrency(value: number | null): string {
  if (value === null) return '-';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(value);
}

function formatNumber(value: number | null): string {
  if (value === null) return '-';
  return new Intl.NumberFormat('en-US').format(value);
}

function formatPercent(value: number | null): string {
  if (value === null) return '-';
  return `${value.toFixed(2)}%`;
}

function calculateCTR(clicks: number | null, impressions: number | null): number | null {
  if (clicks === null || impressions === null || impressions === 0) return null;
  return (clicks / impressions) * 100;
}

function generateIterations(
  ad: UserWinningAd,
  type: IterationType,
  count: number
): GeneratedIteration[] {
  const iterations: GeneratedIteration[] = [];

  const hookVariations = [
    { content: '"I used to struggle with this until..."', rationale: 'Personal story hooks create immediate emotional connection', expectedImpact: 'high' as const },
    { content: '"The #1 mistake people make with..."', rationale: 'Mistake-based hooks trigger loss aversion', expectedImpact: 'high' as const },
    { content: '"Here\'s what nobody tells you about..."', rationale: 'Insider knowledge positioning creates curiosity', expectedImpact: 'medium' as const },
    { content: '"Stop doing this if you want to..."', rationale: 'Direct command hooks grab attention', expectedImpact: 'medium' as const },
    { content: '"In just 30 days, I went from..."', rationale: 'Time-based transformation creates urgency', expectedImpact: 'high' as const },
  ];

  const visualVariations = [
    { content: 'Split-screen before/after reveal', rationale: 'Visual transformation proof is highly compelling', expectedImpact: 'high' as const },
    { content: 'POV-style unboxing sequence', rationale: 'POV creates immersive, authentic feel', expectedImpact: 'medium' as const },
    { content: 'Trending audio with text overlay', rationale: 'Leverages platform algorithm preferences', expectedImpact: 'medium' as const },
    { content: 'Green screen with product demo', rationale: 'Clean background keeps focus on product', expectedImpact: 'low' as const },
    { content: 'Day-in-the-life integration', rationale: 'Shows product in real context', expectedImpact: 'high' as const },
  ];

  const formatVariations = [
    { content: '15s version for Stories/Reels', rationale: 'Shorter formats have higher completion rates', expectedImpact: 'medium' as const },
    { content: '60s extended testimonial cut', rationale: 'Longer format for retargeting audiences', expectedImpact: 'medium' as const },
    { content: 'Square 1:1 for Feed placement', rationale: 'Optimized for feed algorithm', expectedImpact: 'low' as const },
    { content: 'Carousel with key benefits', rationale: 'Carousel increases engagement time', expectedImpact: 'high' as const },
    { content: 'Loop-optimized version', rationale: 'Loops increase watch time metrics', expectedImpact: 'medium' as const },
  ];

  const angleVariations = [
    { content: 'Cost-savings angle: "Save $X per month"', rationale: 'Financial benefit resonates in current economy', expectedImpact: 'high' as const },
    { content: 'Time-savings angle: "Get back 5 hours/week"', rationale: 'Time is premium currency for target demo', expectedImpact: 'high' as const },
    { content: 'Status angle: "Join 10,000+ professionals"', rationale: 'Social proof combined with aspiration', expectedImpact: 'medium' as const },
    { content: 'Fear-based: "Don\'t miss this opportunity"', rationale: 'FOMO drives quick action', expectedImpact: 'medium' as const },
    { content: 'Ease angle: "No experience needed"', rationale: 'Removes friction-based objections', expectedImpact: 'medium' as const },
  ];

  const variations = {
    hook: hookVariations,
    visual: visualVariations,
    format: formatVariations,
    angle: angleVariations,
  }[type];

  for (let i = 0; i < Math.min(count, variations.length); i++) {
    iterations.push({
      id: `iter-${type}-${i + 1}`,
      type,
      ...variations[i],
    });
  }

  return iterations;
}

// ============================================================================
// Subcomponents
// ============================================================================

interface StatsCardProps {
  label: string;
  value: string;
  icon: React.ReactNode;
  trend?: { value: number; isPositive: boolean };
  highlight?: boolean;
}

function StatsCard({ label, value, icon, trend, highlight }: StatsCardProps) {
  return (
    <div
      className={`p-4 rounded-xl border ${
        highlight
          ? 'bg-gradient-to-br from-amber-50 to-yellow-50 border-amber-200'
          : 'bg-white border-[rgba(34,42,53,0.06)]'
      }`}
    >
      <div className="flex items-center justify-between mb-2">
        <span className={`text-xs font-medium ${highlight ? 'text-amber-700' : 'text-[#6B7280]'}`}>
          {label}
        </span>
        <div className={highlight ? 'text-amber-600' : 'text-[#9CA3AF]'}>{icon}</div>
      </div>
      <p className={`text-2xl font-semibold ${highlight ? 'text-amber-900' : 'text-[#171717]'}`}>
        {value}
      </p>
      {trend && (
        <div className="flex items-center gap-1 mt-1">
          {trend.isPositive ? (
            <TrendingUp className="h-3 w-3 text-green-600" />
          ) : (
            <TrendingDown className="h-3 w-3 text-red-600" />
          )}
          <span
            className={`text-xs font-medium ${
              trend.isPositive ? 'text-green-600' : 'text-red-600'
            }`}
          >
            {trend.isPositive ? '+' : ''}
            {trend.value}%
          </span>
        </div>
      )}
    </div>
  );
}

interface WinnerCardProps {
  ad: UserWinningAd;
  isSelected: boolean;
  onSelect: () => void;
  onViewDetails: () => void;
  expanded: boolean;
}

function WinnerCard({ ad, isSelected, onSelect, onViewDetails, expanded }: WinnerCardProps) {
  const ctr = calculateCTR(ad.clicks, ad.impressions);

  return (
    <div
      className={`p-4 rounded-2xl border-2 transition-all ${
        isSelected
          ? 'border-[#C15F3C] bg-[#C15F3C]/5 shadow-sm'
          : 'border-[rgba(34,42,53,0.06)] bg-white hover:border-[rgba(34,42,53,0.12)]'
      }`}
    >
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className="p-1.5 bg-amber-100 rounded-lg">
            <Trophy className="h-4 w-4 text-amber-600" />
          </div>
          <div>
            <p className="text-sm font-medium text-[#171717] line-clamp-1">
              {ad.hook_used?.replace(/_/g, ' ') || 'Custom Hook'}
            </p>
            <p className="text-xs text-[#9CA3AF]">
              {new Date(ad.created_at).toLocaleDateString()}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <span className="px-2 py-0.5 bg-[#F3F4F6] rounded-full text-xs text-[#6B7280]">
            {ad.angle_used || 'N/A'}
          </span>
          <span className="px-2 py-0.5 bg-[#F3F4F6] rounded-full text-xs text-[#6B7280]">
            {ad.visual_style?.replace(/_/g, ' ') || 'N/A'}
          </span>
        </div>
      </div>

      {/* Performance Metrics */}
      <div className="grid grid-cols-3 gap-3 mb-3">
        <div className="text-center">
          <p className="text-xs text-[#9CA3AF]">CTR</p>
          <p className="text-sm font-semibold text-[#171717]">{formatPercent(ctr)}</p>
        </div>
        <div className="text-center">
          <p className="text-xs text-[#9CA3AF]">CPA</p>
          <p className="text-sm font-semibold text-[#171717]">{formatCurrency(ad.cpa)}</p>
        </div>
        <div className="text-center">
          <p className="text-xs text-[#9CA3AF]">ROAS</p>
          <p className="text-sm font-semibold text-green-600">{ad.roas?.toFixed(2)}x</p>
        </div>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-2">
        <button
          onClick={onSelect}
          className={`flex-1 px-3 py-2 rounded-xl text-sm font-medium transition-all ${
            isSelected
              ? 'bg-[#171717] text-white'
              : 'bg-[#FCFCFC] text-[#171717] hover:bg-[#F3F4F6]'
          }`}
        >
          <Layers className="h-3.5 w-3.5 inline mr-1.5" />
          Create Iterations
        </button>
        <button
          onClick={onViewDetails}
          className="p-2 rounded-xl bg-[#FCFCFC] text-[#6B7280] hover:text-[#171717] hover:bg-[#F3F4F6] transition-all"
        >
          <ChevronDown className={`h-4 w-4 transition-transform ${expanded ? 'rotate-180' : ''}`} />
        </button>
      </div>

      {/* Expanded Details */}
      {expanded && (
        <div className="mt-4 pt-4 border-t border-[rgba(34,42,53,0.06)]">
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <p className="text-[#9CA3AF] text-xs">Spend</p>
              <p className="font-medium text-[#171717]">{formatCurrency(ad.spend)}</p>
            </div>
            <div>
              <p className="text-[#9CA3AF] text-xs">Revenue</p>
              <p className="font-medium text-green-600">{formatCurrency(ad.revenue)}</p>
            </div>
            <div>
              <p className="text-[#9CA3AF] text-xs">Impressions</p>
              <p className="font-medium text-[#171717]">{formatNumber(ad.impressions)}</p>
            </div>
            <div>
              <p className="text-[#9CA3AF] text-xs">Clicks</p>
              <p className="font-medium text-[#171717]">{formatNumber(ad.clicks)}</p>
            </div>
            <div>
              <p className="text-[#9CA3AF] text-xs">Conversions</p>
              <p className="font-medium text-[#171717]">{formatNumber(ad.conversions)}</p>
            </div>
            <div>
              <p className="text-[#9CA3AF] text-xs">Winner Threshold</p>
              <p className="font-medium text-[#171717]">{ad.winner_threshold}x ROAS</p>
            </div>
          </div>
          {ad.notes && (
            <div className="mt-3 p-2 bg-[#FCFCFC] rounded-lg">
              <p className="text-xs text-[#6B7280]">{ad.notes}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

interface IterationCardProps {
  iteration: GeneratedIteration;
  onCopy: () => void;
  onUseInGenerator: () => void;
  copied: boolean;
}

function IterationCard({ iteration, onCopy, onUseInGenerator, copied }: IterationCardProps) {
  const impactColors = {
    high: 'bg-green-100 text-green-700',
    medium: 'bg-amber-100 text-amber-700',
    low: 'bg-gray-100 text-gray-700',
  };

  return (
    <div className="p-4 bg-white rounded-xl border border-[rgba(34,42,53,0.06)]">
      <div className="flex items-start justify-between mb-2">
        <span
          className={`px-2 py-0.5 rounded-full text-xs font-medium ${impactColors[iteration.expectedImpact]}`}
        >
          {iteration.expectedImpact} impact
        </span>
        <span className="text-xs text-[#9CA3AF] capitalize">{iteration.type}</span>
      </div>

      <p className="text-sm font-medium text-[#171717] mb-2">{iteration.content}</p>

      <p className="text-xs text-[#6B7280] mb-3">{iteration.rationale}</p>

      <div className="flex items-center gap-2">
        <button
          onClick={onCopy}
          className="flex-1 px-3 py-1.5 rounded-lg bg-[#FCFCFC] text-[#6B7280] hover:text-[#171717] hover:bg-[#F3F4F6] text-xs font-medium transition-all flex items-center justify-center gap-1"
        >
          {copied ? (
            <>
              <Check className="h-3 w-3" />
              Copied!
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" />
              Copy
            </>
          )}
        </button>
        <button
          onClick={onUseInGenerator}
          className="flex-1 px-3 py-1.5 rounded-lg bg-[#171717] text-white text-xs font-medium hover:bg-[#2a2a2a] transition-all flex items-center justify-center gap-1"
        >
          <Zap className="h-3 w-3" />
          Use in Generator
        </button>
      </div>
    </div>
  );
}

interface TestingProgressProps {
  currentPhase: number;
  phases: { name: string; description: string }[];
}

function TestingProgress({ currentPhase, phases }: TestingProgressProps) {
  return (
    <div className="p-4 bg-white rounded-2xl border border-[rgba(34,42,53,0.06)]">
      <h3 className="font-semibold text-[#171717] text-sm mb-4 flex items-center gap-2">
        <Target className="h-4 w-4 text-[#6B7280]" />
        Testing Progress
      </h3>

      {/* Progress Bar */}
      <div className="relative mb-4">
        <div className="h-2 bg-[#F3F4F6] rounded-full">
          <div
            className="h-2 bg-[#171717] rounded-full transition-all duration-300"
            style={{ width: `${((currentPhase + 1) / phases.length) * 100}%` }}
          />
        </div>
        <div className="flex justify-between mt-1">
          {phases.map((_, index) => (
            <div
              key={index}
              className={`w-3 h-3 rounded-full -mt-2.5 ${
                index <= currentPhase ? 'bg-[#171717]' : 'bg-[#EBEBEB]'
              }`}
            />
          ))}
        </div>
      </div>

      {/* Phases */}
      <div className="space-y-2">
        {phases.map((phase, index) => (
          <div
            key={index}
            className={`p-2 rounded-lg ${
              index === currentPhase
                ? 'bg-[#171717] text-white'
                : index < currentPhase
                ? 'bg-green-50 text-green-700'
                : 'bg-[#FCFCFC] text-[#6B7280]'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium">
                Week {index + 1}: {phase.name}
              </span>
              {index < currentPhase && <Check className="h-3 w-3" />}
              {index === currentPhase && <ArrowUpRight className="h-3 w-3" />}
            </div>
            {index === currentPhase && (
              <p className="text-xs mt-1 opacity-80">{phase.description}</p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

interface ComparisonTableProps {
  parentAd: UserWinningAd;
  iterations: { ad: UserWinningAd; type: string }[];
}

function ComparisonTable({ parentAd, iterations }: ComparisonTableProps) {
  const calculateChange = (parent: number | null, iteration: number | null): number | null => {
    if (parent === null || iteration === null || parent === 0) return null;
    return ((iteration - parent) / parent) * 100;
  };

  const getRecommendation = (roas: number | null): { label: string; color: string } => {
    if (roas === null) return { label: 'N/A', color: 'bg-gray-100 text-gray-600' };
    if (roas >= 5) return { label: 'Scale', color: 'bg-green-100 text-green-700' };
    if (roas >= 3) return { label: 'Test More', color: 'bg-amber-100 text-amber-700' };
    return { label: 'Pause', color: 'bg-red-100 text-red-700' };
  };

  const ChangeIndicator = ({ value }: { value: number | null }) => {
    if (value === null) return <span className="text-[#9CA3AF]">-</span>;
    const isPositive = value > 0;
    return (
      <span className={`flex items-center gap-0.5 ${isPositive ? 'text-green-600' : 'text-red-600'}`}>
        {isPositive ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
        {isPositive ? '+' : ''}
        {value.toFixed(1)}%
      </span>
    );
  };

  return (
    <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] overflow-hidden">
      <div className="p-4 border-b border-[rgba(34,42,53,0.06)]">
        <h3 className="font-semibold text-[#171717] text-sm flex items-center gap-2">
          <BarChart3 className="h-4 w-4 text-[#6B7280]" />
          Performance Comparison
        </h3>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-[#FCFCFC]">
              <th className="px-4 py-3 text-left text-xs font-medium text-[#6B7280]">Ad</th>
              <th className="px-4 py-3 text-right text-xs font-medium text-[#6B7280]">Spend</th>
              <th className="px-4 py-3 text-right text-xs font-medium text-[#6B7280]">Impr.</th>
              <th className="px-4 py-3 text-right text-xs font-medium text-[#6B7280]">Clicks</th>
              <th className="px-4 py-3 text-right text-xs font-medium text-[#6B7280]">Conv.</th>
              <th className="px-4 py-3 text-right text-xs font-medium text-[#6B7280]">Revenue</th>
              <th className="px-4 py-3 text-right text-xs font-medium text-[#6B7280]">ROAS</th>
              <th className="px-4 py-3 text-center text-xs font-medium text-[#6B7280]">Rec.</th>
            </tr>
          </thead>
          <tbody>
            {/* Parent Ad Row */}
            <tr className="border-b border-[rgba(34,42,53,0.06)] bg-amber-50/50">
              <td className="px-4 py-3">
                <div className="flex items-center gap-2">
                  <Trophy className="h-3.5 w-3.5 text-amber-600" />
                  <span className="font-medium text-[#171717]">Parent</span>
                </div>
              </td>
              <td className="px-4 py-3 text-right text-[#171717]">{formatCurrency(parentAd.spend)}</td>
              <td className="px-4 py-3 text-right text-[#171717]">{formatNumber(parentAd.impressions)}</td>
              <td className="px-4 py-3 text-right text-[#171717]">{formatNumber(parentAd.clicks)}</td>
              <td className="px-4 py-3 text-right text-[#171717]">{formatNumber(parentAd.conversions)}</td>
              <td className="px-4 py-3 text-right text-[#171717]">{formatCurrency(parentAd.revenue)}</td>
              <td className="px-4 py-3 text-right font-semibold text-green-600">{parentAd.roas?.toFixed(2)}x</td>
              <td className="px-4 py-3 text-center">
                <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${getRecommendation(parentAd.roas).color}`}>
                  {getRecommendation(parentAd.roas).label}
                </span>
              </td>
            </tr>

            {/* Iteration Rows */}
            {iterations.map((iter, index) => (
              <tr key={index} className="border-b border-[rgba(34,42,53,0.06)] hover:bg-[#FCFCFC]">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <Layers className="h-3.5 w-3.5 text-[#9CA3AF]" />
                    <span className="text-[#171717]">{iter.type}</span>
                  </div>
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="flex flex-col items-end">
                    <span className="text-[#171717]">{formatCurrency(iter.ad.spend)}</span>
                    <ChangeIndicator value={calculateChange(parentAd.spend, iter.ad.spend)} />
                  </div>
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="flex flex-col items-end">
                    <span className="text-[#171717]">{formatNumber(iter.ad.impressions)}</span>
                    <ChangeIndicator value={calculateChange(parentAd.impressions, iter.ad.impressions)} />
                  </div>
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="flex flex-col items-end">
                    <span className="text-[#171717]">{formatNumber(iter.ad.clicks)}</span>
                    <ChangeIndicator value={calculateChange(parentAd.clicks, iter.ad.clicks)} />
                  </div>
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="flex flex-col items-end">
                    <span className="text-[#171717]">{formatNumber(iter.ad.conversions)}</span>
                    <ChangeIndicator value={calculateChange(parentAd.conversions, iter.ad.conversions)} />
                  </div>
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="flex flex-col items-end">
                    <span className="text-[#171717]">{formatCurrency(iter.ad.revenue)}</span>
                    <ChangeIndicator value={calculateChange(parentAd.revenue, iter.ad.revenue)} />
                  </div>
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="flex flex-col items-end">
                    <span className="font-semibold text-green-600">{iter.ad.roas?.toFixed(2)}x</span>
                    <ChangeIndicator value={calculateChange(parentAd.roas, iter.ad.roas)} />
                  </div>
                </td>
                <td className="px-4 py-3 text-center">
                  <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${getRecommendation(iter.ad.roas).color}`}>
                    {getRecommendation(iter.ad.roas).label}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ============================================================================
// Main Component
// ============================================================================

export function WinnerDashboard({ userId }: WinnerDashboardProps) {
  // State
  const [loading, setLoading] = useState(true);
  const [winningAds, setWinningAds] = useState<UserWinningAd[]>([]);
  const [selectedAd, setSelectedAd] = useState<UserWinningAd | null>(null);
  const [expandedAdId, setExpandedAdId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ViewTab>('winners');

  // Iteration Generator State
  const [iterationType, setIterationType] = useState<IterationType>('hook');
  const [iterationCount, setIterationCount] = useState(3);
  const [generatedIterations, setGeneratedIterations] = useState<GeneratedIteration[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Stats
  const [stats, setStats] = useState<StatsOverview>({
    totalAds: 0,
    totalWinners: 0,
    totalSpend: 0,
    averageRoas: 0,
    bestPerformingAd: null,
  });

  // Testing phases
  const testingPhases = [
    { name: 'Angle Testing', description: 'Test 3-5 different angles with same hook' },
    { name: 'Hook Testing', description: 'Test 5+ hooks on winning angle' },
    { name: 'Visual Testing', description: 'Test visual variations' },
    { name: 'Format Testing', description: 'Test different formats and lengths' },
  ];
  const [currentPhase, setCurrentPhase] = useState(1);

  // Mock iterations for comparison table
  const mockIterations = selectedAd
    ? [
        {
          ad: {
            ...selectedAd,
            id: 'iter-1',
            spend: (selectedAd.spend || 0) * 0.8,
            impressions: Math.floor((selectedAd.impressions || 0) * 1.1),
            clicks: Math.floor((selectedAd.clicks || 0) * 1.15),
            conversions: Math.floor((selectedAd.conversions || 0) * 1.2),
            revenue: (selectedAd.revenue || 0) * 1.25,
            roas: ((selectedAd.roas || 0) * 1.3),
          },
          type: 'Hook Variation A',
        },
        {
          ad: {
            ...selectedAd,
            id: 'iter-2',
            spend: (selectedAd.spend || 0) * 0.9,
            impressions: Math.floor((selectedAd.impressions || 0) * 0.95),
            clicks: Math.floor((selectedAd.clicks || 0) * 0.9),
            conversions: Math.floor((selectedAd.conversions || 0) * 0.85),
            revenue: (selectedAd.revenue || 0) * 0.8,
            roas: ((selectedAd.roas || 0) * 0.75),
          },
          type: 'Hook Variation B',
        },
      ]
    : [];

  // Load data
  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      try {
        // For development, use mock data
        // In production, uncomment this:
        // const ads = await getUserWinningAds(userId, { is_winner: true });
        const ads = MOCK_WINNING_ADS;

        setWinningAds(ads);

        // Calculate stats
        const totalSpend = ads.reduce((sum, ad) => sum + (ad.spend || 0), 0);
        const totalRoas = ads.reduce((sum, ad) => sum + (ad.roas || 0), 0);
        const bestAd = ads.reduce((best, ad) =>
          (ad.roas || 0) > (best?.roas || 0) ? ad : best
        , ads[0] || null);

        setStats({
          totalAds: ads.length,
          totalWinners: ads.filter((a) => a.is_winner).length,
          totalSpend,
          averageRoas: ads.length > 0 ? totalRoas / ads.length : 0,
          bestPerformingAd: bestAd,
        });
      } catch (error) {
        console.error('Failed to load winning ads:', error);
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [userId]);

  // Handlers
  const handleGenerateIterations = useCallback(async () => {
    if (!selectedAd) return;

    setIsGenerating(true);
    try {
      // Simulate API call
      await new Promise((resolve) => setTimeout(resolve, 1000));
      const iterations = generateIterations(selectedAd, iterationType, iterationCount);
      setGeneratedIterations(iterations);
      setActiveTab('iterations');
    } catch (error) {
      console.error('Failed to generate iterations:', error);
    } finally {
      setIsGenerating(false);
    }
  }, [selectedAd, iterationType, iterationCount]);

  const handleCopyIteration = useCallback(async (iteration: GeneratedIteration) => {
    try {
      await navigator.clipboard.writeText(iteration.content);
      setCopiedId(iteration.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch (error) {
      console.error('Failed to copy:', error);
    }
  }, []);

  const handleUseInGenerator = useCallback((iteration: GeneratedIteration) => {
    // Navigate to Smart Ads with the iteration content pre-filled
    // For now, just log
    console.log('Use in generator:', iteration);
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-[#9CA3AF]" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Stats Overview */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <StatsCard
          label="Total Ads Tracked"
          value={formatNumber(stats.totalAds)}
          icon={<Layers className="h-4 w-4" />}
        />
        <StatsCard
          label="Winners"
          value={formatNumber(stats.totalWinners)}
          icon={<Trophy className="h-4 w-4" />}
          highlight
        />
        <StatsCard
          label="Total Spend"
          value={formatCurrency(stats.totalSpend)}
          icon={<DollarSign className="h-4 w-4" />}
        />
        <StatsCard
          label="Avg ROAS"
          value={`${stats.averageRoas.toFixed(2)}x`}
          icon={<TrendingUp className="h-4 w-4" />}
          trend={{ value: 12.5, isPositive: true }}
        />
        <StatsCard
          label="Best ROAS"
          value={`${stats.bestPerformingAd?.roas?.toFixed(2) || '0'}x`}
          icon={<BarChart3 className="h-4 w-4" />}
          highlight
        />
      </div>

      {/* Main Content Grid */}
      <div className="grid lg:grid-cols-3 gap-6">
        {/* Winners List */}
        <div className="lg:col-span-2 space-y-4">
          {/* Tabs */}
          <div className="flex items-center gap-2 p-1 bg-[#FCFCFC] rounded-xl w-fit">
            <button
              onClick={() => setActiveTab('winners')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                activeTab === 'winners'
                  ? 'bg-white text-[#171717] shadow-sm'
                  : 'text-[#6B7280] hover:text-[#171717]'
              }`}
            >
              <Trophy className="h-4 w-4 inline mr-1.5" />
              Winners ({stats.totalWinners})
            </button>
            <button
              onClick={() => setActiveTab('iterations')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                activeTab === 'iterations'
                  ? 'bg-white text-[#171717] shadow-sm'
                  : 'text-[#6B7280] hover:text-[#171717]'
              }`}
            >
              <Layers className="h-4 w-4 inline mr-1.5" />
              Iterations ({generatedIterations.length})
            </button>
          </div>

          {/* Winners Tab Content */}
          {activeTab === 'winners' && (
            <div className="space-y-4">
              {winningAds.length === 0 ? (
                <div className="text-center py-12 bg-white rounded-2xl border border-[rgba(34,42,53,0.06)]">
                  <Trophy className="h-12 w-12 mx-auto text-[#EBEBEB] mb-3" />
                  <p className="text-[#6B7280]">No winning ads yet</p>
                  <p className="text-sm text-[#9CA3AF] mt-1">
                    Mark your best performing ads as winners to start iterating
                  </p>
                </div>
              ) : (
                winningAds.map((ad) => (
                  <WinnerCard
                    key={ad.id}
                    ad={ad}
                    isSelected={selectedAd?.id === ad.id}
                    onSelect={() => setSelectedAd(ad)}
                    onViewDetails={() =>
                      setExpandedAdId(expandedAdId === ad.id ? null : ad.id)
                    }
                    expanded={expandedAdId === ad.id}
                  />
                ))
              )}
            </div>
          )}

          {/* Iterations Tab Content */}
          {activeTab === 'iterations' && (
            <div className="space-y-4">
              {generatedIterations.length === 0 ? (
                <div className="text-center py-12 bg-white rounded-2xl border border-[rgba(34,42,53,0.06)]">
                  <Layers className="h-12 w-12 mx-auto text-[#EBEBEB] mb-3" />
                  <p className="text-[#6B7280]">No iterations generated yet</p>
                  <p className="text-sm text-[#9CA3AF] mt-1">
                    Select a winning ad and generate iterations
                  </p>
                </div>
              ) : (
                <div className="grid md:grid-cols-2 gap-4">
                  {generatedIterations.map((iteration) => (
                    <IterationCard
                      key={iteration.id}
                      iteration={iteration}
                      onCopy={() => handleCopyIteration(iteration)}
                      onUseInGenerator={() => handleUseInGenerator(iteration)}
                      copied={copiedId === iteration.id}
                    />
                  ))}
                </div>
              )}

              {/* Performance Comparison */}
              {selectedAd && mockIterations.length > 0 && (
                <ComparisonTable parentAd={selectedAd} iterations={mockIterations} />
              )}
            </div>
          )}
        </div>

        {/* Sidebar - Iteration Generator & Testing Progress */}
        <div className="space-y-4">
          {/* Iteration Generator Panel */}
          <div className="bg-white rounded-2xl p-5 border border-[rgba(34,42,53,0.06)]">
            <h3 className="font-semibold text-[#171717] text-sm mb-4 flex items-center gap-2">
              <RefreshCw className="h-4 w-4 text-[#6B7280]" />
              Iteration Generator
            </h3>

            {selectedAd ? (
              <div className="space-y-4">
                <div className="p-3 bg-[#FCFCFC] rounded-xl">
                  <p className="text-xs text-[#9CA3AF] mb-1">Selected Ad</p>
                  <p className="text-sm font-medium text-[#171717]">
                    {selectedAd.hook_used?.replace(/_/g, ' ')} - {selectedAd.angle_used}
                  </p>
                  <p className="text-xs text-green-600 mt-1">{selectedAd.roas?.toFixed(2)}x ROAS</p>
                </div>

                {/* Iteration Type */}
                <div>
                  <label className="block text-xs font-medium text-[#6B7280] mb-2">
                    Iteration Type
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {(['hook', 'visual', 'format', 'angle'] as IterationType[]).map((type) => (
                      <button
                        key={type}
                        onClick={() => setIterationType(type)}
                        className={`px-3 py-2 rounded-lg text-xs font-medium transition-all capitalize ${
                          iterationType === type
                            ? 'bg-[#171717] text-white'
                            : 'bg-[#FCFCFC] text-[#6B7280] hover:bg-[#F3F4F6]'
                        }`}
                      >
                        {type}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Count */}
                <div>
                  <label className="block text-xs font-medium text-[#6B7280] mb-2">
                    Number of Iterations
                  </label>
                  <div className="flex items-center gap-2">
                    {[1, 3, 5, 10].map((count) => (
                      <button
                        key={count}
                        onClick={() => setIterationCount(count)}
                        className={`flex-1 px-3 py-2 rounded-lg text-xs font-medium transition-all ${
                          iterationCount === count
                            ? 'bg-[#171717] text-white'
                            : 'bg-[#FCFCFC] text-[#6B7280] hover:bg-[#F3F4F6]'
                        }`}
                      >
                        {count}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Generate Button */}
                <button
                  onClick={handleGenerateIterations}
                  disabled={isGenerating}
                  className="w-full px-4 py-3 bg-[#171717] hover:bg-[#2a2a2a] text-white font-medium rounded-xl transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {isGenerating ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Generating...
                    </>
                  ) : (
                    <>
                      <Zap className="h-4 w-4" />
                      Generate Iterations
                    </>
                  )}
                </button>
              </div>
            ) : (
              <div className="text-center py-6">
                <Plus className="h-8 w-8 mx-auto text-[#EBEBEB] mb-2" />
                <p className="text-sm text-[#6B7280]">Select a winning ad to create iterations</p>
              </div>
            )}
          </div>

          {/* Testing Progress */}
          <TestingProgress currentPhase={currentPhase} phases={testingPhases} />
        </div>
      </div>
    </div>
  );
}

export default WinnerDashboard;
