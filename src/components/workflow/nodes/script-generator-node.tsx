'use client';

import { type Node, type NodeProps } from '@xyflow/react';
import { FileText } from 'lucide-react';
import type { WorkflowNodeData, ScriptGeneratorNodeConfig } from '@/lib/workflows/types';
import { NODE_CATALOG } from '@/lib/workflows/constants';
import { useWorkflowStore } from '@/lib/workflows/store';

const SCRIPT_GEN_INPUT_SLOTS = NODE_CATALOG.find((n) => n.type === 'script_generator')?.inputSlots;
import { BaseNode } from './base-node';
import { NodeExpandedContent, NodeOutputBadges } from './node-expanded-content';
import { InlineTextarea, FromInputBadge } from './node-inline-editor';

export function ScriptGeneratorNode({ id, data, selected }: NodeProps<Node<WorkflowNodeData>>) {
  const config = data.config as ScriptGeneratorNodeConfig;
  const updateNodeConfig = useWorkflowStore((s) => s.updateNodeConfig);
  const nodeStatus = useWorkflowStore((s) => s.execution?.nodeStates?.[id]?.status);

  const hookCount = (config.hookTypes?.length || 0) * (config.hooksPerType || 5);
  const subtitle = hookCount > 0 ? `${hookCount} hooks` : 'Not configured';
  const executeSingleNode = useWorkflowStore((s) => s.executeSingleNode);
  const executeFromNode = useWorkflowStore((s) => s.executeFromNode);
  const isRunning = nodeStatus === 'running' || nodeStatus === 'polling';

  const inlineContent = (
    <div className="space-y-2.5">
      {config.textFromInput ? (
        <FromInputBadge label="Product info from connected input" />
      ) : (
        <InlineTextarea
          label="Product Description"
          value={config.productDescription}
          onChange={(v) => updateNodeConfig(id, { productDescription: v })}
          placeholder="Describe your product or service..."
          minRows={3}
          maxRows={8}
        />
      )}
      <NodeExpandedContent nodeId={id} type="script_generator" config={config} outputOnly />
    </div>
  );

  return (
    <BaseNode
      type="script_generator"
      selected={!!selected}
      label={data.label}
      subtitle={subtitle}
      icon={<FileText className="h-5 w-5" />}
      hasTarget={true}
      hasSource={true}
      isConfigured={!!config.productDescription || config.textFromInput}
      nodeId={id}
      inputSlots={SCRIPT_GEN_INPUT_SLOTS}
      content={inlineContent}
      onPlay={() => executeSingleNode(id)}
      onRunDownstream={() => executeFromNode(id)}
      isRunning={isRunning}
      outputBadges={<NodeOutputBadges nodeId={id} />}
    />
  );
}
