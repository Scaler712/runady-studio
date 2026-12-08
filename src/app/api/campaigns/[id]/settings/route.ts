import { NextResponse } from 'next/server';
import { z } from 'zod';
import { protectedApi, validateBody, ApiError } from '@/lib/api-utils';
import type { AuthenticatedRequest } from '@/lib/api-auth';
import { getCampaign } from '@/lib/supabase/campaigns';
import { updateCampaignSettings } from '@/lib/supabase/campaign-manager';

const settingsSchema = z.object({
  daily_quota: z.number().int().min(1).max(50).optional(),
  auto_approve_enabled: z.boolean().optional(),
  auto_approve_threshold: z.number().min(1).max(10).optional(),
  default_video_provider: z.string().optional(),
  default_aspect_ratio: z.string().optional(),
  target_platforms: z.array(z.string()).optional(),
  schedule_timezone: z.string().optional(),
  schedule_times: z.array(z.string()).optional(),
  schedule_days: z.array(z.number().int().min(0).max(6)).optional(),
  guardrails: z.record(z.string(), z.unknown()).optional(),
  niche: z.string().optional(),
});

// PATCH /api/campaigns/[id]/settings — Update campaign settings
async function handlePatch(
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

  const body = await validateBody(request, settingsSchema);

  const updated = await updateCampaignSettings(campaignId, body, request.supabase);
  if (!updated) {
    throw new ApiError('Failed to update campaign settings', 500);
  }

  return NextResponse.json({ campaign: updated });
}

export const PATCH = protectedApi(handlePatch);
