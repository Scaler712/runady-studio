'use client';

import { useWorkflowStore } from '@/lib/workflows/store';
import type { WebhookNodeConfig } from '@/lib/workflows/types';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

export function WebhookConfig({ nodeId }: { nodeId: string }) {
  const nodes = useWorkflowStore((s) => s.nodes);
  const updateNodeConfig = useWorkflowStore((s) => s.updateNodeConfig);
  const node = nodes.find((n) => n.id === nodeId);
  if (!node) return null;
  const config = node.data.config as WebhookNodeConfig;

  const update = (partial: Partial<WebhookNodeConfig>) => {
    updateNodeConfig(nodeId, partial);
  };

  return (
    <div className="space-y-4">
      <div>
        <Label className="text-xs text-[#666] uppercase">Method</Label>
        <Select value={config.method} onValueChange={(v) => update({ method: v as WebhookNodeConfig['method'] })}>
          <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="GET">GET</SelectItem>
            <SelectItem value="POST">POST</SelectItem>
            <SelectItem value="PUT">PUT</SelectItem>
            <SelectItem value="PATCH">PATCH</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div>
        <Label className="text-xs text-[#666] uppercase">URL</Label>
        <Input
          value={config.url}
          onChange={(e) => update({ url: e.target.value })}
          placeholder="https://hooks.zapier.com/..."
          className="mt-1"
        />
      </div>
      {config.method !== 'GET' && (
        <div>
          <Label className="text-xs text-[#666] uppercase">Body Template (JSON)</Label>
          <Textarea
            value={config.bodyTemplate}
            onChange={(e) => update({ bodyTemplate: e.target.value })}
            placeholder={'{\n  "text": "{{llm-1.text}}"\n}'}
            className="mt-1 font-mono text-xs"
            rows={5}
          />
          <p className="text-[10px] text-[#666] mt-1">
            Use {'{{nodeId.field}}'} to reference upstream outputs.
          </p>
        </div>
      )}
      <div>
        <Label className="text-xs text-[#666] uppercase">Timeout (seconds)</Label>
        <Input
          type="number"
          min={1}
          max={300}
          value={config.timeout}
          onChange={(e) => update({ timeout: Math.max(1, Math.min(300, Number(e.target.value))) })}
          className="mt-1"
        />
      </div>
    </div>
  );
}
