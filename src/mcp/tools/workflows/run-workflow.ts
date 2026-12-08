import { z } from 'zod';
import type { ToolContext, ToolResult } from '../../types';
import { ok, err } from '../../types';
import { callApi } from '../../utils';

export const runWorkflowSchema = z.object({
  workflow_id: z.string().describe('Workflow ID to execute'),
  inputs: z
    .record(z.string(), z.string())
    .optional()
    .describe(
      "Values for the workflow's declared placeholders, keyed by placeholder key (call get_workflow to see them). Omit if the workflow has no inputs.",
    ),
});

export const runWorkflowDescription =
  'Run a saved workflow now. If the workflow declares input placeholders, pass them via `inputs` (key → value). Runs synchronously and returns per-node results and a run id. Credits are deducted per generation node.';

export async function runWorkflowHandler(
  args: z.infer<typeof runWorkflowSchema>,
  ctx: ToolContext,
): Promise<ToolResult> {
  try {
    const data = (await callApi(ctx, `/api/workflows/run`, {
      body: { workflowId: args.workflow_id, inputs: args.inputs || {} },
      timeout: 290_000,
    })) as Record<string, unknown>;

    return ok({
      run_id: data.runId,
      status: data.status,
      completed_nodes: data.completed_nodes,
      failed_nodes: data.failed_nodes,
      total_nodes: data.total_nodes,
      error: data.error,
      nodes: data.nodes,
    });
  } catch (e) {
    return err(e instanceof Error ? e.message : 'Workflow execution failed');
  }
}
