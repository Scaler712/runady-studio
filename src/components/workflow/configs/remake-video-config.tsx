'use client';

import { useWorkflowStore } from '@/lib/workflows/store';
import type { RemakeVideoNodeConfig } from '@/lib/workflows/types';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { VIDEO_MODELS, ASPECT_RATIOS } from '@/lib/workflows/constants';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

// Only show text-to-video models for Remake (since the generation step recreates from prompt)
const REMAKE_MODELS = VIDEO_MODELS.filter(
  (m) => m.type === 'text_to_video'
);

export function RemakeVideoConfig({ nodeId }: { nodeId: string }) {
  const nodes = useWorkflowStore((s) => s.nodes);
  const updateNodeConfig = useWorkflowStore((s) => s.updateNodeConfig);
  const node = nodes.find((n) => n.id === nodeId);
  if (!node) return null;

  const config = node.data.config as RemakeVideoNodeConfig;

  const update = (changes: Partial<RemakeVideoNodeConfig>) => {
    updateNodeConfig(nodeId, changes);
  };

  // Get duration options for the currently selected model
  const selectedModel = VIDEO_MODELS.find((m) => m.value === config.model);
  const modelDurations = selectedModel?.durations || [4, 8, 12];
  const currentDurationValid = modelDurations.includes(config.duration);

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Source</span>
        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <Label className="text-[13px] text-[#e0e0e0]">Video From Input</Label>
            <p className="text-[11px] text-[#CDCDCD]">Use video URL from connected node</p>
          </div>
          <Switch
            checked={config.videoFromInput}
            onCheckedChange={(v) => update({ videoFromInput: v })}
          />
        </div>

        {!config.videoFromInput && (
          <div className="space-y-2">
            <Label className="text-[13px] text-[#e0e0e0]">Source Video URL</Label>
            <Input
              value={config.sourceVideoUrl}
              onChange={(e) => update({ sourceVideoUrl: e.target.value })}
              placeholder="https://..."
              className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl text-[13px]"
            />
            <p className="text-[11px] text-[#CDCDCD]">URL of the video to analyze and remake</p>
          </div>
        )}
      </div>

      <div className="h-px bg-[#2a2a2a]" />

      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Model</span>
        <div className="space-y-2">
          <Label className="text-[13px] text-[#e0e0e0]">Generation Model</Label>
          <Select
            value={config.model}
            onValueChange={(v) => {
              const newModel = VIDEO_MODELS.find((m) => m.value === v);
              const newDurations = newModel?.durations || [4, 8, 12];
              const newDuration = newDurations.includes(config.duration)
                ? config.duration
                : newDurations[0];
              update({ model: v, duration: newDuration });
            }}
          >
            <SelectTrigger className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px] hover:shadow-sm transition-all duration-150">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-[#1e1e1e] border-[#333] rounded-xl shadow-xl">
              {REMAKE_MODELS.map((m) => (
                <SelectItem key={m.value} value={m.value}>
                  {m.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label className="text-[13px] text-[#e0e0e0]">Avatar Description (Optional)</Label>
          <Textarea
            value={config.avatarDescription}
            onChange={(e) => update({ avatarDescription: e.target.value })}
            placeholder="Describe the character for the remake..."
            className="bg-[#222] border-[#333] text-[#e0e0e0] min-h-[60px] resize-none text-[13px] rounded-xl focus:ring-1 focus:ring-[#D4D4D4] focus:border-[#444] transition-shadow"
          />
          <p className="text-[11px] text-[#CDCDCD]">
            If provided, replaces the original person with this character description
          </p>
        </div>
      </div>

      <div className="h-px bg-[#2a2a2a]" />

      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Output Settings</span>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-2">
            <Label className="text-[13px] text-[#e0e0e0]">Duration</Label>
            <Select
              value={currentDurationValid ? String(config.duration) : String(modelDurations[0])}
              onValueChange={(v) => update({ duration: Number(v) })}
            >
              <SelectTrigger className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px] hover:shadow-sm transition-all duration-150">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-[#1e1e1e] border-[#333] rounded-xl shadow-xl">
                {modelDurations.map((d) => (
                  <SelectItem key={d} value={String(d)}>
                    {d}s
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label className="text-[13px] text-[#e0e0e0]">Aspect Ratio</Label>
            <Select
              value={config.aspectRatio}
              onValueChange={(v) => update({ aspectRatio: v as '9:16' | '16:9' | '1:1' })}
            >
              <SelectTrigger className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px] hover:shadow-sm transition-all duration-150">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-[#1e1e1e] border-[#333] rounded-xl shadow-xl">
                {ASPECT_RATIOS.map((a) => (
                  <SelectItem key={a.value} value={a.value}>
                    {a.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="rounded-xl border border-[#333] bg-[#222] px-4 py-3 space-y-2">
          <p className="text-[13px] font-medium text-[#e0e0e0]">How Remake Works</p>
          <ol className="text-[10px] text-[#CDCDCD] space-y-1 list-decimal list-inside">
            <li>GPT-4o analyzes the source video and extracts the core prompt</li>
            <li>The prompt is enhanced for optimal video generation</li>
            <li>fal.ai creates a unique variation of the content</li>
          </ol>
        </div>
      </div>
    </div>
  );
}
