'use client';

import { useState, useEffect } from 'react';
import { useWorkflowStore } from '@/lib/workflows/store';
import type { MirageNodeConfig } from '@/lib/workflows/types';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Captions, Check, Info, Smartphone } from 'lucide-react';
import { MirageTemplatePickerModal } from './mirage-template-picker-modal';
import type { MACaptionTemplate, MACreator } from '@/lib/mirage';

export function MirageConfig({ nodeId }: { nodeId: string }) {
  const nodes = useWorkflowStore((s) => s.nodes);
  const updateNodeConfig = useWorkflowStore((s) => s.updateNodeConfig);
  const node = nodes.find((n) => n.id === nodeId);
  if (!node) return null;

  const config = node.data.config as MirageNodeConfig;

  const update = (changes: Partial<MirageNodeConfig>) => {
    updateNodeConfig(nodeId, changes);
  };

  return (
    <div className="space-y-6">
      {/* Mode selector */}
      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Mode</span>
        <Select value={config.mode} onValueChange={(v) => update({ mode: v as MirageNodeConfig['mode'] })}>
          <SelectTrigger className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px] focus:ring-1 focus:ring-[#1A1A1A]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="captions">Captions</SelectItem>
            <SelectItem value="video">Video Generation</SelectItem>
            <SelectItem value="creator">AI Creator</SelectItem>
            <SelectItem value="ads">AI Ads</SelectItem>
          </SelectContent>
        </Select>
        <p className="text-[11px] text-[#CDCDCD]">
          {config.mode === 'captions' && 'Add styled captions to video using 70+ templates'}
          {config.mode === 'video' && 'Generate talking-head video from image + audio'}
          {config.mode === 'creator' && 'AI creator generates video from script'}
          {config.mode === 'ads' && 'AI creates ad video from script + media'}
        </p>
      </div>

      <div className="h-px bg-[#2a2a2a]" />

      {/* Mode-specific settings */}
      {config.mode === 'captions' && (
        <CaptionsSettings config={config} update={update} />
      )}
      {config.mode === 'video' && (
        <VideoSettings config={config} />
      )}
      {config.mode === 'creator' && (
        <CreatorSettings config={config} update={update} />
      )}
      {config.mode === 'ads' && (
        <AdsSettings config={config} update={update} />
      )}

      <div className="h-px bg-[#2a2a2a]" />

      {/* Required Inputs */}
      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Required Inputs</span>
        <div className="rounded-xl border border-[#333] bg-[#222] p-3 space-y-2">
          {config.mode === 'captions' && (
            <InputHint label="Video" description="Connect a Video node for captions" />
          )}
          {config.mode === 'video' && (
            <>
              <InputHint label="Image" description="Portrait image (face visible)" />
              <InputHint label="Audio" description="Audio / TTS node" />
            </>
          )}
          {config.mode === 'creator' && (
            <InputHint label="Script" description="Connect an LLM, Script, or Text Note" />
          )}
          {config.mode === 'ads' && (
            <>
              <InputHint label="Script" description="Connect an LLM, Script, or Text Note" />
              <InputHint label="Media" description="Optional media assets for the ad" />
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Captions Settings
// ---------------------------------------------------------------------------

function CaptionsSettings({
  config,
  update,
}: {
  config: MirageNodeConfig;
  update: (changes: Partial<MirageNodeConfig>) => void;
}) {
  const [showPicker, setShowPicker] = useState(false);

  return (
    <div className="space-y-3">
      <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Caption Template</span>

      {/* Selected template display */}
      {config.templateId ? (
        <div className="flex items-center gap-3 p-3 rounded-xl border border-[#333] bg-[#222]">
          <div className="w-8 h-8 rounded-lg bg-[#1A1A1A] flex items-center justify-center shrink-0">
            <Captions className="h-4 w-4 text-white" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-medium text-[#e0e0e0] truncate">{config.templateName || config.templateId}</p>
            <p className="text-[11px] text-[#ABABAB]">Selected template</p>
          </div>
          <div className="w-5 h-5 rounded-full bg-emerald-900/200 flex items-center justify-center shrink-0">
            <Check className="h-3 w-3 text-white" />
          </div>
        </div>
      ) : (
        <p className="text-[12px] text-[#ABABAB] italic">No template selected</p>
      )}

      {/* Browse button */}
      <button
        onClick={() => setShowPicker(true)}
        className="w-full py-2.5 px-4 rounded-xl border border-[#333] bg-[#1e1e1e] text-[13px] font-medium text-[#e0e0e0] hover:bg-[#F8F8F7] hover:border-[#ABABAB] transition-all"
      >
        Browse Templates
      </button>

      <MirageTemplatePickerModal
        open={showPicker}
        onClose={() => setShowPicker(false)}
        selectedTemplateId={config.templateId}
        onSelect={(template: MACaptionTemplate) => {
          update({
            templateId: template.id,
            templateName: template.name,
          });
        }}
      />

      {/* Positioning & styling info */}
      <div className="rounded-xl border border-blue-800/30 bg-blue-900/20 p-3 space-y-2">
        <div className="flex items-start gap-2">
          <Info className="h-3.5 w-3.5 text-blue-400 mt-0.5 shrink-0" />
          <p className="text-[11px] text-blue-800">
            <strong>Caption position, size, font & animation</strong> are all controlled by the selected template. Browse templates to preview each style.
          </p>
        </div>
      </div>

      {/* Video requirements */}
      <div className="rounded-xl border border-[#333] bg-[#222] p-3 space-y-2">
        <div className="flex items-center gap-2 mb-1">
          <Smartphone className="h-3.5 w-3.5 text-[#ABABAB]" />
          <span className="text-[11px] font-medium text-[#e0e0e0]">Video Requirements</span>
        </div>
        <div className="space-y-1.5">
          <RequirementRow label="Aspect ratio" value="9:16 portrait (required)" />
          <RequirementRow label="Max file size" value="50 MB" />
          <RequirementRow label="Max duration" value="5 minutes" />
        </div>
      </div>

      {/* Social media sizes */}
      <div className="rounded-xl border border-[#333] bg-[#222] p-3 space-y-2">
        <span className="text-[11px] font-medium text-[#e0e0e0] block mb-1">Best For</span>
        <div className="space-y-1.5">
          <PlatformRow platform="TikTok" size="1080 x 1920" note="9:16 native" />
          <PlatformRow platform="Instagram Reels" size="1080 x 1920" note="9:16 native" />
          <PlatformRow platform="YouTube Shorts" size="1080 x 1920" note="9:16 native" />
          <PlatformRow platform="Facebook Reels" size="1080 x 1920" note="9:16 native" />
          <PlatformRow platform="Snapchat" size="1080 x 1920" note="9:16 native" />
        </div>
        <p className="text-[10px] text-[#CDCDCD] mt-1">
          All short-form vertical video platforms use 9:16. Input video must already be portrait.
        </p>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Video Settings
// ---------------------------------------------------------------------------

function VideoSettings({ config }: { config: MirageNodeConfig }) {
  return (
    <div className="space-y-3">
      <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Model</span>
      <div className="flex items-center gap-3 p-3 rounded-xl border border-[#333] bg-[#222]">
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-medium text-[#e0e0e0]">{config.model}</p>
          <p className="text-[11px] text-[#ABABAB]">Talking-head video generation</p>
        </div>
      </div>
      <div className="rounded-xl border border-amber-800/30 bg-amber-900/20 p-3">
        <p className="text-[11px] text-amber-800">
          <strong>Tips:</strong> Use a clear portrait image with face visible. Audio should be clean speech.
          The model generates a talking-head video synced to the audio.
        </p>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Creator Settings
// ---------------------------------------------------------------------------

function CreatorSettings({
  config,
  update,
}: {
  config: MirageNodeConfig;
  update: (changes: Partial<MirageNodeConfig>) => void;
}) {
  const [creators, setCreators] = useState<MACreator[]>([]);

  useEffect(() => {
    fetch('/api/workflows/mirage?action=creators&mode=creator')
      .then((res) => res.json())
      .then((data) => {
        if (data.creators?.length) setCreators(data.creators);
      })
      .catch(() => {});
  }, []);

  return (
    <div className="space-y-4">
      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Creator</span>
        {creators.length > 0 ? (
          <Select value={config.creatorName} onValueChange={(v) => update({ creatorName: v })}>
            <SelectTrigger className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px] focus:ring-1 focus:ring-[#1A1A1A]">
              <SelectValue placeholder="Select a creator" />
            </SelectTrigger>
            <SelectContent>
              {creators.map((c) => (
                <SelectItem key={c.name} value={c.name}>
                  {c.display_name || c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : (
          <input
            type="text"
            value={config.creatorName}
            onChange={(e) => update({ creatorName: e.target.value })}
            placeholder="Enter creator name"
            className="w-full px-3 py-2.5 bg-[#222] border border-[#333] rounded-xl text-[13px] text-[#e0e0e0] placeholder:text-[#CDCDCD] focus:outline-none focus:ring-1 focus:ring-[#1A1A1A] transition-all"
          />
        )}
      </div>

      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Resolution</span>
        <Select value={config.resolution} onValueChange={(v) => update({ resolution: v as 'fhd' | '4k' })}>
          <SelectTrigger className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px] focus:ring-1 focus:ring-[#1A1A1A]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="fhd">Full HD (1080p)</SelectItem>
            <SelectItem value="4k">4K</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Ads Settings
// ---------------------------------------------------------------------------

function AdsSettings({
  config,
  update,
}: {
  config: MirageNodeConfig;
  update: (changes: Partial<MirageNodeConfig>) => void;
}) {
  const [creators, setCreators] = useState<MACreator[]>([]);

  useEffect(() => {
    fetch('/api/workflows/mirage?action=creators&mode=ads')
      .then((res) => res.json())
      .then((data) => {
        if (data.creators?.length) setCreators(data.creators);
      })
      .catch(() => {});
  }, []);

  return (
    <div className="space-y-4">
      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Ad Creator</span>
        {creators.length > 0 ? (
          <Select value={config.creatorName} onValueChange={(v) => update({ creatorName: v })}>
            <SelectTrigger className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px] focus:ring-1 focus:ring-[#1A1A1A]">
              <SelectValue placeholder="Select a creator" />
            </SelectTrigger>
            <SelectContent>
              {creators.map((c) => (
                <SelectItem key={c.name} value={c.name}>
                  {c.display_name || c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : (
          <input
            type="text"
            value={config.creatorName}
            onChange={(e) => update({ creatorName: e.target.value })}
            placeholder="Enter creator name"
            className="w-full px-3 py-2.5 bg-[#222] border border-[#333] rounded-xl text-[13px] text-[#e0e0e0] placeholder:text-[#CDCDCD] focus:outline-none focus:ring-1 focus:ring-[#1A1A1A] transition-all"
          />
        )}
      </div>

      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Resolution</span>
        <Select value={config.resolution} onValueChange={(v) => update({ resolution: v as 'fhd' | '4k' })}>
          <SelectTrigger className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px] focus:ring-1 focus:ring-[#1A1A1A]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="fhd">Full HD (1080p)</SelectItem>
            <SelectItem value="4k">4K</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// InputHint — small info row for required inputs section
// ---------------------------------------------------------------------------

function InputHint({ label, description }: { label: string; description: string }) {
  return (
    <div className="flex items-start gap-2">
      <div className="w-1.5 h-1.5 rounded-full bg-[#ABABAB] mt-1.5 shrink-0" />
      <div>
        <span className="text-[12px] font-medium text-[#e0e0e0]">{label}</span>
        <span className="text-[11px] text-[#ABABAB] ml-1">{description}</span>
      </div>
    </div>
  );
}

function RequirementRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-[11px] text-[#ABABAB]">{label}</span>
      <span className="text-[11px] font-medium text-[#e0e0e0]">{value}</span>
    </div>
  );
}

function PlatformRow({ platform, size, note }: { platform: string; size: string; note: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-[11px] text-[#e0e0e0]">{platform}</span>
      <span className="text-[10px] text-[#ABABAB]">{size} · {note}</span>
    </div>
  );
}
