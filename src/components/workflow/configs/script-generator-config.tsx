'use client';

import { useWorkflowStore } from '@/lib/workflows/store';
import type { ScriptGeneratorNodeConfig } from '@/lib/workflows/types';
import { HOOK_TYPES } from '@/lib/workflows/constants';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Slider } from '@/components/ui/slider';
import { Checkbox } from '@/components/ui/checkbox';

export function ScriptGeneratorConfig({ nodeId }: { nodeId: string }) {
  const nodes = useWorkflowStore((s) => s.nodes);
  const updateNodeConfig = useWorkflowStore((s) => s.updateNodeConfig);
  const node = nodes.find((n) => n.id === nodeId);
  if (!node) return null;

  const config = node.data.config as ScriptGeneratorNodeConfig;

  const update = (changes: Partial<ScriptGeneratorNodeConfig>) => {
    updateNodeConfig(nodeId, changes);
  };

  const toggleHookType = (type: ScriptGeneratorNodeConfig['hookTypes'][number]) => {
    const current = config.hookTypes || [];
    if (current.includes(type)) {
      update({ hookTypes: current.filter((t) => t !== type) });
    } else {
      update({ hookTypes: [...current, type] });
    }
  };

  return (
    <div className="space-y-6">
      {/* Source */}
      <div className="space-y-4">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Source</span>
        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <Label className="text-[13px] text-[#e0e0e0]">Product From Input</Label>
            <p className="text-[11px] text-[#CDCDCD]">Use product description from connected node</p>
          </div>
          <Switch
            checked={config.textFromInput ?? false}
            onCheckedChange={(v) => update({ textFromInput: v })}
          />
        </div>

        {!config.textFromInput && (
          <div className="space-y-2">
            <Label className="text-[13px] text-[#e0e0e0]">Product Description</Label>
            <Textarea
              value={config.productDescription || ''}
              onChange={(e) => update({ productDescription: e.target.value })}
              placeholder="Describe your product, its features, and unique selling points..."
              className="bg-[#222] border-[#333] text-[#e0e0e0] min-h-[100px] rounded-xl text-[13px] focus:ring-1 focus:ring-[#D4D4D4] focus:border-[#444] transition-shadow"
              rows={4}
            />
            <p className="text-[11px] text-[#CDCDCD]">
              What is the product? What problem does it solve?
            </p>
          </div>
        )}

        {config.textFromInput && (
          <div className="rounded-xl border border-[#333] bg-[#222] px-4 py-3">
            <p className="text-[11px] text-[#CDCDCD]">Product description will come from a connected upstream node</p>
          </div>
        )}
      </div>

      <div className="h-px bg-[#2a2a2a]" />

      {/* Audience */}
      <div className="space-y-4">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Audience</span>
        <div className="space-y-2">
          <Label className="text-[13px] text-[#e0e0e0]">Target Audience</Label>
          <Input
            value={config.targetAudience || ''}
            onChange={(e) => update({ targetAudience: e.target.value })}
            placeholder="e.g., busy professionals, fitness enthusiasts..."
            className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl text-[13px]"
          />
        </div>
      </div>

      <div className="h-px bg-[#2a2a2a]" />

      {/* Hook Configuration */}
      <div className="space-y-4">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Hook Configuration</span>
        <div className="space-y-2">
          <Label className="text-[13px] text-[#e0e0e0]">Hook Types</Label>
          <div className="grid grid-cols-2 gap-2">
            {HOOK_TYPES.map((type) => (
              <div key={type.value} className="flex items-center space-x-2">
                <Checkbox
                  id={`hook-${type.value}`}
                  checked={(config.hookTypes || []).includes(type.value)}
                  onCheckedChange={() => toggleHookType(type.value)}
                />
                <label
                  htmlFor={`hook-${type.value}`}
                  className="text-[13px] text-[#e0e0e0] cursor-pointer"
                >
                  {type.label}
                </label>
              </div>
            ))}
          </div>
          <p className="text-[11px] text-[#CDCDCD]">
            Select which hook styles to generate
          </p>
        </div>

        <div className="space-y-2">
          <Label className="text-[13px] text-[#e0e0e0]">
            Hooks Per Type: {config.hooksPerType || 5}
          </Label>
          <Slider
            value={[config.hooksPerType || 5]}
            onValueChange={([v]) => update({ hooksPerType: v })}
            min={1}
            max={20}
            step={1}
            className="py-2"
          />
          <p className="text-[11px] text-[#CDCDCD]">
            Number of hook variations per selected type
          </p>
        </div>

        {/* Summary */}
        <div className="rounded-xl border border-[#333] bg-[#222] px-4 py-3">
          <p className="text-[13px] text-[#e0e0e0]">
            Will generate{' '}
            <span className="font-medium">
              {((config.hookTypes?.length || 0) * (config.hooksPerType || 5))} hooks
            </span>{' '}
            ({config.hookTypes?.length || 0} types × {config.hooksPerType || 5} each)
          </p>
        </div>
      </div>
    </div>
  );
}
