'use client';

import { type Node, type NodeProps } from '@xyflow/react';
import { Timer } from 'lucide-react';
import type { WorkflowNodeData, DelayNodeConfig } from '@/lib/workflows/types';
import { useWorkflowStore } from '@/lib/workflows/store';
import { BaseNode } from './base-node';
import { NodeExpandedContent, NodeOutputBadges } from './node-expanded-content';

export function DelayNode({ id, data, selected }: NodeProps<Node<WorkflowNodeData>>) {
  const config = data.config as DelayNodeConfig;
  const executeFromNode = useWorkflowStore((s) => s.executeFromNode);
  const isExecuting = useWorkflowStore((s) => s.isExecuting);

  const subtitle = `${config.duration} ${config.unit}`;

  return (
    <BaseNode
      type="delay"
      selected={!!selected}
      label={data.label}
      subtitle={subtitle}
      icon={<Timer className="h-5 w-5" />}
      hasTarget={true}
      hasSource={true}
      nodeId={id}
      inputSlots={[
        { id: 'input', label: 'Input', accepts: ['any'], multiple: true, optional: true, hint: 'Pass-through data' },
      ]}
      content={<NodeExpandedContent nodeId={id} type="delay" config={config} />}
      onPlay={() => executeFromNode(id)}
      isRunning={isExecuting}
      outputBadges={<NodeOutputBadges nodeId={id} />}
    />
  );
}
