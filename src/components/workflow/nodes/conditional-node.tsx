'use client';

import { type Node, type NodeProps } from '@xyflow/react';
import { GitBranch } from 'lucide-react';
import type { WorkflowNodeData, ConditionalNodeConfig } from '@/lib/workflows/types';
import { useWorkflowStore } from '@/lib/workflows/store';
import { BaseNode } from './base-node';
import { NodeExpandedContent, NodeOutputBadges } from './node-expanded-content';

export function ConditionalNode({ id, data, selected }: NodeProps<Node<WorkflowNodeData>>) {
  const config = data.config as ConditionalNodeConfig;
  const executeFromNode = useWorkflowStore((s) => s.executeFromNode);
  const isExecuting = useWorkflowStore((s) => s.isExecuting);

  const subtitle = config.mode === 'expression'
    ? config.expression || 'No condition set'
    : `${config.field} ${config.mode.replace('_', ' ')} ${config.compareValue}`;

  return (
    <BaseNode
      type="conditional"
      selected={!!selected}
      label={data.label}
      subtitle={<span className="truncate max-w-[200px]">{subtitle}</span>}
      icon={<GitBranch className="h-5 w-5" />}
      hasTarget={true}
      hasSource={true}
      nodeId={id}
      inputSlots={[
        { id: 'input', label: 'Input', accepts: ['any'], multiple: false, optional: false, hint: 'Data to evaluate' },
      ]}
      outputSlots={[
        { id: 'true', label: 'True', type: 'any' },
        { id: 'false', label: 'False', type: 'any' },
      ]}
      content={<NodeExpandedContent nodeId={id} type="conditional" config={config} />}
      onPlay={() => executeFromNode(id)}
      isRunning={isExecuting}
      outputBadges={<NodeOutputBadges nodeId={id} />}
    />
  );
}
