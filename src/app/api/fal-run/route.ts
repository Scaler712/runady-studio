import { NextResponse } from 'next/server';
import { protectedApi, validateBody, ApiError } from '@/lib/api-utils';
import type { AuthenticatedRequest } from '@/lib/api-utils';
import { getUserApiKeysFromDB, requireApiKey } from '@/lib/api-keys';
import { z } from 'zod';

export const maxDuration = 120;

const falRunSchema = z.object({
  model: z.string().min(1),
  input: z.record(z.string(), z.unknown()),
});

async function handlePost(request: AuthenticatedRequest) {
  const body = await validateBody(request, falRunSchema);
  const { model, input } = body;

  // Get user's FAL API key
  const userKeys = await getUserApiKeysFromDB(request.userId);
  const falResult = requireApiKey(userKeys, 'fal', 'FAL');

  if (!falResult.valid) {
    throw new ApiError(falResult.error, 400);
  }

  const response = await fetch(`https://fal.run/${model}`, {
    method: 'POST',
    headers: {
      Authorization: `Key ${falResult.key}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(input),
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error(`[fal-run] Error from ${model}:`, response.status, errorText);
    throw new ApiError(`FAL API error: ${response.status} - ${errorText}`, response.status);
  }

  const data = await response.json();
  return NextResponse.json(data);
}

export const POST = protectedApi(handlePost, 'default');
