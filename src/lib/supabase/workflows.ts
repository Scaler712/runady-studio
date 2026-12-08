import type { SupabaseClient } from '@supabase/supabase-js';
import { getSupabaseClient } from './client';
import type { Workflow, WorkflowInsert } from './types';
import type { WorkflowExecution, NodeExecutionState } from '@/lib/workflows/types';

/**
 * Resolve Supabase client: use the provided server client if available,
 * otherwise fall back to the browser singleton (for client-side usage).
 */
function resolveClient(supabase?: SupabaseClient): SupabaseClient {
  return supabase ?? getSupabaseClient();
}

export async function getWorkflows(workspaceId: string): Promise<(Workflow & { campaigns?: { id: string; name: string; color: string } | null })[]> {
  const supabase = getSupabaseClient();
  // Only select fields needed for the list view (skip heavy edges/thumbnail JSON)
  const { data, error } = await supabase
    .from('workflows')
    .select('id, user_id, name, description, nodes, updated_at, created_at, campaign_id, campaigns(id, name, color)')
    .eq('workspace_id', workspaceId)
    .order('updated_at', { ascending: false });

  if (error) {
    console.error('Error fetching workflows:', error);
    return [];
  }

  return (data || []) as Workflow[];
}

// ---------------------------------------------------------------------------
// Workflow List Enrichment (schedule + run stats for table view)
// ---------------------------------------------------------------------------

export interface WorkflowListSchedule {
  workflow_id: string;
  is_active: boolean;
  frequency: string;
  run_times: string[];
  days_of_week: number[];
  interval_minutes: number;
  timezone: string;
  last_run_at: string | null;
  next_run_at: string | null;
  total_runs: number;
  consecutive_failures: number;
}

export interface WorkflowRunStats {
  workflow_id: string;
  total_runs: number;
  completed_runs: number;
  failed_runs: number;
  last_run_at: string | null;
  last_status: string | null;
}

/** Fetch schedule data for all workflows belonging to a workspace */
export async function getWorkflowSchedules(workspaceId: string): Promise<WorkflowListSchedule[]> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('workflow_schedules')
    .select('workflow_id, is_active, frequency, run_times, days_of_week, interval_minutes, timezone, last_run_at, next_run_at, total_runs, consecutive_failures')
    .eq('workspace_id', workspaceId);

  if (error) {
    console.error('Error fetching workflow schedules:', error);
    return [];
  }

  return (data || []) as WorkflowListSchedule[];
}

/** Fetch aggregated run stats for all workflows belonging to a workspace */
export async function getWorkflowRunStatsForUser(
  workspaceId: string,
  knownWorkflowIds?: string[],
): Promise<WorkflowRunStats[]> {
  const supabase = getSupabaseClient();

  // workflow_runs has no workspace_id column — callers that already have the
  // workspace's workflow IDs can pass them in to skip the extra round trip.
  let workflowIds: string[];
  if (knownWorkflowIds) {
    workflowIds = knownWorkflowIds;
  } else {
    const { data: workflows, error: wfError } = await supabase
      .from('workflows')
      .select('id')
      .eq('workspace_id', workspaceId);

    if (wfError) {
      console.error('Error fetching workflows for stats:', wfError);
      return [];
    }
    workflowIds = (workflows || []).map((w: { id: string }) => w.id);
  }

  if (workflowIds.length === 0) return [];

  const { data: runs, error } = await supabase
    .from('workflow_runs')
    .select('workflow_id, status, started_at')
    .in('workflow_id', workflowIds)
    .order('started_at', { ascending: false });

  if (error) {
    console.error('Error fetching workflow run stats:', error);
    return [];
  }

  // Aggregate client-side
  const statsMap = new Map<string, WorkflowRunStats>();
  for (const run of (runs || [])) {
    let stat = statsMap.get(run.workflow_id);
    if (!stat) {
      stat = {
        workflow_id: run.workflow_id,
        total_runs: 0,
        completed_runs: 0,
        failed_runs: 0,
        last_run_at: run.started_at,
        last_status: run.status,
      };
      statsMap.set(run.workflow_id, stat);
    }
    stat.total_runs++;
    if (run.status === 'completed') stat.completed_runs++;
    if (run.status === 'failed') stat.failed_runs++;
  }

  return Array.from(statsMap.values());
}

