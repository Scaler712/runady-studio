import { NextResponse } from 'next/server';
import { z } from 'zod';
import { protectedApi, validateBody, ApiError } from '@/lib/api-utils';
import { AuthenticatedRequest } from '@/lib/api-auth';
import {
  getScript,
  getVariations,
  createVariation,
  type CreateVariationInput,
  type VariationType,
} from '@/lib/supabase/scripts';

// ============================================================================
// Schemas
// ============================================================================

const createVariationSchema = z.object({
  variation_type: z.enum(['hook', 'close', 'cta'] as const),
  content: z.string().min(1).max(10000),
  is_original: z.boolean().optional().default(false),
});

// ============================================================================
// Handlers
// ============================================================================

async function handleGet(
  request: AuthenticatedRequest,
  context?: { params?: Promise<Record<string, string>> }
) {
  const params = await context?.params;
  const scriptId = params?.id;

  if (!scriptId) {
    throw new ApiError('Script ID is required', 400);
  }

  // Verify script exists and user owns it
  const script = await getScript(scriptId);
  if (!script) {
    throw new ApiError('Script not found', 404);
  }

  if (script.workspace_id !== request.workspaceId) {
    throw new ApiError('Not authorized to access this script', 403);
  }

  const variations = await getVariations(scriptId);

  return NextResponse.json({
    script_id: scriptId,
    variations,
    count: variations.length,
  });
}

async function handlePost(
  request: AuthenticatedRequest,
  context?: { params?: Promise<Record<string, string>> }
) {
  const params = await context?.params;
  const scriptId = params?.id;

  if (!scriptId) {
    throw new ApiError('Script ID is required', 400);
  }

  // Verify script exists and user owns it
  const script = await getScript(scriptId);
  if (!script) {
    throw new ApiError('Script not found', 404);
  }

  if (script.workspace_id !== request.workspaceId) {
    throw new ApiError('Not authorized to modify this script', 403);
  }

  const body = await validateBody(request, createVariationSchema);

  const variationData: CreateVariationInput = {
    script_id: scriptId,
    variation_type: body.variation_type as VariationType,
    content: body.content,
    is_original: body.is_original,
  };

  const variation = await createVariation(variationData);

  if (!variation) {
    throw new ApiError('Failed to create variation', 500);
  }

  return NextResponse.json({ variation }, { status: 201 });
}

// ============================================================================
// Exports
// ============================================================================

export const GET = protectedApi(handleGet, 'default');
export const POST = protectedApi(handlePost, 'default');
