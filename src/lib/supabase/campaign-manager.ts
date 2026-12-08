import type { SupabaseClient } from '@supabase/supabase-js';
import { getSupabaseClient } from './client';
import { Campaign } from './campaigns';
import { CampaignBrief } from './campaign-briefs';

/**
 * Resolve Supabase client: use the provided server client if available,
 * otherwise fall back to the browser singleton (for client-side usage).
 */
function resolveClient(supabase?: SupabaseClient): SupabaseClient {
  return supabase ?? getSupabaseClient();
}

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface CampaignCharacter {
  id: string;
  campaign_id: string;
  character_id: string;
  voice_id: string | null;
  weight: number;
  is_active: boolean;
  created_at: string;
  character?: {
    id: string;
    name: string;
    concept: string | null;
    demographics: Record<string, unknown> | null;
    physical_appearance: Record<string, unknown> | null;
  };
  voice?: {
    id: string;
    name: string;
    provider: string;
    sample_audio_url: string | null;
  };
}

export interface CampaignDailyStats {
  id: string;
  campaign_id: string;
  date: string;
  scripts_generated: number;
  scripts_approved: number;
  scripts_rejected: number;
  productions_started: number;
  productions_completed: number;
  productions_failed: number;
  videos_posted: number;
  created_at: string;
  updated_at: string;
}

export interface CampaignWithDetails extends Campaign {
  brief: CampaignBrief | null;
  characters: CampaignCharacter[];
  todayStats: CampaignDailyStats | null;
}

export interface CampaignDashboardItem extends Campaign {
  todayStats: {
    scripts_generated: number;
    scripts_approved: number;
    productions_completed: number;
    videos_posted: number;
  };
}

export interface CampaignSettingsUpdate {
  daily_quota?: number;
  auto_approve_scripts?: boolean;
  auto_approve_productions?: boolean;
  auto_approve_posts?: boolean;
  schedule_timezone?: string;
  schedule_start_time?: string;
  schedule_end_time?: string;
  schedule_days_of_week?: number[];
  guardrails?: Record<string, unknown>;
  default_aspect_ratio?: string;
  default_video_provider?: string;
  default_voice_id?: string | null;
  default_character_id?: string | null;
  target_platforms?: string[];
  niche?: string;
}

// ---------------------------------------------------------------------------
// Helper
// ---------------------------------------------------------------------------

function getTodayDate(): string {
  return new Date().toISOString().split('T')[0];
}

// ---------------------------------------------------------------------------
// 1. getCampaignWithDetails
// ---------------------------------------------------------------------------

export async function getCampaignWithDetails(
  id: string,
  supabaseClient?: SupabaseClient
): Promise<CampaignWithDetails | null> {
  const supabase = resolveClient(supabaseClient);

  const { data: campaign, error: campaignError } = await supabase
    .from('campaigns')
    .select('*')
    .eq('id', id)
    .single();

  if (campaignError) {
    console.error('Error fetching campaign:', campaignError);
    return null;
  }

  const today = getTodayDate();

  const [briefResult, charactersResult, statsResult] =
    await Promise.all([
      supabase
        .from('campaign_briefs')
        .select('*')
        .eq('campaign_id', id)
        .single(),
      supabase
        .from('campaign_characters')
        .select(
          `
          *,
          character:influencer_characters(id, name, concept, demographics, physical_appearance),
          voice:character_voices(id, name, provider, sample_audio_url)
        `
        )
        .eq('campaign_id', id)
        .eq('is_active', true),
      supabase
        .from('campaign_daily_stats')
        .select('*')
        .eq('campaign_id', id)
        .eq('date', today)
        .single(),
    ]);

  const brief =
    briefResult.error && briefResult.error.code !== 'PGRST116'
      ? null
      : briefResult.data || null;

  if (briefResult.error && briefResult.error.code !== 'PGRST116') {
    console.error('Error fetching campaign brief:', briefResult.error);
  }

  if (charactersResult.error) {
    console.error(
      'Error fetching campaign characters:',
      charactersResult.error
    );
  }

  if (statsResult.error && statsResult.error.code !== 'PGRST116') {
    console.error('Error fetching campaign daily stats:', statsResult.error);
  }

  const todayStats =
    statsResult.error && statsResult.error.code !== 'PGRST116'
      ? null
      : statsResult.data || null;

  return {
    ...campaign,
    brief: brief as CampaignBrief | null,
    characters: (charactersResult.data || []) as CampaignCharacter[],
    todayStats: todayStats as CampaignDailyStats | null,
  };
}

