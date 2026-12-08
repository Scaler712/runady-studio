import { NextResponse } from 'next/server';
import { protectedApi, validateBody, ApiError } from '@/lib/api-utils';
import { createBatchSchema, batchListQuerySchema } from '@/lib/validations';
import { AuthenticatedRequest } from '@/lib/api-auth';
import type { ProductionBatchInsert } from '@/lib/supabase/production-types';

// ============================================================================
// GET /api/productions/batch - List batches
// ============================================================================

async function handleGet(request: AuthenticatedRequest) {
  const { searchParams } = new URL(request.url);

  // Parse query params
  const params = batchListQuerySchema.parse({
    status: searchParams.get('status') || undefined,
    influencer_id: searchParams.get('influencer_id') || undefined,
    limit: searchParams.get('limit') || 20,
    offset: searchParams.get('offset') || 0,
  });

  const { supabase } = request;

  let query = supabase
    .from('production_batches')
    .select('*', { count: 'exact' })
    .eq('workspace_id', request.workspaceId)
    .order('created_at', { ascending: false });

  if (params.status) {
    query = query.eq('status', params.status);
  }

  if (params.influencer_id) {
    query = query.eq('influencer_id', params.influencer_id);
  }

  query = query.range(params.offset, params.offset + params.limit - 1);

  const { data, error, count } = await query;

  if (error) {
    console.error('Error fetching batches:', error);
    throw new ApiError('Failed to fetch batches', 500);
  }

  return NextResponse.json({
    batches: data || [],
    pagination: {
      total: count || 0,
      limit: params.limit,
      offset: params.offset,
      hasMore: (count || 0) > params.offset + params.limit,
    },
  });
}

// ============================================================================
// POST /api/productions/batch - Create batch
// ============================================================================

async function handlePost(request: AuthenticatedRequest) {
  const body = await validateBody(request, createBatchSchema);

  const { supabase } = request;

  // Verify influencer ownership if provided
  if (body.influencer_id) {
    const { data: influencer, error: influencerError } = await supabase
      .from('influencers')
      .select('id')
      .eq('id', body.influencer_id)
      .eq('workspace_id', request.workspaceId)
      .single();

    if (influencerError || !influencer) {
      throw new ApiError('Influencer not found or access denied', 404);
    }
  }

  // Verify character ownership if provided
  if (body.default_character_id) {
    const { data: character, error: charError } = await supabase
      .from('influencer_characters')
      .select('id, influencer_id')
      .eq('id', body.default_character_id)
      .single();

    if (charError || !character) {
      throw new ApiError('Character not found', 404);
    }

    // Verify character's influencer belongs to workspace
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
    const { data: voice, error: voiceError } = await supabase
      .from('character_voices')
      .select('id')
      .eq('id', body.default_voice_id)
      .eq('workspace_id', request.workspaceId)
      .single();

    if (voiceError || !voice) {
      throw new ApiError('Voice not found or access denied', 404);
    }
  }

  // Verify productions if provided
  let productionCount = 0;
  if (body.production_ids && body.production_ids.length > 0) {
    const { data: productions, error: prodsError } = await supabase
      .from('influencer_productions')
      .select('id')
      .eq('workspace_id', request.workspaceId)
      .in('id', body.production_ids);

    if (prodsError) {
      throw new ApiError('Failed to verify productions', 500);
    }

    if (!productions || productions.length !== body.production_ids.length) {
      throw new ApiError('One or more productions not found or access denied', 404);
    }

    productionCount = productions.length;
  }

  // Create batch
  const batchData: ProductionBatchInsert = {
    user_id: request.userId,
    workspace_id: request.workspaceId,
    influencer_id: body.influencer_id || null,
    name: body.name,
    description: body.description || null,
    default_voice_id: body.default_voice_id || null,
    default_character_id: body.default_character_id || null,
    default_aspect_ratio: body.default_aspect_ratio || '9:16',
    default_video_provider: body.default_video_provider || 'veo',
    total_productions: productionCount,
    completed_productions: 0,
    failed_productions: 0,
    status: 'draft',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  const { data: batch, error: batchError } = await supabase
    .from('production_batches')
    .insert(batchData)
    .select()
    .single();

  if (batchError) {
    console.error('Error creating batch:', batchError);
    throw new ApiError('Failed to create batch', 500);
  }

  // Add productions to batch if provided
  if (body.production_ids && body.production_ids.length > 0) {
    const batchProductions = body.production_ids.map((prodId, index) => ({
      batch_id: batch.id,
      production_id: prodId,
      position: index + 1,
    }));

    const { error: linkError } = await supabase
      .from('batch_productions')
      .insert(batchProductions);

    if (linkError) {
      console.error('Error linking productions to batch:', linkError);
      // Don't fail the request, batch was created successfully
    }
  }

  return NextResponse.json({ batch }, { status: 201 });
}

// ============================================================================
// Exports
// ============================================================================

export const GET = protectedApi(handleGet, 'default');
export const POST = protectedApi(handlePost, 'default');
