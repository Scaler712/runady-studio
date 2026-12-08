import { z } from 'zod';
import type { ToolContext, ToolResult } from '../../types';
import { ok, err } from '../../types';
import { callApi } from '../../utils';

export const faceSwapSchema = z.object({
  source_url: z.string().url().describe('Source face image URL (the face to swap IN)'),
  target_url: z.string().url().describe('Target image/video URL (the media to swap face ON)'),
});

export const faceSwapDescription =
  'Swap a face in an image or video. Provide a source face image and a target image/video. Returns generation ID for polling. COST: 8cr.';

export async function faceSwapHandler(args: z.infer<typeof faceSwapSchema>, ctx: ToolContext): Promise<ToolResult> {
  try {
    const data = await callApi(ctx, '/api/face-swap', {
      body: {
        sourceFaceUrl: args.source_url,
        targetUrl: args.target_url,
        targetType: 'image',
      },
      timeout: 30_000,
    }) as Record<string, unknown>;

    return ok({
      generation_id: data.taskId || data.id,
      status: 'processing',
      message: 'Face swap started. Use check_status with type "face_swap" to poll.',
      ...data,
    });
  } catch (e) {
    return err(e instanceof Error ? e.message : 'Face swap failed');
  }
}
