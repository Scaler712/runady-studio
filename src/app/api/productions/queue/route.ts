import { NextResponse } from 'next/server';
import { protectedApi, validateBody, ApiError } from '@/lib/api-utils';
import { addToQueueSchema } from '@/lib/validations';
import { AuthenticatedRequest } from '@/lib/api-auth';
import type { ProductionQueueInsert } from '@/lib/supabase/production-types';

// ============================================================================
// GET /api/productions/queue - Get user's production queue
// ============================================================================

async function handleGet(request: AuthenticatedRequest) {
  const { supabase } = request;

  const { searchParams } = new URL(request.url);
  const limit = parseInt(searchParams.get('limit') || '50', 10);
  const offset = parseInt(searchParams.get('offset') || '0', 10);

  // Get queue items with production details
  const { data: queueItems, error, count } = await supabase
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
    `,
      { count: 'exact' }
    )
    .eq('workspace_id', request.workspaceId)
    .order('priority', { ascending: false })
    .order('position', { ascending: true, nullsFirst: false })
    .order('created_at', { ascending: true })
    .range(offset, offset + limit - 1);

  if (error) {
    console.error('Error fetching queue:', error);
    throw new ApiError('Failed to fetch queue', 500);
  }

  return NextResponse.json({
    queue: queueItems || [],
    pagination: {
      total: count || 0,
      limit,
      offset,
      hasMore: (count || 0) > offset + limit,
    },
  });
}

// ============================================================================
// POST /api/productions/queue - Add production to queue
// ============================================================================

async function handlePost(request: AuthenticatedRequest) {
  const body = await validateBody(request, addToQueueSchema);

  const { supabase } = request;

  // Verify production exists and user owns it
  const { data: production, error: prodError } = await supabase
    .from('influencer_productions')
    .select('id, user_id, workspace_id, status')
    .eq('id', body.production_id)
    .single();

  if (prodError || !production) {
    throw new ApiError('Production not found', 404);
  }

  if (production.workspace_id !== request.workspaceId) {
    throw new ApiError('Not authorized to queue this production', 403);
  }

  // Check if production is in a valid state to be queued
  if (!['draft', 'failed'].includes(production.status)) {
    throw new ApiError(
      'Only draft or failed productions can be added to the queue',
      400
    );
  }

  // Check if production is already in queue
  const { data: existingQueueItem } = await supabase
    .from('production_queue')
    .select('id')
    .eq('production_id', body.production_id)
    .single();

  if (existingQueueItem) {
    throw new ApiError('Production is already in the queue', 400);
  }

  // Get next position
  const { data: lastItem } = await supabase
    .from('production_queue')
    .select('position')
    .eq('workspace_id', request.workspaceId)
    .order('position', { ascending: false, nullsFirst: false })
    .limit(1)
    .single();

  const nextPosition = (lastItem?.position || 0) + 1;

  // Add to queue
  const queueItem: ProductionQueueInsert = {
    user_id: request.userId,
    workspace_id: request.workspaceId,
    production_id: body.production_id,
    priority: body.priority || 0,
    position: nextPosition,
    scheduled_for: body.scheduled_for || null,
    created_at: new Date().toISOString(),
  };

  const { data, error } = await supabase
    .from('production_queue')
    .insert(queueItem)
    .select()
    .single();

  if (error) {
    console.error('Error adding to queue:', error);
    throw new ApiError('Failed to add to queue', 500);
  }

  // Update production status to queued
  await supabase
    .from('influencer_productions')
    .update({
      status: 'queued',
      queued_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq('id', body.production_id);

  return NextResponse.json({ queue_item: data }, { status: 201 });
}

// ============================================================================
// Exports
// ============================================================================

export const GET = protectedApi(handleGet, 'default');
export const POST = protectedApi(handlePost, 'default');
