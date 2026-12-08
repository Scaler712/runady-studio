'use client';

import { useState, useCallback, useEffect, useRef } from 'react';
import {
  Mic,
  Play,
  Loader2,
  Download,
  Trash2,
  Clock,
  AlertCircle,
  ChevronDown,
  ArrowUp,
  Settings,
  X,
} from 'lucide-react';
import { AudioPlayer } from './audio-player';
import { VoiceCardCompact, type VoiceWithCharacter } from './voice-card';
import { cn } from '@/lib/utils';

/* ── Inline CustomSelect (matches single-image-generator pattern) ──── */
function CustomSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (v: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const selected = options.find((o) => o.value === value);

  return (
    <div className="relative" ref={ref}>
      <span className="text-[11px] text-[#9CA3AF] uppercase tracking-wide font-medium">
        {label}
      </span>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="flex items-center gap-1 text-[13px] text-[#171717] font-medium hover:text-black transition-colors"
      >
        {selected?.label ?? value}
        <ChevronDown className="h-3 w-3 text-[#9CA3AF]" />
      </button>
      {open && (
        <div className="absolute bottom-full mb-1 left-0 bg-white border border-[rgba(34,42,53,0.06)] rounded-lg shadow-lg py-1 min-w-[160px] z-50">
          {options.map((opt) => (
            <button
              key={opt.value}
              onClick={() => {
                onChange(opt.value);
                setOpen(false);
              }}
              className={`w-full text-left px-3 py-1.5 text-[13px] hover:bg-[#F3F4F6] transition-colors ${
                opt.value === value
                  ? 'text-[#171717] font-medium'
                  : 'text-[#6B7280]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ── Voice Selector Dropdown (toolbar-style) ───────────────────────── */
function VoiceSelect({
  voices,
  selectedVoiceId,
  onSelect,
}: {
  voices: VoiceWithCharacter[];
  selectedVoiceId: string | null;
  onSelect: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const selectedVoice = voices.find((v) => v.id === selectedVoiceId);

  return (
    <div className="relative" ref={ref}>
      <span className="text-[11px] text-[#9CA3AF] uppercase tracking-wide font-medium">
        Voice
      </span>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="flex items-center gap-1 text-[13px] text-[#171717] font-medium hover:text-black transition-colors"
      >
        {selectedVoice?.name ?? 'Select voice'}
        <ChevronDown className="h-3 w-3 text-[#9CA3AF]" />
      </button>
      {open && (
        <div className="absolute bottom-full mb-1 left-0 bg-white border border-[rgba(34,42,53,0.06)] rounded-xl shadow-lg p-2 min-w-[280px] max-h-80 overflow-y-auto z-50">
          {voices.length === 0 ? (
            <p className="p-4 text-center text-sm text-[#9CA3AF]">
              No voices available
            </p>
          ) : (
            <div className="space-y-1">
              {voices.map((voice) => (
                <VoiceCardCompact
                  key={voice.id}
                  voice={voice}
                  isSelected={voice.id === selectedVoiceId}
                  onClick={() => {
                    onSelect(voice.id);
                    setOpen(false);
                  }}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ── Types ──────────────────────────────────────────────────────────── */
interface AudioGeneratorProps {
  voices: VoiceWithCharacter[];
  defaultVoiceId?: string;
  onAudioGenerated?: (audioUrl: string, text: string) => void;
  className?: string;
}

interface GenerationHistoryItem {
  id: string;
  text: string;
  audioUrl: string;
  voiceId: string;
  voiceName: string;
  timestamp: Date;
  duration?: number;
}

/* ── Component ──────────────────────────────────────────────────────── */
export function AudioGenerator({
  voices,
  defaultVoiceId,
  onAudioGenerated,
  className,
}: AudioGeneratorProps) {
  const [selectedVoiceId, setSelectedVoiceId] = useState<string | null>(
    defaultVoiceId || voices[0]?.id || null
  );
  const [text, setText] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [currentAudioUrl, setCurrentAudioUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<GenerationHistoryItem[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [showSettings, setShowSettings] = useState(false);

  // Voice settings overrides
  const [stability, setStability] = useState<number | undefined>(undefined);
  const [similarityBoost, setSimilarityBoost] = useState<number | undefined>(undefined);
  const [style, setStyle] = useState<number | undefined>(undefined);
  const [useSpeakerBoost, setUseSpeakerBoost] = useState<boolean | undefined>(undefined);

  const selectedVoice = voices.find((v) => v.id === selectedVoiceId);

  // Sync settings when voice changes
  useEffect(() => {
    if (selectedVoice) {
      setStability(selectedVoice.settings.stability);
      setSimilarityBoost(selectedVoice.settings.similarity_boost);
      setStyle(selectedVoice.settings.style);
      setUseSpeakerBoost(selectedVoice.settings.use_speaker_boost);
    }
  }, [selectedVoiceId]);

  const handleGenerate = useCallback(async () => {
    if (!text.trim() || !selectedVoiceId) return;

    setIsGenerating(true);
    setError(null);
    setCurrentAudioUrl(null);

    try {
      const response = await fetch('/api/text-to-speech', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: text.trim(),
          voiceId: selectedVoiceId,
          stability: stability ?? selectedVoice?.settings.stability,
          similarityBoost: similarityBoost ?? selectedVoice?.settings.similarity_boost,
          style: style ?? selectedVoice?.settings.style,
          useSpeakerBoost: useSpeakerBoost ?? selectedVoice?.settings.use_speaker_boost,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || `Generation failed: ${response.status}`);
      }

      const audioBlob = await response.blob();
      const audioUrl = URL.createObjectURL(audioBlob);

      setCurrentAudioUrl(audioUrl);

      const historyItem: GenerationHistoryItem = {
        id: Date.now().toString(),
        text: text.trim(),
        audioUrl,
        voiceId: selectedVoiceId,
        voiceName: selectedVoice?.name || 'Unknown',
        timestamp: new Date(),
      };
      setHistory((prev) => [historyItem, ...prev.slice(0, 9)]);

      onAudioGenerated?.(audioUrl, text.trim());
    } catch (err) {
      console.error('Audio generation failed:', err);
      setError(err instanceof Error ? err.message : 'Failed to generate audio');
    } finally {
      setIsGenerating(false);
    }
  }, [text, selectedVoiceId, selectedVoice, stability, similarityBoost, style, useSpeakerBoost, onAudioGenerated]);

  const handleDownload = useCallback(
    async (audioUrl: string, filename?: string) => {
      try {
        const { proxyDownload } = await import('@/lib/proxy-fetch');
        await proxyDownload(audioUrl, filename || 'generated-audio.mp3');
      } catch (err) {
        console.error('Download failed:', err);
      }
    },
    []
  );

  const handleDeleteHistoryItem = useCallback((id: string) => {
    setHistory((prev) => {
      const item = prev.find((h) => h.id === id);
      if (item?.audioUrl) {
        URL.revokeObjectURL(item.audioUrl);
      }
      return prev.filter((h) => h.id !== id);
    });
  }, []);

  const characterCount = text.length;
  const maxCharacters = 5000;
  const isOverLimit = characterCount > maxCharacters;

  return (
    <div className={cn('space-y-4', className)}>
      {/* ── Main Card ──────────────────────────────────────────────── */}
      <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)]">
        {/* Body */}
        <div className="px-5 md:px-7 py-5">
          {/* Inline voice label */}
          <div className="flex items-center gap-2 mb-3">
            <div className="w-6 h-6 rounded-md bg-gradient-to-br from-[#374151] to-[#374151] flex items-center justify-center flex-shrink-0">
              <Mic className="h-3 w-3 text-white" />
            </div>
            <span className="text-[13px] font-medium text-[#171717]">
              {selectedVoice?.name ?? 'No voice selected'}
            </span>
            <span className="text-[11px] text-[#9CA3AF]">
              {selectedVoice
                ? selectedVoice.provider === 'elevenlabs'
                  ? 'ElevenLabs'
                  : selectedVoice.provider === 'minimax'
                    ? 'MiniMax'
                    : 'Custom'
                : ''}
            </span>
          </div>

          {/* Borderless textarea */}
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Type or paste your script here..."
            className={cn(
              'w-full bg-transparent text-[15px] text-[#171717] placeholder:text-[#D1D5DB] outline-none resize-none leading-relaxed min-h-[120px]',
              isOverLimit && 'text-red-500'
            )}
            autoFocus
          />

          {/* Over-limit warning */}
          {isOverLimit && (
            <p className="text-xs text-red-500 mt-1 flex items-center gap-1">
              <AlertCircle className="h-3 w-3" />
              Text exceeds maximum character limit
            </p>
          )}

          {/* Error */}
          {error && (
            <div className="mt-3 p-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-600 flex items-start gap-2">
              <AlertCircle className="h-4 w-4 flex-shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Generating state */}
          {isGenerating && (
            <div className="mt-4 flex items-center gap-3 py-4">
              <Loader2 className="h-5 w-5 animate-spin text-[#9CA3AF]" />
              <span className="text-[14px] text-[#6B7280]">Generating audio...</span>
            </div>
          )}

          {/* Inline audio player (shown after generation) */}
          {currentAudioUrl && !isGenerating && (
            <div className="mt-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] text-[#9CA3AF] uppercase tracking-wide font-medium">
                  Generated Audio
                </span>
                <button
                  onClick={() => handleDownload(currentAudioUrl, 'generated-audio.mp3')}
                  className="flex items-center gap-1 text-[13px] text-[#6B7280] hover:text-[#171717] transition-colors"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download
                </button>
              </div>
              <AudioPlayer
                src={currentAudioUrl}
                variant="full"
                showDownload={false}
                showWaveform
              />
            </div>
          )}

          {/* Voice settings panel (toggled by gear icon) */}
          {showSettings && selectedVoice && (
            <div className="mt-4 pt-4 border-t border-[rgba(34,42,53,0.06)]">
              <div className="flex items-center justify-between mb-3">
                <span className="text-[11px] text-[#9CA3AF] uppercase tracking-wide font-medium">
                  Voice Settings
                </span>
                <button
                  onClick={() => setShowSettings(false)}
                  className="p-1 text-[#9CA3AF] hover:text-[#171717] transition-colors"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-4">
                {/* Stability */}
                <div>
                  <label className="text-[12px] text-[#6B7280] block mb-1">
                    Stability
                    <span className="ml-1 text-[#9CA3AF]">
                      {Math.round((stability ?? 0.5) * 100)}%
                    </span>
                  </label>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.01"
                    value={stability ?? 0.5}
                    onChange={(e) => setStability(parseFloat(e.target.value))}
                    className="w-full h-1.5 bg-[#E5E7EB] rounded-full appearance-none cursor-pointer accent-[#171717]"
                  />
                </div>
                {/* Similarity Boost */}
                <div>
                  <label className="text-[12px] text-[#6B7280] block mb-1">
                    Similarity
                    <span className="ml-1 text-[#9CA3AF]">
                      {Math.round((similarityBoost ?? 0.75) * 100)}%
                    </span>
                  </label>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.01"
                    value={similarityBoost ?? 0.75}
                    onChange={(e) => setSimilarityBoost(parseFloat(e.target.value))}
                    className="w-full h-1.5 bg-[#E5E7EB] rounded-full appearance-none cursor-pointer accent-[#171717]"
                  />
                </div>
                {/* Style */}
                <div>
                  <label className="text-[12px] text-[#6B7280] block mb-1">
                    Style
                    <span className="ml-1 text-[#9CA3AF]">
                      {Math.round((style ?? 0) * 100)}%
                    </span>
                  </label>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.01"
                    value={style ?? 0}
                    onChange={(e) => setStyle(parseFloat(e.target.value))}
                    className="w-full h-1.5 bg-[#E5E7EB] rounded-full appearance-none cursor-pointer accent-[#171717]"
                  />
                </div>
                {/* Speaker Boost */}
                <div className="flex items-center gap-2">
                  <label className="text-[12px] text-[#6B7280]">Speaker Boost</label>
                  <button
                    onClick={() => setUseSpeakerBoost(!useSpeakerBoost)}
                    className={cn(
                      'w-9 h-5 rounded-full transition-colors relative',
                      useSpeakerBoost ? 'bg-[#171717]' : 'bg-[#E5E7EB]'
                    )}
                  >
                    <span
                      className={cn(
                        'absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform',
                        useSpeakerBoost ? 'left-[18px]' : 'left-0.5'
                      )}
                    />
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ── Bottom Toolbar ───────────────────────────────────────── */}
        <div className="px-5 md:px-7 py-3 bg-[#F9FAFB]/50 border-t border-[rgba(34,42,53,0.06)] rounded-b-2xl flex items-center justify-between gap-3">
          <div className="flex items-center gap-4">
            <VoiceSelect
              voices={voices}
              selectedVoiceId={selectedVoiceId}
              onSelect={setSelectedVoiceId}
            />
            <button
              type="button"
              onClick={() => setShowSettings(!showSettings)}
              className={cn(
                'p-1.5 rounded-lg transition-colors',
                showSettings
                  ? 'text-[#171717] bg-[#F3F4F6]'
                  : 'text-[#9CA3AF] hover:text-[#6B7280]'
              )}
              title="Voice settings"
            >
              <Settings className="h-4 w-4" />
            </button>
          </div>

          <div className="flex items-center gap-3">
            <span
              className={cn(
                'text-[12px] tabular-nums',
                isOverLimit ? 'text-red-500' : 'text-[#9CA3AF]'
              )}
            >
              {characterCount.toLocaleString()}/{maxCharacters.toLocaleString()}
            </span>
            <button
              onClick={handleGenerate}
              disabled={
                isGenerating || !text.trim() || !selectedVoiceId || isOverLimit
              }
              className="w-10 h-10 flex items-center justify-center bg-[#171717] text-white rounded-full hover:bg-[#2A2A2A] transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex-shrink-0"
            >
              {isGenerating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ArrowUp className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* ── History Card (separate, only if history exists) ─────── */}
      {history.length > 0 && (
        <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)]">
          <button
            onClick={() => setShowHistory(!showHistory)}
            className="w-full px-5 md:px-7 py-4 flex items-center justify-between text-[13px] font-medium text-[#171717] hover:text-[#6B7280] transition-colors"
          >
            <span className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-[#9CA3AF]" />
              Recent Generations ({history.length})
            </span>
            <ChevronDown
              className={cn(
                'h-4 w-4 text-[#9CA3AF] transition-transform',
                showHistory && 'rotate-180'
              )}
            />
          </button>

          {showHistory && (
            <div className="px-5 md:px-7 pb-5 space-y-3">
              {history.map((item) => (
                <div
                  key={item.id}
                  className="p-4 bg-[#F9FAFB] rounded-xl space-y-3"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-[#171717] line-clamp-2">
                        {item.text}
                      </p>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-xs text-[#9CA3AF]">
                          {item.voiceName}
                        </span>
                        <span className="text-xs text-[#E5E7EB]">|</span>
                        <span className="text-xs text-[#9CA3AF]">
                          {item.timestamp.toLocaleTimeString()}
                        </span>
                      </div>
                    </div>
                    <button
                      onClick={() => handleDeleteHistoryItem(item.id)}
                      className="p-1.5 text-[#9CA3AF] hover:text-red-500 transition-colors"
                      title="Remove from history"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <AudioPlayer
                    src={item.audioUrl}
                    variant="compact"
                    showDownload
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default AudioGenerator;
