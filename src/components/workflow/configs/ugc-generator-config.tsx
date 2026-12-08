'use client';

import { useCallback, useState, useEffect } from 'react';
import { Mic, Image, Loader2, Users, X } from 'lucide-react';
import { useWorkflowStore } from '@/lib/workflows/store';
import type { UgcGeneratorNodeConfig } from '@/lib/workflows/types';
import { LIPSYNC_MODEL_INPUT_TYPE } from '@/lib/workflows/constants';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { VoicePickerModal } from './voice-picker-modal';
import type { VoiceLibraryEntry } from '@/lib/voice-library';
import { ActorPickerModal } from '@/components/actor-picker-modal';
import type { UgcActor } from '@/lib/supabase/actors';
import { createClient } from '@/lib/supabase/client';
import { useWorkspace } from '@/context/workspace-context';

interface BrandCharacterOption {
  id: string;
  name: string;
  imageUrl: string | null;
  voiceId: string | null;
  voiceProvider: string | null;
}

export function UgcGeneratorConfig({ nodeId }: { nodeId: string }) {
  const nodes = useWorkflowStore((s) => s.nodes);
  const updateNodeConfig = useWorkflowStore((s) => s.updateNodeConfig);
  const { workspaceId } = useWorkspace();
  const [voicePickerOpen, setVoicePickerOpen] = useState(false);
  const [actorPickerOpen, setActorPickerOpen] = useState(false);
  const [characters, setCharacters] = useState<BrandCharacterOption[]>([]);
  const [loadingChars, setLoadingChars] = useState(false);
  const node = nodes.find((n) => n.id === nodeId);
  if (!node) return null;

  const config = node.data.config as UgcGeneratorNodeConfig;

  const update = (changes: Partial<UgcGeneratorNodeConfig>) => {
    updateNodeConfig(nodeId, changes);
  };

  // Load brand kit characters
  useEffect(() => {
    if (!workspaceId) return;
    let cancelled = false;
    setLoadingChars(true);
    (async () => {
      const supabase = createClient();

      // Fetch characters with images
      const { data: chars } = await supabase
        .from('influencer_characters')
        .select(`
          id, name,
          influencer_character_images(image_url, is_primary)
        `)
        .eq('workspace_id', workspaceId)
        .eq('is_active', true)
        .order('created_at', { ascending: false });

      // Fetch voices
      const { data: voices } = await supabase
        .from('character_voices')
        .select('character_id, provider, provider_voice_id')
        .eq('workspace_id', workspaceId);

      if (cancelled) return;

      const voiceMap = new Map<string, { provider: string; voiceId: string | null }>();
      (voices || []).forEach((v: { character_id: string; provider: string; provider_voice_id: string | null }) => {
        voiceMap.set(v.character_id, { provider: v.provider, voiceId: v.provider_voice_id });
      });

      const options: BrandCharacterOption[] = (chars || []).map((c: {
        id: string;
        name: string;
        influencer_character_images: { image_url: string; is_primary: boolean }[];
      }) => {
        const primaryImg = c.influencer_character_images?.find((img) => img.is_primary);
        const firstImg = c.influencer_character_images?.[0];
        const voice = voiceMap.get(c.id);
        return {
          id: c.id,
          name: c.name,
          imageUrl: primaryImg?.image_url || firstImg?.image_url || null,
          voiceId: voice?.voiceId || null,
          voiceProvider: voice?.provider || null,
        };
      });

      setCharacters(options);
      setLoadingChars(false);
    })();
    return () => { cancelled = true; };
  }, [workspaceId]);

  const handleVoiceSelect = useCallback(
    (voice: VoiceLibraryEntry) => {
      update({
        voiceId: voice.id,
        voiceName: voice.name,
        ttsProvider: voice.provider === 'minimax' ? 'minimax' : 'elevenlabs',
        stability: 0.5,
        similarityBoost: 0.75,
      });
    },
    [update],
  );

  const handleActorSelect = useCallback(
    (actor: UgcActor) => {
      update({
        actorImageUrl: actor.image_url,
        actorName: actor.name,
      });
      // Auto-populate voice if actor has one
      if (actor.voice_id && actor.voice_provider) {
        update({
          voiceId: actor.voice_id,
          voiceName: actor.voice_name || actor.name,
          ttsProvider: actor.voice_provider as UgcGeneratorNodeConfig['ttsProvider'],
        });
      }
      setActorPickerOpen(false);
    },
    [update],
  );

  const handleCharacterSelect = (char: BrandCharacterOption) => {
    if (char.imageUrl) {
      update({ actorImageUrl: char.imageUrl, actorName: char.name });
    }
    // Auto-populate voice if character has one
    if (char.voiceId) {
      const provider = char.voiceProvider === 'minimax' ? 'minimax'
        : char.voiceProvider === 'chatterbox' ? 'chatterbox'
        : 'elevenlabs';
      update({
        voiceId: char.voiceId,
        voiceName: char.name,
        ttsProvider: provider,
      });
    }
  };

  const lipsyncInputType = LIPSYNC_MODEL_INPUT_TYPE[config.lipsyncModel] || 'image';

  return (
    <div className="space-y-6">
      {/* Actor Image */}
      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Actor Image</span>

        {/* Selected actor preview */}
        {config.actorImageUrl ? (
          <div className="relative rounded-xl overflow-hidden border border-[#333]">
            <img
              src={config.actorImageUrl}
              alt={config.actorName || 'Actor'}
              loading="lazy"
              className="w-full h-32 object-cover"
            />
            <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/60 to-transparent p-2">
              <span className="text-[11px] text-white font-medium">{config.actorName || 'Actor'}</span>
            </div>
            <button
              onClick={() => update({ actorImageUrl: '', actorName: '' })}
              className="absolute top-2 right-2 bg-black/40 text-white rounded-full p-1 hover:bg-black/60"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        ) : null}

        {/* Brand kit character grid */}
        {characters.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-[11px] text-[#ABABAB]">Brand Kit Characters</p>
            <div className="grid grid-cols-4 gap-1.5">
              {characters.filter((c) => c.imageUrl).map((char) => (
                <button
                  key={char.id}
                  onClick={() => handleCharacterSelect(char)}
                  className={`relative rounded-lg overflow-hidden border transition-all aspect-square ${
                    config.actorImageUrl === char.imageUrl
                      ? 'border-[#C15F3C] ring-1 ring-[#C15F3C]'
                      : 'border-[#333] hover:border-[#444]'
                  }`}
                >
                  <img
                    src={char.imageUrl!}
                    alt={char.name}
                    loading="lazy"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/60 to-transparent p-0.5">
                    <span className="text-[8px] text-white font-medium truncate block">{char.name}</span>
                  </div>
                  {char.voiceId && (
                    <div className="absolute top-0.5 right-0.5 bg-black/40 rounded-full p-0.5">
                      <Mic className="w-2 h-2 text-white" />
                    </div>
                  )}
                </button>
              ))}
            </div>
          </div>
        )}

        {loadingChars && (
          <div className="flex items-center gap-2 py-2">
            <Loader2 className="w-3 h-3 animate-spin text-[#CDCDCD]" />
            <span className="text-[11px] text-[#CDCDCD]">Loading characters...</span>
          </div>
        )}

        {/* UGC Actors button */}
        <Button
          variant="outline"
          className="w-full justify-start bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-9 text-[12px] hover:shadow-sm"
          onClick={() => setActorPickerOpen(true)}
        >
          <Users className="w-3.5 h-3.5 mr-2 text-[#ABABAB]" />
          Browse UGC Actors...
        </Button>

        {/* Paste URL fallback */}
        {!config.actorImageUrl && (
          <Input
            type="text"
            placeholder="Or paste image URL..."
            className="bg-[#222] border-[#333] rounded-xl h-8 text-[12px] text-[#e0e0e0] placeholder:text-[#CDCDCD]"
            onBlur={(e) => {
              if (e.target.value.trim()) {
                update({ actorImageUrl: e.target.value.trim() });
              }
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                const val = (e.target as HTMLInputElement).value.trim();
                if (val) update({ actorImageUrl: val });
              }
            }}
          />
        )}
      </div>

      <div className="h-px bg-[#2a2a2a]" />

      {/* Script */}
      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Script</span>
        <div className="flex items-center justify-between">
          <Label className="text-[13px] text-[#e0e0e0]">Use upstream text</Label>
          <Switch
            checked={config.scriptFromInput}
            onCheckedChange={(v) => update({ scriptFromInput: v })}
          />
        </div>
        {!config.scriptFromInput && (
          <Textarea
            value={config.script}
            onChange={(e) => update({ script: e.target.value })}
            placeholder="Write your UGC script here..."
            className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl text-[13px] min-h-[100px] resize-y"
          />
        )}
        {config.scriptFromInput && (
          <div className="rounded-xl border border-[#333] bg-[#222] px-4 py-3">
            <p className="text-[11px] text-[#CDCDCD]">
              Script will come from connected LLM, Script Generator, or Text Note node
            </p>
          </div>
        )}
      </div>

      <div className="h-px bg-[#2a2a2a]" />

      {/* Voice / TTS */}
      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Voice / TTS</span>

        <div className="space-y-2">
          <Label className="text-[13px] text-[#e0e0e0]">Provider</Label>
          <Select value={config.ttsProvider} onValueChange={(v) => update({ ttsProvider: v as UgcGeneratorNodeConfig['ttsProvider'] })}>
            <SelectTrigger className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-[#1e1e1e] border-[#333] rounded-xl shadow-xl">
              <SelectItem value="elevenlabs">ElevenLabs</SelectItem>
              <SelectItem value="minimax">MiniMax</SelectItem>
              <SelectItem value="chatterbox">Chatterbox</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Voice ID input */}
        <div className="space-y-2">
          <Label className="text-[13px] text-[#e0e0e0]">Voice ID</Label>
          <Input
            value={config.voiceId}
            onChange={(e) => update({ voiceId: e.target.value })}
            placeholder={config.ttsProvider === 'minimax' ? 'MiniMax Voice ID...' : config.ttsProvider === 'chatterbox' ? 'Chatterbox reference...' : 'ElevenLabs Voice ID...'}
            className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-9 text-[12px] font-mono"
          />
          {config.voiceName && config.voiceName !== config.voiceId && (
            <p className="text-[11px] text-[#ABABAB]">{config.voiceName}</p>
          )}
        </div>

        {/* Voice picker from library */}
        <Button
          variant="outline"
          className="w-full justify-start bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-9 text-[12px] hover:shadow-sm"
          onClick={() => setVoicePickerOpen(true)}
        >
          <Mic className="w-3.5 h-3.5 mr-2 text-[#ABABAB]" />
          Browse Voice Library...
        </Button>
      </div>

      <div className="h-px bg-[#2a2a2a]" />

      {/* Lipsync Model */}
      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Lipsync</span>

        <div className="space-y-2">
          <Label className="text-[13px] text-[#e0e0e0]">Model</Label>
          <Select value={config.lipsyncModel} onValueChange={(v) => update({ lipsyncModel: v as UgcGeneratorNodeConfig['lipsyncModel'] })}>
            <SelectTrigger className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-[#1e1e1e] border-[#333] rounded-xl shadow-xl">
              {[
                { value: 'fabric-1.0', label: 'Fabric 1.0', badge: 'Recommended' },
                { value: 'omnihuman-1.5', label: 'OmniHuman v1.5' },
                { value: 'sync-lipsync-2', label: 'Sync Lipsync 2.0' },
                { value: 'sync-lipsync-2-pro', label: 'Sync Lipsync 2.0 Pro' },
                { value: 'pixverse', label: 'PixVerse' },
              ].map((m) => {
                const type = LIPSYNC_MODEL_INPUT_TYPE[m.value];
                const isImg = type === 'image';
                return (
                  <SelectItem key={m.value} value={m.value}>
                    <span className="flex items-center gap-2">
                      {m.label}
                      <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded-full ${isImg ? 'bg-emerald-900/20 text-emerald-400' : 'bg-blue-900/20 text-blue-400'}`}>
                        {isImg ? 'Image' : 'Video'}
                      </span>
                      {'badge' in m && m.badge && (
                        <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-amber-900/20 text-amber-400">
                          {m.badge}
                        </span>
                      )}
                    </span>
                  </SelectItem>
                );
              })}
            </SelectContent>
          </Select>
          {lipsyncInputType === 'video' && (
            <p className="text-[11px] text-amber-400">
              This model requires video input. Use Fabric or OmniHuman for still actor images.
            </p>
          )}
        </div>

        <div className="space-y-2">
          <Label className="text-[13px] text-[#e0e0e0]">Resolution</Label>
          <Select value={config.lipsyncResolution} onValueChange={(v) => update({ lipsyncResolution: v as '720p' | '1080p' })}>
            <SelectTrigger className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-[#1e1e1e] border-[#333] rounded-xl shadow-xl">
              <SelectItem value="720p">720p</SelectItem>
              <SelectItem value="1080p">1080p</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {config.lipsyncModel === 'omnihuman-1.5' && (
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label className="text-[13px] text-[#e0e0e0]">Turbo Mode</Label>
              <p className="text-[11px] text-[#CDCDCD]">Faster, slight quality trade-off</p>
            </div>
            <Switch
              checked={config.turboMode || false}
              onCheckedChange={(v) => update({ turboMode: v })}
            />
          </div>
        )}

        {(config.lipsyncModel === 'sync-lipsync-2' || config.lipsyncModel === 'sync-lipsync-2-pro') && (
          <div className="space-y-2">
            <Label className="text-[13px] text-[#e0e0e0]">Sync Mode</Label>
            <Select value={config.syncMode || 'cut_off'} onValueChange={(v) => update({ syncMode: v as UgcGeneratorNodeConfig['syncMode'] })}>
              <SelectTrigger className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-[#1e1e1e] border-[#333] rounded-xl shadow-xl">
                <SelectItem value="cut_off">Cut Off</SelectItem>
                <SelectItem value="loop">Loop</SelectItem>
                <SelectItem value="bounce">Bounce</SelectItem>
                <SelectItem value="silence">Silence</SelectItem>
                <SelectItem value="remap">Remap</SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}
      </div>

      <div className="h-px bg-[#2a2a2a]" />

      {/* Upscale */}
      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Upscale</span>

        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <Label className="text-[13px] text-[#e0e0e0]">Enable Upscale</Label>
            <p className="text-[11px] text-[#CDCDCD]">Enhance final video quality</p>
          </div>
          <Switch
            checked={config.enableUpscale}
            onCheckedChange={(v) => update({ enableUpscale: v })}
          />
        </div>

        {config.enableUpscale && (
          <>
            <div className="space-y-2">
              <Label className="text-[13px] text-[#e0e0e0]">Engine</Label>
              <Select value={config.upscaleEngine} onValueChange={(v) => update({ upscaleEngine: v as UgcGeneratorNodeConfig['upscaleEngine'] })}>
                <SelectTrigger className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-[#1e1e1e] border-[#333] rounded-xl shadow-xl">
                  <SelectItem value="wavespeed-ultimate">WaveSpeed Ultimate</SelectItem>
                  <SelectItem value="fal-esrgan">FAL ESRGAN</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {config.upscaleEngine === 'wavespeed-ultimate' && (
              <div className="space-y-2">
                <Label className="text-[13px] text-[#e0e0e0]">Target Resolution</Label>
                <Select value={config.upscaleTarget || '4k'} onValueChange={(v) => update({ upscaleTarget: v as '2k' | '4k' })}>
                  <SelectTrigger className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-[#1e1e1e] border-[#333] rounded-xl shadow-xl">
                    <SelectItem value="2k">2K</SelectItem>
                    <SelectItem value="4k">4K</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}
          </>
        )}
      </div>

      <div className="h-px bg-[#2a2a2a]" />

      {/* Pipeline Summary */}
      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Pipeline</span>
        <div className="rounded-xl border border-[#333] bg-[#222] px-4 py-3 space-y-1.5">
          <div className="flex items-center gap-2">
            <div className="w-1.5 h-1.5 rounded-full bg-emerald-900/200" />
            <p className="text-[11px] text-[#666]">1. TTS — {config.ttsProvider} ({config.voiceName || 'no voice'})</p>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-1.5 h-1.5 rounded-full bg-blue-900/200" />
            <p className="text-[11px] text-[#666]">2. Lipsync — {config.lipsyncModel} @ {config.lipsyncResolution}</p>
          </div>
          {config.enableUpscale && (
            <div className="flex items-center gap-2">
              <div className="w-1.5 h-1.5 rounded-full bg-purple-500" />
              <p className="text-[11px] text-[#666]">3. Upscale — {config.upscaleEngine} → {config.upscaleTarget}</p>
            </div>
          )}
        </div>
      </div>

      <VoicePickerModal
        open={voicePickerOpen}
        onClose={() => setVoicePickerOpen(false)}
        onSelect={handleVoiceSelect}
        selectedVoiceId={config.voiceId}
      />

      <ActorPickerModal
        open={actorPickerOpen}
        onClose={() => setActorPickerOpen(false)}
        onSelect={handleActorSelect}
      />
    </div>
  );
}
