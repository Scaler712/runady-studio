'use client';

import { useCallback, useState, useEffect } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useWorkflowStore } from '@/lib/workflows/store';
import { Group, Copy, Trash2, Ungroup, LayoutGrid } from 'lucide-react';

interface ContextMenuPosition {
  x: number;
  y: number;
}

export function useWorkflowContextMenu() {
  const [position, setPosition] = useState<ContextMenuPosition | null>(null);
  const [isOpen, setIsOpen] = useState(false);

  const { nodes, selectedNodeIds } = useWorkflowStore(useShallow((s) => ({
    nodes: s.nodes,
    selectedNodeIds: s.selectedNodeIds,
  })));
  const createPanel = useWorkflowStore((s) => s.createPanel);
  const duplicatePanel = useWorkflowStore((s) => s.duplicatePanel);
  const duplicateNodes = useWorkflowStore((s) => s.duplicateNodes);
  const deletePanel = useWorkflowStore((s) => s.deletePanel);
  const deleteNode = useWorkflowStore((s) => s.deleteNode);
  const removeNodesFromPanel = useWorkflowStore((s) => s.removeNodesFromPanel);
  const organizePanelNodes = useWorkflowStore((s) => s.organizePanelNodes);

  const selectedNodes = nodes.filter((n) => selectedNodeIds.includes(n.id));
  const hasSingleSelected = selectedNodes.length === 1;
  const hasMultipleSelected = selectedNodes.length > 1;
  const hasNonPanelSelected = selectedNodes.some((n) => n.data.type !== 'panel');

  // Check if exactly one panel is selected
  const selectedPanel = selectedNodes.length === 1 && selectedNodes[0].data.type === 'panel'
    ? selectedNodes[0]
    : null;

  // Check if any selected nodes are inside a panel
  const nodesInPanels = selectedNodes.filter((n) => n.parentId);

  const open = useCallback((x: number, y: number) => {
    setPosition({ x, y });
    setIsOpen(true);
  }, []);

  const close = useCallback(() => {
    setIsOpen(false);
    setPosition(null);
  }, []);

  // Close on click outside or escape
  useEffect(() => {
    if (!isOpen) return;

    const handleClick = () => close();
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };

    // Delay to prevent immediate close
    const timer = setTimeout(() => {
      document.addEventListener('click', handleClick);
      document.addEventListener('keydown', handleKeyDown);
    }, 0);

    return () => {
      clearTimeout(timer);
      document.removeEventListener('click', handleClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, close]);

  const handleCreatePanel = useCallback(() => {
    if (selectedNodes.length === 0) return;
    const nodeIds = selectedNodes
      .filter((n) => n.data.type !== 'panel')
      .map((n) => n.id);
    if (nodeIds.length > 0) {
      createPanel('New Panel', nodeIds);
    }
    close();
  }, [selectedNodes, createPanel, close]);

  const handleDuplicatePanel = useCallback(() => {
    if (selectedPanel) {
      duplicatePanel(selectedPanel.id);
    }
    close();
  }, [selectedPanel, duplicatePanel, close]);

  const handleOrganizePanel = useCallback(() => {
    if (selectedPanel) {
      organizePanelNodes(selectedPanel.id);
    }
    close();
  }, [selectedPanel, organizePanelNodes, close]);

  const handleDeletePanelKeepNodes = useCallback(() => {
    if (selectedPanel) {
      deletePanel(selectedPanel.id, false);
    }
    close();
  }, [selectedPanel, deletePanel, close]);

  const handleDeletePanelWithContents = useCallback(() => {
    if (selectedPanel) {
      deletePanel(selectedPanel.id, true);
    }
    close();
  }, [selectedPanel, deletePanel, close]);

  const handleRemoveFromPanel = useCallback(() => {
    const nodeIds = nodesInPanels.map((n) => n.id);
    if (nodeIds.length > 0) {
      removeNodesFromPanel(nodeIds);
    }
    close();
  }, [nodesInPanels, removeNodesFromPanel, close]);

  const handleDuplicateNodes = useCallback(() => {
    const nodeIds = selectedNodes.map((n) => n.id);
    if (nodeIds.length > 0) {
      duplicateNodes(nodeIds);
    }
    close();
  }, [selectedNodes, duplicateNodes, close]);

  const handleDeleteSelectedNodes = useCallback(() => {
    for (const node of selectedNodes) {
      deleteNode(node.id);
    }
    close();
  }, [selectedNodes, deleteNode, close]);

  // Has options if: multiple non-panels selected, a panel is selected, nodes in panels, or any nodes selected
  const hasOptions = (hasMultipleSelected && hasNonPanelSelected)
    || selectedPanel !== null
    || (nodesInPanels.length > 0 && !selectedPanel)
    || selectedNodes.length > 0;

  return {
    isOpen,
    position,
    open,
    close,
    hasOptions,
    hasSingleSelected,
    hasMultipleSelected,
    hasNonPanelSelected,
    selectedPanel,
    nodesInPanels,
    selectedNodes,
    handleCreatePanel,
    handleDuplicatePanel,
    handleOrganizePanel,
    handleDeletePanelKeepNodes,
    handleDeletePanelWithContents,
    handleRemoveFromPanel,
    handleDuplicateNodes,
    handleDeleteSelectedNodes,
  };
}

interface WorkflowContextMenuProps {
  isOpen: boolean;
  position: ContextMenuPosition | null;
  hasSingleSelected: boolean;
  hasMultipleSelected: boolean;
  hasNonPanelSelected: boolean;
  selectedPanel: ReturnType<typeof useWorkflowContextMenu>['selectedPanel'];
  nodesInPanels: ReturnType<typeof useWorkflowContextMenu>['nodesInPanels'];
  selectedNodes: ReturnType<typeof useWorkflowContextMenu>['selectedNodes'];
  handleCreatePanel: () => void;
  handleDuplicatePanel: () => void;
  handleOrganizePanel: () => void;
  handleDeletePanelKeepNodes: () => void;
  handleDeletePanelWithContents: () => void;
  handleRemoveFromPanel: () => void;
  handleDuplicateNodes: () => void;
  handleDeleteSelectedNodes: () => void;
}

export function WorkflowContextMenuOverlay({
  isOpen,
  position,
  hasSingleSelected,
  hasMultipleSelected,
  hasNonPanelSelected,
  selectedPanel,
  nodesInPanels,
  selectedNodes,
  handleCreatePanel,
  handleDuplicatePanel,
  handleOrganizePanel,
  handleDeletePanelKeepNodes,
  handleDeletePanelWithContents,
  handleRemoveFromPanel,
  handleDuplicateNodes,
  handleDeleteSelectedNodes,
}: WorkflowContextMenuProps) {
  if (!isOpen || !position) return null;

  const hasAnySelected = selectedNodes.length > 0;
  const hasOptions = (hasMultipleSelected && hasNonPanelSelected)
    || selectedPanel !== null
    || (nodesInPanels.length > 0 && !selectedPanel)
    || hasAnySelected;

  return (
    <div
      className="fixed z-[100] min-w-[200px] rounded-md border border-[#333] bg-[#1a1a1a] shadow-lg py-1"
      style={{ left: position.x, top: position.y }}
      onClick={(e) => e.stopPropagation()}
    >
      {/* Create Panel from Selection */}
      {hasMultipleSelected && hasNonPanelSelected && (
        <>
          <button
            onClick={handleCreatePanel}
            className="flex w-full items-center gap-2 px-3 py-2 text-sm hover:bg-white/[0.08]"
          >
            <Group className="h-4 w-4" />
            Create Panel from Selection
          </button>
        </>
      )}

      {/* Panel-specific actions */}
      {selectedPanel && (
        <>
          <button
            onClick={handleDuplicatePanel}
            className="flex w-full items-center gap-2 px-3 py-2 text-sm hover:bg-white/[0.08]"
          >
            <Copy className="h-4 w-4" />
            Duplicate Panel
          </button>
          <button
            onClick={handleOrganizePanel}
            className="flex w-full items-center gap-2 px-3 py-2 text-sm hover:bg-white/[0.08]"
          >
            <LayoutGrid className="h-4 w-4" />
            Organize Nodes
          </button>
          <button
            onClick={handleDeletePanelKeepNodes}
            className="flex w-full items-center gap-2 px-3 py-2 text-sm hover:bg-white/[0.08]"
          >
            <Ungroup className="h-4 w-4" />
            Ungroup (Keep Nodes)
          </button>
          <button
            onClick={handleDeletePanelWithContents}
            className="flex w-full items-center gap-2 px-3 py-2 text-sm text-red-600 hover:bg-red-50"
          >
            <Trash2 className="h-4 w-4" />
            Delete Panel & Contents
          </button>
        </>
      )}

      {/* Remove from panel */}
      {nodesInPanels.length > 0 && !selectedPanel && (
        <>
          <button
            onClick={handleRemoveFromPanel}
            className="flex w-full items-center gap-2 px-3 py-2 text-sm hover:bg-white/[0.08]"
          >
            <Ungroup className="h-4 w-4" />
            Remove from Panel
          </button>
        </>
      )}

      {/* Duplicate selected nodes (for non-panel nodes) */}
      {hasAnySelected && !selectedPanel && (
        <>
          {(hasMultipleSelected || nodesInPanels.length > 0) && <div className="my-1 h-px bg-gray-200" />}
          <button
            onClick={handleDuplicateNodes}
            className="flex w-full items-center gap-2 px-3 py-2 text-sm hover:bg-white/[0.08]"
          >
            <Copy className="h-4 w-4" />
            {hasMultipleSelected ? 'Duplicate Selected' : 'Duplicate'}
            <span className="ml-auto text-[10px] text-gray-400">{navigator.platform?.includes('Mac') ? '\u2318D' : 'Ctrl+D'}</span>
          </button>
        </>
      )}

      {/* Delete selected nodes (for non-panel nodes) */}
      {hasAnySelected && !selectedPanel && (
        <>
          <button
            onClick={handleDeleteSelectedNodes}
            className="flex w-full items-center gap-2 px-3 py-2 text-sm text-red-600 hover:bg-red-50"
          >
            <Trash2 className="h-4 w-4" />
            {hasMultipleSelected ? 'Delete Selected Nodes' : 'Delete Node'}
          </button>
        </>
      )}

      {/* No selection message */}
      {!hasOptions && (
        <div className="px-3 py-2 text-sm text-gray-400">
          Select nodes to see options
        </div>
      )}
    </div>
  );
}
