import { z } from 'zod';
import type { ToolContext, ToolResult } from '../../types';
import { ok, err } from '../../types';
import { callApi } from '../../utils';

export const scrapeInstagramSchema = z.object({
  url: z.string().describe('Instagram post, reel, or profile URL'),
});

export const scrapeInstagramDescription =
  'Scrape an Instagram post or profile for content research — captions, metadata, engagement. COST: ~2cr.';

export async function scrapeInstagramHandler(args: z.infer<typeof scrapeInstagramSchema>, ctx: ToolContext): Promise<ToolResult> {
  try {
    const data = await callApi(ctx, '/api/instagram/scrape', {
      body: { url: args.url },
    }) as Record<string, unknown>;

    return ok(data);
  } catch (e) {
    return err(e instanceof Error ? e.message : 'Instagram scrape failed');
  }
}
