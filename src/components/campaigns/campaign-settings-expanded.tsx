'use client';

import { useState, useEffect } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Settings,
  Clock,
  Loader2,
  X,
  Plus,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type {
  CampaignWithDetails,
} from '@/lib/supabase/campaign-manager';
import { COMMON_TIMEZONES, DAY_LABELS } from '@/lib/workflows/schedule-types';

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

interface CampaignSettingsExpandedProps {
  campaignId: string;
  campaign: CampaignWithDetails;
  onRefresh: () => void;
}

// ---------------------------------------------------------------------------
// Platform options
// ---------------------------------------------------------------------------

const PLATFORM_OPTIONS = [
  'tiktok',
  'instagram',
  'youtube',
  'facebook',
  'twitter',
  'linkedin',
] as const;

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function CampaignSettingsExpanded({
  campaignId,
  campaign,
  onRefresh,
}: CampaignSettingsExpandedProps) {
  // -- expanded sections state --
  const [expandedSections, setExpandedSections] = useState({
    general: true,
    schedule: false,
  });

  // -- general settings form --
  const [settingsForm, setSettingsForm] = useState({
    daily_quota: campaign.daily_quota || 0,
    auto_approve_enabled: campaign.auto_approve_enabled || false,
    auto_approve_threshold: Number(campaign.auto_approve_threshold) || 7,
    niche: campaign.niche || '',
    target_platforms: campaign.target_platforms || ([] as string[]),
  });

  // -- schedule form --
  const [scheduleForm, setScheduleForm] = useState({
    schedule_timezone: campaign.schedule_timezone || 'America/New_York',
    schedule_times: campaign.schedule_times || ([] as string[]),
    schedule_days: campaign.schedule_days || ([1, 2, 3, 4, 5] as number[]),
  });

  // -- saving states --
  const [savingSettings, setSavingSettings] = useState(false);
  const [savingSchedule, setSavingSchedule] = useState(false);

  // -- sync form state when campaign prop changes --
  useEffect(() => {
    setSettingsForm({
      daily_quota: campaign.daily_quota || 0,
      auto_approve_enabled: campaign.auto_approve_enabled || false,
      auto_approve_threshold: Number(campaign.auto_approve_threshold) || 7,
      niche: campaign.niche || '',
      target_platforms: campaign.target_platforms || [],
    });
    setScheduleForm({
      schedule_timezone: campaign.schedule_timezone || 'America/New_York',
      schedule_times: campaign.schedule_times || [],
      schedule_days: campaign.schedule_days || [1, 2, 3, 4, 5],
    });
  }, [campaign]);

  // -- toggle section --
  function toggleSection(section: keyof typeof expandedSections) {
    setExpandedSections((prev) => ({ ...prev, [section]: !prev[section] }));
  }

  // -- toggle platform --
  function togglePlatform(platform: string) {
    setSettingsForm((prev) => {
      const platforms = prev.target_platforms.includes(platform)
        ? prev.target_platforms.filter((p) => p !== platform)
        : [...prev.target_platforms, platform];
      return { ...prev, target_platforms: platforms };
    });
  }

  // -- toggle day --
  function toggleDay(day: number) {
    setScheduleForm((prev) => {
      const days = prev.schedule_days.includes(day)
        ? prev.schedule_days.filter((d) => d !== day)
        : [...prev.schedule_days, day].sort((a, b) => a - b);
      return { ...prev, schedule_days: days };
    });
  }

  // -- add time slot --
  function addTimeSlot() {
    setScheduleForm((prev) => ({
      ...prev,
      schedule_times: [...prev.schedule_times, '09:00'],
    }));
  }

  // -- remove time slot --
  function removeTimeSlot(index: number) {
    setScheduleForm((prev) => ({
      ...prev,
      schedule_times: prev.schedule_times.filter((_, i) => i !== index),
    }));
  }

  // -- update time slot --
  function updateTimeSlot(index: number, value: string) {
    setScheduleForm((prev) => {
      const times = [...prev.schedule_times];
      times[index] = value;
      return { ...prev, schedule_times: times };
    });
  }

  // -- save general settings --
  async function saveSettings() {
    setSavingSettings(true);
    try {
      const res = await fetch(`/api/campaigns/${campaignId}/settings`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          daily_quota: settingsForm.daily_quota,
          auto_approve_enabled: settingsForm.auto_approve_enabled,
          auto_approve_threshold: settingsForm.auto_approve_threshold,
          niche: settingsForm.niche,
          target_platforms: settingsForm.target_platforms,
        }),
      });
      if (!res.ok) throw new Error('Failed to save settings');
      toast.success('Settings saved');
      onRefresh();
    } catch {
      toast.error('Failed to save settings');
    } finally {
      setSavingSettings(false);
    }
  }

  // -- save schedule --
  async function saveSchedule() {
    setSavingSchedule(true);
    try {
      const res = await fetch(`/api/campaigns/${campaignId}/settings`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          schedule_timezone: scheduleForm.schedule_timezone,
          schedule_times: scheduleForm.schedule_times,
          schedule_days: scheduleForm.schedule_days,
        }),
      });
      if (!res.ok) throw new Error('Failed to save schedule');
      toast.success('Schedule saved');
      onRefresh();
    } catch {
      toast.error('Failed to save schedule');
    } finally {
      setSavingSchedule(false);
    }
  }


  // -- section header renderer --
  function SectionHeader({
    icon: Icon,
    title,
    sectionKey,
  }: {
    icon: React.ElementType;
    title: string;
    sectionKey: keyof typeof expandedSections;
  }) {
    const isExpanded = expandedSections[sectionKey];
    return (
      <button
        type="button"
        onClick={() => toggleSection(sectionKey)}
        className="flex w-full items-center gap-3 px-5 py-4 text-left transition-colors hover:bg-[#F9FAFB]"
      >
        <Icon className="size-5 text-[#6B7280]" />
        <span className="flex-1 text-sm font-semibold text-[#171717]">
          {title}
        </span>
        {isExpanded ? (
          <ChevronDown className="size-4 text-[#9CA3AF]" />
        ) : (
          <ChevronRight className="size-4 text-[#9CA3AF]" />
        )}
      </button>
    );
  }

  return (
    <div className="space-y-4">
      {/* ----------------------------------------------------------------- */}
      {/* Section 1: General Settings                                       */}
      {/* ----------------------------------------------------------------- */}
      <div className="rounded-2xl border border-[rgba(34,42,53,0.06)] bg-white" style={{ boxShadow: 'var(--shadow-card)' }}>
        <SectionHeader
          icon={Settings}
          title="General Settings"
          sectionKey="general"
        />

        {expandedSections.general && (
          <div className="border-t border-[rgba(34,42,53,0.06)] px-5 py-5 space-y-6">
            {/* Two-column grid */}
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              {/* Daily Quota */}
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#6B7280]">
                  Daily Quota
                </label>
                <Input
                  type="number"
                  min={0}
                  max={50}
                  value={settingsForm.daily_quota}
                  onChange={(e) =>
                    setSettingsForm((prev) => ({
                      ...prev,
                      daily_quota: Number(e.target.value),
                    }))
                  }
                  className="rounded-xl border-[rgba(34,42,53,0.06)] bg-[#F9FAFB] text-[#171717] focus:border-[#171717]/30"
                />
                <p className="text-[11px] text-[#9CA3AF]">
                  Target scripts per day
                </p>
              </div>

              {/* Niche */}
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#6B7280]">
                  Niche
                </label>
                <Input
                  type="text"
                  placeholder="e.g. fitness, skincare"
                  value={settingsForm.niche}
                  onChange={(e) =>
                    setSettingsForm((prev) => ({
                      ...prev,
                      niche: e.target.value,
                    }))
                  }
                  className="rounded-xl border-[rgba(34,42,53,0.06)] bg-[#F9FAFB] text-[#171717] placeholder:text-[#9CA3AF] focus:border-[#171717]/30"
                />
              </div>
            </div>

            {/* Scripts are auto-approved — no manual approval step needed */}

            {/* Target Platforms */}
            <div className="space-y-2">
              <label className="text-xs font-medium text-[#6B7280]">
                Target Platforms
              </label>
              <div className="flex flex-wrap gap-2">
                {PLATFORM_OPTIONS.map((platform) => {
                  const selected =
                    settingsForm.target_platforms.includes(platform);
                  return (
                    <button
                      key={platform}
                      type="button"
                      onClick={() => togglePlatform(platform)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                        selected
                          ? 'bg-[#171717] text-white'
                          : 'border border-[rgba(34,42,53,0.06)] bg-[#F9FAFB] text-[#6B7280] hover:bg-[#F3F4F6]'
                      }`}
                    >
                      {platform}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Save */}
            <div className="flex justify-end">
              <Button
                onClick={saveSettings}
                disabled={savingSettings}
                className="rounded-xl bg-[#171717] text-white hover:bg-[#171717]/90"
              >
                {savingSettings && (
                  <Loader2 className="size-4 animate-spin" />
                )}
                Save Settings
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* ----------------------------------------------------------------- */}
      {/* Section 2: Schedule                                               */}
      {/* ----------------------------------------------------------------- */}
      <div className="rounded-2xl border border-[rgba(34,42,53,0.06)] bg-white" style={{ boxShadow: 'var(--shadow-card)' }}>
        <SectionHeader icon={Clock} title="Schedule" sectionKey="schedule" />

        {expandedSections.schedule && (
          <div className="border-t border-[rgba(34,42,53,0.06)] px-5 py-5 space-y-6">
            {/* Timezone */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#6B7280]">
                Timezone
              </label>
              <select
                value={scheduleForm.schedule_timezone}
                onChange={(e) =>
                  setScheduleForm((prev) => ({
                    ...prev,
                    schedule_timezone: e.target.value,
                  }))
                }
                className="h-9 w-full rounded-xl border border-[rgba(34,42,53,0.06)] bg-[#F9FAFB] px-3 text-sm text-[#171717] outline-none focus:border-[#171717]/30"
              >
                {COMMON_TIMEZONES.map((tz) => (
                  <option key={tz.value} value={tz.value}>
                    {tz.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Run Times */}
            <div className="space-y-2">
              <label className="text-xs font-medium text-[#6B7280]">
                Run Times
              </label>
              {scheduleForm.schedule_times.length === 0 && (
                <p className="text-xs text-[#9CA3AF]">
                  No run times configured yet.
                </p>
              )}
              <div className="space-y-2">
                {scheduleForm.schedule_times.map((time, index) => (
                  <div key={index} className="flex items-center gap-2">
                    <input
                      type="time"
                      value={time}
                      onChange={(e) => updateTimeSlot(index, e.target.value)}
                      className="h-9 rounded-xl border border-[rgba(34,42,53,0.06)] bg-[#F9FAFB] px-3 text-sm text-[#171717] outline-none focus:border-[#171717]/30"
                    />
                    <button
                      type="button"
                      onClick={() => removeTimeSlot(index)}
                      className="flex size-8 items-center justify-center rounded-lg text-[#9CA3AF] transition-colors hover:bg-[#F3F4F6] hover:text-[#6B7280]"
                    >
                      <X className="size-4" />
                    </button>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={addTimeSlot}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[rgba(34,42,53,0.06)] bg-[#F9FAFB] px-3 py-1.5 text-xs font-medium text-[#6B7280] transition-colors hover:bg-[#F3F4F6]"
              >
                <Plus className="size-3.5" />
                Add Time
              </button>
            </div>

            {/* Days of Week */}
            <div className="space-y-2">
              <label className="text-xs font-medium text-[#6B7280]">
                Days of Week
              </label>
              <div className="flex gap-1.5">
                {DAY_LABELS.map((label, index) => {
                  const selected = scheduleForm.schedule_days.includes(index);
                  return (
                    <button
                      key={label}
                      type="button"
                      onClick={() => toggleDay(index)}
                      className={`flex h-9 w-11 items-center justify-center rounded-lg text-xs font-medium transition-colors ${
                        selected
                          ? 'bg-[#171717] text-white'
                          : 'border border-[rgba(34,42,53,0.06)] bg-[#F9FAFB] text-[#6B7280] hover:bg-[#F3F4F6]'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Save */}
            <div className="flex justify-end">
              <Button
                onClick={saveSchedule}
                disabled={savingSchedule}
                className="rounded-xl bg-[#171717] text-white hover:bg-[#171717]/90"
              >
                {savingSchedule && (
                  <Loader2 className="size-4 animate-spin" />
                )}
                Save Schedule
              </Button>
            </div>
          </div>
        )}
      </div>

    </div>
  );
}
