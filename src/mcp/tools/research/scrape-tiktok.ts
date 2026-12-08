import { z } from 'zod';
import type { ToolContext, ToolResult } from '../../types';
import { ok, err } from '../../types';
import { callApi } from '../../utils';

export const scrapeTiktokSchema = z.object({
  url: z.string().describe('TikTok video URL'),
});

export const scrapeTiktokDescription =
  'Scrape a TikTok video for content research — transcript, caption, metadata. COST: ~2cr.';

export async function scrapeTiktokHandler(args: z.infer<typeof scrapeTiktokSchema>, ctx: ToolContext): Promise<ToolResult> {
  try {
    const data = await callApi(ctx, '/api/workflows/content-reference', {
      body: { url: args.url, platform: 'tiktok' },
    }) as Record<string, unknown>;

    return ok(data);
  } catch (e) {
    return err(e instanceof Error ? e.message : 'TikTok scrape failed');
  }
}
