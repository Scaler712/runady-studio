'use client';

import { type Node, type NodeProps } from '@xyflow/react';
import { Captions, Loader2 } from 'lucide-react';
import type { WorkflowNodeData, MirageNodeConfig } from '@/lib/workflows/types';
import { NODE_CATALOG } from '@/lib/workflows/constants';
import { useWorkflowStore } from '@/lib/workflows/store';
import { BaseNode } from './base-node';
import { NodeExpandedContent, NodeOutputBadges } from './node-expanded-content';

const MIRAGE_INPUT_SLOTS = NODE_CATALOG.find((n) => n.type === 'mirage')?.inputSlots;

const MODE_LABELS: Record<string, string> = {
  captions: 'Captions',
  video: 'Video Gen',
  creator: 'AI Creator',
  ads: 'AI Ads',
};

export function MirageNode({ id, data, selected }: NodeProps<Node<WorkflowNodeData>>) {
  const config = data.config as MirageNodeConfig;
  const modeLabel = MODE_LABELS[config.mode] || config.mode;

  let subtitle = modeLabel;
  if (config.mode === 'captions' && config.templateName) {
    subtitle = `${modeLabel} — ${config.templateName}`;
  } else if (config.mode === 'creator' && config.creatorName) {
    subtitle = `${modeLabel} — ${config.creatorName}`;
  } else if (config.mode === 'ads' && config.creatorName) {
    subtitle = `${modeLabel} — ${config.creatorName}`;
  }

  const executeSingleNode = useWorkflowStore((s) => s.executeSingleNode);
  const executeFromNode = useWorkflowStore((s) => s.executeFromNode);
  const nodeState = useWorkflowStore((s) => s.execution?.nodeStates?.[id]);
  const nodeStatus = nodeState?.status;
  const isRunning = nodeStatus === 'running' || nodeStatus === 'polling';
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const output = nodeState?.output as Record<string, any> | undefined;
  const hasOutput = nodeStatus === 'completed' && !!output?.url;

  const inlineContent = hasOutput ? (
    <NodeExpandedContent nodeId={id} type="mirage" config={config} outputOnly fullBleed />
  ) : isRunning ? (
    <div className="h-[100px] rounded-lg bg-[#222] border border-white/[0.08] flex flex-col items-center justify-center gap-2">
      <Loader2 className="h-5 w-5 animate-spin text-[#666]" />
      <span className="text-[11px] text-[#666] font-medium tracking-[-0.01em]">
        {config.mode === 'captions' ? 'Adding captions…' : 'Generating video…'}
      </span>
    </div>
  ) : undefined;

  return (
    <BaseNode
      type="mirage"
      selected={!!selected}
      label={data.label}
      subtitle={subtitle}
      icon={<Captions className="h-5 w-5" />}
      hasTarget={true}
      hasSource={true}
      resizable={false}
      autoHeight
      nodeId={id}
      inputSlots={MIRAGE_INPUT_SLOTS}
      hideSlotLabels={hasOutput || isRunning}
      content={inlineContent}
      onPlay={() => executeSingleNode(id)}
      onRunDownstream={() => executeFromNode(id)}
      isRunning={isRunning}
      outputBadges={<NodeOutputBadges nodeId={id} />}
    />
  );
}
