'use client';

import { useWorkflowStore } from '@/lib/workflows/store';
import type { ImageGenerationNodeConfig } from '@/lib/workflows/types';
import { ASPECT_RATIOS, IMAGE_MODELS, IMAGE_RESOLUTIONS, IMAGE_OUTPUT_FORMATS, IMAGE_QUALITY_OPTIONS } from '@/lib/workflows/constants';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { VariablePicker } from '../variable-picker';
import { EnhanceButton } from '../skills/enhance-button';
import { REALISM_TIERS } from '@/lib/rules/realism';

function getRealismLabel(level: number): string {
  return REALISM_TIERS[Math.max(0, Math.min(8, Math.round(level)))]?.label ?? '';
}

export function ImageGenerationConfig({ nodeId }: { nodeId: string }) {
  const nodes = useWorkflowStore((s) => s.nodes);
  const edges = useWorkflowStore((s) => s.edges);
  const updateNodeConfig = useWorkflowStore((s) => s.updateNodeConfig);
  const node = nodes.find((n) => n.id === nodeId);
  if (!node) return null;

  const config = node.data.config as ImageGenerationNodeConfig;

  // Detect connections
  const hasConnectedPrompt = edges.some((e) => e.target === nodeId && e.targetHandle === 'text_prompt');
  const hasConnectedRef = edges.some((e) => e.target === nodeId && e.targetHandle === 'reference_image');

  const update = (changes: Partial<ImageGenerationNodeConfig>) => {
    updateNodeConfig(nodeId, changes);
  };

  return (
    <div className="space-y-6">
      {/* Model */}
      <div className="space-y-2">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Model</span>
        <Select value={config.model} onValueChange={(v) => update({ model: v })}>
          <SelectTrigger className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px] hover:shadow-sm transition-all duration-150">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="bg-[#1e1e1e] border-[#333] rounded-xl shadow-xl">
            {IMAGE_MODELS.map((m) => (
              <SelectItem key={m.value} value={m.value}>
                {m.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="h-px bg-[#2a2a2a]" />

      {/* Prompt From Input — placed before prompt field for clarity */}
      <div className="space-y-4">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Prompt</span>
        <div className="rounded-xl border border-[#333] bg-[#222] px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label className="text-[13px] text-[#e0e0e0]">Prompt From Input</Label>
              <p className="text-[11px] text-[#CDCDCD]">Use prompt from connected node</p>
            </div>
            <Switch
              checked={config.promptFromInput ?? false}
              onCheckedChange={(v) => update({ promptFromInput: v })}
            />
          </div>
        </div>
      </div>

      {/* Prompt field — hidden when promptFromInput is on */}
      {!config.promptFromInput && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label className="text-[13px] text-[#e0e0e0]">Prompt</Label>
            <div className="flex items-center gap-2">
              <EnhanceButton
                prompt={config.prompt}
                onEnhanced={(v) => update({ prompt: v })}
                targetModel={config.model}
                contentHints={['image', 'ad']}
                compact
              />
              <VariablePicker nodeId={nodeId} onInsert={(v) => update({ prompt: (config.prompt || '') + v })} />
            </div>
          </div>
          <Textarea
            value={config.prompt}
            onChange={(e) => update({ prompt: e.target.value })}
            placeholder="A professional product photo with studio lighting..."
            className="bg-[#222] border-[#333] text-[#e0e0e0] min-h-[100px] text-[13px] font-mono rounded-xl focus:ring-1 focus:ring-[#D4D4D4] focus:border-[#444] transition-shadow"
            rows={4}
          />
          <p className="text-[11px] text-[#CDCDCD]">
            Use {'{{nodeId.output.field}}'} for dynamic content
          </p>
        </div>
      )}

      {/* Message shown when promptFromInput is on */}
      {config.promptFromInput && (
        <div className="rounded-xl border border-[#333] bg-[#222] px-4 py-3">
          <p className="text-[11px] text-[#CDCDCD]">Prompt will come from a connected upstream node</p>
        </div>
      )}

      <div className="h-px bg-[#2a2a2a]" />

      {/* Image From Input */}
      <div className="space-y-4">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Image Source</span>
        <div className="rounded-xl border border-[#333] bg-[#222] px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label className="text-[13px] text-[#e0e0e0]">Image From Input</Label>
              <p className="text-[11px] text-[#CDCDCD]">Use image from connected node</p>
            </div>
            <Switch
              checked={config.imageFromInput ?? false}
              onCheckedChange={(v) => update({ imageFromInput: v })}
            />
          </div>
        </div>
      </div>

      {/* Message shown when imageFromInput is on */}
      {config.imageFromInput && (
        <div className="rounded-xl border border-[#333] bg-[#222] px-4 py-3">
          <p className="text-[11px] text-[#CDCDCD]">Image will come from a connected upstream node</p>
        </div>
      )}

      <div className="h-px bg-[#2a2a2a]" />

      {/* Realism / Camera / iPhone — rule engines */}
      <div className="space-y-4">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Realism</span>
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label className="text-[13px] text-[#e0e0e0]">Tier: {config.realismTier ?? 0}</Label>
            <span className="text-[11px] text-[#777]">{getRealismLabel(config.realismTier ?? 0)}</span>
          </div>
          <input
            type="range"
            min={0}
            max={8}
            step={1}
            value={config.realismTier ?? 0}
            onChange={(e) => update({ realismTier: parseInt(e.target.value, 10) })}
            className="w-full accent-[#C15F3C]"
          />
          <p className="text-[11px] text-[#CDCDCD]">
            0 = clean studio · 8 = full iPhone candid (applies ~20 realism anchors)
          </p>
        </div>

        <div className="space-y-2">
          <Label className="text-[13px] text-[#e0e0e0]">Camera profile</Label>
          <Select
            value={config.cameraProfile || 'none'}
            onValueChange={(v) => update({ cameraProfile: v === 'none' ? undefined : v })}
          >
            <SelectTrigger className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-[#1e1e1e] border-[#333] rounded-xl">
              <SelectItem value="none">None</SelectItem>
              <SelectItem value="selfie_front">iPhone selfie (front cam)</SelectItem>
              <SelectItem value="rear_cam">iPhone rear cam</SelectItem>
              <SelectItem value="mirror">Mirror selfie</SelectItem>
              <SelectItem value="overhead_flatlay">Overhead flat-lay</SelectItem>
              <SelectItem value="professional">Professional camera</SelectItem>
              <SelectItem value="editorial">Editorial fashion</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <Label className="text-[13px] text-[#e0e0e0]">iPhone trick (IMG_7291.HEIC)</Label>
            <p className="text-[11px] text-[#CDCDCD]">Prepends a real-phone-file filename for photoreal bias</p>
          </div>
          <Switch
            checked={!!config.iphoneTrick}
            onCheckedChange={(v) => update({ iphoneTrick: v })}
          />
        </div>
      </div>

      <div className="h-px bg-[#2a2a2a]" />

      {/* Aspect Ratio */}
      <div className="space-y-4">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Output Settings</span>
        <div className="space-y-2">
          <Label className="text-[13px] text-[#e0e0e0]">Aspect Ratio</Label>
          <RadioGroup
            value={config.aspectRatio}
            onValueChange={(v) => update({ aspectRatio: v as ImageGenerationNodeConfig['aspectRatio'] })}
            className="flex gap-2"
          >
            {ASPECT_RATIOS.map((ratio) => (
              <div key={ratio.value} className="flex items-center">
                <RadioGroupItem value={ratio.value} id={`img-ar-${ratio.value}`} className="sr-only peer" />
                <Label
                  htmlFor={`img-ar-${ratio.value}`}
                  className="px-3 py-1.5 rounded-xl text-[12px] border border-[#333] bg-[#222] text-[#ABABAB] cursor-pointer peer-data-[state=checked]:border-[#1A1A1A] peer-data-[state=checked]:text-[#e0e0e0] peer-data-[state=checked]:bg-[#2a2a2a] peer-data-[state=checked]:shadow-sm"
                >
                  {ratio.label}
                </Label>
              </div>
            ))}
          </RadioGroup>
        </div>
      </div>

      {/* Resolution */}
      <div className="space-y-2">
        <Label className="text-[13px] text-[#e0e0e0]">Resolution</Label>
        <Select value={config.resolution} onValueChange={(v) => update({ resolution: v })}>
          <SelectTrigger className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px] hover:shadow-sm transition-all duration-150">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="bg-[#1e1e1e] border-[#333] rounded-xl shadow-xl">
            {IMAGE_RESOLUTIONS.map((r) => (
              <SelectItem key={r.value} value={r.value}>
                {r.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Output Format */}
      <div className="space-y-2">
        <Label className="text-[13px] text-[#e0e0e0]">Output Format</Label>
        <Select value={config.outputFormat} onValueChange={(v) => update({ outputFormat: v })}>
          <SelectTrigger className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px] hover:shadow-sm transition-all duration-150">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="bg-[#1e1e1e] border-[#333] rounded-xl shadow-xl">
            {IMAGE_OUTPUT_FORMATS.map((f) => (
              <SelectItem key={f.value} value={f.value}>
                {f.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Quality — gpt-image-2 only */}
      {config.model === 'gpt-image-2' && (
        <div className="space-y-2">
          <Label className="text-[13px] text-[#e0e0e0]">Quality</Label>
          <Select
            value={config.quality ?? 'high'}
            onValueChange={(v) => update({ quality: v as 'low' | 'medium' | 'high' })}
          >
            <SelectTrigger className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px] hover:shadow-sm transition-all duration-150">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-[#1e1e1e] border-[#333] rounded-xl shadow-xl">
              {IMAGE_QUALITY_OPTIONS.map((q) => (
                <SelectItem key={q.value} value={q.value}>
                  {q.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-[11px] text-[#CDCDCD]">Higher quality is slower and costs more.</p>
        </div>
      )}

      {/* Edit Mode */}
      <div className="rounded-xl border border-[#333] bg-[#222] px-4 py-3">
        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <Label className="text-[13px] text-[#e0e0e0]">Edit Mode</Label>
            <p className="text-[11px] text-[#CDCDCD]">Edit an existing image instead of generating new</p>
          </div>
          <Switch
            checked={config.editMode ?? false}
            onCheckedChange={(v) => update({ editMode: v })}
          />
        </div>
      </div>

      {/* Number of Images */}
      <div className="space-y-2">
        <Label className="text-[13px] text-[#e0e0e0]">Number of Images</Label>
        <Input
          type="number"
          min={1}
          max={4}
          value={config.numImages ?? 1}
          onChange={(e) => update({ numImages: parseInt(e.target.value) || 1 })}
          className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl text-[13px]"
        />
      </div>

      {/* Image URLs */}
      {!config.imageFromInput && (config.imageUrls?.length ?? 0) > 0 && (
        <div className="space-y-2">
          <Label className="text-[13px] text-[#e0e0e0]">Image URLs</Label>
          <div className="space-y-1">
            {config.imageUrls?.map((url, i) => (
              <div key={i} className="flex items-center gap-2 bg-[#222] border border-[#333] rounded-xl p-2">
                <span className="text-xs text-blue-400 font-mono truncate flex-1">{url}</span>
                <button
                  onClick={() => update({ imageUrls: config.imageUrls?.filter((_, idx) => idx !== i) })}
                  className="text-[#ABABAB] hover:text-red-500 text-xs"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Connection status indicators ── */}
      {(hasConnectedPrompt || hasConnectedRef) && (
        <div className="space-y-1.5 pt-2 border-t border-[#2a2a30]">
          <label className="text-[11px] text-[#555] uppercase tracking-wider">Connected Inputs</label>
          {hasConnectedPrompt && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#252530]">
              <div className="w-2 h-2 rounded-full bg-yellow-500" />
              <span className="text-[12px] text-[#999]">Text prompt from upstream node</span>
            </div>
          )}
          {hasConnectedRef && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#252530]">
              <div className="w-2 h-2 rounded-full bg-green-500" />
              <span className="text-[12px] text-[#999]">Reference image from upstream node</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
