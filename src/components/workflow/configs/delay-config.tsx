'use client';

import { useWorkflowStore } from '@/lib/workflows/store';
import type { DelayNodeConfig } from '@/lib/workflows/types';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

export function DelayConfig({ nodeId }: { nodeId: string }) {
  const nodes = useWorkflowStore((s) => s.nodes);
  const updateNodeConfig = useWorkflowStore((s) => s.updateNodeConfig);
  const node = nodes.find((n) => n.id === nodeId);
  if (!node) return null;
  const config = node.data.config as DelayNodeConfig;

  const update = (partial: Partial<DelayNodeConfig>) => {
    updateNodeConfig(nodeId, partial);
  };

  return (
    <div className="space-y-4">
      <div>
        <Label className="text-xs text-[#666] uppercase">Duration</Label>
        <Input
          type="number"
          min={0}
          value={config.duration}
          onChange={(e) => update({ duration: Math.max(0, Number(e.target.value)) })}
          className="mt-1"
        />
      </div>
      <div>
        <Label className="text-xs text-[#666] uppercase">Unit</Label>
        <Select value={config.unit} onValueChange={(v) => update({ unit: v as DelayNodeConfig['unit'] })}>
          <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="seconds">Seconds</SelectItem>
            <SelectItem value="minutes">Minutes</SelectItem>
            <SelectItem value="hours">Hours</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <p className="text-[10px] text-[#666]">
        Pauses execution for the specified time. Upstream data passes through unchanged.
      </p>
    </div>
  );
}
