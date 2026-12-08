'use client';

import { useWorkflowStore } from '@/lib/workflows/store';
import type { ColorGradeNodeConfig } from '@/lib/workflows/types';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Slider } from '@/components/ui/slider';
import { Button } from '@/components/ui/button';
import { RotateCcw } from 'lucide-react';

const PRESETS: { value: ColorGradeNodeConfig['preset']; label: string; description: string }[] = [
  { value: 'none', label: 'None', description: 'Manual adjustments only' },
  { value: 'ugc-realism', label: 'UGC Realism', description: 'Makes AI video look like real iPhone footage — the go-to realism filter' },
  { value: 'cinematic-warm', label: 'Cinematic Warm', description: 'Orange-teal split, crushed blacks, warm highlights' },
  { value: 'cinematic-cool', label: 'Cinematic Cool', description: 'Blue shadows, neutral highlights, high contrast' },
  { value: 'vintage-film', label: 'Vintage Film', description: 'Faded blacks, warm tint, slight grain' },
  { value: 'desaturated', label: 'Desaturated', description: 'Muted colors, flat contrast — editorial look' },
  { value: 'high-contrast', label: 'High Contrast', description: 'Punchy contrast, vivid colors — social media pop' },
];

const ADJUSTMENTS: { key: keyof ColorGradeNodeConfig; label: string; min: number; max: number; step: number; unit: string }[] = [
  { key: 'temperature', label: 'Temperature', min: -100, max: 100, step: 1, unit: '' },
  { key: 'tint', label: 'Tint', min: -100, max: 100, step: 1, unit: '' },
  { key: 'saturation', label: 'Saturation', min: -100, max: 100, step: 1, unit: '' },
  { key: 'exposure', label: 'Exposure', min: -100, max: 100, step: 1, unit: '' },
  { key: 'contrast', label: 'Contrast', min: -100, max: 100, step: 1, unit: '' },
  { key: 'highlights', label: 'Highlights', min: -100, max: 100, step: 1, unit: '' },
  { key: 'shadows', label: 'Shadows', min: -100, max: 100, step: 1, unit: '' },
  { key: 'fade', label: 'Fade', min: 0, max: 100, step: 1, unit: '' },
];

const EFFECTS: { key: keyof ColorGradeNodeConfig; label: string; min: number; max: number; step: number }[] = [
  { key: 'grain', label: 'Film Grain', min: 0, max: 100, step: 1 },
  { key: 'vignette', label: 'Vignette', min: 0, max: 100, step: 1 },
];

// Preset slider values — when a preset is selected, these populate the sliders
const PRESET_SLIDER_VALUES: Record<string, Partial<ColorGradeNodeConfig>> = {
  'ugc-realism': { temperature: -3, tint: 2, saturation: -6, exposure: -3, contrast: 12, highlights: -35, shadows: 18, fade: 6, grain: 0, vignette: 0 },
  'cinematic-warm': { temperature: 15, tint: -5, saturation: -10, exposure: -5, contrast: 20, highlights: -40, shadows: 10, fade: 8, grain: 0, vignette: 0 },
  'cinematic-cool': { temperature: -20, tint: 5, saturation: -15, exposure: -3, contrast: 25, highlights: -30, shadows: 5, fade: 4, grain: 0, vignette: 0 },
  'vintage-film': { temperature: 10, tint: 8, saturation: -25, exposure: -8, contrast: 5, highlights: -20, shadows: 25, fade: 20, grain: 30, vignette: 0 },
  'desaturated': { temperature: 0, tint: 0, saturation: -40, exposure: 0, contrast: -10, highlights: -15, shadows: 10, fade: 10, grain: 0, vignette: 0 },
  'high-contrast': { temperature: 5, tint: 0, saturation: 15, exposure: 5, contrast: 40, highlights: -50, shadows: -10, fade: 0, grain: 0, vignette: 0 },
};

function formatValue(value: number, min: number): string {
  if (min < 0 && value > 0) return `+${value}`;
  return String(value);
}

