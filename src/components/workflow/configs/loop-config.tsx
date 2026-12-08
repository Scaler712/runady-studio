'use client';

import { useWorkflowStore } from '@/lib/workflows/store';
import type { LoopNodeConfig } from '@/lib/workflows/types';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

export function LoopConfig({ nodeId }: { nodeId: string }) {
  const nodes = useWorkflowStore((s) => s.nodes);
  const updateNodeConfig = useWorkflowStore((s) => s.updateNodeConfig);
  const node = nodes.find((n) => n.id === nodeId);
  if (!node) return null;

  const config = node.data.config as LoopNodeConfig;

  const update = (changes: Partial<LoopNodeConfig>) => {
    updateNodeConfig(nodeId, changes);
  };

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Loop Mode</span>

        <div className="space-y-2">
          <Label className="text-[13px] text-[#e0e0e0]">Mode</Label>
          <Select value={config.mode} onValueChange={(v) => update({ mode: v as LoopNodeConfig['mode'] })}>
            <SelectTrigger className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px] hover:shadow-sm transition-all duration-150">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-[#1e1e1e] border-[#333] rounded-xl shadow-xl">
              <SelectItem value="count">Count (run N times)</SelectItem>
              <SelectItem value="array">Array (iterate items)</SelectItem>
            </SelectContent>
          </Select>
          <p className="text-[11px] text-[#CDCDCD]">
            {config.mode === 'count'
              ? 'Run downstream nodes a fixed number of times'
              : 'Iterate over each item in an upstream array'}
          </p>
        </div>
      </div>

      <div className="h-px bg-[#2a2a2a]" />

      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Settings</span>

        {config.mode === 'count' ? (
          <div className="space-y-2">
            <Label className="text-[13px] text-[#e0e0e0]">Iterations</Label>
            <Input
              type="number"
              min={1}
              max={100}
              value={config.iterations}
              onChange={(e) => {
                const v = Math.min(100, Math.max(1, parseInt(e.target.value) || 1));
                update({ iterations: v });
              }}
              className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px]"
            />
            <p className="text-[11px] text-[#CDCDCD]">
              Number of times to execute downstream nodes (1-100)
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            <Label className="text-[13px] text-[#e0e0e0]">Source field</Label>
            <Input
              type="text"
              value={config.sourceField}
              onChange={(e) => update({ sourceField: e.target.value })}
              placeholder="e.g. media_1.output.urls"
              className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px] font-mono"
            />
            <p className="text-[11px] text-[#CDCDCD]">
              Template path to an upstream array. Use the variable picker to find the right field.
            </p>
          </div>
        )}

        <div className="space-y-2">
          <Label className="text-[13px] text-[#e0e0e0]">Max concurrent</Label>
          <Select
            value="1"
            disabled
          >
            <SelectTrigger className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px] opacity-60 cursor-not-allowed">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-[#1e1e1e] border-[#333] rounded-xl shadow-xl">
              <SelectItem value="1">1 (Sequential)</SelectItem>
            </SelectContent>
          </Select>
          <p className="text-[11px] text-[#CDCDCD]">
            Concurrent execution is temporarily disabled to prevent a data race. Iterations run sequentially.
          </p>
        </div>
      </div>

      <div className="h-px bg-[#2a2a2a]" />

      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Template Variables</span>
        <div className="rounded-xl border border-[#333] bg-[#222] px-4 py-3 space-y-2">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <code className="text-[10px] text-[#C15F3C] bg-[#C15F3C]/10 px-1.5 py-0.5 rounded font-mono">
                {'{{loop.output.current}}'}
              </code>
              <p className="text-[11px] text-[#CDCDCD]">Current item value</p>
            </div>
            <div className="flex items-center gap-2">
              <code className="text-[10px] text-[#C15F3C] bg-[#C15F3C]/10 px-1.5 py-0.5 rounded font-mono">
                {'{{loop.output.index}}'}
              </code>
              <p className="text-[11px] text-[#CDCDCD]">Current 0-based index</p>
            </div>
            <div className="flex items-center gap-2">
              <code className="text-[10px] text-[#C15F3C] bg-[#C15F3C]/10 px-1.5 py-0.5 rounded font-mono">
                {'{{loop.output.count}}'}
              </code>
              <p className="text-[11px] text-[#CDCDCD]">Total iterations</p>
            </div>
          </div>
          <p className="text-[11px] text-[#CDCDCD]">
            Use these in downstream node prompts. Replace &quot;loop&quot; with this node&apos;s actual ID.
          </p>
        </div>
      </div>
    </div>
  );
}
