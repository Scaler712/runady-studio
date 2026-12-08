import { create } from 'zustand';
import {
  type Node,
  type Edge,
  type Connection,
  type NodeChange,
  type EdgeChange,
  addEdge,
  applyNodeChanges,
  applyEdgeChanges,
} from '@xyflow/react';
import type { WorkflowNodeData, WorkflowNodeType, WorkflowNodeConfig, WorkflowExecution, NodeExecutionState, MediaNodeConfig, PanelNodeConfig, PanelColor } from './types';
import { NODE_CATALOG, DEFAULT_PANEL } from './constants';
import { normalizeNodeType } from './template-prepare';
import { computeIsConfigured } from './auto-configured';
import {
  getWorkflow,
  saveWorkflow as dbSaveWorkflow,
  updateWorkflow as dbUpdateWorkflow,
  createWorkflowVersion,
} from '@/lib/supabase/workflows';
import { executeSingleNode as executeSingleNodeFn } from './executor';
import type { ExecutionCallback } from './executor';
import { toast } from 'sonner';
import { classifyFailure, formatFailureMessage } from '@/lib/router/failure-forensics';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

let nodeCounter = 0;
let saveLock = false; // Prevents concurrent saves from corrupting data
const executingNodes = new Set<string>(); // Prevents concurrent execution of the same node
let executionAbortController: AbortController | null = null; // Cancels polling loops on abort

// Undo/Redo coalescing — typing into a textarea fires updateNodeConfig on every
// keystroke. We want those to collapse into ONE undo step, so we only push
// history when 500ms+ has elapsed since the last config change (or the user
// switched to editing a different node).
let lastConfigPushTime = 0;
let lastConfigPushNodeId: string | null = null;
const CONFIG_HISTORY_DEBOUNCE_MS = 500;

// Short coalesce window so composite actions (e.g., deleting a node also
// cascades edge removal) don't create multiple undo steps. Any two pushHistory
// calls within this window collapse into a single snapshot.
let lastHistoryPushTime = 0;
const HISTORY_COALESCE_MS = 50;

const REVERSE_TYPE_MAP: Record<WorkflowNodeType, string> = {
  runner: 'runner',
  media: 'media',
  llm: 'llm',
  image_generation: 'image-generation',
  video_generation: 'video-generation',
  audio_generation: 'audio-generation',
  lipsync: 'lipsync',
  face_swap: 'face-swap',
  export: 'export',
  script_generator: 'script-generator',
  influencer: 'influencer',
  panel: 'panel',
  upscaler: 'upscaler',
  smart_ads_generator: 'smart-ads-generator',
  video_clone: 'video-clone',
  video_remake: 'video-remake',
  influencer_swap: 'influencer-swap',
  content_reference: 'content-reference',
  youtube_scraper: 'youtube-scraper',
  tiktok_scraper: 'tiktok-scraper',
  instagram_scraper: 'instagram-scraper',
  web_scraper: 'web-scraper',
  text_note: 'text-note',
  chat: 'chat',
  file: 'file',
  loop: 'loop',
  agent: 'agent',
  video_extend: 'video-extend',
  mirage: 'mirage',
  text_splitter: 'text-splitter',
  conditional: 'conditional',
  delay: 'delay',
  webhook: 'webhook',
  approval_gate: 'approval-gate',
  ugc_generator: 'ugc-generator',
  assembly: 'assembly',
  audio_video_merge: 'audio-video-merge',
  popup_injector: 'popup-injector',
  overlay_video: 'overlay-video',
  bg_removal: 'bg-removal',
  music_generation: 'music-generation',
  voice_isolate: 'voice-isolate',
  voice_clone: 'voice-clone',
  color_grade: 'color-grade',
  image_deconstruction: 'image-deconstruction',
};

function generateNodeId(type: WorkflowNodeType): string {
  nodeCounter += 1;
  return `${type}-${Date.now()}-${nodeCounter}`;
}

function getDefaultData(type: WorkflowNodeType): WorkflowNodeData {
  const catalog = NODE_CATALOG.find((n) => n.type === type);
  if (!catalog) throw new Error(`Unknown node type: ${type}`);
  return {
    type,
    label: catalog.label,
    config: structuredClone(catalog.defaultConfig),
    isConfigured: false,
  };
}

// ---------------------------------------------------------------------------
// Store Interface
// ---------------------------------------------------------------------------

interface WorkflowStore {
  // Metadata
  workflowId: string | null;
  workflowName: string;
  workflowDescription: string;
  campaignId: string | null;

  // React Flow state
  nodes: Node<WorkflowNodeData>[];
  edges: Edge[];

  // UI state
  selectedNodeId: string | null;
  selectedNodeIds: string[];  // For multi-selection (panels)
  isDirty: boolean;
  isSaving: boolean;

  // Chat panel state
  chatPanelOpen: boolean;
  chatPanelNodeId: string | null;

  // Fit view request (set after import, cleared by canvas)
  requestFitView: boolean;

  // Execution state (Phase 2)
  execution: WorkflowExecution | null;
  isExecuting: boolean;

  // Undo/Redo history — stores {nodes, edges} snapshots
  past: Array<{ nodes: Node<WorkflowNodeData>[]; edges: Edge[] }>;
  future: Array<{ nodes: Node<WorkflowNodeData>[]; edges: Edge[] }>;
  pushHistory: () => void;
  undo: () => void;
  redo: () => void;

  // React Flow callbacks
  onNodesChange: (changes: NodeChange<Node<WorkflowNodeData>>[]) => void;
  onEdgesChange: (changes: EdgeChange[]) => void;
  onConnect: (connection: Connection) => void;

  // Node operations
  addNode: (type: WorkflowNodeType, position: { x: number; y: number }) => string;
  deleteNode: (nodeId: string) => void;
  updateNodeConfig: (nodeId: string, config: Partial<WorkflowNodeConfig>) => void;
  updateNodeLabel: (nodeId: string, label: string) => void;
  updateNodeData: (nodeId: string, dataUpdates: Partial<WorkflowNodeData>) => void;

  // Selection
  selectNode: (nodeId: string | null) => void;
  setSelectedNodeIds: (nodeIds: string[]) => void;
  getSelectedNodes: () => Node<WorkflowNodeData>[];

  // Panel operations
  createPanel: (name: string, nodeIds: string[]) => string;
  addNodesToPanel: (panelId: string, nodeIds: string[], options?: { skipHistory?: boolean }) => void;
  removeNodesFromPanel: (nodeIds: string[]) => void;
  duplicatePanel: (panelId: string) => string;
  deletePanel: (panelId: string, deleteContents: boolean) => void;
  togglePanelCollapse: (panelId: string) => void;
  updatePanelConfig: (panelId: string, config: Partial<PanelNodeConfig>) => void;
  getPanelNodes: (panelId: string) => Node<WorkflowNodeData>[];
  organizePanelNodes: (panelId: string) => void;

  // Copy/paste/duplicate
  duplicateNodes: (nodeIds: string[], offset?: { x: number; y: number }) => string[];

  // Chat panel
  openChatPanel: (nodeId: string) => void;
  closeChatPanel: () => void;

  // Node collapse/expand
  toggleNodeCollapse: (nodeId: string) => void;

  // Per-node execution
  executeSingleNode: (nodeId: string) => Promise<void>;
  executeFromNode: (nodeId: string) => Promise<void>;
  /** Nodes edited (or never run) since their last output — seeds for "Run changed" */
  getChangedNodeIds: () => string[];
  /** Run only changed nodes + their downstream dependents, in topological order */
  executeChangedNodes: () => Promise<void>;
  cancelExecution: () => void;

