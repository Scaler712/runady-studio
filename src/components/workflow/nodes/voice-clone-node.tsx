'use client';

import { type Node, type NodeProps } from '@xyflow/react';
import { Copy, Loader2, Check } from 'lucide-react';
import type { WorkflowNodeData, VoiceCloneNodeConfig } from '@/lib/workflows/types';
import { NODE_CATALOG } from '@/lib/workflows/constants';
import { useWorkflowStore } from '@/lib/workflows/store';
import { BaseNode } from './base-node';
import { NodeOutputBadges } from './node-expanded-content';

const VC_INPUT_SLOTS = NODE_CATALOG.find((n) => n.type === 'voice_clone')?.inputSlots;

export function VoiceCloneNode({ id, data, selected }: NodeProps<Node<WorkflowNodeData>>) {
  const config = data.config as VoiceCloneNodeConfig;

  const parts: string[] = [];
  if (config.provider) parts.push(config.provider === 'elevenlabs' ? 'ElevenLabs' : 'MiniMax');
  if (config.voiceName) parts.push(config.voiceName);
  const subtitle = parts.length > 0 ? parts.join(' · ') : 'Configure voice name';

  const executeSingleNode = useWorkflowStore((s) => s.executeSingleNode);
  const executeFromNode = useWorkflowStore((s) => s.executeFromNode);
  const nodeState = useWorkflowStore((s) => s.execution?.nodeStates?.[id]);
  const nodeStatus = nodeState?.status;
  const isRunning = nodeStatus === 'running' || nodeStatus === 'polling';
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const output = nodeState?.output as Record<string, any> | undefined;
  const hasOutput = nodeStatus === 'completed' && !!output?.voiceId;

  const inlineContent = hasOutput ? (
    <div className="rounded-lg bg-[#222] border border-white/[0.08] p-3 space-y-1">
      <div className="flex items-center gap-2">
        <Check className="h-3.5 w-3.5 text-emerald-500" />
        <span className="text-[12px] font-medium text-[#1A1A1A]">Voice Cloned</span>
      </div>
      <div className="text-[11px] text-[#666]">
        ID: <span className="font-mono text-[10px]">{output.voiceId}</span>
      </div>
      <div className="text-[11px] text-[#666]">
        Provider: {output.provider}
      </div>
    </div>
  ) : isRunning ? (
    <div className="h-[60px] rounded-lg bg-[#222] border border-white/[0.08] flex flex-col items-center justify-center gap-2">
      <Loader2 className="h-5 w-5 animate-spin text-[#666]" />
      <span className="text-[11px] text-[#666] font-medium tracking-[-0.01em]">
        {(output?.step as string) || 'Cloning voice...'}
      </span>
    </div>
  ) : undefined;

  return (
    <BaseNode
      type="voice_clone"
      selected={!!selected}
      label={data.label}
      subtitle={subtitle}
      icon={<Copy className="h-5 w-5" />}
      hasTarget={true}
      hasSource={true}
      resizable={false}
      autoHeight
      inputSlots={VC_INPUT_SLOTS}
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