export async function getWorkflow(
  id: string,
  supabaseClient?: SupabaseClient,
): Promise<Workflow | null> {
  const supabase = resolveClient(supabaseClient);
  const { data, error } = await supabase
    .from('workflows')
    .select('*')
    .eq('id', id)
    .single();

  if (error) {
    console.error('Error fetching workflow:', error);
    return null;
  }

  return data;
}

export async function saveWorkflow(workflow: WorkflowInsert): Promise<Workflow | null> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('workflows')
    .insert(workflow)
    .select()
    .single();

  if (error) {
    console.error('Error saving workflow:', error.message, error.code, error.details, error.hint);
    return null;
  }

  return data;
}

export async function updateWorkflow(
  id: string, 
  updates: Partial<Omit<Workflow, 'id' | 'user_id' | 'created_at'>>
): Promise<Workflow | null> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('workflows')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single();

  if (error) {
    console.error('Error updating workflow:', error.message, error.code, error.details, error.hint);
    return null;
  }

  return data;
}

export async function deleteWorkflow(id: string): Promise<boolean> {
  const supabase = getSupabaseClient();
  const { error } = await supabase
    .from('workflows')
    .delete()
    .eq('id', id);

  if (error) {
    console.error('Error deleting workflow:', error);
    return false;
  }

  return true;
}

export async function duplicateWorkflow(id: string, userId: string): Promise<Workflow | null> {
  const original = await getWorkflow(id);
  if (!original) return null;

  // Verify the caller owns the original workflow
  if (original.user_id !== userId) return null;

  const duplicate: WorkflowInsert = {
    user_id: userId,
    name: `${original.name} (Copy)`,
    description: original.description,
    nodes: original.nodes,
    edges: original.edges,
    thumbnail: original.thumbnail,
  };

  return saveWorkflow(duplicate);
}

// ---------------------------------------------------------------------------
// Execution History
// ---------------------------------------------------------------------------

export interface WorkflowRunInsert {
  workflow_id: string;
  user_id: string;
  status: 'running' | 'completed' | 'failed' | 'cancelled';
  total_nodes: number;
  completed_nodes: number;
  failed_nodes: number;
  skipped_nodes: number;
  duration_ms?: number;
  error?: string;
  trigger_type?: string;
}

export interface WorkflowRunNodeInsert {
  run_id: string;
  node_id: string;
  node_type: string;
  node_label: string;
  status: string;
  retry_count: number;
  duration_ms?: number;
  error?: string;
  output_summary?: Record<string, unknown>;
}

export interface WorkflowRun {
  id: string;
  workflow_id: string;
  user_id: string;
  workspace_id: string;
  status: string;
  total_nodes: number;
  completed_nodes: number;
  failed_nodes: number;
  skipped_nodes: number;
  duration_ms?: number;
  error?: string;
  trigger_type: string;
  started_at: string;
  completed_at?: string;
  created_at: string;
}

export interface WorkflowRunNode {
  id: string;
  run_id: string;
  node_id: string;
  node_type: string;
  node_label: string;
  status: string;
  retry_count: number;
  duration_ms?: number;
  error?: string;
  output_summary?: Record<string, unknown>;
  started_at?: string;
  completed_at?: string;
}

/** Summarize node output for storage (strip large blobs, keep URLs and short text) */
function summarizeNodeOutput(
  nodeType: string,
  output?: Record<string, unknown>,
): Record<string, unknown> | undefined {
  if (!output) return undefined;
  const summary: Record<string, unknown> = {};

  // Always keep URLs
  if (output.url) summary.url = output.url;
  if (output.videoUrl) summary.videoUrl = output.videoUrl;
  if (output.imageUrl) summary.imageUrl = output.imageUrl;

  // Keep short text (truncate to 500 chars)
  if (typeof output.text === 'string') {
    summary.text = output.text.length > 500 ? output.text.slice(0, 500) + '...' : output.text;
  }

  // Keep counts and simple metadata
  if (output.hookCount) summary.hookCount = output.hookCount;
  if (output.variationCount) summary.variationCount = output.variationCount;
  if (output._stub) summary._stub = true;
  if (output.source_count) summary.source_count = output.source_count;
  if (output.title) summary.title = output.title;
  if (output.skipped) summary.skipped = true;

  // Keep token usage if present
  if (output.usage) summary.usage = output.usage;

  return Object.keys(summary).length > 0 ? summary : undefined;
}

