'use client';

import { useCallback, useRef, useState, useEffect } from 'react';
import {
  Upload,
  Trash2,
  Loader2,
  Music,
  Mic,
  Play,
  Pause,
  ChevronDown,
  Library,
  Settings2,
  Check,
} from 'lucide-react';
import { useWorkflowStore } from '@/lib/workflows/store';
import type { AudioGenerationNodeConfig } from '@/lib/workflows/types';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Slider } from '@/components/ui/slider';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { VariablePicker } from '../variable-picker';
import { VoicePickerModal } from './voice-picker-modal';
import { VOICE_LIBRARY, type VoiceLibraryEntry } from '@/lib/voice-library';
import { cn } from '@/lib/utils';

// ElevenLabs logo
const ELEVENLABS_LOGO = 'https://11labs-nonprd-15f22c1d.s3.eu-west-3.amazonaws.com/a2ea339b-8b5e-41bb-b706-24eda8a4c9e3/elevenlabs-symbol.svg';

// ElevenLabs models
const ELEVENLABS_MODELS = [
  { value: 'eleven_turbo_v2_5', label: 'Turbo v2.5', description: 'Fastest, English-optimized' },
  { value: 'eleven_multilingual_v2', label: 'Multilingual v2', description: '29 languages supported' },
  { value: 'eleven_monolingual_v1', label: 'English v1', description: 'Classic English model' },
];

