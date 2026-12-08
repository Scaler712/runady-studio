'use client';

import { useWorkflowStore } from '@/lib/workflows/store';
import type { AgentNodeConfig, AgentMode } from '@/lib/workflows/types';
import { LLM_MODELS } from '@/lib/workflows/constants';
import { AGENT_MODES } from '@/lib/workflows/agent-modes';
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
import {
  PenLine, Shuffle, Film, Camera, Sparkles, Frame,
  AudioLines, Search,
} from 'lucide-react';

// Map icon names to components
const ICON_MAP: Record<string, React.ReactNode> = {
  PenLine: <PenLine className="h-4 w-4" />,
  Shuffle: <Shuffle className="h-4 w-4" />,
  Film: <Film className="h-4 w-4" />,
  Camera: <Camera className="h-4 w-4" />,
  Sparkles: <Sparkles className="h-4 w-4" />,
  Frame: <Frame className="h-4 w-4" />,
  AudioLines: <AudioLines className="h-4 w-4" />,
  Search: <Search className="h-4 w-4" />,
};

const MODE_ORDER: AgentMode[] = [
  'script_writer', 'prompt_variation', 'image_agent',
  'clean_prompting', 'grab_frame', 'extract_audio', 'analyze_input',
];

export function AgentConfig({ nodeId }: { nodeId: string }) {
  const nodes = useWorkflowStore((s) => s.nodes);
  const updateNodeConfig = useWorkflowStore((s) => s.updateNodeConfig);
  const node = nodes.find((n) => n.id === nodeId);
  if (!node) return null;

  const config = node.data.config as AgentNodeConfig;

  const update = (changes: Partial<AgentNodeConfig>) => {
    updateNodeConfig(nodeId, changes);
  };

  const models = LLM_MODELS[config.provider] || [];

  return (
    <div className="space-y-6">
      {/* Mode Picker */}
      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Agent Mode</span>
        <p className="text-[11px] text-[#CDCDCD]">Select a specialized mode — each has expert knowledge and curated tools</p>
        <div className="grid grid-cols-2 gap-2">
          {MODE_ORDER.map((modeId) => {
            const mode = AGENT_MODES[modeId];
            const isSelected = config.mode === modeId;

            return (
              <button
                key={modeId}
                type="button"
                onClick={() => update({ mode: modeId })}
                className={`flex items-start gap-2.5 px-3 py-2.5 rounded-xl border-2 transition-all duration-150 text-left ${
                  isSelected
                    ? 'border-[#374151] bg-[#222]'
                    : 'border-[#333] bg-[#222] hover:border-[#D1D5DB] hover:bg-[#222]'
                }`}
              >
                <div className={`flex-shrink-0 mt-0.5 ${isSelected ? 'text-[#ccc]' : 'text-[#666]'}`}>
                  {ICON_MAP[mode.icon] || <Sparkles className="h-4 w-4" />}
                </div>
                <div className="min-w-0">
                  <p className={`text-[12px] font-semibold leading-tight ${isSelected ? 'text-[#e0e0e0]' : 'text-[#888]'}`}>
                    {mode.label}
                  </p>
                  <p className="text-[10px] text-[#ABABAB] leading-tight mt-0.5">
                    {mode.description}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="h-px bg-[#2a2a2a]" />

      {/* Model section */}
      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Model</span>
        <div className="space-y-2">
          <Label className="text-[13px] text-[#e0e0e0]">Provider</Label>
          <Select
            value={config.provider}
            onValueChange={(v) => {
              const provider = v as AgentNodeConfig['provider'];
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

      {/* Goal section */}
      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Goal</span>

        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <Label className="text-[13px] text-[#e0e0e0]">Goal From Input</Label>
            <p className="text-[11px] text-[#CDCDCD]">Use goal from connected node</p>
          </div>
          <Switch
            checked={config.goalFromInput ?? false}
            onCheckedChange={(v) => update({ goalFromInput: v })}
          />
        </div>

        {!config.goalFromInput && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label className="text-[13px] text-[#e0e0e0]">Goal</Label>
              <VariablePicker nodeId={nodeId} onInsert={(v) => update({ goal: (config.goal || '') + v })} />
            </div>
            <Textarea
              value={config.goal}
              onChange={(e) => update({ goal: e.target.value })}
              placeholder="Create a 3-variation ad campaign with product images and social media captions..."
              className="bg-[#222] border-[#333] text-[#e0e0e0] min-h-[100px] text-[13px] font-mono rounded-xl focus:ring-1 focus:ring-[#D4D4D4] focus:border-[#444] transition-shadow"
              rows={4}
            />
            <p className="text-[11px] text-[#CDCDCD]">
              Describe what the agent should accomplish. It will plan and use tools autonomously.
            </p>
          </div>
        )}

        {config.goalFromInput && (
          <div className="rounded-xl border border-[#333] bg-[#222] px-4 py-3">
            <p className="text-[11px] text-[#CDCDCD]">Goal will come from a connected upstream node</p>
          </div>
        )}
      </div>

      <div className="h-px bg-[#2a2a2a]" />

      {/* Limits section */}
      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Limits</span>

        <div className="space-y-2">
          <Label className="text-[13px] text-[#e0e0e0]">
            Max Iterations: {config.maxIterations ?? 5}
          </Label>
          <Slider
            value={[config.maxIterations ?? 5]}
            onValueChange={([v]) => update({ maxIterations: v })}
            min={1}
            max={10}
            step={1}
            className="py-2"
          />
          <p className="text-[11px] text-[#CDCDCD]">
            How many reasoning+tool rounds the agent can take (safety cap)
          </p>
        </div>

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
            min={256}
            max={8192}
            value={config.maxTokens}
            onChange={(e) => update({ maxTokens: parseInt(e.target.value) || 4096 })}
            className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl text-[13px]"
          />
        </div>
      </div>
    </div>
  );
}
