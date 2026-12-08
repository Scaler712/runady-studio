'use client';

import { useWorkflowStore } from '@/lib/workflows/store';
import type { VoiceIsolateNodeConfig } from '@/lib/workflows/types';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';

export function VoiceIsolateConfig({ nodeId }: { nodeId: string }) {
  const nodes = useWorkflowStore((s) => s.nodes);
  const updateNodeConfig = useWorkflowStore((s) => s.updateNodeConfig);
  const node = nodes.find((n) => n.id === nodeId);
  if (!node) return null;

  const config = node.data.config as VoiceIsolateNodeConfig;

  const update = (changes: Partial<VoiceIsolateNodeConfig>) => {
    updateNodeConfig(nodeId, changes);
  };

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Source</span>
        <p className="text-[11px] text-[#CDCDCD]">
          Connect a video or audio node, or paste a URL manually.
        </p>

        <div className="space-y-2">
          <Label className="text-[13px] text-[#e0e0e0]">Manual URL (optional)</Label>
          <Input
            value={config.manualUrl || ''}
            onChange={(e) => update({ manualUrl: e.target.value })}
            placeholder="https://example.com/video.mp4"
            className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px]"
          />
          <p className="text-[11px] text-[#CDCDCD]">
            Overridden by connected input
          </p>
        </div>
      </div>

      <div className="h-px bg-[#2a2a2a]" />

      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">How It Works</span>
        <div className="rounded-xl border border-[#333] bg-[#222] px-4 py-3 space-y-2">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-emerald-900/200" />
            <p className="text-[11px] text-[#CDCDCD]">
              Accepts video or audio files
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-blue-900/200" />
            <p className="text-[11px] text-[#CDCDCD]">
              Removes background music, noise, and sound effects
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-violet-900/200" />
            <p className="text-[11px] text-[#CDCDCD]">
              Outputs clean isolated voice audio
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-amber-900/200" />
            <p className="text-[11px] text-[#CDCDCD]">
              Powered by ElevenLabs Audio Isolation (uses FAL API key)
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
