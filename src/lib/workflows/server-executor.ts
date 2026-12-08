/**
 * Server-Side Executor Adapter
 *
 * Wraps the client-side executeWorkflow() to run in a server context (API route / cron).
 * Key differences from client-side execution:
 *   1. Prefixes relative /api/* URLs with APP_URL (since there's no browser origin)
 *   2. Skips DOM-dependent operations (file downloads in export node)
 *   3. Logs execution progress instead of updating React UI
 *   4. Saves execution results to workflow_runs table
 */

import type { Node, Edge } from '@xyflow/react';
import type { WorkflowNodeData, WorkflowExecution } from './types';
import { executeWorkflow, type ExecutionCallback, type ExecutionContext } from './executor';

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || process.env.APP_URL || 'http://localhost:3000';

// ---------------------------------------------------------------------------
// Monkey-patch fetch to handle relative URLs in server context
// ---------------------------------------------------------------------------

/**
 * Creates a patched version of fetch that resolves relative URLs.
 * This is needed because the executor uses relative paths like `/api/workflows/llm`
 * which only work in a browser context.
 */
function createServerFetch(): typeof globalThis.fetch {
  const originalFetch = globalThis.fetch;

  return function serverFetch(
    input: RequestInfo | URL,
    init?: RequestInit,
  ): Promise<Response> {
    if (typeof input === 'string' && input.startsWith('/')) {
      input = `${APP_URL}${input}`;
    } else if (input instanceof URL && input.pathname.startsWith('/api/')) {
      input = new URL(input.pathname + input.search, APP_URL);
    }

    return originalFetch(input, init);
  } as typeof globalThis.fetch;
}

// ---------------------------------------------------------------------------
// Server Execution
// ---------------------------------------------------------------------------

export interface ServerExecutionOptions {
  workflowId: string;
  userId: string;
  workflowName?: string;
  timeoutSeconds?: number;
  triggerType?: 'scheduled' | 'api' | 'manual';
  campaignId?: string;
}

export interface ServerExecutionResult {
  execution: WorkflowExecution;
  success: boolean;
  error?: string;
  durationMs: number;
}

/**
 * Execute a workflow server-side.
 * This is the main entry point called by the cron scheduler.
 */
export async function executeWorkflowServerSide(
  nodes: Node<WorkflowNodeData>[],
  edges: Edge[],
  options: ServerExecutionOptions,
): Promise<ServerExecutionResult> {
  const startTime = Date.now();
  const timeoutMs = (options.timeoutSeconds || 300) * 1000;

  console.log(
    `[Server Executor] Starting workflow "${options.workflowName || options.workflowId}" ` +
    `for user ${options.userId} (trigger: ${options.triggerType || 'scheduled'})`,
  );

  // Set up abort controller with timeout
  const controller = new AbortController();
  const timeoutId = setTimeout(() => {
    console.log(`[Server Executor] Timeout reached (${options.timeoutSeconds}s), aborting...`);
    controller.abort();
  }, timeoutMs);

  // Patch global fetch for relative URL resolution
  const originalFetch = globalThis.fetch;
  globalThis.fetch = createServerFetch();

  // Execution callback — log progress instead of UI updates
  const nodeProgress: Record<string, string> = {};
  const onUpdate: ExecutionCallback = (nodeId, status, output, error) => {
    nodeProgress[nodeId] = status;
    const completedCount = Object.values(nodeProgress).filter(
      (s) => s === 'completed',
    ).length;
    const totalNodes = Object.keys(nodeProgress).length;

    if (status === 'failed') {
      console.error(`[Server Executor] Node ${nodeId} failed: ${error}`);
    } else if (status === 'completed') {
      console.log(
        `[Server Executor] Node ${nodeId} completed (${completedCount}/${totalNodes})`,
      );
    } else if (status === 'running') {
      console.log(`[Server Executor] Node ${nodeId} running...`);
    }
  };

  const context: ExecutionContext = {
    workflowName: options.workflowName,
    userId: options.userId,
    campaignId: options.campaignId,
  };

  let execution: WorkflowExecution;
  let success = false;
  let errorMsg: string | undefined;

  try {
    execution = await executeWorkflow(
      nodes,
      edges,
      onUpdate,
      context,
      controller.signal,
    );

    success = execution.status === 'completed';
    if (execution.error) {
      errorMsg = execution.error;
    }

    console.log(
      `[Server Executor] Workflow finished with status: ${execution.status} ` +
      `(${Date.now() - startTime}ms)`,
    );
  } catch (err) {
    errorMsg = err instanceof Error ? err.message : 'Unknown execution error';
    console.error(`[Server Executor] Workflow execution error:`, err);

    execution = {
      id: `exec-${Date.now()}`,
      workflowId: options.workflowId,
      userId: options.userId,
      status: 'failed',
      nodeStates: {},
      iteration: 1,
      startedAt: new Date(startTime).toISOString(),
      completedAt: new Date().toISOString(),
      error: errorMsg,
    };
  } finally {
    clearTimeout(timeoutId);
    // Restore original fetch
    globalThis.fetch = originalFetch;
  }

  return {
    execution,
    success,
    error: errorMsg,
    durationMs: Date.now() - startTime,
  };
}
