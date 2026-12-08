'use client';

import { useWorkflowStore } from '@/lib/workflows/store';
import type { TikTokScraperNodeConfig } from '@/lib/workflows/types';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Music } from 'lucide-react';

export function TikTokScraperConfig({ nodeId }: { nodeId: string }) {
  const nodes = useWorkflowStore((s) => s.nodes);
  const updateNodeConfig = useWorkflowStore((s) => s.updateNodeConfig);
  const node = nodes.find((n) => n.id === nodeId);
  if (!node) return null;

  const config = node.data.config as TikTokScraperNodeConfig;

  const update = (changes: Partial<TikTokScraperNodeConfig>) => {
    updateNodeConfig(nodeId, changes);
  };

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Source</span>
        <div className="space-y-2">
          <Label className="text-[13px] text-[#e0e0e0]">TikTok URL</Label>
          <Input
            value={config.url}
            onChange={(e) => update({ url: e.target.value })}
            placeholder="https://tiktok.com/@user/video/..."
            className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl text-[13px]"
          />
          {config.url && (
            <div className="flex items-center gap-2 text-[11px] text-[#CDCDCD]">
              <Music className="h-3.5 w-3.5 text-gray-800" />
              <span>TikTok Video</span>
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
            transcript, title, description, source_url, summary
          </p>
          <p className="text-[11px] text-[#CDCDCD]">
            Audio will be transcribed via Whisper.
          </p>
        </div>
      </div>
    </div>
  );
}
