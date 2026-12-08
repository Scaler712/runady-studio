import { NextResponse } from 'next/server';
import { z } from 'zod';
import { protectedApi, validateBody, ApiError } from '@/lib/api-utils';
import { AuthenticatedRequest } from '@/lib/api-auth';
import {
  getScript,
  getScriptWithRelations,
  updateScript,
  deleteScript,
  type UpdateScriptInput,
  type ScriptType,
  type ScriptStatus,
} from '@/lib/supabase/scripts';

// ============================================================================
// Schemas
// ============================================================================

const updateScriptSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  script_type: z.enum([
    'affirmation_vision',
    'problem_solution',
    'quiet_truth',
    'pattern_interrupt',
    'story_based',
    'soft_bridge',
    'testimonial_bridge',
    'direct_ask',
  ] as const).optional(),
  niche: z.string().min(1).max(100).optional(),
  hook: z.string().min(1).max(1000).optional(),
  body: z.string().min(1).max(5000).optional(),
  close: z.string().min(1).max(1000).optional().nullable(),
  life_force_appeals: z.array(z.enum([
    'survival_life_extension',
    'food_beverages',
    'freedom_from_fear',
    'sexual_companionship',
    'comfortable_living',
    'superiority_winning',
    'care_protection_loved_ones',
    'social_approval',
  ] as const)).optional(),
  target_emotion: z.string().max(200).optional().nullable(),
  reframe_used: z.string().max(500).optional().nullable(),
  mental_movies: z.array(z.string()).optional().nullable(),
  cta_type: z.enum(['link_in_bio', 'dm_trigger', 'comment_trigger', 'save_follow'] as const).optional().nullable(),
  cta_text: z.string().max(500).optional().nullable(),
  status: z.enum(['draft', 'approved', 'used', 'archived'] as const).optional(),
});

// ============================================================================
// Handlers
// ============================================================================

async function handleGet(
  request: AuthenticatedRequest,
  context?: { params?: Promise<Record<string, string>> }
) {
  const params = await context?.params;
  const id = params?.id;

  if (!id) {
    throw new ApiError('Script ID is required', 400);
  }

  const { searchParams } = new URL(request.url);
  const includeRelations = searchParams.get('include_relations') === 'true';

  const script = includeRelations
    ? await getScriptWithRelations(id)
    : await getScript(id);

  if (!script) {
    throw new ApiError('Script not found', 404);
  }

  // Verify ownership
  if (script.workspace_id !== request.workspaceId) {
    throw new ApiError('Not authorized to access this script', 403);
  }

  return NextResponse.json({ script });
}

async function handlePatch(
  request: AuthenticatedRequest,
  context?: { params?: Promise<Record<string, string>> }
) {
  const params = await context?.params;
  const id = params?.id;

  if (!id) {
    throw new ApiError('Script ID is required', 400);
  }

  // Verify script exists and user owns it
  const existingScript = await getScript(id);
  if (!existingScript) {
    throw new ApiError('Script not found', 404);
  }

  if (existingScript.workspace_id !== request.workspaceId) {
    throw new ApiError('Not authorized to update this script', 403);
  }

  const body = await validateBody(request, updateScriptSchema);

  const updateData: UpdateScriptInput = {};

  if (body.title !== undefined) updateData.title = body.title;
  if (body.script_type !== undefined) updateData.script_type = body.script_type as ScriptType;
  if (body.niche !== undefined) updateData.niche = body.niche;
  if (body.hook !== undefined) updateData.hook = body.hook;
  if (body.body !== undefined) updateData.body = body.body;
  if (body.close !== undefined) updateData.close = body.close;
  if (body.life_force_appeals !== undefined) updateData.life_force_appeals = body.life_force_appeals;
  if (body.target_emotion !== undefined) updateData.target_emotion = body.target_emotion;
  if (body.reframe_used !== undefined) updateData.reframe_used = body.reframe_used;
  if (body.mental_movies !== undefined) updateData.mental_movies = body.mental_movies;
  if (body.cta_type !== undefined) updateData.cta_type = body.cta_type;
  if (body.cta_text !== undefined) updateData.cta_text = body.cta_text;
  if (body.status !== undefined) updateData.status = body.status as ScriptStatus;

  const script = await updateScript(id, updateData);

  if (!script) {
    throw new ApiError('Failed to update script', 500);
  }

  return NextResponse.json({ script });
}

async function handleDelete(
  request: AuthenticatedRequest,
  context?: { params?: Promise<Record<string, string>> }
) {
  const params = await context?.params;
  const id = params?.id;

  if (!id) {
    throw new ApiError('Script ID is required', 400);
  }

  // Verify script exists and user owns it
  const existingScript = await getScript(id);
  if (!existingScript) {
    throw new ApiError('Script not found', 404);
  }

  if (existingScript.workspace_id !== request.workspaceId) {
    throw new ApiError('Not authorized to delete this script', 403);
  }

  const success = await deleteScript(id);

  if (!success) {
    throw new ApiError('Failed to delete script', 500);
  }

  return NextResponse.json({ success: true });
}

// ============================================================================
// Exports
// ============================================================================

export const GET = protectedApi(handleGet, 'default');
export const PATCH = protectedApi(handlePatch, 'default');
export const DELETE = protectedApi(handleDelete, 'default');
