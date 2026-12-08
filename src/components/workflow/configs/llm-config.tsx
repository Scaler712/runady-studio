'use client';

import { useWorkflowStore } from '@/lib/workflows/store';
import type { LLMNodeConfig } from '@/lib/workflows/types';
import { LLM_MODELS } from '@/lib/workflows/constants';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Slider } from '@/components/ui/slider';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { VariablePicker } from '../variable-picker';
import { SkillPicker } from '../skills/skill-picker';
import { EnhanceButton } from '../skills/enhance-button';
import { OperatorPicker } from './operator-picker';

export function LLMConfig({ nodeId }: { nodeId: string }) {
  const nodes = useWorkflowStore((s) => s.nodes);
  const updateNodeConfig = useWorkflowStore((s) => s.updateNodeConfig);
  const edges = useWorkflowStore((s) => s.edges);
  const node = nodes.find((n) => n.id === nodeId);
  if (!node) return null;

  const config = node.data.config as LLMNodeConfig;

  const hasTextPrompt = edges.some((e) => e.target === nodeId && e.targetHandle === 'text_prompt');
  const hasImageInput = edges.some((e) => e.target === nodeId && e.targetHandle === 'image_input');

  const update = (changes: Partial<LLMNodeConfig>) => {
    updateNodeConfig(nodeId, changes);
  };

  const models = LLM_MODELS[config.provider] || [];

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Model</span>
        <div className="space-y-2">
          <Label className="text-[13px] text-[#e0e0e0]">Provider</Label>
          <Select
            value={config.provider}
            onValueChange={(v) => {
              const provider = v as LLMNodeConfig['provider'];
              const firstModel = LLM_MODELS[provider]?.[0]?.value || '';
              update({ provider, model: firstModel });
            }}
          >
            <SelectTrigger className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px] hover:shadow-sm transition-all duration-150">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-[#1e1e1e] border-[#333] rounded-xl shadow-xl">
              <SelectItem value="anthropic">Anthropic (Claude)</SelectItem>
              <SelectItem value="openai">OpenAI (GPT)</SelectItem>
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

      <div className="h-px bg-[#2a2a2a]" />

      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Operator</span>
        <OperatorPicker
          value={config.operatorId}
          onApply={(op) =>
            update({
              operatorId: op.id,
              systemPrompt: op.system_prompt,
              provider: op.provider,
              model: op.model,
            })
          }
          onClear={() => update({ operatorId: undefined })}
        />
        <p className="text-[11px] text-[#CDCDCD]">
          Applies a saved AI worker — copies its instructions and model into this node.
        </p>
      </div>

      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Skill</span>
        <SkillPicker
          value={config.skillId}
          onChange={(skillId) => update({ skillId })}
        />
        <p className="text-[11px] text-[#CDCDCD]">
          When set, the skill&apos;s system prompt REPLACES the one below at execution time
        </p>
      </div>

      <div className="h-px bg-[#2a2a2a]" />

      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Prompt</span>
        <div className="space-y-2">
          <Label className="text-[13px] text-[#e0e0e0]">System Prompt</Label>
          <Textarea
            value={config.systemPrompt}
            onChange={(e) => update({ systemPrompt: e.target.value })}
            placeholder="You are a creative copywriter specializing in social media ad scripts..."
            className="bg-[#222] border-[#333] text-[#e0e0e0] min-h-[80px] text-[13px] rounded-xl focus:ring-1 focus:ring-[#D4D4D4] focus:border-[#444] transition-shadow"
            rows={3}
            disabled={!!config.skillId}
          />
          <p className="text-[11px] text-[#CDCDCD]">
            {config.skillId
              ? 'Disabled — the selected Skill provides the system prompt at run time'
              : 'Instructions defining the AI\u2019s role and behavior'}
          </p>
        </div>

        {/* Prompt From Input */}
        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <Label className="text-[13px] text-[#e0e0e0]">Prompt From Input</Label>
            <p className="text-[11px] text-[#CDCDCD]">Use prompt from connected node</p>
          </div>
          <Switch
            checked={config.promptFromInput ?? false}
            onCheckedChange={(v) => update({ promptFromInput: v })}
          />
        </div>

        {!config.promptFromInput && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label className="text-[13px] text-[#e0e0e0]">User Prompt</Label>
              <div className="flex items-center gap-2">
                <EnhanceButton
                  prompt={config.userPrompt}
                  onEnhanced={(v) => update({ userPrompt: v })}
                  skillId={config.skillId}
                  targetModel={config.model}
                  compact
                />
                <VariablePicker nodeId={nodeId} onInsert={(v) => update({ userPrompt: (config.userPrompt || '') + v })} />
              </div>
            </div>
            <Textarea
              value={config.userPrompt}
              onChange={(e) => update({ userPrompt: e.target.value })}
              placeholder="Write a 30-second ad script for {{media-1.output.name}}..."
              className="bg-[#222] border-[#333] text-[#e0e0e0] min-h-[100px] text-[13px] font-mono rounded-xl focus:ring-1 focus:ring-[#D4D4D4] focus:border-[#444] transition-shadow"
              rows={4}
            />
            <p className="text-[11px] text-[#CDCDCD]">
              Use {'{{nodeId.output.field}}'} to reference upstream outputs
            </p>
          </div>
        )}

        {config.promptFromInput && (
          <div className="rounded-xl border border-[#333] bg-[#222] px-4 py-3">
            <p className="text-[11px] text-[#CDCDCD]">User prompt will come from a connected upstream node</p>
          </div>
        )}

        {/* Image From Input (Vision) */}
        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <Label className="text-[13px] text-[#e0e0e0]">Image From Input (Vision)</Label>
            <p className="text-[11px] text-[#CDCDCD]">Send upstream images to the LLM for visual analysis</p>
          </div>
          <Switch
            checked={config.imageFromInput ?? false}
            onCheckedChange={(v) => update({ imageFromInput: v })}
          />
        </div>

        {config.imageFromInput && (
          <div className="rounded-xl border border-[#333] bg-[#222] px-4 py-3">
            <p className="text-[11px] text-[#CDCDCD]">
              Up to 4 images from connected upstream nodes will be sent to the model. Uses GPT-4o (OpenAI) or Claude (Anthropic) vision.
            </p>
          </div>
        )}
      </div>

      <div className="h-px bg-[#2a2a2a]" />

      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Parameters</span>
        <div className="space-y-2">
          <Label className="text-[13px] text-[#e0e0e0]">
            Temperature: {(config.temperature ?? 0.7).toFixed(2)}
          </Label>
          <Slider
            value={[config.temperature ?? 0.7]}
            onValueChange={([v]) => update({ temperature: v })}
            min={0}
            max={1}
            step={0.05}
            className="py-2"
          />
          <p className="text-[11px] text-[#CDCDCD]">
            Lower = more focused, Higher = more creative
          </p>
        </div>

        <div className="space-y-2">
          <Label className="text-[13px] text-[#e0e0e0]">Max Tokens</Label>
          <Input
            type="number"
            min={100}
            max={8000}
            value={config.maxTokens}
            onChange={(e) => update({ maxTokens: parseInt(e.target.value) || 1000 })}
            className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl text-[13px]"
          />
        </div>
      </div>

      {(hasTextPrompt || hasImageInput) && (
        <div className="space-y-1.5 pt-2 border-t border-[#2a2a30]">
          <label className="text-[11px] text-[#555] uppercase tracking-wider">Connected Inputs</label>
          {hasTextPrompt && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#252530]">
              <div className="w-2 h-2 rounded-full bg-yellow-500" />
              <span className="text-[12px] text-[#999]">Text prompt from upstream node</span>
            </div>
          )}
          {hasImageInput && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#252530]">
              <div className="w-2 h-2 rounded-full bg-green-500" />
              <span className="text-[12px] text-[#999]">Image from upstream node</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
