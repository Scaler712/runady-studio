import { NextResponse } from 'next/server';
import { protectedApi, handleApiError } from '@/lib/api-utils';
import type { AuthenticatedRequest } from '@/lib/api-auth';
import { getAdminClient } from '@/lib/supabase/admin';

// POST /api/public/workflow/[token]/clone
// Authenticated: copy a published workflow into the caller's own workspace
// (clone-to-run). The publisher's resources are never used — the clone runs on
// the caller's credits/keys. Returns the new workflow id.
async function handlePost(
  request: AuthenticatedRequest,
  context?: { params?: Promise<Record<string, string>> },
) {
  try {
    const params = await context?.params;
    const token = params?.token;
    if (!token) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    // Service-role read — the source lives in another workspace.
    const admin = getAdminClient();
    const { data: source, error } = await admin
      .from('workflows')
      .select('name, description, nodes, edges, placeholders, is_public')
      .eq('share_token', token)
      .maybeSingle();

    if (error || !source || !source.is_public) {
      return NextResponse.json({ error: 'This app is not available' }, { status: 404 });
    }

    // Insert into the caller's workspace (RLS-checked via request.supabase).
    const insert: Record<string, unknown> = {
      user_id: request.userId,
      workspace_id: request.workspaceId,
      name: `Copy of ${source.name}`,
      description: source.description ?? null,
      nodes: source.nodes ?? [],
      edges: source.edges ?? [],
      is_public: false,
      share_token: null,
    };
    if (Array.isArray(source.placeholders)) insert.placeholders = source.placeholders;

    const { data: created, error: insertError } = await request.supabase
      .from('workflows')
      .insert(insert)
      .select('id, name')
      .single();

    if (insertError || !created) {
      return NextResponse.json({ error: 'Failed to clone workflow' }, { status: 500 });
    }

    return NextResponse.json({ id: created.id, name: created.name });
  } catch (error) {
    return handleApiError(error);
  }
}

export const POST = protectedApi(handlePost);
