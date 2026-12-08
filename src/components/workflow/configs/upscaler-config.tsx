'use client';

import { useWorkflowStore } from '@/lib/workflows/store';
import type { UpscalerNodeConfig } from '@/lib/workflows/types';
import { UPSCALER_ENGINES, WAVESPEED_UPSCALER_RESOLUTIONS } from '@/lib/workflows/constants';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Slider } from '@/components/ui/slider';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

export function UpscalerConfig({ nodeId }: { nodeId: string }) {
  const nodes = useWorkflowStore((s) => s.nodes);
  const updateNodeConfig = useWorkflowStore((s) => s.updateNodeConfig);
  const node = nodes.find((n) => n.id === nodeId);
  if (!node) return null;

  const config = node.data.config as UpscalerNodeConfig;
  const engine = config.engine || 'fal-esrgan';

  const update = (changes: Partial<UpscalerNodeConfig>) => {
    updateNodeConfig(nodeId, changes);
  };

  return (
    <div className="space-y-6">
      {/* Engine Selector */}
      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Engine</span>
        <div className="space-y-2">
        <Label className="text-[13px] text-[#e0e0e0]">Upscaler Engine</Label>
        <Select
          value={engine}
          onValueChange={(v) => update({ engine: v as UpscalerNodeConfig['engine'] })}
        >
          <SelectTrigger className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px] hover:shadow-sm transition-all duration-150">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="bg-[#1e1e1e] border-[#333] rounded-xl shadow-xl">
            {UPSCALER_ENGINES.map((eng) => (
              <SelectItem key={eng.value} value={eng.value}>
                {eng.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="text-[11px] text-[#CDCDCD]">
          Choose the upscaling engine to use
        </p>
        </div>
      </div>

      <div className="h-px bg-[#2a2a2a]" />

      {engine === 'fal-esrgan' && (
        <>
          <div className="space-y-2">
            <Label className="text-[13px] text-[#e0e0e0]">Scale Factor</Label>
            <Select
              value={String(config.scale)}
              onValueChange={(v) => update({ scale: Number(v) as 2 | 4 })}
            >
              <SelectTrigger className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px] hover:shadow-sm transition-all duration-150">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-[#1e1e1e] border-[#333] rounded-xl shadow-xl">
                <SelectItem value="2">2x</SelectItem>
                <SelectItem value="4">4x</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-[11px] text-[#CDCDCD]">
              Upscale the image by this factor
            </p>
          </div>

          <div className="space-y-2">
            <Label className="text-[13px] text-[#e0e0e0]">Model</Label>
            <Select
              value={config.model}
              onValueChange={(v) => update({ model: v as UpscalerNodeConfig['model'] })}
            >
              <SelectTrigger className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px] hover:shadow-sm transition-all duration-150">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-[#1e1e1e] border-[#333] rounded-xl shadow-xl">
                <SelectItem value="real-esrgan">Real-ESRGAN (General)</SelectItem>
                <SelectItem value="clarity">Clarity (Photos)</SelectItem>
                <SelectItem value="creative">Creative (Art/Illustrations)</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-[11px] text-[#CDCDCD]">
              Choose the upscaling model based on your content type
            </p>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label className="text-[13px] text-[#e0e0e0]">Denoise Level</Label>
              <span className="text-[13px] text-[#e0e0e0]">{Math.round(config.denoise * 100)}%</span>
            </div>
            <Slider
              value={[config.denoise]}
              onValueChange={([v]) => update({ denoise: v })}
              min={0}
              max={1}
              step={0.05}
              className="py-2"
            />
            <p className="text-[11px] text-[#CDCDCD]">
              Higher values remove more noise but may lose detail
            </p>
          </div>

          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label className="text-[13px] text-[#e0e0e0]">Face Enhancement</Label>
              <p className="text-[11px] text-[#CDCDCD]">Apply extra enhancement to faces</p>
            </div>
            <Switch
              checked={config.faceEnhance}
              onCheckedChange={(v) => update({ faceEnhance: v })}
            />
          </div>
        </>
      )}

      {engine === 'wavespeed-ultimate' && (
        <>
          <div className="space-y-2">
            <Label className="text-[13px] text-[#e0e0e0]">Target Resolution</Label>
            <Select
              value={config.targetResolution || '4k'}
              onValueChange={(v) => update({ targetResolution: v as UpscalerNodeConfig['targetResolution'] })}
            >
              <SelectTrigger className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px] hover:shadow-sm transition-all duration-150">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-[#1e1e1e] border-[#333] rounded-xl shadow-xl">
                {WAVESPEED_UPSCALER_RESOLUTIONS.map((res) => (
                  <SelectItem key={res.value} value={res.value}>
                    {res.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-[11px] text-[#CDCDCD]">
              Target output resolution for the upscaled image
            </p>
          </div>

          <div className="space-y-2">
            <Label className="text-[13px] text-[#e0e0e0]">Output Format</Label>
            <Select
              value={config.outputFormat || 'png'}
              onValueChange={(v) => update({ outputFormat: v as UpscalerNodeConfig['outputFormat'] })}
            >
              <SelectTrigger className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px] hover:shadow-sm transition-all duration-150">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-[#1e1e1e] border-[#333] rounded-xl shadow-xl">
                <SelectItem value="jpeg">JPEG</SelectItem>
                <SelectItem value="png">PNG</SelectItem>
                <SelectItem value="webp">WebP</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-[11px] text-[#CDCDCD]">
              Format for the upscaled output image
            </p>
          </div>
        </>
      )}
    </div>
  );
}
