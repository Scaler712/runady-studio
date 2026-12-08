'use client';

import { type Node, type NodeProps } from '@xyflow/react';
import { Combine, Loader2 } from 'lucide-react';
import type { WorkflowNodeData, AudioVideoMergeNodeConfig } from '@/lib/workflows/types';
import { NODE_CATALOG } from '@/lib/workflows/constants';
import { useWorkflowStore } from '@/lib/workflows/store';
import { BaseNode } from './base-node';
import { NodeExpandedContent, NodeOutputBadges } from './node-expanded-content';

const AVM_INPUT_SLOTS = NODE_CATALOG.find((n) => n.type === 'audio_video_merge')?.inputSlots;

export function AudioVideoMergeNode({ id, data, selected }: NodeProps<Node<WorkflowNodeData>>) {
  const config = data.config as AudioVideoMergeNodeConfig;

  const parts: string[] = [];
  if (config.startOffset) parts.push(`offset: ${config.startOffset}s`);
  if (config.manualVideoUrl) parts.push('manual video');
  if (config.manualAudioUrl) parts.push('manual audio');
  const subtitle = parts.length > 0 ? parts.join(' · ') : 'Video + Audio → Merged';

  const executeSingleNode = useWorkflowStore((s) => s.executeSingleNode);
  const executeFromNode = useWorkflowStore((s) => s.executeFromNode);
  const nodeState = useWorkflowStore((s) => s.execution?.nodeStates?.[id]);
  const nodeStatus = nodeState?.status;
  const isRunning = nodeStatus === 'running' || nodeStatus === 'polling';
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const output = nodeState?.output as Record<string, any> | undefined;
  const hasOutput = nodeStatus === 'completed' && !!output?.url;

  const inlineContent = hasOutput ? (
    <NodeExpandedContent nodeId={id} type="audio_video_merge" config={config} outputOnly fullBleed />
  ) : isRunning ? (
    <div className="h-[80px] rounded-lg bg-[#222] border border-white/[0.08] flex flex-col items-center justify-center gap-2">
      <Loader2 className="h-5 w-5 animate-spin text-[#666]" />
      <span className="text-[11px] text-[#666] font-medium tracking-[-0.01em]">
        {(output?.step as string) || 'Merging...'}
      </span>
    </div>
  ) : undefined;

  return (
    <BaseNode
      type="audio_video_merge"
      selected={!!selected}
      label={data.label}
      subtitle={subtitle}
      icon={<Combine className="h-5 w-5" />}
      hasTarget={true}
      hasSource={true}
      resizable={false}
      autoHeight
      inputSlots={AVM_INPUT_SLOTS}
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
