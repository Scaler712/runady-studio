import { z } from 'zod';
import type { ToolContext, ToolResult } from '../../types';
import { ok, err } from '../../types';

export const getBrandKitSchema = z.object({});

export const getBrandKitDescription =
  "Get the workspace brand kit — identity (name, business, USP, tone of voice), colors/fonts, approved copy (taglines, CTAs, headlines), do/don't guidance, and the product catalog. Read this before writing ad copy or scripts so output matches the brand. For characters and voices use list_characters / list_voices. Free — no credits charged.";

export async function getBrandKitHandler(
  _args: z.infer<typeof getBrandKitSchema>,
  ctx: ToolContext,
): Promise<ToolResult> {
  try {
    const { data: kits, error } = await ctx.supabase
      .from('brand_kits')
      .select('*')
      .eq('workspace_id', ctx.workspaceId)
      .order('is_default', { ascending: false })
      .limit(1);

    if (error) throw new Error(error.message);
    const kit = kits?.[0];

    if (!kit) {
      return ok({
        needs_setup: true,
        note: 'No brand kit configured. The user can set one up at /brand-kit.',
      });
    }

    const { data: products } = await ctx.supabase
      .from('workspace_products')
      .select('name, description, price, features, benefits, target_audience, product_url')
      .eq('workspace_id', ctx.workspaceId);

    return ok({
      brand: {
        name: kit.name,
        business_name: kit.business_name,
        business_description: kit.business_description,
        target_audience: kit.target_audience,
        unique_value_proposition: kit.unique_value_proposition,
        tone_of_voice: kit.tone_of_voice,
        guidelines: kit.guidelines,
        style_notes: kit.style_notes,
        colors: {
          primary: kit.primary_color,
          secondary: kit.secondary_color,
          accent: kit.accent_color,
        },
        fonts: { primary: kit.font_primary, secondary: kit.font_secondary },
        taglines: kit.taglines || [],
        headlines: kit.headlines || [],
        ctas: kit.ctas || [],
        offers: kit.offers || [],
        dos: kit.brand_names || [],
        donts: kit.negative_audience_tones || [],
      },
      products: (products || []).map((p) => ({
        name: p.name,
        description: p.description,
        price: p.price,
        features: p.features || [],
        benefits: p.benefits || [],
        target_audience: p.target_audience,
        url: p.product_url,
      })),
      note: 'For characters and voices, use list_characters and list_voices.',
    });
  } catch (e) {
    return err(e instanceof Error ? e.message : 'Failed to get brand kit');
  }
}
