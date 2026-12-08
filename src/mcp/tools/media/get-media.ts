import { z } from 'zod';
import type { ToolContext, ToolResult } from '../../types';
import { ok, err } from '../../types';

export const getMediaSchema = z.object({
  media_id: z.string().describe('Media item ID'),
});

export const getMediaDescription =
  'Get details for a media item — URL, type, metadata. Free — no credits charged.';

export async function getMediaHandler(args: z.infer<typeof getMediaSchema>, ctx: ToolContext): Promise<ToolResult> {
  try {
    const { data, error } = await ctx.supabase
      .from('media')
      .select('*')
      .eq('id', args.media_id)
      .eq('workspace_id', ctx.workspaceId)
      .single();

    if (error || !data) throw new Error('Media item not found');

    return ok(data);
  } catch (e) {
    return err(e instanceof Error ? e.message : 'Failed to get media');
  }
}
