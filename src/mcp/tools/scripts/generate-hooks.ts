import { z } from 'zod';
import type { ToolContext, ToolResult } from '../../types';
import { ok, err } from '../../types';
import { callApi } from '../../utils';

export const generateHooksSchema = z.object({
  product_name: z.string().describe('Product or brand name'),
  niche: z.string().describe('Content niche'),
  count: z.number().min(1).max(15).default(5).describe('Number of hooks to generate'),
  hook_types: z.array(z.string()).optional().describe('Specific hook types to generate'),
});

export const generateHooksDescription =
  'Generate viral hooks for video ads. Returns multiple hooks with type classification. COST: 2-10cr.';

export async function generateHooksHandler(args: z.infer<typeof generateHooksSchema>, ctx: ToolContext): Promise<ToolResult> {
  try {
    const data = await callApi(ctx, '/api/generate-hooks-ai', {
      body: {
        productName: args.product_name,
        niche: args.niche,
        count: args.count,
        hookTypes: args.hook_types,
      },
    }) as Record<string, unknown>;

    return ok(data);
  } catch (e) {
    return err(e instanceof Error ? e.message : 'Hook generation failed');
  }
}
