import { NextResponse } from 'next/server';
import { z } from 'zod';
import { protectedApi, validateBody, ApiError } from '@/lib/api-utils';
import type { AuthenticatedRequest } from '@/lib/api-auth';
import { getCampaign, updateCampaign, deleteCampaign } from '@/lib/supabase/campaigns';
import { getCampaignWithDetails } from '@/lib/supabase/campaign-manager';

// ============================================================================
// Schemas
// ============================================================================

const updateCampaignSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().max(500).optional(),
  status: z.enum(['active', 'paused', 'completed']).optional(),
  color: z.string().optional(),
  product_url: z.string().url().optional(),
  target_audience: z.string().max(200).optional(),
  niche: z.string().max(100).optional(),
  daily_quota: z.number().int().min(1).max(50).optional(),
  target_platforms: z.array(z.string()).optional(),
});

// ============================================================================
// GET /api/campaigns/[id] - Get campaign details
// ============================================================================

async function handleGet(
  request: AuthenticatedRequest,
  context?: { params?: Promise<Record<string, string>> }
) {
  const params = await context?.params;
  const campaignId = params?.id;
  if (!campaignId) throw new ApiError('Campaign ID required', 400);

  const campaign = await getCampaignWithDetails(campaignId, request.supabase);
  if (!campaign || campaign.workspace_id !== request.workspaceId) {
    throw new ApiError('Campaign not found', 404);
  }

  return NextResponse.json({ campaign });
}

// ============================================================================
// PATCH /api/campaigns/[id] - Update a campaign
// ============================================================================

async function handlePatch(
  request: AuthenticatedRequest,
  context?: { params?: Promise<Record<string, string>> }
) {
  const params = await context?.params;
  const campaignId = params?.id;
  if (!campaignId) throw new ApiError('Campaign ID required', 400);

  const existing = await getCampaign(campaignId, request.supabase);
  if (!existing || existing.workspace_id !== request.workspaceId) {
    throw new ApiError('Campaign not found', 404);
  }

  const body = await validateBody(request, updateCampaignSchema);
  const updated = await updateCampaign(campaignId, body, request.supabase);

  if (!updated) {
    throw new ApiError('Failed to update campaign', 500);
  }

  return NextResponse.json({ campaign: updated });
}

// ============================================================================
// DELETE /api/campaigns/[id] - Delete a campaign
// ============================================================================

async function handleDelete(
  request: AuthenticatedRequest,
  context?: { params?: Promise<Record<string, string>> }
) {
  const params = await context?.params;
  const campaignId = params?.id;
  if (!campaignId) throw new ApiError('Campaign ID required', 400);

  const existing = await getCampaign(campaignId, request.supabase);
  if (!existing || existing.workspace_id !== request.workspaceId) {
    throw new ApiError('Campaign not found', 404);
  }

  const success = await deleteCampaign(campaignId, request.supabase);
  if (!success) {
    throw new ApiError('Failed to delete campaign', 500);
  }

  return NextResponse.json({ success: true });
}

// ============================================================================
// Exports
// ============================================================================

export const GET = protectedApi(handleGet, 'default');
export const PATCH = protectedApi(handlePatch, 'default');
export const DELETE = protectedApi(handleDelete, 'default');
