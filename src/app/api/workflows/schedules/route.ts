import { NextResponse } from 'next/server';
import { protectedApi, validateBody, handleApiError } from '@/lib/api-utils';
import type { AuthenticatedRequest } from '@/lib/api-auth';
import {
  getScheduleForWorkflow,
  upsertSchedule,
  deleteSchedule,
  updateSchedule,
  getSchedulesForUser,
} from '@/lib/supabase/schedules';
import type { ScheduleFrequency } from '@/lib/workflows/schedule-types';
import { computeNextRunAt } from '@/lib/workflows/schedule-types';
import { createScheduleSchema, updateScheduleSchema } from '@/lib/validations';

// GET /api/workflows/schedules?workflowId=xxx
// Returns the schedule for a specific workflow, or all active schedules for the user
export const GET = protectedApi(async (request: AuthenticatedRequest) => {
  const { searchParams } = new URL(request.url);
  const workflowId = searchParams.get('workflowId');

  if (workflowId) {
    const schedule = await getScheduleForWorkflow(request.supabase, workflowId);
    return NextResponse.json({ schedule });
  }

  // Return all active schedules for the user
  const schedules = await getSchedulesForUser(request.supabase, request.workspaceId);
  return NextResponse.json({ schedules });
});

// POST /api/workflows/schedules
// Create or update a schedule
export const POST = protectedApi(async (request: AuthenticatedRequest) => {
  try {
    const body = await validateBody(request, createScheduleSchema);

    // Validate that runTimes is provided for non-interval frequencies
    if (body.frequency !== 'interval' && (!body.runTimes || body.runTimes.length === 0)) {
      return NextResponse.json(
        { error: 'runTimes is required for daily and specific_days frequencies' },
        { status: 400 },
      );
    }

    // Validate timezone against IANA timezone database
    try {
      const validTimezones = Intl.supportedValuesOf('timeZone');
      if (!validTimezones.includes(body.timezone)) {
        return NextResponse.json({ error: 'Invalid timezone' }, { status: 400 });
      }
    } catch {
      // Intl.supportedValuesOf not available in all runtimes, skip validation
    }

    const schedule = await upsertSchedule(request.supabase, {
      workflow_id: body.workflowId,
      user_id: request.userId,
      workspace_id: request.workspaceId,
      is_active: body.isActive,
      frequency: body.frequency as ScheduleFrequency,
      run_times: body.runTimes || ['09:00'],
      days_of_week: body.daysOfWeek || [1, 2, 3, 4, 5],
      interval_minutes: body.intervalMinutes || 60,
      timezone: body.timezone,
      max_runs_per_day: body.maxRunsPerDay || 10,
      max_consecutive_failures: body.maxConsecutiveFailures || 3,
    });

    if (!schedule) {
      return NextResponse.json({ error: 'Failed to save schedule' }, { status: 500 });
    }

    return NextResponse.json({ schedule });
  } catch (error) {
    return handleApiError(error);
  }
});

// PATCH /api/workflows/schedules
// Toggle active/inactive or update partial fields
export const PATCH = protectedApi(async (request: AuthenticatedRequest) => {
  try {
    const body = await validateBody(request, updateScheduleSchema);
    const { workflowId, ...updates } = body;

    // Verify the workflow belongs to the authenticated user
    const { data: workflow, error: wfError } = await request.supabase
      .from('workflows')
      .select('id, user_id, workspace_id')
      .eq('id', workflowId)
      .single();

    if (wfError || !workflow) {
      return NextResponse.json({ error: 'Workflow not found' }, { status: 404 });
    }

    if (workflow.workspace_id !== request.workspaceId) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    // Convert camelCase to snake_case for the DB
    const dbUpdates: Record<string, unknown> = {};
    if (updates.isActive !== undefined) dbUpdates.is_active = updates.isActive;
    if (updates.frequency !== undefined) dbUpdates.frequency = updates.frequency;
    if (updates.runTimes !== undefined) dbUpdates.run_times = updates.runTimes;
    if (updates.daysOfWeek !== undefined) dbUpdates.days_of_week = updates.daysOfWeek;
    if (updates.intervalMinutes !== undefined) dbUpdates.interval_minutes = updates.intervalMinutes;
    if (updates.timezone !== undefined) {
      // Validate timezone against IANA timezone database
      try {
        const validTimezones = Intl.supportedValuesOf('timeZone');
        if (!validTimezones.includes(updates.timezone)) {
          return NextResponse.json({ error: 'Invalid timezone' }, { status: 400 });
        }
      } catch {
        // Intl.supportedValuesOf not available in all runtimes, skip validation
      }
      dbUpdates.timezone = updates.timezone;
    }
    if (updates.maxRunsPerDay !== undefined) dbUpdates.max_runs_per_day = updates.maxRunsPerDay;
    if (updates.maxConsecutiveFailures !== undefined)
      dbUpdates.max_consecutive_failures = updates.maxConsecutiveFailures;

    // Recompute next_run_at if schedule parameters changed
    if (
      dbUpdates.frequency ||
      dbUpdates.run_times ||
      dbUpdates.days_of_week ||
      dbUpdates.interval_minutes ||
      dbUpdates.timezone ||
      dbUpdates.is_active !== undefined
    ) {
      // Fetch current schedule to merge with updates
      const current = await getScheduleForWorkflow(request.supabase, workflowId);
      if (current) {
        const merged = { ...current, ...dbUpdates };
        const isActive = dbUpdates.is_active !== undefined ? dbUpdates.is_active : current.is_active;
        if (isActive) {
          const next = computeNextRunAt({
            frequency: (merged.frequency || current.frequency) as ScheduleFrequency,
            run_times: (merged.run_times || current.run_times) as string[],
            days_of_week: (merged.days_of_week || current.days_of_week) as number[],
            interval_minutes: (merged.interval_minutes || current.interval_minutes) as number,
            timezone: (merged.timezone || current.timezone) as string,
          });
          dbUpdates.next_run_at = next?.toISOString() || null;
        } else {
          dbUpdates.next_run_at = null;
        }
      }
    }

    const schedule = await updateSchedule(request.supabase, workflowId, dbUpdates);

    if (!schedule) {
      return NextResponse.json({ error: 'Schedule not found or update failed' }, { status: 404 });
    }

    return NextResponse.json({ schedule });
  } catch (error) {
    return handleApiError(error);
  }
});

// DELETE /api/workflows/schedules?workflowId=xxx
export const DELETE = protectedApi(async (request: AuthenticatedRequest) => {
  const { searchParams } = new URL(request.url);
  const workflowId = searchParams.get('workflowId');

  if (!workflowId) {
    return NextResponse.json({ error: 'workflowId is required' }, { status: 400 });
  }

  // Verify the workflow belongs to the authenticated user
  const { data: workflow, error: wfError } = await request.supabase
    .from('workflows')
    .select('id, user_id, workspace_id')
    .eq('id', workflowId)
    .single();

  if (wfError || !workflow) {
    return NextResponse.json({ error: 'Workflow not found' }, { status: 404 });
  }

  if (workflow.workspace_id !== request.workspaceId) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const success = await deleteSchedule(request.supabase, workflowId);

  if (!success) {
    return NextResponse.json({ error: 'Failed to delete schedule' }, { status: 500 });
  }

  return NextResponse.json({ success: true });
});
