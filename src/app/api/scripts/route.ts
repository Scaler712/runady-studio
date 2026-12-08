import { NextResponse } from 'next/server';
import { z } from 'zod';
import { protectedApi, validateBody, ApiError } from '@/lib/api-utils';
import { AuthenticatedRequest } from '@/lib/api-auth';
import {
  createScript,
  getUserScripts,
  getScriptStats,
  type CreateScriptInput,
  type ScriptType,
  type ScriptStatus,
  type LifeForceDesire,
  type CtaType,
} from '@/lib/supabase/scripts';

// ============================================================================
// Schemas
// ============================================================================

const createScriptSchema = z.object({
  influencer_id: z.string().uuid().optional(),
  character_id: z.string().uuid().optional(),
  title: z.string().min(1).max(200),
  script_type: z.enum([
    'affirmation_vision',
    'problem_solution',
    'quiet_truth',
    'pattern_interrupt',
    'story_based',
    'soft_bridge',
    'testimonial_bridge',
    'direct_ask',
  ] as const),
  hook: z.string().min(1).max(1000),
  body: z.string().min(1).max(5000),
  close: z.string().max(1000).optional(),
  life_force_appeals: z.array(z.enum([
    'survival_life_extension',
    'food_beverages',
    'freedom_from_fear',
    'sexual_companionship',
    'comfortable_living',
    'superiority_winning',
    'care_protection_loved_ones',
    'social_approval',
  ] as const)).optional().default([]),
  target_emotion: z.string().max(200).optional(),
  reframe_used: z.string().max(500).optional(),
  mental_movies: z.array(z.string()).optional(),
  cta_type: z.enum(['link_in_bio', 'dm_trigger', 'comment_trigger', 'save_follow'] as const).optional(),
  cta_text: z.string().max(500).optional(),
  offer_id: z.string().uuid().optional(),
  niche: z.string().max(200).optional(),
  status: z.enum(['draft', 'approved', 'used', 'archived'] as const).optional().default('draft'),
});

const listScriptsSchema = z.object({
  influencer_id: z.string().uuid().optional(),
  character_id: z.string().uuid().optional(),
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
  status: z.enum(['draft', 'approved', 'used', 'archived'] as const).optional(),
  niche: z.string().max(200).optional(),
  limit: z.coerce.number().min(1).max(100).optional().default(20),
  offset: z.coerce.number().min(0).optional().default(0),
  include_stats: z.coerce.boolean().optional().default(false),
});

// ============================================================================
// Handlers
// ============================================================================

async function handleGet(request: AuthenticatedRequest) {
  const { searchParams } = new URL(request.url);

  // Parse query params
  const params = listScriptsSchema.parse({
    influencer_id: searchParams.get('influencer_id') || undefined,
    character_id: searchParams.get('character_id') || undefined,
    script_type: searchParams.get('script_type') || undefined,
    status: searchParams.get('status') || undefined,
    niche: searchParams.get('niche') || undefined,
    limit: searchParams.get('limit') || 20,
    offset: searchParams.get('offset') || 0,
    include_stats: searchParams.get('include_stats') || false,
  });

  const scripts = await getUserScripts(request.workspaceId, {
    influencerId: params.influencer_id,
    characterId: params.character_id,
    scriptType: params.script_type as ScriptType | undefined,
    status: params.status as ScriptStatus | undefined,
    niche: params.niche,
    limit: params.limit,
    offset: params.offset,
  });

  let stats = null;
  if (params.include_stats) {
    stats = await getScriptStats(request.workspaceId);
  }

  return NextResponse.json({
    scripts,
    pagination: {
      limit: params.limit,
      offset: params.offset,
      hasMore: scripts.length === params.limit,
    },
    ...(stats && { stats }),
  });
}

async function handlePost(request: AuthenticatedRequest) {
  const body = await validateBody(request, createScriptSchema);

  const scriptData: CreateScriptInput = {
    user_id: request.userId,
    influencer_id: body.influencer_id,
    character_id: body.character_id,
    title: body.title,
    script_type: body.script_type as ScriptType,
    hook: body.hook,
    body: body.body,
    close: body.close,
    life_force_appeals: body.life_force_appeals as LifeForceDesire[],
    target_emotion: body.target_emotion,
    reframe_used: body.reframe_used,
    mental_movies: body.mental_movies,
    cta_type: body.cta_type as CtaType | undefined,
    cta_text: body.cta_text,
    offer_id: body.offer_id,
    niche: body.niche,
    status: body.status as ScriptStatus,
  };

  const script = await createScript(scriptData);

  if (!script) {
    throw new ApiError('Failed to create script', 500);
  }

  return NextResponse.json({ script }, { status: 201 });
}

// ============================================================================
// Exports
// ============================================================================

export const GET = protectedApi(handleGet, 'default');
export const POST = protectedApi(handlePost, 'default');
