'use client';

import { useWorkflowStore } from '@/lib/workflows/store';
import type { ContentReferenceNodeConfig } from '@/lib/workflows/types';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Youtube, Globe, Instagram } from 'lucide-react';

export function ContentReferenceConfig({ nodeId }: { nodeId: string }) {
  const nodes = useWorkflowStore((s) => s.nodes);
  const updateNodeConfig = useWorkflowStore((s) => s.updateNodeConfig);
  const node = nodes.find((n) => n.id === nodeId);
  if (!node) return null;

  const config = node.data.config as ContentReferenceNodeConfig;

  const update = (changes: Partial<ContentReferenceNodeConfig>) => {
    updateNodeConfig(nodeId, changes);
  };

  const handleUrlChange = (url: string) => {
    const platform = detectPlatform(url);
    update({ url, platform });
  };

  const detectedPlatform = detectPlatform(config.url);
  const isVideo =
    detectedPlatform === 'youtube' ||
    detectedPlatform === 'tiktok' ||
    detectedPlatform === 'instagram';

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Source</span>
        <div className="space-y-2">
          <Label className="text-[13px] text-[#e0e0e0]">Content URL</Label>
          <Input
            value={config.url}
            onChange={(e) => handleUrlChange(e.target.value)}
            placeholder="https://youtube.com/watch?v=... or any URL"
            className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl text-[13px]"
          />
          {config.url && (
            <div className="flex items-center gap-2 text-[11px] text-[#CDCDCD]">
              <PlatformIcon platform={detectedPlatform} />
              <span>Detected: {platformLabel(detectedPlatform)}</span>
            </div>
          )}
        </div>
      </div>

      <div className="h-px bg-[#2a2a2a]" />

      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Options</span>

        {isVideo && (
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label className="text-[13px] text-[#e0e0e0]">Extract Key Frames</Label>
              <p className="text-[11px] text-[#CDCDCD]">Capture frames from the video</p>
            </div>
            <Switch
              checked={config.extractKeyFrames}
              onCheckedChange={(v) => update({ extractKeyFrames: v })}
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
      </div>

      <div className="h-px bg-[#2a2a2a]" />

      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Output</span>
        <div className="rounded-xl border border-[#333] bg-[#222] px-4 py-3 space-y-1">
          <p className="text-[13px] font-medium text-[#e0e0e0]">Output Fields</p>
          <p className="text-[10px] text-[#CDCDCD]">
            transcript, title, description, source_url, summary
          </p>
          <p className="text-[10px] text-[#CDCDCD]">
            {isVideo
              ? 'Audio will be transcribed via Whisper.'
              : 'Page text will be extracted.'}
          </p>
        </div>
      </div>
    </div>
  );
}

function detectPlatform(
  url: string,
): ContentReferenceNodeConfig['platform'] {
  if (!url) return 'auto';
  try {
    const hostname = new URL(url).hostname;
    if (hostname.includes('youtube.com') || hostname.includes('youtu.be'))
      return 'youtube';
    if (hostname.includes('tiktok.com')) return 'tiktok';
    if (hostname.includes('instagram.com')) return 'instagram';
    return 'web';
  } catch {
    return 'auto';
  }
}

function platformLabel(p: string): string {
  const map: Record<string, string> = {
    youtube: 'YouTube Video',
    tiktok: 'TikTok Video',
    instagram: 'Instagram Reel',
    web: 'Web Page',
    auto: 'Unknown',
  };
  return map[p] || 'Unknown';
}

function PlatformIcon({ platform }: { platform: string }) {
  switch (platform) {
    case 'youtube':
      return <Youtube className="h-3.5 w-3.5 text-red-500" />;
    case 'instagram':
      return <Instagram className="h-3.5 w-3.5 text-pink-500" />;
    default:
      return <Globe className="h-3.5 w-3.5 text-[#ABABAB]" />;
  }
}
