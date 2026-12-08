import { NextResponse } from 'next/server';
import { protectedApi, validateBody, ApiError } from '@/lib/api-utils';
import { updateProductionSchema } from '@/lib/validations';
import { AuthenticatedRequest } from '@/lib/api-auth';
import type { InfluencerProductionUpdate } from '@/lib/supabase/production-types';

// ============================================================================
// GET /api/productions/[id] - Get single production
// ============================================================================

async function handleGet(
  request: AuthenticatedRequest,
  context?: { params?: Promise<Record<string, string>> }
) {
  const params = await context?.params;
  const id = params?.id;

  if (!id) {
    throw new ApiError('Production ID is required', 400);
  }

  const { supabase } = request;

  const { searchParams } = new URL(request.url);
  const includeRelations = searchParams.get('include_relations') === 'true';

  const { data: production, error } = await supabase
    .from('influencer_productions')
    .select('*')
    .eq('id', id)
    .single();

  if (error || !production) {
    throw new ApiError('Production not found', 404);
  }

  // Verify ownership
  if (production.workspace_id !== request.workspaceId) {
    throw new ApiError('Not authorized to access this production', 403);
  }

  // Fetch relations if requested
  if (includeRelations) {
    const relations: Record<string, unknown> = {};

    if (production.influencer_id) {
      const { data: influencer } = await supabase
        .from('influencers')
        .select('id, name, niche')
        .eq('id', production.influencer_id)
        .single();
      relations.influencer = influencer;
    }

    if (production.character_id) {
      const { data: character } = await supabase
        .from('influencer_characters')
        .select('id, name, influencer_id')
        .eq('id', production.character_id)
        .single();
      relations.character = character;
    }

    if (production.script_id) {
      const { data: script } = await supabase
        .from('influencer_scripts')
        .select('id, title, script_type, hook, body, close, full_script')
        .eq('id', production.script_id)
        .single();
      relations.script = script;
    }

    if (production.voice_id) {
      const { data: voice } = await supabase
        .from('character_voices')
        .select('id, name, provider, provider_voice_id')
        .eq('id', production.voice_id)
        .single();
      relations.voice = voice;
    }

    // Get exports
    const { data: exports } = await supabase
      .from('production_exports')
      .select('*')
      .eq('production_id', id)
      .order('created_at', { ascending: false });

    return NextResponse.json({
      production: { ...production, ...relations, exports: exports || [] },
    });
  }

  return NextResponse.json({ production });
}

// ============================================================================
// PATCH /api/productions/[id] - Update production
// ============================================================================

async function handlePatch(
  request: AuthenticatedRequest,
  context?: { params?: Promise<Record<string, string>> }
) {
  const params = await context?.params;
  const id = params?.id;

  if (!id) {
    throw new ApiError('Production ID is required', 400);
  }

  const { supabase } = request;

  // Verify production exists and user owns it
  const { data: existing, error: existingError } = await supabase
    .from('influencer_productions')
    .select('id, user_id, workspace_id, status')
    .eq('id', id)
    .single();

  if (existingError || !existing) {
    throw new ApiError('Production not found', 404);
  }

  if (existing.workspace_id !== request.workspaceId) {
    throw new ApiError('Not authorized to update this production', 403);
  }

  // Don't allow updates to completed/cancelled productions (except status changes)
  const body = await validateBody(request, updateProductionSchema);

  if (['completed', 'cancelled'].includes(existing.status) && !body.status) {
    throw new ApiError('Cannot update a completed or cancelled production', 400);
  }

  const updateData: InfluencerProductionUpdate = {
    updated_at: new Date().toISOString(),
  };

  // Copy over valid fields
  if (body.influencer_id !== undefined) updateData.influencer_id = body.influencer_id;
  if (body.character_id !== undefined) updateData.character_id = body.character_id;
  if (body.script_id !== undefined) updateData.script_id = body.script_id;
  if (body.voice_id !== undefined) updateData.voice_id = body.voice_id;
  if (body.title !== undefined) updateData.title = body.title;
  if (body.status !== undefined) updateData.status = body.status;
  if (body.video_provider !== undefined) updateData.video_provider = body.video_provider;
  if (body.aspect_ratio !== undefined) updateData.aspect_ratio = body.aspect_ratio;
  if (body.resolution !== undefined) updateData.resolution = body.resolution;
  if (body.fps !== undefined) updateData.fps = body.fps;
  if (body.has_captions !== undefined) updateData.has_captions = body.has_captions;
  if (body.caption_style !== undefined) updateData.caption_style = body.caption_style;
  if (body.has_music !== undefined) updateData.has_music = body.has_music;
  if (body.music_track !== undefined) updateData.music_track = body.music_track;
  if (body.music_volume !== undefined) updateData.music_volume = body.music_volume;
  if (body.generation_config !== undefined) updateData.generation_config = body.generation_config;
  if (body.error_message !== undefined) updateData.error_message = body.error_message;

  const { data, error } = await supabase
    .from('influencer_productions')
    .update(updateData)
    .eq('id', id)
    .select()
    .single();

  if (error) {
    console.error('Error updating production:', error);
    throw new ApiError('Failed to update production', 500);
  }

  return NextResponse.json({ production: data });
}

// ============================================================================
// DELETE /api/productions/[id] - Delete production
// ============================================================================

async function handleDelete(
  request: AuthenticatedRequest,
  context?: { params?: Promise<Record<string, string>> }
) {
  const params = await context?.params;
  const id = params?.id;

  if (!id) {
    throw new ApiError('Production ID is required', 400);
  }

  const { supabase } = request;

  // Verify production exists and user owns it
  const { data: existing, error: existingError } = await supabase
    .from('influencer_productions')
    .select('id, user_id, workspace_id, status')
    .eq('id', id)
    .single();

  if (existingError || !existing) {
    throw new ApiError('Production not found', 404);
  }

  if (existing.workspace_id !== request.workspaceId) {
    throw new ApiError('Not authorized to delete this production', 403);
  }

  // Don't allow deletion of in-progress productions
  if (['generating_audio', 'generating_video', 'post_processing'].includes(existing.status)) {
    throw new ApiError('Cannot delete a production that is in progress', 400);
  }

  // Delete related exports first
  await supabase
    .from('production_exports')
    .delete()
    .eq('production_id', id);

  // Delete from queue if present
  await supabase
    .from('production_queue')
    .delete()
    .eq('production_id', id);

  // Delete production
  const { error } = await supabase
    .from('influencer_productions')
    .delete()
    .eq('id', id);

  if (error) {
    console.error('Error deleting production:', error);
    throw new ApiError('Failed to delete production', 500);
  }

  return NextResponse.json({ success: true });
}

// ============================================================================
// Exports
// ============================================================================

export const GET = protectedApi(handleGet, 'default');
export const PATCH = protectedApi(handlePatch, 'default');
export const DELETE = protectedApi(handleDelete, 'default');
