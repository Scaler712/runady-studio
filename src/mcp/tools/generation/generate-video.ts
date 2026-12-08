import { z } from 'zod';
import type { ToolContext, ToolResult } from '../../types';
import { ok, err } from '../../types';
import { callApi } from '../../utils';

export const generateVideoSchema = z.object({
  prompt: z.string().describe('Video generation prompt describing the scene'),
  model: z.enum([
    // Kling 3.x
    'kling-3-standard', 'kling-3-pro',
    // Kling 2.x
    'kling-turbo', 'kling-pro', 'kling-image-to-video', 'kling-scene-sequence',
    // Veo
    'veo-3-quality', 'veo-3-fast', 'veo-3-pro',
    // Runway
    'runway-gen4', 'runway-aleph',
    // Hailuo
    'hailuo-02-pro', 'hailuo-02-standard',
    // Seedance
    'seedance-pro',
    // Grok
    'grok-imagine',
  ]).describe('Video model ID. Balanced: kling-3-standard (80cr/s). Premium: veo-3-quality (130cr/s), kling-3-pro (110cr/s)'),
  image_url: z.string().url().optional().describe('First frame image URL for image-to-video generation'),
  duration: z.number().min(2).max(20).optional().describe('Duration in seconds (default varies by model)'),
  aspect_ratio: z.enum(['16:9', '9:16', '1:1', '4:5']).optional().describe('Aspect ratio (default 9:16 for social)'),
  negative_prompt: z.string().optional().describe('What to avoid in the video'),
});

export const generateVideoDescription =
  'Generate a video using 20+ AI models. Supports text-to-video and image-to-video. Returns a generation ID — use check_status to poll for the result URL. ' +
  'COSTS vary by model. See runady://models/video for full pricing.';

export async function generateVideoHandler(args: z.infer<typeof generateVideoSchema>, ctx: ToolContext): Promise<ToolResult> {
  try {
    const data = await callApi(ctx, '/api/video-gen', {
      body: {
        prompt: args.prompt,
        modelId: args.model,
        imageUrls: args.image_url ? [args.image_url] : undefined,
        duration: args.duration,
        aspectRatio: args.aspect_ratio,
      },
      timeout: 30_000,
    }) as Record<string, unknown>;

    return ok({
      generation_id: data.taskId || data.id || data.generationId,
      status: 'processing',
      model: args.model,
      message: 'Video generation started. Use check_status with type "video" to poll for the result.',
      ...data,
    });
  } catch (e) {
    return err(e instanceof Error ? e.message : 'Video generation failed');
  }
}
