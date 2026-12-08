import { NextResponse } from 'next/server';
import { z } from 'zod';
import { protectedApi, validateBody, ApiError } from '@/lib/api-utils';
import type { AuthenticatedRequest } from '@/lib/api-auth';
import { getCampaign } from '@/lib/supabase/campaigns';
import {
  getWorkflowsByCampaign,
  getUnlinkedWorkflows,
  linkWorkflowToCampaign,
  unlinkWorkflowFromCampaign,
  getWorkflow,
} from '@/lib/supabase/workflows';

const linkSchema = z.object({
  workflow_id: z.string().uuid(),
});

const unlinkSchema = z.object({
  workflow_id: z.string().uuid(),
});

// GET /api/campaigns/[id]/workflows — List workflows linked to this campaign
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

  // Fetch linked workflows
  const linked = await getWorkflowsByCampaign(campaignId, request.supabase);

  // Also fetch unlinked workflows for the "attach" dialog
  const unlinked = await getUnlinkedWorkflows(request.workspaceId, request.supabase);

  return NextResponse.json({ linked, unlinked });
}

// POST /api/campaigns/[id]/workflows — Link workflow to campaign
async function handlePost(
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

  const body = await validateBody(request, linkSchema);

  // Verify user owns the workflow (pass server client to bypass RLS issues)
  const workflow = await getWorkflow(body.workflow_id, request.supabase);
  if (!workflow || workflow.workspace_id !== request.workspaceId) {
    throw new ApiError('Workflow not found', 404);
  }

  if (workflow.campaign_id) {
    throw new ApiError('Workflow is already linked to a campaign', 400);
  }

  const success = await linkWorkflowToCampaign(
    body.workflow_id,
    campaignId,
    request.supabase,
  );

  if (!success) {
    throw new ApiError('Failed to link workflow', 500);
  }

  return NextResponse.json({ success: true });
}

// DELETE /api/campaigns/[id]/workflows — Unlink workflow from campaign
async function handleDelete(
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

  const body = await validateBody(request, unlinkSchema);

  // Verify the workflow belongs to this campaign
  const workflow = await getWorkflow(body.workflow_id, request.supabase);
  if (!workflow || workflow.campaign_id !== campaignId) {
    throw new ApiError('Workflow is not linked to this campaign', 400);
  }

  const success = await unlinkWorkflowFromCampaign(
    body.workflow_id,
    request.supabase,
  );

  if (!success) {
    throw new ApiError('Failed to unlink workflow', 500);
  }

  return NextResponse.json({ success: true });
}

export const GET = protectedApi(handleGet);
export const POST = protectedApi(handlePost);
export const DELETE = protectedApi(handleDelete);
