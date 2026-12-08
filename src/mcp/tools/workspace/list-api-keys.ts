import { z } from 'zod';
import type { ToolContext, ToolResult } from '../../types';
import { ok, err } from '../../types';

export const listApiKeysSchema = z.object({});

export const listApiKeysDescription =
  'List which API provider keys (BYOK) are configured for your account. Shows which providers have keys set, without exposing the actual keys. Free — no credits charged.';

export async function listApiKeysHandler(_args: z.infer<typeof listApiKeysSchema>, ctx: ToolContext): Promise<ToolResult> {
  try {
    const { data } = await ctx.supabase
      .from('user_api_keys')
      .select('openai_key, anthropic_key, elevenlabs_key, minimax_key, fal_key, kie_key')
      .eq('user_id', ctx.userId)
      .single();

    const providers = {
      openai: !!data?.openai_key,
      anthropic: !!data?.anthropic_key,
      elevenlabs: !!data?.elevenlabs_key,
      minimax: !!data?.minimax_key,
      fal: !!data?.fal_key,
      kling: !!data?.kie_key,
    };

    const configured = Object.entries(providers)
      .filter(([, v]) => v)
      .map(([k]) => k);

    return ok({
      providers,
      configured,
      message: configured.length > 0
        ? `You have BYOK keys configured for: ${configured.join(', ')}. These will be used instead of platform keys.`
        : 'No BYOK keys configured. Platform keys will be used for all operations.',
    });
  } catch (e) {
    return err(e instanceof Error ? e.message : 'Failed to list API keys');
  }
}
