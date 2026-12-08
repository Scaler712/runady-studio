import { z } from 'zod';
import type { ToolContext, ToolResult } from '../../types';
import { ok, err } from '../../types';

export const listOperatorsSchema = z.object({});

export const listOperatorsDescription =
  'List the workspace\'s saved operators — reusable AI workers (LLM presets with a role, model, and output format). Apply one to an LLM node or use it to drive analysis/triggers. Free — no credits charged.';

export async function listOperatorsHandler(
  _args: z.infer<typeof listOperatorsSchema>,
  ctx: ToolContext,
): Promise<ToolResult> {
  try {
    const { data, error } = await ctx.supabase
      .from('workspace_operators')
      .select('id, name, description, model, provider, output_format')
      .eq('workspace_id', ctx.workspaceId)
      .order('created_at', { ascending: false });
    if (error) {
      if (error.code === '42P01') return ok({ operators: [], note: 'Operators table not migrated yet.' });
      throw new Error(error.message);
    }
    return ok({ operators: data || [], count: data?.length || 0 });
  } catch (e) {
    return err(e instanceof Error ? e.message : 'Failed to list operators');
  }
}
