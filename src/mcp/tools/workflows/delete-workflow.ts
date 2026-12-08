import { z } from 'zod';
import type { ToolContext, ToolResult } from '../../types';
import { ok, err } from '../../types';

export const deleteWorkflowSchema = z.object({
  workflow_id: z.string().describe('Workflow ID to delete'),
});

export const deleteWorkflowDescription =
  'Permanently delete a workflow and all its run history. This cannot be undone. Free — no credits charged.';

export async function deleteWorkflowHandler(args: z.infer<typeof deleteWorkflowSchema>, ctx: ToolContext): Promise<ToolResult> {
  try {
    // Verify ownership
    const { data: existing, error: fetchErr } = await ctx.supabase
      .from('workflows')
      .select('id, name')
      .eq('id', args.workflow_id)
      .eq('workspace_id', ctx.workspaceId)
      .single();

    if (fetchErr || !existing) throw new Error('Workflow not found');

    const { error } = await ctx.supabase
      .from('workflows')
      .delete()
      .eq('id', args.workflow_id);

    if (error) throw new Error(error.message);

    return ok({
      deleted: true,
      workflow_id: args.workflow_id,
      name: existing.name,
    });
  } catch (e) {
    return err(e instanceof Error ? e.message : 'Failed to delete workflow');
  }
}