export function AudioGenerationConfig({ nodeId }: { nodeId: string }) {
  const nodes = useWorkflowStore((s) => s.nodes);
  const updateNodeConfig = useWorkflowStore((s) => s.updateNodeConfig);
  const edges = useWorkflowStore((s) => s.edges);
  const audioInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [voicePickerOpen, setVoicePickerOpen] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const node = nodes.find((n) => n.id === nodeId);
  if (!node) return null;

  const config = node.data.config as AudioGenerationNodeConfig;

  const hasTextInput = edges.some((e) => e.target === nodeId && e.targetHandle === 'text_input');

  const update = (changes: Partial<AudioGenerationNodeConfig>) => {
    updateNodeConfig(nodeId, changes);
  };

  // Find the selected voice from library
  const selectedLibraryVoice = VOICE_LIBRARY.find((v) => v.id === config.voiceId);

  const handleVoiceSelect = useCallback(
    (voice: VoiceLibraryEntry) => {
      update({
        voiceId: voice.id,
        voiceName: voice.name,
        voiceDescription: voice.description,
        voiceGender: voice.gender,
        voiceTags: voice.tags,
        voicePreviewUrl: voice.previewUrl,
        provider: voice.provider === 'minimax' ? 'minimax' : 'elevenlabs',
      });
    },
    [update],
  );

  const handleAudioUpload = useCallback(
    async (file: File) => {
      if (!file.type.startsWith('audio/')) {
        alert('Please upload an audio file (mp3, wav, etc.)');
        return;
      }

      setUploading(true);
      try {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('fileName', file.name);

        const res = await fetch('/api/workflows/upload', {
          method: 'POST',
          body: formData,
        });

        if (!res.ok) {
          const errData = await res.json().catch(() => ({ error: 'Upload failed' }));
          throw new Error(errData.error || `Upload failed (${res.status})`);
        }

        const data = await res.json();
        update({ audioUrl: data.url, audioFileName: file.name });
      } catch (err) {
        console.error('[AudioConfig] Upload error:', err);
        alert(`Failed to upload audio: ${err instanceof Error ? err.message : 'Unknown error'}`);
      } finally {
        setUploading(false);
      }
    },
    [update],
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      const file = e.dataTransfer.files[0];
      if (file) handleAudioUpload(file);
    },
    [handleAudioUpload],
  );

  const handleFileInput = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) handleAudioUpload(file);
      if (audioInputRef.current) audioInputRef.current.value = '';
    },
    [handleAudioUpload],
  );

  const removeAudio = useCallback(() => {
    update({ audioUrl: '', audioFileName: '' });
  }, [update]);

  return (
    <div className="space-y-5">
      {/* Voice Picker Modal */}
      <VoicePickerModal
        open={voicePickerOpen}
        onClose={() => setVoicePickerOpen(false)}
        onSelect={handleVoiceSelect}
        selectedVoiceId={config.voiceId}
      />

      {/* ── Provider ──────────────────────────────────────────────── */}
      <div className="space-y-2">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">
          Provider
        </span>
        <Select
          value={config.provider}
          onValueChange={(v) =>
            update({ provider: v as AudioGenerationNodeConfig['provider'] })
          }
        >
          <SelectTrigger className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px] hover:shadow-sm transition-all duration-150">
            <div className="flex items-center gap-2">
              {config.provider === 'elevenlabs' && (
                <img
                  src={ELEVENLABS_LOGO}
                  alt="ElevenLabs"
                  width={16}
                  height={16}
                  loading="lazy"
                  className="h-4 w-4 object-contain"
                />
              )}
              <SelectValue />
            </div>
          </SelectTrigger>
          <SelectContent className="bg-[#1e1e1e] border-[#333] rounded-xl shadow-xl">
            <SelectItem value="elevenlabs">
              <div className="flex items-center gap-2">
                <img
                  src={ELEVENLABS_LOGO}
                  alt=""
                  width={14}
                  height={14}
                  loading="lazy"
                  className="h-3.5 w-3.5 object-contain"
                />
                ElevenLabs
              </div>
            </SelectItem>
            <SelectItem value="minimax">MiniMax</SelectItem>
            <SelectItem value="chatterbox">Chatterbox TTS</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* ── ElevenLabs Model ──────────────────────────────────────── */}
      {config.provider === 'elevenlabs' && (
        <div className="space-y-2">
          <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">
            Model
          </span>
          <div className="grid grid-cols-1 gap-1.5">
            {ELEVENLABS_MODELS.map((m) => {
              const isActive = (config.model || 'eleven_turbo_v2_5') === m.value;
              return (
                <button
                  key={m.value}
                  onClick={() => update({ model: m.value })}
                  className={cn(
                    'flex items-center gap-3 px-3 py-2.5 rounded-xl border text-left transition-all',
                    isActive
                      ? 'border-[#1A1A1A] bg-[#222]'
                      : 'border-[#333] bg-[#1e1e1e] hover:border-[#444]',
                  )}
                >
                  <div
                    className={cn(
                      'w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0',
                      isActive ? 'border-[#1A1A1A] bg-[#1A1A1A]' : 'border-[#444]',
                    )}
                  >
                    {isActive && <Check className="h-2.5 w-2.5 text-white" />}
                  </div>
                  <div>
                    <p className="text-[12px] font-medium text-[#e0e0e0]">{m.label}</p>
                    <p className="text-[10px] text-[#ABABAB]">{m.description}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="h-px bg-[#2a2a2a]" />

      {/* ── Voice Selection ───────────────────────────────────────── */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">
            Voice
          </span>
          {(config.provider === 'elevenlabs' || config.provider === 'minimax') && (
            <button
              onClick={() => setVoicePickerOpen(true)}
              className="flex items-center gap-1 text-[11px] text-[#e0e0e0] hover:text-[#6B6B6B] font-medium transition-colors"
            >
              <Library className="h-3 w-3" />
              Browse Library
            </button>
          )}
        </div>

        {/* Selected Voice Card (if from library) — works for both ElevenLabs and MiniMax */}
        {(config.provider === 'elevenlabs' || config.provider === 'minimax') && selectedLibraryVoice ? (
          <SelectedVoiceCard
            voice={selectedLibraryVoice}
            onBrowse={() => setVoicePickerOpen(true)}
          />
        ) : (config.provider === 'elevenlabs' || config.provider === 'minimax') && config.voiceName ? (
          /* Custom voice ID entered */
          <div className="flex items-center gap-3 p-3 bg-[#222] border border-[#333] rounded-xl">
            <div className="w-9 h-9 rounded-xl bg-[#E5E5E3] flex items-center justify-center shrink-0">
              <Mic className="h-4 w-4 text-[#6B6B6B]" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[13px] font-medium text-[#e0e0e0] truncate">{config.voiceName}</p>
              <p className="text-[10px] text-[#ABABAB] truncate">{config.voiceId}</p>
            </div>
            <button
              onClick={() => setVoicePickerOpen(true)}
              className="text-[11px] text-[#ABABAB] hover:text-[#e0e0e0] transition-colors shrink-0"
            >
              Change
            </button>
          </div>
        ) : (config.provider === 'elevenlabs' || config.provider === 'minimax') ? (
          /* No voice selected — show CTA */
          <button
            onClick={() => setVoicePickerOpen(true)}
            className="w-full flex items-center gap-3 p-4 border-2 border-dashed border-[#333] rounded-xl hover:border-[#ABABAB] transition-all group"
          >
            <div className="w-10 h-10 rounded-xl bg-[#2a2a2a] flex items-center justify-center group-hover:bg-[#E5E5E3] transition-colors">
              <Mic className="h-5 w-5 text-[#ABABAB] group-hover:text-[#6B6B6B]" />
            </div>
            <div className="text-left">
              <p className="text-[13px] font-medium text-[#e0e0e0]">Select a voice</p>
              <p className="text-[11px] text-[#CDCDCD]">
                Browse from our voice library or paste a voice ID
              </p>
            </div>
          </button>
        ) : null}

        {/* Manual Voice ID (for non-library or fallback) — works for both ElevenLabs and MiniMax */}
        {(config.provider === 'elevenlabs' || config.provider === 'minimax') && (
          <div className="space-y-1.5">
            <button
              onClick={() => setShowAdvanced((v) => !v)}
              className="flex items-center gap-1 text-[11px] text-[#ABABAB] hover:text-[#6B6B6B] transition-colors"
            >
              <ChevronDown
                className={cn(
                  'h-3 w-3 transition-transform',
                  showAdvanced ? '' : '-rotate-90',
                )}
              />
              Or enter voice ID manually
            </button>
            {showAdvanced && (
              <div className="space-y-3 pl-3 border-l-2 border-[#333]">
                <div className="space-y-1.5">
                  <Label className="text-[12px] text-[#6B6B6B]">Voice ID</Label>
                  <Input
                    value={config.voiceId}
                    onChange={(e) => update({ voiceId: e.target.value })}
                    placeholder={config.provider === 'minimax' ? 'Enter MiniMax voice ID...' : 'Paste ElevenLabs voice ID...'}
                    className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl text-[12px] h-9"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-[12px] text-[#6B6B6B]">Voice Name</Label>
                  <Input
                    value={config.voiceName}
                    onChange={(e) => update({ voiceName: e.target.value })}
                    placeholder="e.g. Rachel, Adam..."
                    className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl text-[12px] h-9"
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {/* Chatterbox voice */}
        {config.provider === 'chatterbox' && (
          <ChatterboxVoiceSection
            config={config}
            update={update}
            audioInputRef={audioInputRef}
            isDragging={isDragging}
            setIsDragging={setIsDragging}
            uploading={uploading}
            handleDrop={handleDrop}
            handleFileInput={handleFileInput}
            removeAudio={removeAudio}
          />
        )}
      </div>

      <div className="h-px bg-[#2a2a2a]" />

      {/* ── Source Text ───────────────────────────────────────────── */}
      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">
          Source Text
        </span>

        <Select
          value={config.textSource}
          onValueChange={(v) =>
            update({ textSource: v as AudioGenerationNodeConfig['textSource'] })
          }
        >
          <SelectTrigger className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px] hover:shadow-sm transition-all duration-150">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="bg-[#1e1e1e] border-[#333] rounded-xl shadow-xl">
            <SelectItem value="input">From Connected Node</SelectItem>
            <SelectItem value="template">Custom Template</SelectItem>
          </SelectContent>
        </Select>

        {/* Text From Input toggle */}
        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <Label className="text-[13px] text-[#e0e0e0]">Text From Input</Label>
            <p className="text-[11px] text-[#CDCDCD]">Use text from connected node</p>
          </div>
          <Switch
            checked={config.textFromInput ?? false}
            onCheckedChange={(v) => update({ textFromInput: v })}
          />
        </div>

        {config.textSource === 'template' && !config.textFromInput && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label className="text-[13px] text-[#e0e0e0]">Text Template</Label>
              <VariablePicker
                nodeId={nodeId}
                onInsert={(v) =>
                  update({ textTemplate: (config.textTemplate || '') + v })
                }
              />
            </div>
            <Textarea
              value={config.textTemplate}
              onChange={(e) => update({ textTemplate: e.target.value })}
              placeholder="Hey everyone! Check out this amazing product..."
              className="bg-[#222] border-[#333] text-[#e0e0e0] min-h-[80px] text-[13px] font-mono rounded-xl focus:ring-1 focus:ring-[#D4D4D4] focus:border-[#444] transition-shadow"
              rows={3}
            />
            <p className="text-[11px] text-[#CDCDCD]">
              Use {'{{nodeId.output.field}}'} for dynamic content
            </p>
          </div>
        )}

        {config.textFromInput && (
          <div className="rounded-xl border border-[#333] bg-[#222] px-4 py-3">
            <p className="text-[11px] text-[#CDCDCD]">
              Text will come from a connected upstream node
            </p>
          </div>
        )}
      </div>

      {/* ── Voice Settings ────────────────────────────────────────── */}
      {config.provider === 'elevenlabs' && (
        <>
          <div className="h-px bg-[#2a2a2a]" />

          <div className="space-y-3">
            <div className="flex items-center gap-1.5">
              <Settings2 className="h-3 w-3 text-[#ABABAB]" />
              <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">
                Voice Settings
              </span>
            </div>

            <div className="space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="text-[12px] text-[#6B6B6B]">Stability</Label>
                  <span className="text-[11px] text-[#ABABAB] tabular-nums">
                    {Math.round((config.stability ?? 0.5) * 100)}%
                  </span>
                </div>
                <Slider
                  value={[config.stability ?? 0.5]}
                  onValueChange={([v]) => update({ stability: v })}
                  min={0}
                  max={1}
                  step={0.05}
                  className="py-1"
                />
                <div className="flex justify-between text-[10px] text-[#CDCDCD]">
                  <span>More expressive</span>
                  <span>More consistent</span>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="text-[12px] text-[#6B6B6B]">Similarity</Label>
                  <span className="text-[11px] text-[#ABABAB] tabular-nums">
                    {Math.round((config.similarityBoost ?? 0.75) * 100)}%
                  </span>
                </div>
                <Slider
                  value={[config.similarityBoost ?? 0.75]}
                  onValueChange={([v]) => update({ similarityBoost: v })}
                  min={0}
                  max={1}
                  step={0.05}
                  className="py-1"
                />
                <div className="flex justify-between text-[10px] text-[#CDCDCD]">
                  <span>More variation</span>
                  <span>Closer to original</span>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* ── Chatterbox Settings ───────────────────────────────────── */}
      {config.provider === 'chatterbox' && (
        <>
          <div className="h-px bg-[#2a2a2a]" />
          <ChatterboxSettings config={config} update={update} />
        </>
      )}

      {hasTextInput && (
        <div className="space-y-1.5 pt-2 border-t border-[#2a2a30]">
          <label className="text-[11px] text-[#555] uppercase tracking-wider">Connected Inputs</label>
          <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#252530]">
            <div className="w-2 h-2 rounded-full bg-yellow-500" />
            <span className="text-[12px] text-[#999]">Text from upstream node</span>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// SelectedVoiceCard — shows the currently selected library voice
// ---------------------------------------------------------------------------

function SelectedVoiceCard({
  voice,
  onBrowse,
}: {
  voice: VoiceLibraryEntry;
  onBrowse: () => void;
}) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);

  const togglePreview = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      if (!audioRef.current) return;

      if (isPlaying) {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
      } else {
        audioRef.current.play().catch(console.error);
      }
    },
    [isPlaying],
  );

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);
    const onEnded = () => setIsPlaying(false);

    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('ended', onEnded);

    return () => {
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('ended', onEnded);
    };
  }, []);

  return (
    <div className="p-3 bg-[#222] border border-[#333] rounded-xl">
      <audio ref={audioRef} src={voice.previewUrl} preload="none" />

      <div className="flex items-start gap-3">
        {/* Voice icon with play overlay */}
        <button
          onClick={togglePreview}
          className={cn(
            'w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-all',
            isPlaying
              ? 'bg-[#1A1A1A] text-white'
              : 'bg-[#E5E5E3] text-[#6B6B6B] hover:bg-[#CDCDCD]',
          )}
        >
          {isPlaying ? (
            <Pause className="h-4 w-4" />
          ) : (
            <Play className="h-4 w-4 ml-0.5" />
          )}
        </button>

        {/* Info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h4 className="text-[13px] font-semibold text-[#e0e0e0]">{voice.name}</h4>
            <span className="text-[10px] text-[#ABABAB]">{voice.accent}</span>
          </div>
          <p className="text-[10px] text-[#777] line-clamp-1 mt-0.5">{voice.description}</p>
          {/* Tags */}
          <div className="flex items-center gap-1 mt-1.5 flex-wrap">
            {voice.tags.slice(0, 3).map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-medium bg-[#E5E5E3] text-[#6B6B6B]"
              >
                {tag}
              </span>
            ))}
          </div>
        </div>

        {/* Change button */}
        <button
          onClick={onBrowse}
          className="text-[11px] text-[#ABABAB] hover:text-[#e0e0e0] transition-colors shrink-0 mt-1"
        >
          Change
        </button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// ChatterboxVoiceSection — voice selection for Chatterbox provider
// ---------------------------------------------------------------------------

function ChatterboxVoiceSection({
  config,
  update,
  audioInputRef,
  isDragging,
  setIsDragging,
  uploading,
  handleDrop,
  handleFileInput,
  removeAudio,
}: {
  config: AudioGenerationNodeConfig;
  update: (changes: Partial<AudioGenerationNodeConfig>) => void;
  audioInputRef: React.RefObject<HTMLInputElement | null>;
  isDragging: boolean;
  setIsDragging: (v: boolean) => void;
  uploading: boolean;
  handleDrop: (e: React.DragEvent) => void;
  handleFileInput: (e: React.ChangeEvent<HTMLInputElement>) => void;
  removeAudio: () => void;
}) {
  return (
    <div className="space-y-3">
      {/* Preset Voice Selection */}
      <div className="space-y-1.5">
        <Label className="text-[12px] text-[#6B6B6B]">Preset Voice</Label>
        <Select
          value={config.voiceId || 'Andy'}
          onValueChange={(v) => update({ voiceId: v, voiceName: v })}
        >
          <SelectTrigger className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-9 text-[12px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="bg-[#1e1e1e] border-[#333] rounded-xl shadow-xl">
            {['Aaron', 'Abigail', 'Andy', 'Brian', 'Chloe', 'Dylan', 'Emma', 'James', 'Kate', 'Lily'].map(
              (name) => (
                <SelectItem key={name} value={name}>
                  {name}
                  {name === 'Andy' && ' (default)'}
                </SelectItem>
              ),
            )}
          </SelectContent>
        </Select>
      </div>

      {/* Reference Audio Upload */}
      <div className="space-y-1.5">
        <Label className="text-[12px] text-[#6B6B6B]">Or Upload Reference Audio</Label>
        {config.audioUrl ? (
          <div className="flex items-center gap-2 bg-[#1e1e1e] border border-[#333] rounded-xl px-3 py-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#2a2a2a] flex items-center justify-center shrink-0">
              <Music className="h-4 w-4 text-[#6B6B6B]" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[12px] text-[#e0e0e0] truncate">
                {config.audioFileName || 'Reference audio'}
              </p>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={removeAudio}
              className="h-7 w-7 p-0 shrink-0 text-[#ABABAB] hover:text-red-500 hover:bg-red-900/20"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        ) : (
          <div
            onDrop={handleDrop}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={(e) => {
              e.preventDefault();
              setIsDragging(false);
            }}
            onClick={() => audioInputRef.current?.click()}
            className={cn(
              'border-2 border-dashed rounded-xl p-3 text-center cursor-pointer transition-colors',
              isDragging
                ? 'border-[#1A1A1A] bg-[#222]'
                : 'border-[#333] hover:border-[#ABABAB]',
            )}
          >
            {uploading ? (
              <Loader2 className="h-5 w-5 text-[#ABABAB] mx-auto mb-1.5 animate-spin" />
            ) : (
              <Upload className="h-5 w-5 text-[#ABABAB] mx-auto mb-1.5" />
            )}
            <p className="text-[12px] text-[#6B6B6B]">
              {uploading ? 'Uploading...' : 'Drop audio or click to upload'}
            </p>
            <p className="text-[10px] text-[#CDCDCD] mt-0.5">
              ~10 sec recommended for voice cloning
            </p>
            <input
              ref={audioInputRef}
              type="file"
              className="hidden"
              accept="audio/*"
              onChange={handleFileInput}
            />
          </div>
        )}
      </div>

      {/* URL fallback */}
      <div className="space-y-1.5">
        <Label className="text-[11px] text-[#ABABAB]">Or paste audio URL</Label>
        <Input
          value={config.audioUrl || ''}
          onChange={(e) => update({ audioUrl: e.target.value, audioFileName: '' })}
          placeholder="https://example.com/voice-sample.wav"
          className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl text-[12px] h-9"
        />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// ChatterboxSettings — temperature, CFG, exaggeration, silence removal
// ---------------------------------------------------------------------------

function ChatterboxSettings({
  config,
  update,
}: {
  config: AudioGenerationNodeConfig;
  update: (changes: Partial<AudioGenerationNodeConfig>) => void;
}) {
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-1.5">
        <Settings2 className="h-3 w-3 text-[#ABABAB]" />
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">
          Chatterbox Settings
        </span>
      </div>

      <div className="space-y-4">
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label className="text-[12px] text-[#6B6B6B]">Temperature</Label>
            <span className="text-[11px] text-[#ABABAB] tabular-nums">
              {(config.temperature ?? 0.7).toFixed(2)}
            </span>
          </div>
          <Slider
            value={[config.temperature ?? 0.7]}
            onValueChange={([v]) => update({ temperature: v })}
            min={0.05}
            max={2}
            step={0.05}
            className="py-1"
          />
          <div className="flex justify-between text-[10px] text-[#CDCDCD]">
            <span>Stable</span>
            <span>Expressive</span>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label className="text-[12px] text-[#6B6B6B]">CFG Weight</Label>
            <span className="text-[11px] text-[#ABABAB] tabular-nums">
              {(config.cfg ?? 0.6).toFixed(2)}
            </span>
          </div>
          <Slider
            value={[config.cfg ?? 0.6]}
            onValueChange={([v]) => update({ cfg: v })}
            min={0}
            max={1}
            step={0.05}
            className="py-1"
          />
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label className="text-[12px] text-[#6B6B6B]">Exaggeration</Label>
            <span className="text-[11px] text-[#ABABAB] tabular-nums">
              {(config.exaggeration ?? 0.25).toFixed(2)}
            </span>
          </div>
          <Slider
            value={[config.exaggeration ?? 0.25]}
            onValueChange={([v]) => update({ exaggeration: v })}
            min={0.25}
            max={2}
            step={0.05}
            className="py-1"
          />
          <div className="flex justify-between text-[10px] text-[#CDCDCD]">
            <span>Subtle</span>
            <span>Dramatic</span>
          </div>
        </div>

        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <Label className="text-[12px] text-[#6B6B6B]">Remove Silence</Label>
            <p className="text-[10px] text-[#CDCDCD]">Remove silent gaps</p>
          </div>
          <Switch
            checked={config.removeSilence ?? false}
            onCheckedChange={(v) => update({ removeSilence: v })}
          />
        </div>

        {config.removeSilence && (
          <div className="space-y-3 pl-3 border-l-2 border-[#333]">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label className="text-[11px] text-[#ABABAB]">Duration</Label>
                <span className="text-[10px] text-[#CDCDCD] tabular-nums">
                  {(config.silenceDuration ?? 0.3).toFixed(2)}s
                </span>
              </div>
              <Slider
                value={[config.silenceDuration ?? 0.3]}
                onValueChange={([v]) => update({ silenceDuration: v })}
                min={0.1}
                max={1}
                step={0.05}
                className="py-1"
              />
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label className="text-[11px] text-[#ABABAB]">Threshold</Label>
                <span className="text-[10px] text-[#CDCDCD] tabular-nums">
                  {config.silenceThreshold ?? -35}dB
                </span>
              </div>
              <Slider
                value={[config.silenceThreshold ?? -35]}
                onValueChange={([v]) => update({ silenceThreshold: v })}
                min={-60}
                max={-10}
                step={1}
                className="py-1"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
