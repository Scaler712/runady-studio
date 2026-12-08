import { z } from 'zod';
import type { ToolContext, ToolResult } from '../../types';
import { ok, err } from '../../types';
import { callApi } from '../../utils';

export const generateBibleSchema = z.object({
  character_id: z.string().describe('Character ID to generate bible for'),
});

export const generateBibleDescription =
  'Generate a full character bible — detailed appearance, personality, voice notes, content pillars, and prompt templates. COST: ~10cr.';

export async function generateBibleHandler(args: z.infer<typeof generateBibleSchema>, ctx: ToolContext): Promise<ToolResult> {
  try {
    const data = await callApi(ctx, '/api/characters/generate-bible', {
      body: { characterId: args.character_id },
    }) as Record<string, unknown>;

    return ok(data);
  } catch (e) {
    return err(e instanceof Error ? e.message : 'Bible generation failed');
  }
}
