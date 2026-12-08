import { z } from 'zod';
import type { ToolContext, ToolResult } from '../../types';
import { ok, err } from '../../types';
import { callApi } from '../../utils';

export const upscaleSchema = z.object({
  image_url: z.string().url().describe('Image URL to upscale'),
  model: z.enum(['esrgan-upscale', 'topaz-upscale']).default('esrgan-upscale')
    .describe('Upscale model. esrgan=4cr (fast), topaz=10cr (best quality)'),
  scale: z.number().min(2).max(4).optional().describe('Scale factor (default 2x)'),
});

export const upscaleDescription =
  'Upscale an image to higher resolution using ESRGAN or Topaz. COSTS: esrgan=4cr, topaz=10cr.';

export async function upscaleHandler(args: z.infer<typeof upscaleSchema>, ctx: ToolContext): Promise<ToolResult> {
  try {
    const endpoint = args.model === 'topaz-upscale' ? '/api/topaz-upscale' : '/api/upscale';
    const data = await callApi(ctx, endpoint, {
      body: {
        imageUrl: args.image_url,
        scale: args.scale || 2,
      },
    }) as Record<string, unknown>;

    if (args.model === 'topaz-upscale' && data.taskId) {
      return ok({
        generation_id: data.taskId,
        status: 'processing',
        message: 'Topaz upscale started. Use check_status with type "upscale" to poll.',
        ...data,
      });
    }

    return ok({
      url: data.url || data.imageUrl,
      model: args.model,
      ...data,
    });
  } catch (e) {
    return err(e instanceof Error ? e.message : 'Upscale failed');
  }
}
