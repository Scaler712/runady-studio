import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { executeWorkflowServerSide } from '@/lib/workflows/server-executor';
import { computeNextRunAt, getTodayInTimezone } from '@/lib/workflows/schedule-types';
import type { WorkflowSchedule } from '@/lib/workflows/schedule-types';
import type { Node, Edge } from '@xyflow/react';
import type { WorkflowNodeData, RunnerNodeConfig, InfluencerSwapNodeConfig } from '@/lib/workflows/types';

const CRON_SECRET = process.env.CRON_SECRET;

function getAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
  );
}

/**
 * POST /api/cron/workflow-scheduler
 *
 * Called by an external scheduler (see cron-worker/) every 60 seconds.
 * Finds all due workflow schedules and executes them.
 *
 * Protected by CRON_SECRET header.
 */
export async function POST(request: NextRequest) {
  // Verify cron secret
  const authHeader = request.headers.get('authorization');
  const providedSecret = authHeader?.replace('Bearer ', '');

  if (!CRON_SECRET || providedSecret !== CRON_SECRET) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const supabase = getAdminClient();
  const now = new Date().toISOString();

  // Find all due schedules
  const { data: dueSchedules, error: fetchError } = await supabase
    .from('workflow_schedules')
    .select('*')
    .eq('is_active', true)
    .lte('next_run_at', now)
    .order('next_run_at', { ascending: true })
    .limit(10); // Process max 10 at a time to avoid timeout

  if (fetchError) {
    console.error('[Scheduler] Error fetching due schedules:', fetchError);
    return NextResponse.json({ error: 'Failed to fetch schedules' }, { status: 500 });
  }

  if (!dueSchedules || dueSchedules.length === 0) {
    return NextResponse.json({ processed: 0, message: 'No schedules due' });
  }

  console.log(`[Scheduler] Found ${dueSchedules.length} due schedule(s)`);

  const results: Array<{
    scheduleId: string;
    workflowId: string;
    success: boolean;
    error?: string;
    durationMs?: number;
  }> = [];

  for (const schedule of dueSchedules as WorkflowSchedule[]) {
    try {
      // Check daily run limit
      const todayStr = getTodayInTimezone(schedule.timezone);
      const runsToday =
        schedule.runs_today_date === todayStr ? schedule.runs_today : 0;

      if (runsToday >= schedule.max_runs_per_day) {
        console.log(
          `[Scheduler] Schedule ${schedule.id} hit daily limit (${runsToday}/${schedule.max_runs_per_day}), skipping`,
        );
        // Advance next_run_at to tomorrow
        const nextRun = computeNextRunAt(schedule);
        await supabase
          .from('workflow_schedules')
          .update({ next_run_at: nextRun?.toISOString() || null })
          .eq('id', schedule.id);
        continue;
      }

      // Load the workflow (include campaign_id for campaign context injection)
      const { data: workflow, error: wfError } = await supabase
        .from('workflows')
        .select('id, name, nodes, edges, user_id, campaign_id')
        .eq('id', schedule.workflow_id)
        .single();

      if (wfError || !workflow) {
        console.error(`[Scheduler] Workflow ${schedule.workflow_id} not found:`, wfError);
        results.push({
          scheduleId: schedule.id,
          workflowId: schedule.workflow_id,
          success: false,
          error: 'Workflow not found',
        });
        continue;
      }

      // Verify workflow ownership matches schedule ownership
      if (workflow.user_id !== schedule.user_id) {
        console.error(
          `[Scheduler] Ownership mismatch: schedule ${schedule.id} user_id=${schedule.user_id}, workflow ${workflow.id} user_id=${workflow.user_id}. Skipping.`,
        );
        results.push({
          scheduleId: schedule.id,
          workflowId: schedule.workflow_id,
          success: false,
          error: 'Workflow ownership mismatch',
        });
        continue;
      }

      // Get timeout from Runner node config
      const nodes = (workflow.nodes || []) as Node<WorkflowNodeData>[];
      const runnerNode = nodes.find((n) => n.data?.type === 'runner');
      const runnerConfig = runnerNode?.data?.config as RunnerNodeConfig | undefined;
      const timeout = runnerConfig?.timeout || 300;

      // Execute the workflow with timeout enforcement
      console.log(`[Scheduler] Executing workflow "${workflow.name}" (${workflow.id}) with timeout=${timeout}s`);

      const timeoutMs = (timeout || 300) * 1000;
      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error(`Workflow execution timed out after ${timeout}s`)), timeoutMs)
      );
      const result = await Promise.race([
        executeWorkflowServerSide(
          nodes,
          (workflow.edges || []) as Edge[],
          {
            workflowId: workflow.id,
            userId: workflow.user_id,
            workflowName: workflow.name,
            timeoutSeconds: timeout,
            triggerType: 'scheduled',
            campaignId: workflow.campaign_id || undefined,
          },
        ),
        timeoutPromise,
      ]);

      // Save the workflow run
      const nodeStates = Object.values(result.execution.nodeStates);
      const completedCount = nodeStates.filter((s) => s.status === 'completed').length;
      const failedCount = nodeStates.filter((s) => s.status === 'failed').length;
      const skippedCount = nodeStates.filter((s) => s.status === 'skipped').length;

      await supabase.from('workflow_runs').insert({
        workflow_id: workflow.id,
        user_id: workflow.user_id,
        status: result.execution.status,
        total_nodes: nodeStates.length,
        completed_nodes: completedCount,
        failed_nodes: failedCount,
        skipped_nodes: skippedCount,
        duration_ms: result.durationMs,
        error: result.error || null,
        trigger_type: 'scheduled',
        started_at: result.execution.startedAt,
        completed_at: result.execution.completedAt || new Date().toISOString(),
      });

      // Persist Influencer Swap dedup: update node configs with used source URLs
      const nodeStatesMap = result.execution.nodeStates;
      let nodesUpdated = false;
      for (const [nId, state] of Object.entries(nodeStatesMap)) {
        if (
          state.status === 'completed' &&
          state.output &&
          Array.isArray((state.output as Record<string, unknown>)._usedSourceUrls)
        ) {
          const node = nodes.find((n: Node<WorkflowNodeData>) => n.id === nId);
          if (node?.data.type === 'influencer_swap') {
            const cfg = node.data.config as InfluencerSwapNodeConfig;
            const prev = cfg.previouslyUsedUrls || [];
            const usedUrls = (state.output as Record<string, unknown>)._usedSourceUrls as string[];
            (node.data.config as InfluencerSwapNodeConfig).previouslyUsedUrls =
              [...new Set([...prev, ...usedUrls])];
            nodesUpdated = true;
          }
        }
      }
      if (nodesUpdated) {
        await supabase
          .from('workflows')
          .update({ nodes: nodes as unknown as Record<string, unknown>[], updated_at: new Date().toISOString() })
          .eq('id', workflow.id);
      }

      // Update schedule tracking
      const consecutiveFailures = result.success
        ? 0
        : schedule.consecutive_failures + 1;
      const shouldDisable =
        consecutiveFailures >= schedule.max_consecutive_failures;

      const nextRun = shouldDisable ? null : computeNextRunAt(schedule);
      const newRunsToday =
        schedule.runs_today_date === todayStr
          ? schedule.runs_today + 1
          : 1;

      await supabase
        .from('workflow_schedules')
        .update({
          last_run_at: new Date().toISOString(),
          next_run_at: nextRun?.toISOString() || null,
          total_runs: schedule.total_runs + 1,
          runs_today: newRunsToday,
          runs_today_date: todayStr,
          consecutive_failures: consecutiveFailures,
          is_active: !shouldDisable,
          updated_at: new Date().toISOString(),
        })
        .eq('id', schedule.id);

      if (shouldDisable) {
        console.warn(
          `[Scheduler] Schedule ${schedule.id} auto-disabled after ${consecutiveFailures} consecutive failures`,
        );
      }

      results.push({
        scheduleId: schedule.id,
        workflowId: workflow.id,
        success: result.success,
        error: result.error,
        durationMs: result.durationMs,
      });
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Unknown error';
      console.error(`[Scheduler] Error processing schedule ${schedule.id}:`, err);
      results.push({
        scheduleId: schedule.id,
        workflowId: schedule.workflow_id,
        success: false,
        error: errorMsg,
      });
    }
  }

  const successCount = results.filter((r) => r.success).length;
  console.log(
    `[Scheduler] Processed ${results.length} schedules: ${successCount} succeeded, ${results.length - successCount} failed`,
  );

  return NextResponse.json({
    processed: results.length,
    succeeded: successCount,
    failed: results.length - successCount,
    results,
  });
}

// Also support GET for health checks
export async function GET(request: NextRequest) {
  const authHeader = request.headers.get('authorization');
  const providedSecret = authHeader?.replace('Bearer ', '');

  if (!CRON_SECRET || providedSecret !== CRON_SECRET) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const supabase = getAdminClient();
  const { count } = await supabase
    .from('workflow_schedules')
    .select('*', { count: 'exact', head: true })
    .eq('is_active', true);

  return NextResponse.json({
    status: 'ok',
    activeSchedules: count || 0,
    timestamp: new Date().toISOString(),
  });
}
