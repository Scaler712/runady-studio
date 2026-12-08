'use client';

import { useWorkflowStore } from '@/lib/workflows/store';
import type { ConditionalNodeConfig } from '@/lib/workflows/types';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

export function ConditionalConfig({ nodeId }: { nodeId: string }) {
  const nodes = useWorkflowStore((s) => s.nodes);
  const updateNodeConfig = useWorkflowStore((s) => s.updateNodeConfig);
  const node = nodes.find((n) => n.id === nodeId);
  if (!node) return null;
  const config = node.data.config as ConditionalNodeConfig;

  const update = (partial: Partial<ConditionalNodeConfig>) => {
    updateNodeConfig(nodeId, partial);
  };

  return (
    <div className="space-y-4">
      <div>
        <Label className="text-xs text-[#666] uppercase">Mode</Label>
        <Select value={config.mode} onValueChange={(v) => update({ mode: v as ConditionalNodeConfig['mode'] })}>
          <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="expression">Expression</SelectItem>
            <SelectItem value="contains">Contains</SelectItem>
            <SelectItem value="equals">Equals</SelectItem>
            <SelectItem value="greater_than">Greater Than</SelectItem>
            <SelectItem value="less_than">Less Than</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {config.mode === 'expression' ? (
        <div>
          <Label className="text-xs text-[#666] uppercase">Expression</Label>
          <Input
            value={config.expression}
            onChange={(e) => update({ expression: e.target.value })}
            placeholder='output.score > 80'
            className="mt-1 font-mono text-sm"
          />
          <p className="text-[10px] text-[#666] mt-1">
            Use &quot;output&quot; to access upstream node data. Returns true/false.
          </p>
        </div>
      ) : (
        <>
          <div>
            <Label className="text-xs text-[#666] uppercase">Field Name</Label>
            <Input
              value={config.field}
              onChange={(e) => update({ field: e.target.value })}
              placeholder="e.g., text, score, status"
              className="mt-1"
            />
          </div>
          <div>
            <Label className="text-xs text-[#666] uppercase">Compare Value</Label>
            <Input
              value={config.compareValue}
              onChange={(e) => update({ compareValue: e.target.value })}
              placeholder="Value to compare against"
              className="mt-1"
            />
          </div>
        </>
      )}
    </div>
  );
}
