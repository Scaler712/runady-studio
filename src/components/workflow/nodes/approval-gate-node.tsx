'use client';

import { type Node, type NodeProps } from '@xyflow/react';
import { ShieldCheck } from 'lucide-react';
import type { WorkflowNodeData, ApprovalGateNodeConfig } from '@/lib/workflows/types';
import { useWorkflowStore } from '@/lib/workflows/store';
import { BaseNode } from './base-node';
import { NodeExpandedContent, NodeOutputBadges } from './node-expanded-content';

export function ApprovalGateNode({ id, data, selected }: NodeProps<Node<WorkflowNodeData>>) {
  const config = data.config as ApprovalGateNodeConfig;
  const executeFromNode = useWorkflowStore((s) => s.executeFromNode);
  const isExecuting = useWorkflowStore((s) => s.isExecuting);

  const subtitle = config.autoApproveAfter > 0
    ? `Auto-approve after ${config.autoApproveAfter}h`
    : 'Manual approval required';

  return (
    <BaseNode
      type="approval_gate"
      selected={!!selected}
      label={data.label}
      subtitle={subtitle}
      icon={<ShieldCheck className="h-5 w-5" />}
      hasTarget={true}
      hasSource={true}
      nodeId={id}
      inputSlots={[
        { id: 'input', label: 'Input', accepts: ['any'], multiple: true, optional: true, hint: 'Data to review' },
      ]}
      content={<NodeExpandedContent nodeId={id} type="approval_gate" config={config} />}
      onPlay={() => executeFromNode(id)}
      isRunning={isExecuting}
      outputBadges={<NodeOutputBadges nodeId={id} />}
    />
  );
}
