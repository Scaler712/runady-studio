import { NextResponse } from 'next/server';
import { protectedApi } from '@/lib/api-utils';
import type { AuthenticatedRequest } from '@/lib/api-auth';

// ============================================================================
// GET /api/templates/previews
//
// Returns the latest completed video output per template the user has used.
// Backs the personal preview shown on each card in the templates dialog.
//
// Response: { previews: { [templateId]: { videoUrl, runId, workflowId, completedAt } } }
// ============================================================================

interface TemplatePreviewRow {
  template_id: string;
  video_url: string;
  workflow_id: string;
  run_id: string;
  completed_at: string | null;
}

export interface TemplatePreview {
  videoUrl: string;
  workflowId: string;
  runId: string;
  completedAt: string | null;
}

async function handleGet(request: AuthenticatedRequest) {
  const { data, error } = await request.supabase.rpc('get_template_previews');

  if (error) {
    console.error('[templates/previews] RPC error:', error.message, error.code);
    return NextResponse.json({ previews: {} });
  }

  const rows = (data as TemplatePreviewRow[] | null) ?? [];
  const previews: Record<string, TemplatePreview> = {};
  for (const row of rows) {
    if (!row.template_id || !row.video_url) continue;
    previews[row.template_id] = {
      videoUrl: row.video_url,
      workflowId: row.workflow_id,
      runId: row.run_id,
      completedAt: row.completed_at,
    };
  }

  return NextResponse.json({ previews });
}

export const GET = protectedApi(handleGet);
