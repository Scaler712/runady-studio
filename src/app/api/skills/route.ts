/**
 * GET /api/skills — lightweight list of skills for UI dropdowns.
 * Returns metadata only (no system prompt bodies — keeps payloads small).
 */

import { NextResponse } from 'next/server';
import { protectedApi } from '@/lib/api-utils';
import type { AuthenticatedRequest } from '@/lib/api-auth';
import { listSkills } from '@/lib/workflows/skills';

async function handleGet(_request: AuthenticatedRequest) {
  return NextResponse.json({ skills: listSkills() });
}

export const GET = protectedApi(handleGet, 'default');
