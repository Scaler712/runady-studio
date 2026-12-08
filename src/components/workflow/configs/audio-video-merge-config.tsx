'use client';

import { useWorkflowStore } from '@/lib/workflows/store';
import type { AudioVideoMergeNodeConfig } from '@/lib/workflows/types';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';

export function AudioVideoMergeConfig({ nodeId }: { nodeId: string }) {
  const nodes = useWorkflowStore((s) => s.nodes);
  const updateNodeConfig = useWorkflowStore((s) => s.updateNodeConfig);
  const node = nodes.find((n) => n.id === nodeId);
  if (!node) return null;

  const config = node.data.config as AudioVideoMergeNodeConfig;

  const update = (changes: Partial<AudioVideoMergeNodeConfig>) => {
    updateNodeConfig(nodeId, changes);
  };

  return (
    <div className="space-y-6">
      {/* Manual URLs */}
      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Sources</span>
        <p className="text-[11px] text-[#CDCDCD]">
          Connect video and audio nodes to the inputs, or paste URLs manually below.
        </p>

        <div className="space-y-2">
          <Label className="text-[13px] text-[#e0e0e0]">Video URL (optional)</Label>
          <Input
            value={config.manualVideoUrl || ''}
            onChange={(e) => update({ manualVideoUrl: e.target.value })}
            placeholder="https://example.com/video.mp4"
            className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px]"
          />
          <p className="text-[11px] text-[#CDCDCD]">
            Overridden by connected video input
          </p>
        </div>

        <div className="space-y-2">
          <Label className="text-[13px] text-[#e0e0e0]">Audio URL (optional)</Label>
          <Input
            value={config.manualAudioUrl || ''}
            onChange={(e) => update({ manualAudioUrl: e.target.value })}
            placeholder="https://example.com/audio.mp3"
            className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px]"
          />
          <p className="text-[11px] text-[#CDCDCD]">
            Overridden by connected audio input
          </p>
        </div>
      </div>

      <div className="h-px bg-[#2a2a2a]" />

      {/* Start Offset */}
      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Settings</span>
        <div className="space-y-2">
          <Label className="text-[13px] text-[#e0e0e0]">Audio Start Offset (seconds)</Label>
          <Input
            type="number"
            step="0.1"
            min="0"
            value={config.startOffset || ''}
            onChange={(e) => update({ startOffset: parseFloat(e.target.value) || undefined })}
            placeholder="0"
            className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px]"
          />
          <p className="text-[11px] text-[#CDCDCD]">
            Delay before the audio starts playing over the video
          </p>
        </div>
      </div>

      <div className="h-px bg-[#2a2a2a]" />

      {/* Info */}
      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">How It Works</span>
        <div className="rounded-xl border border-[#333] bg-[#222] px-4 py-3 space-y-2">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-emerald-900/200" />
            <p className="text-[11px] text-[#CDCDCD]">
              Takes one video and one audio source
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-blue-900/200" />
            <p className="text-[11px] text-[#CDCDCD]">
              Replaces the video&apos;s audio track with the provided audio
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-amber-900/200" />
            <p className="text-[11px] text-[#CDCDCD]">
              Use offset to delay when audio starts
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
