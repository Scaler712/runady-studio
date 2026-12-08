'use client';

import { type Node, type NodeProps } from '@xyflow/react';
import { Repeat } from 'lucide-react';
import type { WorkflowNodeData, LoopNodeConfig } from '@/lib/workflows/types';
import { useWorkflowStore } from '@/lib/workflows/store';
import { BaseNode } from './base-node';
import { NodeExpandedContent, NodeOutputBadges } from './node-expanded-content';
import { NODE_CATALOG } from '@/lib/workflows/constants';

export function LoopNode({ id, data, selected }: NodeProps<Node<WorkflowNodeData>>) {
  const config = data.config as LoopNodeConfig;
  const execution = useWorkflowStore((s) => s.execution);
  const nodeState = execution?.nodeStates[id];
  const catalogEntry = NODE_CATALOG.find((e) => e.type === 'loop');

  const subtitle = config.mode === 'array'
    ? `Array · ${config.sourceField || 'not set'}`
    : `Count · ${config.iterations}x`;

  const isRunning = nodeState?.status === 'running' || nodeState?.status === 'polling';

  // Show iteration progress from output
  const progress = nodeState?.output?.index !== undefined
    ? `${Number(nodeState.output.index) + 1}/${nodeState.output.total || '?'}`
    : undefined;

  return (
    <BaseNode
      type="loop"
      nodeId={id}
      selected={selected}
      label={data.label}
      icon={<Repeat className="h-4 w-4" />}
      subtitle={
        <span className="flex items-center gap-1">
          {subtitle}
          {isRunning && progress && (
            <>
              <span className="text-[8px] text-[#666] mx-0.5">·</span>
              <span className="text-[10px] text-[#C15F3C] font-medium">{progress}</span>
            </>
          )}
        </span>
      }
      hasTarget
      hasSource
      inputSlots={catalogEntry?.inputSlots}
      content={<NodeExpandedContent nodeId={id} type="loop" config={config} />}
      outputBadges={<NodeOutputBadges nodeId={id} />}
      isRunning={isRunning}
    />
  );
}
