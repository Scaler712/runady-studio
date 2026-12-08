'use client';

import { useWorkflowStore } from '@/lib/workflows/store';
import type { OverlayVideoNodeConfig, PopupPosition } from '@/lib/workflows/types';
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

export function OverlayVideoConfig({ nodeId }: { nodeId: string }) {
  const nodes = useWorkflowStore((s) => s.nodes);
  const updateNodeConfig = useWorkflowStore((s) => s.updateNodeConfig);
  const node = nodes.find((n) => n.id === nodeId);
  if (!node) return null;

  const config = node.data.config as OverlayVideoNodeConfig;
  const update = (changes: Partial<OverlayVideoNodeConfig>) => updateNodeConfig(nodeId, changes);

  return (
    <div className="space-y-6">
      {/* Placement */}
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
        <div className="flex items-center justify-between rounded-xl bg-[#222] px-3 py-2 border border-[#333]">
          <Label className="text-[13px] text-[#e0e0e0]">Swap inputs</Label>
          <input
            type="checkbox"
            checked={config.swap_inputs}
            onChange={(e) => update({ swap_inputs: e.target.checked })}
            className="h-4 w-4"
          />
        </div>
        <p className="text-[11px] text-[#CDCDCD]">
          Turn on if you wired Base/Overlay in reverse order.
        </p>
      </div>

      <div className="h-px bg-[#2a2a2a]" />

      {/* Appearance */}
      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Appearance</span>
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label className="text-[13px] text-[#e0e0e0]">Overlay width</Label>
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

      {/* Chromakey */}
      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Chroma Key</span>
        <div className="flex items-center justify-between rounded-xl bg-[#222] px-3 py-2 border border-[#333]">
          <Label className="text-[13px] text-[#e0e0e0]">Enable</Label>
          <input
            type="checkbox"
            checked={config.chromakey_enabled}
            onChange={(e) => update({ chromakey_enabled: e.target.checked })}
            className="h-4 w-4"
          />
        </div>
        {config.chromakey_enabled && (
          <>
            <div className="space-y-2">
              <Label className="text-[13px] text-[#e0e0e0]">Key color</Label>
              <Input
                value={config.chromakey_color}
                onChange={(e) => update({ chromakey_color: e.target.value })}
                placeholder="#00FF00 or green"
                className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px]"
              />
              <p className="text-[11px] text-[#CDCDCD]">
                Hex (#RRGGBB) or color name (green, blue, white, …).
              </p>
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-[13px] text-[#e0e0e0]">Similarity tolerance</Label>
                <span className="text-[11px] text-[#ABABAB]">{config.chromakey_similarity.toFixed(2)}</span>
              </div>
              <Slider
                min={0.01}
                max={0.5}
                step={0.01}
                value={[config.chromakey_similarity]}
                onValueChange={(v) => update({ chromakey_similarity: v[0] })}
              />
            </div>
          </>
        )}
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
      </div>

      <div className="h-px bg-[#2a2a2a]" />

      {/* Audio */}
      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Audio</span>
        <Select value={config.audio_mode} onValueChange={(v) => update({ audio_mode: v as OverlayVideoNodeConfig['audio_mode'] })}>
          <SelectTrigger className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="mute_overlay">Mute overlay (keep base audio)</SelectItem>
            <SelectItem value="mix">Mix overlay + base</SelectItem>
            <SelectItem value="replace">Replace base with overlay</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="h-px bg-[#2a2a2a]" />

      {/* Manual URLs */}
      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Manual Sources (optional)</span>
        <div className="space-y-2">
          <Label className="text-[13px] text-[#e0e0e0]">Base Video URL</Label>
          <Input
            value={config.manualBaseUrl}
            onChange={(e) => update({ manualBaseUrl: e.target.value })}
            placeholder="https://…/base.mp4"
            className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px]"
          />
        </div>
        <div className="space-y-2">
          <Label className="text-[13px] text-[#e0e0e0]">Overlay Video URL</Label>
          <Input
            value={config.manualOverlayUrl}
            onChange={(e) => update({ manualOverlayUrl: e.target.value })}
            placeholder="https://…/overlay.mp4"
            className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px]"
          />
        </div>
      </div>
    </div>
  );
}
