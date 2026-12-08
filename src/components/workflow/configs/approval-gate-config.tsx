'use client';

import { useWorkflowStore } from '@/lib/workflows/store';
import type { ApprovalGateNodeConfig } from '@/lib/workflows/types';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';

export function ApprovalGateConfig({ nodeId }: { nodeId: string }) {
  const nodes = useWorkflowStore((s) => s.nodes);
  const updateNodeConfig = useWorkflowStore((s) => s.updateNodeConfig);
  const node = nodes.find((n) => n.id === nodeId);
  if (!node) return null;
  const config = node.data.config as ApprovalGateNodeConfig;

  const update = (partial: Partial<ApprovalGateNodeConfig>) => {
    updateNodeConfig(nodeId, partial);
  };

  return (
    <div className="space-y-4">
      <div>
        <Label className="text-xs text-[#666] uppercase">Approval Message</Label>
        <Textarea
          value={config.message}
          onChange={(e) => update({ message: e.target.value })}
          placeholder="Please review the generated content before publishing."
          className="mt-1"
          rows={3}
        />
        <p className="text-[10px] text-[#666] mt-1">
          This message is shown when workflow pauses for approval.
        </p>
      </div>
      <div className="flex items-center justify-between">
        <Label className="text-xs text-[#ccc]">Notify via email</Label>
        <Switch
          checked={config.notifyEmail}
          onCheckedChange={(v) => update({ notifyEmail: v })}
        />
      </div>
      <div>
        <Label className="text-xs text-[#666] uppercase">Auto-approve after (hours)</Label>
        <Input
          type="number"
          min={0}
          value={config.autoApproveAfter}
          onChange={(e) => update({ autoApproveAfter: Math.max(0, Number(e.target.value)) })}
          className="mt-1"
        />
        <p className="text-[10px] text-[#666] mt-1">
          Set to 0 to require manual approval. Otherwise auto-approves after the specified hours.
        </p>
      </div>
    </div>
  );
}
