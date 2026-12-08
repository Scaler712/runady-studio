'use client';

import { type Node, type NodeProps } from '@xyflow/react';
import { AudioLines, Loader2 } from 'lucide-react';
import type { WorkflowNodeData, VoiceIsolateNodeConfig } from '@/lib/workflows/types';
import { NODE_CATALOG } from '@/lib/workflows/constants';
import { useWorkflowStore } from '@/lib/workflows/store';
import { BaseNode } from './base-node';
import { NodeOutputBadges } from './node-expanded-content';

const VI_INPUT_SLOTS = NODE_CATALOG.find((n) => n.type === 'voice_isolate')?.inputSlots;

export function VoiceIsolateNode({ id, data, selected }: NodeProps<Node<WorkflowNodeData>>) {
  const config = data.config as VoiceIsolateNodeConfig;

  const subtitle = config.manualUrl ? 'Manual URL' : 'From input';

  const executeSingleNode = useWorkflowStore((s) => s.executeSingleNode);
  const executeFromNode = useWorkflowStore((s) => s.executeFromNode);
  const nodeState = useWorkflowStore((s) => s.execution?.nodeStates?.[id]);
  const nodeStatus = nodeState?.status;
  const isRunning = nodeStatus === 'running' || nodeStatus === 'polling';
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const output = nodeState?.output as Record<string, any> | undefined;
  const hasOutput = nodeStatus === 'completed' && !!output?.url;

  const inlineContent = hasOutput ? (
    <div className="rounded-lg bg-[#222] border border-white/[0.08] p-3">
      <audio controls src={output.url} className="w-full h-8" />
    </div>
  ) : isRunning ? (
    <div className="h-[60px] rounded-lg bg-[#222] border border-white/[0.08] flex flex-col items-center justify-center gap-2">
      <Loader2 className="h-5 w-5 animate-spin text-[#666]" />
      <span className="text-[11px] text-[#666] font-medium tracking-[-0.01em]">
        {(output?.step as string) || 'Isolating voice...'}
      </span>
    </div>
  ) : undefined;

  return (
    <BaseNode
      type="voice_isolate"
      selected={!!selected}
      label={data.label}
      subtitle={subtitle}
      icon={<AudioLines className="h-5 w-5" />}
      hasTarget={true}
      hasSource={true}
      resizable={false}
      autoHeight
      inputSlots={VI_INPUT_SLOTS}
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
