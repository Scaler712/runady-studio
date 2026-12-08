import { z } from 'zod';
import type { ToolContext, ToolResult } from '../../types';
import { ok, err } from '../../types';
import { callApi } from '../../utils';

export const textToSpeechSchema = z.object({
  text: z.string().describe('Text to convert to speech'),
  provider: z.enum(['elevenlabs', 'minimax', 'kokoro']).describe('TTS provider. elevenlabs=highest quality, kokoro=budget'),
  voice_id: z.string().optional().describe('Voice ID from your voice library. Use list_voices to see available voices'),
  model: z.string().optional().describe('Provider-specific model (e.g., "eleven_flash_v2_5", "speech-02-hd")'),
  speed: z.number().min(0.5).max(2.0).optional().describe('Speech speed multiplier (default 1.0)'),
});

export const textToSpeechDescription =
  'Convert text to speech audio using ElevenLabs, MiniMax, or Kokoro. Returns audio URL. ' +
  'COSTS: kokoro=4cr, minimax=6cr, elevenlabs-flash=10cr, elevenlabs-multilingual=20cr.';

export async function textToSpeechHandler(args: z.infer<typeof textToSpeechSchema>, ctx: ToolContext): Promise<ToolResult> {
  try {
    const data = await callApi(ctx, '/api/text-to-speech', {
      body: {
        text: args.text,
        provider: args.provider,
        voiceId: args.voice_id,
        model: args.model,
        speed: args.speed,
      },
    }) as Record<string, unknown>;

    return ok({
      audio_url: data.audioUrl || data.url,
      provider: args.provider,
      ...data,
    });
  } catch (e) {
    return err(e instanceof Error ? e.message : 'TTS generation failed');
  }
}
