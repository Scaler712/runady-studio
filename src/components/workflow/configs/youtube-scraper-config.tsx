'use client';

import { useWorkflowStore } from '@/lib/workflows/store';
import type { YouTubeScraperNodeConfig } from '@/lib/workflows/types';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Youtube } from 'lucide-react';

export function YouTubeScraperConfig({ nodeId }: { nodeId: string }) {
  const nodes = useWorkflowStore((s) => s.nodes);
  const updateNodeConfig = useWorkflowStore((s) => s.updateNodeConfig);
  const node = nodes.find((n) => n.id === nodeId);
  if (!node) return null;

  const config = node.data.config as YouTubeScraperNodeConfig;

  const update = (changes: Partial<YouTubeScraperNodeConfig>) => {
    updateNodeConfig(nodeId, changes);
  };

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Source</span>
        <div className="space-y-2">
          <Label className="text-[13px] text-[#e0e0e0]">YouTube URL</Label>
          <Input
            value={config.url}
            onChange={(e) => update({ url: e.target.value })}
            placeholder="https://youtube.com/watch?v=..."
            className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl text-[13px]"
          />
          {config.url && (
            <div className="flex items-center gap-2 text-[11px] text-[#CDCDCD]">
              <Youtube className="h-3.5 w-3.5 text-red-500" />
              <span>YouTube Video</span>
            </div>
          )}
        </div>
      </div>

      <div className="h-px bg-[#2a2a2a]" />

      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Options</span>

        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <Label className="text-[#e0e0e0] text-[13px]">Transcribe Audio</Label>
            <p className="text-[11px] text-[#CDCDCD]">Extract transcript via Whisper</p>
          </div>
          <Switch
            checked={config.transcribe}
            onCheckedChange={(v) => update({ transcribe: v })}
          />
        </div>

        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <Label className="text-[#e0e0e0] text-[13px]">Extract Key Frames</Label>
            <p className="text-[11px] text-[#CDCDCD]">Capture frames from the video</p>
          </div>
          <Switch
            checked={config.extractKeyFrames}
            onCheckedChange={(v) => update({ extractKeyFrames: v })}
          />
        </div>

        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <Label className="text-[#e0e0e0] text-[13px]">Summarize Content</Label>
            <p className="text-[11px] text-[#CDCDCD]">Run through LLM for a concise summary</p>
          </div>
          <Switch
            checked={config.summarize}
            onCheckedChange={(v) => update({ summarize: v })}
          />
        </div>
      </div>

      <div className="h-px bg-[#2a2a2a]" />

      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Output</span>
        <div className="rounded-xl border border-[#333] bg-[#222] px-4 py-3 space-y-1">
          <p className="text-[11px] text-[#CDCDCD]">
            transcript, title, description, channel, thumbnail_url, source_url, summary
          </p>
          <p className="text-[11px] text-[#CDCDCD]">
            Audio will be transcribed via Whisper.
          </p>
        </div>
      </div>
    </div>
  );
}
