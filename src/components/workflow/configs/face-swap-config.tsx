'use client';

import { useWorkflowStore } from '@/lib/workflows/store';
import type { FaceSwapNodeConfig } from '@/lib/workflows/types';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Slider } from '@/components/ui/slider';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

export function FaceSwapConfig({ nodeId }: { nodeId: string }) {
  const nodes = useWorkflowStore((s) => s.nodes);
  const updateNodeConfig = useWorkflowStore((s) => s.updateNodeConfig);
  const node = nodes.find((n) => n.id === nodeId);
  if (!node) return null;

  const config = node.data.config as FaceSwapNodeConfig;

  const update = (changes: Partial<FaceSwapNodeConfig>) => {
    updateNodeConfig(nodeId, changes);
  };

  return (
    <div className="space-y-6">
      {/* Settings */}
      <div className="space-y-4">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Settings</span>
        <div className="space-y-2">
          <Label className="text-[13px] text-[#e0e0e0]">Source Face</Label>
          <Select
            value={config.sourceType}
            onValueChange={(v) => update({ sourceType: v as FaceSwapNodeConfig['sourceType'] })}
          >
            <SelectTrigger className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px] hover:shadow-sm transition-all duration-150">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-[#1e1e1e] border-[#333] rounded-xl shadow-xl">
              <SelectItem value="upload">Upload Image</SelectItem>
              <SelectItem value="upstream">From Previous Node</SelectItem>
            </SelectContent>
          </Select>
          <p className="text-[11px] text-[#CDCDCD]">
            Where to get the face to swap in
          </p>
        </div>

        {config.sourceType === 'upload' && (
          <div className="space-y-2">
            <Label className="text-[13px] text-[#e0e0e0]">Face Image URL</Label>
            <Input
              value={config.sourceFaceUrl}
              onChange={(e) => update({ sourceFaceUrl: e.target.value })}
              placeholder="https://..."
              className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl text-[13px]"
            />
          </div>
        )}

        <div className="space-y-2">
          <Label className="text-[13px] text-[#e0e0e0]">Target Type</Label>
          <Select
            value={config.targetType}
            onValueChange={(v) => update({ targetType: v as FaceSwapNodeConfig['targetType'] })}
          >
            <SelectTrigger className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px] hover:shadow-sm transition-all duration-150">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-[#1e1e1e] border-[#333] rounded-xl shadow-xl">
              <SelectItem value="image">Image</SelectItem>
              <SelectItem value="video">Video</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label className="text-[13px] text-[#e0e0e0]">Similarity</Label>
            <span className="text-[13px] text-[#ABABAB]">{Math.round(config.similarity * 100)}%</span>
          </div>
          <Slider
            value={[config.similarity]}
            onValueChange={([v]) => update({ similarity: v })}
            min={0}
            max={1}
            step={0.05}
            className="py-2"
          />
          <p className="text-[11px] text-[#CDCDCD]">
            How closely to match the source face (higher = more accurate but less natural)
          </p>
        </div>

        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <Label className="text-[13px] text-[#e0e0e0]">Enhance Face</Label>
            <p className="text-[11px] text-[#CDCDCD]">Apply quality enhancement after swap</p>
          </div>
          <Switch
            checked={config.enhanceFace}
            onCheckedChange={(v) => update({ enhanceFace: v })}
          />
        </div>
      </div>

      <div className="h-px bg-[#2a2a2a]" />

      {/* Required Inputs */}
      <div className="space-y-4">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Required Inputs</span>
        <div className="rounded-xl border border-[#333] bg-[#222] px-4 py-3 space-y-2">
          <p className="text-[13px] font-medium text-[#e0e0e0]">Required Inputs</p>
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-red-900/200" />
              <p className="text-[11px] text-[#CDCDCD]">
                Target — {config.targetType === 'video' ? 'video' : 'image'} to swap face onto (left handle)
              </p>
            </div>
            {config.sourceType === 'upstream' && (
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-red-900/200" />
                <p className="text-[11px] text-[#CDCDCD]">
                  Face — face image to use (right handle)
                </p>
              </div>
            )}
          </div>
          <p className="text-[10px] text-[#CDCDCD]">
            Connect a {config.targetType} node{config.sourceType === 'upstream' ? ' and a face image node' : ''} to enable face swap
          </p>
        </div>
      </div>
    </div>
  );
}
