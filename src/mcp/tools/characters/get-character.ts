import { z } from 'zod';
import type { ToolContext, ToolResult } from '../../types';
import { ok, err } from '../../types';

export const getCharacterSchema = z.object({
  character_id: z.string().describe('Character/influencer ID'),
});

export const getCharacterDescription =
  'Get full details for a character — appearance, personality, images, voice. Free — no credits charged.';

export async function getCharacterHandler(args: z.infer<typeof getCharacterSchema>, ctx: ToolContext): Promise<ToolResult> {
  try {
    const { data, error } = await ctx.supabase
      .from('influencers')
      .select('*')
      .eq('id', args.character_id)
      .eq('workspace_id', ctx.workspaceId)
      .single();

    if (error || !data) throw new Error('Character not found');

    // Get images
    const { data: images } = await ctx.supabase
      .from('influencer_character_images')
      .select('id, image_url, image_type, is_primary')
      .eq('character_id', args.character_id);

    return ok({
      id: data.id,
      name: data.name,
      niche: data.niche,
      status: data.status,
      appearance: data.appearance,
      personality: data.personality,
      voice_notes: data.voice_notes,
      content_pillars: data.content_pillars,
      avatar_url: data.avatar_url,
      images: (images || []).map((img) => ({
        id: img.id,
        url: img.image_url,
        type: img.image_type,
        is_primary: img.is_primary,
      })),
    });
  } catch (e) {
    return err(e instanceof Error ? e.message : 'Failed to get character');
  }
}
