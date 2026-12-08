'use client';

import { type Node, type NodeProps } from '@xyflow/react';
import { User } from 'lucide-react';
import type { WorkflowNodeData, InfluencerNodeConfig } from '@/lib/workflows/types';
import { NODE_CATALOG } from '@/lib/workflows/constants';
import { useWorkflowStore } from '@/lib/workflows/store';

const INFLUENCER_INPUT_SLOTS = NODE_CATALOG.find((n) => n.type === 'influencer')?.inputSlots;
import { BaseNode } from './base-node';
import { NodeExpandedContent, NodeOutputBadges } from './node-expanded-content';
import { InlineTextarea, FromInputBadge } from './node-inline-editor';

export function InfluencerNode({ id, data, selected }: NodeProps<Node<WorkflowNodeData>>) {
  const config = data.config as InfluencerNodeConfig;
  const updateNodeConfig = useWorkflowStore((s) => s.updateNodeConfig);
  const nodeStatus = useWorkflowStore((s) => s.execution?.nodeStates?.[id]?.status);

  let subtitle = 'Not configured';
  if (config.characterId && config.characterName) {
    subtitle = config.mode === 'generate'
      ? `${config.characterName} • Generate`
      : config.characterName;
  } else if (config.mode === 'generate') {
    subtitle = 'Generate mode';
  }

  const executeSingleNode = useWorkflowStore((s) => s.executeSingleNode);
  const executeFromNode = useWorkflowStore((s) => s.executeFromNode);
  const isRunning = nodeStatus === 'running' || nodeStatus === 'polling';

  const inlineContent = (
    <div className="space-y-2.5">
      {config.promptFromInput ? (
        <FromInputBadge label="Prompt from connected input" />
      ) : (
        <InlineTextarea
          label="Prompt"
          value={config.prompt}
          onChange={(v) => updateNodeConfig(id, { prompt: v })}
          placeholder="Describe the scene for the influencer..."
          minRows={3}
          maxRows={8}
        />
      )}
      <NodeExpandedContent nodeId={id} type="influencer" config={config} outputOnly />
    </div>
  );

  return (
    <BaseNode
      type="influencer"
      selected={!!selected}
      label={data.label}
      subtitle={subtitle}
      icon={<User className="h-5 w-5" />}
      hasTarget={true}
      hasSource={true}
      isConfigured={!!config.characterId}
      nodeId={id}
      inputSlots={INFLUENCER_INPUT_SLOTS}
      content={inlineContent}
      onPlay={() => executeSingleNode(id)}
      onRunDownstream={() => executeFromNode(id)}
      isRunning={isRunning}
      outputBadges={<NodeOutputBadges nodeId={id} />}
    />
  );
}
