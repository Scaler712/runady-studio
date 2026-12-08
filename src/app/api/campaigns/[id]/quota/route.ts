import { NextResponse } from 'next/server';
import { protectedApi, ApiError } from '@/lib/api-utils';
import type { AuthenticatedRequest } from '@/lib/api-auth';
import { getCampaign } from '@/lib/supabase/campaigns';
import { getCampaignDailyStats } from '@/lib/supabase/campaign-manager';

// GET /api/campaigns/[id]/quota — Get today's quota usage for a campaign
async function handleGet(
  request: AuthenticatedRequest,
  context?: { params?: Promise<Record<string, string>> }
) {
  const params = await context?.params;
  const campaignId = params?.id;
  if (!campaignId) throw new ApiError('Campaign ID required', 400);

  const campaign = await getCampaign(campaignId, request.supabase);
  if (!campaign || campaign.workspace_id !== request.workspaceId) {
    throw new ApiError('Campaign not found', 404);
  }

  const stats = await getCampaignDailyStats(campaignId, undefined, request.supabase);

  // Count pending scripts
  const { count: pendingCount } = await request.supabase
    .from('influencer_scripts')
    .select('*', { count: 'exact', head: true })
    .eq('campaign_id', campaignId)
    .eq('approval_status', 'pending');

  // Count in-progress productions (not completed, failed, cancelled, or draft)
  const { count: inProgressCount } = await request.supabase
    .from('influencer_productions')
    .select('*', { count: 'exact', head: true })
    .eq('campaign_id', campaignId)
    .not('status', 'in', '("completed","failed","cancelled","draft")');

  return NextResponse.json({
    target: campaign.daily_quota ?? 0,
    scripts_generated: stats?.scripts_generated || 0,
    scripts_approved: stats?.scripts_approved || 0,
    scripts_pending: pendingCount || 0,
    productions_completed: stats?.productions_completed || 0,
    productions_in_progress: inProgressCount || 0,
    videos_posted: stats?.videos_posted || 0,
  });
}

export const GET = protectedApi(handleGet);
