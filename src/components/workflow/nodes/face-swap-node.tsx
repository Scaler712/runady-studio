'use client';

import { type Node, type NodeProps } from '@xyflow/react';
import { Scan, Loader2 } from 'lucide-react';
import type { WorkflowNodeData, FaceSwapNodeConfig } from '@/lib/workflows/types';
import { NODE_CATALOG } from '@/lib/workflows/constants';
import { useWorkflowStore } from '@/lib/workflows/store';
import { BaseNode } from './base-node';
import { NodeExpandedContent, NodeOutputBadges } from './node-expanded-content';

const FACE_SWAP_INPUT_SLOTS = NODE_CATALOG.find((n) => n.type === 'face_swap')?.inputSlots;

export function FaceSwapNode({ id, data, selected }: NodeProps<Node<WorkflowNodeData>>) {
  const config = data.config as FaceSwapNodeConfig;
  const subtitle = config.targetType === 'video' ? 'Video' : 'Image';

  const executeSingleNode = useWorkflowStore((s) => s.executeSingleNode);
  const executeFromNode = useWorkflowStore((s) => s.executeFromNode);
  const nodeState = useWorkflowStore((s) => s.execution?.nodeStates?.[id]);
  const nodeStatus = nodeState?.status;
  const isRunning = nodeStatus === 'running' || nodeStatus === 'polling';
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const output = nodeState?.output as Record<string, any> | undefined;
  const hasOutput = nodeStatus === 'completed' && !!output?.url;

  const inlineContent = hasOutput ? (
    <NodeExpandedContent nodeId={id} type="face_swap" config={config} outputOnly fullBleed />
  ) : isRunning ? (
    <div className="h-[100px] rounded-lg bg-[#222] border border-white/[0.08] flex flex-col items-center justify-center gap-2">
      <Loader2 className="h-5 w-5 animate-spin text-[#666]" />
      <span className="text-[11px] text-[#666] font-medium tracking-[-0.01em]">Swapping face…</span>
    </div>
  ) : undefined;

  return (
    <BaseNode
      type="face_swap"
      selected={!!selected}
      label={data.label}
      subtitle={subtitle}
      icon={<Scan className="h-5 w-5" />}
      hasTarget={true}
      hasSource={true}
      resizable={false}
      autoHeight
      inputSlots={FACE_SWAP_INPUT_SLOTS}
      hideSlotLabels={hasOutput || isRunning}
      nodeId={id}
      content={inlineContent}
      onPlay={() => executeSingleNode(id)}
      onRunDownstream={() => executeFromNode(id)}
      isRunning={isRunning}
      outputBadges={<NodeOutputBadges nodeId={id} />}
    />
  );
}
