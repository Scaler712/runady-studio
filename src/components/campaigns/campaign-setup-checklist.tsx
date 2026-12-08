'use client';

import { useMemo } from 'react';
import {
  CheckCircle2,
  Circle,
  Zap,
  Workflow,
  Settings,
} from 'lucide-react';
import type { CampaignWithDetails } from '@/lib/supabase/campaign-manager';

interface CampaignSetupChecklistProps {
  campaign: CampaignWithDetails;
  onNavigateTab: (tab: string) => void;
  hasWorkflows?: boolean;
}

interface ChecklistItem {
  label: string;
  description: string;
  complete: boolean;
  tab: string;
  disabled?: boolean;
}

export function CampaignSetupChecklist({
  campaign,
  onNavigateTab,
  hasWorkflows = false,
}: CampaignSetupChecklistProps) {
  const items: ChecklistItem[] = useMemo(
    () => [
      {
        label: 'Campaign Brief',
        description:
          'Set up your brand context, product details, and guidelines',
        complete: campaign.brief !== null,
        tab: 'brief',
      },
      {
        label: 'Schedule Configured',
        description: 'Set when automated content generation runs',
        complete: !!(
          campaign.schedule_times && campaign.schedule_times.length > 0
        ),
        tab: 'settings',
      },
      {
        label: 'Daily Quota Set',
        description: 'Define your daily content generation target',
        complete: !!(campaign.daily_quota && campaign.daily_quota > 0),
        tab: 'settings',
      },
      {
        label: 'Workflow Attached',
        description: 'Connect a production workflow to automate your pipeline',
        complete: hasWorkflows,
        tab: 'workflows',
      },
    ],
    [campaign]
  );

  const completedCount = items.filter((i) => i.complete).length;
  const totalCount = items.length;
  const allComplete = completedCount === totalCount;

  // SVG progress ring dimensions
  const size = 56;
  const strokeWidth = 5;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const progressOffset =
    circumference - (completedCount / totalCount) * circumference;

  return (
    <div className="space-y-4">
      {/* ------------------------------------------------------------------ */}
      {/* 1. Progress Header                                                  */}
      {/* ------------------------------------------------------------------ */}
      <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-5" style={{ boxShadow: 'var(--shadow-card)' }}>
        <div className="flex items-center gap-4">
          {/* Circular progress ring */}
          <div className="relative flex-shrink-0">
            <svg
              width={size}
              height={size}
              className="-rotate-90"
              viewBox={`0 0 ${size} ${size}`}
            >
              {/* Background track */}
              <circle
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke="#F3F4F6"
                strokeWidth={strokeWidth}
              />
              {/* Progress arc */}
              <circle
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke="#171717"
                strokeWidth={strokeWidth}
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={progressOffset}
                className="transition-all duration-500"
              />
            </svg>
            <span className="absolute inset-0 flex items-center justify-center text-sm font-semibold text-[#171717]">
              {completedCount}/{totalCount}
            </span>
          </div>

          {/* Title / subtitle */}
          <div className="flex-1 min-w-0">
            <h3 className="text-sm font-semibold text-[#171717]">
              Campaign Setup
            </h3>
            <p className="text-xs text-[#6B7280] mt-0.5">
              {completedCount} of {totalCount} steps completed
            </p>
          </div>

          {/* All-set badge */}
          {allComplete && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#F3F4F6] text-[#374151] text-xs font-medium rounded-full">
              <CheckCircle2 className="h-3 w-3" />
              All set!
            </span>
          )}
        </div>
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* 2. Checklist Items                                                  */}
      {/* ------------------------------------------------------------------ */}
      <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] overflow-hidden" style={{ boxShadow: 'var(--shadow-card)' }}>
        {items.map((item, idx) => (
          <div
            key={item.label}
            className={`flex items-center gap-3 px-5 py-3.5 ${
              idx < items.length - 1 ? 'border-b border-[rgba(34,42,53,0.04)]' : ''
            } ${item.disabled ? 'opacity-50' : ''}`}
          >
            {/* Status icon */}
            {item.complete ? (
              <CheckCircle2 className="h-5 w-5 text-[#374151] flex-shrink-0" />
            ) : (
              <Circle className="h-5 w-5 text-[#D1D5DB] flex-shrink-0" />
            )}

            {/* Label + description */}
            <div className="flex-1 min-w-0">
              <span
                className={`text-sm font-medium ${
                  item.complete ? 'text-[#171717]' : 'text-[#6B7280]'
                }`}
              >
                {item.label}
              </span>
              <p className="text-xs text-[#9CA3AF] mt-0.5 truncate">
                {item.description}
              </p>
            </div>

            {/* Action */}
            {item.complete ? (
              <button
                onClick={() => onNavigateTab(item.tab)}
                className="text-xs font-medium text-[#6B7280] hover:text-[#171717] transition-colors"
              >
                View
              </button>
            ) : (
              <button
                onClick={() => onNavigateTab(item.tab)}
                disabled={item.disabled}
                className="px-3 py-1.5 bg-[#171717] text-white text-xs font-medium rounded-xl hover:bg-[#171717]/90 transition-colors disabled:bg-[#D1D5DB] disabled:cursor-not-allowed"
              >
                Configure
              </button>
            )}
          </div>
        ))}
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* 3. Today's Activity Card                                            */}
      {/* ------------------------------------------------------------------ */}
      <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-5" style={{ boxShadow: 'var(--shadow-card)' }}>
        <h3 className="text-sm font-semibold text-[#171717] mb-4">
          Today&apos;s Activity
        </h3>
        <div className="grid grid-cols-4 gap-4">
          {[
            {
              value: campaign.todayStats?.scripts_generated ?? 0,
              label: 'Generated',
            },
            {
              value: campaign.todayStats?.scripts_approved ?? 0,
              label: 'Approved',
            },
            {
              value: campaign.todayStats?.productions_completed ?? 0,
              label: 'Produced',
            },
            {
              value: campaign.todayStats?.videos_posted ?? 0,
              label: 'Posted',
            },
          ].map((stat) => (
            <div key={stat.label} className="text-center">
              <div className="text-lg font-semibold text-[#171717]">
                {stat.value}
              </div>
              <div className="text-[11px] text-[#9CA3AF]">{stat.label}</div>
            </div>
          ))}
        </div>
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* 4. Quick Actions                                                    */}
      {/* ------------------------------------------------------------------ */}
      <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-5" style={{ boxShadow: 'var(--shadow-card)' }}>
        <h3 className="text-sm font-semibold text-[#171717] mb-4">
          Quick Actions
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {/* Generate Scripts */}
          <button
            onClick={() => onNavigateTab('content')}
            className="flex items-center gap-3 p-4 bg-[#F9FAFB] rounded-xl hover:bg-[#F3F4F6] transition-colors text-left"
          >
            <div className="p-2 bg-[#C15F3C]/10 rounded-lg">
              <Zap className="h-4 w-4 text-[#C15F3C]" />
            </div>
            <div>
              <div className="text-sm font-medium text-[#171717]">
                Generate Scripts
              </div>
              <div className="text-[11px] text-[#9CA3AF]">
                AI-powered bulk generation
              </div>
            </div>
          </button>

          {/* Manage Workflows */}
          <button
            onClick={() => onNavigateTab('workflows')}
            className="flex items-center gap-3 p-4 bg-[#F9FAFB] rounded-xl hover:bg-[#F3F4F6] transition-colors text-left"
          >
            <div className="p-2 bg-[#F3F4F6] rounded-lg">
              <Workflow className="h-4 w-4 text-[#374151]" />
            </div>
            <div>
              <div className="text-sm font-medium text-[#171717]">
                Manage Workflows
              </div>
              <div className="text-[11px] text-[#9CA3AF]">
                Attach production pipelines
              </div>
            </div>
          </button>

          {/* Campaign Settings */}
          <button
            onClick={() => onNavigateTab('settings')}
            className="flex items-center gap-3 p-4 bg-[#F9FAFB] rounded-xl hover:bg-[#F3F4F6] transition-colors text-left"
          >
            <div className="p-2 bg-[#F3F4F6] rounded-lg">
              <Settings className="h-4 w-4 text-[#374151]" />
            </div>
            <div>
              <div className="text-sm font-medium text-[#171717]">
                Campaign Settings
              </div>
              <div className="text-[11px] text-[#9CA3AF]">
                Quota, auto-approve, platforms
              </div>
            </div>
          </button>
        </div>
      </div>
    </div>
  );
}
