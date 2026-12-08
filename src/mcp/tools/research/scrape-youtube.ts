import { z } from 'zod';
import type { ToolContext, ToolResult } from '../../types';
import { ok, err } from '../../types';
import { callApi } from '../../utils';

export const scrapeYoutubeSchema = z.object({
  url: z.string().describe('YouTube video URL'),
});

export const scrapeYoutubeDescription =
  'Scrape a YouTube video for content research — transcript, title, description. COST: ~2cr.';

export async function scrapeYoutubeHandler(args: z.infer<typeof scrapeYoutubeSchema>, ctx: ToolContext): Promise<ToolResult> {
  try {
    const data = await callApi(ctx, '/api/workflows/content-reference', {
      body: { url: args.url, platform: 'youtube' },
    }) as Record<string, unknown>;

    return ok(data);
  } catch (e) {
    return err(e instanceof Error ? e.message : 'YouTube scrape failed');
  }
}
