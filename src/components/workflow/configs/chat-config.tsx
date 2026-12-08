'use client';

import { useWorkflowStore } from '@/lib/workflows/store';
import type { ChatNodeConfig } from '@/lib/workflows/types';
import { LLM_MODELS } from '@/lib/workflows/constants';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export function ChatConfig({ nodeId }: { nodeId: string }) {
  const node = useWorkflowStore((s) => s.nodes.find((n) => n.id === nodeId));
  const updateNodeConfig = useWorkflowStore((s) => s.updateNodeConfig);

  if (!node) return null;
  const config = node.data.config as ChatNodeConfig;

  const modelOptions = LLM_MODELS[config.provider] || [];

  return (
    <div className="space-y-6">
      {/* Model Section */}
      <div className="space-y-4">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Model</span>

        {/* Provider */}
        <div className="space-y-1.5">
          <Label className="text-[13px] text-[#e0e0e0]">Provider</Label>
          <Select
            value={config.provider}
            onValueChange={(v) => {
              const provider = v as 'anthropic' | 'openai';
              const models = LLM_MODELS[provider] || [];
              updateNodeConfig(nodeId, {
                provider,
                model: models[0]?.value || '',
              });
            }}
          >
            <SelectTrigger className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px] hover:shadow-sm transition-all duration-150">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-[#1e1e1e] border-[#333] rounded-xl shadow-xl">
              <SelectItem value="anthropic">Anthropic</SelectItem>
              <SelectItem value="openai">OpenAI</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Model */}
        <div className="space-y-1.5">
          <Label className="text-[13px] text-[#e0e0e0]">Model</Label>
          <Select
            value={config.model}
            onValueChange={(v) => updateNodeConfig(nodeId, { model: v })}
          >
            <SelectTrigger className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px] hover:shadow-sm transition-all duration-150">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-[#1e1e1e] border-[#333] rounded-xl shadow-xl">
              {modelOptions.map((m) => (
                <SelectItem key={m.value} value={m.value}>
                  {m.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="h-px bg-[#2a2a2a]" />

      {/* System Prompt Section */}
      <div className="space-y-4">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">System Prompt</span>

        <div className="space-y-1.5">
          <Label className="text-[13px] text-[#e0e0e0]">System Prompt</Label>
          <Textarea
            value={config.systemPrompt}
            onChange={(e) => updateNodeConfig(nodeId, { systemPrompt: e.target.value })}
            placeholder="Instructions for the AI assistant..."
            className="bg-[#222] border-[#333] text-[#e0e0e0] min-h-[100px] text-[13px] rounded-xl focus:ring-1 focus:ring-[#D4D4D4] focus:border-[#444] transition-shadow"
            rows={4}
          />
        </div>
      </div>

      {/* Info */}
      <div className="rounded-xl border border-[#333] bg-[#222] px-4 py-3">
        <p className="text-[11px] text-violet-700 leading-relaxed">
          Connect data sources (Text Notes, Content References, LLM outputs) to this chat node.
          Connected data will be used as context for the AI conversation.
        </p>
      </div>

      {/* Interactive Only banner */}
      <div className="rounded-xl border border-amber-800/30 bg-amber-900/20 px-4 py-3">
        <p className="text-[11px] text-amber-400 leading-relaxed">
          <span className="font-semibold">Interactive Only</span> — This node is for live chat and won&apos;t run during automated workflow execution.
        </p>
      </div>

      {/* Message count */}
      {(config.messages ?? []).length > 0 && (
        <div className="text-[11px] text-[#CDCDCD]">
          {(config.messages ?? []).length} message{(config.messages ?? []).length !== 1 ? 's' : ''} in conversation
        </div>
      )}
    </div>
  );
}
