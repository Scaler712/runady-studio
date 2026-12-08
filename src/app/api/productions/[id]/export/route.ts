import { NextResponse } from 'next/server';
import { SupabaseClient } from '@supabase/supabase-js';
import { protectedApi, validateBody, ApiError } from '@/lib/api-utils';
import { createExportSchema } from '@/lib/validations';
import { AuthenticatedRequest } from '@/lib/api-auth';
import type { ExportPlatform, ProductionExportInsert, ExportStatus } from '@/lib/supabase/production-types';

// ============================================================================
// POST /api/productions/[id]/export - Create exports for platforms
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

  const body = await validateBody(request, createExportSchema);

  const { supabase } = request;

  // Get production
  const { data: production, error } = await supabase
    .from('influencer_productions')
    .select('id, user_id, workspace_id, status, final_video_url, video_url')
    .eq('id', id)
    .single();

  if (error || !production) {
    throw new ApiError('Production not found', 404);
  }

  // Verify ownership
  if (production.workspace_id !== request.workspaceId) {
    throw new ApiError('Not authorized to export this production', 403);
  }

  // Check if production is completed
  if (production.status !== 'completed') {
    throw new ApiError('Only completed productions can be exported', 400);
  }

  // Check if there's a video to export
  const videoUrl = production.final_video_url || production.video_url;
  if (!videoUrl) {
    throw new ApiError('Production has no video to export', 400);
  }

  // Check for existing exports for these platforms
  const { data: existingExports } = await supabase
    .from('production_exports')
    .select('platform, status')
    .eq('production_id', id)
    .in('platform', body.platforms);

  const existingPlatforms = new Set(
    (existingExports || [])
      .filter((e) => e.status !== 'failed')
      .map((e) => e.platform)
  );

  // Filter out platforms that already have successful exports
  const newPlatforms = body.platforms.filter(
    (platform) => !existingPlatforms.has(platform)
  );

  if (newPlatforms.length === 0) {
    throw new ApiError('All requested platforms already have exports', 400);
  }

  // Create export records for each platform
  const exportRecords: ProductionExportInsert[] = newPlatforms.map(
    (platform) => ({
      production_id: id,
      user_id: request.userId,
      workspace_id: request.workspaceId,
      platform: platform as ExportPlatform,
      settings: body.settings || {},
      status: 'pending' as ExportStatus,
      created_at: new Date().toISOString(),
    })
  );

  const { data: exports, error: insertError } = await supabase
    .from('production_exports')
    .insert(exportRecords)
    .select();

  if (insertError) {
    console.error('Error creating exports:', insertError);
    throw new ApiError('Failed to create exports', 500);
  }

  // Start export processing for each platform (async)
  // In a real implementation, this would be a background job
  const baseUrl = new URL(request.url).origin;
  for (const exp of exports || []) {
    processExport(
      supabase,
      exp.id,
      exp.platform,
      videoUrl,
      body.settings || {}
    ).catch((err) => {
      console.error(`Error processing export ${exp.id}:`, err);
    });
  }

  return NextResponse.json(
    {
      success: true,
      exports: exports || [],
      skipped_platforms: Array.from(existingPlatforms),
      message: `Created ${newPlatforms.length} export(s)`,
    },
    { status: 201 }
  );
}

// ============================================================================
// Export Processing (Background Job Simulation)
// ============================================================================

async function processExport(
  supabase: SupabaseClient,
  exportId: string,
  platform: ExportPlatform,
  sourceVideoUrl: string,
  settings: Record<string, unknown>
) {
  try {
    // Update status to processing
    await supabase
      .from('production_exports')
      .update({
        status: 'processing' as ExportStatus,
      })
      .eq('id', exportId);

    console.log(`Processing export ${exportId} for platform ${platform}`);

    // Simulate export processing
    // In a real implementation, this would:
    // 1. Download the source video
    // 2. Re-encode/resize for the target platform
    // 3. Add platform-specific watermarks if needed
    // 4. Upload to storage
    await new Promise((resolve) => setTimeout(resolve, 3000));

    // Simulate success
    const exportUrl = `https://storage.example.com/exports/${platform}/${exportId}.mp4`;
    const fileSizeBytes = Math.floor(Math.random() * 50_000_000) + 5_000_000; // 5-55MB

    await supabase
      .from('production_exports')
      .update({
        status: 'completed' as ExportStatus,
        export_url: exportUrl,
        file_size_bytes: fileSizeBytes,
        exported_at: new Date().toISOString(),
      })
      .eq('id', exportId);

    console.log(`Export ${exportId} completed successfully`);
  } catch (error) {
    console.error(`Export ${exportId} failed:`, error);

    await supabase
      .from('production_exports')
      .update({
        status: 'failed' as ExportStatus,
        error_message: error instanceof Error ? error.message : 'Unknown error',
      })
      .eq('id', exportId);
  }
}

// ============================================================================
// GET /api/productions/[id]/export - Get exports for a production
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

  // Verify production ownership
  const { data: production } = await supabase
    .from('influencer_productions')
    .select('user_id, workspace_id')
    .eq('id', id)
    .single();

  if (!production) {
    throw new ApiError('Production not found', 404);
  }

  if (production.workspace_id !== request.workspaceId) {
    throw new ApiError('Not authorized to access this production', 403);
  }

  // Get exports
  const { data: exports, error } = await supabase
    .from('production_exports')
    .select('*')
    .eq('production_id', id)
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error fetching exports:', error);
    throw new ApiError('Failed to fetch exports', 500);
  }

  return NextResponse.json({
    exports: exports || [],
  });
}

// ============================================================================
// Exports
// ============================================================================

export const POST = protectedApi(handlePost, 'default');
export const GET = protectedApi(handleGet, 'default');
