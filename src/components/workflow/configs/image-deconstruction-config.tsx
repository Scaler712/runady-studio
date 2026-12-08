'use client';

import { useWorkflowStore } from '@/lib/workflows/store';
import type { ImageDeconstructionNodeConfig } from '@/lib/workflows/types';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';

export function ImageDeconstructionConfig({ nodeId }: { nodeId: string }) {
  const node = useWorkflowStore((s) => s.nodes.find((n) => n.id === nodeId));
  const updateNodeConfig = useWorkflowStore((s) => s.updateNodeConfig);

  if (!node) return null;
  const config = node.data.config as ImageDeconstructionNodeConfig;

  return (
    <div className="space-y-6">
      {/* Vision model */}
      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Vision Model</span>
        <div className="space-y-1.5">
          <Label className="text-[13px] text-[#e0e0e0]">Provider</Label>
          <Select
            value={config.provider}
            onValueChange={(v) => updateNodeConfig(nodeId, { provider: v as ImageDeconstructionNodeConfig['provider'] })}
          >
            <SelectTrigger className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-[#1e1e1e] border-[#333] rounded-xl shadow-xl">
              <SelectItem value="gemini">Gemini 2.5 Pro (server key)</SelectItem>
              <SelectItem value="openai">GPT-4o (OpenAI)</SelectItem>
              <SelectItem value="anthropic">Claude Opus 4.6 (Anthropic)</SelectItem>
            </SelectContent>
          </Select>
          <p className="text-[11px] text-[#777]">
            Gemini is the default because it produces the most faithful photorealistic detail. GPT-4o and Claude use your own BYOK keys.
          </p>
        </div>
      </div>

      <div className="h-px bg-[#2a2a2a]" />

      {/* Output format */}
      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Output Format</span>
        <div className="space-y-1.5">
          <Label className="text-[13px] text-[#e0e0e0]">Style</Label>
          <Select
            value={config.format}
            onValueChange={(v) => updateNodeConfig(nodeId, { format: v as ImageDeconstructionNodeConfig['format'] })}
          >
            <SelectTrigger className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-[#1e1e1e] border-[#333] rounded-xl shadow-xl">
              <SelectItem value="prose">Prose — single hyper-detailed paragraph (Nano Banana Pro style)</SelectItem>
              <SelectItem value="json">JSON — structured schema (subject/pose/camera/lighting/…)</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="h-px bg-[#2a2a2a]" />

      {/* Input source toggle */}
      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Input</span>
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-0.5 flex-1">
            <Label className="text-[13px] text-[#e0e0e0]">Use connected image</Label>
            <p className="text-[11px] text-[#777]">
              When on, ignores the uploaded image and uses whatever image arrives from the connected input slot.
            </p>
          </div>
          <Switch
            checked={!!config.imageFromInput}
            onCheckedChange={(checked) => updateNodeConfig(nodeId, { imageFromInput: checked })}
          />
        </div>
      </div>
    </div>
  );
}
