import { z } from 'zod';
import type { ToolContext, ToolResult } from '../../types';
import { ok, err } from '../../types';

export const getOperatorSchema = z.object({
  operator_id: z.string().describe('Operator id (from list_operators)'),
});

export const getOperatorDescription =
  'Get a saved operator in full — its instructions (system prompt), model, provider, and output format. Free — no credits charged.';

export async function getOperatorHandler(
  args: z.infer<typeof getOperatorSchema>,
  ctx: ToolContext,
): Promise<ToolResult> {
  try {
    const { data, error } = await ctx.supabase
      .from('workspace_operators')
      .select('id, name, description, system_prompt, model, provider, output_format')
      .eq('id', args.operator_id)
      .eq('workspace_id', ctx.workspaceId)
      .single();
    if (error || !data) throw new Error('Operator not found');
    return ok(data);
  } catch (e) {
    return err(e instanceof Error ? e.message : 'Failed to get operator');
  }
}
