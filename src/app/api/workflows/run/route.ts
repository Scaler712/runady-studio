import { NextResponse } from 'next/server';
import { z } from 'zod';
import { protectedApi, validateBody, handleApiError } from '@/lib/api-utils';
import type { AuthenticatedRequest } from '@/lib/api-auth';
import type { Node, Edge } from '@xyflow/react';
import type { WorkflowNodeData } from '@/lib/workflows/types';
import {
  applyPlaceholderInputs,
  missingRequiredInputs,
  type WorkflowPlaceholder,
} from '@/lib/workflows/placeholders';
import { executeWorkflowServerSide } from '@/lib/workflows/server-executor';

// Synchronous run — matches the cron path's execution model. Long media jobs
// can approach the platform cap; see the 300s note in deployment memory.
export const maxDuration = 300;

const runSchema = z.object({
  workflowId: z.string().uuid(),
  inputs: z.record(z.string(), z.string()).optional(),
});

// Lightweight per-node output summary for the runs view (URLs / short text).
function summarize(output: unknown): Record<string, unknown> | null {
  if (!output || typeof output !== 'object') return null;
  const o = output as Record<string, unknown>;
  const s: Record<string, unknown> = {};
  for (const k of ['url', 'videoUrl', 'imageUrl', 'audioUrl', 'title']) {
    if (typeof o[k] === 'string') s[k] = o[k];
  }
  if (typeof o.text === 'string') s.text = (o.text as string).slice(0, 500);
  return Object.keys(s).length ? s : null;
}

// POST /api/workflows/run — run a saved workflow now, optionally filling its
// declared placeholders with `inputs`. Persists a workflow_runs row (+ per-node
// rows) and returns the run id and per-node results.
export const POST = protectedApi(async (request: AuthenticatedRequest) => {
  try {
    const { workflowId, inputs = {} } = await validateBody(request, runSchema);

    const { data: workflow, error } = await request.supabase
      .from('workflows')
      .select('*')
      .eq('id', workflowId)
      .single();

    if (error || !workflow) {
      return NextResponse.json({ error: 'Workflow not found' }, { status: 404 });
    }
    if (workflow.workspace_id && workflow.workspace_id !== request.workspaceId) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    // `placeholders` column may not be migrated yet — tolerate absence.
    const placeholders = (Array.isArray((workflow as Record<string, unknown>).placeholders)
      ? ((workflow as Record<string, unknown>).placeholders as WorkflowPlaceholder[])
      : []) satisfies WorkflowPlaceholder[];

    const missing = missingRequiredInputs(placeholders, inputs);
    if (missing.length > 0) {
      return NextResponse.json(
        { error: `Missing required inputs: ${missing.join(', ')}`, missing },
        { status: 400 },
      );
    }

    const baseNodes = (workflow.nodes || []) as unknown as Node<WorkflowNodeData>[];
    const nodes = applyPlaceholderInputs(baseNodes, placeholders, inputs);
    const edges = (workflow.edges || []) as unknown as Edge[];

    const result = await executeWorkflowServerSide(nodes, edges, {
      workflowId: workflow.id,
      userId: request.userId,
      workflowName: workflow.name,
      triggerType: 'api',
    });

    const nodeStates = Object.values(result.execution.nodeStates);
    const completed = nodeStates.filter((s) => s.status === 'completed').length;
    const failed = nodeStates.filter((s) => s.status === 'failed').length;
    const skipped = nodeStates.filter((s) => s.status === 'skipped').length;

    // Persist the run (mirrors the cron scheduler) + per-node rows.
    const { data: run } = await request.supabase
      .from('workflow_runs')
      .insert({
        workflow_id: workflow.id,
        user_id: request.userId,
        status: result.execution.status,
        total_nodes: nodeStates.length,
        completed_nodes: completed,
        failed_nodes: failed,
        skipped_nodes: skipped,
        duration_ms: result.durationMs,
        error: result.error || null,
        trigger_type: 'api',
        started_at: result.execution.startedAt,
        completed_at: result.execution.completedAt || new Date().toISOString(),
      })
      .select('id')
      .single();

    const labelByNode = new Map(
      baseNodes.map((n) => [n.id, { label: n.data.label, type: n.data.type }]),
    );

    if (run?.id) {
      const rows = nodeStates.map((st) => {
        const info = labelByNode.get(st.nodeId) || { label: st.nodeId, type: 'unknown' };
        return {
          run_id: run.id,
          node_id: st.nodeId,
          node_type: info.type,
          node_label: info.label,
          status: st.status,
          retry_count: st.retryCount || 0,
          duration_ms: null,
          error: st.error || null,
          output_summary: summarize(st.output),
        };
      });
      if (rows.length) {
        await request.supabase.from('workflow_run_nodes').insert(rows);
      }
    }

    return NextResponse.json({
      runId: run?.id ?? null,
      status: result.execution.status,
      success: result.success,
      total_nodes: nodeStates.length,
      completed_nodes: completed,
      failed_nodes: failed,
      error: result.error || null,
      nodes: nodeStates.map((st) => {
        const info = labelByNode.get(st.nodeId) || { label: st.nodeId, type: 'unknown' };
        return {
          id: st.nodeId,
          label: info.label,
          type: info.type,
          status: st.status,
          output: summarize(st.output),
          error: st.error || null,
        };
      }),
    });
  } catch (error) {
    return handleApiError(error);
  }
});
