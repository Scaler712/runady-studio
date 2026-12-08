import { NextResponse } from 'next/server';
import { protectedApi, ApiError } from '@/lib/api-utils';
import type { AuthenticatedRequest } from '@/lib/api-auth';
import { getCampaign } from '@/lib/supabase/campaigns';

// GET /api/campaigns/[id]/scripts — List all scripts for a campaign
async function handleGet(
  request: AuthenticatedRequest,
  context?: { params?: Promise<Record<string, string>> },
) {
  const params = await context?.params;
  const campaignId = params?.id;
  if (!campaignId) throw new ApiError('Campaign ID required', 400);

  const campaign = await getCampaign(campaignId, request.supabase);
  if (!campaign || campaign.workspace_id !== request.workspaceId) {
    throw new ApiError('Campaign not found', 404);
  }

  const { data, error } = await request.supabase
    .from('influencer_scripts')
    .select('id, title, script_type, hook, overall_score, approval_status, created_at')
    .eq('campaign_id', campaignId)
    .order('created_at', { ascending: false })
    .limit(100);

  if (error) {
    console.error('Error fetching campaign scripts:', error);
    throw new ApiError('Failed to fetch scripts', 500);
  }

  return NextResponse.json({ items: data ?? [], total: data?.length ?? 0 });
}

export const GET = protectedApi(handleGet);
