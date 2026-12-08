'use client';

import { useWorkflowStore } from '@/lib/workflows/store';
import type { PopupInjectorNodeConfig, PopupPosition } from '@/lib/workflows/types';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Slider } from '@/components/ui/slider';

const POSITIONS: { value: PopupPosition; label: string }[] = [
  { value: 'top-left',      label: 'Top Left' },
  { value: 'top-center',    label: 'Top Center' },
  { value: 'top-right',     label: 'Top Right' },
  { value: 'middle-left',   label: 'Middle Left' },
  { value: 'center',        label: 'Center' },
  { value: 'middle-right',  label: 'Middle Right' },
  { value: 'bottom-left',   label: 'Bottom Left' },
  { value: 'bottom-center', label: 'Bottom Center' },
  { value: 'bottom-right',  label: 'Bottom Right' },
];

export function PopupInjectorConfig({ nodeId }: { nodeId: string }) {
  const nodes = useWorkflowStore((s) => s.nodes);
  const updateNodeConfig = useWorkflowStore((s) => s.updateNodeConfig);
  const node = nodes.find((n) => n.id === nodeId);
  if (!node) return null;

  const config = node.data.config as PopupInjectorNodeConfig;
  const update = (changes: Partial<PopupInjectorNodeConfig>) => updateNodeConfig(nodeId, changes);

  return (
    <div className="space-y-6">
      {/* Position */}
      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Placement</span>
        <div className="space-y-2">
          <Label className="text-[13px] text-[#e0e0e0]">Position</Label>
          <Select value={config.position} onValueChange={(v) => update({ position: v as PopupPosition })}>
            <SelectTrigger className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {POSITIONS.map((p) => (
                <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label className="text-[13px] text-[#e0e0e0]">Padding (px)</Label>
          <Input
            type="number"
            min={0}
            max={500}
            value={config.padding_px}
            onChange={(e) => update({ padding_px: parseInt(e.target.value || '0', 10) })}
            className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px]"
          />
        </div>
      </div>

      <div className="h-px bg-[#2a2a2a]" />

      {/* Size + Opacity */}
      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Appearance</span>
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label className="text-[13px] text-[#e0e0e0]">Width</Label>
            <span className="text-[11px] text-[#ABABAB]">{config.size_pct}% of base</span>
          </div>
          <Slider
            min={5}
            max={100}
            step={1}
            value={[config.size_pct]}
            onValueChange={(v) => update({ size_pct: v[0] })}
          />
        </div>
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label className="text-[13px] text-[#e0e0e0]">Opacity</Label>
            <span className="text-[11px] text-[#ABABAB]">{Math.round(config.opacity * 100)}%</span>
          </div>
          <Slider
            min={0}
            max={1}
            step={0.05}
            value={[config.opacity]}
            onValueChange={(v) => update({ opacity: v[0] })}
          />
        </div>
      </div>

      <div className="h-px bg-[#2a2a2a]" />

      {/* Timing */}
      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Trigger Window</span>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-2">
            <Label className="text-[13px] text-[#e0e0e0]">Start (s)</Label>
            <Input
              type="number"
              step="0.1"
              min={0}
              value={config.t_start}
              onChange={(e) => update({ t_start: parseFloat(e.target.value) || 0 })}
              className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px]"
            />
          </div>
          <div className="space-y-2">
            <Label className="text-[13px] text-[#e0e0e0]">End (s)</Label>
            <Input
              type="number"
              step="0.1"
              min={0}
              value={config.t_end}
              onChange={(e) => update({ t_end: parseFloat(e.target.value) || 0 })}
              placeholder="0 = end of video"
              className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px]"
            />
          </div>
        </div>
        <p className="text-[11px] text-[#CDCDCD]">
          Leave end at 0 to keep the popup visible until the video ends.
        </p>
      </div>

      <div className="h-px bg-[#2a2a2a]" />

      {/* Audio Handling */}
      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">SFX Audio</span>
        <p className="text-[11px] text-[#CDCDCD]">
          If you connect an audio input, choose how it combines with the base video&apos;s audio.
        </p>
        <Select value={config.audio_mode} onValueChange={(v) => update({ audio_mode: v as PopupInjectorNodeConfig['audio_mode'] })}>
          <SelectTrigger className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="mix">Mix with base audio</SelectItem>
            <SelectItem value="replace">Replace base audio</SelectItem>
            <SelectItem value="mute">Mute base audio (no SFX)</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="h-px bg-[#2a2a2a]" />

      {/* Manual URLs */}
      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Manual Sources (optional)</span>
        <p className="text-[11px] text-[#CDCDCD]">
          Used only when the corresponding input isn&apos;t connected.
        </p>
        <div className="space-y-2">
          <Label className="text-[13px] text-[#e0e0e0]">Base Video URL</Label>
          <Input
            value={config.manualVideoUrl}
            onChange={(e) => update({ manualVideoUrl: e.target.value })}
            placeholder="https://…/video.mp4"
            className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px]"
          />
        </div>
        <div className="space-y-2">
          <Label className="text-[13px] text-[#e0e0e0]">Popup Image URL</Label>
          <Input
            value={config.manualImageUrl}
            onChange={(e) => update({ manualImageUrl: e.target.value })}
            placeholder="https://…/popup.png"
            className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px]"
          />
        </div>
        <div className="space-y-2">
          <Label className="text-[13px] text-[#e0e0e0]">SFX Audio URL</Label>
          <Input
            value={config.manualAudioUrl}
            onChange={(e) => update({ manualAudioUrl: e.target.value })}
            placeholder="https://…/sfx.mp3"
            className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px]"
          />
        </div>
      </div>
    </div>
  );
}
