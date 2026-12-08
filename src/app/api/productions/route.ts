import { NextResponse } from 'next/server';
import { protectedApi, validateBody, ApiError } from '@/lib/api-utils';
import { createProductionSchema, productionListQuerySchema } from '@/lib/validations';
import { AuthenticatedRequest } from '@/lib/api-auth';
import type {
  InfluencerProductionInsert,
  ProductionStatus,
} from '@/lib/supabase/production-types';

// ============================================================================
// GET /api/productions - List productions
// ============================================================================

async function handleGet(request: AuthenticatedRequest) {
  const { searchParams } = new URL(request.url);

  // Parse query params
  const params = productionListQuerySchema.parse({
    status: searchParams.get('status') || undefined,
    influencer_id: searchParams.get('influencer_id') || undefined,
    character_id: searchParams.get('character_id') || undefined,
    video_provider: searchParams.get('video_provider') || undefined,
    limit: searchParams.get('limit') || 20,
    offset: searchParams.get('offset') || 0,
  });

  const { supabase } = request;

  let query = supabase
    .from('influencer_productions')
    .select('*', { count: 'exact' })
    .eq('workspace_id', request.workspaceId)
    .order('created_at', { ascending: false });

  if (params.status) {
    query = query.eq('status', params.status);
  }

  if (params.influencer_id) {
    query = query.eq('influencer_id', params.influencer_id);
  }

  if (params.character_id) {
    query = query.eq('character_id', params.character_id);
  }

  if (params.video_provider) {
    query = query.eq('video_provider', params.video_provider);
  }

  query = query.range(params.offset, params.offset + params.limit - 1);

  const { data, error, count } = await query;

  if (error) {
    console.error('Error fetching productions:', error);
    throw new ApiError('Failed to fetch productions', 500);
  }

  return NextResponse.json({
    productions: data || [],
    pagination: {
      total: count || 0,
      limit: params.limit,
      offset: params.offset,
      hasMore: (count || 0) > params.offset + params.limit,
    },
  });
}

// ============================================================================
// POST /api/productions - Create production
// ============================================================================

async function handlePost(request: AuthenticatedRequest) {
  const body = await validateBody(request, createProductionSchema);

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
  if (body.character_id) {
    const { data: character, error: characterError } = await supabase
      .from('influencer_characters')
      .select('id, influencer_id')
      .eq('id', body.character_id)
      .single();

    if (characterError || !character) {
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

  // Verify script ownership if provided
  if (body.script_id) {
    const { data: script, error: scriptError } = await supabase
      .from('influencer_scripts')
      .select('id')
      .eq('id', body.script_id)
      .eq('workspace_id', request.workspaceId)
      .single();

    if (scriptError || !script) {
      throw new ApiError('Script not found or access denied', 404);
    }
  }

  // Verify voice ownership if provided
  if (body.voice_id) {
    const { data: voice, error: voiceError } = await supabase
      .from('character_voices')
      .select('id')
      .eq('id', body.voice_id)
      .eq('workspace_id', request.workspaceId)
      .single();

    if (voiceError || !voice) {
      throw new ApiError('Voice not found or access denied', 404);
    }
  }

  const insertData: InfluencerProductionInsert = {
    user_id: request.userId,
    workspace_id: request.workspaceId,
    influencer_id: body.influencer_id || null,
    character_id: body.character_id || null,
    script_id: body.script_id || null,
    voice_id: body.voice_id || null,
    title: body.title,
    status: 'draft' as ProductionStatus,
    video_provider: body.video_provider || null,
    aspect_ratio: body.aspect_ratio || '9:16',
    resolution: body.resolution || '1080p',
    fps: body.fps || 30,
    has_captions: body.has_captions || false,
    caption_style: body.caption_style || null,
    has_music: body.has_music || false,
    music_track: body.music_track || null,
    music_volume: body.music_volume || 50,
    generation_config: body.generation_config || {},
    audio_credits_used: 0,
    video_credits_used: 0,
    retry_count: 0,
  };

  const { data, error } = await supabase
    .from('influencer_productions')
    .insert(insertData)
    .select()
    .single();

  if (error) {
    console.error('Error creating production:', error);
    throw new ApiError('Failed to create production', 500);
  }

  return NextResponse.json({ production: data }, { status: 201 });
}

// ============================================================================
// Exports
// ============================================================================

export const GET = protectedApi(handleGet, 'default');
export const POST = protectedApi(handlePost, 'default');
