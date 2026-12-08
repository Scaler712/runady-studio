import { z } from 'zod';
import type { ToolContext, ToolResult } from '../../types';
import { ok, err } from '../../types';

// Clone a built-in workflow template (the same catalog as the /templates page)
// into the user's workspace as a ready-to-run workflow. Mirrors the page's
// "Use Template" flow: normalize node types, infer target handles, auto-layout.

export const cloneTemplateSchema = z.object({
  template_id: z
    .string()
    .describe('Template id from list_workflow_templates, e.g. "framework-pas"'),
  name: z.string().optional().describe('Optional name for the new workflow (defaults to the template name)'),
});

export const cloneTemplateDescription =
  'Clone a built-in workflow template into your workspace as a new editable workflow. Call list_workflow_templates first to see available template ids. Returns the new workflow id — open it in the editor or execute it with run_workflow. Free — no credits charged.';

export async function cloneTemplateHandler(
  args: z.infer<typeof cloneTemplateSchema>,
  ctx: ToolContext,
): Promise<ToolResult> {
  try {
    const [{ getJsonTemplateById, JSON_TEMPLATES }, { NODE_CATALOG }, { autoLayout }, { prepareTemplateJson }] = await Promise.all([
      import('../../../lib/workflows/json-templates'),
      import('../../../lib/workflows/constants'),
      import('../../../lib/workflows/auto-layout'),
      import('../../../lib/workflows/template-prepare'),
    ]);

    const template = getJsonTemplateById(args.template_id);
    if (!template || !template.json) {
      const available = JSON_TEMPLATES.filter((t) => t.status === 'available').map((t) => t.id);
      return err(
        `Unknown template "${args.template_id}". Available ids: ${available.join(', ')}`,
      );
    }

    const { nodes: normalizedNodes, edges } = prepareTemplateJson(
      template.json,
      NODE_CATALOG as unknown as Parameters<typeof prepareTemplateJson>[1],
    );

    const positions = autoLayout(
      normalizedNodes.map((n) => ({ id: n.id as string, type: n.type as never })),
      edges.map((e) => ({ source: e.source as string, target: e.target as string })),
    );
    const laidOutNodes = normalizedNodes.map((node) => ({
      ...node,
      position: positions[node.id as string] ?? node.position ?? { x: 0, y: 0 },
    }));

    const { data: created, error } = await ctx.supabase
      .from('workflows')
      .insert({
        name: args.name || template.name,
        description: template.description,
        nodes: laidOutNodes,
        edges,
        user_id: ctx.userId,
        workspace_id: ctx.workspaceId,
        source_template_id: template.id,
      })
      .select('id, name, created_at')
      .single();

    if (error) throw new Error(error.message);

    return ok({
      id: created.id,
      name: created.name,
      created_at: created.created_at,
      node_count: laidOutNodes.length,
      edge_count: edges.length,
      source_template: template.id,
      next_steps:
        'Open the workflow in the Runady editor to customize, or call get_workflow to inspect nodes, then run_workflow to execute.',
    });
  } catch (e) {
    return err(e instanceof Error ? e.message : 'Failed to clone template');
  }
}

// ---------------------------------------------------------------------------
// list_workflow_templates — catalog metadata (the /templates page catalog)
// ---------------------------------------------------------------------------

export const listWorkflowTemplatesSchema = z.object({
  folder: z
    .string()
    .optional()
    .describe('Filter by folder slug: ad-frameworks | personal | ecommerce | saas | info | local-services | affiliates | personal-brand'),
});

export const listWorkflowTemplatesDescription =
  'List the built-in workflow template catalog (UGC ads, talking heads, podcasts, product reveals…). Returns ids for clone_template. Free — no credits charged.';

export async function listWorkflowTemplatesHandler(
  args: z.infer<typeof listWorkflowTemplatesSchema>,
  _ctx: ToolContext,
): Promise<ToolResult> {
  try {
    const { JSON_TEMPLATES } = await import('../../../lib/workflows/json-templates');
    const available = JSON_TEMPLATES.filter((t) => t.status === 'available').filter(
      (t) => !args.folder || t.folder === args.folder,
    );
    return ok({
      count: available.length,
      templates: available.map((t) => ({
        id: t.id,
        name: t.name,
        description: t.description,
        folder: t.folder,
        node_count: t.nodeCount,
      })),
      note: 'Use clone_template(template_id) to copy one into your workspace.',
    });
  } catch (e) {
    return err(e instanceof Error ? e.message : 'Failed to list workflow templates');
  }
}
