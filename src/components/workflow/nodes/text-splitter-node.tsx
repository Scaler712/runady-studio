'use client';

import { type Node, type NodeProps } from '@xyflow/react';
import { Scissors, Loader2 } from 'lucide-react';
import type { WorkflowNodeData, TextSplitterNodeConfig } from '@/lib/workflows/types';
import { NODE_CATALOG } from '@/lib/workflows/constants';
import { useWorkflowStore } from '@/lib/workflows/store';
import { BaseNode } from './base-node';
import { NodeOutputBadges } from './node-expanded-content';

const CATALOG_ENTRY = NODE_CATALOG.find((n) => n.type === 'text_splitter');
const INPUT_SLOTS = CATALOG_ENTRY?.inputSlots;
const ALL_OUTPUT_SLOTS = CATALOG_ENTRY?.outputSlots || [];

export function TextSplitterNode({ id, data, selected }: NodeProps<Node<WorkflowNodeData>>) {
  const config = data.config as TextSplitterNodeConfig;
  const splitCount = Math.min(5, Math.max(1, config.splitCount));

  // Slice output slots to match current splitCount
  const activeOutputSlots = ALL_OUTPUT_SLOTS.slice(0, splitCount);

  const executeSingleNode = useWorkflowStore((s) => s.executeSingleNode);
  const executeFromNode = useWorkflowStore((s) => s.executeFromNode);
  const nodeState = useWorkflowStore((s) => s.execution?.nodeStates?.[id]);
  const nodeStatus = nodeState?.status;
  const isRunning = nodeStatus === 'running' || nodeStatus === 'polling';
  const output = nodeState?.output as Record<string, unknown> | undefined;
  const hasOutput = nodeStatus === 'completed' && !!output;

  const subtitle = `${splitCount} output${splitCount > 1 ? 's' : ''}`;

  const inlineContent = hasOutput ? (
    <div className="space-y-1.5">
      {Array.from({ length: splitCount }, (_, i) => {
        const text = output?.[`output_${i + 1}`];
        if (!text) return null;
        return (
          <div
            key={i}
            className="rounded-lg bg-[#222] border border-white/[0.08] px-2.5 py-2"
          >
            <span className="text-[10px] font-medium text-[#666] uppercase tracking-wider">
              Prompt {i + 1}
            </span>
            <p className="text-[11px] text-[#ccc] leading-snug mt-0.5 line-clamp-3">
              {String(text)}
            </p>
          </div>
        );
      })}
    </div>
  ) : isRunning ? (
    <div className="h-[80px] rounded-lg bg-[#222] border border-white/[0.08] flex flex-col items-center justify-center gap-2">
      <Loader2 className="h-5 w-5 animate-spin text-[#666]" />
      <span className="text-[11px] text-[#666] font-medium tracking-[-0.01em]">
        Splitting text...
      </span>
    </div>
  ) : config.instruction ? (
    <p className="text-[11px] text-[#666] leading-snug line-clamp-2 italic">
      {config.instruction}
    </p>
  ) : undefined;

  return (
    <BaseNode
      type="text_splitter"
      selected={!!selected}
      label={data.label}
      subtitle={subtitle}
      icon={<Scissors className="h-5 w-5" />}
      hasTarget={true}
      hasSource={true}
      resizable={false}
      autoHeight
      nodeId={id}
      inputSlots={INPUT_SLOTS}
      outputSlots={activeOutputSlots}
      hideSlotLabels={hasOutput || isRunning}
      content={inlineContent}
      onPlay={() => executeSingleNode(id)}
      onRunDownstream={() => executeFromNode(id)}
      isRunning={isRunning}
      outputBadges={<NodeOutputBadges nodeId={id} />}
    />
  );
}
