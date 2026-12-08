import { z } from 'zod';
import type { ToolContext, ToolResult } from '../../types';
import { ok, err } from '../../types';
import { callApi } from '../../utils';

export const analyzeProductSchema = z.object({
  product_url: z.string().url().optional().describe('Product page URL to analyze'),
  product_image_url: z.string().url().optional().describe('Product image URL for vision analysis'),
  product_description: z.string().optional().describe('Product description text to analyze'),
});

export const analyzeProductDescription =
  'AI-analyze a product for ad creation — extracts features, benefits, target audience, USPs. Provide a URL, image, or description. COST: 2-6cr.';

export async function analyzeProductHandler(args: z.infer<typeof analyzeProductSchema>, ctx: ToolContext): Promise<ToolResult> {
  try {
    const data = await callApi(ctx, '/api/analyze-product', {
      body: {
        productUrl: args.product_url,
        productImageUrl: args.product_image_url,
        productDescription: args.product_description,
      },
    }) as Record<string, unknown>;

    return ok(data);
  } catch (e) {
    return err(e instanceof Error ? e.message : 'Product analysis failed');
  }
}
