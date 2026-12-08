import { getSupabaseClient } from './client';

// Mini-app publishing (client-side helpers). The owner publishes a workflow to
// get a stable public link (/a/<token>); viewers clone it into their own
// workspace. Reads/writes tolerate the columns not being migrated yet.

const COLUMN_MISSING = '42703';

export interface PublishState {
  isPublic: boolean;
  shareToken: string | null;
}

function newToken(): string {
  // 32 url-safe hex chars (no Math.random — crypto is available client + server)
  return crypto.randomUUID().replace(/-/g, '');
}

export async function getPublishState(workflowId: string): Promise<PublishState> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('workflows')
    .select('is_public, share_token')
    .eq('id', workflowId)
    .single();
  if (error) {
    if (error.code === COLUMN_MISSING) return { isPublic: false, shareToken: null };
    console.error('[getPublishState]', error);
    return { isPublic: false, shareToken: null };
  }
  return {
    isPublic: !!(data as { is_public?: boolean }).is_public,
    shareToken: ((data as { share_token?: string | null }).share_token ?? null) as string | null,
  };
}

/** Publish (or re-publish) — keeps an existing token stable. Returns the token. */
export async function publishWorkflow(workflowId: string): Promise<string> {
  const supabase = getSupabaseClient();
  const current = await getPublishState(workflowId);
  const token = current.shareToken ?? newToken();
  const { error } = await supabase
    .from('workflows')
    .update({ is_public: true, share_token: token, updated_at: new Date().toISOString() })
    .eq('id', workflowId);
  if (error) {
    if (error.code === COLUMN_MISSING) {
      throw new Error(
        'Publishing columns are not migrated yet. Apply migration 20260610_02_workflow_publishing.sql first.',
      );
    }
    throw new Error(error.message);
  }
  return token;
}

export async function unpublishWorkflow(workflowId: string): Promise<boolean> {
  const supabase = getSupabaseClient();
  // Keep the token so re-publishing restores the same URL.
  const { error } = await supabase
    .from('workflows')
    .update({ is_public: false, updated_at: new Date().toISOString() })
    .eq('id', workflowId);
  if (error) {
    console.error('[unpublishWorkflow]', error);
    return false;
  }
  return true;
}
