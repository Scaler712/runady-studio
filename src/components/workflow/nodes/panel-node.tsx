'use client';

import { memo, useState } from 'react';
import { type Node, type NodeProps, NodeResizer, Handle, Position } from '@xyflow/react';
import { ChevronDown, ChevronRight, Copy, Trash2, Play, Loader2, LayoutGrid } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useShallow } from 'zustand/react/shallow';
import { useWorkflowStore } from '@/lib/workflows/store';
import { executeWorkflow } from '@/lib/workflows/executor';
import type { WorkflowNodeData, PanelNodeConfig, PanelColor } from '@/lib/workflows/types';
import { PANEL_COLORS } from '@/lib/workflows/constants';
import { useAuth } from '@/hooks/useAuth';
import { toast } from 'sonner';
import { HANDLE_CLASS, HANDLE_STYLE, getHandleColorStyle } from './handle-styles';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

const COLOR_OPTIONS: { value: PanelColor; label: string; dot: string }[] = [
  { value: 'blue', label: 'Blue', dot: 'bg-blue-400' },
  { value: 'purple', label: 'Purple', dot: 'bg-purple-400' },
  { value: 'green', label: 'Green', dot: 'bg-green-400' },
  { value: 'orange', label: 'Orange', dot: 'bg-orange-400' },
  { value: 'gray', label: 'Gray', dot: 'bg-[#9CA3AF]' },
];

