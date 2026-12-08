import { NextResponse } from 'next/server';
import { protectedApi, validateBody, ApiError } from '@/lib/api-utils';
import { retryProductionSchema } from '@/lib/validations';
import { AuthenticatedRequest } from '@/lib/api-auth';
import type { ProductionStatus } from '@/lib/supabase/production-types';

// ============================================================================
// POST /api/productions/[id]/retry - Retry a failed production
// ============================================================================

async function handlePost(
  request: AuthenticatedRequest,
  context?: { params?: Promise<Record<string, string>> }
) {
  const params = await context?.params;
  const id = params?.id;

  if (!id) {
    throw new ApiError('Production ID is required', 400);
  }

  const body = await validateBody(request, retryProductionSchema);

  const { supabase } = request;

  // Get production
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
    throw new ApiError('Not authorized to retry this production', 403);
  }

  // Check if production can be retried
  if (production.status !== 'failed') {
    throw new ApiError('Only failed productions can be retried', 400);
  }

  if (production.retry_count >= 3) {
    throw new ApiError('Maximum retry attempts (3) exceeded', 400);
  }

  // Determine which stage to retry from
  let retryFromStage: ProductionStatus = 'queued';

  if (body.from_stage) {
    // User specified a stage to retry from
    retryFromStage = body.from_stage;
  } else {
    // Auto-determine based on what's already completed
    if (production.audio_url && !production.video_url) {
      // Audio done, video failed - retry from video
      retryFromStage = 'generating_video';
    } else if (production.video_url && !production.final_video_url) {
      // Video done, post-processing failed - retry from post-processing
      retryFromStage = 'post_processing';
    }
    // Otherwise start from the beginning (queued)
  }

  // Reset the production for retry
  const updateData: Record<string, unknown> = {
    status: retryFromStage,
    error_message: null,
    retry_count: production.retry_count + 1,
    completed_at: null,
    updated_at: new Date().toISOString(),
  };

  // Clear data for stages that need to be re-run
  if (retryFromStage === 'queued' || retryFromStage === 'generating_audio') {
    updateData.audio_url = null;
    updateData.audio_duration_seconds = null;
    updateData.audio_generated_at = null;
    updateData.video_url = null;
    updateData.thumbnail_url = null;
    updateData.video_job_id = null;
    updateData.video_duration_seconds = null;
    updateData.video_generated_at = null;
    updateData.final_video_url = null;
    updateData.final_video_size_bytes = null;
    updateData.started_at = new Date().toISOString();
  } else if (retryFromStage === 'generating_video') {
    updateData.video_url = null;
    updateData.thumbnail_url = null;
    updateData.video_job_id = null;
    updateData.video_duration_seconds = null;
    updateData.video_generated_at = null;
    updateData.final_video_url = null;
    updateData.final_video_size_bytes = null;
  } else if (retryFromStage === 'post_processing') {
    updateData.final_video_url = null;
    updateData.final_video_size_bytes = null;
  }

  const { data: updated, error: updateError } = await supabase
    .from('influencer_productions')
    .update(updateData)
    .eq('id', id)
    .select()
    .single();

  if (updateError) {
    console.error('Error retrying production:', updateError);
    throw new ApiError('Failed to retry production', 500);
  }

  // Trigger the generation pipeline again
  // In a real implementation, this would be a background job
  const baseUrl = new URL(request.url).origin;
  fetch(`${baseUrl}/api/productions/${id}/generate`, {
    method: 'POST',
    headers: {
      Cookie: request.headers.get('cookie') || '',
    },
  }).catch(err => {
    console.error('Error triggering production retry:', err);
  });

  return NextResponse.json({
    success: true,
    production: updated,
    message: `Production retry initiated from stage: ${retryFromStage}`,
    retry_count: production.retry_count + 1,
    max_retries: 3,
  });
}

// ============================================================================
// Exports
// ============================================================================

export const POST = protectedApi(handlePost, 'default');