  // Persistence
  loadWorkflow: (id: string) => Promise<void>;
  saveCurrentWorkflow: (userId: string, workspaceId?: string) => Promise<string | null>;
  restoreVersion: (nodes: Node<WorkflowNodeData>[], edges: Edge[]) => void;
  setWorkflowName: (name: string) => void;
  setWorkflowDescription: (desc: string) => void;
  setCampaignId: (id: string | null) => void;
  resetWorkflow: () => void;
  importFromJSON: (json: string) => boolean;
  exportToJSON: () => string;
  clearFitViewRequest: () => void;
  triggerFitView: () => void;
}

// ---------------------------------------------------------------------------
// Store
// ---------------------------------------------------------------------------

export const useWorkflowStore = create<WorkflowStore>((set, get) => ({
  // Metadata
  workflowId: null,
  workflowName: 'Untitled Workflow',
  workflowDescription: '',
  campaignId: null,

  // React Flow state
  nodes: [],
  edges: [],

  // UI
  selectedNodeId: null,
  selectedNodeIds: [],
  isDirty: false,
  isSaving: false,

  // Chat panel
  chatPanelOpen: false,
  chatPanelNodeId: null,

  // Fit view
  requestFitView: false,

  // Execution
  execution: null,
  isExecuting: false,

  // Undo/Redo
  past: [],
  future: [],

  pushHistory: () => {
    const now = Date.now();
    if (now - lastHistoryPushTime < HISTORY_COALESCE_MS) return;
    lastHistoryPushTime = now;
    set((state) => ({
      past: [...state.past, { nodes: state.nodes, edges: state.edges }].slice(-50),
      future: [],
    }));
  },

  undo: () => {
    set((state) => {
      if (state.past.length === 0) return {};
      const previous = state.past[state.past.length - 1];
      const snapshot = { nodes: state.nodes, edges: state.edges };
      return {
        nodes: previous.nodes,
        edges: previous.edges,
        past: state.past.slice(0, -1),
        future: [...state.future, snapshot].slice(-50),
        isDirty: true,
      };
    });
  },

  redo: () => {
    set((state) => {
      if (state.future.length === 0) return {};
      const next = state.future[state.future.length - 1];
      const snapshot = { nodes: state.nodes, edges: state.edges };
      return {
        nodes: next.nodes,
        edges: next.edges,
        past: [...state.past, snapshot].slice(-50),
        future: state.future.slice(0, -1),
        isDirty: true,
      };
    });
  },

  // ---------- React Flow callbacks ----------

  onNodesChange: (changes) => {
    // Push history for removals (keyboard Delete/Backspace) so node deletion
    // is undoable. Position/selection/dimension changes are NOT snapshotted —
    // drag pushes history separately via onNodeDragStart.
    const hasRemovals = changes.some((c) => c.type === 'remove');
    if (hasRemovals) get().pushHistory();

    set((state) => ({
      nodes: applyNodeChanges(changes, state.nodes) as Node<WorkflowNodeData>[],
      isDirty: true,
    }));
  },

  onEdgesChange: (changes) => {
    // Push history for edge removals (undoable action)
    const hasRemovals = changes.some((c) => c.type === 'remove');
    if (hasRemovals) get().pushHistory();

    set((state) => {
      const newEdges = applyEdgeChanges(changes, state.edges);

      // Auto-disable "fromInput" flags when ALL edges to a handle are removed
      const removals = changes.filter((c) => c.type === 'remove');
      if (removals.length === 0) {
        return { edges: newEdges, isDirty: true };
      }

      let updatedNodes = state.nodes;

      for (const removal of removals) {
        const removedEdge = state.edges.find((e) => e.id === removal.id);
        if (!removedEdge || !removedEdge.targetHandle) continue;

        const handle = removedEdge.targetHandle;
        const targetId = removedEdge.target;

        // Check if any OTHER edges still connect to this handle after removal
        const stillHasConnection = newEdges.some(
          (e) => e.target === targetId && e.targetHandle === handle,
        );
        if (stillHasConnection) continue;

        // No more edges to this handle — auto-disable the corresponding flag
        const targetNode = updatedNodes.find((n) => n.id === targetId);
        if (!targetNode?.data?.config) continue;

        const cfg = targetNode.data.config;
        let autoFlag: string | null = null;

        if (handle === 'text_prompt' && 'promptFromInput' in cfg) {
          autoFlag = 'promptFromInput';
        } else if (handle === 'reference_image' && 'imageFromInput' in cfg) {
          autoFlag = 'imageFromInput';
        } else if (handle === 'text_input' && 'textFromInput' in cfg) {
          autoFlag = 'textFromInput';
        } else if (handle === 'script_input' && 'scriptFromInput' in cfg) {
          autoFlag = 'scriptFromInput';
        } else if (handle === 'goal_input' && 'goalFromInput' in cfg) {
          autoFlag = 'goalFromInput';
        } else if (handle === 'image_input' && 'imageFromInput' in cfg) {
          autoFlag = 'imageFromInput';
        }

        if (autoFlag && (cfg as unknown as Record<string, unknown>)[autoFlag]) {
          const nodeType = targetNode.type as WorkflowNodeType;
          const updatedConfig = { ...cfg, [autoFlag]: false };
          updatedNodes = updatedNodes.map((n) =>
            n.id === targetId
              ? {
                  ...n,
                  data: {
                    ...n.data,
                    config: updatedConfig,
                    isConfigured: computeIsConfigured(nodeType, updatedConfig),
                  },
                }
              : n,
          );
        }
      }

      return { nodes: updatedNodes, edges: newEdges, isDirty: true };
    });
  },

  onConnect: (connection) => {
    // Prevent self-loops
    if (connection.source === connection.target) return;

    // Check duplicate BEFORE pushing history so no-op connections don't create undo steps
    const current = get();
    const isDuplicate = current.edges.some(
      (e) => e.source === connection.source && e.target === connection.target,
    );
    if (isDuplicate) return;

    get().pushHistory();

    set((state) => {
      // Prevent duplicate edges (same source+target pair)
      const isDuplicate = state.edges.some(
        (e) => e.source === connection.source && e.target === connection.target,
      );
      if (isDuplicate) return {};

      const newEdges = addEdge(
        {
          ...connection,
          type: 'animated',
          animated: false,
          sourceHandle: connection.sourceHandle || 'circle-handle',
          targetHandle: connection.targetHandle || null,
          style: { stroke: '#636363', strokeWidth: 2 },
        },
        state.edges,
      );

      // Auto-enable "fromInput" config flags when connecting to known handles
      const handle = connection.targetHandle;
      const targetNode = state.nodes.find((n) => n.id === connection.target);
      if (handle && targetNode) {
        const nodeType = targetNode.type as WorkflowNodeType;
        const cfg = targetNode.data?.config;
        if (cfg) {
          let autoFlag: string | null = null;

          if (handle === 'text_prompt') {
            // image_generation, video_generation, llm, influencer, smart_ads_generator
            if ('promptFromInput' in cfg) autoFlag = 'promptFromInput';
          } else if (handle === 'reference_image') {
            if ('imageFromInput' in cfg) autoFlag = 'imageFromInput';
          } else if (handle === 'text_input') {
            if ('textFromInput' in cfg) autoFlag = 'textFromInput';
          } else if (handle === 'script_input') {
            if ('scriptFromInput' in cfg) autoFlag = 'scriptFromInput';
          } else if (handle === 'goal_input') {
            if ('goalFromInput' in cfg) autoFlag = 'goalFromInput';
          } else if (handle === 'image_input') {
            if ('imageFromInput' in cfg) autoFlag = 'imageFromInput';
          }

          if (autoFlag && !(cfg as unknown as Record<string, unknown>)[autoFlag]) {
            const updatedConfig = { ...cfg, [autoFlag]: true };
            const updatedNodes = state.nodes.map((n) =>
              n.id === connection.target
                ? {
                    ...n,
                    data: {
                      ...n.data,
                      config: updatedConfig,
                      isConfigured: computeIsConfigured(nodeType, updatedConfig),
                    },
                  }
                : n,
            );
            return { nodes: updatedNodes, edges: newEdges, isDirty: true };
          }
        }
      }

      return { edges: newEdges, isDirty: true };
    });
  },

  // ---------- Node operations ----------

  addNode: (type, position) => {
    get().pushHistory();
    const id = generateNodeId(type);
    const data = getDefaultData(type);
    const newNode: Node<WorkflowNodeData> = {
      id,
      type,
      position,
      data,
      // Panels need an initial size so they render as containers
      ...(type === 'panel' && {
        style: { width: 500, height: 400 },
      }),
      // Text notes start larger — big textarea cards
      ...(type === 'text_note' && {
        style: { width: 420, height: 360 },
      }),
      // Chat node needs room for rail + thread + input stack. Drag only
      // from the header bar so the body can be scrolled/selected/clicked
      // without grabbing the node.
      ...(type === 'chat' && {
        style: { width: 720, height: 520 },
        dragHandle: '.chat-node-drag-handle',
      }),
      // Generation/media nodes start as large cards
      ...(['video_generation', 'image_generation', 'media', 'influencer', 'llm', 'audio_generation', 'lipsync', 'face_swap', 'video_clone', 'video_remake', 'clone_video', 'assembly'].includes(type) && {
        style: { width: 420, height: 320 },
      }),
    };

    set((state) => ({
      nodes: [...state.nodes, newNode],
      isDirty: true,
    }));
    return id;
  },

  deleteNode: (nodeId) => {
    get().pushHistory();
    set((state) => {
      // Clean up execution state for deleted node
      let execution = state.execution;
      if (execution?.nodeStates[nodeId]) {
        const { [nodeId]: _, ...remainingStates } = execution.nodeStates;
        execution = { ...execution, nodeStates: remainingStates };
      }
      return {
        nodes: state.nodes.filter((n) => n.id !== nodeId),
        edges: state.edges.filter((e) => e.source !== nodeId && e.target !== nodeId),
        selectedNodeId: state.selectedNodeId === nodeId ? null : state.selectedNodeId,
        selectedNodeIds: state.selectedNodeIds.filter((id) => id !== nodeId),
        chatPanelNodeId: state.chatPanelNodeId === nodeId ? null : state.chatPanelNodeId,
        chatPanelOpen: state.chatPanelNodeId === nodeId ? false : state.chatPanelOpen,
        execution,
        isDirty: true,
      };
    });
  },

  updateNodeConfig: (nodeId, configUpdates) => {
    // Coalesce rapid keystrokes into one undo step — only push history if
    // 500ms+ elapsed since last config change OR user switched to a different node.
    const now = Date.now();
    const sameNode = lastConfigPushNodeId === nodeId;
    if (!sameNode || now - lastConfigPushTime > CONFIG_HISTORY_DEBOUNCE_MS) {
      get().pushHistory();
    }
    lastConfigPushTime = now;
    lastConfigPushNodeId = nodeId;

    set((state) => {
      const updatedNodes = state.nodes.map((n) => {
        if (n.id !== nodeId) return n;
        const newConfig = { ...n.data.config, ...configUpdates } as WorkflowNodeConfig;
        return {
          ...n,
          data: {
            ...n.data,
            config: newConfig,
            isConfigured: computeIsConfigured(n.data.type, newConfig),
            configUpdatedAt: new Date().toISOString(),
          },
        };
      }) as Node<WorkflowNodeData>[];

      // Keep nodeStates in sync for text_note nodes so downstream nodes
      // always see the latest content (whether edited by user or auto-propagated).
      const targetNode = updatedNodes.find((n) => n.id === nodeId);
      const shouldSyncOutput = targetNode?.data.type === 'text_note' && 'content' in configUpdates;
      const syncedExecution = shouldSyncOutput && state.execution
        ? {
            ...state.execution,
            nodeStates: {
              ...state.execution.nodeStates,
              [nodeId]: {
                ...(state.execution.nodeStates[nodeId] || { nodeId }),
                nodeId,
                status: 'completed' as const,
                output: { text: (configUpdates as { content: string }).content || '' },
              },
            },
          }
        : state.execution;

      return {
        nodes: updatedNodes,
        execution: syncedExecution,
        isDirty: true,
      };
    });
  },

  updateNodeLabel: (nodeId, label) => {
    get().pushHistory();
    set((state) => ({
      nodes: state.nodes.map((n) =>
        n.id === nodeId ? { ...n, data: { ...n.data, label } } : n,
      ),
      isDirty: true,
    }));
  },

  updateNodeData: (nodeId, dataUpdates) => {
    get().pushHistory();
    set((state) => ({
      nodes: state.nodes.map((n) =>
        n.id === nodeId
          ? { ...n, data: { ...n.data, ...dataUpdates } }
          : n,
      ) as Node<WorkflowNodeData>[],
      isDirty: true,
    }));
  },

  // ---------- Selection ----------

  selectNode: (nodeId) => {
    set({ selectedNodeId: nodeId });
  },

  setSelectedNodeIds: (nodeIds) => {
    set({ selectedNodeIds: nodeIds });
  },

  getSelectedNodes: () => {
    const { nodes, selectedNodeIds } = get();
    return nodes.filter((n) => selectedNodeIds.includes(n.id));
  },

  // ---------- Chat panel ----------

  openChatPanel: (nodeId) => {
    set({ chatPanelOpen: true, chatPanelNodeId: nodeId, selectedNodeId: nodeId });
  },

  closeChatPanel: () => {
    set({ chatPanelOpen: false, chatPanelNodeId: null });
  },

  // ---------- Node collapse/expand ----------

  toggleNodeCollapse: (nodeId) => {
    get().pushHistory();
    set((state) => ({
      nodes: state.nodes.map((n) =>
        n.id === nodeId
          ? { ...n, data: { ...n.data, isCollapsed: !n.data.isCollapsed } }
          : n,
      ),
      isDirty: true,
    }));
  },

  // ---------- Panel operations ----------

  createPanel: (name, nodeIds) => {
    get().pushHistory();
    const { nodes } = get();
    const selectedNodes = nodes.filter((n) => nodeIds.includes(n.id) && n.data.type !== 'panel');

    if (selectedNodes.length === 0) return '';

    // Calculate bounding box
    const PADDING = 40;
    const HEADER_HEIGHT = 40;
    let minX = Infinity, minY = Infinity;
    let maxX = -Infinity, maxY = -Infinity;

    for (const node of selectedNodes) {
      const nodeWidth = node.measured?.width || node.width || 180;
      const nodeHeight = node.measured?.height || node.height || 80;
      minX = Math.min(minX, node.position.x);
      minY = Math.min(minY, node.position.y);
      maxX = Math.max(maxX, node.position.x + nodeWidth);
      maxY = Math.max(maxY, node.position.y + nodeHeight);
    }

    const panelPosition = {
      x: minX - PADDING,
      y: minY - PADDING - HEADER_HEIGHT,
    };

    const panelId = generateNodeId('panel');
    const panelConfig: PanelNodeConfig = {
      ...DEFAULT_PANEL,
      name,
    };

    const panelNode: Node<WorkflowNodeData> = {
      id: panelId,
      type: 'panel',
      position: panelPosition,
      style: {
        width: maxX - minX + PADDING * 2,
        height: maxY - minY + PADDING * 2 + HEADER_HEIGHT,
      },
      data: {
        type: 'panel',
        label: name,
        config: panelConfig,
        isConfigured: true,
      },
    };

    // Update child nodes to have parentId and adjust positions to be relative
    const updatedNodes = nodes.map((n) => {
      if (nodeIds.includes(n.id) && n.data.type !== 'panel') {
        return {
          ...n,
          parentId: panelId,
          position: {
            x: n.position.x - panelPosition.x,
            y: n.position.y - panelPosition.y,
          },
          extent: 'parent' as const,
        };
      }
      return n;
    });

    set({
      nodes: [panelNode, ...updatedNodes],
      isDirty: true,
      selectedNodeIds: [],
    });

    return panelId;
  },

  addNodesToPanel: (panelId, nodeIds, options) => {
    if (!options?.skipHistory) get().pushHistory();
    const { nodes } = get();
    const panelNode = nodes.find((n) => n.id === panelId);
    if (!panelNode) return;

    const updatedNodes = nodes.map((n) => {
      if (nodeIds.includes(n.id) && n.data.type !== 'panel') {
        return {
          ...n,
          parentId: panelId,
          position: {
            x: n.position.x - panelNode.position.x,
            y: n.position.y - panelNode.position.y,
          },
          extent: 'parent' as const,
        };
      }
      return n;
    });

    set({ nodes: updatedNodes, isDirty: true });
  },

  removeNodesFromPanel: (nodeIds) => {
    get().pushHistory();
    const { nodes } = get();

    const updatedNodes = nodes.map((n) => {
      if (nodeIds.includes(n.id) && n.parentId) {
        const parentNode = nodes.find((p) => p.id === n.parentId);
        const absolutePosition = parentNode
          ? { x: n.position.x + parentNode.position.x, y: n.position.y + parentNode.position.y }
          : n.position;

        const { parentId, extent, ...rest } = n;
        return {
          ...rest,
          position: absolutePosition,
        };
      }
      return n;
    });

    set({ nodes: updatedNodes as Node<WorkflowNodeData>[], isDirty: true });
  },

  duplicatePanel: (panelId) => {
    get().pushHistory();
    const { nodes, edges } = get();
    const panelNode = nodes.find((n) => n.id === panelId);
    if (!panelNode || panelNode.data.type !== 'panel') return '';

    // Find all child nodes
    const childNodes = nodes.filter((n) => n.parentId === panelId);

    // Generate new IDs
    const newPanelId = generateNodeId('panel');
    const idMap: Record<string, string> = { [panelId]: newPanelId };
    childNodes.forEach((n) => {
      idMap[n.id] = generateNodeId(n.data.type);
    });

    // Clone panel with offset
    const OFFSET = 50;
    const newPanelNode: Node<WorkflowNodeData> = {
      ...panelNode,
      id: newPanelId,
      position: {
        x: panelNode.position.x + OFFSET,
        y: panelNode.position.y + OFFSET,
      },
      data: {
        ...panelNode.data,
        config: structuredClone(panelNode.data.config),
      },
    };

    // Clone children
    const newChildNodes: Node<WorkflowNodeData>[] = childNodes.map((n) => ({
      ...n,
      id: idMap[n.id],
      parentId: newPanelId,
      data: {
        ...n.data,
        config: structuredClone(n.data.config),
      },
    }));

    // Clone edges that connect nodes within the panel
    const childNodeIds = new Set(childNodes.map((n) => n.id));
    const internalEdges = edges.filter(
      (e) => childNodeIds.has(e.source) && childNodeIds.has(e.target)
    );
    const newEdges: Edge[] = internalEdges.map((e) => ({
      ...e,
      id: `${e.id}-copy-${Date.now()}`,
      source: idMap[e.source],
      target: idMap[e.target],
    }));

    set({
      nodes: [...nodes, newPanelNode, ...newChildNodes],
      edges: [...edges, ...newEdges],
      isDirty: true,
    });

    return newPanelId;
  },

  duplicateNodes: (nodeIds, offset = { x: 50, y: 50 }) => {
    if (!nodeIds.length) return [];
    get().pushHistory();
    const { nodes, edges } = get();

    // Build ID map for all nodes being duplicated
    const idMap: Record<string, string> = {};
    const nodesToClone = nodes.filter((n) => nodeIds.includes(n.id));

    // If a panel is included, also include its children
    const expandedNodeIds = new Set(nodeIds);
    for (const n of nodesToClone) {
      if (n.data.type === 'panel') {
        nodes.filter((c) => c.parentId === n.id).forEach((c) => expandedNodeIds.add(c.id));
      }
    }
    const allNodesToClone = nodes.filter((n) => expandedNodeIds.has(n.id));

    allNodesToClone.forEach((n) => {
      idMap[n.id] = generateNodeId(n.data.type);
    });

    // Clone nodes with offset (only apply offset to top-level nodes, not panel children)
    const newNodes: Node<WorkflowNodeData>[] = allNodesToClone.map((n) => ({
      ...n,
      id: idMap[n.id],
      selected: false,
      position: {
        x: n.position.x + (n.parentId && idMap[n.parentId] ? 0 : offset.x),
        y: n.position.y + (n.parentId && idMap[n.parentId] ? 0 : offset.y),
      },
      parentId: n.parentId && idMap[n.parentId] ? idMap[n.parentId] : n.parentId,
      data: {
        ...n.data,
        config: structuredClone(n.data.config),
      },
    }));

    // Clone edges that connect nodes within the duplicated set
    const sourceNodeIds = new Set(allNodesToClone.map((n) => n.id));
    const internalEdges = edges.filter(
      (e) => sourceNodeIds.has(e.source) && sourceNodeIds.has(e.target),
    );
    const newEdges: Edge[] = internalEdges.map((e) => ({
      ...e,
      id: `${e.id}-dup-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      source: idMap[e.source],
      target: idMap[e.target],
    }));

    const newNodeIds = allNodesToClone.map((n) => idMap[n.id]);

    set({
      nodes: [...nodes, ...newNodes],
      edges: [...edges, ...newEdges],
      selectedNodeIds: newNodeIds,
      isDirty: true,
    });

    return newNodeIds;
  },

  deletePanel: (panelId, deleteContents) => {
    get().pushHistory();
    const { nodes, edges } = get();
    const panelNode = nodes.find((n) => n.id === panelId);
    if (!panelNode) return;

    const childNodes = nodes.filter((n) => n.parentId === panelId);
    const childNodeIds = new Set(childNodes.map((n) => n.id));

    if (deleteContents) {
      // Delete panel and all children
      const nodesToRemove = new Set([panelId, ...childNodeIds]);
      set({
        nodes: nodes.filter((n) => !nodesToRemove.has(n.id)),
        edges: edges.filter((e) => !nodesToRemove.has(e.source) && !nodesToRemove.has(e.target)),
        selectedNodeId: null,
        selectedNodeIds: [],
        isDirty: true,
      });
    } else {
      // Delete panel but keep children (make them top-level)
      const updatedNodes = nodes
        .filter((n) => n.id !== panelId)
        .map((n) => {
          if (n.parentId === panelId) {
            const absolutePosition = {
              x: n.position.x + panelNode.position.x,
              y: n.position.y + panelNode.position.y,
            };
            const { parentId, extent, ...rest } = n;
            return { ...rest, position: absolutePosition };
          }
          return n;
        });

      set({
        nodes: updatedNodes as Node<WorkflowNodeData>[],
        selectedNodeId: null,
        selectedNodeIds: [],
        isDirty: true,
      });
    }
  },

  togglePanelCollapse: (panelId) => {
    const { nodes } = get();
    const panelNode = nodes.find((n) => n.id === panelId);
    if (!panelNode || panelNode.data.type !== 'panel') return;

    get().pushHistory();

    const config = panelNode.data.config as PanelNodeConfig;
    const newCollapsed = !config.isCollapsed;

    const updatedNodes = nodes.map((n) => {
      if (n.id === panelId) {
        return {
          ...n,
          data: {
            ...n.data,
            config: { ...config, isCollapsed: newCollapsed },
          },
        };
      }
      // Hide/show children
      if (n.parentId === panelId) {
        return { ...n, hidden: newCollapsed };
      }
      return n;
    });

    // Also hide/show edges connected to children
    const childIds = new Set(nodes.filter((n) => n.parentId === panelId).map((n) => n.id));
    const { edges } = get();
    const updatedEdges = edges.map((e) => {
      if (childIds.has(e.source) || childIds.has(e.target)) {
        return { ...e, hidden: newCollapsed };
      }
      return e;
    });

    set({ nodes: updatedNodes as Node<WorkflowNodeData>[], edges: updatedEdges, isDirty: true });
  },

  updatePanelConfig: (panelId, configUpdates) => {
    get().pushHistory();
    set((state) => ({
      nodes: state.nodes.map((n) => {
        if (n.id !== panelId || n.data.type !== 'panel') return n;
        return {
          ...n,
          data: {
            ...n.data,
            config: { ...(n.data.config as PanelNodeConfig), ...configUpdates },
          },
        };
      }) as Node<WorkflowNodeData>[],
      isDirty: true,
    }));
  },

  getPanelNodes: (panelId) => {
    const { nodes } = get();
    return nodes.filter((n) => n.parentId === panelId);
  },

  organizePanelNodes: (panelId) => {
    const { nodes } = get();
    const panelNode = nodes.find((n) => n.id === panelId);
    if (!panelNode || panelNode.data.type !== 'panel') return;

    const childNodes = nodes.filter((n) => n.parentId === panelId);
    if (childNodes.length === 0) return;

    // Check if children have thumbnails (rich card mode = taller nodes)
    const hasThumbnailChildren = childNodes.some(
      (n) => n.data.type === 'instagram_scraper' && (n.data.config as unknown as { thumbnailUrl?: string }).thumbnailUrl,
    );

    const NODE_W = hasThumbnailChildren ? 230 : 220;
    const NODE_H = hasThumbnailChildren ? 290 : 140;
    const GAP_X = hasThumbnailChildren ? 24 : 60;
    const GAP_Y = hasThumbnailChildren ? 24 : 60;
    const PADDING = hasThumbnailChildren ? 24 : 40;
    const HEADER_HEIGHT = 44;

    // Dynamic columns based on child count
    let COL_COUNT = 3;
    if (childNodes.length <= 4) COL_COUNT = 2;
    if (childNodes.length <= 2) COL_COUNT = 2;
    if (childNodes.length >= 9) COL_COUNT = 4;
    if (childNodes.length >= 16) COL_COUNT = 5;

    const rowCount = Math.ceil(childNodes.length / COL_COUNT);
    const panelWidth = PADDING * 2 + COL_COUNT * NODE_W + (COL_COUNT - 1) * GAP_X;
    const panelHeight = PADDING * 2 + HEADER_HEIGHT + rowCount * NODE_H + (rowCount - 1) * GAP_Y;

    // Step 1: Resize panel FIRST so child extent constraints don't clip
    const resizedNodes = nodes.map((n) => {
      if (n.id === panelId) {
        return { ...n, style: { ...n.style, width: panelWidth, height: panelHeight } };
      }
      return n;
    });
    set({ nodes: resizedNodes as Node<WorkflowNodeData>[] });

    // Step 2: After panel is resized, reposition children in grid
    requestAnimationFrame(() => {
      const currentNodes = get().nodes;
      const repositioned = currentNodes.map((n) => {
        if (n.parentId === panelId) {
          const idx = childNodes.findIndex((c) => c.id === n.id);
          const col = idx % COL_COUNT;
          const row = Math.floor(idx / COL_COUNT);
          return {
            ...n,
            position: {
              x: PADDING + col * (NODE_W + GAP_X),
              y: PADDING + HEADER_HEIGHT + row * (NODE_H + GAP_Y),
            },
            extent: 'parent' as const,
          };
        }
        return n;
      });
      set({ nodes: repositioned as Node<WorkflowNodeData>[], isDirty: true });
    });
  },

  // ---------- Per-node execution ----------

  executeSingleNode: async (nodeId) => {
    // Prevent concurrent execution of the same node
    if (executingNodes.has(nodeId)) return;
    executingNodes.add(nodeId);

    // Create a fresh AbortController for this execution (only if not already running in a chain)
    if (!executionAbortController || executionAbortController.signal.aborted) {
      executionAbortController = new AbortController();
    }
    const signal = executionAbortController.signal;

    const { nodes, edges, execution } = get();
    const node = nodes.find((n) => n.id === nodeId);
    if (!node) {
      executingNodes.delete(nodeId);
      return;
    }

    // Gather existing outputs from prior execution (if any)
    const existingOutputs: Record<string, Record<string, unknown>> = {};
    if (execution?.nodeStates) {
      for (const [id, state] of Object.entries(execution.nodeStates)) {
        if (state.output) {
          existingOutputs[id] = state.output;
        }
      }
    }

    // Create/update execution state for this node
    const currentExecution: WorkflowExecution = execution || {
      id: `exec-${Date.now()}`,
      workflowId: get().workflowId || '',
      userId: '',
      status: 'running',
      nodeStates: {},
      iteration: 1,
      startedAt: new Date().toISOString(),
    };

    const updatedExecution: WorkflowExecution = {
      ...currentExecution,
      nodeStates: {
        ...currentExecution.nodeStates,
        [nodeId]: {
          nodeId,
          status: 'running',
          startedAt: new Date().toISOString(),
        },
      },
    };

    set({
      execution: updatedExecution,
      isExecuting: true,
    });

    const onUpdate: ExecutionCallback = (nId, status, output, error) => {
      set((state) => {
        const exec = state.execution;
        if (!exec) return {};
        const nodeState = exec.nodeStates[nId] || { nodeId: nId };
        return {
          execution: {
            ...exec,
            nodeStates: {
              ...exec.nodeStates,
              [nId]: {
                ...nodeState,
                status,
                output: output || nodeState.output,
                error: error || nodeState.error,
                ...(status === 'completed' || status === 'failed'
                  ? { completedAt: new Date().toISOString() }
                  : {}),
              },
            },
          },
        };
      });
    };

    try {
      const output = await executeSingleNodeFn(
        nodeId,
        nodes,
        edges,
        existingOutputs,
        onUpdate,
        { workflowName: get().workflowName },
        signal,
      );

      // Update execution state with completed output
      set((state) => {
        const exec = state.execution;
        if (!exec) return {};
        return {
          execution: {
            ...exec,
            nodeStates: {
              ...exec.nodeStates,
              [nodeId]: {
                nodeId,
                status: 'completed',
                startedAt: exec.nodeStates[nodeId]?.startedAt,
                completedAt: new Date().toISOString(),
                output,
              },
            },
          },
          isExecuting: false,
        };
      });

      // Persist output to node data so it survives page reload / tab switch
      set((state) => ({
        nodes: state.nodes.map((n) =>
          n.id === nodeId
            ? { ...n, data: { ...n.data, lastOutput: output, lastOutputAt: new Date().toISOString() } }
            : n,
        ) as Node<WorkflowNodeData>[],
        isDirty: true,
      }));

      // Auto-propagate output text to downstream text_note nodes
      const textOutput = (output as Record<string, unknown>)?.text;
      if (typeof textOutput === 'string' && textOutput) {
        const downstreamEdges = get().edges.filter((e) => e.source === nodeId);
        for (const edge of downstreamEdges) {
          const targetNode = get().nodes.find((n) => n.id === edge.target);
          if (targetNode?.data.type === 'text_note') {
            get().updateNodeConfig(edge.target, { content: textOutput });
          }
        }
      }

      // Influencer Swap: persist used source URLs for dedup across runs
      const typedOutput = output as Record<string, unknown>;
      const executedNode = get().nodes.find((n) => n.id === nodeId);
      if (
        executedNode?.data.type === 'influencer_swap' &&
        Array.isArray(typedOutput._usedSourceUrls) &&
        (typedOutput._usedSourceUrls as string[]).length > 0
      ) {
        const currentConfig = executedNode.data.config as import('./types').InfluencerSwapNodeConfig;
        const prev = currentConfig.previouslyUsedUrls || [];
        const updated = [...new Set([...prev, ...(typedOutput._usedSourceUrls as string[])])];
        get().updateNodeConfig(nodeId, { previouslyUsedUrls: updated });
      }
    } catch (err) {
      // If execution was cancelled (AbortError), don't show error toast
      if (err instanceof DOMException && err.name === 'AbortError') {
        console.log(`[Workflow] Node ${nodeId} execution aborted (cancelled by user)`);
        return;
      }

      const errorMsg = err instanceof Error ? err.message : String(err);
      set((state) => {
        const exec = state.execution;
        if (!exec) return {};
        return {
          execution: {
            ...exec,
            nodeStates: {
              ...exec.nodeStates,
              [nodeId]: {
                nodeId,
                status: 'failed',
                startedAt: exec.nodeStates[nodeId]?.startedAt,
                completedAt: new Date().toISOString(),
                error: errorMsg,
              },
            },
          },
          isExecuting: false,
        };
      });
      console.error(`[Workflow] Single node execution failed for ${nodeId}:`, errorMsg);
      // Toast notification so the user sees the failure even when not looking at the node
      const failedNode = get().nodes.find((n) => n.id === nodeId);
      const nodeLabel = (failedNode?.data as { customLabel?: string; label?: string })?.customLabel
        || (failedNode?.data as { label?: string })?.label
        || nodeId;
      // Failure forensics — classify the error and post a diagnosis to the
      // canvas agent. Wrapped in try/catch + dynamic import so any forensics
      // bug never blocks the toast/state update path.
      try {
        const cfg = (failedNode?.data as { config?: { model?: string } } | undefined)?.config;
        const diagnosis = classifyFailure(errorMsg, {
          nodeType: failedNode?.type,
          nodeLabel,
          modelId: cfg?.model,
        });
        toast.error(`${nodeLabel} failed: ${diagnosis.problem}`, {
          description: diagnosis.suggestion,
          duration: 8000,
        });
        // Post a longer-form diagnosis to the agent chat so the user can act
        // on it without re-reading the toast. Use a dynamic import to keep
        // the store free of UI-layer deps at module init time.
        void import('@/components/workflow/agent-chat/use-agent-chat-store')
          .then(({ useAgentChatStore }) => {
            const store = useAgentChatStore.getState();
            store.appendMessage({
              role: 'assistant',
              content: formatFailureMessage({
                diagnosis,
                rawError: errorMsg,
                nodeLabel,
              }),
            });
            store.open();
          })
          .catch(() => {
            // chat store unavailable (SSR? init order?) — toast already covers it
          });
      } catch {
        // Forensics is best-effort; never let it shadow the original error.
        toast.error(`${nodeLabel} failed: ${errorMsg}`, { duration: 6000 });
      }
    } finally {
      executingNodes.delete(nodeId);
    }
  },

  executeFromNode: async (startNodeId) => {
    const { nodes, edges } = get();

    // Create a shared AbortController for the entire chain
    executionAbortController?.abort();
    executionAbortController = new AbortController();

    // Build downstream subgraph in topological order using BFS
    const visited = new Set<string>();
    const queue: string[] = [startNodeId];
    const order: string[] = [];

    while (queue.length > 0) {
      const nodeId = queue.shift()!;
      if (visited.has(nodeId)) continue;
      visited.add(nodeId);
      order.push(nodeId);

      // Find all downstream nodes connected from this node
      const downstream = edges
        .filter((e) => e.source === nodeId)
        .map((e) => e.target)
        .filter((id) => nodes.some((n) => n.id === id));

      for (const downId of downstream) {
        if (!visited.has(downId)) {
          queue.push(downId);
        }
      }
    }

    // Mark the whole chain as executing
    set({ isExecuting: true });

    // Execute each node in order sequentially
    for (const nodeId of order) {
      if (executionAbortController?.signal.aborted) break;
      try {
        await get().executeSingleNode(nodeId);
      } catch (err) {
        console.error(`[Workflow] executeFromNode failed at ${nodeId}:`, err);
        break; // Stop on first failure
      }
    }

    set({ isExecuting: false });
  },

  getChangedNodeIds: () => {
    const { nodes } = get();
    return nodes
      .filter((n) => {
        if (n.data.type === 'panel') return false;
        const { lastOutputAt, configUpdatedAt } = n.data;
        if (!lastOutputAt) return true; // never produced output
        return !!configUpdatedAt && configUpdatedAt > lastOutputAt;
      })
      .map((n) => n.id);
  },

  executeChangedNodes: async () => {
    const { nodes, edges } = get();
    const seeds = get().getChangedNodeIds();
    if (seeds.length === 0) {
      toast.info('Nothing changed since the last run');
      return;
    }

    // Expand seeds to all downstream dependents
    const affected = new Set<string>(seeds);
    const queue = [...seeds];
    while (queue.length > 0) {
      const nodeId = queue.shift()!;
      for (const e of edges) {
        if (e.source === nodeId && !affected.has(e.target) && nodes.some((n) => n.id === e.target)) {
          affected.add(e.target);
          queue.push(e.target);
        }
      }
    }

    // Topological order over the affected subgraph (Kahn's algorithm; only
    // count dependencies that are themselves affected)
    const inDegree = new Map<string, number>();
    for (const id of affected) {
      inDegree.set(id, edges.filter((e) => e.target === id && affected.has(e.source)).length);
    }
    const ready = [...affected].filter((id) => (inDegree.get(id) ?? 0) === 0);
    const order: string[] = [];
    while (ready.length > 0) {
      const id = ready.shift()!;
      order.push(id);
      for (const e of edges) {
        if (e.source === id && affected.has(e.target)) {
          const d = (inDegree.get(e.target) ?? 1) - 1;
          inDegree.set(e.target, d);
          if (d === 0) ready.push(e.target);
        }
      }
    }
    // Cycle fallback: append any nodes Kahn couldn't order
    for (const id of affected) if (!order.includes(id)) order.push(id);

    executionAbortController?.abort();
    executionAbortController = new AbortController();
    set({ isExecuting: true });
    toast.info(`Running ${order.length} changed node${order.length > 1 ? 's' : ''}…`);

    for (const nodeId of order) {
      if (executionAbortController?.signal.aborted) break;
      try {
        await get().executeSingleNode(nodeId);
      } catch (err) {
        console.error(`[Workflow] executeChangedNodes failed at ${nodeId}:`, err);
        break;
      }
    }

    set({ isExecuting: false });
  },

  cancelExecution: () => {
    // Abort all in-flight polling loops and fetch requests
    executionAbortController?.abort();
    executionAbortController = null;

    set((state) => {
      if (!state.execution) return {};
      return {
        isExecuting: false,
        execution: {
          ...state.execution,
          status: 'cancelled',
          completedAt: new Date().toISOString(),
        },
      };
    });
    toast.warning('Workflow execution cancelled');
  },

  // ---------- Persistence ----------

  loadWorkflow: async (id) => {
    let workflow;
    try {
      workflow = await getWorkflow(id);
    } catch (err) {
      console.error('Failed to load workflow:', err);
      toast.error('Failed to load workflow. Check your connection and try again.');
      return;
    }
    if (!workflow) {
      toast.error('Workflow not found or you do not have access.');
      return;
    }

    const allRawNodes = (workflow.nodes as unknown as Record<string, unknown>[]) || [];
    const allRawEdges = (workflow.edges as unknown as Edge[]) || [];

    // Migration: strip legacy video_output nodes (removed in favor of unified video_generation)
    const removedNodeIds = new Set<string>();
    const rawNodes = allRawNodes.filter((n) => {
      const rd = (n.data || {}) as Record<string, unknown>;
      const t = ((rd.type as string) || (n.type as string) || '');
      if (t === 'video_output' || t === 'video-output') {
        removedNodeIds.add(n.id as string);
        return false;
      }
      return true;
    });
    const rawEdges = allRawEdges.filter(
      (e: Edge) => !removedNodeIds.has(e.source) && !removedNodeIds.has(e.target),
    );

    // Normalize nodes: ensure data.type is always set correctly
    // (handles old formats, missing data.type, hyphenated types, etc.)
    const nodes: Node<WorkflowNodeData>[] = rawNodes.map((n) => {
      const rawData = (n.data || {}) as Record<string, unknown>;
      const rawType = (rawData.type as string) || (n.type as string) || '';
      const mappedType = normalizeNodeType(rawType);
      const catalog = NODE_CATALOG.find((c) => c.type === mappedType);
      return {
        ...n,
        type: mappedType,
        data: {
          ...rawData,
          type: mappedType as WorkflowNodeType,
          label: rawData.label || catalog?.label || mappedType,
          config: { ...(catalog ? structuredClone(catalog.defaultConfig) : {}), ...(rawData.config ?? {}) },
          isConfigured: rawData.isConfigured ?? false,
        },
      } as Node<WorkflowNodeData>;
    });

    // Migration: strip stale style.height from autoHeight nodes (prevents cached dimensions)
    const AUTO_HEIGHT_TYPES = new Set(['video_generation', 'image_generation', 'media', 'video_clone', 'face_swap', 'lipsync', 'upscaler']);
    for (const n of nodes) {
      if (AUTO_HEIGHT_TYPES.has(n.data.type) && n.style) {
        const { height, ...rest } = n.style as Record<string, unknown>;
        n.style = Object.keys(rest).length > 0 ? rest : undefined;
      }
    }

    // Migration: chat nodes drag only from the header bar so the body is
    // freely clickable/scrollable/selectable. Legacy nodes may also lack
    // a size — patch that too so the w-full/h-full layout has something
    // real to fill.
    for (const n of nodes) {
      if (n.data.type === 'chat') {
        n.dragHandle = '.chat-node-drag-handle';
        if (!n.width && !n.height && !n.style?.width && !n.style?.height) {
          n.style = { ...(n.style || {}), width: 720, height: 520 };
        }
      }
    }

    // Reset node counter to beyond existing IDs to prevent collisions
    nodeCounter = nodes.length + 1;

    // Filter out orphaned edges that reference non-existent nodes
    const nodeIds = new Set(nodes.map((n) => n.id));
    const validEdges = rawEdges.filter(
      (e: Edge) => nodeIds.has(e.source) && nodeIds.has(e.target),
    );
    const migratedEdges = validEdges.map((e: Edge) => ({
      ...e,
      type: 'animated',
      animated: false,
      style: e.style || { stroke: '#636363', strokeWidth: 2 },
    }));

    // Restore execution state from persisted node outputs (survives reload / tab switch)
    const restoredNodeStates: Record<string, NodeExecutionState> = {};
    for (const n of nodes) {
      const lo = n.data.lastOutput as Record<string, unknown> | undefined;
      if (lo && typeof lo === 'object') {
        restoredNodeStates[n.id] = {
          nodeId: n.id,
          status: 'completed',
          completedAt: (n.data.lastOutputAt as string) || undefined,
          output: lo,
        };
      }
    }
    const hasRestoredOutputs = Object.keys(restoredNodeStates).length > 0;

    set({
      workflowId: workflow.id,
      workflowName: workflow.name,
      workflowDescription: workflow.description || '',
      campaignId: workflow.campaign_id || null,
      nodes,
      edges: migratedEdges,
      isDirty: false,
      selectedNodeId: null,
      selectedNodeIds: [],
      past: [],
      future: [],
      execution: hasRestoredOutputs
        ? {
            id: `restored-${workflow.id}`,
            workflowId: workflow.id,
            userId: '',
            status: 'completed',
            startedAt: '',
            iteration: 0,
            nodeStates: restoredNodeStates,
          }
        : null,
      isExecuting: false,
      chatPanelOpen: false,
      chatPanelNodeId: null,
    });
  },

  saveCurrentWorkflow: async (userId, workspaceId) => {
    // Prevent concurrent saves from corrupting data
    if (saveLock) return get().workflowId;

    // Don't attempt to create new workflows without a workspace ID
    const { workflowId, workflowName, workflowDescription, campaignId, nodes, edges } = get();
    if (!workflowId && !workspaceId) {
      console.warn('[Workflow] Cannot save new workflow: workspace_id not available yet');
      return null;
    }

    saveLock = true;
    set({ isSaving: true });

    try {
      // JSON.parse(JSON.stringify(...)) produces a clean JSON value
      // compatible with Supabase's Json column type.
      // Strip base64 data from media and influencer_swap nodes to prevent
      // Supabase payload size / statement timeout errors.
      const serializedNodes = JSON.parse(JSON.stringify(
        nodes.map((n) => {
          const data = { ...n.data };
          if (data.type === 'media' && data.config) {
            const mediaConfig = data.config as MediaNodeConfig;
            data.config = {
              ...mediaConfig,
              mediaItems: mediaConfig.mediaItems.map((item) => ({
                ...item,
                dataUrl: undefined,
              })),
            };
          }
          // Strip base64 thumbnails from scraped IG images (can be 30-50+ images)
          if (data.type === 'influencer_swap' && data.config) {
            const swapConfig = data.config as import('./types').InfluencerSwapNodeConfig;
            if (swapConfig.scrapedImages?.length) {
              data.config = {
                ...swapConfig,
                scrapedImages: swapConfig.scrapedImages.map((img) => ({
                  ...img,
                  thumbnail: undefined,
                })),
              };
            }
          }
          // Strip stale data URLs from video generation configs
          if (data.type === 'video_generation' && data.config) {
            const vidConfig = data.config as unknown as Record<string, unknown>;
            const strip = (key: string) => {
              const v = vidConfig[key];
              if (typeof v === 'string' && v.startsWith('data:')) vidConfig[key] = undefined;
            };
            strip('startImageUrl');
            strip('endImageUrl');
            strip('imageUrl');
            if (Array.isArray(vidConfig.imageUrls)) {
              vidConfig.imageUrls = (vidConfig.imageUrls as string[]).filter(
                (u: string) => typeof u === 'string' && !u.startsWith('data:'),
              );
            }
          }
          // Strip stale data URLs from image generation configs
          if (data.type === 'image_generation' && data.config) {
            const imgConfig = data.config as unknown as Record<string, unknown>;
            if (Array.isArray(imgConfig.imageUrls)) {
              imgConfig.imageUrls = (imgConfig.imageUrls as string[]).filter(
                (u: string) => typeof u === 'string' && !u.startsWith('data:'),
              );
            }
          }
          // Strip base64 fileDataUrl from file nodes
          if (data.type === 'file' && data.config) {
            const fileConfig = data.config as import('./types').FileNodeConfig;
            data.config = {
              ...fileConfig,
              fileDataUrl: undefined,
            };
          }
          // Strip base64 imageDataUrl from image_deconstruction nodes — can be up to 8 MB
          if (data.type === 'image_deconstruction' && data.config) {
            const decon = data.config as import('./types').ImageDeconstructionNodeConfig;
            if (decon.imageDataUrl && decon.imageDataUrl.startsWith('data:')) {
              data.config = { ...decon, imageDataUrl: undefined };
            }
          }
          // Sanitize lastOutput: keep URLs and short text, strip large blobs
          if (data.lastOutput) {
            const lo = data.lastOutput as Record<string, unknown>;
            const sanitized: Record<string, unknown> = {};
            for (const [k, v] of Object.entries(lo)) {
              if (typeof v === 'string' && v.length > 10_000) continue; // skip huge strings
              if (typeof v === 'string' && v.startsWith('data:')) continue; // skip base64
              sanitized[k] = v;
            }
            data.lastOutput = sanitized;
          }
          return {
            id: n.id,
            type: n.type,
            position: n.position,
            data,
            // Preserve panel relationships
            ...(n.parentId && { parentId: n.parentId }),
            ...(n.extent && { extent: n.extent }),
            ...(n.hidden !== undefined && { hidden: n.hidden }),
            ...(n.style && { style: n.style }),
          };
        }),
      ));
      const serializedEdges = JSON.parse(JSON.stringify(
        edges.map((e) => ({
          id: e.id,
          source: e.source,
          target: e.target,
          sourceHandle: e.sourceHandle,
          targetHandle: e.targetHandle,
          type: e.type,
          animated: e.animated,
          style: e.style,
        })),
      ));

      if (workflowId) {
        // Snapshot current state as a version before saving new state
        createWorkflowVersion(workflowId, userId, serializedNodes, serializedEdges).catch(console.error);

        await dbUpdateWorkflow(workflowId, {
          name: workflowName,
          description: workflowDescription,
          nodes: serializedNodes,
          edges: serializedEdges,
        });
        set({ isDirty: false, isSaving: false });
        return workflowId;
      } else {
        const result = await dbSaveWorkflow({
          user_id: userId,
          workspace_id: workspaceId || undefined,
          name: workflowName,
          description: workflowDescription,
          nodes: serializedNodes,
          edges: serializedEdges,
          ...(campaignId && { campaign_id: campaignId }),
        });
        if (result) {
          set({ workflowId: result.id, isDirty: false, isSaving: false });
          return result.id;
        }
        set({ isSaving: false });
        return null;
      }
    } catch (err) {
      console.error('Failed to save workflow:', err instanceof Error ? err.message : err);
      set({ isSaving: false });
      return null;
    } finally {
      saveLock = false;
    }
  },

  restoreVersion: (nodes, edges) => {
    get().pushHistory();
    set({
      nodes,
      edges,
      isDirty: true,
    });
  },

  setWorkflowName: (name) => set({ workflowName: name, isDirty: true }),
  setWorkflowDescription: (desc) => set({ workflowDescription: desc, isDirty: true }),
  setCampaignId: (id) => set({ campaignId: id }),

  resetWorkflow: () => {
    set({
      workflowId: null,
      workflowName: 'Untitled Workflow',
      workflowDescription: '',
      campaignId: null,
      nodes: [],
      edges: [],
      selectedNodeId: null,
      selectedNodeIds: [],
      isDirty: false,
      isSaving: false,
      past: [],
      future: [],
      execution: null,
      isExecuting: false,
      chatPanelOpen: false,
      chatPanelNodeId: null,
      requestFitView: false,
    });
  },

  importFromJSON: (json) => {
    try {
      const data = JSON.parse(json);
      const rawNodes = data.nodes || [];
      const rawEdges = data.edges || [];

      get().pushHistory();

      // Generate fresh IDs to prevent collisions when importing same template twice
      const ts = Date.now();
      const idMap = new Map<string, string>();
      rawNodes.forEach((n: any, i: number) => {
        const mappedType = normalizeNodeType(n.type);
        idMap.set(n.id, `${mappedType}-${ts}-${i}`);
      });

      // Warn about unknown node types but still import them gracefully
      const unknownTypes = new Set<string>();

      const nodes: Node<WorkflowNodeData>[] = rawNodes.map((n: any) => {
        const mappedType = normalizeNodeType(n.type);
        const catalog = NODE_CATALOG.find((c) => c.type === mappedType);
        if (!catalog) unknownTypes.add(n.type || 'undefined');
        // Support both old format (n.data.label/config) and new compact format (n.label/config)
        const nodeConfig = n.data?.config || n.config || {};
        const nodeLabel = n.data?.label || n.label || catalog?.label || mappedType;
        const newId = idMap.get(n.id) || n.id;
        const node: Record<string, unknown> = {
          id: newId,
          type: mappedType,
          position: n.position || { x: 0, y: 0 },
          width: n.width,
          height: n.height,
          data: {
            type: mappedType as WorkflowNodeType,
            label: nodeLabel,
            config: { ...(catalog ? structuredClone(catalog.defaultConfig) : {}), ...nodeConfig },
            isConfigured: n.data?.isConfigured ?? false,
          },
        };
        // Restore panel relationships (remap parent IDs)
        if (n.parentId) node.parentId = idMap.get(n.parentId) || n.parentId;
        if (n.extent) node.extent = n.extent;
        if (n.hidden !== undefined) node.hidden = n.hidden;
        if (n.style) {
          // Strip stale height from autoHeight nodes
          const importAutoHeight = new Set(['video_generation', 'image_generation', 'media', 'video_clone', 'face_swap', 'lipsync', 'upscaler']);
          if (importAutoHeight.has(mappedType)) {
            const { height, ...rest } = n.style as Record<string, unknown>;
            if (Object.keys(rest).length > 0) node.style = rest;
          } else {
            node.style = n.style;
          }
        }
        return node as Node<WorkflowNodeData>;
      });

      // Remap edge source/target to fresh IDs and filter orphaned edges
      const nodeIds = new Set(nodes.map((n) => n.id));
      const edges: Edge[] = rawEdges
        .map((e: any, i: number) => ({
          id: `edge-${ts}-${i}`,
          source: idMap.get(e.source) || e.source,
          target: idMap.get(e.target) || e.target,
          sourceHandle: e.sourceHandle || 'circle-handle',
          targetHandle: e.targetHandle || null,
          type: 'animated',
          animated: false,
          style: e.style || undefined,
        }))
        .filter((e: Edge) => nodeIds.has(e.source) && nodeIds.has(e.target));

      // Reset node counter to avoid ID collisions
      nodeCounter = nodes.length + 1;

      set({
        nodes,
        edges,
        isDirty: true,
        selectedNodeId: null,
        selectedNodeIds: [],
        execution: null,
        isExecuting: false,
        chatPanelOpen: false,
        chatPanelNodeId: null,
        requestFitView: true,
      });

      if (unknownTypes.size > 0) {
        toast.warning(`Imported with unknown node types: ${[...unknownTypes].join(', ')}. These nodes may not work correctly.`);
      }
      return true;
    } catch (err) {
      console.error('Failed to import workflow JSON:', err);
      toast.error('Failed to import workflow. The file may be corrupted or in an unsupported format.');
      return false;
    }
  },

  exportToJSON: () => {
    const { nodes, edges } = get();

    const exportedNodes = nodes.map((n) => {
      const catalog = NODE_CATALOG.find((c) => c.type === n.data.type);
      const exported: Record<string, unknown> = {
        id: n.id,
        type: REVERSE_TYPE_MAP[n.data.type] || n.data.type,
        position: { x: Math.round(n.position.x), y: Math.round(n.position.y) },
      };
      // Only include label if user changed it from catalog default
      if (n.data.label !== catalog?.label) {
        exported.label = n.data.label;
      }
      // Preserve panel relationships
      if (n.parentId) exported.parentId = n.parentId;
      if (n.extent) exported.extent = n.extent;
      if (n.hidden !== undefined) exported.hidden = n.hidden;
      if (n.style) exported.style = n.style;
      // Only include non-default config values
      if (catalog) {
        const diff: Record<string, unknown> = {};
        const defaults = catalog.defaultConfig as unknown as Record<string, unknown>;
        const current = n.data.config as unknown as Record<string, unknown>;
        for (const [key, value] of Object.entries(current)) {
          if (JSON.stringify(value) !== JSON.stringify(defaults[key])) {
            diff[key] = value;
          }
        }
        if (Object.keys(diff).length > 0) {
          exported.config = diff;
        }
      } else {
        exported.config = n.data.config;
      }
      return exported;
    });

    const exportedEdges = edges.map((e) => ({
      id: e.id,
      source: e.source,
      target: e.target,
    }));

    return JSON.stringify({ nodes: exportedNodes, edges: exportedEdges }, null, 2);
  },

  clearFitViewRequest: () => {
    set({ requestFitView: false });
  },

  triggerFitView: () => {
    set({ requestFitView: true });
  },
}));
