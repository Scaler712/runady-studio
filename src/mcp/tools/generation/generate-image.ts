import { z } from 'zod';
import type { ToolContext, ToolResult } from '../../types';
import { ok, err } from '../../types';
import { callApi } from '../../utils';

export const generateImageSchema = z.object({
  prompt: z.string().describe('Image generation prompt'),
  model: z.enum(['nano-banana-2', 'gpt-image-2', 'z-image-turbo'])
    .default('nano-banana-2')
    .describe('Image model. nano-banana-2 (quality, cheap), gpt-image-2 (best text/faces), z-image-turbo (fast).'),
  aspect_ratio: z.enum(['1:1', '16:9', '9:16', '4:5', '5:4', '3:2', '2:3', '4:3', '3:4', '21:9']).optional()
    .describe('Aspect ratio (default 1:1)'),
  quality: z.enum(['low', 'medium', 'high']).optional()
    .describe('Quality tier for gpt-image-2 (default high). Ignored by other models.'),
  style: z.string().optional().describe('Style guidance (e.g., "photorealistic", "anime", "oil painting")'),
  negative_prompt: z.string().optional().describe('What to avoid in the image'),
});

export const generateImageDescription =
  'Generate an image using 12+ AI models. Returns the image URL directly. ' +
  'Models: nano-banana-2 (Kie.ai, fast, cheap), gpt-image-2 (fal/OpenAI, best text rendering), z-image-turbo (WaveSpeed, fastest). ' +
  'See runady://models/image for full catalog.';

export async function generateImageHandler(args: z.infer<typeof generateImageSchema>, ctx: ToolContext): Promise<ToolResult> {
  try {
    const data = await callApi(ctx, '/api/generate-image', {
      body: {
        prompt: args.prompt,
        model: args.model,
        aspect_ratio: args.aspect_ratio || '1:1',
        quality: args.quality,
        style: args.style,
        negativePrompt: args.negative_prompt,
      },
    }) as Record<string, unknown>;

    return ok({
      url: data.url || data.imageUrl,
      model: args.model,
      ...data,
    });
  } catch (e) {
    return err(e instanceof Error ? e.message : 'Image generation failed');
  }
}
