'use client';

import { type Node, type NodeProps } from '@xyflow/react';
import { Webhook } from 'lucide-react';
import type { WorkflowNodeData, WebhookNodeConfig } from '@/lib/workflows/types';
import { useWorkflowStore } from '@/lib/workflows/store';
import { BaseNode } from './base-node';
import { NodeExpandedContent, NodeOutputBadges } from './node-expanded-content';

export function WebhookNode({ id, data, selected }: NodeProps<Node<WorkflowNodeData>>) {
  const config = data.config as WebhookNodeConfig;
  const executeFromNode = useWorkflowStore((s) => s.executeFromNode);
  const isExecuting = useWorkflowStore((s) => s.isExecuting);

  const subtitle = config.url
    ? `${config.method} ${new URL(config.url).hostname}`
    : 'No URL configured';

  return (
    <BaseNode
      type="webhook"
      selected={!!selected}
      label={data.label}
      subtitle={<span className="truncate max-w-[200px]">{subtitle}</span>}
      icon={<Webhook className="h-5 w-5" />}
      hasTarget={true}
      hasSource={true}
      nodeId={id}
      inputSlots={[
        { id: 'input', label: 'Input', accepts: ['any'], multiple: true, optional: true, hint: 'Data to include in request' },
      ]}
      content={<NodeExpandedContent nodeId={id} type="webhook" config={config} />}
      onPlay={() => executeFromNode(id)}
      isRunning={isExecuting}
      outputBadges={<NodeOutputBadges nodeId={id} />}
    />
  );
}
