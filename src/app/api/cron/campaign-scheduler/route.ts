import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const CRON_SECRET = process.env.CRON_SECRET;

function getAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
  );
}

/**
 * POST /api/cron/campaign-scheduler
 *
 * Called by an external scheduler (see cron-worker/). Checks all active campaigns and:
 * 1. Reports campaigns behind their daily quota
 * 2. Auto-triggers script generation for campaigns with shortfall
 *
 * Protected by CRON_SECRET header.
 */
export async function POST(request: NextRequest) {
  const authHeader = request.headers.get('authorization');
  const providedSecret = authHeader?.replace('Bearer ', '');

  if (!CRON_SECRET || providedSecret !== CRON_SECRET) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const supabase = getAdminClient();
  const now = new Date();
  const today = now.toISOString().split('T')[0];

  // 1. Fetch all active campaigns with their daily quotas
  const { data: campaigns, error: campaignsError } = await supabase
    .from('campaigns')
    .select('id, name, user_id, daily_quota, auto_approve_enabled, auto_approve_threshold, niche, target_audience, schedule_timezone, schedule_times, schedule_days')
    .eq('status', 'active')
    .not('daily_quota', 'is', null)
    .gt('daily_quota', 0)
    .limit(50);

  if (campaignsError) {
    console.error('[CampaignScheduler] Error fetching campaigns:', campaignsError);
    return NextResponse.json({ error: 'Failed to fetch campaigns' }, { status: 500 });
  }

  if (!campaigns || campaigns.length === 0) {
    return NextResponse.json({ processed: 0, message: 'No active campaigns with quotas' });
  }

  // 2. Get today's stats for all campaigns
  const campaignIds = campaigns.map((c) => c.id);
  const { data: allStats } = await supabase
    .from('campaign_daily_stats')
    .select('*')
    .in('campaign_id', campaignIds)
    .eq('date', today);

  const statsMap = new Map<string, { scripts_generated: number; productions_completed: number; videos_posted: number }>();
  if (allStats) {
    for (const stat of allStats) {
      statsMap.set(stat.campaign_id, {
        scripts_generated: stat.scripts_generated || 0,
        productions_completed: stat.productions_completed || 0,
        videos_posted: stat.videos_posted || 0,
      });
    }
  }

  // 3. Check each campaign for quota shortfall
  const results: Array<{
    campaignId: string;
    campaignName: string;
    quota: number;
    generated: number;
    shortfall: number;
    action: string;
  }> = [];

  for (const campaign of campaigns) {
    const stats = statsMap.get(campaign.id) || { scripts_generated: 0, productions_completed: 0, videos_posted: 0 };
    const shortfall = (campaign.daily_quota || 0) - stats.scripts_generated;

    if (shortfall <= 0) {
      results.push({
        campaignId: campaign.id,
        campaignName: campaign.name,
        quota: campaign.daily_quota || 0,
        generated: stats.scripts_generated,
        shortfall: 0,
        action: 'on_track',
      });
      continue;
    }

    // Check if we should generate based on schedule_days (0=Sun, 6=Sat)
    const scheduleDays = campaign.schedule_days as number[] | null;
    if (scheduleDays && scheduleDays.length > 0) {
      const currentDay = now.getDay();
      if (!scheduleDays.includes(currentDay)) {
        results.push({
          campaignId: campaign.id,
          campaignName: campaign.name,
          quota: campaign.daily_quota || 0,
          generated: stats.scripts_generated,
          shortfall,
          action: 'skipped_not_scheduled_day',
        });
        continue;
      }
    }

    // Check if there are pending script batches already running
    const { data: pendingBatches } = await supabase
      .from('script_batches')
      .select('id')
      .eq('campaign_id', campaign.id)
      .in('status', ['pending', 'generating'])
      .limit(1);

    if (pendingBatches && pendingBatches.length > 0) {
      results.push({
        campaignId: campaign.id,
        campaignName: campaign.name,
        quota: campaign.daily_quota || 0,
        generated: stats.scripts_generated,
        shortfall,
        action: 'batch_already_running',
      });
      continue;
    }

    // Trigger auto-generation by calling the bulk generation endpoint
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || process.env.APP_URL || 'http://localhost:3000';
    try {
      const generateResponse = await fetch(
        `${appUrl}/api/campaigns/${campaign.id}/scripts/generate`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`,
          },
          body: JSON.stringify({
            count: Math.min(shortfall, 25),
            product_name: campaign.name,
            product_description: campaign.target_audience || 'General audience product',
            niche: campaign.niche || 'general',
            target_audience: campaign.target_audience || '',
            auto_approve_above: campaign.auto_approve_enabled
              ? Number(campaign.auto_approve_threshold) || 7
              : undefined,
          }),
        }
      );

      if (generateResponse.ok) {
        results.push({
          campaignId: campaign.id,
          campaignName: campaign.name,
          quota: campaign.daily_quota || 0,
          generated: stats.scripts_generated,
          shortfall,
          action: `auto_generating_${Math.min(shortfall, 25)}_scripts`,
        });
      } else {
        const errText = await generateResponse.text();
        console.error(`[CampaignScheduler] Failed to trigger generation for ${campaign.id}:`, errText);
        results.push({
          campaignId: campaign.id,
          campaignName: campaign.name,
          quota: campaign.daily_quota || 0,
          generated: stats.scripts_generated,
          shortfall,
          action: 'generation_trigger_failed',
        });
      }
    } catch (err) {
      console.error(`[CampaignScheduler] Error triggering generation for ${campaign.id}:`, err);
      results.push({
        campaignId: campaign.id,
        campaignName: campaign.name,
        quota: campaign.daily_quota || 0,
        generated: stats.scripts_generated,
        shortfall,
        action: 'generation_trigger_error',
      });
    }
  }

  const onTrack = results.filter((r) => r.action === 'on_track').length;
  const triggered = results.filter((r) => r.action.startsWith('auto_generating')).length;

  console.log(
    `[CampaignScheduler] Processed ${results.length} campaigns: ${onTrack} on track, ${triggered} triggered generation`
  );

  return NextResponse.json({
    processed: results.length,
    on_track: onTrack,
    triggered_generation: triggered,
    results,
  });
}

// Health check
export async function GET(request: NextRequest) {
  const authHeader = request.headers.get('authorization');
  const providedSecret = authHeader?.replace('Bearer ', '');

  if (!CRON_SECRET || providedSecret !== CRON_SECRET) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const supabase = getAdminClient();
  const { count } = await supabase
    .from('campaigns')
    .select('*', { count: 'exact', head: true })
    .eq('status', 'active')
    .not('daily_quota', 'is', null)
    .gt('daily_quota', 0);

  return NextResponse.json({
    status: 'ok',
    activeCampaignsWithQuota: count || 0,
    timestamp: new Date().toISOString(),
  });
}
