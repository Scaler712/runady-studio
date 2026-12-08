'use client';

import { type Node, type NodeProps } from '@xyflow/react';
import { Film, Loader2 } from 'lucide-react';
import type { WorkflowNodeData, UgcGeneratorNodeConfig } from '@/lib/workflows/types';
import { NODE_CATALOG } from '@/lib/workflows/constants';
import { useWorkflowStore } from '@/lib/workflows/store';
import { BaseNode } from './base-node';
import { NodeExpandedContent, NodeOutputBadges } from './node-expanded-content';

const UGC_INPUT_SLOTS = NODE_CATALOG.find((n) => n.type === 'ugc_generator')?.inputSlots;

export function UgcGeneratorNode({ id, data, selected }: NodeProps<Node<WorkflowNodeData>>) {
  const config = data.config as UgcGeneratorNodeConfig;

  const lipsyncLabel: Record<string, string> = {
    'fabric-1.0': 'Fabric',
    'omnihuman-1.5': 'OmniHuman',
    'sync-lipsync-2': 'Sync 2.0',
    'sync-lipsync-2-pro': 'Sync Pro',
    'pixverse': 'PixVerse',
  };

  const parts = [
    config.ttsProvider === 'elevenlabs' ? 'EL' : config.ttsProvider === 'minimax' ? 'MM' : 'CB',
    lipsyncLabel[config.lipsyncModel] || config.lipsyncModel,
    config.lipsyncResolution,
  ];
  if (config.enableUpscale) parts.push('+ Upscale');
  const subtitle = parts.join(' · ');

  const executeSingleNode = useWorkflowStore((s) => s.executeSingleNode);
  const executeFromNode = useWorkflowStore((s) => s.executeFromNode);
  const nodeState = useWorkflowStore((s) => s.execution?.nodeStates?.[id]);
  const nodeStatus = nodeState?.status;
  const isRunning = nodeStatus === 'running' || nodeStatus === 'polling';
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const output = nodeState?.output as Record<string, any> | undefined;
  const hasOutput = nodeStatus === 'completed' && !!output?.url;
  const step = isRunning ? (output?.step as string) || 'Processing...' : '';

  const inlineContent = hasOutput ? (
    <NodeExpandedContent nodeId={id} type="ugc_generator" config={config} outputOnly fullBleed />
  ) : isRunning ? (
    <div className="h-[100px] rounded-lg bg-[#222] border border-white/[0.08] flex flex-col items-center justify-center gap-2">
      <Loader2 className="h-5 w-5 animate-spin text-[#666]" />
      <span className="text-[11px] text-[#666] font-medium tracking-[-0.01em]">{step}</span>
    </div>
  ) : config.actorImageUrl ? (
    <div className="rounded-lg overflow-hidden border border-white/[0.08]">
      <img
        src={config.actorImageUrl}
        alt={config.actorName || 'Actor'}
        loading="lazy"
        className="w-full h-[80px] object-cover"
      />
      {config.actorName && (
        <div className="px-2 py-1 bg-[#222] text-[10px] text-[#666] truncate">
          {config.actorName}
        </div>
      )}
    </div>
  ) : undefined;

  return (
    <BaseNode
      type="ugc_generator"
      selected={!!selected}
      label={data.label}
      subtitle={subtitle}
      icon={<Film className="h-5 w-5" />}
      hasTarget={true}
      hasSource={true}
      resizable={false}
      autoHeight
      inputSlots={UGC_INPUT_SLOTS}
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
