import { z } from 'zod';
import type { ToolContext, ToolResult } from '../../types';
import { ok, err } from '../../types';

export const listVoicesSchema = z.object({
  provider: z.enum(['all', 'elevenlabs', 'minimax', 'kokoro']).default('all')
    .describe('Filter by voice provider'),
});

export const listVoicesDescription =
  'List all available voices — your cloned voices and provider presets. Free — no credits charged.';

export async function listVoicesHandler(args: z.infer<typeof listVoicesSchema>, ctx: ToolContext): Promise<ToolResult> {
  try {
    let query = ctx.supabase
      .from('character_voices')
      .select('id, name, provider, provider_voice_id, creation_method, sample_audio_url, created_at')
      .eq('workspace_id', ctx.workspaceId);

    if (args.provider !== 'all') {
      query = query.eq('provider', args.provider);
    }

    const { data, error } = await query.order('created_at', { ascending: false });

    if (error) throw new Error(error.message);

    return ok({
      voices: (data || []).map((v) => ({
        id: v.id,
        name: v.name,
        provider: v.provider,
        voice_id: v.provider_voice_id,
        is_cloned: v.creation_method === 'cloned',
        preview_url: v.sample_audio_url,
      })),
      count: data?.length || 0,
    });
  } catch (e) {
    return err(e instanceof Error ? e.message : 'Failed to list voices');
  }
}
