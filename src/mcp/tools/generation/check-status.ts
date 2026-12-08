import { z } from 'zod';
import type { ToolContext, ToolResult } from '../../types';
import { ok, err } from '../../types';
import { callApi } from '../../utils';

export const checkStatusSchema = z.object({
  generation_id: z.string().describe('The generation/task/job ID returned by a generation tool'),
  type: z.enum([
    'video', 'lipsync', 'lipsync_sync', 'lipsync_pixverse', 'lipsync_omnihuman', 'lipsync_fabric',
    'face_swap', 'upscale', 'remove_bg', 'clone_video', 'video_extend',
  ])
    .default('video')
    .describe('Type of generation. For lipsync use: lipsync_sync (sync-lipsync-2/pro), lipsync_pixverse, lipsync_omnihuman, lipsync_fabric'),
});

export const checkStatusDescription =
  'Check the status of an async generation (video, lipsync, face swap, upscale, etc.). Returns status, progress, and result URL when complete. Free — no credits charged.';

const STATUS_ENDPOINTS: Record<string, string> = {
  video: '/api/video-status',
  lipsync: '/api/lipsync/status',
  lipsync_sync: '/api/sync-lipsync/status',
  lipsync_pixverse: '/api/pixverse-lipsync/status',
  lipsync_omnihuman: '/api/omnihuman-lipsync/status',
  lipsync_fabric: '/api/fabric-status',
  face_swap: '/api/face-swap/status',
  upscale: '/api/topaz-status',
  remove_bg: '/api/remove-bg-status',
  clone_video: '/api/clone-video/status',
  video_extend: '/api/video-extend/status',
};

export async function checkStatusHandler(args: z.infer<typeof checkStatusSchema>, ctx: ToolContext): Promise<ToolResult> {
  try {
    const endpoint = STATUS_ENDPOINTS[args.type] || STATUS_ENDPOINTS.video;
    const data = await callApi(ctx, `${endpoint}?id=${encodeURIComponent(args.generation_id)}`, {
      method: 'GET',
    }) as Record<string, unknown>;

    return ok({
      generation_id: args.generation_id,
      type: args.type,
      status: data.status,
      progress: data.progress,
      url: data.url || data.videoUrl || data.imageUrl || data.resultUrl,
      error: data.error,
      ...data,
    });
  } catch (e) {
    return err(e instanceof Error ? e.message : 'Status check failed');
  }
}
