/**
 * GET/PUT /api/workspace/brand-research
 *
 * Persistent per-workspace brand research. Read by the Router to inject into
 * the Scriptwriter LLM. Written from the Brand Kit page → Brand Research section.
 */

import { NextResponse } from 'next/server';
import { z } from 'zod';
import { protectedApi, ApiError, validateBody } from '@/lib/api-utils';
import type { AuthenticatedRequest } from '@/lib/api-auth';

export interface BrandResearch {
  raw_text?: string;
  pain_points?: string[];
  desires?: string[];
  objections?: string[];
  golden_nuggets?: string[];
  language_notes?: string;
  /** Up to 5 paragraphs of winning-ad copy / customer testimonials the
   *  Router treats as authoritative tone reference (mimic cadence + vocab). */
  voice_samples?: string[];
}

const researchSchema = z.object({
  raw_text: z.string().max(20_000).optional(),
  pain_points: z.array(z.string().max(500)).max(50).optional(),
  desires: z.array(z.string().max(500)).max(50).optional(),
  objections: z.array(z.string().max(500)).max(50).optional(),
  golden_nuggets: z.array(z.string().max(500)).max(50).optional(),
  language_notes: z.string().max(5_000).optional(),
  voice_samples: z.array(z.string().max(2_000)).max(5).optional(),
});

async function handleGet(request: AuthenticatedRequest) {
  if (!request.workspaceId) {
    throw new ApiError('No active workspace', 400);
  }

  const { data, error } = await request.supabase
    .from('teams')
    .select('brand_research')
    .eq('id', request.workspaceId)
    .single();

  if (error) {
    // If the column doesn't exist yet (migration not applied) return empty rather than 500
    if (/column .* does not exist/i.test(error.message)) {
      return NextResponse.json({ research: {}, migrationPending: true });
    }
    throw new ApiError(`Failed to load research: ${error.message}`, 500);
  }

  return NextResponse.json({
    research: (data?.brand_research ?? {}) as BrandResearch,
  });
}

async function handlePut(request: AuthenticatedRequest) {
  if (!request.workspaceId) {
    throw new ApiError('No active workspace', 400);
  }

  const body = await validateBody(request, researchSchema);

  // Normalize: strip empty strings out of arrays; drop empty values entirely.
  const clean: BrandResearch = {};
  if (body.raw_text?.trim()) clean.raw_text = body.raw_text.trim();
  if (body.language_notes?.trim()) clean.language_notes = body.language_notes.trim();
  for (const k of ['pain_points', 'desires', 'objections', 'golden_nuggets'] as const) {
    const arr = body[k];
    if (arr && arr.length > 0) {
      const filtered = arr.map((s) => s.trim()).filter(Boolean);
      if (filtered.length > 0) clean[k] = filtered;
    }
  }
  // voice_samples: paragraphs (multi-line preserved). Trim outer whitespace,
  // drop empties, cap at 5 entries.
  if (body.voice_samples && body.voice_samples.length > 0) {
    const filtered = body.voice_samples
      .map((s) => s.trim())
      .filter((s) => s.length > 0)
      .slice(0, 5);
    if (filtered.length > 0) clean.voice_samples = filtered;
  }

  const { data, error } = await request.supabase
    .from('teams')
    .update({ brand_research: clean })
    .eq('id', request.workspaceId)
    .select('brand_research')
    .single();

  if (error) {
    if (/column .* does not exist/i.test(error.message)) {
      throw new ApiError(
        'Brand research column not yet applied. Run migration 20260417_add_brand_research.sql.',
        503,
      );
    }
    throw new ApiError(`Failed to save research: ${error.message}`, 500);
  }

  return NextResponse.json({
    research: (data?.brand_research ?? clean) as BrandResearch,
  });
}

export const GET = protectedApi(handleGet);
export const PUT = protectedApi(handlePut);
