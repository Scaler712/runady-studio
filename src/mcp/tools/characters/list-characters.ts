import { z } from 'zod';
import type { ToolContext, ToolResult } from '../../types';
import { ok, err } from '../../types';

export const listCharactersSchema = z.object({});

export const listCharactersDescription =
  'List all AI characters in your workspace. Returns name, niche, status, and image URL for each. Free — no credits charged.';

export async function listCharactersHandler(_args: z.infer<typeof listCharactersSchema>, ctx: ToolContext): Promise<ToolResult> {
  try {
    const { data, error } = await ctx.supabase
      .from('influencers')
      .select('id, name, niche, status, avatar_url, created_at')
      .eq('workspace_id', ctx.workspaceId)
      .order('created_at', { ascending: false });

    if (error) throw new Error(error.message);

    return ok({
      characters: (data || []).map((c) => ({
        id: c.id,
        name: c.name,
        niche: c.niche,
        status: c.status,
        image_url: c.avatar_url,
        created: c.created_at,
      })),
      count: data?.length || 0,
    });
  } catch (e) {
    return err(e instanceof Error ? e.message : 'Failed to list characters');
  }
}
