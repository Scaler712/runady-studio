import type { SupabaseClient } from '@supabase/supabase-js';
import { getSupabaseClient } from './client';

export interface Campaign {
  id: string;
  user_id: string;
  workspace_id: string;
  name: string;
  description: string | null;
  color: string;
  product_url: string | null;
  target_audience: string | null;
  status: 'active' | 'paused' | 'completed';
  generation_count: number;
  created_at: string;
  updated_at: string;
  // Campaign manager fields (added by extend_campaigns_for_manager migration)
  daily_quota: number | null;
  auto_approve_enabled: boolean;
  auto_approve_threshold: number | null;
  default_character_id: string | null;
  default_voice_id: string | null;
  default_video_provider: string | null;
  default_aspect_ratio: string | null;
  target_platforms: string[] | null;
  schedule_timezone: string | null;
  schedule_times: string[] | null;
  schedule_days: number[] | null;
  guardrails: Record<string, unknown> | null;
  niche: string | null;
}

export interface CampaignInsert {
  name: string;
  workspace_id?: string;
  description?: string | null;
  color?: string;
  product_url?: string | null;
  target_audience?: string | null;
  niche?: string | null;
  daily_quota?: number | null;
  target_platforms?: string[] | null;
}

export interface CampaignUpdate {
  name?: string;
  description?: string | null;
  color?: string;
  product_url?: string | null;
  target_audience?: string | null;
  status?: 'active' | 'paused' | 'completed';
  niche?: string | null;
  daily_quota?: number | null;
  target_platforms?: string[] | null;
}

/**
 * Resolve Supabase client: use the provided server client if available,
 * otherwise fall back to the browser singleton (for client-side usage).
 */
function resolveClient(supabase?: SupabaseClient): SupabaseClient {
  return supabase ?? getSupabaseClient();
}

const COLORS = [
  '#EF4444', '#F97316', '#F59E0B', '#84CC16', '#22C55E',
  '#14B8A6', '#06B6D4', '#3B82F6', '#6366F1', '#8B5CF6',
  '#A855F7', '#D946EF', '#EC4899', '#F43F5E',
];

export function getRandomColor(): string {
  return COLORS[Math.floor(Math.random() * COLORS.length)];
}

export async function createCampaign(
  userId: string,
  workspaceId: string,
  data: CampaignInsert,
  supabaseClient?: SupabaseClient
): Promise<Campaign | null> {
  const supabase = resolveClient(supabaseClient);

  const { data: campaign, error } = await supabase
    .from('campaigns')
    .insert({
      user_id: userId,
      workspace_id: workspaceId,
      name: data.name,
      description: data.description || null,
      color: data.color || getRandomColor(),
      product_url: data.product_url || null,
      target_audience: data.target_audience || null,
      niche: data.niche || null,
      daily_quota: data.daily_quota ?? null,
      target_platforms: data.target_platforms || null,
      status: 'active',
      generation_count: 0,
    })
    .select()
    .single();

  if (error) {
    console.error('Error creating campaign:', error);
    return null;
  }

  return campaign;
}

export async function getCampaigns(
  workspaceId: string,
  options?: {
    status?: 'active' | 'paused' | 'completed';
    search?: string;
  },
  supabaseClient?: SupabaseClient
): Promise<Campaign[]> {
  const supabase = resolveClient(supabaseClient);

  let query = supabase
    .from('campaigns')
    .select('*')
    .eq('workspace_id', workspaceId)
    .order('updated_at', { ascending: false });

  if (options?.status) {
    query = query.eq('status', options.status);
  }

  if (options?.search) {
    query = query.ilike('name', `%${options.search}%`);
  }

  const { data, error } = await query;

  if (error) {
    console.error('Error fetching campaigns:', error);
    return [];
  }

  return data || [];
}

export async function getCampaign(id: string, supabaseClient?: SupabaseClient): Promise<Campaign | null> {
  const supabase = resolveClient(supabaseClient);

  const { data, error } = await supabase
    .from('campaigns')
    .select('*')
    .eq('id', id)
    .single();

  if (error) {
    console.error('Error fetching campaign:', error);
    return null;
  }

  return data;
}

export async function updateCampaign(
  id: string,
  data: CampaignUpdate,
  supabaseClient?: SupabaseClient
): Promise<Campaign | null> {
  const supabase = resolveClient(supabaseClient);

  const { data: campaign, error } = await supabase
    .from('campaigns')
    .update({ ...data, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single();

  if (error) {
    console.error('Error updating campaign:', error);
    return null;
  }

  return campaign;
}

export async function deleteCampaign(id: string, supabaseClient?: SupabaseClient): Promise<boolean> {
  const supabase = resolveClient(supabaseClient);

  const { error } = await supabase
    .from('campaigns')
    .delete()
    .eq('id', id);

  if (error) {
    console.error('Error deleting campaign:', error);
    return false;
  }

  return true;
}

export async function incrementGenerationCount(id: string, supabaseClient?: SupabaseClient): Promise<void> {
  const supabase = resolveClient(supabaseClient);

  await supabase.rpc('increment_campaign_generation_count', { campaign_id: id });
}
