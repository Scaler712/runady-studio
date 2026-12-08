import { getSupabaseClient } from './client';
import type { WorkflowPlaceholder } from '@/lib/workflows/placeholders';

// CRUD for workflow placeholders + automation runs. All reads tolerate the
// `placeholders` column not being migrated yet (Postgres error 42703) by
// returning empty rather than throwing.

const COLUMN_MISSING = '42703';

export async function getWorkflowPlaceholders(
  workflowId: string,
): Promise<WorkflowPlaceholder[]> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('workflows')
    .select('placeholders')
    .eq('id', workflowId)
    .single();
  if (error) {
    if (error.code === COLUMN_MISSING) return [];
    console.error('[getWorkflowPlaceholders]', error);
    return [];
  }
  const ph = (data as { placeholders?: unknown }).placeholders;
  return Array.isArray(ph) ? (ph as WorkflowPlaceholder[]) : [];
}

export async function setWorkflowPlaceholders(
  workflowId: string,
  placeholders: WorkflowPlaceholder[],
): Promise<boolean> {
  const supabase = getSupabaseClient();
  const { error } = await supabase
    .from('workflows')
    .update({ placeholders, updated_at: new Date().toISOString() })
    .eq('id', workflowId);
  if (error) {
    if (error.code === COLUMN_MISSING) {
      throw new Error(
        'The placeholders column is not migrated yet. Apply migration 20260610_01_workflow_placeholders.sql first.',
      );
    }
    console.error('[setWorkflowPlaceholders]', error);
    return false;
  }
  return true;
}

export interface AutomationSummary {
  id: string;
  name: string;
  description: string | null;
  updated_at: string;
  placeholders: WorkflowPlaceholder[];
}

/** Workspace workflows that declare at least one input placeholder. */
export async function listAutomations(workspaceId: string): Promise<AutomationSummary[]> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('workflows')
    .select('id, name, description, updated_at, placeholders')
    .eq('workspace_id', workspaceId)
    .order('updated_at', { ascending: false });
  if (error) {
    if (error.code === COLUMN_MISSING) return [];
    console.error('[listAutomations]', error);
    return [];
  }
  return (data || [])
    .map((w: Record<string, unknown>) => ({
      id: w.id as string,
      name: w.name as string,
      description: (w.description as string | null) ?? null,
      updated_at: w.updated_at as string,
      placeholders: Array.isArray(w.placeholders) ? (w.placeholders as WorkflowPlaceholder[]) : [],
    }))
    .filter((w: AutomationSummary) => w.placeholders.length > 0);
}

export interface AutomationRunSummary {
  id: string;
  status: string;
  total_nodes: number;
  completed_nodes: number;
  failed_nodes: number;
  trigger_type: string;
  started_at: string;
  completed_at: string | null;
  duration_ms: number | null;
}

export async function getRecentRunsForWorkflow(
  workflowId: string,
  limit = 10,
): Promise<AutomationRunSummary[]> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('workflow_runs')
    .select('id, status, total_nodes, completed_nodes, failed_nodes, trigger_type, started_at, completed_at, duration_ms')
    .eq('workflow_id', workflowId)
    .order('started_at', { ascending: false })
    .limit(limit);
  if (error) {
    console.error('[getRecentRunsForWorkflow]', error);
    return [];
  }
  return (data || []) as AutomationRunSummary[];
}
