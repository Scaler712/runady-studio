'use client';

import { useState, useEffect, useCallback } from 'react';
import { useWorkflowStore } from '@/lib/workflows/store';
import { useAuth } from '@/hooks/useAuth';
import type { RunnerNodeConfig } from '@/lib/workflows/types';
import type { WorkflowSchedule, ScheduleFrequency } from '@/lib/workflows/schedule-types';
import { COMMON_TIMEZONES, DAY_LABELS } from '@/lib/workflows/schedule-types';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Slider } from '@/components/ui/slider';
import { toast } from 'sonner';
import { Clock, Plus, X, AlertCircle, CheckCircle2 } from 'lucide-react';

// ---------------------------------------------------------------------------
// Schedule Config Section (sub-component)
// ---------------------------------------------------------------------------

function ScheduleConfig({ workflowId }: { workflowId: string | null }) {
  const { user } = useAuth();
  const [schedule, setSchedule] = useState<WorkflowSchedule | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Local state for form (before saving)
  const [frequency, setFrequency] = useState<ScheduleFrequency>('daily');
  const [runTimes, setRunTimes] = useState<string[]>(['09:00']);
  const [daysOfWeek, setDaysOfWeek] = useState<number[]>([1, 2, 3, 4, 5]);
  const [intervalMinutes, setIntervalMinutes] = useState(60);
  const [timezone, setTimezone] = useState('America/New_York');
  const [maxRunsPerDay, setMaxRunsPerDay] = useState(10);
  const [maxConsecutiveFailures, setMaxConsecutiveFailures] = useState(3);
  const [isActive, setIsActive] = useState(false);

  // Load existing schedule
  const loadSchedule = useCallback(async () => {
    if (!workflowId) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/workflows/schedules?workflowId=${workflowId}`);
      const data = await res.json();
      if (data.schedule) {
        const s = data.schedule as WorkflowSchedule;
        setSchedule(s);
        setFrequency(s.frequency as ScheduleFrequency);
        setRunTimes(s.run_times || ['09:00']);
        setDaysOfWeek(s.days_of_week || [1, 2, 3, 4, 5]);
        setIntervalMinutes(s.interval_minutes || 60);
        setTimezone(s.timezone || 'America/New_York');
        setMaxRunsPerDay(s.max_runs_per_day || 10);
        setMaxConsecutiveFailures(s.max_consecutive_failures || 3);
        setIsActive(s.is_active);
      }
    } catch (err) {
      console.error('Error loading schedule:', err);
    } finally {
      setLoading(false);
    }
  }, [workflowId]);

  useEffect(() => {
    loadSchedule();
  }, [loadSchedule]);

  // Save schedule
  const saveSchedule = useCallback(async (activate?: boolean) => {
    if (!workflowId || !user?.id) {
      toast.error('Save the workflow first before configuring a schedule');
      return;
    }

    setSaving(true);
    try {
      const active = activate !== undefined ? activate : isActive;

      const res = await fetch('/api/workflows/schedules', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workflowId,
          isActive: active,
          frequency,
          runTimes,
          daysOfWeek,
          intervalMinutes,
          timezone,
          maxRunsPerDay,
          maxConsecutiveFailures,
        }),
      });

      const data = await res.json();
      if (data.schedule) {
        setSchedule(data.schedule);
        setIsActive(data.schedule.is_active);
        toast.success(active ? 'Schedule activated' : 'Schedule saved');
        // Notify the Runner node on the canvas to re-fetch status
        window.dispatchEvent(new CustomEvent('schedule-updated'));
      } else {
        toast.error(data.error || 'Failed to save schedule');
      }
    } catch (err) {
      console.error('Error saving schedule:', err);
      toast.error('Failed to save schedule');
    } finally {
      setSaving(false);
    }
  }, [workflowId, user?.id, isActive, frequency, runTimes, daysOfWeek, intervalMinutes, timezone, maxRunsPerDay, maxConsecutiveFailures]);

  // Toggle active/inactive
  const toggleActive = useCallback(async (active: boolean) => {
    if (!workflowId) return;
    setIsActive(active);
    await saveSchedule(active);
  }, [workflowId, saveSchedule]);

  // Add a run time
  const addRunTime = () => {
    if (runTimes.length >= 12) {
      toast.error('Maximum 12 run times per day');
      return;
    }
    setRunTimes([...runTimes, '12:00']);
  };

  // Remove a run time
  const removeRunTime = (index: number) => {
    if (runTimes.length <= 1) return;
    setRunTimes(runTimes.filter((_, i) => i !== index));
  };

  // Update a run time
  const updateRunTime = (index: number, value: string) => {
    const updated = [...runTimes];
    updated[index] = value;
    setRunTimes(updated);
  };

  // Toggle a day of week
  const toggleDay = (day: number) => {
    if (daysOfWeek.includes(day)) {
      if (daysOfWeek.length <= 1) return; // Must have at least one day
      setDaysOfWeek(daysOfWeek.filter((d) => d !== day));
    } else {
      setDaysOfWeek([...daysOfWeek, day].sort());
    }
  };

  if (!workflowId) {
    return (
      <div className="rounded-xl bg-[#FFF8E1] border border-[#FFE082] p-3">
        <div className="flex items-start gap-2">
          <AlertCircle className="w-4 h-4 text-[#F57F17] mt-0.5 shrink-0" />
          <p className="text-[12px] text-[#795548]">
            Save the workflow first to configure a schedule.
          </p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="py-4 text-center text-[12px] text-[#CDCDCD]">Loading schedule...</div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Live Status Banner (shown when schedule is active) */}
      {schedule && isActive && (
        <div className="rounded-xl bg-[#F0FFF4] border border-[#C6F6D5] p-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="relative flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-green-900/200" />
              </span>
              <span className="text-[12px] font-medium text-green-400">Live</span>
            </div>
            {schedule.next_run_at && (
              <span className="text-[11px] text-green-400">
                Next: {new Date(schedule.next_run_at).toLocaleString('en-US', {
                  timeZone: timezone,
                  month: 'short',
                  day: 'numeric',
                  hour: 'numeric',
                  minute: '2-digit',
                  hour12: true,
                })}
              </span>
            )}
          </div>
        </div>
      )}

      {/* Paused Banner (shown when schedule exists but is paused) */}
      {schedule && !isActive && (
        <div className="rounded-xl bg-[#FFFBEB] border border-[#FEF3C7] p-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="inline-flex rounded-full h-2.5 w-2.5 bg-amber-400" />
              <span className="text-[12px] font-medium text-amber-400">Paused</span>
            </div>
            <button
              onClick={() => toggleActive(true)}
              disabled={saving}
              className="text-[11px] font-medium text-amber-400 hover:text-amber-900 transition-colors"
            >
              Resume →
            </button>
          </div>
        </div>
      )}

      {/* Active Toggle (only shown when schedule exists) */}
      {schedule && (
        <>
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label className="text-[13px] text-[#e0e0e0]">Schedule Active</Label>
              <p className="text-[11px] text-[#CDCDCD]">
                {isActive ? 'Workflow will run on schedule' : 'Schedule is paused'}
              </p>
            </div>
            <Switch
              checked={isActive}
              onCheckedChange={toggleActive}
              disabled={saving}
            />
          </div>
          <div className="h-px bg-[#2a2a2a]" />
        </>
      )}

      {/* Frequency */}
      <div className="space-y-2">
        <Label className="text-[13px] text-[#e0e0e0]">Frequency</Label>
        <Select value={frequency} onValueChange={(v) => setFrequency(v as ScheduleFrequency)}>
          <SelectTrigger className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px] hover:shadow-sm transition-all duration-150">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="bg-[#1e1e1e] border-[#333] rounded-xl shadow-xl">
            <SelectItem value="daily">Daily</SelectItem>
            <SelectItem value="specific_days">Specific Days</SelectItem>
            <SelectItem value="interval">Every X Minutes</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Specific Days Picker */}
      {frequency === 'specific_days' && (
        <div className="space-y-2">
          <Label className="text-[13px] text-[#e0e0e0]">Days of Week</Label>
          <div className="flex gap-1">
            {DAY_LABELS.map((label, index) => (
              <button
                key={index}
                onClick={() => toggleDay(index)}
                className={`
                  w-9 h-9 rounded-lg text-[11px] font-medium transition-all duration-150
                  ${
                    daysOfWeek.includes(index)
                      ? 'bg-[#1A1A1A] text-white shadow-sm'
                      : 'bg-[#222] text-[#777] border border-[#333] hover:bg-[#2a2a2a]'
                  }
                `}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Run Times (for daily and specific_days) */}
      {frequency !== 'interval' && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label className="text-[13px] text-[#e0e0e0]">Run At</Label>
            <button
              onClick={addRunTime}
              className="flex items-center gap-1 text-[11px] text-[#e0e0e0] hover:text-black transition-colors"
            >
              <Plus className="w-3 h-3" />
              Add Time
            </button>
          </div>
          <div className="space-y-2">
            {runTimes.map((time, index) => (
              <div key={index} className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Clock className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#CDCDCD]" />
                  <Input
                    type="time"
                    value={time}
                    onChange={(e) => updateRunTime(index, e.target.value)}
                    className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl text-[13px] pl-9"
                  />
                </div>
                {runTimes.length > 1 && (
                  <button
                    onClick={() => removeRunTime(index)}
                    className="p-1.5 text-[#CDCDCD] hover:text-red-500 transition-colors"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
          <p className="text-[11px] text-[#CDCDCD]">
            {runTimes.length === 1
              ? 'Runs once per day at this time'
              : `Runs ${runTimes.length} times per day`}
          </p>
        </div>
      )}

      {/* Interval Minutes */}
      {frequency === 'interval' && (
        <div className="space-y-2">
          <Label className="text-[13px] text-[#e0e0e0]">
            Run Every: {intervalMinutes} min
          </Label>
          <Slider
            value={[intervalMinutes]}
            onValueChange={([v]) => setIntervalMinutes(v)}
            min={5}
            max={1440}
            step={5}
            className="py-2"
          />
          <p className="text-[11px] text-[#CDCDCD]">
            {intervalMinutes < 60
              ? `Every ${intervalMinutes} minutes`
              : intervalMinutes === 60
              ? 'Every hour'
              : `Every ${Math.floor(intervalMinutes / 60)}h ${intervalMinutes % 60 > 0 ? `${intervalMinutes % 60}m` : ''}`}
          </p>
        </div>
      )}

      {/* Timezone */}
      <div className="space-y-2">
        <Label className="text-[13px] text-[#e0e0e0]">Timezone</Label>
        <Select value={timezone} onValueChange={setTimezone}>
          <SelectTrigger className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px] hover:shadow-sm transition-all duration-150">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="bg-[#1e1e1e] border-[#333] rounded-xl shadow-xl max-h-[280px]">
            {COMMON_TIMEZONES.map((tz) => (
              <SelectItem key={tz.value} value={tz.value}>
                {tz.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="h-px bg-[#2a2a2a]" />

      {/* Limits */}
      <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Limits</span>

      <div className="space-y-2">
        <Label className="text-[13px] text-[#e0e0e0]">Max Runs Per Day</Label>
        <Input
          type="number"
          min={1}
          max={50}
          value={maxRunsPerDay}
          onChange={(e) => setMaxRunsPerDay(parseInt(e.target.value) || 10)}
          className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl text-[13px]"
        />
      </div>

      <div className="space-y-2">
        <Label className="text-[13px] text-[#e0e0e0]">Stop After Failures</Label>
        <Input
          type="number"
          min={1}
          max={20}
          value={maxConsecutiveFailures}
          onChange={(e) => setMaxConsecutiveFailures(parseInt(e.target.value) || 3)}
          className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl text-[13px]"
        />
        <p className="text-[11px] text-[#CDCDCD]">
          Auto-pause after this many consecutive failures
        </p>
      </div>

      {/* Save / Activate Buttons */}
      {!schedule ? (
        <div className="space-y-2">
          <button
            onClick={() => saveSchedule(true)}
            disabled={saving}
            className="w-full h-10 rounded-xl bg-[#1A1A1A] hover:bg-black text-white text-[13px] font-medium transition-all duration-150 disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save & Activate'}
          </button>
          <button
            onClick={() => saveSchedule(false)}
            disabled={saving}
            className="w-full h-9 rounded-xl bg-[#222] hover:bg-[#2a2a2a] border border-[#333] text-[#777] text-[12px] font-medium transition-all duration-150 disabled:opacity-50"
          >
            Save as Paused
          </button>
        </div>
      ) : (
        <button
          onClick={() => saveSchedule()}
          disabled={saving}
          className="w-full h-10 rounded-xl bg-[#1A1A1A] hover:bg-black text-white text-[13px] font-medium transition-all duration-150 disabled:opacity-50"
        >
          {saving ? 'Saving...' : 'Update Schedule'}
        </button>
      )}

      {/* Schedule Stats */}
      {schedule && (
        <>
          <div className="h-px bg-[#2a2a2a]" />
          <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Stats</span>
          <div className="space-y-2 text-[12px]">
            {schedule.last_run_at && (
              <div className="flex items-center justify-between">
                <span className="text-[#777]">Last Run</span>
                <span className="text-[#e0e0e0]">
                  {new Date(schedule.last_run_at).toLocaleString('en-US', {
                    timeZone: timezone,
                    month: 'short',
                    day: 'numeric',
                    hour: 'numeric',
                    minute: '2-digit',
                    hour12: true,
                  })}
                </span>
              </div>
            )}
            <div className="flex items-center justify-between">
              <span className="text-[#777]">Total Runs</span>
              <span className="text-[#e0e0e0]">{schedule.total_runs}</span>
            </div>
            {schedule.consecutive_failures > 0 && (
              <div className="flex items-center justify-between">
                <span className="text-[#777]">Consecutive Failures</span>
                <span className="text-red-500 font-medium">{schedule.consecutive_failures}</span>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main Runner Config
// ---------------------------------------------------------------------------

export function RunnerConfig({ nodeId }: { nodeId: string }) {
  const nodes = useWorkflowStore((s) => s.nodes);
  const updateNodeConfig = useWorkflowStore((s) => s.updateNodeConfig);
  const workflowId = useWorkflowStore((s) => s.workflowId);
  const node = nodes.find((n) => n.id === nodeId);
  if (!node) return null;

  const config = node.data.config as RunnerNodeConfig;

  const update = (changes: Partial<RunnerNodeConfig>) => {
    updateNodeConfig(nodeId, changes);
  };

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Execution Mode</span>
        <div className="space-y-2">
          <Label className="text-[13px] text-[#e0e0e0]">Mode</Label>
          <Select value={config.mode} onValueChange={(v) => update({ mode: v as RunnerNodeConfig['mode'] })}>
            <SelectTrigger className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px] hover:shadow-sm transition-all duration-150">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-[#1e1e1e] border-[#333] rounded-xl shadow-xl">
              <SelectItem value="manual">Manual (Run Once)</SelectItem>
              <SelectItem value="continuous">Continuous (Loop)</SelectItem>
              <SelectItem value="scheduled">Scheduled (Auto-Run)</SelectItem>
            </SelectContent>
          </Select>
          <p className="text-[11px] text-[#CDCDCD]">
            {config.mode === 'manual'
              ? 'Workflow runs once when triggered'
              : config.mode === 'continuous'
              ? 'Workflow loops automatically with a delay between runs'
              : 'Workflow runs automatically at configured times'}
          </p>
        </div>
      </div>

      {/* Continuous Mode Settings */}
      {config.mode === 'continuous' && (
        <>
          <div className="h-px bg-[#2a2a2a]" />
          <div className="space-y-4">
            <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Timing</span>
            <div className="space-y-2">
              <Label className="text-[13px] text-[#e0e0e0]">Max Iterations</Label>
              <Input
                type="number"
                min={1}
                max={100}
                value={config.maxIterations}
                onChange={(e) => update({ maxIterations: parseInt(e.target.value) || 1 })}
                className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl text-[13px]"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-[13px] text-[#e0e0e0]">
                Delay Between Runs: {config.delayBetweenRuns}s
              </Label>
              <Slider
                value={[config.delayBetweenRuns]}
                onValueChange={([v]) => update({ delayBetweenRuns: v })}
                min={1}
                max={60}
                step={1}
                className="py-2"
              />
            </div>
          </div>
        </>
      )}

      {/* Scheduled Mode Settings */}
      {config.mode === 'scheduled' && (
        <>
          <div className="h-px bg-[#2a2a2a]" />
          <div className="space-y-4">
            <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Schedule</span>
            <ScheduleConfig workflowId={workflowId} />
          </div>
        </>
      )}

      <div className="h-px bg-[#2a2a2a]" />

      <div className="space-y-4">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Reliability</span>
        <div className="space-y-2">
          <Label className="text-[13px] text-[#e0e0e0]">Timeout (seconds)</Label>
          <Input
            type="number"
            min={30}
            max={1800}
            value={config.timeout}
            onChange={(e) => update({ timeout: parseInt(e.target.value) || 300 })}
            className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl text-[13px]"
          />
          <p className="text-[11px] text-[#CDCDCD]">
            Maximum time before the workflow is cancelled
          </p>
        </div>

        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <Label className="text-[13px] text-[#e0e0e0]">Retry on Failure</Label>
            <p className="text-[11px] text-[#CDCDCD]">Automatically retry failed nodes</p>
          </div>
          <Switch
            checked={config.retryOnFailure}
            onCheckedChange={(v) => update({ retryOnFailure: v })}
          />
        </div>

        {config.retryOnFailure && (
          <div className="space-y-2">
            <Label className="text-[13px] text-[#e0e0e0]">Max Retries</Label>
            <Input
              type="number"
              min={1}
              max={10}
              value={config.maxRetries}
              onChange={(e) => update({ maxRetries: parseInt(e.target.value) || 3 })}
              className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl text-[13px]"
            />
          </div>
        )}
      </div>
    </div>
  );
}
