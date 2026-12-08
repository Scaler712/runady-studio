import { z } from 'zod';
import type { ToolContext, ToolResult } from '../../types';
import { ok, err } from '../../types';
import { callApi } from '../../utils';

export const suggestAudienceSchema = z.object({
  product_name: z.string().describe('Product or brand name'),
  niche: z.string().describe('Product niche or category'),
  product_description: z.string().optional().describe('Brief product description'),
});

export const suggestAudienceDescription =
  'AI-suggest target audiences for a product — demographics, interests, pain points. COST: ~2cr.';

export async function suggestAudienceHandler(args: z.infer<typeof suggestAudienceSchema>, ctx: ToolContext): Promise<ToolResult> {
  try {
    const data = await callApi(ctx, '/api/suggest-audience', {
      body: {
        productName: args.product_name,
        niche: args.niche,
        productDescription: args.product_description,
      },
    }) as Record<string, unknown>;

    return ok(data);
  } catch (e) {
    return err(e instanceof Error ? e.message : 'Audience suggestion failed');
  }
}
