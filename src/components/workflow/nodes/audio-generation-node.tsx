'use client';

import { useCallback } from 'react';
import { type Node, type NodeProps } from '@xyflow/react';
import { Mic } from 'lucide-react';
import type { WorkflowNodeData, AudioGenerationNodeConfig } from '@/lib/workflows/types';
import { NODE_CATALOG } from '@/lib/workflows/constants';
import { useWorkflowStore } from '@/lib/workflows/store';
import { BaseNode } from './base-node';
import { NodeExpandedContent, NodeOutputBadges } from './node-expanded-content';
import { InlineTextarea, FromInputBadge } from './node-inline-editor';
import { ModelChip } from './model-chip';

const AUDIO_INPUT_SLOTS = NODE_CATALOG.find((n) => n.type === 'audio_generation')?.inputSlots;

const AUDIO_PROVIDER_OPTIONS = [
  { value: 'elevenlabs', label: 'ElevenLabs' },
  { value: 'chatterbox', label: 'Chatterbox' },
  { value: 'minimax', label: 'MiniMax' },
];

export function AudioGenerationNode({ id, data, selected }: NodeProps<Node<WorkflowNodeData>>) {
  const config = data.config as AudioGenerationNodeConfig;
  const updateNodeConfig = useWorkflowStore((s) => s.updateNodeConfig);
  const nodeStatus = useWorkflowStore((s) => s.execution?.nodeStates?.[id]?.status);

  // Build a richer subtitle from voice metadata
  const subtitle = config.voiceName
    ? config.voiceTags?.length
      ? `${config.voiceName} · ${config.voiceTags.slice(0, 2).join(', ')}`
      : config.voiceName
    : 'Select voice';

  const executeSingleNode = useWorkflowStore((s) => s.executeSingleNode);
  const executeFromNode = useWorkflowStore((s) => s.executeFromNode);
  const isRunning = nodeStatus === 'running' || nodeStatus === 'polling';

  const handleProviderChange = useCallback((value: string) => {
    updateNodeConfig(id, { provider: value as AudioGenerationNodeConfig['provider'] });
  }, [id, updateNodeConfig]);

  const inlineContent = (
    <div className="space-y-2.5">
      {config.textFromInput ? (
        <FromInputBadge label="Text from connected input" />
      ) : (
        <InlineTextarea
          label="Text Template"
          value={config.textTemplate}
          onChange={(v) => updateNodeConfig(id, { textTemplate: v })}
          placeholder="The script text to convert to speech..."
          minRows={3}
          maxRows={8}
        />
      )}
      <NodeExpandedContent nodeId={id} type="audio_generation" config={config} outputOnly />
    </div>
  );

  return (
    <BaseNode
      type="audio_generation"
      selected={!!selected}
      label={data.label}
      subtitle={subtitle}
      icon={<Mic className="h-5 w-5" />}
      hasTarget={true}
      hasSource={true}
      isConfigured={!!config.voiceId || config.textFromInput}
      nodeId={id}
      inputSlots={AUDIO_INPUT_SLOTS}
      content={inlineContent}
      onPlay={() => executeSingleNode(id)}
      onRunDownstream={() => executeFromNode(id)}
      isRunning={isRunning}
      outputBadges={<NodeOutputBadges nodeId={id} />}
      modelSelector={
        <ModelChip
          value={config.provider}
          onChange={handleProviderChange}
          options={AUDIO_PROVIDER_OPTIONS}
        />
      }
    />
  );
}
