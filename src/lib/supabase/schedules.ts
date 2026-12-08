import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  WorkflowSchedule,
  WorkflowScheduleInsert,
  WorkflowScheduleUpdate,
} from '@/lib/workflows/schedule-types';
import { computeNextRunAt, getTodayInTimezone } from '@/lib/workflows/schedule-types';

// ---------------------------------------------------------------------------
// CRUD Operations
// All functions require an authenticated Supabase client to be passed in.
// In API routes: use `request.supabase` from protectedApi.
// In cron/server context: use an admin client with service role key.
// ---------------------------------------------------------------------------

/** Get the schedule for a specific workflow */
export async function getScheduleForWorkflow(
  supabase: SupabaseClient,
  workflowId: string,
): Promise<WorkflowSchedule | null> {
  const { data, error } = await supabase
    .from('workflow_schedules')
    .select('*')
    .eq('workflow_id', workflowId)
    .single();

  if (error) {
    if (error.code === 'PGRST116') return null; // Not found
    console.error('Error fetching schedule:', error);
    return null;
  }

  return data as WorkflowSchedule;
}

/** Create or update a schedule for a workflow */
export async function upsertSchedule(
  supabase: SupabaseClient,
  schedule: WorkflowScheduleInsert,
): Promise<WorkflowSchedule | null> {
  // Compute next_run_at if activating
  const nextRunAt =
    schedule.is_active !== false
      ? computeNextRunAt({
          frequency: schedule.frequency,
          run_times: schedule.run_times,
          days_of_week: schedule.days_of_week || [1, 2, 3, 4, 5],
          interval_minutes: schedule.interval_minutes || 60,
          timezone: schedule.timezone,
        })
      : null;

  const { data, error } = await supabase
    .from('workflow_schedules')
    .upsert(
      {
        ...schedule,
        next_run_at: nextRunAt?.toISOString() || null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'workflow_id' },
    )
    .select()
    .single();

  if (error) {
    console.error('Error upserting schedule:', error.message, error.code, error.details);
    return null;
  }

  return data as WorkflowSchedule;
}

/** Update specific fields of a schedule */
export async function updateSchedule(
  supabase: SupabaseClient,
  workflowId: string,
  updates: WorkflowScheduleUpdate,
): Promise<WorkflowSchedule | null> {
  const { data, error } = await supabase
    .from('workflow_schedules')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('workflow_id', workflowId)
    .select()
    .single();

  if (error) {
    console.error('Error updating schedule:', error);
    return null;
  }

  return data as WorkflowSchedule;
}

/** Delete a schedule */
export async function deleteSchedule(
  supabase: SupabaseClient,
  workflowId: string,
): Promise<boolean> {
  const { error } = await supabase
    .from('workflow_schedules')
    .delete()
    .eq('workflow_id', workflowId);

  if (error) {
    console.error('Error deleting schedule:', error);
    return false;
  }

  return true;
}

/** Get all schedules for a workspace */
export async function getSchedulesForUser(
  supabase: SupabaseClient,
  workspaceId: string,
): Promise<WorkflowSchedule[]> {
  const { data, error } = await supabase
    .from('workflow_schedules')
    .select('*')
    .eq('workspace_id', workspaceId)
    .eq('is_active', true)
    .order('next_run_at', { ascending: true });

  if (error) {
    console.error('Error fetching user schedules:', error);
    return [];
  }

  return (data || []) as WorkflowSchedule[];
}

// ---------------------------------------------------------------------------
// Execution Tracking (called from cron/server-side with admin client)
// ---------------------------------------------------------------------------

/**
 * Mark a schedule as having been executed.
 * Updates tracking fields and computes the next run time.
 * This function is designed to be called with an admin Supabase client
 * that bypasses RLS (from the cron endpoint).
 */
export async function markScheduleExecuted(
  supabase: SupabaseClient,
  scheduleId: string,
  success: boolean,
): Promise<WorkflowSchedule | null> {
  // Fetch current schedule
  const { data: schedule, error: fetchError } = await supabase
    .from('workflow_schedules')
    .select('*')
    .eq('id', scheduleId)
    .single();

  if (fetchError || !schedule) {
    console.error('Error fetching schedule for update:', fetchError);
    return null;
  }

  const now = new Date();
  const todayStr = getTodayInTimezone(schedule.timezone);

  // Reset daily counter if it's a new day
  const runsToday =
    schedule.runs_today_date === todayStr ? (schedule.runs_today || 0) + 1 : 1;

  const consecutiveFailures = success ? 0 : (schedule.consecutive_failures || 0) + 1;

  // Auto-disable if too many consecutive failures
  const shouldDisable =
    consecutiveFailures >= (schedule.max_consecutive_failures || 3);

  // Compute next run
  const nextRunAt = shouldDisable
    ? null
    : computeNextRunAt({
        frequency: schedule.frequency,
        run_times: schedule.run_times,
        days_of_week: schedule.days_of_week,
        interval_minutes: schedule.interval_minutes,
        timezone: schedule.timezone,
      });

  const updates: Record<string, unknown> = {
    last_run_at: now.toISOString(),
    next_run_at: nextRunAt?.toISOString() || null,
    total_runs: (schedule.total_runs || 0) + 1,
    runs_today: runsToday,
    runs_today_date: todayStr,
    consecutive_failures: consecutiveFailures,
    updated_at: now.toISOString(),
  };

  if (shouldDisable) {
    updates.is_active = false;
  }

  const { data, error } = await supabase
    .from('workflow_schedules')
    .update(updates)
    .eq('id', scheduleId)
    .select()
    .single();

  if (error) {
    console.error('Error marking schedule executed:', error);
    return null;
  }

  return data as WorkflowSchedule;
}
