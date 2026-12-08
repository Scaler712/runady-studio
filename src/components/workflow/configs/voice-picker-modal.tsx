'use client';

import { useState, useCallback, useRef, useEffect, useMemo } from 'react';
import {
  Search,
  X,
  Play,
  Pause,
  Check,
  Mic,
  Globe,
  User,
  Clock,
  Sparkles,
  Upload,
  Loader2,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  type VoiceLibraryEntry,
  type VoiceGenderFilter,
  type VoiceAgeFilter,
  type VoiceProviderFilter,
  VOICE_LIBRARY,
  filterVoices,
  getAvailableUseCases,
  getAvailableAccents,
} from '@/lib/voice-library';

// ---------------------------------------------------------------------------
// VoicePickerModal — browse, filter, and clone voices
// ---------------------------------------------------------------------------

interface VoicePickerModalProps {
  open: boolean;
  onClose: () => void;
  onSelect: (voice: VoiceLibraryEntry) => void;
  selectedVoiceId?: string;
}

type ModalTab = 'library' | 'clone';

export function VoicePickerModal({
  open,
  onClose,
  onSelect,
  selectedVoiceId,
}: VoicePickerModalProps) {
  const [tab, setTab] = useState<ModalTab>('library');
  const [search, setSearch] = useState('');
  const [gender, setGender] = useState<VoiceGenderFilter>('all');
  const [age, setAge] = useState<VoiceAgeFilter>('all');
  const [provider, setProvider] = useState<VoiceProviderFilter>('all');
  const [useCase, setUseCase] = useState('');
  const [accent, setAccent] = useState('');

  const useCases = useMemo(() => getAvailableUseCases(), []);
  const accents = useMemo(() => getAvailableAccents(), []);

  const filtered = useMemo(
    () => filterVoices({ search, gender, age, provider, useCase, accent }),
    [search, gender, age, provider, useCase, accent],
  );

  const activeFiltersCount = [
    gender !== 'all' ? 1 : 0,
    age !== 'all' ? 1 : 0,
    provider !== 'all' ? 1 : 0,
    useCase ? 1 : 0,
    accent ? 1 : 0,
  ].reduce((a, b) => a + b, 0);

  const clearFilters = useCallback(() => {
    setSearch('');
    setGender('all');
    setAge('all');
    setProvider('all');
    setUseCase('');
    setAccent('');
  }, []);

  const handleSelect = useCallback(
    (voice: VoiceLibraryEntry) => {
      onSelect(voice);
      onClose();
    },
    [onSelect, onClose],
  );

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open, onClose]);

  if (!open) return null;

  const elevenLabsCount = VOICE_LIBRARY.filter(v => v.provider === 'elevenlabs').length;
  const minimaxCount = VOICE_LIBRARY.filter(v => v.provider === 'minimax').length;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />

      {/* Modal */}
      <div className="relative w-full max-w-3xl max-h-[85vh] bg-[#1e1e1e] rounded-2xl shadow-2xl flex flex-col overflow-hidden mx-4">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#333]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#1A1A1A] flex items-center justify-center">
              <Mic className="h-4.5 w-4.5 text-white" />
            </div>
            <div>
              <h2 className="text-[15px] font-semibold text-[#e0e0e0]">Voice Library</h2>
              <p className="text-[11px] text-[#ABABAB]">
                {VOICE_LIBRARY.length} voices available
              </p>
            </div>
          </div>

          {/* Tab toggle */}
          <div className="flex items-center gap-2">
            <div className="flex bg-[#222] rounded-lg p-0.5">
              <button
                onClick={() => setTab('library')}
                className={cn(
                  'px-3 py-1.5 rounded-md text-[11px] font-medium transition-all',
                  tab === 'library' ? 'bg-[#1e1e1e] text-[#e0e0e0] shadow-sm' : 'text-[#6B6B6B] hover:text-[#e0e0e0]',
                )}
              >
                Browse
              </button>
              <button
                onClick={() => setTab('clone')}
                className={cn(
                  'px-3 py-1.5 rounded-md text-[11px] font-medium transition-all',
                  tab === 'clone' ? 'bg-[#1e1e1e] text-[#e0e0e0] shadow-sm' : 'text-[#6B6B6B] hover:text-[#e0e0e0]',
                )}
              >
                Clone Voice
              </button>
            </div>
            <button
              onClick={onClose}
              className="p-2 text-[#ABABAB] hover:text-[#e0e0e0] hover:bg-[#F8F8F7] rounded-xl transition-all"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {tab === 'library' ? (
          <>
            {/* Search + Filters */}
            <div className="px-6 py-4 border-b border-[#333] space-y-3">
              {/* Search bar */}
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#ABABAB]" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search voices by name, style, or accent..."
                  className="w-full pl-10 pr-4 py-2.5 bg-[#222] border border-[#333] rounded-xl text-[13px] text-[#e0e0e0] placeholder:text-[#CDCDCD] focus:outline-none focus:ring-1 focus:ring-[#1A1A1A] focus:border-[#1A1A1A] transition-all"
                  autoFocus
                />
                {search && (
                  <button
                    onClick={() => setSearch('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-0.5 text-[#ABABAB] hover:text-[#e0e0e0]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {/* Filter pills row */}
              <div className="flex items-center gap-2 flex-wrap">
                {/* Provider */}
                <FilterPillGroup
                  icon={<Mic className="h-3 w-3" />}
                  label="Provider"
                  value={provider}
                  options={[
                    { value: 'all', label: `All (${VOICE_LIBRARY.length})` },
                    { value: 'elevenlabs', label: `ElevenLabs (${elevenLabsCount})` },
                    { value: 'minimax', label: `MiniMax (${minimaxCount})` },
                  ]}
                  onChange={(v) => setProvider(v as VoiceProviderFilter)}
                />

                <div className="w-px h-5 bg-[#E5E5E3]" />

                {/* Gender */}
                <FilterPillGroup
                  icon={<User className="h-3 w-3" />}
                  label="Gender"
                  value={gender}
                  options={[
                    { value: 'all', label: 'All' },
                    { value: 'female', label: 'Female' },
                    { value: 'male', label: 'Male' },
                  ]}
                  onChange={(v) => setGender(v as VoiceGenderFilter)}
                />

                <div className="w-px h-5 bg-[#E5E5E3]" />

                {/* Age */}
                <FilterPillGroup
                  icon={<Clock className="h-3 w-3" />}
                  label="Age"
                  value={age}
                  options={[
                    { value: 'all', label: 'All' },
                    { value: 'young', label: 'Young' },
                    { value: 'middle-aged', label: 'Mid' },
                    { value: 'old', label: 'Mature' },
                  ]}
                  onChange={(v) => setAge(v as VoiceAgeFilter)}
                />

                <div className="w-px h-5 bg-[#E5E5E3]" />

                {/* Use Case dropdown */}
                <div className="flex items-center gap-1.5">
                  <Sparkles className="h-3 w-3 text-[#ABABAB]" />
                  <select
                    value={useCase}
                    onChange={(e) => setUseCase(e.target.value)}
                    className={cn(
                      'text-[11px] font-medium rounded-lg px-2 py-1 border transition-all cursor-pointer appearance-none',
                      useCase
                        ? 'bg-[#1A1A1A] text-white border-[#1A1A1A]'
                        : 'bg-[#1e1e1e] text-[#6B6B6B] border-[#333] hover:border-[#ABABAB]',
                    )}
                  >
                    <option value="">Use Case</option>
                    {useCases.map((uc) => (
                      <option key={uc} value={uc}>
                        {uc.charAt(0).toUpperCase() + uc.slice(1)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="w-px h-5 bg-[#E5E5E3]" />

                {/* Accent dropdown */}
                <div className="flex items-center gap-1.5">
                  <Globe className="h-3 w-3 text-[#ABABAB]" />
                  <select
                    value={accent}
                    onChange={(e) => setAccent(e.target.value)}
                    className={cn(
                      'text-[11px] font-medium rounded-lg px-2 py-1 border transition-all cursor-pointer appearance-none',
                      accent
                        ? 'bg-[#1A1A1A] text-white border-[#1A1A1A]'
                        : 'bg-[#1e1e1e] text-[#6B6B6B] border-[#333] hover:border-[#ABABAB]',
                    )}
                  >
                    <option value="">Accent</option>
                    {accents.map((a) => (
                      <option key={a} value={a}>
                        {a}
                      </option>
                    ))}
                  </select>
                </div>

                {activeFiltersCount > 0 && (
                  <>
                    <div className="w-px h-5 bg-[#E5E5E3]" />
                    <button
                      onClick={clearFilters}
                      className="text-[11px] text-[#ABABAB] hover:text-[#e0e0e0] underline underline-offset-2 transition-colors"
                    >
                      Clear all
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Voice list */}
            <div className="flex-1 overflow-y-auto px-6 py-4">
              {filtered.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-center">
                  <div className="w-12 h-12 rounded-2xl bg-[#F8F8F7] flex items-center justify-center mb-3">
                    <Mic className="h-6 w-6 text-[#CDCDCD]" />
                  </div>
                  <p className="text-[13px] text-[#ABABAB] mb-1">No voices match your filters</p>
                  <button
                    onClick={clearFilters}
                    className="text-[12px] text-[#e0e0e0] underline underline-offset-2 hover:no-underline"
                  >
                    Clear filters
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {filtered.map((voice) => (
                    <VoiceCard
                      key={`${voice.provider}-${voice.id}`}
                      voice={voice}
                      isSelected={voice.id === selectedVoiceId}
                      onSelect={() => handleSelect(voice)}
                    />
                  ))}
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="px-6 py-3 border-t border-[#333] flex items-center justify-between">
              <p className="text-[11px] text-[#CDCDCD]">
                {filtered.length} of {VOICE_LIBRARY.length} voices
              </p>
              <div className="flex items-center gap-2">
                <ProviderBadge provider="elevenlabs" size="sm" />
                <span className="text-[10px] text-[#CDCDCD]">+</span>
                <ProviderBadge provider="minimax" size="sm" />
              </div>
            </div>
          </>
        ) : (
          <VoiceCloneTab onSelect={handleSelect} />
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// VoiceCloneTab — upload audio to clone a voice
// ---------------------------------------------------------------------------

function VoiceCloneTab({ onSelect }: { onSelect: (voice: VoiceLibraryEntry) => void }) {
  const [cloneProvider, setCloneProvider] = useState<'elevenlabs' | 'minimax'>('elevenlabs');
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [voiceName, setVoiceName] = useState('');
  const [isCloning, setIsCloning] = useState(false);
  const [error, setError] = useState('');
  const [clonedVoice, setClonedVoice] = useState<VoiceLibraryEntry | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dropRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFile = (file: File) => {
    const validTypes = ['audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/x-wav', 'audio/m4a', 'audio/mp4'];
    if (!validTypes.includes(file.type) && !file.name.match(/\.(mp3|wav|m4a)$/i)) {
      setError('Please upload an MP3, WAV, or M4A file');
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      setError('File must be under 20MB');
      return;
    }
    setAudioFile(file);
    setError('');
    if (!voiceName) {
      setVoiceName(file.name.replace(/\.[^/.]+$/, '').replace(/[_-]/g, ' '));
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  };

  const handleClone = async () => {
    if (!audioFile || !voiceName.trim()) return;
    setIsCloning(true);
    setError('');

    try {
      // Convert file to base64
      const buffer = await audioFile.arrayBuffer();
      const base64 = Buffer.from(buffer).toString('base64');

      const res = await fetch('/api/voices/clone', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider: cloneProvider,
          name: voiceName.trim(),
          audioFile: base64,
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({ error: 'Clone failed' }));
        throw new Error(data.error || `Clone failed (${res.status})`);
      }

      const data = await res.json();

      const cloned: VoiceLibraryEntry = {
        id: data.voiceId,
        name: voiceName.trim(),
        description: `Cloned voice via ${cloneProvider === 'elevenlabs' ? 'ElevenLabs' : 'MiniMax'}`,
        provider: cloneProvider,
        previewUrl: data.previewUrl || '',
        gender: 'female',
        age: 'young',
        accent: 'Custom',
        useCase: ['ugc', 'social media'],
        language: 'English',
        category: 'cloned',
        tags: ['Cloned', cloneProvider === 'elevenlabs' ? 'ElevenLabs' : 'MiniMax'],
      };

      setClonedVoice(cloned);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to clone voice');
    } finally {
      setIsCloning(false);
    }
  };

  if (clonedVoice) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
        <div className="w-14 h-14 rounded-2xl bg-green-900/20 flex items-center justify-center mb-4">
          <Check className="h-7 w-7 text-green-400" />
        </div>
        <h3 className="text-[15px] font-semibold text-[#e0e0e0] mb-1">Voice Cloned!</h3>
        <p className="text-[12px] text-[#ABABAB] mb-1">Voice ID: <code className="bg-[#222] px-1.5 py-0.5 rounded text-[11px]">{clonedVoice.id}</code></p>
        <p className="text-[12px] text-[#ABABAB] mb-6">
          Provider: {clonedVoice.provider === 'elevenlabs' ? 'ElevenLabs' : 'MiniMax'}
        </p>
        <div className="flex gap-3">
          <button
            onClick={() => onSelect(clonedVoice)}
            className="px-5 py-2.5 bg-[#1A1A1A] text-white text-[13px] font-medium rounded-xl hover:bg-[#333] transition-colors"
          >
            Use This Voice
          </button>
          <button
            onClick={() => { setClonedVoice(null); setAudioFile(null); setVoiceName(''); }}
            className="px-5 py-2.5 border border-[#333] text-[#6B6B6B] text-[13px] font-medium rounded-xl hover:bg-[#F8F8F7] transition-colors"
          >
            Clone Another
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto px-6 py-6 space-y-5">
      {/* Provider selection */}
      <div>
        <label className="text-[11px] font-semibold text-[#ABABAB] uppercase tracking-widest mb-2 block">Provider</label>
        <div className="flex gap-2">
          {(['elevenlabs', 'minimax'] as const).map((p) => (
            <button
              key={p}
              onClick={() => setCloneProvider(p)}
              className={cn(
                'flex items-center gap-2 px-4 py-2.5 rounded-xl border-2 transition-all text-[13px] font-medium',
                cloneProvider === p
                  ? 'border-[#1A1A1A] bg-[#222]'
                  : 'border-[#333] hover:border-[#444]',
              )}
            >
              <ProviderBadge provider={p} size="sm" />
              <span className="text-[#e0e0e0]">{p === 'elevenlabs' ? 'ElevenLabs' : 'MiniMax'}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Voice name */}
      <div>
        <label className="text-[11px] font-semibold text-[#ABABAB] uppercase tracking-widest mb-2 block">Voice Name</label>
        <input
          type="text"
          value={voiceName}
          onChange={(e) => setVoiceName(e.target.value)}
          placeholder="My Custom Voice"
          className="w-full px-4 py-2.5 bg-[#222] border border-[#333] rounded-xl text-[13px] text-[#e0e0e0] placeholder:text-[#CDCDCD] focus:outline-none focus:ring-1 focus:ring-[#1A1A1A] focus:border-[#1A1A1A] transition-all"
        />
      </div>

      {/* Audio upload */}
      <div>
        <label className="text-[11px] font-semibold text-[#ABABAB] uppercase tracking-widest mb-2 block">Audio Sample</label>
        <div
          ref={dropRef}
          onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className={cn(
            'border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all',
            isDragging ? 'border-[#1A1A1A] bg-[#222]' : 'border-[#333] hover:border-[#444]',
            audioFile && 'border-green-700/30 bg-green-900/20/50',
          )}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".mp3,.wav,.m4a,audio/mpeg,audio/wav,audio/m4a"
            className="hidden"
            onChange={(e) => { if (e.target.files?.[0]) handleFile(e.target.files[0]); }}
          />
          {audioFile ? (
            <div className="flex items-center justify-center gap-3">
              <Mic className="h-5 w-5 text-green-400" />
              <div className="text-left">
                <p className="text-[13px] font-medium text-[#e0e0e0]">{audioFile.name}</p>
                <p className="text-[11px] text-[#ABABAB]">{(audioFile.size / 1024 / 1024).toFixed(1)} MB</p>
              </div>
              <button
                onClick={(e) => { e.stopPropagation(); setAudioFile(null); }}
                className="p-1.5 text-[#ABABAB] hover:text-[#e0e0e0] hover:bg-[#2a2a2a] rounded-lg"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <>
              <Upload className="h-8 w-8 text-[#CDCDCD] mx-auto mb-3" />
              <p className="text-[13px] text-[#6B6B6B] mb-1">Drop audio file here or click to browse</p>
              <p className="text-[11px] text-[#ABABAB]">MP3, WAV, or M4A — 10s to 5min, max 20MB</p>
            </>
          )}
        </div>
      </div>

      {/* Provider notes */}
      <div className="bg-[#222] rounded-xl p-4 text-[12px] text-[#6B6B6B] space-y-1.5">
        <p className="font-medium text-[#e0e0e0] text-[11px] uppercase tracking-widest mb-2">Notes</p>
        {cloneProvider === 'elevenlabs' ? (
          <>
            <p>- ElevenLabs cloning works best with clear, noise-free audio</p>
            <p>- Minimum 30 seconds of speech recommended for quality results</p>
            <p>- Cloned voice is saved to your ElevenLabs account</p>
          </>
        ) : (
          <>
            <p>- MiniMax cloning requires 10 seconds to 5 minutes of audio</p>
            <p>- Best results with single-speaker, clean recordings</p>
            <p>- Uses speech-2.8-hd model for high-quality output</p>
          </>
        )}
      </div>

      {error && (
        <p className="text-[12px] text-red-500 bg-red-900/20 rounded-xl px-4 py-2.5">{error}</p>
      )}

      {/* Clone button */}
      <button
        onClick={handleClone}
        disabled={!audioFile || !voiceName.trim() || isCloning}
        className="w-full py-3 bg-[#1A1A1A] text-white text-[13px] font-medium rounded-xl hover:bg-[#333] transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
      >
        {isCloning ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            Cloning voice...
          </>
        ) : (
          <>
            <Mic className="h-4 w-4" />
            Clone Voice
          </>
        )}
      </button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// VoiceCard
// ---------------------------------------------------------------------------

// Cache generated preview blob URLs so we don't re-generate on every click
const previewCache = new Map<string, string>();

const PREVIEW_TEXT = 'Hey there! This is a quick preview of what my voice sounds like. Pretty cool, right?';

function VoiceCard({
  voice,
  isSelected,
  onSelect,
}: {
  voice: VoiceLibraryEntry;
  isSelected: boolean;
  onSelect: () => void;
}) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [previewError, setPreviewError] = useState('');
  const [generatedUrl, setGeneratedUrl] = useState<string>(
    () => previewCache.get(`${voice.provider}:${voice.id}`) || '',
  );

  const audioSrc = voice.previewUrl || generatedUrl;

  const togglePreview = useCallback(
    async (e: React.MouseEvent) => {
      e.stopPropagation();

      // If already playing, stop
      if (isPlaying && audioRef.current) {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
        return;
      }

      // If we have audio ready, play it
      if (audioSrc && audioRef.current) {
        audioRef.current.play().catch(console.error);
        return;
      }

      // No preview URL — generate on-demand via TTS API
      if (!audioSrc && !isGenerating) {
        setIsGenerating(true);
        setPreviewError('');
        try {
          const res = await fetch('/api/text-to-speech', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              text: PREVIEW_TEXT,
              voice: voice.id,
              provider: voice.provider,
              isPreview: true,
            }),
          });

          if (!res.ok) {
            const errData = await res.json().catch(() => ({ error: `Error ${res.status}` }));
            throw new Error(errData.error || `Preview failed (${res.status})`);
          }

          const blob = await res.blob();
          const url = URL.createObjectURL(blob);
          previewCache.set(`${voice.provider}:${voice.id}`, url);
          setGeneratedUrl(url);

          // Play after a tick so the audio element picks up the new src
          setTimeout(() => {
            audioRef.current?.play().catch(console.error);
          }, 50);
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Preview failed';
          console.error('Preview generation error:', msg);
          setPreviewError(msg);
        } finally {
          setIsGenerating(false);
        }
      }
    },
    [isPlaying, audioSrc, isGenerating, voice.id, voice.provider],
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

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
      }
    };
  }, []);

  const genderLabel = voice.gender === 'female' ? 'Female' : 'Male';
  const ageLabel =
    voice.age === 'young' ? 'Young' : voice.age === 'old' ? 'Mature' : 'Mid-age';

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onSelect}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(); } }}
      className={cn(
        'group w-full text-left p-4 rounded-2xl border-2 transition-all cursor-pointer',
        isSelected
          ? 'border-[#1A1A1A] bg-[#222] shadow-sm'
          : 'border-[#333] bg-[#1e1e1e] hover:border-[#444] hover:shadow-sm',
      )}
    >
      {audioSrc && <audio ref={audioRef} src={audioSrc} preload="none" />}
      {!audioSrc && <audio ref={audioRef} preload="none" />}

      {/* Top row: avatar + name + provider badge + preview */}
      <div className="flex items-start gap-3 mb-3">
        <div
          className={cn(
            'w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors',
            isSelected ? 'bg-[#1A1A1A]' : 'bg-[#2a2a2a] group-hover:bg-[#E5E5E3]',
          )}
        >
          {isSelected ? (
            <Check className="h-4.5 w-4.5 text-white" />
          ) : (
            <Mic className="h-4.5 w-4.5 text-[#6B6B6B]" />
          )}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="text-[13px] font-semibold text-[#e0e0e0] truncate">{voice.name}</h3>
            <ProviderBadge provider={voice.provider} size="xs" />
            {voice.accent !== 'Neutral' && (
              <span className="text-[10px] text-[#ABABAB] shrink-0">{voice.accent}</span>
            )}
          </div>
          <p className="text-[11px] text-[#777] leading-relaxed line-clamp-2 mt-0.5">
            {voice.description}
          </p>
        </div>

        {/* Preview play button */}
        <button
          onClick={togglePreview}
          disabled={isGenerating}
          className={cn(
            'w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-all',
            previewError
              ? 'bg-red-900/20 text-red-400 hover:bg-red-900/30'
              : isGenerating
                ? 'bg-[#2a2a2a] text-[#ABABAB]'
                : isPlaying
                  ? 'bg-[#1A1A1A] text-white'
                  : 'bg-[#2a2a2a] text-[#6B6B6B] hover:bg-[#E5E5E3] hover:text-[#e0e0e0]',
          )}
          title={previewError || (isGenerating ? 'Generating preview...' : 'Preview voice')}
        >
          {isGenerating ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : isPlaying ? (
            <Pause className="h-3.5 w-3.5" />
          ) : (
            <Play className="h-3.5 w-3.5 ml-0.5" />
          )}
        </button>
      </div>

      {/* Error message */}
      {previewError && (
        <p className="text-[10px] text-red-500 mt-1.5 mb-1 line-clamp-1">{previewError}</p>
      )}

      {/* Tags row */}
      <div className="flex items-center gap-1.5 flex-wrap">
        <TagPill variant="outline">{genderLabel}</TagPill>
        <TagPill variant="outline">{ageLabel}</TagPill>
        {voice.tags.slice(0, 3).map((tag) => (
          <TagPill key={tag} variant="filled">
            {tag}
          </TagPill>
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// ProviderBadge
// ---------------------------------------------------------------------------

function ProviderBadge({ provider, size = 'sm' }: { provider: string; size?: 'xs' | 'sm' }) {
  const isElevenLabs = provider === 'elevenlabs';
  const label = isElevenLabs ? 'ElevenLabs' : 'MiniMax';
  const colors = isElevenLabs
    ? 'bg-[#1A1A1A]/5 text-[#e0e0e0] border-[#1A1A1A]/10'
    : 'bg-blue-900/20 text-blue-400 border-blue-800/20';

  return (
    <span className={cn(
      'inline-flex items-center font-medium rounded-md border whitespace-nowrap',
      colors,
      size === 'xs' ? 'text-[9px] px-1 py-px' : 'text-[10px] px-1.5 py-0.5',
    )}>
      {label}
    </span>
  );
}

// ---------------------------------------------------------------------------
// TagPill
// ---------------------------------------------------------------------------

function TagPill({
  children,
  variant = 'filled',
}: {
  children: React.ReactNode;
  variant?: 'filled' | 'outline';
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-medium leading-none whitespace-nowrap',
        variant === 'filled'
          ? 'bg-[#2a2a2a] text-[#6B6B6B]'
          : 'border border-[#333] text-[#ABABAB]',
      )}
    >
      {children}
    </span>
  );
}

// ---------------------------------------------------------------------------
// FilterPillGroup
// ---------------------------------------------------------------------------

function FilterPillGroup<T extends string>({
  icon,
  label,
  value,
  options,
  onChange,
}: {
  icon: React.ReactNode;
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="flex items-center gap-1">
      <span className="text-[#ABABAB] mr-0.5">{icon}</span>
      {options.map((opt) => (
        <button
          key={opt.value}
          onClick={() => onChange(opt.value)}
          className={cn(
            'px-2 py-1 rounded-lg text-[11px] font-medium transition-all',
            value === opt.value
              ? 'bg-[#1A1A1A] text-white'
              : 'bg-[#1e1e1e] text-[#6B6B6B] border border-[#333] hover:border-[#ABABAB]',
          )}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}
