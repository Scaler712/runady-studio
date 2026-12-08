import { NextResponse } from 'next/server';
import { protectedApi } from '@/lib/api-utils';
import type { AuthenticatedRequest } from '@/lib/api-auth';

// Supabase storage copy of large media files.
export const maxDuration = 60;

async function handlePost(request: AuthenticatedRequest) {
  const body = await request.json();
  const { type, model, prompt, outputUrl } = body;

  if (!outputUrl || !type) {
    return NextResponse.json({ error: 'outputUrl and type are required' }, { status: 400 });
  }

  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + 14);

  const { error } = await request.supabase
    .from('generations')
    .insert({
      user_id: request.userId,
      workspace_id: request.workspaceId,
      type: type || 'image',
      model: model || 'workflow',
      prompt: (prompt || '').slice(0, 2000),
      output_url: outputUrl,
      status: 'completed',
      expires_at: expiresAt.toISOString(),
    });

  if (error) {
    console.error('[save-to-library] Insert error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}

export const POST = protectedApi(handlePost);
