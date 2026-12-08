'use client';

import { type Node, type NodeProps } from '@xyflow/react';
import { RefreshCw } from 'lucide-react';
import type { WorkflowNodeData, RemakeVideoNodeConfig } from '@/lib/workflows/types';
import { NODE_CATALOG } from '@/lib/workflows/constants';
import { BaseNode } from './base-node';
import { NodeExpandedContent, NodeOutputBadges } from './node-expanded-content';

const MODEL_LABELS: Record<string, string> = {
  'veo-3': 'Veo 3',
  'veo-3-fast': 'Veo 3 Fast',
  'veo-3.1': 'Veo 3.1',
  'veo-3-1-fast': 'Veo 3.1 Fast',
  'kling-pro': 'Kling v3 Pro',
  'kling-standard': 'Kling v3 Standard',
};

const REMAKE_VIDEO_INPUT_SLOTS = NODE_CATALOG.find((n) => n.type === 'video_remake')?.inputSlots;

export function RemakeVideoNode({ id, data, selected }: NodeProps<Node<WorkflowNodeData>>) {
  const config = data.config as RemakeVideoNodeConfig;
  const subtitle = MODEL_LABELS[config.model] || config.model;

  return (
    <BaseNode
      type="video_remake"
      selected={!!selected}
      label={data.label}
      subtitle={subtitle}
      icon={<RefreshCw className="h-5 w-5" />}
      hasTarget={true}
      hasSource={true}
      inputSlots={REMAKE_VIDEO_INPUT_SLOTS}
      nodeId={id}
      content={<NodeExpandedContent nodeId={id} type="video_remake" config={config} />}
      outputBadges={<NodeOutputBadges nodeId={id} />}
    />
  );
}
