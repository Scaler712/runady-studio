import { z } from 'zod';
import type { ToolContext, ToolResult } from '../../types';
import { ok, err } from '../../types';
import { callApi } from '../../utils';

export const buildPromptSchema = z.object({
  character_id: z.string().describe('Character ID'),
  scene_description: z.string().optional().describe('Scene context for the video prompt'),
  action: z.string().optional().describe('What the character should be doing'),
});

export const buildPromptDescription =
  'Build an optimized video generation prompt for a character. Combines character bible with scene description. COST: ~2cr.';

export async function buildPromptHandler(args: z.infer<typeof buildPromptSchema>, ctx: ToolContext): Promise<ToolResult> {
  try {
    const data = await callApi(ctx, '/api/characters/build-prompt', {
      body: {
        characterId: args.character_id,
        sceneDescription: args.scene_description,
        action: args.action,
      },
    }) as Record<string, unknown>;

    return ok(data);
  } catch (e) {
    return err(e instanceof Error ? e.message : 'Prompt building failed');
  }
}
