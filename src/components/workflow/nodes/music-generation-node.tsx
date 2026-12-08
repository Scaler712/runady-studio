'use client';

import { type Node, type NodeProps } from '@xyflow/react';
import { Loader2, Music } from 'lucide-react';
import type { WorkflowNodeData, MusicGenerationNodeConfig } from '@/lib/workflows/types';
import { NODE_CATALOG } from '@/lib/workflows/constants';
import { useWorkflowStore } from '@/lib/workflows/store';
import { BaseNode } from './base-node';
import { NodeExpandedContent, NodeOutputBadges } from './node-expanded-content';

const MUSIC_INPUT_SLOTS = NODE_CATALOG.find((n) => n.type === 'music_generation')?.inputSlots;

export function MusicGenerationNode({ id, data, selected }: NodeProps<Node<WorkflowNodeData>>) {
  const config = data.config as MusicGenerationNodeConfig;

  const parts: string[] = [`${config.duration}s`];
  if (config.promptFromInput) parts.push('prompt from input');
  else if (config.prompt) parts.push(`"${config.prompt.slice(0, 30)}${config.prompt.length > 30 ? '…' : ''}"`);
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
    <NodeExpandedContent nodeId={id} type="music_generation" config={config} outputOnly fullBleed />
  ) : isRunning ? (
    <div className="h-[80px] rounded-lg bg-[#222] border border-white/[0.08] flex flex-col items-center justify-center gap-2">
      <Loader2 className="h-5 w-5 animate-spin text-[#666]" />
      <span className="text-[11px] text-[#666] font-medium tracking-[-0.01em]">
        {(output?.step as string) || 'Generating music…'}
      </span>
    </div>
  ) : undefined;

  return (
    <BaseNode
      type="music_generation"
      selected={!!selected}
      label={data.label}
      subtitle={subtitle}
      icon={<Music className="h-5 w-5" />}
      hasTarget={true}
      hasSource={true}
      resizable={false}
      autoHeight
      inputSlots={MUSIC_INPUT_SLOTS}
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
