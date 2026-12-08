import { z } from 'zod';
import type { ToolContext, ToolResult } from '../../types';
import { ok, err } from '../../types';
import { callApi } from '../../utils';

export const generateScriptSchema = z.object({
  product_name: z.string().describe('Product or brand name'),
  product_description: z.string().describe('Brief product description'),
  target_audience: z.string().optional().describe('Target audience description'),
  hook_type: z.string().optional().describe('Hook style (e.g., "question", "statistic", "controversy", "story")'),
  tone: z.string().optional().describe('Tone (e.g., "casual", "professional", "urgent", "funny")'),
  duration_target: z.number().optional().describe('Target duration in seconds (15, 30, 60)'),
});

export const generateScriptDescription =
  'Generate a video ad script with hook, body, and CTA optimized for social media. COST: 2-10cr depending on model.';

export async function generateScriptHandler(args: z.infer<typeof generateScriptSchema>, ctx: ToolContext): Promise<ToolResult> {
  try {
    const data = await callApi(ctx, '/api/generate-script-ai', {
      body: {
        productName: args.product_name,
        productDescription: args.product_description,
        targetAudience: args.target_audience,
        hookType: args.hook_type,
        tone: args.tone,
        durationTarget: args.duration_target,
      },
    }) as Record<string, unknown>;

    return ok(data);
  } catch (e) {
    return err(e instanceof Error ? e.message : 'Script generation failed');
  }
}