// ---------------------------------------------------------------------------
// 2. getCampaignDashboard
// ---------------------------------------------------------------------------

export async function getCampaignDashboard(
  workspaceId: string,
  supabaseClient?: SupabaseClient
): Promise<CampaignDashboardItem[]> {
  const supabase = resolveClient(supabaseClient);

  const { data: campaigns, error: campaignsError } = await supabase
    .from('campaigns')
    .select('*')
    .eq('workspace_id', workspaceId)
    .order('updated_at', { ascending: false });

  if (campaignsError) {
    console.error('Error fetching campaigns for dashboard:', campaignsError);
    return [];
  }

  if (!campaigns || campaigns.length === 0) {
    return [];
  }

  const today = getTodayDate();
  const campaignIds = campaigns.map((c: Campaign) => c.id);

  const { data: statsData, error: statsError } = await supabase
    .from('campaign_daily_stats')
    .select('*')
    .in('campaign_id', campaignIds)
    .eq('date', today);

  if (statsError) {
    console.error('Error fetching dashboard stats:', statsError);
  }

  const statsMap = new Map<string, CampaignDailyStats>();
  if (statsData) {
    for (const stat of statsData as CampaignDailyStats[]) {
      statsMap.set(stat.campaign_id, stat);
    }
  }

  return campaigns.map((campaign: Campaign) => {
    const stats = statsMap.get(campaign.id);
    return {
      ...campaign,
      todayStats: {
        scripts_generated: stats?.scripts_generated ?? 0,
        scripts_approved: stats?.scripts_approved ?? 0,
        productions_completed: stats?.productions_completed ?? 0,
        videos_posted: stats?.videos_posted ?? 0,
      },
    };
  });
}

// ---------------------------------------------------------------------------
// 3. updateCampaignSettings
// ---------------------------------------------------------------------------

