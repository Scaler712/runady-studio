'use client';

import { useWorkflowStore } from '@/lib/workflows/store';
import type { ExportNodeConfig } from '@/lib/workflows/types';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

export function ExportConfig({ nodeId }: { nodeId: string }) {
  const nodes = useWorkflowStore((s) => s.nodes);
  const updateNodeConfig = useWorkflowStore((s) => s.updateNodeConfig);
  const node = nodes.find((n) => n.id === nodeId);
  if (!node) return null;

  const config = node.data.config as ExportNodeConfig;

  const update = (changes: Partial<ExportNodeConfig>) => {
    updateNodeConfig(nodeId, changes);
  };

  return (
    <div className="space-y-6">
      {/* Destination Section */}
      <div className="space-y-4">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Destination</span>
        <div className="space-y-2">
          <Label className="text-[13px] text-[#e0e0e0]">Destination</Label>
          <Select
            value={config.destination}
            onValueChange={(v) => update({ destination: v as ExportNodeConfig['destination'] })}
          >
            <SelectTrigger className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px] hover:shadow-sm transition-all duration-150">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-[#1e1e1e] border-[#333] rounded-xl shadow-xl">
              <SelectItem value="library">Media Library</SelectItem>
              <SelectItem value="download">Download</SelectItem>
            </SelectContent>
          </Select>
          <p className="text-[11px] text-[#CDCDCD]">
            {config.destination === 'library'
              ? 'Saves the output to your Runady media library'
              : 'Provides a download link when the workflow completes'}
          </p>
        </div>
      </div>

      <div className="h-px bg-[#2a2a2a]" />

      {/* Format Section */}
      <div className="space-y-4">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Format</span>
        <div className="space-y-2">
          <Label className="text-[13px] text-[#e0e0e0]">Format</Label>
          <Select value={config.format} onValueChange={(v) => update({ format: v as ExportNodeConfig['format'] })}>
            <SelectTrigger className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px] hover:shadow-sm transition-all duration-150">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-[#1e1e1e] border-[#333] rounded-xl shadow-xl">
              <SelectItem value="mp4">MP4 (Video)</SelectItem>
              <SelectItem value="webm">WebM (Video)</SelectItem>
              <SelectItem value="png">PNG (Image)</SelectItem>
              <SelectItem value="jpg">JPG (Image)</SelectItem>
              <SelectItem value="webp">WebP (Image)</SelectItem>
              <SelectItem value="gif">GIF (Animated)</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label className="text-[13px] text-[#e0e0e0]">Quality</Label>
          <Select value={config.quality} onValueChange={(v) => update({ quality: v as ExportNodeConfig['quality'] })}>
            <SelectTrigger className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px] hover:shadow-sm transition-all duration-150">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-[#1e1e1e] border-[#333] rounded-xl shadow-xl">
              <SelectItem value="standard">Standard</SelectItem>
              <SelectItem value="high">High</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="h-px bg-[#2a2a2a]" />

      {/* Naming Section */}
      <div className="space-y-4">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Naming</span>
        <div className="space-y-2">
          <Label className="text-[13px] text-[#e0e0e0]">File Name Template</Label>
          <Input
            value={config.fileNameTemplate}
            onChange={(e) => update({ fileNameTemplate: e.target.value })}
            placeholder="workflow-{{date}}-{{index}}"
            className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl text-[13px] font-mono"
          />
          <p className="text-[11px] text-[#CDCDCD]">
            Available tokens: {'{{date}}'}, {'{{index}}'}, {'{{workflow_name}}'}
          </p>
        </div>
      </div>
    </div>
  );
}
