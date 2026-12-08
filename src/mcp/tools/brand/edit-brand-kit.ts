import { z } from 'zod';
import type { ToolContext, ToolResult } from '../../types';
import { ok, err } from '../../types';

// Editable identity/tone fields only — colors/logos/fonts are managed in the UI.
export const editBrandKitSchema = z.object({
  business_name: z.string().optional().describe('Business / brand name'),
  business_description: z.string().optional().describe('What the business does'),
  target_audience: z.string().optional().describe('Who the brand sells to'),
  unique_value_proposition: z.string().optional().describe('The core differentiator'),
  tone_of_voice: z.string().optional().describe('Voice & tone guidance for copy'),
  guidelines: z.string().optional().describe('General brand guidelines'),
  style_notes: z.string().optional().describe('Visual / stylistic notes'),
  taglines: z.array(z.string()).optional().describe('Approved taglines'),
  ctas: z.array(z.string()).optional().describe('Approved calls-to-action'),
  headlines: z.array(z.string()).optional().describe('Approved headlines'),
  dos: z.array(z.string()).optional().describe('Words/phrases to use (brand vocabulary)'),
  donts: z.array(z.string()).optional().describe('Tones/phrases to avoid'),
});

export const editBrandKitDescription =
  'Update the workspace brand kit identity and tone (business info, USP, tone of voice, approved taglines/CTAs/headlines, do/don\'t guidance). Only provided fields change. Creates a default brand kit if none exists. Free — no credits charged.';

export async function editBrandKitHandler(
  args: z.infer<typeof editBrandKitSchema>,
  ctx: ToolContext,
): Promise<ToolResult> {
  try {
    // Map agent-facing names → column names.
    const updates: Record<string, unknown> = {};
    if (args.business_name !== undefined) updates.business_name = args.business_name;
    if (args.business_description !== undefined) updates.business_description = args.business_description;
    if (args.target_audience !== undefined) updates.target_audience = args.target_audience;
    if (args.unique_value_proposition !== undefined) updates.unique_value_proposition = args.unique_value_proposition;
    if (args.tone_of_voice !== undefined) updates.tone_of_voice = args.tone_of_voice;
    if (args.guidelines !== undefined) updates.guidelines = args.guidelines;
    if (args.style_notes !== undefined) updates.style_notes = args.style_notes;
    if (args.taglines !== undefined) updates.taglines = args.taglines;
    if (args.ctas !== undefined) updates.ctas = args.ctas;
    if (args.headlines !== undefined) updates.headlines = args.headlines;
    if (args.dos !== undefined) updates.brand_names = args.dos;
    if (args.donts !== undefined) updates.negative_audience_tones = args.donts;

    if (Object.keys(updates).length === 0) {
      return err('No fields provided to update.');
    }
    updates.updated_at = new Date().toISOString();

    // Find existing default kit
    const { data: kits } = await ctx.supabase
      .from('brand_kits')
      .select('id')
      .eq('workspace_id', ctx.workspaceId)
      .order('is_default', { ascending: false })
      .limit(1);

    let kitId = kits?.[0]?.id as string | undefined;

    if (kitId) {
      const { error } = await ctx.supabase.from('brand_kits').update(updates).eq('id', kitId);
      if (error) throw new Error(error.message);
    } else {
      const { data, error } = await ctx.supabase
        .from('brand_kits')
        .insert({
          workspace_id: ctx.workspaceId,
          user_id: ctx.userId,
          name: (args.business_name as string) || 'My Brand',
          is_default: true,
          ...updates,
        })
        .select('id')
        .single();
      if (error) throw new Error(error.message);
      kitId = data.id;
    }

    return ok({ id: kitId, updated_fields: Object.keys(updates).filter((k) => k !== 'updated_at') });
  } catch (e) {
    return err(e instanceof Error ? e.message : 'Failed to edit brand kit');
  }
}
