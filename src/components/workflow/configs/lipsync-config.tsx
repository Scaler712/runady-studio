'use client';

import { useWorkflowStore } from '@/lib/workflows/store';
import type { LipsyncNodeConfig } from '@/lib/workflows/types';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { LIPSYNC_MODEL_INPUT_TYPE } from '@/lib/workflows/constants';

export function LipsyncConfig({ nodeId }: { nodeId: string }) {
  const nodes = useWorkflowStore((s) => s.nodes);
  const updateNodeConfig = useWorkflowStore((s) => s.updateNodeConfig);
  const edges = useWorkflowStore((s) => s.edges);
  const node = nodes.find((n) => n.id === nodeId);
  if (!node) return null;

  const config = node.data.config as LipsyncNodeConfig;

  const hasVideoInput = edges.some((e) => e.target === nodeId && e.targetHandle === 'video');
  const hasAudioInput = edges.some((e) => e.target === nodeId && e.targetHandle === 'audio');

  const update = (changes: Partial<LipsyncNodeConfig>) => {
    updateNodeConfig(nodeId, changes);
  };

  const isSyncLipsync = config.model === 'sync-lipsync-2' || config.model === 'sync-lipsync-2-pro';
  const isPixVerse = config.model === 'pixverse';
  const isOmniHuman = config.model === 'omnihuman-1.5';
  const inputType = LIPSYNC_MODEL_INPUT_TYPE[config.model] || 'video';

  const modelDescriptions: Record<string, string> = {
    'fabric-1.0': 'Higher quality with better facial mapping',
    'sync-lipsync-2': 'Sync Lipsync 2.0 — fast, high-quality sync via FAL',
    'sync-lipsync-2-pro': 'Sync Lipsync 2.0 Pro — best quality, ~1.67x cost',
    'pixverse': 'PixVerse Lipsync — video input only, high-quality sync',
    'omnihuman-1.5': 'OmniHuman v1.5 — image + audio, vivid emotions & movement',
  };

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Model</span>
        <div className="space-y-2">
          <Label className="text-[13px] text-[#e0e0e0]">Model</Label>
          <Select value={config.model} onValueChange={(v) => update({ model: v as LipsyncNodeConfig['model'] })}>
            <SelectTrigger className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px] hover:shadow-sm transition-all duration-150">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-[#1e1e1e] border-[#333] rounded-xl shadow-xl">
              {([
                { value: 'sync-lipsync-2', label: 'Sync Lipsync 2.0' },
                { value: 'sync-lipsync-2-pro', label: 'Sync Lipsync 2.0 Pro' },
                { value: 'pixverse', label: 'PixVerse Lipsync' },
                { value: 'omnihuman-1.5', label: 'OmniHuman v1.5' },
                { value: 'fabric-1.0', label: 'Fabric 1.0' },
              ] as const).map((m) => {
                const type = LIPSYNC_MODEL_INPUT_TYPE[m.value];
                const isImg = type === 'image';
                return (
                  <SelectItem key={m.value} value={m.value}>
                    <span className="flex items-center gap-2">
                      {m.label}
                      <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded-full ${isImg ? 'bg-emerald-900/20 text-emerald-400' : 'bg-blue-900/20 text-blue-400'}`}>
                        {isImg ? 'Image' : 'Video'}
                      </span>
                    </span>
                  </SelectItem>
                );
              })}
            </SelectContent>
          </Select>
          <p className="text-[11px] text-[#CDCDCD]">
            {modelDescriptions[config.model] || ''}
          </p>
        </div>

        {!isSyncLipsync && !isPixVerse && (
          <div className="space-y-2">
            <Label className="text-[13px] text-[#e0e0e0]">Resolution</Label>
            <Select value={config.resolution || (isOmniHuman ? '1080p' : '720p')} onValueChange={(v) => update({ resolution: v as LipsyncNodeConfig['resolution'] })}>
              <SelectTrigger className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px] hover:shadow-sm transition-all duration-150">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-[#1e1e1e] border-[#333] rounded-xl shadow-xl">
                <SelectItem value="720p">720p</SelectItem>
                <SelectItem value="1080p">1080p</SelectItem>
              </SelectContent>
            </Select>
            {isOmniHuman && (
              <p className="text-[11px] text-[#CDCDCD]">
                720p: faster, up to 60s audio. 1080p: up to 30s audio.
              </p>
            )}
          </div>
        )}

        {isOmniHuman && (
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label className="text-[13px] text-[#e0e0e0]">Turbo Mode</Label>
              <p className="text-[11px] text-[#CDCDCD]">Faster generation, slight quality trade-off</p>
            </div>
            <Switch
              checked={config.turboMode || false}
              onCheckedChange={(v) => update({ turboMode: v })}
            />
          </div>
        )}

        {isSyncLipsync && (
          <div className="space-y-2">
            <Label className="text-[13px] text-[#e0e0e0]">Sync Mode</Label>
            <Select value={config.syncMode || 'cut_off'} onValueChange={(v) => update({ syncMode: v as LipsyncNodeConfig['syncMode'] })}>
              <SelectTrigger className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px] hover:shadow-sm transition-all duration-150">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-[#1e1e1e] border-[#333] rounded-xl shadow-xl">
                <SelectItem value="cut_off">Cut Off</SelectItem>
                <SelectItem value="loop">Loop</SelectItem>
                <SelectItem value="bounce">Bounce</SelectItem>
                <SelectItem value="silence">Silence</SelectItem>
                <SelectItem value="remap">Remap</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-[11px] text-[#CDCDCD]">
              How to handle audio/video duration mismatch
            </p>
          </div>
        )}
      </div>

      <div className="h-px bg-[#2a2a2a]" />

      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Required Inputs</span>
        <div className="rounded-xl border border-[#333] bg-[#222] px-4 py-3 space-y-2">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <div className={`w-2 h-2 rounded-full ${inputType === 'image' ? 'bg-emerald-900/200' : 'bg-blue-900/200'}`} />
              <p className="text-[11px] text-[#CDCDCD]">
                {inputType === 'image'
                  ? 'Image Input — a still image (left handle)'
                  : 'Video Input — a video clip (left handle)'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-cyan-500" />
              <p className="text-[11px] text-[#CDCDCD]">
                Audio Input — speech audio (right handle)
              </p>
            </div>
          </div>
          {inputType === 'video' && (
            <p className="text-[11px] text-amber-400">
              This model requires video — images will not work.
            </p>
          )}
        </div>
      </div>

      {(hasVideoInput || hasAudioInput) && (
        <div className="space-y-1.5 pt-2 border-t border-[#2a2a30]">
          <label className="text-[11px] text-[#555] uppercase tracking-wider">Connected Inputs</label>
          {hasVideoInput && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#252530]">
              <div className="w-2 h-2 rounded-full bg-green-500" />
              <span className="text-[12px] text-[#999]">Video from upstream node</span>
            </div>
          )}
          {hasAudioInput && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#252530]">
              <div className="w-2 h-2 rounded-full bg-purple-500" />
              <span className="text-[12px] text-[#999]">Audio from upstream node</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
