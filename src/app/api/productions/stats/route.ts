import { NextResponse } from 'next/server';
import { protectedApi, ApiError } from '@/lib/api-utils';
import { AuthenticatedRequest } from '@/lib/api-auth';
import type {
  ProductionStatus,
  VideoProvider,
  AspectRatio,
  ProductionStats,
  BatchStats,
  BatchStatus,
} from '@/lib/supabase/production-types';

// ============================================================================
// GET /api/productions/stats - Get production statistics
// ============================================================================

async function handleGet(request: AuthenticatedRequest) {
  const { supabase } = request;

  const { searchParams } = new URL(request.url);
  const influencerId = searchParams.get('influencer_id');
  const timeRange = searchParams.get('time_range') || '30d'; // 7d, 30d, 90d, all

  // Calculate date range
  let startDate: Date | null = null;
  const now = new Date();
  switch (timeRange) {
    case '7d':
      startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      break;
    case '30d':
      startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      break;
    case '90d':
      startDate = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
      break;
    case 'all':
    default:
      startDate = null;
  }

  // Build base query
  let productionsQuery = supabase
    .from('influencer_productions')
    .select('*')
    .eq('workspace_id', request.workspaceId);

  if (influencerId) {
    productionsQuery = productionsQuery.eq('influencer_id', influencerId);
  }

  if (startDate) {
    productionsQuery = productionsQuery.gte('created_at', startDate.toISOString());
  }

  const { data: productions, error: prodError } = await productionsQuery;

  if (prodError) {
    console.error('Error fetching productions for stats:', prodError);
    throw new ApiError('Failed to fetch production stats', 500);
  }

  // Calculate production stats
  const productionStats = calculateProductionStats(productions || []);

  // Get batch stats
  let batchQuery = supabase
    .from('production_batches')
    .select('*')
    .eq('workspace_id', request.workspaceId);

  if (influencerId) {
    batchQuery = batchQuery.eq('influencer_id', influencerId);
  }

  if (startDate) {
    batchQuery = batchQuery.gte('created_at', startDate.toISOString());
  }

  const { data: batches, error: batchError } = await batchQuery;

  if (batchError) {
    console.error('Error fetching batches for stats:', batchError);
    throw new ApiError('Failed to fetch batch stats', 500);
  }

  const batchStats = calculateBatchStats(batches || []);

  // Get recent activity
  const { data: recentProductions } = await supabase
    .from('influencer_productions')
    .select('id, title, status, created_at, completed_at')
    .eq('workspace_id', request.workspaceId)
    .order('created_at', { ascending: false })
    .limit(5);

  // Get queue size
  const { count: queueSize } = await supabase
    .from('production_queue')
    .select('id', { count: 'exact', head: true })
    .eq('workspace_id', request.workspaceId);

  return NextResponse.json({
    production_stats: productionStats,
    batch_stats: batchStats,
    queue_size: queueSize || 0,
    recent_productions: recentProductions || [],
    time_range: timeRange,
    generated_at: new Date().toISOString(),
  });
}

// ============================================================================
// Helper Functions
// ============================================================================

function calculateProductionStats(
  productions: Array<{
    status: ProductionStatus;
    video_provider: VideoProvider | null;
    aspect_ratio: AspectRatio;
    audio_credits_used: number;
    video_credits_used: number;
    video_duration_seconds: number | null;
    started_at: string | null;
    completed_at: string | null;
  }>
): ProductionStats {
  const byStatus: Record<ProductionStatus, number> = {
    draft: 0,
    queued: 0,
    generating_audio: 0,
    generating_video: 0,
    post_processing: 0,
    completed: 0,
    failed: 0,
    cancelled: 0,
  };

  const byProvider: Record<VideoProvider, number> = {
    runway: 0,
    kling: 0,
    pika: 0,
    veo: 0,
  };

  const byAspectRatio: Record<AspectRatio, number> = {
    '9:16': 0,
    '16:9': 0,
    '1:1': 0,
    '4:5': 0,
  };

  let totalCreditsUsed = 0;
  let totalVideoDuration = 0;
  let totalProductionTime = 0;
  let completedWithTime = 0;

  for (const prod of productions) {
    // Count by status
    byStatus[prod.status]++;

    // Count by provider
    if (prod.video_provider) {
      byProvider[prod.video_provider]++;
    }

    // Count by aspect ratio
    byAspectRatio[prod.aspect_ratio]++;

    // Sum credits
    totalCreditsUsed += (prod.audio_credits_used || 0) + (prod.video_credits_used || 0);

    // Sum video duration
    if (prod.video_duration_seconds) {
      totalVideoDuration += prod.video_duration_seconds;
    }

    // Calculate average production time
    if (prod.started_at && prod.completed_at) {
      const started = new Date(prod.started_at).getTime();
      const completed = new Date(prod.completed_at).getTime();
      totalProductionTime += (completed - started) / 1000;
      completedWithTime++;
    }
  }

  const inProgress =
    byStatus.queued +
    byStatus.generating_audio +
    byStatus.generating_video +
    byStatus.post_processing;

  return {
    total: productions.length,
    byStatus,
    byProvider,
    byAspectRatio,
    completed: byStatus.completed,
    failed: byStatus.failed,
    inProgress,
    totalCreditsUsed,
    avgProductionTimeSeconds:
      completedWithTime > 0 ? Math.round(totalProductionTime / completedWithTime) : null,
    totalVideoDurationSeconds: totalVideoDuration,
  };
}

function calculateBatchStats(
  batches: Array<{
    status: BatchStatus;
    total_productions: number;
    completed_productions: number;
    failed_productions: number;
  }>
): BatchStats {
  const byStatus: Record<BatchStatus, number> = {
    draft: 0,
    processing: 0,
    completed: 0,
    cancelled: 0,
  };

  let totalProductions = 0;
  let completedProductions = 0;
  let failedProductions = 0;

  for (const batch of batches) {
    byStatus[batch.status]++;
    totalProductions += batch.total_productions || 0;
    completedProductions += batch.completed_productions || 0;
    failedProductions += batch.failed_productions || 0;
  }

  return {
    total: batches.length,
    byStatus,
    totalProductions,
    completedProductions,
    failedProductions,
  };
}

// ============================================================================
// Exports
// ============================================================================

export const GET = protectedApi(handleGet, 'default');