function PanelNodeComponent({ id, data, selected }: NodeProps<Node<WorkflowNodeData>>) {
  const { user } = useAuth();
  const { nodes, edges, workflowName } = useWorkflowStore(useShallow((s) => ({
    nodes: s.nodes,
    edges: s.edges,
    workflowName: s.workflowName,
  })));
  const togglePanelCollapse = useWorkflowStore((s) => s.togglePanelCollapse);
  const updatePanelConfig = useWorkflowStore((s) => s.updatePanelConfig);
  const duplicatePanel = useWorkflowStore((s) => s.duplicatePanel);
  const deletePanel = useWorkflowStore((s) => s.deletePanel);
  const getPanelNodes = useWorkflowStore((s) => s.getPanelNodes);
  const organizePanelNodes = useWorkflowStore((s) => s.organizePanelNodes);

  const [isRunning, setIsRunning] = useState(false);

  const config = data.config as PanelNodeConfig;
  const childNodes = getPanelNodes(id);
  const childCount = childNodes.length;
  const isCollapsed = config.isCollapsed;
  const colors = PANEL_COLORS[config.color] || PANEL_COLORS.blue;

  const handleRunPanel = async (e: React.MouseEvent) => {
    e.stopPropagation();

    if (childCount === 0) {
      toast.error('No nodes in this panel to execute');
      return;
    }

    setIsRunning(true);
    toast.info(`Running panel "${config.name}"...`);

    // Initialize execution state for panel children
    const initNodeStates: Record<string, { nodeId: string; status: string }> = {};
    for (const n of childNodes) {
      initNodeStates[n.id] = { nodeId: n.id, status: 'pending' };
    }
    useWorkflowStore.setState({
      isExecuting: true,
      execution: {
        id: `exec-panel-${Date.now()}`,
        workflowId: '',
        userId: '',
        status: 'running',
        nodeStates: initNodeStates as any,
        iteration: 1,
        startedAt: new Date().toISOString(),
      },
    });

    try {
      const result = await executeWorkflow(nodes, edges, (nodeId, status, output, error) => {
        const currentExecution = useWorkflowStore.getState().execution;
        if (currentExecution) {
          const updatedStates = { ...currentExecution.nodeStates };
          updatedStates[nodeId] = {
            nodeId,
            status,
            ...(output && { output }),
            ...(error && { error }),
          };
          useWorkflowStore.setState({
            execution: { ...currentExecution, nodeStates: updatedStates },
          });
        }

        if (status === 'running') {
          toast.loading(`Running: ${nodes.find((n) => n.id === nodeId)?.data.label}...`, { id: nodeId });
        } else if (status === 'polling') {
          toast.loading(`Waiting: ${nodes.find((n) => n.id === nodeId)?.data.label}...`, { id: nodeId });
        } else if (status === 'completed') {
          toast.success(`Done: ${nodes.find((n) => n.id === nodeId)?.data.label}`, { id: nodeId });
        } else if (status === 'failed') {
          toast.error(`Failed: ${nodes.find((n) => n.id === nodeId)?.data.label}: ${error}`, { id: nodeId });
        }
      }, { panelId: id, workflowName, userId: user?.id });

      useWorkflowStore.setState({ isExecuting: false, execution: result });

      if (result.status === 'completed') {
        toast.success(`Panel "${config.name}" completed!`);
      } else if (result.status === 'failed') {
        toast.error(`Panel "${config.name}" failed: ${result.error}`);
      }
    } catch (err) {
      useWorkflowStore.setState({ isExecuting: false });
      toast.error(`Panel error: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setIsRunning(false);
    }
  };

  return (
    <>
      <NodeResizer
        minWidth={200}
        minHeight={isCollapsed ? 44 : 150}
        isVisible={selected}
        lineClassName="!border-pink-500/40"
        handleClassName="!w-3 !h-3 !bg-pink-500 !border-white !rounded-full"
      />
      <div
        className={cn(
          'rounded-lg border transition-all h-full',
          colors.bg,
          selected ? colors.borderSelected : colors.border,
        )}
      >
        {/* Panel header — clean minimal style */}
        <div className="flex items-center justify-between px-3 py-2 bg-black/20 rounded-t-lg border-b border-white/5">
          <div className="flex items-center gap-2 min-w-0">
            <button
              onClick={(e) => {
                e.stopPropagation();
                togglePanelCollapse(id);
              }}
              className="text-[#888] hover:text-[#ccc] p-0.5"
            >
              {isCollapsed ? (
                <ChevronRight className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </button>
            <span className="font-medium text-sm text-[#ccc] truncate tracking-[-0.01em]">
              {config.name}
            </span>
            <span className="text-xs text-[#666] shrink-0">
              ({childCount} node{childCount !== 1 ? 's' : ''})
            </span>
          </div>

          <div className="flex items-center gap-1">
            {/* Color picker */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  onClick={(e) => e.stopPropagation()}
                  className="w-5 h-5 rounded-full border border-white/10 hover:border-white/20 flex items-center justify-center"
                >
                  <div className={cn('w-3 h-3 rounded-full', COLOR_OPTIONS.find(c => c.value === config.color)?.dot || 'bg-blue-400')} />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-[100px]">
                {COLOR_OPTIONS.map((color) => (
                  <DropdownMenuItem
                    key={color.value}
                    onClick={() => updatePanelConfig(id, { color: color.value })}
                    className="flex items-center gap-2"
                  >
                    <div className={cn('w-3 h-3 rounded-full', color.dot)} />
                    <span>{color.label}</span>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>

            {/* Run panel button */}
            <button
              onClick={handleRunPanel}
              disabled={isRunning || childCount === 0}
              className={cn(
                'p-1 rounded transition-colors',
                isRunning
                  ? 'text-green-400 bg-green-500/10 cursor-wait'
                  : 'text-[#666] hover:text-green-400 hover:bg-green-500/10',
                childCount === 0 && 'opacity-40 cursor-not-allowed',
              )}
              title={childCount === 0 ? 'Add nodes to run this panel' : 'Run this panel'}
            >
              {isRunning ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Play className="w-3.5 h-3.5" />
              )}
            </button>

            {/* Organize layout */}
            <button
              onClick={(e) => {
                e.stopPropagation();
                organizePanelNodes(id);
              }}
              disabled={childCount === 0}
              className={cn(
                'p-1 rounded transition-colors',
                childCount === 0
                  ? 'opacity-40 cursor-not-allowed'
                  : 'text-[#666] hover:text-purple-400 hover:bg-purple-500/10',
              )}
              title={childCount === 0 ? 'No nodes to organize' : 'Organize layout'}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>

            {/* Duplicate */}
            <button
              onClick={(e) => {
                e.stopPropagation();
                duplicatePanel(id);
              }}
              className="p-1 text-[#666] hover:text-blue-400 hover:bg-blue-500/10 rounded"
              title="Duplicate panel"
            >
              <Copy className="w-3.5 h-3.5" />
            </button>

            {/* Delete */}
            <button
              onClick={(e) => {
                e.stopPropagation();
                deletePanel(id, false);
              }}
              className="p-1 text-[#666] hover:text-red-400 hover:bg-red-500/10 rounded"
              title="Delete panel (keep nodes)"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Panel body - children are positioned by React Flow, not rendered here */}
        {!isCollapsed && (
          <div className="min-h-[100px] p-2 relative">
            {childCount === 0 && (
              <div className="absolute inset-0 flex items-center justify-center">
                <p className="text-sm text-[#666] italic tracking-[-0.01em]">Drag nodes in to group the data</p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Target handle — left side (receive input into the group) */}
      <Handle
        type="target"
        position={Position.Left}
        id="target"
        className={HANDLE_CLASS}
        style={{ ...HANDLE_STYLE, ...getHandleColorStyle('any'), top: 20 }}
      />

      {/* Source handle — right side (merged output from all child nodes) — always visible */}
      <Handle
        type="source"
        position={Position.Right}
        id="panel-output"
        className={HANDLE_CLASS}
        style={{ ...HANDLE_STYLE, ...getHandleColorStyle('any'), top: 20 }}
      />
    </>
  );
}

export const PanelNode = memo(PanelNodeComponent);
