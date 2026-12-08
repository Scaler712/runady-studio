import { z } from 'zod';
import type { ToolContext, ToolResult } from '../../types';
import { ok, err } from '../../types';
import { callApi } from '../../utils';

export const cloneVoiceSchema = z.object({
  audio_url: z.string().url().describe('Audio sample URL for voice cloning (min 30s recommended)'),
  name: z.string().describe('Name for the cloned voice'),
  provider: z.enum(['elevenlabs', 'minimax']).default('elevenlabs')
    .describe('Provider for voice cloning'),
});

export const cloneVoiceDescription =
  'Clone a voice from an audio sample. Returns the new voice ID for use in text_to_speech. COST: ~6cr.';

export async function cloneVoiceHandler(args: z.infer<typeof cloneVoiceSchema>, ctx: ToolContext): Promise<ToolResult> {
  try {
    const data = await callApi(ctx, '/api/voices/clone-from-url', {
      body: {
        audioUrl: args.audio_url,
        name: args.name,
        provider: args.provider,
      },
    }) as Record<string, unknown>;

    return ok({
      voice_id: data.voiceId || data.voice_id || data.id,
      provider: args.provider,
      name: args.name,
      message: `Voice "${args.name}" cloned. Use the voice_id with text_to_speech.`,
      ...data,
    });
  } catch (e) {
    return err(e instanceof Error ? e.message : 'Voice cloning failed');
  }
}
