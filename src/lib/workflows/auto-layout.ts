/**
 * Simple DAG auto-layout algorithm.
 *
 * 1. Builds an adjacency list from edges.
 * 2. Topological sort assigns each node to its *deepest* layer
 *    (so a node reachable from multiple paths sits in the latest layer).
 * 3. Nodes within a layer are spaced vertically using estimated node heights.
 * 4. Layers are centered vertically relative to the tallest layer.
 *
 * No external dependencies.
 */

export interface LayoutNode {
  id: string;
  type?: string;
  width?: number;
  height?: number;
}

export interface LayoutEdge {
  source: string;
  target: string;
}

export interface LayoutResult {
  [nodeId: string]: { x: number; y: number };
}

const H_GAP = 580; // horizontal gap between layers (node width ~420 + 160 spacing)
const V_SPACING = 100; // vertical spacing between nodes (large nodes need more room)
const PADDING_X = 100; // canvas left padding
const PADDING_Y = 100; // canvas top padding

// Estimated rendered heights per node type (px).
// All nodes are now 340px+ min height (large cards)
const NODE_HEIGHT_ESTIMATES: Record<string, number> = {
  llm: 400,
  image_generation: 400,
  script_generator: 380,
  chat: 400,
  video_generation: 400,
  audio_generation: 380,
  lipsync: 380,
  face_swap: 380,
  media: 380,
  runner: 200,
  export: 340,
  ugc_generator: 400,
  assembly: 380,
  audio_video_merge: 380,
  voice_isolate: 360,
  voice_clone: 380,
  // Default for unknown types
};

const DEFAULT_NODE_HEIGHT = 360;

function estimateHeight(node: LayoutNode): number {
  if (node.height && node.height > 0) return node.height;
  return NODE_HEIGHT_ESTIMATES[node.type ?? ''] ?? DEFAULT_NODE_HEIGHT;
}

export function autoLayout(
  nodes: LayoutNode[],
  edges: LayoutEdge[],
): LayoutResult {
  if (nodes.length === 0) return {};

  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const nodeIds = new Set(nodes.map((n) => n.id));

  // Build adjacency lists (only for nodes that exist)
  const children = new Map<string, string[]>(); // source → targets
  const parents = new Map<string, string[]>(); // target → sources

  for (const id of nodeIds) {
    children.set(id, []);
    parents.set(id, []);
  }

  for (const edge of edges) {
    if (!nodeIds.has(edge.source) || !nodeIds.has(edge.target)) continue;
    children.get(edge.source)!.push(edge.target);
    parents.get(edge.target)!.push(edge.source);
  }

  // --- Assign layers via longest-path (deepest layer) with cycle guard ---
  const depth = new Map<string, number>();
  const visiting = new Set<string>();

  function longestPath(id: string): number {
    if (depth.has(id)) return depth.get(id)!;
    if (visiting.has(id)) {
      // Cycle detected — treat this node as depth 0 to break recursion.
      depth.set(id, 0);
      return 0;
    }
    visiting.add(id);
    const pars = parents.get(id) ?? [];
    let maxParent = 0;
    for (const p of pars) {
      // Skip self-loops
      if (p === id) continue;
      maxParent = Math.max(maxParent, longestPath(p) + 1);
    }
    visiting.delete(id);
    depth.set(id, maxParent);
    return maxParent;
  }

  for (const id of nodeIds) {
    longestPath(id);
  }

  // --- Group nodes by layer ---
  const layers = new Map<number, string[]>();
  for (const [id, d] of depth) {
    if (!layers.has(d)) layers.set(d, []);
    layers.get(d)!.push(id);
  }

  const layerIndices = Array.from(layers.keys()).sort((a, b) => a - b);

  // --- Compute total height of each layer using estimated node heights ---
  function layerTotalHeight(layerNodeIds: string[]): number {
    let total = 0;
    for (let i = 0; i < layerNodeIds.length; i++) {
      const node = nodeMap.get(layerNodeIds[i])!;
      total += estimateHeight(node);
      if (i < layerNodeIds.length - 1) total += V_SPACING;
    }
    return total;
  }

  // Find the tallest layer for centering
  let maxLayerHeight = 0;
  for (const idx of layerIndices) {
    maxLayerHeight = Math.max(maxLayerHeight, layerTotalHeight(layers.get(idx)!));
  }

  // --- Assign positions ---
  const result: LayoutResult = {};

  for (const layerIdx of layerIndices) {
    const layerNodeIds = layers.get(layerIdx)!;
    const thisHeight = layerTotalHeight(layerNodeIds);

    // Center this layer vertically relative to the tallest layer
    let y = PADDING_Y + (maxLayerHeight - thisHeight) / 2;

    for (const nodeId of layerNodeIds) {
      const node = nodeMap.get(nodeId)!;
      const h = estimateHeight(node);

      result[nodeId] = {
        x: PADDING_X + layerIdx * H_GAP,
        y,
      };

      y += h + V_SPACING;
    }
  }

  return result;
}
