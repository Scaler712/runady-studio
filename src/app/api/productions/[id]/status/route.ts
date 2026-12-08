import { NextResponse } from 'next/server';
import { protectedApi, ApiError } from '@/lib/api-utils';
import { AuthenticatedRequest } from '@/lib/api-auth';
import { PRODUCTION_STATUS_INFO } from '@/lib/supabase/production-types';

// ============================================================================
// GET /api/productions/[id]/status - Get production status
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

  const { data: production, error } = await supabase
    .from('influencer_productions')
    .select(`
      id,
      status,
      audio_url,
      audio_duration_seconds,
      audio_generated_at,
      video_url,
      video_job_id,
      video_duration_seconds,
      video_generated_at,
      thumbnail_url,
      final_video_url,
      final_video_size_bytes,
      error_message,
      retry_count,
      audio_credits_used,
      video_credits_used,
      total_credits_used,
      queued_at,
      started_at,
      completed_at,
      created_at,
      updated_at
    `)
    .eq('id', id)
    .single();

  if (error || !production) {
    throw new ApiError('Production not found', 404);
  }

  // Verify ownership
  const { data: fullProd } = await supabase
    .from('influencer_productions')
    .select('user_id, workspace_id')
    .eq('id', id)
    .single();

  if (fullProd?.workspace_id !== request.workspaceId) {
    throw new ApiError('Not authorized to access this production', 403);
  }

  // Calculate progress based on status
  let progress = 0;
  let currentStep = '';
  let estimatedTimeRemaining: number | null = null;

  switch (production.status) {
    case 'draft':
      progress = 0;
      currentStep = 'Not started';
      break;
    case 'queued':
      progress = 5;
      currentStep = 'Waiting in queue';
      estimatedTimeRemaining = 60; // 1 minute estimate
      break;
    case 'generating_audio':
      progress = 20;
      currentStep = 'Generating voiceover from script';
      estimatedTimeRemaining = 30; // 30 seconds estimate
      break;
    case 'generating_video':
      progress = 50;
      currentStep = 'Generating video content';
      estimatedTimeRemaining = 120; // 2 minutes estimate
      break;
    case 'post_processing':
      progress = 80;
      currentStep = 'Adding captions and music';
      estimatedTimeRemaining = 30; // 30 seconds estimate
      break;
    case 'completed':
      progress = 100;
      currentStep = 'Completed';
      estimatedTimeRemaining = 0;
      break;
    case 'failed':
      progress = 0;
      currentStep = 'Failed';
      break;
    case 'cancelled':
      progress = 0;
      currentStep = 'Cancelled';
      break;
  }

  // Calculate actual processing time if completed
  let processingTimeSeconds: number | null = null;
  if (production.started_at && production.completed_at) {
    const started = new Date(production.started_at).getTime();
    const completed = new Date(production.completed_at).getTime();
    processingTimeSeconds = Math.round((completed - started) / 1000);
  }

  const statusInfo = PRODUCTION_STATUS_INFO[production.status as keyof typeof PRODUCTION_STATUS_INFO];

  return NextResponse.json({
    id: production.id,
    status: production.status,
    statusInfo: {
      name: statusInfo?.name || production.status,
      description: statusInfo?.description || '',
      color: statusInfo?.color || 'gray',
    },
    progress: {
      percentage: progress,
      currentStep,
      estimatedTimeRemaining,
    },
    stages: {
      audio: {
        completed: !!production.audio_url,
        url: production.audio_url,
        duration: production.audio_duration_seconds,
        completedAt: production.audio_generated_at,
        creditsUsed: production.audio_credits_used,
      },
      video: {
        completed: !!production.video_url,
        url: production.video_url,
        jobId: production.video_job_id,
        duration: production.video_duration_seconds,
        completedAt: production.video_generated_at,
        thumbnailUrl: production.thumbnail_url,
        creditsUsed: production.video_credits_used,
      },
      final: {
        completed: !!production.final_video_url,
        url: production.final_video_url,
        fileSizeBytes: production.final_video_size_bytes,
      },
    },
    error: production.error_message ? {
      message: production.error_message,
      retryCount: production.retry_count,
      canRetry: production.retry_count < 3,
    } : null,
    credits: {
      audio: production.audio_credits_used,
      video: production.video_credits_used,
      total: production.total_credits_used,
    },
    timing: {
      queuedAt: production.queued_at,
      startedAt: production.started_at,
      completedAt: production.completed_at,
      processingTimeSeconds,
    },
    createdAt: production.created_at,
    updatedAt: production.updated_at,
  });
}

// ============================================================================
// Exports
// ============================================================================

export const GET = protectedApi(handleGet, 'default');
