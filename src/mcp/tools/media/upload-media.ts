import { z } from 'zod';
import type { ToolContext, ToolResult } from '../../types';
import { ok, err } from '../../types';
import { callApi } from '../../utils';

export const uploadMediaSchema = z.object({
  url: z.string().url().describe('Remote URL of the file to download and store'),
  name: z.string().describe('Name for the media item'),
  type: z.enum(['image', 'video', 'audio']).describe('Media type'),
});

export const uploadMediaDescription =
  'Upload a media file from a URL to your library. Downloads and stores in Supabase Storage. Free — no credits charged.';

export async function uploadMediaHandler(args: z.infer<typeof uploadMediaSchema>, ctx: ToolContext): Promise<ToolResult> {
  try {
    const data = await callApi(ctx, '/api/workflows/upload', {
      body: {
        url: args.url,
        name: args.name,
        type: args.type,
      },
    }) as Record<string, unknown>;

    return ok({
      media_id: data.id || data.mediaId,
      url: data.url,
      name: args.name,
      type: args.type,
      message: `Media "${args.name}" uploaded to library.`,
      ...data,
    });
  } catch (e) {
    return err(e instanceof Error ? e.message : 'Upload failed');
  }
}
