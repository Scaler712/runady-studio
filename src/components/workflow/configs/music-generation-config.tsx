'use client';

import { useWorkflowStore } from '@/lib/workflows/store';
import type { MusicGenerationNodeConfig } from '@/lib/workflows/types';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Slider } from '@/components/ui/slider';

export function MusicGenerationConfig({ nodeId }: { nodeId: string }) {
  const nodes = useWorkflowStore((s) => s.nodes);
  const updateNodeConfig = useWorkflowStore((s) => s.updateNodeConfig);
  const node = nodes.find((n) => n.id === nodeId);
  if (!node) return null;

  const config = node.data.config as MusicGenerationNodeConfig;
  const update = (changes: Partial<MusicGenerationNodeConfig>) => updateNodeConfig(nodeId, changes);

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Prompt</span>
        <div className="space-y-2">
          <Label className="text-[13px] text-[#e0e0e0]">Describe the music</Label>
          <textarea
            value={config.prompt}
            onChange={(e) => update({ prompt: e.target.value })}
            disabled={config.promptFromInput}
            placeholder="upbeat synth pop, 120bpm, energetic drums, bright piano lead — 30 seconds, loopable"
            rows={4}
            className="w-full bg-[#222] border border-[#333] text-[#e0e0e0] rounded-xl px-3 py-2 text-[13px] resize-none disabled:opacity-50"
          />
        </div>
        <div className="flex items-center justify-between rounded-xl bg-[#222] px-3 py-2 border border-[#333]">
          <Label className="text-[13px] text-[#e0e0e0]">Use prompt from input</Label>
          <input
            type="checkbox"
            checked={config.promptFromInput}
            onChange={(e) => update({ promptFromInput: e.target.checked })}
            className="h-4 w-4"
          />
        </div>
        {config.promptFromInput && (
          <p className="text-[11px] text-[#CDCDCD]">
            Pulls the prompt from the connected upstream text/LLM node.
          </p>
        )}
      </div>

      <div className="h-px bg-[#2a2a2a]" />

      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Length</span>
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label className="text-[13px] text-[#e0e0e0]">Duration</Label>
            <span className="text-[11px] text-[#ABABAB]">{config.duration}s</span>
          </div>
          <Slider
            min={5}
            max={300}
            step={5}
            value={[config.duration]}
            onValueChange={(v) => update({ duration: v[0] })}
          />
          <Input
            type="number"
            min={5}
            max={300}
            value={config.duration}
            onChange={(e) => update({ duration: parseInt(e.target.value || '30', 10) })}
            className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px]"
          />
        </div>
      </div>
    </div>
  );
}
