'use client';

import { type Node, type NodeProps } from '@xyflow/react';
import { Users } from 'lucide-react';
import type { WorkflowNodeData, InfluencerSwapNodeConfig } from '@/lib/workflows/types';
import { NODE_CATALOG } from '@/lib/workflows/constants';
import { useWorkflowStore } from '@/lib/workflows/store';
import { BaseNode } from './base-node';
import { NodeExpandedContent, NodeOutputBadges } from './node-expanded-content';

const INFLUENCER_SWAP_INPUT_SLOTS = NODE_CATALOG.find((n) => n.type === 'influencer_swap')?.inputSlots;

export function InfluencerSwapNode({ id, data, selected }: NodeProps<Node<WorkflowNodeData>>) {
  const config = data.config as InfluencerSwapNodeConfig;
  const executeSingleNode = useWorkflowStore((s) => s.executeSingleNode);
  const executeFromNode = useWorkflowStore((s) => s.executeFromNode);
  const nodeStatus = useWorkflowStore((s) => s.execution?.nodeStates?.[id]?.status);
  const isRunning = nodeStatus === 'running' || nodeStatus === 'polling';

  const selectedCount = config.scrapedImages?.filter((img) => img.selected).length || 0;
  const manualCount = config.manualReferenceImages?.length || 0;
  const totalImages = selectedCount + manualCount;
  const profiles = config.profiles ?? [];

  let subtitle = 'Not configured';
  if (profiles.length > 0 && totalImages > 0) {
    subtitle = `${totalImages} image${totalImages !== 1 ? 's' : ''} selected`;
  } else if (profiles.length > 0) {
    subtitle = `${profiles.length} profile${profiles.length !== 1 ? 's' : ''}`;
  }

  const isConfigured = totalImages > 0;

  return (
    <BaseNode
      type="influencer_swap"
      selected={!!selected}
      label={data.label}
      subtitle={subtitle}
      icon={<Users className="h-5 w-5" />}
      hasTarget={true}
      hasSource={true}
      inputSlots={INFLUENCER_SWAP_INPUT_SLOTS}
      isConfigured={isConfigured}
      nodeId={id}
      content={<NodeExpandedContent nodeId={id} type="influencer_swap" config={config} />}
      onPlay={() => executeSingleNode(id)}
      onRunDownstream={() => executeFromNode(id)}
      isRunning={isRunning}
      outputBadges={<NodeOutputBadges nodeId={id} />}
    />
  );
}
