import { NextResponse } from 'next/server';
import { protectedApi, ApiError } from '@/lib/api-utils';
import type { AuthenticatedRequest } from '@/lib/api-auth';
import { getCampaign } from '@/lib/supabase/campaigns';
import { getCampaignStatsRange } from '@/lib/supabase/campaign-manager';

// GET /api/campaigns/[id]/stats?start_date=YYYY-MM-DD&end_date=YYYY-MM-DD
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

  const { searchParams } = new URL(request.url);
  const startDate = searchParams.get('start_date');
  const endDate = searchParams.get('end_date');

  if (!startDate || !endDate) {
    throw new ApiError('start_date and end_date query parameters are required', 400);
  }

  const stats = await getCampaignStatsRange(campaignId, startDate, endDate, request.supabase);
  return NextResponse.json({ stats });
}

export const GET = protectedApi(handleGet);
