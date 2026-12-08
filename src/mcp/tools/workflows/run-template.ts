import { z } from 'zod';
import type { ToolContext, ToolResult } from '../../types';
import { ok, err } from '../../types';
import { callApi } from '../../utils';

export const runTemplateSchema = z.object({
  template_id: z.string().describe('Template ID to run'),
  variables: z.record(z.string(), z.string()).describe('Key-value map for template placeholders'),
});

export const runTemplateDescription =
  'Run a workflow template with variable inputs. Creates a workflow instance and executes it. Credits deducted per-node.';

export async function runTemplateHandler(args: z.infer<typeof runTemplateSchema>, ctx: ToolContext): Promise<ToolResult> {
  try {
    const data = await callApi(ctx, '/api/workflows/schedules', {
      body: {
        templateId: args.template_id,
        variables: args.variables,
        trigger: 'mcp',
      },
    }) as Record<string, unknown>;

    return ok({
      run_id: data.runId || data.id,
      status: 'running',
      message: 'Template execution started. Use check_run_status to poll progress.',
      ...data,
    });
  } catch (e) {
    return err(e instanceof Error ? e.message : 'Template execution failed');
  }
}
