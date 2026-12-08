import { z } from 'zod';
import type { ToolContext, ToolResult } from '../../types';
import { ok, err } from '../../types';
import { callApi } from '../../utils';

export const removeBackgroundSchema = z.object({
  image_url: z.string().url().describe('Image URL to remove background from'),
});

export const removeBackgroundDescription =
  'Remove the background from an image. Returns the image URL with transparent background. COST: ~4cr.';

export async function removeBackgroundHandler(args: z.infer<typeof removeBackgroundSchema>, ctx: ToolContext): Promise<ToolResult> {
  try {
    const data = await callApi(ctx, '/api/remove-bg', {
      body: { imageUrl: args.image_url },
    }) as Record<string, unknown>;

    if (data.taskId) {
      return ok({
        generation_id: data.taskId,
        status: 'processing',
        message: 'Background removal started. Use check_status to poll.',
        ...data,
      });
    }

    return ok({
      url: data.url || data.imageUrl,
      ...data,
    });
  } catch (e) {
    return err(e instanceof Error ? e.message : 'Background removal failed');
  }
}
