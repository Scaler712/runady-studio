// ---------------------------------------------------------------------------
// Workflow Schedule Types
// ---------------------------------------------------------------------------

export type ScheduleFrequency = 'daily' | 'specific_days' | 'interval';

export interface WorkflowSchedule {
  id: string;
  workflow_id: string;
  user_id: string;
  is_active: boolean;
  frequency: ScheduleFrequency;
  run_times: string[]; // ['09:00', '15:00'] in HH:MM 24h format
  days_of_week: number[]; // 0=Sun, 1=Mon, ..., 6=Sat
  interval_minutes: number;
  timezone: string; // IANA timezone
  max_runs_per_day: number;
  max_consecutive_failures: number;
  last_run_at: string | null;
  next_run_at: string | null;
  total_runs: number;
  runs_today: number;
  runs_today_date: string | null;
  consecutive_failures: number;
  created_at: string;
  updated_at: string;
}

export interface WorkflowScheduleInsert {
  workflow_id: string;
  user_id: string;
  workspace_id?: string;
  is_active?: boolean;
  frequency: ScheduleFrequency;
  run_times: string[];
  days_of_week?: number[];
  interval_minutes?: number;
  timezone: string;
  max_runs_per_day?: number;
  max_consecutive_failures?: number;
  next_run_at?: string | null;
}

export interface WorkflowScheduleUpdate {
  is_active?: boolean;
  frequency?: ScheduleFrequency;
  run_times?: string[];
  days_of_week?: number[];
  interval_minutes?: number;
  timezone?: string;
  max_runs_per_day?: number;
  max_consecutive_failures?: number;
  next_run_at?: string | null;
  last_run_at?: string | null;
  total_runs?: number;
  runs_today?: number;
  runs_today_date?: string | null;
  consecutive_failures?: number;
}

// ---------------------------------------------------------------------------
// Common Timezones
// ---------------------------------------------------------------------------

export const COMMON_TIMEZONES = [
  { value: 'America/New_York', label: 'Eastern (ET)' },
  { value: 'America/Chicago', label: 'Central (CT)' },
  { value: 'America/Denver', label: 'Mountain (MT)' },
  { value: 'America/Los_Angeles', label: 'Pacific (PT)' },
  { value: 'America/Anchorage', label: 'Alaska (AKT)' },
  { value: 'Pacific/Honolulu', label: 'Hawaii (HST)' },
  { value: 'Europe/London', label: 'London (GMT/BST)' },
  { value: 'Europe/Paris', label: 'Central Europe (CET)' },
  { value: 'Europe/Berlin', label: 'Berlin (CET)' },
  { value: 'Asia/Dubai', label: 'Dubai (GST)' },
  { value: 'Asia/Kolkata', label: 'India (IST)' },
  { value: 'Asia/Tokyo', label: 'Tokyo (JST)' },
  { value: 'Asia/Shanghai', label: 'China (CST)' },
  { value: 'Asia/Singapore', label: 'Singapore (SGT)' },
  { value: 'Australia/Sydney', label: 'Sydney (AEST)' },
  { value: 'Pacific/Auckland', label: 'New Zealand (NZST)' },
  { value: 'America/Sao_Paulo', label: 'São Paulo (BRT)' },
  { value: 'UTC', label: 'UTC' },
] as const;

export const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Get the current date string (YYYY-MM-DD) in a given timezone */
export function getTodayInTimezone(timezone: string): string {
  return new Date().toLocaleDateString('en-CA', { timeZone: timezone }); // en-CA gives YYYY-MM-DD
}

/** Get the current day of week (0=Sun) in a given timezone */
export function getDayOfWeekInTimezone(timezone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    weekday: 'short',
  }).formatToParts(new Date());
  const weekday = parts.find((p) => p.type === 'weekday')?.value;
  const dayMap: Record<string, number> = {
    Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6,
  };
  return dayMap[weekday || 'Mon'] ?? 1;
}

/** Parse HH:MM string into hours and minutes */
export function parseTime(time: string): { hours: number; minutes: number } {
  const [h, m] = time.split(':').map(Number);
  return { hours: h || 0, minutes: m || 0 };
}

/**
 * Compute the next run time for a schedule.
 * All times are converted to UTC for storage.
 */
export function computeNextRunAt(
  schedule: Pick<
    WorkflowSchedule,
    'frequency' | 'run_times' | 'days_of_week' | 'interval_minutes' | 'timezone'
  >,
): Date | null {
  const now = new Date();
  const { frequency, run_times, days_of_week, interval_minutes, timezone } = schedule;

  if (frequency === 'interval') {
    return new Date(now.getTime() + (interval_minutes || 60) * 60 * 1000);
  }

  // For daily and specific_days, find the next valid (day, time) combo
  const sortedTimes = [...run_times].sort();

  // Check up to 8 days ahead to find next valid slot
  for (let dayOffset = 0; dayOffset <= 7; dayOffset++) {
    const candidateDate = new Date(now.getTime() + dayOffset * 24 * 60 * 60 * 1000);
    const dateStr = candidateDate.toLocaleDateString('en-CA', { timeZone: timezone });
    const dayOfWeek = getDayOfWeekInTimezone(timezone);
    const adjustedDay = (dayOfWeek + dayOffset) % 7;

    // For specific_days, skip days not in the list
    if (frequency === 'specific_days' && !days_of_week.includes(adjustedDay)) {
      continue;
    }

    for (const timeStr of sortedTimes) {
      const { hours, minutes } = parseTime(timeStr);

      // Build a date in the target timezone
      // We create the date string and parse it with the timezone context
      const targetDateTimeStr = `${dateStr}T${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:00`;

      // Use Intl to get the UTC offset for this timezone at this date
      const formatter = new Intl.DateTimeFormat('en-US', {
        timeZone: timezone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
      });

      // Create a reference date at the target time in UTC first
      const refDate = new Date(`${dateStr}T${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:00Z`);

      // Get what time that UTC date shows in the target timezone
      const parts = formatter.formatToParts(refDate);
      const tzHour = parseInt(parts.find((p) => p.type === 'hour')?.value || '0');
      const tzMinute = parseInt(parts.find((p) => p.type === 'minute')?.value || '0');

      // Calculate the offset: how many minutes ahead the timezone is from UTC
      const utcMinutes = refDate.getUTCHours() * 60 + refDate.getUTCMinutes();
      const tzMinutes = tzHour * 60 + tzMinute;
      let offsetMinutes = tzMinutes - utcMinutes;

      // Handle day boundary wrap
      if (offsetMinutes > 720) offsetMinutes -= 1440;
      if (offsetMinutes < -720) offsetMinutes += 1440;

      // Target time in UTC = target local time - offset
      const targetUtc = new Date(
        `${dateStr}T${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:00Z`,
      );
      targetUtc.setMinutes(targetUtc.getMinutes() - offsetMinutes);

      // Only use future times
      if (targetUtc.getTime() > now.getTime()) {
        return targetUtc;
      }
    }
  }

  return null;
}
