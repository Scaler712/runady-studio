import { z } from 'zod';
import type { ToolContext, ToolResult } from '../../types';
import { ok, err } from '../../types';
import { callApi } from '../../utils';

export const createCharacterSchema = z.object({
  name: z.string().describe('Character name'),
  niche: z.string().describe('Content niche (e.g., "fitness", "tech review", "beauty")'),
  appearance: z.string().optional().describe('Physical appearance description'),
  personality: z.string().optional().describe('Personality traits and speaking style'),
  gender: z.enum(['male', 'female', 'non-binary']).optional().describe('Character gender'),
});

export const createCharacterDescription =
  'Create a new AI character/influencer. Free — no credits charged for creation.';

export async function createCharacterHandler(args: z.infer<typeof createCharacterSchema>, ctx: ToolContext): Promise<ToolResult> {
  try {
    const data = await callApi(ctx, '/api/characters', {
      body: {
        name: args.name,
        niche: args.niche,
        appearance: args.appearance,
        personality: args.personality,
        gender: args.gender,
      },
    }) as Record<string, unknown>;

    return ok({
      character_id: data.id || (data.character as Record<string, unknown>)?.id,
      name: args.name,
      message: `Character "${args.name}" created. Use generate_concepts or generate_bible to flesh out the character.`,
      ...data,
    });
  } catch (e) {
    return err(e instanceof Error ? e.message : 'Failed to create character');
  }
}
