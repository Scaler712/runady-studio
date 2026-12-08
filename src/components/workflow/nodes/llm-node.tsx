'use client';

import { useState, useCallback, useMemo } from 'react';
import { type Node, type NodeProps } from '@xyflow/react';
import { BrainCircuit, ChevronDown, ChevronRight } from 'lucide-react';
import type { WorkflowNodeData, LLMNodeConfig } from '@/lib/workflows/types';
import { LLM_MODELS, NODE_CATALOG } from '@/lib/workflows/constants';
import { useWorkflowStore } from '@/lib/workflows/store';
import { BaseNode } from './base-node';
import { NodeExpandedContent, NodeOutputBadges } from './node-expanded-content';
import { InlineTextarea, FromInputBadge } from './node-inline-editor';
import { ModelChip, TokenBadge } from './model-chip';

const LLM_INPUT_SLOTS = NODE_CATALOG.find((n) => n.type === 'llm')?.inputSlots;

// Flatten provider:model into a single select list
function getModelOptions() {
  const options: { value: string; label: string }[] = [];
  for (const [provider, models] of Object.entries(LLM_MODELS)) {
    const providerLabel = provider === 'anthropic' ? 'Anthropic' : 'OpenAI';
    for (const m of models) {
      options.push({
        value: `${provider}:${m.value}`,
        label: `${m.label} (${providerLabel})`,
      });
    }
  }
  return options;
}

const MODEL_OPTIONS = getModelOptions();

export function LLMNode({ id, data, selected }: NodeProps<Node<WorkflowNodeData>>) {
  const config = data.config as LLMNodeConfig;
  const updateNodeConfig = useWorkflowStore((s) => s.updateNodeConfig);
  const nodeStatus = useWorkflowStore((s) => s.execution?.nodeStates?.[id]?.status);
  const nodeOutput = useWorkflowStore((s) => s.execution?.nodeStates?.[id]?.output);
  const [showSystem, setShowSystem] = useState(!!config.systemPrompt);

  const models = LLM_MODELS[config.provider] || [];
  const modelEntry = models.find((m) => m.value === config.model);
  const modelLabel = modelEntry?.label || config.model || 'No model';

  const currentModelValue = `${config.provider}:${config.model}`;

  const handleModelChange = useCallback((combinedValue: string) => {
    const [provider, ...modelParts] = combinedValue.split(':');
    const model = modelParts.join(':');
    updateNodeConfig(id, { provider: provider as LLMNodeConfig['provider'], model });
  }, [id, updateNodeConfig]);

  const executeSingleNode = useWorkflowStore((s) => s.executeSingleNode);
  const executeFromNode = useWorkflowStore((s) => s.executeFromNode);
  const isRunning = nodeStatus === 'running' || nodeStatus === 'polling';

  // Estimate token usage from prompts
  const estimatedInputTokens = useMemo(() => {
    let total = 0;
    if (config.systemPrompt) total += Math.ceil(config.systemPrompt.length / 4);
    if (config.userPrompt) total += Math.ceil(config.userPrompt.length / 4);
    return total;
  }, [config.systemPrompt, config.userPrompt]);

  // Token badge — show estimated tokens when there's prompt text, or output tokens after execution
  const tokenBadge = useMemo(() => {
    if (nodeStatus === 'completed' && nodeOutput) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const output = nodeOutput as Record<string, any>;
      let outputTokens = 0;
      for (const value of Object.values(output)) {
        if (typeof value === 'string') outputTokens += Math.ceil(value.length / 4);
      }
      if (outputTokens > 0) {
        return <TokenBadge inputTokens={outputTokens} maxTokens={config.maxTokens} />;
      }
    }
    if (estimatedInputTokens > 0) {
      return <TokenBadge inputTokens={estimatedInputTokens} maxTokens={config.maxTokens} />;
    }
    return null;
  }, [nodeStatus, nodeOutput, estimatedInputTokens, config.maxTokens]);

  const inlineContent = (
    <div className="space-y-2.5">
      {/* System prompt (collapsible) */}
      <button
        onClick={(e) => { e.stopPropagation(); setShowSystem(!showSystem); }}
        onPointerDownCapture={(e) => e.stopPropagation()}
        className="flex items-center gap-1 text-[10px] font-medium text-[#666] uppercase tracking-widest hover:text-[#ccc] transition-colors"
      >
        {showSystem ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
        System Prompt
      </button>
      {showSystem && (
        <InlineTextarea
          value={config.systemPrompt}
          onChange={(v) => updateNodeConfig(id, { systemPrompt: v })}
          placeholder="You are a creative copywriter..."
          minRows={2}
          maxRows={4}
        />
      )}

      {/* User prompt or "from input" badge */}
      {config.promptFromInput ? (
        <FromInputBadge label="Prompt from connected input" />
      ) : (
        <InlineTextarea
          label="User Prompt"
          value={config.userPrompt}
          onChange={(v) => updateNodeConfig(id, { userPrompt: v })}
          placeholder="Write a 30-second ad script..."
          minRows={3}
          maxRows={10}
        />
      )}

      {/* Output section (execution results only) */}
      <NodeExpandedContent nodeId={id} type="llm" config={config} outputOnly />
    </div>
  );

  return (
    <BaseNode
      type="llm"
      selected={!!selected}
      label={data.label}
      icon={<BrainCircuit className="h-5 w-5" />}
      hasTarget={true}
      hasSource={true}
      isConfigured={!!config.userPrompt || config.promptFromInput}
      nodeId={id}
      inputSlots={LLM_INPUT_SLOTS}
      content={inlineContent}
      onPlay={() => executeSingleNode(id)}
      onRunDownstream={() => executeFromNode(id)}
      isRunning={isRunning}
      outputBadges={<NodeOutputBadges nodeId={id} />}
      modelSelector={
        <ModelChip
          value={currentModelValue}
          onChange={handleModelChange}
          options={MODEL_OPTIONS}
          displayLabel={modelLabel}
        />
      }
      tokenBadge={tokenBadge}
    />
  );
}