/** Save a completed workflow execution to the database */
export async function saveWorkflowRun(
  execution: WorkflowExecution,
  workflowId: string,
  userId: string,
  nodeLabels: Record<string, { label: string; type: string }>,
  triggerType: 'manual' | 'scheduled' | 'api' = 'manual',
): Promise<string | null> {
  const supabase = getSupabaseClient();
  const nodeStates = Object.values(execution.nodeStates);

  const completedCount = nodeStates.filter((s) => s.status === 'completed').length;
  const failedCount = nodeStates.filter((s) => s.status === 'failed').length;
  const skippedCount = nodeStates.filter((s) => s.status === 'skipped').length;

  const startMs = new Date(execution.startedAt).getTime();
  const endMs = execution.completedAt ? new Date(execution.completedAt).getTime() : Date.now();
  const durationMs = endMs - startMs;

  // Insert the run
  const { data: run, error: runError } = await supabase
    .from('workflow_runs')
    .insert({
      workflow_id: workflowId,
      user_id: userId,
      status: execution.status,
      total_nodes: nodeStates.length,
      completed_nodes: completedCount,
      failed_nodes: failedCount,
      skipped_nodes: skippedCount,
      duration_ms: durationMs,
      error: execution.error || null,
      trigger_type: triggerType,
      started_at: execution.startedAt,
      completed_at: execution.completedAt || new Date().toISOString(),
    })
    .select('id')
    .single();

  if (runError || !run) {
    console.error('Error saving workflow run:', runError);
    return null;
  }

  // Batch insert node results
  const nodeRows: WorkflowRunNodeInsert[] = nodeStates.map((state) => {
    const info = nodeLabels[state.nodeId] || { label: state.nodeId, type: 'unknown' };
    const nodeStart = state.startedAt ? new Date(state.startedAt).getTime() : startMs;
    const nodeEnd = state.completedAt ? new Date(state.completedAt).getTime() : endMs;

    return {
      run_id: run.id,
      node_id: state.nodeId,
      node_type: info.type,
      node_label: info.label,
      status: state.status,
      retry_count: state.retryCount || 0,
      duration_ms: nodeEnd - nodeStart,
      error: state.error || undefined,
      output_summary: summarizeNodeOutput(info.type, state.output),
    };
  });

  if (nodeRows.length > 0) {
    const { error: nodesError } = await supabase
      .from('workflow_run_nodes')
      .insert(nodeRows);

    if (nodesError) {
      console.error('Error saving workflow run nodes:', nodesError);
    }
  }

  // Cleanup: keep only last 100 runs per workflow
  cleanupOldRuns(supabase, workflowId).catch(console.error);

  return run.id;
}

/** Keep only the N most recent runs per workflow, delete the rest and their node rows */
async function cleanupOldRuns(
  supabase: SupabaseClient,
  workflowId: string,
  keepCount = 100,
): Promise<void> {
  const { data: oldRuns } = await supabase
    .from('workflow_runs')
    .select('id')
    .eq('workflow_id', workflowId)
    .order('started_at', { ascending: false })
    .range(keepCount, keepCount + 100);

  if (oldRuns && oldRuns.length > 0) {
    const ids = oldRuns.map((r: { id: string }) => r.id);
    // Delete child node rows first, then the run rows
    await supabase.from('workflow_run_nodes').delete().in('run_id', ids);
    await supabase.from('workflow_runs').delete().in('id', ids);
  }
}

