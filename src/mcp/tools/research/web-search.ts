import { z } from 'zod';
import type { ToolContext, ToolResult } from '../../types';
import { ok, err } from '../../types';
import { callApi } from '../../utils';

export const webSearchSchema = z.object({
  url: z.string().describe('URL to fetch and extract content from'),
});

export const webSearchDescription =
  'Fetch and extract content from a web URL — text, title, metadata. COST: ~2cr.';

export async function webSearchHandler(args: z.infer<typeof webSearchSchema>, ctx: ToolContext): Promise<ToolResult> {
  try {
    const data = await callApi(ctx, '/api/workflows/content-reference', {
      body: { url: args.url, platform: 'web' },
    }) as Record<string, unknown>;

    return ok(data);
  } catch (e) {
    return err(e instanceof Error ? e.message : 'Web fetch failed');
  }
}
