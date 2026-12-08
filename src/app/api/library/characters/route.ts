/**
 * GET  /api/library/characters      — list workspace's characters
 * POST /api/library/characters      — create a new character
 *
 * Note: separate from the legacy /api/characters endpoint which uses the
 * `influencer_characters` table. This one uses the new `characters` table
 * introduced for the Router (Phase 6 of the Brief-to-Workflow masterplan).
 */

import { NextResponse } from 'next/server';
import { z } from 'zod';
import { protectedApi, ApiError } from '@/lib/api-utils';
import type { AuthenticatedRequest } from '@/lib/api-auth';
import {
  listCharacters,
  createCharacter,
  type CharacterInsert,
} from '@/lib/supabase/characters';

async function handleGet(request: AuthenticatedRequest) {
  const characters = await listCharacters(request.supabase, request.workspaceId);
  return NextResponse.json({ characters });
}

const insertSchema = z.object({
  name: z.string().min(1).max(100),
  niche: z.string().max(100).optional().nullable(),
  vibe: z.string().max(100).optional().nullable(),
  identity_card: z.record(z.string(), z.unknown()).default({}),
  prompt_seed: z.string().min(1).max(4_000),
  realism_keywords: z.array(z.string()).default([]),
  outfit_variations: z.array(z.record(z.string(), z.unknown())).default([]),
  reference_images: z.array(z.string().url()).default([]),
});

async function handlePost(request: AuthenticatedRequest) {
  const body = await request.json();
  const parsed = insertSchema.safeParse(body);
  if (!parsed.success) {
    throw new ApiError(`Invalid body: ${parsed.error.message}`, 400);
  }
  const insert: CharacterInsert = {
    workspace_id: request.workspaceId,
    created_by: request.userId,
    name: parsed.data.name,
    niche: parsed.data.niche ?? null,
    vibe: parsed.data.vibe ?? null,
    identity_card: parsed.data.identity_card,
    prompt_seed: parsed.data.prompt_seed,
    realism_keywords: parsed.data.realism_keywords,
    outfit_variations: parsed.data.outfit_variations as unknown as CharacterInsert['outfit_variations'],
    reference_images: parsed.data.reference_images,
  };
  try {
    const created = await createCharacter(request.supabase, insert);
    return NextResponse.json({ character: created }, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unknown error';
    if (msg.includes('relation') && msg.includes('does not exist')) {
      throw new ApiError(
        'Characters table not found. Apply migration supabase/migrations/20260101000000_runady_baseline.sql',
        503,
      );
    }
    throw new ApiError(`Create character failed: ${msg}`, 500);
  }
}

export const GET = protectedApi(handleGet, 'default');
export const POST = protectedApi(handlePost, 'default');
