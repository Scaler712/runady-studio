'use client';

import { useCallback } from 'react';
import { type Node, type NodeProps } from '@xyflow/react';
import { Image, Loader2 } from 'lucide-react';
import type { WorkflowNodeData, ImageGenerationNodeConfig } from '@/lib/workflows/types';
import { IMAGE_MODELS, NODE_CATALOG } from '@/lib/workflows/constants';
import { useWorkflowStore } from '@/lib/workflows/store';
import { BaseNode } from './base-node';
import { NodeExpandedContent, NodeOutputBadges } from './node-expanded-content';
import { ModelChip } from './model-chip';

const IMAGE_MODEL_OPTIONS = IMAGE_MODELS.map((m) => ({ value: m.value, label: m.label }));
const IMAGE_GEN_INPUT_SLOTS = NODE_CATALOG.find((n) => n.type === 'image_generation')?.inputSlots;

export function ImageGenerationNode({ id, data, selected }: NodeProps<Node<WorkflowNodeData>>) {
  const config = data.config as ImageGenerationNodeConfig;
  const updateNodeConfig = useWorkflowStore((s) => s.updateNodeConfig);
  const executeSingleNode = useWorkflowStore((s) => s.executeSingleNode);
  const executeFromNode = useWorkflowStore((s) => s.executeFromNode);

  const nodeState = useWorkflowStore((s) => s.execution?.nodeStates?.[id]);
  const nodeStatus = nodeState?.status;
  const isRunning = nodeStatus === 'running' || nodeStatus === 'polling';
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const output = nodeState?.output as Record<string, any> | undefined;
  const hasOutput = nodeStatus === 'completed' && !!output && !!(output.url || output.urls);

  const modelEntry = IMAGE_MODELS.find((m) => m.value === config.model);
  const modelLabel = modelEntry?.label || config.model;
  const subtitle = `${config.aspectRatio} · ${config.resolution}`;

  const handleModelChange = useCallback((value: string) => {
    updateNodeConfig(id, { model: value });
  }, [id, updateNodeConfig]);

  // Two-state rendering:
  //   State A (before gen): input slots + model chip + Run
  //   State B (after gen):  full-bleed output via NodeExpandedContent fullBleed
  const inlineContent = hasOutput ? (
    <NodeExpandedContent nodeId={id} type="image_generation" config={config} outputOnly fullBleed />
  ) : isRunning ? (
    <div className="h-[100px] rounded-lg bg-[#222] border border-white/[0.08] flex flex-col items-center justify-center gap-2">
      <Loader2 className="h-5 w-5 animate-spin text-[#666]" />
      <span className="text-[11px] text-[#666] font-medium tracking-[-0.01em]">Generating image…</span>
    </div>
  ) : undefined;

  return (
    <BaseNode
      type="image_generation"
      selected={!!selected}
      label={data.label}
      subtitle={subtitle}
      icon={<Image className="h-5 w-5" />}
      hasTarget={true}
      hasSource={true}
      isConfigured={!!config.prompt || config.promptFromInput}
      nodeId={id}
      inputSlots={IMAGE_GEN_INPUT_SLOTS}
      hideSlotLabels={hasOutput || isRunning}
      content={inlineContent}
      defaultWidth={420}
      resizable={false}
      autoHeight
      onPlay={() => executeSingleNode(id)}
      onRunDownstream={() => executeFromNode(id)}
      isRunning={isRunning}
      outputBadges={<NodeOutputBadges nodeId={id} />}
      modelSelector={
        <ModelChip
          value={config.model}
          onChange={handleModelChange}
          options={IMAGE_MODEL_OPTIONS}
          displayLabel={modelLabel}
        />
      }
    />
  );
}
