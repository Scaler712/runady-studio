'use client';

import { useState, useCallback, useMemo } from 'react';
import { type Node, type NodeProps } from '@xyflow/react';
import { Cpu, ChevronDown, ChevronRight, Wrench } from 'lucide-react';
import type { WorkflowNodeData, AgentNodeConfig, AgentToolResult } from '@/lib/workflows/types';
import { LLM_MODELS, NODE_CATALOG } from '@/lib/workflows/constants';
import { AGENT_MODES } from '@/lib/workflows/agent-modes';
import { useWorkflowStore } from '@/lib/workflows/store';
import { BaseNode } from './base-node';
import { NodeExpandedContent, NodeOutputBadges } from './node-expanded-content';
import { InlineTextarea, FromInputBadge } from './node-inline-editor';
import { ModelChip } from './model-chip';

const AGENT_INPUT_SLOTS = NODE_CATALOG.find((n) => n.type === 'agent')?.inputSlots;

const TOOL_LABELS: Record<string, { label: string; color: string }> = {
  generate_text: { label: 'Text', color: 'bg-violet-100 text-violet-700' },
  generate_image: { label: 'Image', color: 'bg-pink-100 text-pink-700' },
  generate_video: { label: 'Video', color: 'bg-blue-100 text-blue-700' },
  generate_audio: { label: 'Audio', color: 'bg-amber-100 text-amber-700' },
  scrape_web: { label: 'Web', color: 'bg-cyan-100 text-cyan-700' },
  analyze_image: { label: 'Vision', color: 'bg-emerald-100 text-emerald-700' },
};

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

function ToolHistoryItem({ item }: { item: AgentToolResult }) {
  const [open, setOpen] = useState(false);
  const label = TOOL_LABELS[item.toolName]?.label || item.toolName;
  const isError = !!item.output?.error;

  return (
    <div className="border border-white/[0.08] rounded-lg overflow-hidden">
      <button
        onClick={(e) => { e.stopPropagation(); setOpen(!open); }}
        onPointerDownCapture={(e) => e.stopPropagation()}
        className="w-full flex items-center gap-1.5 px-2 py-1 text-[10px] hover:bg-white/[0.05] transition-colors"
      >
        {open ? <ChevronDown className="h-2.5 w-2.5 text-[#666]" /> : <ChevronRight className="h-2.5 w-2.5 text-[#666]" />}
        <Wrench className="h-2.5 w-2.5 text-[#666]" />
        <span className="font-medium text-[#ccc]">{label}</span>
        {isError && <span className="text-red-500 ml-auto">failed</span>}
      </button>
      {open && (
        <div className="px-2 pb-1.5 text-[9px] text-[#888] font-mono max-h-[60px] overflow-auto">
          {JSON.stringify(item.output, null, 1).slice(0, 200)}
        </div>
      )}
    </div>
  );
}

export function AgentNode({ id, data, selected }: NodeProps<Node<WorkflowNodeData>>) {
  const config = data.config as AgentNodeConfig;
  const updateNodeConfig = useWorkflowStore((s) => s.updateNodeConfig);
  const nodeStatus = useWorkflowStore((s) => s.execution?.nodeStates?.[id]?.status);
  const nodeOutput = useWorkflowStore((s) => s.execution?.nodeStates?.[id]?.output);
  const [showHistory, setShowHistory] = useState(false);

  const models = LLM_MODELS[config.provider] || [];
  const modelEntry = models.find((m) => m.value === config.model);
  const modelLabel = modelEntry?.label || config.model || 'No model';
  const currentModelValue = `${config.provider}:${config.model}`;

  // Get mode info
  const modeDef = AGENT_MODES[config.mode];
  const modeLabel = modeDef?.label || config.mode || 'Script Writer';

  const handleModelChange = useCallback((combinedValue: string) => {
    const [provider, ...modelParts] = combinedValue.split(':');
    const model = modelParts.join(':');
    updateNodeConfig(id, { provider: provider as AgentNodeConfig['provider'], model });
  }, [id, updateNodeConfig]);

  const executeSingleNode = useWorkflowStore((s) => s.executeSingleNode);
  const executeFromNode = useWorkflowStore((s) => s.executeFromNode);
  const isRunning = nodeStatus === 'running' || nodeStatus === 'polling';

  // Tool history from execution output
  const toolHistory = useMemo(() => {
    if (nodeOutput?.toolHistory && Array.isArray(nodeOutput.toolHistory)) {
      return nodeOutput.toolHistory as AgentToolResult[];
    }
    return config.toolHistory || [];
  }, [nodeOutput, config.toolHistory]);

  const inlineContent = (
    <div className="space-y-2.5">
      {/* Mode badge */}
      <div className="flex flex-wrap gap-1">
        <span className="px-2 py-0.5 text-[10px] font-semibold rounded-full bg-white/[0.08] text-[#ccc]">
          {modeLabel}
        </span>
        <span className="px-1.5 py-0.5 text-[9px] font-medium rounded-full bg-white/[0.08] text-[#888]">
          {config.maxIterations} iters
        </span>
      </div>

      {/* Goal */}
      {config.goalFromInput ? (
        <FromInputBadge label="Goal from connected input" />
      ) : (
        <InlineTextarea
          label="Goal"
          value={config.goal}
          onChange={(v) => updateNodeConfig(id, { goal: v })}
          placeholder="Create a 3-variation ad campaign with images and captions..."
          minRows={3}
          maxRows={8}
        />
      )}

      {/* Tool history (after execution) */}
      {toolHistory.length > 0 && (
        <div className="space-y-1">
          <button
            onClick={(e) => { e.stopPropagation(); setShowHistory(!showHistory); }}
            onPointerDownCapture={(e) => e.stopPropagation()}
            className="flex items-center gap-1 text-[10px] font-medium text-[#666] uppercase tracking-widest hover:text-[#ccc] transition-colors"
          >
            {showHistory ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
            Tool History ({toolHistory.length})
          </button>
          {showHistory && (
            <div className="space-y-1 max-h-[150px] overflow-y-auto">
              {toolHistory.map((item, i) => (
                <ToolHistoryItem key={i} item={item} />
              ))}
            </div>
          )}
        </div>
      )}

      <NodeExpandedContent nodeId={id} type="agent" config={config} outputOnly />
    </div>
  );

  return (
    <BaseNode
      type="agent"
      selected={!!selected}
      label={data.label}
      icon={<Cpu className="h-5 w-5" />}
      hasTarget={true}
      hasSource={true}
      isConfigured={!!config.goal || config.goalFromInput}
      nodeId={id}
      inputSlots={AGENT_INPUT_SLOTS}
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
    />
  );
}
