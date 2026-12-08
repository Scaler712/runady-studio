'use client';

import { useWorkflowStore } from '@/lib/workflows/store';
import type { TextSplitterNodeConfig } from '@/lib/workflows/types';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { LLM_MODELS } from '@/lib/workflows/constants';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

export function TextSplitterConfig({ nodeId }: { nodeId: string }) {
  const nodes = useWorkflowStore((s) => s.nodes);
  const updateNodeConfig = useWorkflowStore((s) => s.updateNodeConfig);
  const node = nodes.find((n) => n.id === nodeId);
  if (!node) return null;

  const config = node.data.config as TextSplitterNodeConfig;

  const update = (changes: Partial<TextSplitterNodeConfig>) => {
    updateNodeConfig(nodeId, changes);
  };

  const models = LLM_MODELS[config.provider] || [];

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Split Settings</span>

        <div className="space-y-2">
          <Label className="text-[13px] text-[#e0e0e0]">Number of outputs</Label>
          <Select
            value={String(config.splitCount)}
            onValueChange={(v) => update({ splitCount: parseInt(v) })}
          >
            <SelectTrigger className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px] hover:shadow-sm transition-all duration-150">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-[#1e1e1e] border-[#333] rounded-xl shadow-xl">
              {[1, 2, 3, 4, 5].map((n) => (
                <SelectItem key={n} value={String(n)}>
                  {n} {n === 1 ? 'prompt' : 'prompts'}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-[11px] text-[#CDCDCD]">
            AI will split the input text into this many separate prompts
          </p>
        </div>

        <div className="space-y-2">
          <Label className="text-[13px] text-[#e0e0e0]">Creative instruction</Label>
          <Textarea
            value={config.instruction}
            onChange={(e) => update({ instruction: e.target.value })}
            placeholder="e.g., Split into 3 scenes: hook, demo, CTA..."
            rows={3}
            className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl text-[13px] resize-none"
          />
          <p className="text-[11px] text-[#CDCDCD]">
            Optional direction for how to split the text
          </p>
        </div>
      </div>

      <div className="h-px bg-[#2a2a2a]" />

      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">AI Model</span>

        <div className="space-y-2">
          <Label className="text-[13px] text-[#e0e0e0]">Provider</Label>
          <Select
            value={config.provider}
            onValueChange={(v) => {
              const newProvider = v as TextSplitterNodeConfig['provider'];
              const newModels = LLM_MODELS[newProvider] || [];
              update({
                provider: newProvider,
                model: newModels[0]?.value || config.model,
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

        <div className="space-y-2">
          <Label className="text-[13px] text-[#e0e0e0]">Model</Label>
          <Select value={config.model} onValueChange={(v) => update({ model: v })}>
            <SelectTrigger className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px] hover:shadow-sm transition-all duration-150">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-[#1e1e1e] border-[#333] rounded-xl shadow-xl">
              {models.map((m) => (
                <SelectItem key={m.value} value={m.value}>
                  {m.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
    </div>
  );
}
