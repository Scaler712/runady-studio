import { NextResponse } from 'next/server';
import { z } from 'zod';
import { protectedApi, validateBody, ApiError } from '@/lib/api-utils';
import type { AuthenticatedRequest } from '@/lib/api-auth';
import {
  getCampaigns,
  createCampaign,
  updateCampaign,
  deleteCampaign,
} from '@/lib/supabase/campaigns';
import { getCampaignDashboard } from '@/lib/supabase/campaign-manager';

// ============================================================================
// Schemas
// ============================================================================

const createCampaignSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().max(500).optional(),
  product_url: z.string().url().optional(),
  target_audience: z.string().max(200).optional(),
  color: z.string().optional(),
  niche: z.string().max(100).optional(),
  daily_quota: z.number().int().min(1).max(50).optional(),
  target_platforms: z.array(z.string()).optional(),
});

// ============================================================================
// GET /api/campaigns - List campaigns with dashboard stats
// ============================================================================

async function handleGet(request: AuthenticatedRequest) {
  const { searchParams } = new URL(request.url);
  const view = searchParams.get('view') || 'dashboard';
  const status = searchParams.get('status') as 'active' | 'paused' | 'completed' | null;
  const search = searchParams.get('search') || undefined;

  if (view === 'dashboard') {
    const campaigns = await getCampaignDashboard(request.workspaceId, request.supabase);
    return NextResponse.json({ campaigns });
  }

  const campaigns = await getCampaigns(request.workspaceId, {
    status: status || undefined,
    search,
  }, request.supabase);

  return NextResponse.json({ campaigns });
}

// ============================================================================
// POST /api/campaigns - Create a new campaign
// ============================================================================

async function handlePost(request: AuthenticatedRequest) {
  const body = await validateBody(request, createCampaignSchema);

  const campaign = await createCampaign(request.userId, request.workspaceId, {
    name: body.name,
    description: body.description,
    product_url: body.product_url,
    target_audience: body.target_audience,
    color: body.color,
    niche: body.niche,
    daily_quota: body.daily_quota,
    target_platforms: body.target_platforms,
  }, request.supabase);

  if (!campaign) {
    throw new ApiError('Failed to create campaign', 500);
  }

  return NextResponse.json({ campaign }, { status: 201 });
}

// ============================================================================
// Exports
// ============================================================================

export const GET = protectedApi(handleGet, 'default');
export const POST = protectedApi(handlePost, 'default');
