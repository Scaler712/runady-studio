import { NextResponse } from 'next/server';
import { protectedApi, validateBody, ApiError } from '@/lib/api-utils';
import { updateBatchSchema } from '@/lib/validations';
import { AuthenticatedRequest } from '@/lib/api-auth';
import type { ProductionBatchUpdate } from '@/lib/supabase/production-types';

// ============================================================================
// GET /api/productions/batch/[id] - Get batch details
// ============================================================================

async function handleGet(
  request: AuthenticatedRequest,
  context?: { params?: Promise<Record<string, string>> }
) {
  const params = await context?.params;
  const id = params?.id;

  if (!id) {
    throw new ApiError('Batch ID is required', 400);
  }

  const { supabase } = request;

  const { searchParams } = new URL(request.url);
  const includeProductions = searchParams.get('include_productions') === 'true';

  // Get batch
  const { data: batch, error } = await supabase
    .from('production_batches')
    .select('*')
    .eq('id', id)
    .single();

  if (error || !batch) {
    throw new ApiError('Batch not found', 404);
  }

  // Verify ownership
  if (batch.workspace_id !== request.workspaceId) {
    throw new ApiError('Not authorized to access this batch', 403);
  }

  // Include productions if requested
  if (includeProductions) {
    const { data: batchProductions } = await supabase
      .from('batch_productions')
      .select(
        `
        position,
        influencer_productions (
          id,
          title,
          status,
          video_provider,
          aspect_ratio,
          audio_url,
          video_url,
          final_video_url,
          error_message,
          created_at
        )
      `
      )
      .eq('batch_id', id)
      .order('position', { ascending: true });

    const productions = (batchProductions || []).map((bp) => ({
      position: bp.position,
      ...((bp.influencer_productions || {}) as unknown as Record<string, unknown>),
    }));

    return NextResponse.json({
      batch: { ...batch, productions },
    });
  }

  return NextResponse.json({ batch });
}

// ============================================================================
// PATCH /api/productions/batch/[id] - Update batch
// ============================================================================

async function handlePatch(
  request: AuthenticatedRequest,
  context?: { params?: Promise<Record<string, string>> }
) {
  const params = await context?.params;
  const id = params?.id;

  if (!id) {
    throw new ApiError('Batch ID is required', 400);
  }

  const body = await validateBody(request, updateBatchSchema);

  const { supabase } = request;

  // Verify batch exists and user owns it
  const { data: existing, error: existingError } = await supabase
    .from('production_batches')
    .select('id, user_id, workspace_id, status')
    .eq('id', id)
    .single();

  if (existingError || !existing) {
    throw new ApiError('Batch not found', 404);
  }

  if (existing.workspace_id !== request.workspaceId) {
    throw new ApiError('Not authorized to update this batch', 403);
  }

  // Don't allow updates to processing batches (except status changes to cancelled)
  if (
    existing.status === 'processing' &&
    body.status !== 'cancelled'
  ) {
    throw new ApiError('Cannot update a batch that is processing', 400);
  }

  // Verify influencer ownership if provided
  if (body.influencer_id) {
    const { data: influencer } = await supabase
      .from('influencers')
      .select('id')
      .eq('id', body.influencer_id)
      .eq('workspace_id', request.workspaceId)
      .single();

    if (!influencer) {
      throw new ApiError('Influencer not found or access denied', 404);
    }
  }

  // Verify character ownership if provided
  if (body.default_character_id) {
    const { data: character } = await supabase
      .from('influencer_characters')
      .select('id, influencer_id')
      .eq('id', body.default_character_id)
      .single();

    if (!character) {
      throw new ApiError('Character not found', 404);
    }

    const { data: charInfluencer } = await supabase
      .from('influencers')
      .select('id')
      .eq('id', character.influencer_id)
      .eq('workspace_id', request.workspaceId)
      .single();

    if (!charInfluencer) {
      throw new ApiError('Character not found or access denied', 404);
    }
  }

  // Verify voice ownership if provided
  if (body.default_voice_id) {
    const { data: voice } = await supabase
      .from('character_voices')
      .select('id')
      .eq('id', body.default_voice_id)
      .eq('workspace_id', request.workspaceId)
      .single();

    if (!voice) {
      throw new ApiError('Voice not found or access denied', 404);
    }
  }

  const updateData: ProductionBatchUpdate = {
    updated_at: new Date().toISOString(),
  };

  // Copy over valid fields
  if (body.influencer_id !== undefined) updateData.influencer_id = body.influencer_id;
  if (body.name !== undefined) updateData.name = body.name;
  if (body.description !== undefined) updateData.description = body.description;
  if (body.default_voice_id !== undefined) updateData.default_voice_id = body.default_voice_id;
  if (body.default_character_id !== undefined) updateData.default_character_id = body.default_character_id;
  if (body.default_aspect_ratio !== undefined) updateData.default_aspect_ratio = body.default_aspect_ratio;
  if (body.default_video_provider !== undefined) updateData.default_video_provider = body.default_video_provider;
  if (body.status !== undefined) updateData.status = body.status;

  const { data, error } = await supabase
    .from('production_batches')
    .update(updateData)
    .eq('id', id)
    .select()
    .single();

  if (error) {
    console.error('Error updating batch:', error);
    throw new ApiError('Failed to update batch', 500);
  }

  return NextResponse.json({ batch: data });
}

// ============================================================================
// DELETE /api/productions/batch/[id] - Delete batch
// ============================================================================

async function handleDelete(
  request: AuthenticatedRequest,
  context?: { params?: Promise<Record<string, string>> }
) {
  const params = await context?.params;
  const id = params?.id;

  if (!id) {
    throw new ApiError('Batch ID is required', 400);
  }

  const { supabase } = request;

  // Verify batch exists and user owns it
  const { data: existing, error: existingError } = await supabase
    .from('production_batches')
    .select('id, user_id, workspace_id, status')
    .eq('id', id)
    .single();

  if (existingError || !existing) {
    throw new ApiError('Batch not found', 404);
  }

  if (existing.workspace_id !== request.workspaceId) {
    throw new ApiError('Not authorized to delete this batch', 403);
  }

  // Don't allow deletion of processing batches
  if (existing.status === 'processing') {
    throw new ApiError('Cannot delete a batch that is processing', 400);
  }

  // Delete batch_productions links first
  await supabase
    .from('batch_productions')
    .delete()
    .eq('batch_id', id);

  // Delete batch
  const { error } = await supabase
    .from('production_batches')
    .delete()
    .eq('id', id);

  if (error) {
    console.error('Error deleting batch:', error);
    throw new ApiError('Failed to delete batch', 500);
  }

  return NextResponse.json({ success: true });
}

// ============================================================================
// Exports
// ============================================================================

export const GET = protectedApi(handleGet, 'default');
export const PATCH = protectedApi(handlePatch, 'default');
export const DELETE = protectedApi(handleDelete, 'default');
