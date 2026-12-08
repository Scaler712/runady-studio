'use client';

import { type Node, type NodeProps } from '@xyflow/react';
import { Layers, Loader2 } from 'lucide-react';
import type { WorkflowNodeData, OverlayVideoNodeConfig } from '@/lib/workflows/types';
import { NODE_CATALOG } from '@/lib/workflows/constants';
import { useWorkflowStore } from '@/lib/workflows/store';
import { BaseNode } from './base-node';
import { NodeExpandedContent, NodeOutputBadges } from './node-expanded-content';

const OVR_INPUT_SLOTS = NODE_CATALOG.find((n) => n.type === 'overlay_video')?.inputSlots;

export function OverlayVideoNode({ id, data, selected }: NodeProps<Node<WorkflowNodeData>>) {
  const config = data.config as OverlayVideoNodeConfig;

  const parts: string[] = [config.position, `${config.size_pct}%`];
  if (config.chromakey_enabled) parts.push('chromakey');
  if (config.t_start || config.t_end) {
    parts.push(`${config.t_start}s–${config.t_end || 'end'}`);
  }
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
    <NodeExpandedContent nodeId={id} type="overlay_video" config={config} outputOnly fullBleed />
  ) : isRunning ? (
    <div className="h-[80px] rounded-lg bg-[#222] border border-white/[0.08] flex flex-col items-center justify-center gap-2">
      <Loader2 className="h-5 w-5 animate-spin text-[#666]" />
      <span className="text-[11px] text-[#666] font-medium tracking-[-0.01em]">
        {(output?.step as string) || 'Compositing…'}
      </span>
    </div>
  ) : undefined;

  return (
    <BaseNode
      type="overlay_video"
      selected={!!selected}
      label={data.label}
      subtitle={subtitle}
      icon={<Layers className="h-5 w-5" />}
      hasTarget={true}
      hasSource={true}
      resizable={false}
      autoHeight
      inputSlots={OVR_INPUT_SLOTS}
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