export function ColorGradeConfig({ nodeId }: { nodeId: string }) {
  const nodes = useWorkflowStore((s) => s.nodes);
  const updateNodeConfig = useWorkflowStore((s) => s.updateNodeConfig);
  const node = nodes.find((n) => n.id === nodeId);
  if (!node) return null;

  const config = node.data.config as ColorGradeNodeConfig;

  const update = (changes: Partial<ColorGradeNodeConfig>) => {
    updateNodeConfig(nodeId, changes);
  };

  const applyPreset = (presetId: string) => {
    const values = PRESET_SLIDER_VALUES[presetId];
    if (values) {
      // Apply preset values to all sliders + set the preset name
      update({
        preset: presetId as ColorGradeNodeConfig['preset'],
        temperature: values.temperature ?? 0,
        tint: values.tint ?? 0,
        saturation: values.saturation ?? 0,
        exposure: values.exposure ?? 0,
        contrast: values.contrast ?? 0,
        highlights: values.highlights ?? 0,
        shadows: values.shadows ?? 0,
        fade: values.fade ?? 0,
        grain: values.grain ?? 0,
        vignette: values.vignette ?? 0,
      });
    } else {
      // 'none' — reset sliders to 0
      update({
        preset: 'none',
        temperature: 0,
        tint: 0,
        saturation: 0,
        exposure: 0,
        contrast: 0,
        highlights: 0,
        shadows: 0,
        fade: 0,
        grain: 0,
        vignette: 0,
      });
    }
  };

  const resetAll = () => {
    applyPreset('none');
  };

  return (
    <div className="space-y-6">
      {/* Preset selector */}
      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Preset</span>

        <div className="space-y-2">
          <Select value={config.preset || 'none'} onValueChange={(v) => applyPreset(v)}>
            <SelectTrigger className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px] hover:shadow-sm transition-all duration-150">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-[#1e1e1e] border-[#333] rounded-xl shadow-xl">
              {PRESETS.map((p) => (
                <SelectItem key={p.value} value={p.value}>
                  {p.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {config.preset && config.preset !== 'none' && (
            <p className="text-[11px] text-[#CDCDCD]">
              {PRESETS.find((p) => p.value === config.preset)?.description}
            </p>
          )}
        </div>
      </div>

      <div className="h-px bg-[#2a2a2a]" />

      {/* Color adjustments */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Adjustments</span>
          <Button
            variant="ghost"
            size="sm"
            className="h-6 px-2 text-[11px] text-[#888] hover:text-[#e0e0e0]"
            onClick={resetAll}
          >
            <RotateCcw className="h-3 w-3 mr-1" />
            Reset
          </Button>
        </div>

        {ADJUSTMENTS.map(({ key, label, min, max, step }) => {
          const value = (config[key] as number) ?? 0;
          return (
            <div key={key} className="space-y-1.5">
              <div className="flex justify-between items-center">
                <Label className="text-[13px] text-[#e0e0e0]">{label}</Label>
                <span className="text-[12px] text-[#999] font-mono tabular-nums w-8 text-right">
                  {formatValue(value, min)}
                </span>
              </div>
              <Slider
                value={[value]}
                onValueChange={(val) => update({ [key]: val[0] } as Partial<ColorGradeNodeConfig>)}
                min={min}
                max={max}
                step={step}
                className="w-full"
              />
            </div>
          );
        })}
      </div>

      <div className="h-px bg-[#2a2a2a]" />

      {/* Effects */}
      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Effects</span>

        {EFFECTS.map(({ key, label, min, max, step }) => {
          const value = (config[key] as number) ?? 0;
          return (
            <div key={key} className="space-y-1.5">
              <div className="flex justify-between items-center">
                <Label className="text-[13px] text-[#e0e0e0]">{label}</Label>
                <span className="text-[12px] text-[#999] font-mono tabular-nums w-8 text-right">
                  {value}
                </span>
              </div>
              <Slider
                value={[value]}
                onValueChange={(val) => update({ [key]: val[0] } as Partial<ColorGradeNodeConfig>)}
                min={min}
                max={max}
                step={step}
                className="w-full"
              />
            </div>
          );
        })}
      </div>

      <div className="h-px bg-[#2a2a2a]" />

      {/* Info */}
      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Input</span>
        <div className="rounded-xl border border-[#333] bg-[#222] px-4 py-3 space-y-2">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-cyan-500" />
            <p className="text-[11px] text-[#CDCDCD]">
              Video — connect a Video Gen, Media, or Lipsync node
            </p>
          </div>
          <p className="text-[11px] text-[#CDCDCD]">
            Processed server-side with FFmpeg. Presets apply base LUT + your adjustments on top.
          </p>
        </div>
      </div>
    </div>
  );
}
