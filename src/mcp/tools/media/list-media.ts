import { z } from 'zod';
import type { ToolContext, ToolResult } from '../../types';
import { ok, err } from '../../types';

export const listMediaSchema = z.object({
  type: z.enum(['all', 'image', 'video', 'audio']).default('all').describe('Filter by media type'),
  limit: z.number().min(1).max(50).default(20).describe('Number of items to return'),
});

export const listMediaDescription =
  'List media items in your library. Free — no credits charged.';

export async function listMediaHandler(args: z.infer<typeof listMediaSchema>, ctx: ToolContext): Promise<ToolResult> {
  try {
    let query = ctx.supabase
      .from('media')
      .select('id, name, type, file_url, thumbnail_url, file_size, duration, created_at')
      .eq('workspace_id', ctx.workspaceId);

    if (args.type !== 'all') {
      query = query.eq('type', args.type);
    }

    const { data, error } = await query
      .order('created_at', { ascending: false })
      .limit(args.limit);

    if (error) throw new Error(error.message);

    return ok({
      media: data || [],
      count: data?.length || 0,
    });
  } catch (e) {
    return err(e instanceof Error ? e.message : 'Failed to list media');
  }
}
