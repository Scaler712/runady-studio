import type { Node, Edge } from '@xyflow/react';
import type { WorkflowNodeData } from './types';

/**
 * Topological sort of nodes based on edge dependencies.
 * Returns node IDs in execution order.
 */
export function topologicalSort(
  nodes: Node<WorkflowNodeData>[],
  edges: Edge[],
): string[] {
  const nodeIds = new Set(nodes.map((n) => n.id));
  const inDegree = new Map<string, number>();
  const adjacency = new Map<string, string[]>();

  for (const id of nodeIds) {
    inDegree.set(id, 0);
    adjacency.set(id, []);
  }

  for (const edge of edges) {
    if (!nodeIds.has(edge.source) || !nodeIds.has(edge.target)) continue;
    adjacency.get(edge.source)!.push(edge.target);
    inDegree.set(edge.target, (inDegree.get(edge.target) || 0) + 1);
  }

  const queue: string[] = [];
  for (const [id, degree] of inDegree) {
    if (degree === 0) queue.push(id);
  }

  const sorted: string[] = [];
  while (queue.length > 0) {
    const current = queue.shift()!;
    sorted.push(current);
    for (const neighbor of adjacency.get(current) || []) {
      const newDegree = (inDegree.get(neighbor) || 0) - 1;
      inDegree.set(neighbor, newDegree);
      if (newDegree === 0) queue.push(neighbor);
    }
  }

  return sorted;
}

/**
 * Get execution layers — groups of nodes that can run in parallel.
 * Nodes in the same layer have no dependencies on each other.
 */
export function getExecutionLayers(
  nodes: Node<WorkflowNodeData>[],
  edges: Edge[],
): string[][] {
  const nodeIds = new Set(nodes.map((n) => n.id));
  const inDegree = new Map<string, number>();
  const adjacency = new Map<string, string[]>();

  for (const id of nodeIds) {
    inDegree.set(id, 0);
    adjacency.set(id, []);
  }

  for (const edge of edges) {
    if (!nodeIds.has(edge.source) || !nodeIds.has(edge.target)) continue;
    adjacency.get(edge.source)!.push(edge.target);
    inDegree.set(edge.target, (inDegree.get(edge.target) || 0) + 1);
  }

  const layers: string[][] = [];
  let currentLayer: string[] = [];

  for (const [id, degree] of inDegree) {
    if (degree === 0) currentLayer.push(id);
  }

  while (currentLayer.length > 0) {
    layers.push(currentLayer);
    const nextLayer: string[] = [];
    for (const nodeId of currentLayer) {
      for (const neighbor of adjacency.get(nodeId) || []) {
        const newDegree = (inDegree.get(neighbor) || 0) - 1;
        inDegree.set(neighbor, newDegree);
        if (newDegree === 0) nextLayer.push(neighbor);
      }
    }
    currentLayer = nextLayer;
  }

  return layers;
}

/**
 * Get all upstream (ancestor) node IDs for a given node.
 */
export function getUpstreamNodes(nodeId: string, edges: Edge[]): string[] {
  const visited = new Set<string>();
  const queue = [nodeId];

  while (queue.length > 0) {
    const current = queue.shift()!;
    for (const edge of edges) {
      if (edge.target === current && !visited.has(edge.source)) {
        visited.add(edge.source);
        queue.push(edge.source);
      }
    }
  }

  return Array.from(visited);
}

/**
 * Get all downstream (descendant) node IDs for a given node.
 */
export function getDownstreamNodes(nodeId: string, edges: Edge[]): string[] {
  const visited = new Set<string>();
  const queue = [nodeId];

  while (queue.length > 0) {
    const current = queue.shift()!;
    for (const edge of edges) {
      if (edge.source === current && !visited.has(edge.target)) {
        visited.add(edge.target);
        queue.push(edge.target);
      }
    }
  }

  return Array.from(visited);
}

/**
 * Validate the workflow DAG.
 * Checks for cycles and returns warnings for disconnected nodes.
 */
export function validateDAG(
  nodes: Node<WorkflowNodeData>[],
  edges: Edge[],
): { valid: boolean; errors: string[]; warnings: string[] } {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (nodes.length === 0) {
    errors.push('Workflow has no nodes');
    return { valid: false, errors, warnings };
  }

  // Check for cycles using topological sort
  const sorted = topologicalSort(nodes, edges);
  if (sorted.length !== nodes.length) {
    errors.push('Workflow contains a cycle — nodes cannot depend on each other in a loop');
  }

  // Check for disconnected nodes (no incoming or outgoing edges)
  const connectedNodes = new Set<string>();
  for (const edge of edges) {
    connectedNodes.add(edge.source);
    connectedNodes.add(edge.target);
  }

  for (const node of nodes) {
    if (!connectedNodes.has(node.id) && nodes.length > 1) {
      warnings.push(`"${node.data.label}" (${node.id}) is not connected to any other node`);
    }
  }

  // Check for runner node
  const hasRunner = nodes.some((n) => n.data.type === 'runner');
  if (!hasRunner) {
    warnings.push('No Runner node found — workflow needs a trigger to execute');
  }

  return { valid: errors.length === 0, errors, warnings };
}
