'use client';

import { type Node, type NodeProps } from '@xyflow/react';
import { Copy, Loader2 } from 'lucide-react';
import type { WorkflowNodeData, CloneVideoNodeConfig } from '@/lib/workflows/types';
import { NODE_CATALOG } from '@/lib/workflows/constants';
import { useWorkflowStore } from '@/lib/workflows/store';
import { BaseNode } from './base-node';
import { NodeExpandedContent, NodeOutputBadges } from './node-expanded-content';

const CLONE_VIDEO_INPUT_SLOTS = NODE_CATALOG.find((n) => n.type === 'video_clone')?.inputSlots;

export function CloneVideoNode({ id, data, selected }: NodeProps<Node<WorkflowNodeData>>) {
  const config = data.config as CloneVideoNodeConfig;
  const subtitle = config.characterOrientation === 'image' ? 'Avatar Transfer' : 'Motion Transfer';

  const executeSingleNode = useWorkflowStore((s) => s.executeSingleNode);
  const executeFromNode = useWorkflowStore((s) => s.executeFromNode);
  const nodeState = useWorkflowStore((s) => s.execution?.nodeStates?.[id]);
  const nodeStatus = nodeState?.status;
  const isRunning = nodeStatus === 'running' || nodeStatus === 'polling';
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const output = nodeState?.output as Record<string, any> | undefined;
  const hasOutput = nodeStatus === 'completed' && !!output?.url;

  const inlineContent = hasOutput ? (
    <NodeExpandedContent nodeId={id} type="video_clone" config={config} outputOnly fullBleed />
  ) : isRunning ? (
    <div className="h-[100px] rounded-lg bg-[#222] border border-white/[0.08] flex flex-col items-center justify-center gap-2">
      <Loader2 className="h-5 w-5 animate-spin text-[#666]" />
      <span className="text-[11px] text-[#666] font-medium tracking-[-0.01em]">Cloning video…</span>
    </div>
  ) : undefined;

  return (
    <BaseNode
      type="video_clone"
      selected={!!selected}
      label={data.label}
      subtitle={subtitle}
      icon={<Copy className="h-5 w-5" />}
      hasTarget={true}
      hasSource={true}
      resizable={false}
      autoHeight
      inputSlots={CLONE_VIDEO_INPUT_SLOTS}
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
