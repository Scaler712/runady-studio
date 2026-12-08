'use client';

import { useWorkflowStore } from '@/lib/workflows/store';
import type { InstagramScraperNodeConfig } from '@/lib/workflows/types';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Instagram } from 'lucide-react';

const CONTENT_TYPES: { value: InstagramScraperNodeConfig['contentType']; label: string }[] = [
  { value: 'auto', label: 'Auto-detect' },
  { value: 'reel', label: 'Reel' },
  { value: 'post', label: 'Post' },
  { value: 'profile', label: 'Profile' },
];

export function InstagramScraperConfig({ nodeId }: { nodeId: string }) {
  const nodes = useWorkflowStore((s) => s.nodes);
  const updateNodeConfig = useWorkflowStore((s) => s.updateNodeConfig);
  const node = nodes.find((n) => n.id === nodeId);
  if (!node) return null;

  const config = node.data.config as InstagramScraperNodeConfig;
  const isVideoContent = config.contentType === 'reel' || config.contentType === 'auto';

  const update = (changes: Partial<InstagramScraperNodeConfig>) => {
    updateNodeConfig(nodeId, changes);
  };

  return (
    <div className="space-y-6">
      {/* Source Section */}
      <div className="space-y-4">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Source</span>
        <div className="space-y-2">
          <Label className="text-[13px] text-[#e0e0e0]">Instagram URL</Label>
          <Input
            value={config.url}
            onChange={(e) => update({ url: e.target.value })}
            placeholder="https://instagram.com/reel/... or /p/..."
            className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl text-[13px]"
          />
          {config.url && (
            <div className="flex items-center gap-2 text-[11px] text-[#CDCDCD]">
              <Instagram className="h-3.5 w-3.5 text-pink-500" />
              <span>
                {CONTENT_TYPES.find((t) => t.value === config.contentType)?.label || 'Instagram'}
              </span>
            </div>
          )}
        </div>
      </div>

      <div className="h-px bg-[#2a2a2a]" />

      {/* Content Type Section */}
      <div className="space-y-4">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Content Type</span>
        <div className="space-y-2">
          <Label className="text-[13px] text-[#e0e0e0]">Content Type</Label>
          <div className="flex gap-1.5">
            {CONTENT_TYPES.map((type) => (
              <button
                key={type.value}
                onClick={() => update({ contentType: type.value })}
                className={`px-3 py-1.5 rounded-xl text-[13px] font-medium transition-colors ${
                  config.contentType === type.value
                    ? 'bg-pink-50 text-pink-700 border border-pink-200'
                    : 'bg-[#222] text-[#ABABAB] border border-[#333] hover:bg-[#2a2a2a]'
                }`}
              >
                {type.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="h-px bg-[#2a2a2a]" />

      {/* Options Section */}
      <div className="space-y-4">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Options</span>

        {isVideoContent && (
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label className="text-[13px] text-[#e0e0e0]">Transcribe Audio</Label>
              <p className="text-[11px] text-[#CDCDCD]">Extract transcript via Whisper (reels only)</p>
            </div>
            <Switch
              checked={config.transcribe}
              onCheckedChange={(v) => update({ transcribe: v })}
            />
          </div>
        )}

        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <Label className="text-[13px] text-[#e0e0e0]">Summarize Content</Label>
            <p className="text-[11px] text-[#CDCDCD]">Run through LLM for a concise summary</p>
          </div>
          <Switch
            checked={config.summarize}
            onCheckedChange={(v) => update({ summarize: v })}
          />
        </div>

        <div className="rounded-xl border border-[#333] bg-[#222] px-4 py-3 space-y-1">
          <p className="text-[13px] font-medium text-[#e0e0e0]">Output Fields</p>
          <p className="text-[11px] text-[#CDCDCD]">
            transcript, title (caption), description, source_url, summary
          </p>
          <p className="text-[11px] text-[#CDCDCD]">
            {isVideoContent
              ? 'Audio will be transcribed via Whisper for reels.'
              : 'Post metadata will be extracted.'}
          </p>
        </div>
      </div>
    </div>
  );
}
