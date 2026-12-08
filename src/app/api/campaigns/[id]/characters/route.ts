import { NextResponse } from 'next/server';
import { z } from 'zod';
import { protectedApi, validateBody, ApiError } from '@/lib/api-utils';
import type { AuthenticatedRequest } from '@/lib/api-auth';
import { getCampaign } from '@/lib/supabase/campaigns';
import {
  getCampaignCharacters,
  addCampaignCharacter,
  removeCampaignCharacter,
} from '@/lib/supabase/campaign-manager';

const addCharacterSchema = z.object({
  character_id: z.string().uuid(),
  voice_id: z.string().uuid().optional(),
});

// GET /api/campaigns/[id]/characters — List characters for a campaign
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

  const characters = await getCampaignCharacters(campaignId, request.supabase);
  return NextResponse.json({ characters });
}

// POST /api/campaigns/[id]/characters — Add a character to a campaign
async function handlePost(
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

  const body = await validateBody(request, addCharacterSchema);
  const character = await addCampaignCharacter(
    campaignId,
    body.character_id,
    body.voice_id ?? null,
    request.supabase
  );

  if (!character) {
    throw new ApiError('Failed to add character', 500);
  }

  return NextResponse.json({ character }, { status: 201 });
}

// DELETE /api/campaigns/[id]/characters?character_id=xxx — Remove a character
async function handleDelete(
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
  const characterId = searchParams.get('character_id');
  if (!characterId) {
    throw new ApiError('character_id query parameter is required', 400);
  }

  const success = await removeCampaignCharacter(campaignId, characterId, request.supabase);
  if (!success) {
    throw new ApiError('Failed to remove character', 500);
  }

  return NextResponse.json({ success: true });
}

export const GET = protectedApi(handleGet);
export const POST = protectedApi(handlePost);
export const DELETE = protectedApi(handleDelete);
