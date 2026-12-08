'use client';

import { useState } from 'react';
import { ChevronDown, ChevronRight, RotateCw } from 'lucide-react';
import { useWorkflowStore } from '@/lib/workflows/store';
import type { NodeRetryConfig } from '@/lib/workflows/types';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';

interface RetryConfigSectionProps {
  nodeId: string;
}

export function RetryConfigSection({ nodeId }: RetryConfigSectionProps) {
  const nodes = useWorkflowStore((s) => s.nodes);
  const updateNodeData = useWorkflowStore((s) => s.updateNodeData);
  const node = nodes.find((n) => n.id === nodeId);
  const [isOpen, setIsOpen] = useState(false);

  if (!node) return null;

  const retryConfig: NodeRetryConfig = (node.data.retryConfig as NodeRetryConfig) || {
    enabled: false,
    maxRetries: 3,
    baseBackoffMs: 1000,
  };

  const update = (changes: Partial<NodeRetryConfig>) => {
    updateNodeData(nodeId, {
      retryConfig: { ...retryConfig, ...changes },
    });
  };

  return (
    <>
      <div className="h-px bg-[#2a2a2a]" />
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 w-full text-left group"
      >
        {isOpen ? (
          <ChevronDown className="h-3.5 w-3.5 text-[#ABABAB]" />
        ) : (
          <ChevronRight className="h-3.5 w-3.5 text-[#ABABAB]" />
        )}
        <RotateCw className="h-3.5 w-3.5 text-[#ABABAB]" />
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">
          Retry on Failure
        </span>
        {retryConfig.enabled && (
          <span className="ml-auto text-[10px] text-[#C15F3C] bg-[#C15F3C]/10 px-1.5 py-0.5 rounded-md font-medium">
            {retryConfig.maxRetries}x
          </span>
        )}
      </button>

      {isOpen && (
        <div className="space-y-4 pl-1">
          {/* Enable toggle */}
          <div className="flex items-center justify-between">
            <Label className="text-[13px] text-[#e0e0e0]">Enable retries</Label>
            <Switch
              checked={retryConfig.enabled}
              onCheckedChange={(checked) => update({ enabled: checked })}
            />
          </div>

          {retryConfig.enabled && (
            <>
              {/* Max retries */}
              <div className="space-y-2">
                <Label className="text-[13px] text-[#e0e0e0]">Max retries</Label>
                <Input
                  type="number"
                  min={1}
                  max={10}
                  value={retryConfig.maxRetries}
                  onChange={(e) => {
                    const v = Math.min(10, Math.max(1, parseInt(e.target.value) || 1));
                    update({ maxRetries: v });
                  }}
                  className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px]"
                />
                <p className="text-[11px] text-[#CDCDCD]">
                  Number of retry attempts (1-10)
                </p>
              </div>

              {/* Base backoff */}
              <div className="space-y-2">
                <Label className="text-[13px] text-[#e0e0e0]">Base backoff (ms)</Label>
                <Input
                  type="number"
                  min={500}
                  max={30000}
                  step={500}
                  value={retryConfig.baseBackoffMs}
                  onChange={(e) => {
                    const v = Math.min(30000, Math.max(500, parseInt(e.target.value) || 1000));
                    update({ baseBackoffMs: v });
                  }}
                  className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px]"
                />
                <p className="text-[11px] text-[#CDCDCD]">
                  Wait time before first retry. Doubles each attempt (exponential backoff).
                </p>
              </div>

              {/* Preview */}
              <div className="rounded-xl border border-[#333] bg-[#222] px-3 py-2.5">
                <p className="text-[11px] text-[#666]">
                  Backoff schedule:{' '}
                  {Array.from({ length: retryConfig.maxRetries }, (_, i) => {
                    const ms = Math.pow(2, i) * retryConfig.baseBackoffMs;
                    return ms >= 1000 ? `${(ms / 1000).toFixed(1)}s` : `${ms}ms`;
                  }).join(' → ')}
                </p>
              </div>
            </>
          )}

          {!retryConfig.enabled && (
            <p className="text-[11px] text-[#CDCDCD]">
              Uses Runner node global retry settings when disabled.
            </p>
          )}
        </div>
      )}
    </>
  );
}
