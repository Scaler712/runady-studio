import { z } from 'zod';
import type { ToolContext, ToolResult } from '../../types';
import { ok, err } from '../../types';
import { callApi } from '../../utils';

export const generateLipsyncSchema = z.object({
  video_url: z.string().url().optional().describe('Source video URL (required for sync-lipsync-2, pixverse)'),
  image_url: z.string().url().optional().describe('Source image URL (required for omnihuman-1.5, fabric-1.0)'),
  audio_url: z.string().url().describe('Voice audio URL to sync lips to'),
  model: z.enum([
    'sync-lipsync-2', 'sync-lipsync-2-pro',
    'omnihuman-1.5', 'fabric-1.0',
    'pixverse',
  ]).describe('Lipsync model. Standard: sync-lipsync-2, pixverse. Premium: omnihuman-1.5, fabric-1.0, sync-lipsync-2-pro'),
  duration: z.number().min(1).max(600).optional().describe('Duration in seconds (default 30)'),
});

export const generateLipsyncDescription =
  'Generate a lipsync video — sync lip movements to audio. Video-based models (sync, pixverse) need video_url. Image-based models (omnihuman, fabric) need image_url. Returns generation ID for polling. ' +
  'BYOK: Uses your FAL.ai API key.';

// Model → API route mapping
const MODEL_ROUTES: Record<string, string> = {
  'sync-lipsync-2': '/api/sync-lipsync',
  'sync-lipsync-2-pro': '/api/sync-lipsync',
  'omnihuman-1.5': '/api/omnihuman-lipsync',
  'fabric-1.0': '/api/generate-fabric',
  'pixverse': '/api/pixverse-lipsync',
};

// Models that take image input instead of video
const IMAGE_MODELS = new Set(['omnihuman-1.5', 'fabric-1.0']);

// Model → check_status type mapping
const STATUS_TYPES: Record<string, string> = {
  'sync-lipsync-2': 'lipsync_sync',
  'sync-lipsync-2-pro': 'lipsync_sync',
  'omnihuman-1.5': 'lipsync_omnihuman',
  'fabric-1.0': 'lipsync_fabric',
  'pixverse': 'lipsync_pixverse',
};

export async function generateLipsyncHandler(args: z.infer<typeof generateLipsyncSchema>, ctx: ToolContext): Promise<ToolResult> {
  const isImageModel = IMAGE_MODELS.has(args.model);

  // Validate required input
  if (isImageModel && !args.image_url) {
    return err(`Model ${args.model} requires image_url (image-to-lipsync)`);
  }
  if (!isImageModel && !args.video_url) {
    return err(`Model ${args.model} requires video_url (video-to-lipsync)`);
  }

  const route = MODEL_ROUTES[args.model];
  if (!route) {
    return err(`Unknown lipsync model: ${args.model}`);
  }

  try {
    let body: Record<string, unknown>;

    if (args.model === 'sync-lipsync-2' || args.model === 'sync-lipsync-2-pro') {
      body = {
        videoUrl: args.video_url,
        audioUrl: args.audio_url,
        model: args.model === 'sync-lipsync-2-pro' ? 'lipsync-2-pro' : 'lipsync-2',
        syncMode: 'cut_off',
        duration: args.duration,
      };
    } else if (args.model === 'omnihuman-1.5') {
      body = {
        imageUrl: args.image_url,
        audioUrl: args.audio_url,
        resolution: '1080p',
        duration: args.duration,
      };
    } else if (args.model === 'fabric-1.0') {
      body = {
        imageUrl: args.image_url,
        audioUrl: args.audio_url,
        resolution: '720p',
        duration: args.duration,
      };
    } else {
      // pixverse
      body = {
        videoUrl: args.video_url,
        audioUrl: args.audio_url,
        duration: args.duration,
      };
    }

    const data = await callApi(ctx, route, {
      body,
      timeout: 30_000,
    }) as Record<string, unknown>;

    return ok({
      generation_id: data.jobId || data.request_id || data.requestId || data.taskId || data.id,
      status: 'processing',
      model: args.model,
      status_type: STATUS_TYPES[args.model] || 'lipsync',
      message: `Lipsync generation started with ${args.model}. Use check_status with type "${STATUS_TYPES[args.model] || 'lipsync'}" to poll.`,
      ...data,
    });
  } catch (e) {
    return err(e instanceof Error ? e.message : 'Lipsync generation failed');
  }
}
