'use client';

import { useState } from 'react';
import { useWorkflowStore } from '@/lib/workflows/store';
import type { AssemblyNodeConfig } from '@/lib/workflows/types';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Plus, X } from 'lucide-react';

const RESOLUTION_OPTIONS = [
  { value: 'portrait_16_9', label: 'Portrait 16:9 (1080x1920)' },
  { value: 'portrait_4_3', label: 'Portrait 4:3 (768x1024)' },
  { value: 'landscape_16_9', label: 'Landscape 16:9 (1920x1080)' },
  { value: 'landscape_4_3', label: 'Landscape 4:3 (1024x768)' },
  { value: 'square_hd', label: 'Square HD (1080x1080)' },
  { value: 'square', label: 'Square (720x720)' },
  { value: 'custom', label: 'Custom' },
] as const;

export function AssemblyConfig({ nodeId }: { nodeId: string }) {
  const nodes = useWorkflowStore((s) => s.nodes);
  const updateNodeConfig = useWorkflowStore((s) => s.updateNodeConfig);
  const node = nodes.find((n) => n.id === nodeId);
  if (!node) return null;

  const config = node.data.config as AssemblyNodeConfig;

  const update = (changes: Partial<AssemblyNodeConfig>) => {
    updateNodeConfig(nodeId, changes);
  };

  return (
    <div className="space-y-6">
      {/* Resolution */}
      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Output Settings</span>
        <div className="space-y-2">
          <Label className="text-[13px] text-[#e0e0e0]">Resolution</Label>
          <Select
            value={config.resolution}
            onValueChange={(v) => update({ resolution: v as AssemblyNodeConfig['resolution'] })}
          >
            <SelectTrigger className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px] hover:shadow-sm transition-all duration-150">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-[#1e1e1e] border-[#333] rounded-xl shadow-xl">
              {RESOLUTION_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-[11px] text-[#CDCDCD]">
            All input videos will be resized to this resolution
          </p>
        </div>

        {config.resolution === 'custom' && (
          <div className="flex gap-3">
            <div className="flex-1 space-y-1">
              <Label className="text-[13px] text-[#e0e0e0]">Width</Label>
              <Input
                type="number"
                value={config.customWidth || ''}
                onChange={(e) => update({ customWidth: parseInt(e.target.value) || undefined })}
                placeholder="1920"
                className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px]"
              />
            </div>
            <div className="flex-1 space-y-1">
              <Label className="text-[13px] text-[#e0e0e0]">Height</Label>
              <Input
                type="number"
                value={config.customHeight || ''}
                onChange={(e) => update({ customHeight: parseInt(e.target.value) || undefined })}
                placeholder="1080"
                className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px]"
              />
            </div>
          </div>
        )}

        <div className="space-y-2">
          <Label className="text-[13px] text-[#e0e0e0]">Target FPS (optional)</Label>
          <Input
            type="number"
            value={config.targetFps || ''}
            onChange={(e) => update({ targetFps: parseInt(e.target.value) || undefined })}
            placeholder="30"
            className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px]"
          />
          <p className="text-[11px] text-[#CDCDCD]">
            Leave empty to keep original frame rates
          </p>
        </div>
      </div>

      <div className="h-px bg-[#2a2a2a]" />

      {/* Manual Video URLs */}
      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Manual Video URLs</span>
        <p className="text-[11px] text-[#CDCDCD]">
          Add video URLs directly. These will be merged after any connected upstream videos.
        </p>
        <ManualUrlList
          urls={config.manualVideoUrls}
          onChange={(urls) => update({ manualVideoUrls: urls })}
        />
      </div>

      <div className="h-px bg-[#2a2a2a]" />

      {/* Info */}
      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">How It Works</span>
        <div className="rounded-xl border border-[#333] bg-[#222] px-4 py-3 space-y-2">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-emerald-900/200" />
            <p className="text-[11px] text-[#CDCDCD]">
              Connect multiple video nodes to the input
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-blue-900/200" />
            <p className="text-[11px] text-[#CDCDCD]">
              Videos are merged in connection order
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-amber-900/200" />
            <p className="text-[11px] text-[#CDCDCD]">
              Minimum 2 videos required
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function ManualUrlList({ urls, onChange }: { urls: string[]; onChange: (urls: string[]) => void }) {
  const [draft, setDraft] = useState('');

  const addUrl = () => {
    const trimmed = draft.trim();
    if (!trimmed) return;
    onChange([...urls, trimmed]);
    setDraft('');
  };

  const removeUrl = (index: number) => {
    onChange(urls.filter((_, i) => i !== index));
  };

  return (
    <div className="space-y-2">
      {urls.map((url, i) => (
        <div key={i} className="flex items-center gap-2">
          <div className="flex-1 text-[12px] text-[#e0e0e0] truncate bg-[#222] border border-[#333] rounded-lg px-3 py-2">
            {url}
          </div>
          <button
            onClick={() => removeUrl(i)}
            className="h-7 w-7 flex items-center justify-center rounded-lg hover:bg-red-900/20 text-[#CDCDCD] hover:text-red-500 transition-colors"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
      <div className="flex gap-2">
        <Input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && addUrl()}
          placeholder="https://example.com/video.mp4"
          className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-9 text-[12px] flex-1"
        />
        <Button
          variant="outline"
          size="sm"
          onClick={addUrl}
          disabled={!draft.trim()}
          className="h-9 rounded-xl border-[#333]"
        >
          <Plus className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}
