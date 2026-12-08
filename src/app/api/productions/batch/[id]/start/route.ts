import { NextResponse } from 'next/server';
import { SupabaseClient } from '@supabase/supabase-js';
import { protectedApi, ApiError } from '@/lib/api-utils';
import { AuthenticatedRequest } from '@/lib/api-auth';
import type { BatchStatus, ProductionStatus } from '@/lib/supabase/production-types';

// ============================================================================
// POST /api/productions/batch/[id]/start - Start batch processing
// ============================================================================

async function handlePost(
  request: AuthenticatedRequest,
  context?: { params?: Promise<Record<string, string>> }
) {
  const params = await context?.params;
  const id = params?.id;

  if (!id) {
    throw new ApiError('Batch ID is required', 400);
  }

  const { supabase } = request;

  // Get batch with productions
  const { data: batch, error: batchError } = await supabase
    .from('production_batches')
    .select('*')
    .eq('id', id)
    .single();

  if (batchError || !batch) {
    throw new ApiError('Batch not found', 404);
  }

  // Verify ownership
  if (batch.workspace_id !== request.workspaceId) {
    throw new ApiError('Not authorized to start this batch', 403);
  }

  // Check if batch can be started
  if (batch.status === 'processing') {
    throw new ApiError('Batch is already processing', 400);
  }

  if (batch.status === 'completed') {
    throw new ApiError('Batch is already completed', 400);
  }

  // Get productions in this batch
  const { data: batchProductions, error: prodsError } = await supabase
    .from('batch_productions')
    .select(
      `
      production_id,
      position,
      influencer_productions (
        id,
        status,
        script_id,
        voice_id
      )
    `
    )
    .eq('batch_id', id)
    .order('position', { ascending: true });

  if (prodsError) {
    throw new ApiError('Failed to get batch productions', 500);
  }

  if (!batchProductions || batchProductions.length === 0) {
    throw new ApiError('Batch has no productions to process', 400);
  }

  // Validate all productions are ready
  const invalidProductions: string[] = [];
  for (const bp of batchProductions) {
    const prod = bp.influencer_productions as unknown as {
      id: string;
      status: string;
      script_id: string | null;
      voice_id: string | null;
    } | null;

    if (!prod) continue;

    // Check if production has required fields
    if (!prod.script_id || !prod.voice_id) {
      invalidProductions.push(prod.id);
    }

    // Check if production is in a valid state
    if (!['draft', 'failed'].includes(prod.status)) {
      invalidProductions.push(prod.id);
    }
  }

  if (invalidProductions.length > 0) {
    throw new ApiError(
      `${invalidProductions.length} production(s) are not ready. Each production must have a script and voice, and be in draft or failed status.`,
      400
    );
  }

  // Update batch status to processing
  const startTime = new Date().toISOString();
  await supabase
    .from('production_batches')
    .update({
      status: 'processing' as BatchStatus,
      started_at: startTime,
      updated_at: startTime,
    })
    .eq('id', id);

  // Start processing productions in background
  processBatch(
    supabase,
    id,
    request.userId,
    batchProductions.map((bp) => bp.production_id),
    request.url
  ).catch((err) => {
    console.error('Batch processing error:', err);
  });

  return NextResponse.json({
    success: true,
    batch_id: id,
    status: 'processing',
    total_productions: batchProductions.length,
    message: 'Batch processing started. Productions will be processed sequentially.',
  });
}

// ============================================================================
// Batch Processing (Background Job Simulation)
// ============================================================================

async function processBatch(
  supabase: SupabaseClient,
  batchId: string,
  userId: string,
  productionIds: string[],
  baseUrl: string
) {
  console.log(`[Batch ${batchId}] Starting batch processing for ${productionIds.length} productions`);

  let completedCount = 0;
  let failedCount = 0;

  for (const productionId of productionIds) {
    try {
      console.log(`[Batch ${batchId}] Processing production ${productionId}`);

      // Update production to queued
      await supabase
        .from('influencer_productions')
        .update({
          status: 'queued' as ProductionStatus,
          queued_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq('id', productionId);

      // Trigger generation pipeline
      // In a real implementation, this would be a proper background job
      const origin = new URL(baseUrl).origin;
      const response = await fetch(`${origin}/api/productions/${productionId}/generate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          // Note: In production, you'd need a service-to-service auth mechanism
        },
      });

      if (!response.ok) {
        throw new Error(`Failed to start production: ${response.statusText}`);
      }

      // Wait for production to complete (poll status)
      const maxWaitTime = 10 * 60 * 1000; // 10 minutes
      const pollInterval = 5000; // 5 seconds
      const startTime = Date.now();

      while (Date.now() - startTime < maxWaitTime) {
        await new Promise((resolve) => setTimeout(resolve, pollInterval));

        const { data: prod } = await supabase
          .from('influencer_productions')
          .select('status')
          .eq('id', productionId)
          .single();

        if (prod?.status === 'completed') {
          completedCount++;
          break;
        }

        if (prod?.status === 'failed') {
          failedCount++;
          break;
        }

        // Still processing, continue polling
      }

      // Update batch progress
      await supabase
        .from('production_batches')
        .update({
          completed_productions: completedCount,
          failed_productions: failedCount,
          updated_at: new Date().toISOString(),
        })
        .eq('id', batchId);
    } catch (error) {
      console.error(`[Batch ${batchId}] Error processing production ${productionId}:`, error);
      failedCount++;

      // Mark production as failed
      await supabase
        .from('influencer_productions')
        .update({
          status: 'failed' as ProductionStatus,
          error_message: error instanceof Error ? error.message : 'Unknown error',
          completed_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq('id', productionId);

      // Update batch progress
      await supabase
        .from('production_batches')
        .update({
          failed_productions: failedCount,
          updated_at: new Date().toISOString(),
        })
        .eq('id', batchId);
    }
  }

  // Mark batch as completed
  const finalStatus: BatchStatus =
    failedCount === productionIds.length ? 'cancelled' : 'completed';

  await supabase
    .from('production_batches')
    .update({
      status: finalStatus,
      completed_productions: completedCount,
      failed_productions: failedCount,
      completed_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq('id', batchId);

  console.log(
    `[Batch ${batchId}] Batch processing completed. Success: ${completedCount}, Failed: ${failedCount}`
  );
}

// ============================================================================
// Exports
// ============================================================================

export const POST = protectedApi(handlePost, 'aiGeneration');
