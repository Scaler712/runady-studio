import { z } from 'zod';
import type { ToolContext, ToolResult } from '../../types';
import { ok, err } from '../../types';
import { callApi } from '../../utils';

export const generateConceptsSchema = z.object({
  niche: z.string().describe('Content niche to generate character concepts for'),
  count: z.number().min(1).max(5).default(3).describe('Number of concepts to generate'),
  style_preferences: z.string().optional().describe('Style preferences (e.g., "professional", "edgy", "friendly")'),
});

export const generateConceptsDescription =
  'AI-generate character concept ideas for a given niche. Returns name, appearance, personality for each concept. COST: ~4cr.';

export async function generateConceptsHandler(args: z.infer<typeof generateConceptsSchema>, ctx: ToolContext): Promise<ToolResult> {
  try {
    const data = await callApi(ctx, '/api/characters/generate-concepts', {
      body: {
        niche: args.niche,
        count: args.count,
        stylePreferences: args.style_preferences,
      },
    }) as Record<string, unknown>;

    return ok(data);
  } catch (e) {
    return err(e instanceof Error ? e.message : 'Concept generation failed');
  }
}
