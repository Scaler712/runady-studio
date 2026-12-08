import { z } from 'zod';
import type { ToolContext, ToolResult } from '../../types';
import { ok, err } from '../../types';
import { getTier } from '@/lib/tiers';

export const accountInfoSchema = z.object({});

export const accountInfoDescription =
  'Get your account and workspace info — email, workspace name, subscription tier, features, connected API keys, and team members.';

export async function accountInfoHandler(_args: z.infer<typeof accountInfoSchema>, ctx: ToolContext): Promise<ToolResult> {
  try {
    // Get user profile
    const { data: profile } = await ctx.supabase
      .from('profiles')
      .select('email, full_name, avatar_url, active_workspace_id')
      .eq('id', ctx.userId)
      .single();

    // Get workspace info
    const { data: workspace } = await ctx.supabase
      .from('teams')
      .select('id, name, plan, owner_id, created_at, subscription_status')
      .eq('id', ctx.workspaceId)
      .single();

    // Get team members
    const { data: members } = await ctx.supabase
      .from('workspace_members')
      .select('user_id, role, profiles(email, full_name)')
      .eq('team_id', ctx.workspaceId);

    // Get connected API keys status
    const { data: keys } = await ctx.supabase
      .from('user_api_keys')
      .select('openai_key, anthropic_key, elevenlabs_key, minimax_key, fal_key, kie_key, wavespeed_key, replicate_key, creatomate_key, apify_key, lipsync_key, mirage_key, resemble_key')
      .eq('workspace_id', ctx.workspaceId)
      .single();

    const tier = getTier(workspace?.plan);

    const connectedKeys = keys ? Object.entries(keys)
      .filter(([, v]) => !!v)
      .map(([k]) => k.replace('_key', '')) : [];

    return ok({
      user: {
        id: ctx.userId,
        email: profile?.email,
        name: profile?.full_name,
      },
      workspace: {
        id: ctx.workspaceId,
        name: workspace?.name,
        plan: tier.name,
        planId: tier.id,
        status: workspace?.subscription_status || 'free',
        features: tier.features,
        limits: {
          videoGensPerDay: tier.videoGensPerDay === 0 ? 'unlimited' : tier.videoGensPerDay,
          imageGensPerDay: tier.imageGensPerDay === 0 ? 'unlimited' : tier.imageGensPerDay,
          batchSize: tier.batchSize,
          seats: tier.seats,
        },
        connectedProviders: connectedKeys,
        isOwner: workspace?.owner_id === ctx.userId,
        created: workspace?.created_at,
      },
      members: (members || []).map((m) => ({
        role: m.role,
        email: (m.profiles as { email?: string })?.email,
        name: (m.profiles as { full_name?: string })?.full_name,
      })),
    });
  } catch (e) {
    return err(e instanceof Error ? e.message : 'Failed to get account info');
  }
}
