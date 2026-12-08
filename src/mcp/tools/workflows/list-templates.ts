import { z } from 'zod';
import type { ToolContext, ToolResult } from '../../types';
import { ok, err } from '../../types';

export const listTemplatesSchema = z.object({});

export const listTemplatesDescription =
  'List available workflow templates — pre-built pipelines you can run with inputs. Free — no credits charged.';

export async function listTemplatesHandler(_args: z.infer<typeof listTemplatesSchema>, ctx: ToolContext): Promise<ToolResult> {
  try {
    const { data, error } = await ctx.supabase
      .from('influencer_templates')
      .select('id, name, reference_images, generation_settings, created_at')
      .eq('user_id', ctx.userId)
      .order('created_at', { ascending: false });

    if (error) throw new Error(error.message);

    return ok({
      templates: data || [],
      count: data?.length || 0,
    });
  } catch (e) {
    return err(e instanceof Error ? e.message : 'Failed to list templates');
  }
}
