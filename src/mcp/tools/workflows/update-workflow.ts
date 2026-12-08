import { z } from 'zod';
import type { ToolContext, ToolResult } from '../../types';
import { ok, err } from '../../types';

const nodeSchema = z.object({
  id: z.string().describe('Node ID (must match existing or be new)'),
  type: z.string().describe('Node type'),
  label: z.string().describe('Display label'),
  config: z.record(z.string(), z.unknown()).default({}).describe('Node-specific configuration'),
  position: z.object({
    x: z.number(),
    y: z.number(),
  }).describe('Canvas position { x, y }'),
});

const edgeSchema = z.object({
  id: z.string().optional().describe('Edge ID'),
  source: z.string().describe('Source node ID'),
  target: z.string().describe('Target node ID'),
  sourceHandle: z.string().optional(),
  targetHandle: z.string().optional(),
});

export const updateWorkflowSchema = z.object({
  workflow_id: z.string().describe('Workflow ID to update'),
  name: z.string().optional().describe('New workflow name'),
  description: z.string().optional().describe('New description'),
  nodes: z.array(nodeSchema).optional().describe('Full replacement node array'),
  edges: z.array(edgeSchema).optional().describe('Full replacement edge array'),
});

export const updateWorkflowDescription =
  'Update an existing workflow — change name, description, nodes, or edges. ' +
  'When updating nodes/edges, provide the FULL array (replaces existing). Free — no credits charged.';

export async function updateWorkflowHandler(args: z.infer<typeof updateWorkflowSchema>, ctx: ToolContext): Promise<ToolResult> {
  try {
    // Verify ownership
    const { data: existing, error: fetchErr } = await ctx.supabase
      .from('workflows')
      .select('id')
      .eq('id', args.workflow_id)
      .eq('workspace_id', ctx.workspaceId)
      .single();

    if (fetchErr || !existing) throw new Error('Workflow not found');

    const updates: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };

    if (args.name !== undefined) updates.name = args.name;
    if (args.description !== undefined) updates.description = args.description;

    if (args.nodes) {
      updates.nodes = args.nodes.map((n) => ({
        id: n.id,
        type: n.type,
        position: n.position,
        data: { label: n.label, config: n.config },
      }));
    }

    if (args.edges) {
      updates.edges = args.edges.map((e, i) => ({
        id: e.id || `edge-${i + 1}`,
        source: e.source,
        target: e.target,
        sourceHandle: e.sourceHandle || undefined,
        targetHandle: e.targetHandle || undefined,
      }));
    }

    const { data, error } = await ctx.supabase
      .from('workflows')
      .update(updates)
      .eq('id', args.workflow_id)
      .select('id, name, updated_at')
      .single();

    if (error) throw new Error(error.message);

    return ok({
      id: data.id,
      name: data.name,
      updated_at: data.updated_at,
    });
  } catch (e) {
    return err(e instanceof Error ? e.message : 'Failed to update workflow');
  }
}
