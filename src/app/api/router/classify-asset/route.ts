/**
 * POST /api/router/classify-asset
 *
 * Lightweight pre-submit classifier. The user attaches an image in the
 * RouterPromptBar — this endpoint returns its role (character / product /
 * style) so we can show an asset-confirmation line BEFORE the user clicks
 * "Generate plan". Wraps the existing Haiku-vision classifier in
 * lib/router/image-role.ts so server-side and client-side use the same
 * decision logic.
 *
 * Failures are non-fatal — the prompt-bar shows generic copy and the Router's
 * own pre-plan classifier will run again at submit time as a fallback.
 */

import { NextResponse } from 'next/server';
import { getServerAnthropicKey } from '@/lib/api-keys';
import Anthropic from '@anthropic-ai/sdk';
import { z } from 'zod';
import { protectedApi, ApiError } from '@/lib/api-utils';
import type { AuthenticatedRequest } from '@/lib/api-auth';
import { classifyImageRole } from '@/lib/router/image-role';

// Single Haiku vision call; timing should be well under 30s.
export const maxDuration = 30;

const bodySchema = z.object({
  /** Public URL of the uploaded image (preferred — Haiku supports url type) */
  imageUrl: z.string().url(),
  /** Optional brief — gives Haiku context for ambiguous shots */
  brief: z.string().max(2_000).optional(),
});

async function handlePost(request: AuthenticatedRequest) {
  const body = await request.json();
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    throw new ApiError(`Invalid body: ${parsed.error.message}`, 400);
  }

  const apiKey = await getServerAnthropicKey(request.workspaceId);
  if (!apiKey) {
    throw new ApiError('No Anthropic key. Set ANTHROPIC_API_KEY on the server or add an Anthropic key in Settings > API Keys.', 503);
  }

  const anthropic = new Anthropic({ apiKey });
  const role = await classifyImageRole(anthropic, parsed.data.imageUrl, parsed.data.brief ?? '');
  return NextResponse.json({ role });
}

export const POST = protectedApi(handlePost, 'default');
