'use client';

import { useWorkflowStore } from '@/lib/workflows/store';
import type { VoiceCloneNodeConfig } from '@/lib/workflows/types';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

export function VoiceCloneConfig({ nodeId }: { nodeId: string }) {
  const nodes = useWorkflowStore((s) => s.nodes);
  const updateNodeConfig = useWorkflowStore((s) => s.updateNodeConfig);
  const node = nodes.find((n) => n.id === nodeId);
  if (!node) return null;

  const config = node.data.config as VoiceCloneNodeConfig;

  const update = (changes: Partial<VoiceCloneNodeConfig>) => {
    updateNodeConfig(nodeId, changes);
  };

  return (
    <div className="space-y-6">
      {/* Voice Name */}
      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Voice Settings</span>

        <div className="space-y-2">
          <Label className="text-[13px] text-[#e0e0e0]">Voice Name *</Label>
          <Input
            value={config.voiceName || ''}
            onChange={(e) => update({ voiceName: e.target.value })}
            placeholder="My Cloned Voice"
            className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px]"
          />
          <p className="text-[11px] text-[#CDCDCD]">
            Name for the cloned voice in your voice library
          </p>
        </div>

        <div className="space-y-2">
          <Label className="text-[13px] text-[#e0e0e0]">Provider</Label>
          <Select
            value={config.provider}
            onValueChange={(v) => update({ provider: v as 'elevenlabs' | 'minimax' })}
          >
            <SelectTrigger className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px] hover:shadow-sm transition-all duration-150">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-[#1e1e1e] border-[#333] rounded-xl shadow-xl">
              <SelectItem value="elevenlabs">ElevenLabs</SelectItem>
              <SelectItem value="minimax">MiniMax</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {config.provider === 'elevenlabs' && (
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label className="text-[13px] text-[#e0e0e0]">Remove Background Noise</Label>
              <p className="text-[11px] text-[#CDCDCD]">ElevenLabs will clean the audio before cloning</p>
            </div>
            <Switch
              checked={config.removeBackgroundNoise || false}
              onCheckedChange={(v) => update({ removeBackgroundNoise: v })}
            />
          </div>
        )}
      </div>

      <div className="h-px bg-[#2a2a2a]" />

      {/* Manual Audio URL */}
      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Audio Source</span>

        <div className="space-y-2">
          <Label className="text-[13px] text-[#e0e0e0]">Audio URL (optional)</Label>
          <Input
            value={config.manualAudioUrl || ''}
            onChange={(e) => update({ manualAudioUrl: e.target.value })}
            placeholder="https://example.com/voice-sample.mp3"
            className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px]"
          />
          <p className="text-[11px] text-[#CDCDCD]">
            Overridden by connected audio input
          </p>
        </div>
      </div>

      <div className="h-px bg-[#2a2a2a]" />

      {/* Info */}
      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">How It Works</span>
        <div className="rounded-xl border border-[#333] bg-[#222] px-4 py-3 space-y-2">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-emerald-900/200" />
            <p className="text-[11px] text-[#CDCDCD]">
              Takes a clean voice audio sample (1-5 min ideal)
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-blue-900/200" />
            <p className="text-[11px] text-[#CDCDCD]">
              Creates a cloned voice in your ElevenLabs/MiniMax account
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-violet-900/200" />
            <p className="text-[11px] text-[#CDCDCD]">
              Outputs a voice ID you can use in TTS nodes
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-amber-900/200" />
            <p className="text-[11px] text-[#CDCDCD]">
              Tip: Use Voice Isolate first for clean samples
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
