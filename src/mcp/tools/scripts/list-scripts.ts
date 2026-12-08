import { z } from 'zod';
import type { ToolContext, ToolResult } from '../../types';
import { ok, err } from '../../types';

export const listScriptsSchema = z.object({
  limit: z.number().min(1).max(50).default(20).describe('Number of scripts to return'),
});

export const listScriptsDescription =
  'List your saved scripts. Free — no credits charged.';

export async function listScriptsHandler(args: z.infer<typeof listScriptsSchema>, ctx: ToolContext): Promise<ToolResult> {
  try {
    const { data, error } = await ctx.supabase
      .from('influencer_scripts')
      .select('id, title, hook, body, close, full_script, script_type, status, created_at')
      .eq('workspace_id', ctx.workspaceId)
      .order('created_at', { ascending: false })
      .limit(args.limit);

    if (error) throw new Error(error.message);

    return ok({
      scripts: data || [],
      count: data?.length || 0,
    });
  } catch (e) {
    return err(e instanceof Error ? e.message : 'Failed to list scripts');
  }
}
