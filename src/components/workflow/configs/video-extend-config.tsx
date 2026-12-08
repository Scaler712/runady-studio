'use client';

import { useWorkflowStore } from '@/lib/workflows/store';
import type { VideoExtendNodeConfig } from '@/lib/workflows/types';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';

export function VideoExtendConfig({ nodeId }: { nodeId: string }) {
  const nodes = useWorkflowStore((s) => s.nodes);
  const updateNodeConfig = useWorkflowStore((s) => s.updateNodeConfig);
  const node = nodes.find((n) => n.id === nodeId);
  if (!node) return null;

  const config = node.data.config as VideoExtendNodeConfig;

  const update = (changes: Partial<VideoExtendNodeConfig>) => {
    updateNodeConfig(nodeId, changes);
  };

  const method = config.method || 'veo-extend';

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Extension Settings</span>

        <div className="space-y-2">
          <Label className="text-[13px] text-[#e0e0e0]">Method</Label>
          <Select value={method} onValueChange={(v) => update({ method: v as VideoExtendNodeConfig['method'] })}>
            <SelectTrigger className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px] hover:shadow-sm transition-all duration-150">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-[#1e1e1e] border-[#333] rounded-xl shadow-xl">
              <SelectItem value="veo-extend">Veo 3.1 Extend (native)</SelectItem>
              <SelectItem value="seedance-r2v">Seedance R2V (last frame + voice)</SelectItem>
              <SelectItem value="seedance-i2v">Seedance I2V (last frame only)</SelectItem>
            </SelectContent>
          </Select>
          <p className="text-[11px] text-[#CDCDCD]">
            {method === 'veo-extend' && 'Native video extension — feeds full video to Veo 3.1'}
            {method === 'seedance-r2v' && 'Extracts last frame + audio → Seedance R2V for visual + voice continuity'}
            {method === 'seedance-i2v' && 'Extracts last frame → Seedance I2V for visual continuity'}
          </p>
        </div>

        {method !== 'veo-extend' && (
          <div className="space-y-2">
            <Label className="text-[13px] text-[#e0e0e0]">Seedance Variant</Label>
            <Select value={config.seedanceModel || 'seedance-2-fast'} onValueChange={(v) => update({ seedanceModel: v as VideoExtendNodeConfig['seedanceModel'] })}>
              <SelectTrigger className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px] hover:shadow-sm transition-all duration-150">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-[#1e1e1e] border-[#333] rounded-xl shadow-xl">
                <SelectItem value="seedance-2-fast">Seedance 2 Fast</SelectItem>
                <SelectItem value="seedance-2">Seedance 2 (higher quality)</SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}

        {method === 'seedance-r2v' && (
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label className="text-[13px] text-[#e0e0e0]">Carry Voice</Label>
              <p className="text-[11px] text-[#CDCDCD]">Extract audio from source video as @Audio1 reference</p>
            </div>
            <Switch
              checked={config.carryAudio ?? true}
              onCheckedChange={(v) => update({ carryAudio: v })}
            />
          </div>
        )}

        <div className="space-y-2">
          <Label className="text-[13px] text-[#e0e0e0]">Prompt</Label>
          <Textarea
            value={config.prompt || ''}
            onChange={(e) => update({ prompt: e.target.value })}
            placeholder="Describe how the video should continue..."
            className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl text-[13px] min-h-[80px] resize-none"
          />
          <p className="text-[11px] text-[#CDCDCD]">
            Describe action, style, camera motion, and ambiance
          </p>
        </div>

        <div className="space-y-2">
          <Label className="text-[13px] text-[#e0e0e0]">Duration</Label>
          <Select value={config.duration || '7s'} onValueChange={(v) => update({ duration: v as VideoExtendNodeConfig['duration'] })}>
            <SelectTrigger className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px] hover:shadow-sm transition-all duration-150">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-[#1e1e1e] border-[#333] rounded-xl shadow-xl">
              <SelectItem value="5s">5 seconds</SelectItem>
              <SelectItem value="7s">7 seconds</SelectItem>
              <SelectItem value="10s">10 seconds</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label className="text-[13px] text-[#e0e0e0]">Resolution</Label>
          <Select value={config.resolution || '720p'} onValueChange={(v) => update({ resolution: v as VideoExtendNodeConfig['resolution'] })}>
            <SelectTrigger className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px] hover:shadow-sm transition-all duration-150">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-[#1e1e1e] border-[#333] rounded-xl shadow-xl">
              <SelectItem value="720p">720p</SelectItem>
              <SelectItem value="1080p">1080p</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label className="text-[13px] text-[#e0e0e0]">Aspect Ratio</Label>
          <Select value={config.aspectRatio || 'auto'} onValueChange={(v) => update({ aspectRatio: v as VideoExtendNodeConfig['aspectRatio'] })}>
            <SelectTrigger className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px] hover:shadow-sm transition-all duration-150">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-[#1e1e1e] border-[#333] rounded-xl shadow-xl">
              <SelectItem value="auto">Auto (match input)</SelectItem>
              <SelectItem value="16:9">16:9 (Landscape)</SelectItem>
              <SelectItem value="9:16">9:16 (Portrait)</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <Label className="text-[13px] text-[#e0e0e0]">Generate Audio</Label>
            <p className="text-[11px] text-[#CDCDCD]">Include audio in the extended video</p>
          </div>
          <Switch
            checked={config.generateAudio ?? true}
            onCheckedChange={(v) => update({ generateAudio: v })}
          />
        </div>
      </div>

      <div className="h-px bg-[#2a2a2a]" />

      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Advanced</span>

        <div className="space-y-2">
          <Label className="text-[13px] text-[#e0e0e0]">Negative Prompt</Label>
          <Textarea
            value={config.negativePrompt || ''}
            onChange={(e) => update({ negativePrompt: e.target.value })}
            placeholder="What to avoid in the extension..."
            className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl text-[13px] min-h-[60px] resize-none"
          />
        </div>
      </div>

      <div className="h-px bg-[#2a2a2a]" />

      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Required Inputs</span>
        <div className="rounded-xl border border-[#333] bg-[#222] px-4 py-3 space-y-2">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-cyan-500" />
              <p className="text-[11px] text-[#CDCDCD]">
                Video Input — video to extend
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-gray-300" />
              <p className="text-[11px] text-[#CDCDCD]">
                Prompt — optional text input overrides the prompt above
              </p>
            </div>
          </div>
          <p className="text-[11px] text-[#CDCDCD]">
            {method === 'veo-extend' && 'Veo 3.1 takes the full video and extends it natively'}
            {method === 'seedance-r2v' && 'Extracts last frame + audio → generates continuation with same voice'}
            {method === 'seedance-i2v' && 'Extracts last frame → generates continuation with visual continuity'}
          </p>
        </div>
      </div>
    </div>
  );
}
