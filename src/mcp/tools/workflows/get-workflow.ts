import { z } from 'zod';
import type { ToolContext, ToolResult } from '../../types';
import { ok, err } from '../../types';

export const getWorkflowSchema = z.object({
  workflow_id: z.string().describe('Workflow ID'),
});

export const getWorkflowDescription =
  'Get full workflow details — all nodes, edges, and configuration. Free — no credits charged.';

export async function getWorkflowHandler(args: z.infer<typeof getWorkflowSchema>, ctx: ToolContext): Promise<ToolResult> {
  try {
    const { data, error } = await ctx.supabase
      .from('workflows')
      .select('*')
      .eq('id', args.workflow_id)
      .eq('workspace_id', ctx.workspaceId)
      .single();

    if (error || !data) throw new Error('Workflow not found');

    return ok({
      id: data.id,
      name: data.name,
      description: data.description,
      nodes: data.nodes,
      edges: data.edges,
      node_count: Array.isArray(data.nodes) ? data.nodes.length : 0,
    });
  } catch (e) {
    return err(e instanceof Error ? e.message : 'Failed to get workflow');
  }
}
