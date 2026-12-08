import { z } from 'zod';
import type { ToolContext, ToolResult } from '../../types';
import { ok, err } from '../../types';
import { callApi } from '../../utils';

export const enhancePromptSchema = z.object({
  prompt: z.string().describe('The prompt to enhance'),
  type: z.enum(['video', 'image']).default('video').describe('Type of prompt to enhance'),
});

export const enhancePromptDescription =
  'AI-enhance a generation prompt for better results. Adds detail, style cues, and technical guidance. COST: ~2cr.';

export async function enhancePromptHandler(args: z.infer<typeof enhancePromptSchema>, ctx: ToolContext): Promise<ToolResult> {
  try {
    const data = await callApi(ctx, '/api/enhance-prompt', {
      body: {
        prompt: args.prompt,
        type: args.type,
      },
    }) as Record<string, unknown>;

    return ok(data);
  } catch (e) {
    return err(e instanceof Error ? e.message : 'Prompt enhancement failed');
  }
}
