'use client';

import { type Node, type NodeProps } from '@xyflow/react';
import { Download } from 'lucide-react';
import type { WorkflowNodeData, ExportNodeConfig } from '@/lib/workflows/types';
import { NODE_CATALOG } from '@/lib/workflows/constants';
import { BaseNode } from './base-node';
import { NodeExpandedContent, NodeOutputBadges } from './node-expanded-content';

const EXPORT_INPUT_SLOTS = NODE_CATALOG.find((n) => n.type === 'export')?.inputSlots;

export function ExportNode({ id, data, selected }: NodeProps<Node<WorkflowNodeData>>) {
  const config = data.config as ExportNodeConfig;
  const dest = config.destination === 'library' ? 'Library' : 'Download';
  const subtitle = `${dest} · ${config.format?.toUpperCase() || 'MP4'}`;

  return (
    <BaseNode
      type="export"
      selected={!!selected}
      label={data.label}
      subtitle={subtitle}
      icon={<Download className="h-5 w-5" />}
      hasTarget={true}
      hasSource={false}
      resizable={false}
      inputSlots={EXPORT_INPUT_SLOTS}
      nodeId={id}
      content={<NodeExpandedContent nodeId={id} type="export" config={config} />}
      outputBadges={<NodeOutputBadges nodeId={id} />}
    />
  );
}
