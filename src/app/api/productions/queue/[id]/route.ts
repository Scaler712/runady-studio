import { NextResponse } from 'next/server';
import { protectedApi, validateBody, ApiError } from '@/lib/api-utils';
import { updateQueueItemSchema } from '@/lib/validations';
import { AuthenticatedRequest } from '@/lib/api-auth';
import type { ProductionQueueUpdate } from '@/lib/supabase/production-types';

// ============================================================================
// PATCH /api/productions/queue/[id] - Update queue item
// ============================================================================

async function handlePatch(
  request: AuthenticatedRequest,
  context?: { params?: Promise<Record<string, string>> }
) {
  const params = await context?.params;
  const id = params?.id;

  if (!id) {
    throw new ApiError('Queue item ID is required', 400);
  }

  const body = await validateBody(request, updateQueueItemSchema);

  const { supabase } = request;

  // Verify queue item exists and user owns it
  const { data: queueItem, error: queueError } = await supabase
    .from('production_queue')
    .select('id, user_id, workspace_id, position')
    .eq('id', id)
    .single();

  if (queueError || !queueItem) {
    throw new ApiError('Queue item not found', 404);
  }

  if (queueItem.workspace_id !== request.workspaceId) {
    throw new ApiError('Not authorized to update this queue item', 403);
  }

  const updateData: ProductionQueueUpdate = {};

  if (body.priority !== undefined) {
    updateData.priority = body.priority;
  }

  if (body.scheduled_for !== undefined) {
    updateData.scheduled_for = body.scheduled_for;
  }

  // Handle position update (reorder)
  if (body.position !== undefined && body.position !== queueItem.position) {
    const oldPosition = queueItem.position || 0;
    const newPosition = body.position;

    // Update positions of other items
    if (newPosition > oldPosition) {
      // Moving down: decrease position of items between old and new
      await supabase
        .from('production_queue')
        .update({ position: supabase.rpc('decrement_position') })
        .eq('workspace_id', request.workspaceId)
        .gt('position', oldPosition)
        .lte('position', newPosition);
    } else {
      // Moving up: increase position of items between new and old
      await supabase
        .from('production_queue')
        .update({ position: supabase.rpc('increment_position') })
        .eq('workspace_id', request.workspaceId)
        .gte('position', newPosition)
        .lt('position', oldPosition);
    }

    updateData.position = newPosition;
  }

  if (Object.keys(updateData).length === 0) {
    throw new ApiError('No valid fields to update', 400);
  }

  const { data, error } = await supabase
    .from('production_queue')
    .update(updateData)
    .eq('id', id)
    .select()
    .single();

  if (error) {
    console.error('Error updating queue item:', error);
    throw new ApiError('Failed to update queue item', 500);
  }

  return NextResponse.json({ queue_item: data });
}

// ============================================================================
// DELETE /api/productions/queue/[id] - Remove from queue
// ============================================================================

async function handleDelete(
  request: AuthenticatedRequest,
  context?: { params?: Promise<Record<string, string>> }
) {
  const params = await context?.params;
  const id = params?.id;

  if (!id) {
    throw new ApiError('Queue item ID is required', 400);
  }

  const { supabase } = request;

  // Verify queue item exists and user owns it
  const { data: queueItem, error: queueError } = await supabase
    .from('production_queue')
    .select('id, user_id, workspace_id, production_id, position')
    .eq('id', id)
    .single();

  if (queueError || !queueItem) {
    throw new ApiError('Queue item not found', 404);
  }

  if (queueItem.workspace_id !== request.workspaceId) {
    throw new ApiError('Not authorized to remove this queue item', 403);
  }

  // Delete the queue item
  const { error } = await supabase
    .from('production_queue')
    .delete()
    .eq('id', id);

  if (error) {
    console.error('Error removing from queue:', error);
    throw new ApiError('Failed to remove from queue', 500);
  }

  // Update production status back to draft if it was queued
  const { data: production } = await supabase
    .from('influencer_productions')
    .select('status')
    .eq('id', queueItem.production_id)
    .single();

  if (production?.status === 'queued') {
    await supabase
      .from('influencer_productions')
      .update({
        status: 'draft',
        queued_at: null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', queueItem.production_id);
  }

  // Update positions of remaining items
  if (queueItem.position) {
    await supabase.rpc('reorder_queue_after_delete', {
      p_user_id: request.workspaceId,
      p_deleted_position: queueItem.position,
    });
  }

  return NextResponse.json({ success: true });
}

// ============================================================================
// GET /api/productions/queue/[id] - Get queue item details
// ============================================================================

async function handleGet(
  request: AuthenticatedRequest,
  context?: { params?: Promise<Record<string, string>> }
) {
  const params = await context?.params;
  const id = params?.id;

  if (!id) {
    throw new ApiError('Queue item ID is required', 400);
  }

  const { supabase } = request;

  const { data: queueItem, error } = await supabase
    .from('production_queue')
    .select(
      `
      id,
      production_id,
      priority,
      position,
      scheduled_for,
      created_at,
      influencer_productions (
        id,
        title,
        status,
        influencer_id,
        character_id,
        script_id,
        voice_id,
        video_provider,
        aspect_ratio,
        created_at
      )
    `
    )
    .eq('id', id)
    .single();

  if (error || !queueItem) {
    throw new ApiError('Queue item not found', 404);
  }

  // Verify ownership through the join
  const { data: userCheck } = await supabase
    .from('production_queue')
    .select('user_id, workspace_id')
    .eq('id', id)
    .single();

  if (userCheck?.workspace_id !== request.workspaceId) {
    throw new ApiError('Not authorized to access this queue item', 403);
  }

  return NextResponse.json({ queue_item: queueItem });
}

// ============================================================================
// Exports
// ============================================================================

export const GET = protectedApi(handleGet, 'default');
export const PATCH = protectedApi(handlePatch, 'default');
export const DELETE = protectedApi(handleDelete, 'default');
