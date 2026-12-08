/**
 * GET    /api/library/characters/[id]  — fetch one
 * PATCH  /api/library/characters/[id]  — partial update
 * DELETE /api/library/characters/[id]  — remove
 */

import { NextResponse } from 'next/server';
import { z } from 'zod';
import { protectedApi, ApiError } from '@/lib/api-utils';
import type { AuthenticatedRequest } from '@/lib/api-auth';
import {
  getCharacter,
  updateCharacter,
  deleteCharacter,
  type CharacterUpdate,
} from '@/lib/supabase/characters';

function extractId(request: AuthenticatedRequest): string {
  const parts = request.nextUrl.pathname.split('/');
  return parts[parts.length - 1];
}

async function handleGet(request: AuthenticatedRequest) {
  const id = extractId(request);
  const c = await getCharacter(request.supabase, id);
  if (!c) throw new ApiError('Not found', 404);
  return NextResponse.json({ character: c });
}

const updateSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  niche: z.string().max(100).optional().nullable(),
  vibe: z.string().max(100).optional().nullable(),
  identity_card: z.record(z.string(), z.unknown()).optional(),
  prompt_seed: z.string().min(1).max(4_000).optional(),
  realism_keywords: z.array(z.string()).optional(),
  outfit_variations: z.array(z.record(z.string(), z.unknown())).optional(),
  reference_images: z.array(z.string().url()).optional(),
});

async function handlePatch(request: AuthenticatedRequest) {
  const id = extractId(request);
  const body = await request.json();
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    throw new ApiError(`Invalid body: ${parsed.error.message}`, 400);
  }
  try {
    const updated = await updateCharacter(
      request.supabase,
      id,
      parsed.data as unknown as CharacterUpdate,
    );
    return NextResponse.json({ character: updated });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unknown';
    throw new ApiError(`Update failed: ${msg}`, 500);
  }
}

async function handleDelete(request: AuthenticatedRequest) {
  const id = extractId(request);
  const ok = await deleteCharacter(request.supabase, id);
  if (!ok) throw new ApiError('Delete failed', 500);
  return NextResponse.json({ ok: true });
}

export const GET = protectedApi(handleGet, 'default');
export const PATCH = protectedApi(handlePatch, 'default');
export const DELETE = protectedApi(handleDelete, 'default');