export async function updateCampaignSettings(
  id: string,
  settings: CampaignSettingsUpdate,
  supabaseClient?: SupabaseClient
): Promise<Campaign | null> {
  const supabase = resolveClient(supabaseClient);

  const { data: campaign, error } = await supabase
    .from('campaigns')
    .update({ ...settings, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single();

  if (error) {
    console.error('Error updating campaign settings:', error);
    return null;
  }

  return campaign;
}

// ---------------------------------------------------------------------------
// 4. getCampaignCharacters
// ---------------------------------------------------------------------------

export async function getCampaignCharacters(
  campaignId: string,
  supabaseClient?: SupabaseClient
): Promise<CampaignCharacter[]> {
  const supabase = resolveClient(supabaseClient);

  const { data, error } = await supabase
    .from('campaign_characters')
    .select(
      `
      *,
      character:influencer_characters(id, name, concept, demographics, physical_appearance),
      voice:character_voices(id, name, provider, sample_audio_url)
    `
    )
    .eq('campaign_id', campaignId)
    .order('created_at', { ascending: true });

  if (error) {
    console.error('Error fetching campaign characters:', error);
    return [];
  }

  return (data || []) as CampaignCharacter[];
}

// ---------------------------------------------------------------------------
// 5. addCampaignCharacter
// ---------------------------------------------------------------------------

export async function addCampaignCharacter(
  campaignId: string,
  characterId: string,
  voiceId?: string | null,
  supabaseClient?: SupabaseClient
): Promise<CampaignCharacter | null> {
  const supabase = resolveClient(supabaseClient);

  const { data, error } = await supabase
    .from('campaign_characters')
    .insert({
      campaign_id: campaignId,
      character_id: characterId,
      voice_id: voiceId || null,
      weight: 1,
      is_active: true,
    })
    .select(
      `
      *,
      character:influencer_characters(id, name, concept, demographics, physical_appearance),
      voice:character_voices(id, name, provider, sample_audio_url)
    `
    )
    .single();

  if (error) {
    console.error('Error adding campaign character:', error);
    return null;
  }

  return data as CampaignCharacter;
}

// ---------------------------------------------------------------------------
// 6. removeCampaignCharacter
// ---------------------------------------------------------------------------

export async function removeCampaignCharacter(
  campaignId: string,
  characterId: string,
  supabaseClient?: SupabaseClient
): Promise<boolean> {
  const supabase = resolveClient(supabaseClient);

  const { error } = await supabase
    .from('campaign_characters')
    .delete()
    .eq('campaign_id', campaignId)
    .eq('character_id', characterId);

  if (error) {
    console.error('Error removing campaign character:', error);
    return false;
  }

  return true;
}

// ---------------------------------------------------------------------------
// 10. getCampaignDailyStats
// ---------------------------------------------------------------------------

export async function getCampaignDailyStats(
  campaignId: string,
  date?: string,
  supabaseClient?: SupabaseClient
): Promise<CampaignDailyStats | null> {
  const supabase = resolveClient(supabaseClient);
  const targetDate = date || getTodayDate();

  const { data, error } = await supabase
    .from('campaign_daily_stats')
    .select('*')
    .eq('campaign_id', campaignId)
    .eq('date', targetDate)
    .single();

  if (error) {
    if (error.code === 'PGRST116') {
      return null; // No stats for this date yet
    }
    console.error('Error fetching campaign daily stats:', error);
    return null;
  }

  return data as CampaignDailyStats;
}

// ---------------------------------------------------------------------------
// 11. upsertCampaignDailyStats
// ---------------------------------------------------------------------------

type StatsCounterKey =
  | 'scripts_generated'
  | 'scripts_approved'
  | 'scripts_rejected'
  | 'productions_started'
  | 'productions_completed'
  | 'productions_failed'
  | 'videos_posted';

export async function upsertCampaignDailyStats(
  campaignId: string,
  date: string,
  increments: Partial<Record<StatsCounterKey, number>>,
  supabaseClient?: SupabaseClient
): Promise<CampaignDailyStats | null> {
  const supabase = resolveClient(supabaseClient);

  // Fetch current values first
  const { data: existing } = await supabase
    .from('campaign_daily_stats')
    .select('*')
    .eq('campaign_id', campaignId)
    .eq('date', date)
    .single();

  const current = (existing as CampaignDailyStats | null) || null;
  const now = new Date().toISOString();

  const upsertPayload = {
    campaign_id: campaignId,
    date,
    scripts_generated:
      (current?.scripts_generated ?? 0) + (increments.scripts_generated ?? 0),
    scripts_approved:
      (current?.scripts_approved ?? 0) + (increments.scripts_approved ?? 0),
    scripts_rejected:
      (current?.scripts_rejected ?? 0) + (increments.scripts_rejected ?? 0),
    productions_started:
      (current?.productions_started ?? 0) +
      (increments.productions_started ?? 0),
    productions_completed:
      (current?.productions_completed ?? 0) +
      (increments.productions_completed ?? 0),
    productions_failed:
      (current?.productions_failed ?? 0) +
      (increments.productions_failed ?? 0),
    videos_posted:
      (current?.videos_posted ?? 0) + (increments.videos_posted ?? 0),
    updated_at: now,
  };

  const { data, error } = await supabase
    .from('campaign_daily_stats')
    .upsert(upsertPayload, { onConflict: 'campaign_id,date' })
    .select()
    .single();

  if (error) {
    console.error('Error upserting campaign daily stats:', error);
    return null;
  }

  return data as CampaignDailyStats;
}

// ---------------------------------------------------------------------------
// 12. getCampaignStatsRange
// ---------------------------------------------------------------------------

export async function getCampaignStatsRange(
  campaignId: string,
  startDate: string,
  endDate: string,
  supabaseClient?: SupabaseClient
): Promise<CampaignDailyStats[]> {
  const supabase = resolveClient(supabaseClient);

  const { data, error } = await supabase
    .from('campaign_daily_stats')
    .select('*')
    .eq('campaign_id', campaignId)
    .gte('date', startDate)
    .lte('date', endDate)
    .order('date', { ascending: true });

  if (error) {
    console.error('Error fetching campaign stats range:', error);
    return [];
  }

  return (data || []) as CampaignDailyStats[];
}