/** Fetch recent runs for a workflow */
export async function getWorkflowRuns(
  workflowId: string,
  limit = 20,
  offset = 0,
): Promise<WorkflowRun[]> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('workflow_runs')
    .select('*')
    .eq('workflow_id', workflowId)
    .order('started_at', { ascending: false })
    .range(offset, offset + limit - 1);

  if (error) {
    console.error('Error fetching workflow runs:', error);
    return [];
  }

  return data || [];
}

/** Fetch per-node results for a specific run */
export async function getWorkflowRunNodes(runId: string): Promise<WorkflowRunNode[]> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('workflow_run_nodes')
    .select('*')
    .eq('run_id', runId)
    .order('started_at', { ascending: true });

  if (error) {
    console.error('Error fetching workflow run nodes:', error);
    return [];
  }

  return data || [];
}

// ---------------------------------------------------------------------------
// Campaign ↔ Workflow linking
// ---------------------------------------------------------------------------

/** Fetch all workflows linked to a campaign */
export async function getWorkflowsByCampaign(
  campaignId: string,
  supabaseClient?: SupabaseClient,
): Promise<Workflow[]> {
  const supabase = resolveClient(supabaseClient);
  const { data, error } = await supabase
    .from('workflows')
    .select('id, user_id, name, description, nodes, edges, campaign_id, updated_at, created_at')
    .eq('campaign_id', campaignId)
    .order('updated_at', { ascending: false });

  if (error) {
    console.error('Error fetching workflows for campaign:', error);
    return [];
  }

  return (data || []) as Workflow[];
}

/** Fetch unlinked workflows (no campaign) for a workspace — used for "attach" dialog */
export async function getUnlinkedWorkflows(
  workspaceId: string,
  supabaseClient?: SupabaseClient,
): Promise<Workflow[]> {
  const supabase = resolveClient(supabaseClient);
  const { data, error } = await supabase
    .from('workflows')
    .select('id, user_id, name, description, nodes, updated_at, created_at')
    .eq('workspace_id', workspaceId)
    .is('campaign_id', null)
    .order('updated_at', { ascending: false });

  if (error) {
    console.error('Error fetching unlinked workflows:', error);
    return [];
  }

  return (data || []) as Workflow[];
}

/** Link an existing workflow to a campaign */
export async function linkWorkflowToCampaign(
  workflowId: string,
  campaignId: string,
  supabaseClient?: SupabaseClient,
): Promise<boolean> {
  const supabase = resolveClient(supabaseClient);
  const { error } = await supabase
    .from('workflows')
    .update({ campaign_id: campaignId, updated_at: new Date().toISOString() })
    .eq('id', workflowId);

  if (error) {
    console.error('Error linking workflow to campaign:', error);
    return false;
  }

  return true;
}

/** Unlink a workflow from its campaign (set campaign_id to null) */
export async function unlinkWorkflowFromCampaign(
  workflowId: string,
  supabaseClient?: SupabaseClient,
): Promise<boolean> {
  const supabase = resolveClient(supabaseClient);
  const { error } = await supabase
    .from('workflows')
    .update({ campaign_id: null, updated_at: new Date().toISOString() })
    .eq('id', workflowId);

  if (error) {
    console.error('Error unlinking workflow from campaign:', error);
    return false;
  }

  return true;
}

// ---------------------------------------------------------------------------
// Workflow Versions
// ---------------------------------------------------------------------------

export interface WorkflowVersion {
  id: string;
  workflow_id: string;
  user_id: string;
  version_number: number;
  name: string | null;
  nodes: unknown[];
  edges: unknown[];
  created_at: string;
}

/** Create a new version snapshot of the workflow */
export async function createWorkflowVersion(
  workflowId: string,
  userId: string,
  nodes: unknown[],
  edges: unknown[],
  name?: string,
): Promise<string | null> {
  const supabase = getSupabaseClient();

  // Get next version number
  const { data: latest } = await supabase
    .from('workflow_versions')
    .select('version_number')
    .eq('workflow_id', workflowId)
    .order('version_number', { ascending: false })
    .limit(1)
    .single();

  const nextVersion = (latest?.version_number ?? 0) + 1;

  const { data, error } = await supabase
    .from('workflow_versions')
    .insert({
      workflow_id: workflowId,
      user_id: userId,
      version_number: nextVersion,
      name: name || null,
      nodes,
      edges,
    })
    .select('id')
    .single();

  if (error) {
    console.error('Error creating workflow version:', error);
    return null;
  }

  // Cleanup: keep only the latest 50 versions
  cleanupOldVersions(workflowId, 50).catch(console.error);

  return data?.id || null;
}

