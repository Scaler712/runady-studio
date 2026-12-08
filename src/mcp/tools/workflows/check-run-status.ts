import { z } from 'zod';
import type { ToolContext, ToolResult } from '../../types';
import { ok, err } from '../../types';

export const checkRunStatusSchema = z.object({
  run_id: z.string().describe('Workflow run ID'),
});

export const checkRunStatusDescription =
  'Check the status of a workflow execution. Returns per-node progress and results. Free — no credits charged.';

export async function checkRunStatusHandler(args: z.infer<typeof checkRunStatusSchema>, ctx: ToolContext): Promise<ToolResult> {
  try {
    const { data, error } = await ctx.supabase
      .from('workflow_runs')
      .select('id, workflow_id, status, total_nodes, completed_nodes, failed_nodes, skipped_nodes, duration_ms, started_at, completed_at, error')
      .eq('id', args.run_id)
      .single();

    if (error || !data) throw new Error('Run not found');

    // Per-node outputs (URLs / short text), so the caller can retrieve results.
    const { data: nodeRows } = await ctx.supabase
      .from('workflow_run_nodes')
      .select('node_id, node_label, node_type, status, error, output_summary')
      .eq('run_id', args.run_id);

    return ok({
      run_id: data.id,
      workflow_id: data.workflow_id,
      status: data.status,
      started_at: data.started_at,
      completed_at: data.completed_at,
      total_nodes: data.total_nodes,
      completed_nodes: data.completed_nodes,
      failed_nodes: data.failed_nodes,
      skipped_nodes: data.skipped_nodes,
      duration_ms: data.duration_ms,
      error: data.error,
      nodes: (nodeRows || []).map((n) => ({
        id: n.node_id,
        label: n.node_label,
        type: n.node_type,
        status: n.status,
        output: n.output_summary,
        error: n.error,
      })),
    });
  } catch (e) {
    return err(e instanceof Error ? e.message : 'Failed to check run status');
  }
}
