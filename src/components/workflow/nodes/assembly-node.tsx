'use client';

import { type Node, type NodeProps } from '@xyflow/react';
import { Combine, Loader2 } from 'lucide-react';
import type { WorkflowNodeData, AssemblyNodeConfig } from '@/lib/workflows/types';
import { NODE_CATALOG } from '@/lib/workflows/constants';
import { useWorkflowStore } from '@/lib/workflows/store';
import { BaseNode } from './base-node';
import { NodeExpandedContent, NodeOutputBadges } from './node-expanded-content';

const ASSEMBLY_INPUT_SLOTS = NODE_CATALOG.find((n) => n.type === 'assembly')?.inputSlots;

const RESOLUTION_LABELS: Record<string, string> = {
  square_hd: '1080x1080',
  square: '720x720',
  portrait_4_3: '768x1024',
  portrait_16_9: '1080x1920',
  landscape_4_3: '1024x768',
  landscape_16_9: '1920x1080',
  custom: 'Custom',
};

export function AssemblyNode({ id, data, selected }: NodeProps<Node<WorkflowNodeData>>) {
  const config = data.config as AssemblyNodeConfig;

  const resLabel = RESOLUTION_LABELS[config.resolution] || config.resolution;
  const parts = [resLabel];
  if (config.targetFps) parts.push(`${config.targetFps}fps`);
  if (config.manualVideoUrls.length > 0) parts.push(`${config.manualVideoUrls.length} manual`);
  const subtitle = parts.join(' · ');

  const executeSingleNode = useWorkflowStore((s) => s.executeSingleNode);
  const executeFromNode = useWorkflowStore((s) => s.executeFromNode);
  const nodeState = useWorkflowStore((s) => s.execution?.nodeStates?.[id]);
  const nodeStatus = nodeState?.status;
  const isRunning = nodeStatus === 'running' || nodeStatus === 'polling';
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const output = nodeState?.output as Record<string, any> | undefined;
  const hasOutput = nodeStatus === 'completed' && !!output?.url;

  const inlineContent = hasOutput ? (
    <NodeExpandedContent nodeId={id} type="assembly" config={config} outputOnly fullBleed />
  ) : isRunning ? (
    <div className="h-[80px] rounded-lg bg-[#222] border border-white/[0.08] flex flex-col items-center justify-center gap-2">
      <Loader2 className="h-5 w-5 animate-spin text-[#666]" />
      <span className="text-[11px] text-[#666] font-medium tracking-[-0.01em]">Merging videos...</span>
    </div>
  ) : undefined;

  return (
    <BaseNode
      type="assembly"
      selected={!!selected}
      label={data.label}
      subtitle={subtitle}
      icon={<Combine className="h-5 w-5" />}
      hasTarget={true}
      hasSource={true}
      resizable={false}
      autoHeight
      inputSlots={ASSEMBLY_INPUT_SLOTS}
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
