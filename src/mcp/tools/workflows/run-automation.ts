import { z } from 'zod';
import type { ToolContext, ToolResult } from '../../types';
import { ok, err } from '../../types';
import { callApi } from '../../utils';

interface Placeholder {
  key: string;
  label?: string;
  type?: string;
  defaultValue?: string;
}

export const runAutomationSchema = z.object({
  workflow_id: z.string().describe('Workflow ID to run as an automation'),
  inputs: z
    .record(z.string(), z.string())
    .optional()
    .describe('Placeholder values keyed by placeholder key. Call with no inputs first to discover the input schema.'),
});

export const runAutomationDescription =
  'Run a workflow as a parameterized automation. Fills the workflow\'s declared input placeholders with `inputs` and executes. If a workflow has placeholders but you pass none, returns the input schema instead of running — so you can collect values first. Credits are deducted per generation node.';

export async function runAutomationHandler(
  args: z.infer<typeof runAutomationSchema>,
  ctx: ToolContext,
): Promise<ToolResult> {
  try {
    // Read declared placeholders so we can guide the caller.
    const { data: workflow, error } = await ctx.supabase
      .from('workflows')
      .select('*')
      .eq('id', args.workflow_id)
      .single();

    if (error || !workflow) return err('Workflow not found');

    const placeholders = (Array.isArray((workflow as Record<string, unknown>).placeholders)
      ? ((workflow as Record<string, unknown>).placeholders as Placeholder[])
      : []) as Placeholder[];

    const inputs = args.inputs || {};

    // Guided mode: workflow has inputs but caller supplied none → return schema.
    if (placeholders.length > 0 && Object.keys(inputs).length === 0) {
      return ok({
        needs_inputs: true,
        workflow: workflow.name,
        inputs: placeholders.map((p) => ({
          key: p.key,
          label: p.label ?? p.key,
          type: p.type ?? 'text',
          default: p.defaultValue ?? null,
        })),
        note: 'Collect these values, then call run_automation again with `inputs`.',
      });
    }

    const data = (await callApi(ctx, `/api/workflows/run`, {
      body: { workflowId: args.workflow_id, inputs },
      timeout: 290_000,
    })) as Record<string, unknown>;

    return ok({
      run_id: data.runId,
      status: data.status,
      inputs_applied: Object.keys(inputs),
      completed_nodes: data.completed_nodes,
      failed_nodes: data.failed_nodes,
      total_nodes: data.total_nodes,
      error: data.error,
      nodes: data.nodes,
    });
  } catch (e) {
    return err(e instanceof Error ? e.message : 'Automation run failed');
  }
}
