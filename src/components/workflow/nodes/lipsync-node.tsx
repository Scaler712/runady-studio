'use client';

import { type Node, type NodeProps } from '@xyflow/react';
import { AudioLines, Loader2 } from 'lucide-react';
import type { WorkflowNodeData, LipsyncNodeConfig } from '@/lib/workflows/types';
import { NODE_CATALOG, LIPSYNC_MODEL_INPUT_TYPE } from '@/lib/workflows/constants';
import { useWorkflowStore } from '@/lib/workflows/store';
import { BaseNode } from './base-node';
import { NodeExpandedContent, NodeOutputBadges } from './node-expanded-content';

const LIPSYNC_INPUT_SLOTS = NODE_CATALOG.find((n) => n.type === 'lipsync')?.inputSlots;

export function LipsyncNode({ id, data, selected }: NodeProps<Node<WorkflowNodeData>>) {
  const config = data.config as LipsyncNodeConfig;
  const modelLabels: Record<string, string> = {
    'fabric-1.0': 'Fabric',
    'sync-lipsync-2': 'Sync 2.0',
    'sync-lipsync-2-pro': 'Sync 2.0 Pro',
    'pixverse': 'PixVerse',
    'omnihuman-1.5': 'OmniHuman',
  };
  const noResolutionModel = config.model === 'sync-lipsync-2' || config.model === 'sync-lipsync-2-pro' || config.model === 'pixverse';
  const inputTag = LIPSYNC_MODEL_INPUT_TYPE[config.model] === 'image' ? 'img' : 'vid';
  const subtitle = noResolutionModel
    ? `${modelLabels[config.model] || config.model} · ${inputTag}`
    : `${modelLabels[config.model] || config.model} · ${config.resolution || (config.model === 'omnihuman-1.5' ? '1080p' : '720p')} · ${inputTag}`;

  const executeSingleNode = useWorkflowStore((s) => s.executeSingleNode);
  const executeFromNode = useWorkflowStore((s) => s.executeFromNode);
  const nodeState = useWorkflowStore((s) => s.execution?.nodeStates?.[id]);
  const nodeStatus = nodeState?.status;
  const isRunning = nodeStatus === 'running' || nodeStatus === 'polling';
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const output = nodeState?.output as Record<string, any> | undefined;
  const hasOutput = nodeStatus === 'completed' && !!output?.url;

  const inlineContent = hasOutput ? (
    <NodeExpandedContent nodeId={id} type="lipsync" config={config} outputOnly fullBleed />
  ) : isRunning ? (
    <div className="h-[100px] rounded-lg bg-[#222] border border-white/[0.08] flex flex-col items-center justify-center gap-2">
      <Loader2 className="h-5 w-5 animate-spin text-[#666]" />
      <span className="text-[11px] text-[#666] font-medium tracking-[-0.01em]">Syncing lips…</span>
    </div>
  ) : undefined;

  return (
    <BaseNode
      type="lipsync"
      selected={!!selected}
      label={data.label}
      subtitle={subtitle}
      icon={<AudioLines className="h-5 w-5" />}
      hasTarget={true}
      hasSource={true}
      resizable={false}
      autoHeight
      inputSlots={LIPSYNC_INPUT_SLOTS}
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
