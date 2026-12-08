'use client';

import { useWorkflowStore } from '@/lib/workflows/store';
import type { BgRemovalNodeConfig } from '@/lib/workflows/types';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export function BgRemovalConfig({ nodeId }: { nodeId: string }) {
  const nodes = useWorkflowStore((s) => s.nodes);
  const updateNodeConfig = useWorkflowStore((s) => s.updateNodeConfig);
  const node = nodes.find((n) => n.id === nodeId);
  if (!node) return null;

  const config = node.data.config as BgRemovalNodeConfig;
  const update = (changes: Partial<BgRemovalNodeConfig>) => updateNodeConfig(nodeId, changes);

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Mode</span>
        <Select value={config.mode} onValueChange={(v) => update({ mode: v as BgRemovalNodeConfig['mode'] })}>
          <SelectTrigger className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="auto">Auto (detect from input)</SelectItem>
            <SelectItem value="image">Image only</SelectItem>
            <SelectItem value="video">Video only</SelectItem>
          </SelectContent>
        </Select>
        <p className="text-[11px] text-[#CDCDCD]">
          Auto routes to the right backend based on whether the upstream output is an image or a video.
        </p>
      </div>

      <div className="h-px bg-[#2a2a2a]" />

      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Image Quality</span>
        <Select
          value={config.imageQuality}
          onValueChange={(v) => update({ imageQuality: v as BgRemovalNodeConfig['imageQuality'] })}
        >
          <SelectTrigger className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="quality">Quality (BiRefNet)</SelectItem>
            <SelectItem value="fast">Fast (rembg)</SelectItem>
          </SelectContent>
        </Select>
        <p className="text-[11px] text-[#CDCDCD]">
          Quality is slower but handles fine edges (hair, fur) better. Used only for image inputs.
        </p>
      </div>

      <div className="h-px bg-[#2a2a2a]" />

      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Manual Source (optional)</span>
        <div className="space-y-2">
          <Label className="text-[13px] text-[#e0e0e0]">Image or Video URL</Label>
          <Input
            value={config.manualUrl}
            onChange={(e) => update({ manualUrl: e.target.value })}
            placeholder="https://…"
            className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px]"
          />
          <p className="text-[11px] text-[#CDCDCD]">
            Used only when no input is connected. URL extension (.mp4 / .png / etc.) chooses the path in Auto mode.
          </p>
        </div>
      </div>
    </div>
  );
}