/** Get all versions for a workflow (newest first) */
export async function getWorkflowVersions(
  workflowId: string,
  limit = 50,
): Promise<WorkflowVersion[]> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('workflow_versions')
    .select('*')
    .eq('workflow_id', workflowId)
    .order('version_number', { ascending: false })
    .limit(limit);

  if (error) {
    console.error('Error fetching workflow versions:', error);
    return [];
  }

  return data || [];
}

/** Get a single version by ID */
export async function getWorkflowVersion(
  versionId: string,
): Promise<WorkflowVersion | null> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('workflow_versions')
    .select('*')
    .eq('id', versionId)
    .single();

  if (error) {
    console.error('Error fetching workflow version:', error);
    return null;
  }

  return data;
}

/** Keep only the N most recent versions, delete the rest */
async function cleanupOldVersions(workflowId: string, keepCount: number): Promise<void> {
  const supabase = getSupabaseClient();

  // Get all version IDs sorted by newest first
  const { data: versions } = await supabase
    .from('workflow_versions')
    .select('id, version_number')
    .eq('workflow_id', workflowId)
    .order('version_number', { ascending: false });

  if (!versions || versions.length <= keepCount) return;

  // Delete versions beyond keepCount
  const toDelete = versions.slice(keepCount).map((v: { id: string }) => v.id);
  if (toDelete.length > 0) {
    await supabase
      .from('workflow_versions')
      .delete()
      .in('id', toDelete);
  }
}

// ---------------------------------------------------------------------------
// Workflow Collaborators
// ---------------------------------------------------------------------------

export type CollaboratorRole = 'owner' | 'editor' | 'viewer';

export interface WorkflowCollaborator {
  id: string;
  workflow_id: string;
  user_id: string;
  role: CollaboratorRole;
  invited_by: string | null;
  created_at: string;
  // Joined from auth.users via profiles or email
  email?: string;
  display_name?: string;
}

/** Get all collaborators for a workflow */
export async function getCollaborators(workflowId: string): Promise<WorkflowCollaborator[]> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('workflow_collaborators')
    .select('*')
    .eq('workflow_id', workflowId)
    .order('created_at', { ascending: true });

  if (error) {
    console.error('Error fetching collaborators:', error.message, error.code, error.details);
    return [];
  }

  return data || [];
}

/** Add a collaborator by user ID */
export async function addCollaborator(
  workflowId: string,
  userId: string,
  role: CollaboratorRole,
  invitedBy: string,
): Promise<boolean> {
  const supabase = getSupabaseClient();
  const { error } = await supabase
    .from('workflow_collaborators')
    .insert({
      workflow_id: workflowId,
      user_id: userId,
      role,
      invited_by: invitedBy,
    });

  if (error) {
    console.error('Error adding collaborator:', error);
    return false;
  }

  return true;
}

/** Remove a collaborator */
export async function removeCollaborator(collaboratorId: string): Promise<boolean> {
  const supabase = getSupabaseClient();
  const { error } = await supabase
    .from('workflow_collaborators')
    .delete()
    .eq('id', collaboratorId);

  if (error) {
    console.error('Error removing collaborator:', error);
    return false;
  }

  return true;
}

/** Update a collaborator's role */
export async function updateCollaboratorRole(
  collaboratorId: string,
  role: CollaboratorRole,
): Promise<boolean> {
  const supabase = getSupabaseClient();
  const { error } = await supabase
    .from('workflow_collaborators')
    .update({ role })
    .eq('id', collaboratorId);

  if (error) {
    console.error('Error updating collaborator role:', error);
    return false;
  }

  return true;
}
