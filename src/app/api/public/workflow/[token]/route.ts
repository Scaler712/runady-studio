import { NextResponse } from 'next/server';
import { publicApi, handleApiError } from '@/lib/api-utils';
import { getAdminClient } from '@/lib/supabase/admin';
import type { WorkflowPlaceholder } from '@/lib/workflows/placeholders';

// GET /api/public/workflow/[token]
// Public, unauthenticated preview of a published workflow. Returns ONLY safe
// metadata (name, description, input schema, node count) — never the nodes,
// edges, or prompts, which could contain sensitive content.
async function handleGet(
  request: Request,
  context?: { params?: Promise<Record<string, string>> },
) {
  try {
    const params = await context?.params;
    const token = params?.token;
    if (!token) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    const admin = getAdminClient();
    const { data, error } = await admin
      .from('workflows')
      .select('id, name, description, placeholders, nodes, is_public, share_token')
      .eq('share_token', token)
      .maybeSingle();

    if (error || !data || !data.is_public) {
      return NextResponse.json({ error: 'This app is not available' }, { status: 404 });
    }

    const placeholders = Array.isArray(data.placeholders)
      ? (data.placeholders as WorkflowPlaceholder[])
      : [];
    const nodeCount = Array.isArray(data.nodes) ? data.nodes.length : 0;

    return NextResponse.json({
      name: data.name,
      description: data.description,
      nodeCount,
      // Safe subset of each input — no internal node ids / config paths.
      inputs: placeholders.map((p) => ({
        key: p.key,
        label: p.label,
        type: p.type,
        defaultValue: p.defaultValue ?? '',
      })),
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export const GET = publicApi(handleGet);
