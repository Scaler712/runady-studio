import { z } from 'zod';
import type { ToolContext, ToolResult } from '../../types';
import { ok, err } from '../../types';

export const listWorkflowsSchema = z.object({
  limit: z.number().min(1).max(50).default(20).describe('Number of workflows to return'),
});

export const listWorkflowsDescription =
  'List your saved workflows. Returns name, node count, and last run time. Free — no credits charged.';

export async function listWorkflowsHandler(args: z.infer<typeof listWorkflowsSchema>, ctx: ToolContext): Promise<ToolResult> {
  try {
    const { data, error } = await ctx.supabase
      .from('workflows')
      .select('id, name, description, created_at, updated_at')
      .eq('workspace_id', ctx.workspaceId)
      .order('updated_at', { ascending: false })
      .limit(args.limit);

    if (error) throw new Error(error.message);

    return ok({
      workflows: data || [],
      count: data?.length || 0,
    });
  } catch (e) {
    return err(e instanceof Error ? e.message : 'Failed to list workflows');
  }
}
