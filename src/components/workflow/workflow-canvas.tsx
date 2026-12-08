'use client';

import { useState, useCallback, useRef, useMemo, useEffect, DragEvent, type CSSProperties } from 'react';
import {
  ReactFlow,
  Controls,
  MiniMap,
  Panel,
  ViewportPortal,
  SelectionMode,
  MarkerType,
  type Node,
  type Edge,
  type ReactFlowInstance,
  type OnSelectionChangeParams,
  type FinalConnectionState,
  ConnectionLineType,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { useShallow } from 'zustand/react/shallow';
import { useWorkflowStore } from '@/lib/workflows/store';
import type { WorkflowNodeType, WorkflowNodeData } from '@/lib/workflows/types';
import { nodeTypes } from './nodes';
import { edgeTypes } from './edges';
import { WorkflowToolbar } from './workflow-toolbar';
import { NodeConfigPanel } from './node-config-panel';
import { useWorkflowContextMenu, WorkflowContextMenuOverlay } from './workflow-context-menu';
import { toast } from 'sonner';
import { Plus, X as XIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { AddNodePanel } from './add-node-panel';
import { NodeCommandPalette } from './node-command-palette';
import { WorkflowCursors } from './workflow-cursors';
import { WorkflowPresenceBanner } from './workflow-presence-banner';
import { useAuth } from '@/hooks/useAuth';
import { RouterPromptBar } from './router-panel/router-prompt-bar';
import { materializePlan } from '@/lib/router/materialize';
import { buildPostMaterializeReview, formatReviewMessage } from '@/lib/router/post-materialize-review';
import { recordPrecedent } from '@/lib/router/plan-precedents';
import { useWorkspace } from '@/context/workspace-context';
import { AgentChatPanel, AgentChatLauncher } from './agent-chat';
import { useAgentChatStore } from './agent-chat/use-agent-chat-store';
import {
  updatePresenceCursor,
  joinWorkflowChannel,
  leaveWorkflowChannel,
  type CursorPosition,
} from '@/lib/workflows/realtime';
import { NODE_TYPE_CATEGORY, NODE_CATALOG, DATA_TYPE_COLORS } from '@/lib/workflows/constants';

let _pasteCounter = 0;
function genPasteId(type: string): string {
  _pasteCounter += 1;
  return `${type}-${Date.now()}-p${_pasteCounter}`;
}

// Single-key node creation when the canvas is focused (no modifier keys)
const SINGLE_KEY_NODE_MAP: Record<string, WorkflowNodeType> = {
  t: 'text_note',
  i: 'image_generation',
  v: 'video_generation',
  a: 'audio_generation',
  l: 'llm',
  u: 'media',
};

const MINIMAP_CATEGORY_COLORS: Record<string, string> = {
  control: '#64748b',
  input: '#3b82f6',
  scraping: '#06b6d4',
  generation: '#8b5cf6',
  processing: '#f59e0b',
  output: '#10b981',
};

export function WorkflowCanvas() {
  const { workspaceId } = useWorkspace();
  const {
    nodes,
    edges,
    selectedNodeId,
    execution,
    isExecuting,
    requestFitView,
  } = useWorkflowStore(useShallow((s) => ({
    nodes: s.nodes,
    edges: s.edges,
    selectedNodeId: s.selectedNodeId,
    execution: s.execution,
    isExecuting: s.isExecuting,
    requestFitView: s.requestFitView,
  })));
  const onNodesChange = useWorkflowStore((s) => s.onNodesChange);
  const onEdgesChange = useWorkflowStore((s) => s.onEdgesChange);
  const onConnect = useWorkflowStore((s) => s.onConnect);
  const addNode = useWorkflowStore((s) => s.addNode);
  const selectNode = useWorkflowStore((s) => s.selectNode);
  const setSelectedNodeIds = useWorkflowStore((s) => s.setSelectedNodeIds);
  const clearFitViewRequest = useWorkflowStore((s) => s.clearFitViewRequest);
  const addNodesToPanel = useWorkflowStore((s) => s.addNodesToPanel);
  const removeNodesFromPanel = useWorkflowStore((s) => s.removeNodesFromPanel);
  const duplicateNodes = useWorkflowStore((s) => s.duplicateNodes);

  const reactFlowInstance = useRef<ReactFlowInstance<Node<WorkflowNodeData>> | null>(null);
  const contextMenu = useWorkflowContextMenu();
  const [isAddPanelOpen, setIsAddPanelOpen] = useState(false);

  // Quick node search palette ("/" or drag-edge-to-empty-space)
  const [isPaletteOpen, setIsPaletteOpen] = useState(false);
  // When opened from an unfinished connection drag: remember where to place
  // the node and which node/handle to wire it to.
  const [pendingConnection, setPendingConnection] = useState<{
    fromNodeId: string;
    fromHandleId: string | null;
    fromHandleType: 'source' | 'target';
    position: { x: number; y: number };
  } | null>(null);

  // Collaboration cursors + presence (populated by the realtime channel).
  // Cursors carry flow coordinates and render inside ViewportPortal, so React
  // Flow applies the live pan/zoom transform — no manual conversion needed.
  const [collaboratorCursors, setCollaboratorCursors] = useState<CursorPosition[]>([]);
  const lastCursorUpdate = useRef(0);

  const { user } = useAuth();
  const workflowId = useWorkflowStore((s) => s.workflowId);

  // Join the workflow's realtime channel for live presence + cursors.
  useEffect(() => {
    if (!workflowId || workflowId === 'new' || !user) return;
    const displayName =
      (user.user_metadata?.full_name as string | undefined) ||
      user.email?.split('@')[0] ||
      'Someone';
    joinWorkflowChannel(workflowId, user.id, displayName, {
      onPresenceSync: (cursors) => setCollaboratorCursors(cursors),
    });
    return () => {
      leaveWorkflowChannel();
      setCollaboratorCursors([]);
    };
  }, [workflowId, user]);

  // Throttled mouse move to broadcast cursor position
  const onMouseMove = useCallback((event: React.MouseEvent) => {
    const now = Date.now();
    if (now - lastCursorUpdate.current < 50) return; // Throttle to 20fps
    lastCursorUpdate.current = now;

    const instance = reactFlowInstance.current;
    if (!instance) return;

    const position = instance.screenToFlowPosition({
      x: event.clientX,
      y: event.clientY,
    });
    updatePresenceCursor(position.x, position.y, selectedNodeId);
  }, [selectedNodeId]);

  const handleAddNodeFromPanel = useCallback(
    (type: WorkflowNodeType) => {
      // Place node at center of current viewport
      if (reactFlowInstance.current) {
        const { x, y, zoom } = reactFlowInstance.current.getViewport();
        const container = document.querySelector('.react-flow');
        const w = container?.clientWidth || 800;
        const h = container?.clientHeight || 600;
        const position = reactFlowInstance.current.screenToFlowPosition({
          x: w / 2,
          y: h / 2,
        });
        addNode(type, position);
      } else {
        addNode(type, { x: 250, y: 250 });
      }
      toast.success(`Added node`);
    },
    [addNode],
  );

  const onInit = useCallback((instance: ReactFlowInstance<Node<WorkflowNodeData>>) => {
    reactFlowInstance.current = instance;
  }, []);

  // Palette selection — either complete a pending connection drag, or insert
  // at the viewport center.
  const handlePaletteSelect = useCallback(
    (type: WorkflowNodeType) => {
      const pending = pendingConnection;
      setPendingConnection(null);
      if (pending) {
        const nodeId = addNode(type, pending.position);
        if (pending.fromHandleType === 'source') {
          onConnect({
            source: pending.fromNodeId,
            sourceHandle: pending.fromHandleId,
            target: nodeId,
            targetHandle: null,
          });
        } else {
          onConnect({
            source: nodeId,
            sourceHandle: null,
            target: pending.fromNodeId,
            targetHandle: pending.fromHandleId,
          });
        }
        toast.success('Node added and connected');
      } else {
        handleAddNodeFromPanel(type);
      }
    },
    [addNode, onConnect, handleAddNodeFromPanel, pendingConnection],
  );

  const handlePaletteClose = useCallback(() => {
    setIsPaletteOpen(false);
    setPendingConnection(null);
  }, []);

  // Drag an edge into empty space → open the node palette at the drop point;
  // picking a node wires it up automatically.
  const onConnectEnd = useCallback(
    (event: MouseEvent | TouchEvent, connectionState: FinalConnectionState) => {
      if (connectionState.isValid || !connectionState.fromNode) return;
      const instance = reactFlowInstance.current;
      if (!instance) return;
      const { clientX, clientY } =
        'changedTouches' in event ? event.changedTouches[0] : event;
      setPendingConnection({
        fromNodeId: connectionState.fromNode.id,
        fromHandleId: connectionState.fromHandle?.id ?? null,
        fromHandleType: connectionState.fromHandle?.type ?? 'source',
        position: instance.screenToFlowPosition({ x: clientX, y: clientY }),
      });
      setIsPaletteOpen(true);
    },
    [],
  );

  // Clipboard buffer for copy/paste nodes
  const clipboardRef = useRef<{ nodeIds: string[]; nodes: Node<WorkflowNodeData>[]; edges: Edge[] } | null>(null);

  // Keyboard shortcuts: Escape, Cmd+C (copy), Cmd+V (paste), Cmd+D (duplicate)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't intercept if user is typing in an input/textarea
      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable) {
        return;
      }

      if (e.key === 'Escape' && isAddPanelOpen) {
        setIsAddPanelOpen(false);
        return;
      }

      const isMod = e.metaKey || e.ctrlKey;

      // "/" — open the quick node search palette
      if (!isMod && !e.altKey && e.key === '/') {
        e.preventDefault();
        setPendingConnection(null);
        setIsPaletteOpen(true);
        return;
      }

      // Single-key node creation : t/i/v/a/l/u
      if (!isMod && !e.altKey && !e.shiftKey) {
        const hotkey = SINGLE_KEY_NODE_MAP[e.key.toLowerCase()];
        if (hotkey) {
          e.preventDefault();
          handleAddNodeFromPanel(hotkey);
          return;
        }
      }

      // Arrow keys — nudge selected nodes (10px, Shift = 50px). Skip when the
      // event originates inside a node element so React Flow's built-in
      // keyboard handling doesn't double-move.
      if (e.key.startsWith('Arrow') && !isMod && !target.closest('.react-flow__node')) {
        const { selectedNodeIds: selIds, selectedNodeId: selId, nodes: allNodes } = useWorkflowStore.getState();
        const ids = new Set(selIds.length > 0 ? selIds : selId ? [selId] : []);
        if (ids.size > 0) {
          e.preventDefault();
          const step = e.shiftKey ? 50 : 10;
          const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
          const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
          useWorkflowStore.getState().pushHistory();
          useWorkflowStore.setState({
            nodes: allNodes.map((n) =>
              ids.has(n.id)
                ? { ...n, position: { x: n.position.x + dx, y: n.position.y + dy } }
                : n,
            ),
            isDirty: true,
          });
          return;
        }
      }

      // Cmd+D — Duplicate selected nodes in place
      if (isMod && e.key === 'd') {
        e.preventDefault();
        const { selectedNodeIds: selIds, selectedNodeId: selId } = useWorkflowStore.getState();
        const ids = selIds.length > 0 ? selIds : selId ? [selId] : [];
        if (ids.length > 0) {
          duplicateNodes(ids);
          toast.success(`Duplicated ${ids.length} node${ids.length > 1 ? 's' : ''}`);
        }
        return;
      }

      // Cmd+Shift+Z — Redo (check before Cmd+Z since both match)
      if (isMod && e.shiftKey && (e.key === 'z' || e.key === 'Z')) {
        e.preventDefault();
        const { redo, future } = useWorkflowStore.getState();
        if (future.length === 0) return;
        redo();
        return;
      }

      // Cmd+Z — Undo
      if (isMod && !e.shiftKey && (e.key === 'z' || e.key === 'Z')) {
        e.preventDefault();
        const { undo, past } = useWorkflowStore.getState();
        if (past.length === 0) return;
        undo();
        return;
      }

      // Cmd+C — Copy selected nodes to internal clipboard
      if (isMod && e.key === 'c') {
        const { selectedNodeIds: selIds, selectedNodeId: selId, nodes: allNodes, edges: allEdges } = useWorkflowStore.getState();
        const ids = selIds.length > 0 ? selIds : selId ? [selId] : [];
        if (ids.length === 0) return;

        // Expand to include panel children
        const expandedIds = new Set(ids);
        for (const id of ids) {
          const node = allNodes.find((n) => n.id === id);
          if (node?.data.type === 'panel') {
            allNodes.filter((n) => n.parentId === id).forEach((n) => expandedIds.add(n.id));
          }
        }

        const copiedNodes = allNodes.filter((n) => expandedIds.has(n.id));
        const copiedNodeIds = new Set(copiedNodes.map((n) => n.id));
        const copiedEdges = allEdges.filter(
          (edge) => copiedNodeIds.has(edge.source) && copiedNodeIds.has(edge.target),
        );

        clipboardRef.current = { nodeIds: ids, nodes: copiedNodes, edges: copiedEdges };
        toast.success(`Copied ${ids.length} node${ids.length > 1 ? 's' : ''}`);
        // Don't prevent default — allow text to still be copied
        return;
      }

      // Cmd+V — Paste nodes from internal clipboard (handled separately from text paste)
      if (isMod && e.key === 'v') {
        if (!clipboardRef.current || clipboardRef.current.nodes.length === 0) return;
        // Only paste nodes if we have copied nodes (not text from outside)
        e.preventDefault();

        // Make paste undoable
        useWorkflowStore.getState().pushHistory();

        const { nodes: copiedNodes, edges: copiedEdges } = clipboardRef.current;
        const { nodes: allNodes, edges: allEdges } = useWorkflowStore.getState();

        // Generate new IDs
        const idMap: Record<string, string> = {};
        copiedNodes.forEach((n) => {
          idMap[n.id] = genPasteId(n.data.type);
        });

        // Clone with offset
        const PASTE_OFFSET = 80;
        const newNodes: Node<WorkflowNodeData>[] = copiedNodes.map((n) => ({
          ...n,
          id: idMap[n.id],
          selected: false,
          position: {
            x: n.position.x + (n.parentId && idMap[n.parentId] ? 0 : PASTE_OFFSET),
            y: n.position.y + (n.parentId && idMap[n.parentId] ? 0 : PASTE_OFFSET),
          },
          parentId: n.parentId && idMap[n.parentId] ? idMap[n.parentId] : n.parentId,
          data: {
            ...n.data,
            config: structuredClone(n.data.config),
          },
        }));

        const newEdges: Edge[] = copiedEdges.map((edge) => ({
          ...edge,
          id: `${edge.id}-paste-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          source: idMap[edge.source],
          target: idMap[edge.target],
        }));

        const newNodeIds = copiedNodes.map((n) => idMap[n.id]);

        useWorkflowStore.setState({
          nodes: [...allNodes, ...newNodes],
          edges: [...allEdges, ...newEdges],
          selectedNodeIds: newNodeIds,
          isDirty: true,
        });

        toast.success(`Pasted ${clipboardRef.current.nodeIds.length} node${clipboardRef.current.nodeIds.length > 1 ? 's' : ''}`);
        return;
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isAddPanelOpen, duplicateNodes, handleAddNodeFromPanel]);

  // After importing a template/JSON, fit the view to show all nodes
  // Use multiple frames to ensure nodes have rendered at their new positions
  useEffect(() => {
    if (requestFitView && reactFlowInstance.current) {
      const instance = reactFlowInstance.current;
      // First fit after a short delay for initial render
      const t1 = setTimeout(() => instance.fitView({ padding: 0.15, duration: 300 }), 50);
      // Second fit after nodes have fully measured
      const t2 = setTimeout(() => instance.fitView({ padding: 0.15 }), 350);
      clearFitViewRequest();
      return () => { clearTimeout(t1); clearTimeout(t2); };
    }
  }, [requestFitView, clearFitViewRequest]);

  const onNodeClick = useCallback(
    (_: React.MouseEvent, node: { id: string }) => {
      selectNode(node.id);
    },
    [selectNode],
  );

  const onPaneClick = useCallback(() => {
    selectNode(null);
    setSelectedNodeIds([]);
    contextMenu.close();
  }, [selectNode, setSelectedNodeIds, contextMenu]);

  const onSelectionChange = useCallback(
    ({ nodes: selectedNodes }: OnSelectionChangeParams) => {
      setSelectedNodeIds(selectedNodes.map((n) => n.id));
    },
    [setSelectedNodeIds],
  );

  // Track which panel is being hovered over during node drag (for visual highlight)
  const [hoveredPanelId, setHoveredPanelId] = useState<string | null>(null);

  // Push history snapshot at drag start so one drag = one undo step
  const onNodeDragStart = useCallback(() => {
    useWorkflowStore.getState().pushHistory();
  }, []);

  // Detect when a node is dragged over a panel (visual highlight)
  const onNodeDrag = useCallback(
    (_event: React.MouseEvent, node: Node<WorkflowNodeData>) => {
      // Don't process panels or nodes already inside a panel
      if (node.data.type === 'panel' || node.parentId) {
        if (hoveredPanelId) setHoveredPanelId(null);
        return;
      }

      const panelNodes = nodes.filter((n) => n.data.type === 'panel' && n.id !== node.id);

      for (const panel of panelNodes) {
        const pw = (panel.style?.width as number) || (panel.measured?.width) || 500;
        const ph = (panel.style?.height as number) || (panel.measured?.height) || 400;

        if (
          node.position.x >= panel.position.x &&
          node.position.x <= panel.position.x + pw &&
          node.position.y >= panel.position.y &&
          node.position.y <= panel.position.y + ph
        ) {
          if (hoveredPanelId !== panel.id) setHoveredPanelId(panel.id);
          return;
        }
      }

      if (hoveredPanelId) setHoveredPanelId(null);
    },
    [nodes, hoveredPanelId],
  );

  // When a node drag ends, check if it was dropped inside a panel → auto-parent
  const onNodeDragStop = useCallback(
    (_event: React.MouseEvent, node: Node<WorkflowNodeData>) => {
      setHoveredPanelId(null);

      // Don't process panels themselves or nodes already in a panel
      if (node.data.type === 'panel' || node.parentId) return;

      const panelNodes = nodes.filter((n) => n.data.type === 'panel' && n.id !== node.id);

      for (const panel of panelNodes) {
        const pw = (panel.style?.width as number) || (panel.measured?.width) || 500;
        const ph = (panel.style?.height as number) || (panel.measured?.height) || 400;

        if (
          node.position.x >= panel.position.x &&
          node.position.x <= panel.position.x + pw &&
          node.position.y >= panel.position.y &&
          node.position.y <= panel.position.y + ph
        ) {
          // Skip history push — drag-start already captured the pre-drag state,
          // so drag+drop-into-panel collapses into a single undo step.
          addNodesToPanel(panel.id, [node.id], { skipHistory: true });
          const panelName = (panel.data.config as { name?: string }).name || 'Group';
          toast.success(`Added to "${panelName}"`);
          return;
        }
      }
    },
    [nodes, addNodesToPanel],
  );

  const onDragOver = useCallback((event?: DragEvent) => {
    if (!event) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
  }, []);

  const updateNodeConfig = useWorkflowStore((s) => s.updateNodeConfig);

  const onDrop = useCallback(
    (event?: DragEvent) => {
      if (!event) return;
      event.preventDefault();

      // Check if this is a toolbar drag
      const type = event.dataTransfer.getData('application/workflow-node') as WorkflowNodeType;
      if (type && reactFlowInstance.current) {
        const position = reactFlowInstance.current.screenToFlowPosition({
          x: event.clientX,
          y: event.clientY,
        });
        addNode(type, position);
        return;
      }

      // Check for dropped files
      if (event.dataTransfer.files && event.dataTransfer.files.length > 0 && reactFlowInstance.current) {
        const file = event.dataTransfer.files[0];
        const position = reactFlowInstance.current.screenToFlowPosition({
          x: event.clientX,
          y: event.clientY,
        });

        // Media files → Media node
        if (file.type.startsWith('image/') || file.type.startsWith('video/') || file.type.startsWith('audio/')) {
          const nodeId = addNode('media', position);

          // Read file as data URL and add to media items
          const reader = new FileReader();
          reader.onload = () => {
            const dataUrl = reader.result as string;
            const mediaType = file.type.startsWith('image/') ? 'image' : file.type.startsWith('video/') ? 'video' : 'audio';
            updateNodeConfig(nodeId, {
              mediaItems: [{
                id: `media-${Date.now()}`,
                url: dataUrl,
                name: file.name,
                type: mediaType,
                dataUrl,
              }],
            });
          };
          reader.readAsDataURL(file);
          toast.success(`Created Media node from ${file.name}`);
          return;
        }

        // Document files → File node (auto-extract text)
        const docExts = ['pdf', 'txt', 'md', 'csv', 'docx'];
        const docMimes = [
          'application/pdf',
          'text/plain',
          'text/markdown',
          'text/csv',
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        ];
        const ext = file.name.split('.').pop()?.toLowerCase() || '';
        if (docExts.includes(ext) || docMimes.includes(file.type)) {
          const nodeId = addNode('file', position);

          // Auto-extract text by reading the file
          const fileType = ext as 'pdf' | 'txt' | 'md' | 'csv' | 'docx' || 'auto';
          updateNodeConfig(nodeId, {
            fileName: file.name,
            fileType,
            fileSize: file.size,
            isExtracting: true,
          });

          // For plain text files, extract directly
          if (['txt', 'md', 'csv'].includes(ext) || file.type === 'text/plain' || file.type === 'text/markdown' || file.type === 'text/csv') {
            file.text().then((text) => {
              updateNodeConfig(nodeId, {
                extractedText: text,
                isExtracting: false,
              });
            });
          } else {
            // For PDF/DOCX, send to server
            const formData = new FormData();
            formData.append('file', file);
            formData.append('fileName', file.name);
            fetch('/api/workflows/file-extract', {
              method: 'POST',
              body: formData,
            }).then(async (res) => {
              if (res.ok) {
                const result = await res.json();
                updateNodeConfig(nodeId, {
                  extractedText: result.text || '',
                  fileUrl: result.fileUrl || '',
                  isExtracting: false,
                });
              } else {
                updateNodeConfig(nodeId, { isExtracting: false });
                toast.error('Failed to extract text from file');
              }
            }).catch(() => {
              updateNodeConfig(nodeId, { isExtracting: false });
              toast.error('Failed to extract text from file');
            });
          }

          toast.success(`Created File node from ${file.name}`);
          return;
        }
      }
    },
    [addNode, updateNodeConfig],
  );

  // Paste-to-create: paste URL → Content Reference node, paste text → Text Note
  // (Only fires when clipboard does NOT have copied nodes — Cmd+V node paste is handled in keydown)
  useEffect(() => {
    const handlePaste = (event: ClipboardEvent) => {
      // Don't intercept if user is typing in an input/textarea
      const target = event.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable) {
        return;
      }

      // If we have copied nodes in the internal clipboard, Cmd+V is handled by keydown
      if (clipboardRef.current && clipboardRef.current.nodes.length > 0) return;

      const text = event.clipboardData?.getData('text/plain')?.trim();
      if (!text || !reactFlowInstance.current) return;

      // Get center of viewport for node placement
      const containerBounds = (reactFlowInstance.current as unknown as { viewportRef?: { current?: { getBoundingClientRect: () => DOMRect } } })?.viewportRef?.current?.getBoundingClientRect();
      const centerX = containerBounds ? containerBounds.width / 2 : 400;
      const centerY = containerBounds ? containerBounds.height / 2 : 300;
      const position = reactFlowInstance.current.screenToFlowPosition({
        x: centerX,
        y: centerY,
      });

      // Check if it's a URL
      const isUrl = /^https?:\/\//i.test(text);

      if (isUrl) {
        const nodeId = addNode('content_reference', position);
        updateNodeConfig(nodeId, { url: text, platform: 'auto' });
        toast.success('Created Content Reference from URL');
        event.preventDefault();
      } else if (text.length > 0) {
        // Plain text → create a text note node
        const nodeId = addNode('text_note', position);
        updateNodeConfig(nodeId, { content: text });
        toast.success('Created Text Note from clipboard');
        event.preventDefault();
      }
    };

    document.addEventListener('paste', handlePaste);
    return () => document.removeEventListener('paste', handlePaste);
  }, [addNode, updateNodeConfig]);

  // Handle right-click context menu on pane (empty area)
  const onPaneContextMenu = useCallback(
    (event: MouseEvent | React.MouseEvent) => {
      event.preventDefault();
      contextMenu.open(event.clientX, event.clientY);
    },
    [contextMenu],
  );

  // Handle right-click context menu on nodes
  // Get current selectedNodeIds from store for context menu decisions
  const selectedNodeIds = useWorkflowStore((s) => s.selectedNodeIds);

  const onNodeContextMenu = useCallback(
    (event: React.MouseEvent, node: Node<WorkflowNodeData>) => {
      event.preventDefault();
      // If the node isn't already selected, select just this node
      // Otherwise, keep the current selection (for multi-node context menu)
      if (!selectedNodeIds.includes(node.id)) {
        setSelectedNodeIds([node.id]);
      }
      contextMenu.open(event.clientX, event.clientY);
    },
    [contextMenu, setSelectedNodeIds, selectedNodeIds],
  );

  // Compute dynamic edge styles based on execution state
  const styledEdges = useMemo((): Edge[] => {
    if (!execution && !isExecuting) return edges;

    const nodeStates = execution?.nodeStates || {};

    return edges.map((edge) => {
      const sourceState = nodeStates[edge.source]?.status;
      const targetState = nodeStates[edge.target]?.status;

      // Edge is "running" or "polling" when source is completed and target is actively working
      if (sourceState === 'completed' && (targetState === 'running' || targetState === 'polling')) {
        return {
          ...edge,
          type: 'animated',
          markerEnd: { type: MarkerType.ArrowClosed, color: '#22c55e', width: 16, height: 16 },
          style: {
            stroke: '#22c55e',
            strokeWidth: 2,
            strokeDasharray: '6 3',
          },
        };
      }

      // Edge is "completed" when both source and target are completed
      if (sourceState === 'completed' && targetState === 'completed') {
        return {
          ...edge,
          type: 'animated',
          markerEnd: { type: MarkerType.ArrowClosed, color: '#22c55e', width: 16, height: 16 },
          style: {
            stroke: '#22c55e',
            strokeWidth: 2,
          },
        };
      }

      // Edge is "failed" when target failed
      if (targetState === 'failed') {
        return {
          ...edge,
          type: 'animated',
          markerEnd: { type: MarkerType.ArrowClosed, color: '#ef4444', width: 16, height: 16 },
          style: {
            stroke: '#ef4444',
            strokeWidth: 2,
          },
        };
      }

      // Default — color by source node's output data type
      const sourceNode = nodes.find((n) => n.id === edge.source);
      const sourceType = sourceNode?.data?.type;
      const catalogEntry = sourceType ? NODE_CATALOG.find((n) => n.type === sourceType) : undefined;
      const outputType = catalogEntry?.outputType || 'any';
      const edgeColor = DATA_TYPE_COLORS[outputType] || DATA_TYPE_COLORS.any;
      return {
        ...edge,
        style: { stroke: edgeColor, strokeWidth: 2, strokeOpacity: 1 },
        markerEnd: { type: MarkerType.ArrowClosed, color: edgeColor, width: 14, height: 14 },
      };
    });
  }, [edges, execution, isExecuting, nodes]);

  // Apply visual highlight to panel being hovered during node drag
  const highlightedNodes = useMemo(() => {
    if (!hoveredPanelId) return nodes;
    return nodes.map((n) => {
      if (n.id === hoveredPanelId) {
        return {
          ...n,
          style: {
            ...n.style,
            outline: '2px dashed #C15F3C',
            outlineOffset: '2px',
            transition: 'outline 0.15s ease',
          } as CSSProperties,
        };
      }
      return n;
    });
  }, [nodes, hoveredPanelId]);

  // Determine if we should show the config panel
  // Don't show config panel for chat nodes (inline chat UI) or LLM nodes (inline config)
  const selectedNode = nodes.find((n) => n.id === selectedNodeId);
  const showConfigPanel = selectedNodeId
    && selectedNode?.data.type !== 'chat'
    && selectedNode?.data.type !== 'llm';

  return (
    <div className="h-full w-full relative" onMouseMove={onMouseMove}>
      <ReactFlow
        nodes={highlightedNodes}
        edges={styledEdges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        onConnectEnd={onConnectEnd}
        onInit={onInit}
        onNodeClick={onNodeClick}
        onPaneClick={onPaneClick}
        onSelectionChange={onSelectionChange}
        onNodeDragStart={onNodeDragStart}
        onNodeDrag={onNodeDrag}
        onNodeDragStop={onNodeDragStop}
        onDragOver={onDragOver}
        onDrop={onDrop}
        onPaneContextMenu={onPaneContextMenu}
        onNodeContextMenu={onNodeContextMenu}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        connectionLineType={ConnectionLineType.Bezier}
        connectionLineStyle={{ stroke: '#C15F3C', strokeWidth: 2 }}
        defaultEdgeOptions={{
          type: 'animated',
          animated: false,
          markerEnd: { type: MarkerType.ArrowClosed, color: '#6b7280', width: 14, height: 14 },
          style: { stroke: '#6b7280', strokeWidth: 2 },
        }}
        selectionMode={SelectionMode.Partial}
        panOnScroll
        panOnScrollSpeed={1.5}
        panOnDrag
        zoomOnScroll
        zoomOnPinch
        zoomOnDoubleClick={false}
        selectionOnDrag={false}
        selectionKeyCode="Shift"
        multiSelectionKeyCode={['Shift', 'Meta']}
        fitView
        fitViewOptions={{ padding: 0.2, maxZoom: 1.5 }}
        minZoom={0.1}
        maxZoom={4}
        deleteKeyCode={['Backspace', 'Delete']}
        proOptions={{ hideAttribution: true }}
        style={{ backgroundColor: '#0f0f0f' }}
        className="!bg-[#0f0f0f]"
      >
        <Controls
          showInteractive={false}
          className="!bg-[#1e1e1e] !border-[#333] !shadow-md !rounded-xl [&>button]:!bg-[#1e1e1e] [&>button]:!border-[#333] [&>button]:!text-[#888] [&>button:hover]:!bg-[#2a2a2a] [&>button:hover]:!text-white"
          position="bottom-left"
        />
        <MiniMap
          className="!bg-[#1a1a1a] !border-[#333] !rounded-xl"
          pannable
          zoomable
          nodeColor={(node) => {
            const nodeType = (node.data as WorkflowNodeData)?.type;
            const cat = nodeType ? NODE_TYPE_CATEGORY[nodeType] : undefined;
            return cat ? (MINIMAP_CATEGORY_COLORS[cat] || '#9ca3af') : '#9ca3af';
          }}
          maskColor="rgba(10, 10, 12, 0.9)"
          position="bottom-right"
        />
        <Panel position="top-left">
          <WorkflowToolbar position="top" />
        </Panel>
        <Panel position="bottom-center">
          <WorkflowToolbar position="bottom" />
        </Panel>
        {collaboratorCursors.length > 0 && (
          <>
            <Panel position="top-right">
              <WorkflowPresenceBanner collaborators={collaboratorCursors} />
            </Panel>
            {/* Cursors live in flow space — React Flow transforms them on pan/zoom */}
            <ViewportPortal>
              <WorkflowCursors cursors={collaboratorCursors} />
            </ViewportPortal>
          </>
        )}

        {/* Empty-state: Router prompt bar floats in the middle when canvas is empty */}
        {nodes.length === 0 && (
          <Panel position="top-center" style={{ top: '25%', width: 'calc(100% - 32px)', pointerEvents: 'auto' }}>
            <div className="flex flex-col items-center gap-3">
              <div className="text-center">
                <h2 className="text-[22px] font-semibold text-white tracking-tight">
                  Start with a brief
                </h2>
                <p className="text-[12px] text-[#777] mt-1">
                  Describe what you want, drop an image, or drag a node from the toolbar below
                </p>
              </div>
              <RouterPromptBar
                onMaterialize={(plan, submittedBrief) => {
                  const result = materializePlan(plan);
                  if (!result.ok) return;
                  // Record precedent BEFORE the post-materialize review runs —
                  // each successful materialization compounds the local
                  // precedent store for future briefs.
                  try {
                    if (workspaceId) recordPrecedent(workspaceId, submittedBrief, plan);
                  } catch (err) {
                    console.warn('[plan precedent] non-fatal', err);
                  }
                  // Edit-by-chat: derive plan-aware tweaks and seed the
                  // canvas agent so the user gets a concrete review prompt
                  // instead of an empty canvas + silence.
                  try {
                    const review = buildPostMaterializeReview(plan);
                    const store = useAgentChatStore.getState();
                    store.appendMessage({
                      role: 'assistant',
                      content: formatReviewMessage(review),
                    });
                    store.open();
                    if (review.warnings.length > 0) {
                      toast.warning(
                        `Plan landed with ${review.warnings.length} thing${review.warnings.length === 1 ? '' : 's'} to review`,
                        { description: 'Check the agent panel — I\'ve flagged the specifics.' },
                      );
                    } else {
                      toast.success('Plan materialized — agent panel has next-step suggestions.');
                    }
                  } catch (err) {
                    console.warn('[post-materialize review] non-fatal', err);
                  }
                }}
                workspaceId={workspaceId ?? null}
              />
            </div>
          </Panel>
        )}
      </ReactFlow>

      {/* Context Menu Overlay */}
      <WorkflowContextMenuOverlay
        isOpen={contextMenu.isOpen}
        position={contextMenu.position}
        hasSingleSelected={contextMenu.hasSingleSelected}
        hasMultipleSelected={contextMenu.hasMultipleSelected}
        hasNonPanelSelected={contextMenu.hasNonPanelSelected}
        selectedPanel={contextMenu.selectedPanel}
        nodesInPanels={contextMenu.nodesInPanels}
        selectedNodes={contextMenu.selectedNodes}
        handleCreatePanel={contextMenu.handleCreatePanel}
        handleDuplicatePanel={contextMenu.handleDuplicatePanel}
        handleOrganizePanel={contextMenu.handleOrganizePanel}
        handleDeletePanelKeepNodes={contextMenu.handleDeletePanelKeepNodes}
        handleDeletePanelWithContents={contextMenu.handleDeletePanelWithContents}
        handleRemoveFromPanel={contextMenu.handleRemoveFromPanel}
        handleDuplicateNodes={contextMenu.handleDuplicateNodes}
        handleDeleteSelectedNodes={contextMenu.handleDeleteSelectedNodes}
      />

      {showConfigPanel && <NodeConfigPanel />}

      {/* Add Node Side Panel */}
      <AddNodePanel
        isOpen={isAddPanelOpen}
        onClose={() => setIsAddPanelOpen(false)}
        onAddNode={handleAddNodeFromPanel}
      />

      {/* Quick node search — "/" or drag-edge-to-empty-space */}
      <NodeCommandPalette
        open={isPaletteOpen}
        onClose={handlePaletteClose}
        onSelect={handlePaletteSelect}
        hint={pendingConnection ? 'Will connect to the node you dragged from' : undefined}
      />

      {/* Floating agent chat — Phase 1 shell, ⌘K to toggle */}
      <AgentChatLauncher />
      <AgentChatPanel />
    </div>
  );
}
