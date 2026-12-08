'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { useWorkspace } from '@/context/workspace-context';
import { PostGenActions } from '@/components/post-gen-actions';
import {
  Upload,
  Link2,
  Loader2,
  Check,
  ImageIcon,
  Video,
  X,
  Volume2,
  VolumeX,
  Download,
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Info,
  ChevronDown,
  RefreshCw,
  Play,
} from 'lucide-react';
import { getSupabaseClient } from '@/lib/supabase/client';
import { uploadMedia } from '@/lib/supabase/media';
import { createGeneration } from '@/lib/supabase/generations';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type TransferMode = 'image' | 'video';
type ProcessingStatus =
  | 'idle'
  | 'uploading'
  | 'queued'
  | 'processing'
  | 'completed'
  | 'failed';

interface CloneStatusResponse {
  status: 'queued' | 'processing' | 'completed' | 'failed';
  videoUrl?: string;
  error?: string;
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const DEFAULT_PROMPT =
  'Replace the character with avatar from second image. Keep same pose, framing.';

const POLL_INTERVAL_MS = 10_000;

const TRANSFER_MODES = [
  { id: 'image' as const, label: 'Avatar Transfer', description: 'Recommended' },
  { id: 'video' as const, label: 'Motion Transfer', description: 'Full motion' },
];

// ---------------------------------------------------------------------------
// CustomSelect (matches Image-to-Video / Smart Ads pattern)
// ---------------------------------------------------------------------------

interface CustomSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
  disabled?: boolean;
  className?: string;
}

function CustomSelect({ value, onChange, options, disabled, className = '' }: CustomSelectProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const selectedLabel = options.find(o => o.value === value)?.label || value;

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    if (open) document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [open]);

  return (
    <div ref={ref} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => !disabled && setOpen(!open)}
        disabled={disabled}
        className="w-full flex items-center justify-between gap-2 px-3 py-1.5 text-[13px] bg-[#F9FAFB] border border-[rgba(34,42,53,0.06)] rounded-lg text-[#171717] hover:border-[rgba(34,42,53,0.12)] focus:outline-none focus:border-[rgba(34,42,53,0.12)] focus:bg-white transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
      >
        <span className="truncate">{selectedLabel}</span>
        <ChevronDown className={`h-3.5 w-3.5 text-[#9CA3AF] flex-shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="absolute left-0 right-0 z-50 bg-white border border-[rgba(34,42,53,0.06)] rounded-lg shadow-[0_4px_20px_rgba(0,0,0,0.08)] py-1 max-h-48 overflow-y-auto bottom-full mb-1">
          {options.map(option => (
            <button
              key={option.value}
              type="button"
              onClick={() => { onChange(option.value); setOpen(false); }}
              className={`w-full text-left px-3 py-2 text-[13px] transition-colors ${
                option.value === value
                  ? 'bg-[#F3F4F6] text-[#171717] font-medium'
                  : 'text-[#6B7280] hover:bg-[#F9FAFB] hover:text-[#171717]'
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function CloneVideoGenerator() {
  // ── Step state ───────────────────────────────────────────────────────
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [showInfoTooltip, setShowInfoTooltip] = useState(false);

  // ── Source video state ──────────────────────────────────────────────
  const [videoUrl, setVideoUrl] = useState('');
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [resolvedVideoUrl, setResolvedVideoUrl] = useState('');
  const [isDraggingVideo, setIsDraggingVideo] = useState(false);

  // ── Avatar state ───────────────────────────────────────────────────
  const [avatarUrl, setAvatarUrl] = useState('');
  const [avatarName, setAvatarName] = useState('');

  // ── Settings state ─────────────────────────────────────────────────
  const [transferMode, setTransferMode] = useState<TransferMode>('image');
  const [clonePrompt, setClonePrompt] = useState(DEFAULT_PROMPT);
  const [keepOriginalSound, setKeepOriginalSound] = useState(true);

  // ── Processing state ───────────────────────────────────────────────
  const [processingStatus, setProcessingStatus] =
    useState<ProcessingStatus>('idle');
  const [requestId, setRequestId] = useState('');
  const [resultVideoUrl, setResultVideoUrl] = useState('');
  const [error, setError] = useState('');

  // ── Library save state ─────────────────────────────────────────────
  const [savedToLibrary, setSavedToLibrary] = useState(false);

  // ── Auth state ─────────────────────────────────────────────────────
  const [userId, setUserId] = useState<string | null>(null);
  const { workspaceId } = useWorkspace();

  // ── References ────────────────────────────────────────────────────────────
  const videoInputRef = useRef<HTMLInputElement>(null);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // ── Auth init ──────────────────────────────────────────────────────
  useEffect(() => {
    const supabase = getSupabaseClient();
    supabase.auth.getUser().then(
      (result: { data: { user: { id: string } | null } }) => {
        if (result.data.user) setUserId(result.data.user.id);
      },
    );
  }, []);

  // ── Cleanup poll on unmount ────────────────────────────────────────
  useEffect(() => {
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, []);

  // ── Save to library when clone completes ─────────────────────────
  useEffect(() => {
    if (savedToLibrary || !resultVideoUrl || !userId) return;
    createGeneration({
      user_id: userId,
      workspace_id: workspaceId || undefined,
      type: 'video',
      prompt: clonePrompt || 'Clone video',
      model: `kling-2.6-${transferMode}`,
      status: 'completed',
      output_url: resultVideoUrl,
      config: { source: 'clone-video', transferMode, requestId },
    }).then(gen => { if (gen) setSavedToLibrary(true); });
  }, [resultVideoUrl, userId, savedToLibrary]);

  // ── Helpers ────────────────────────────────────────────────────────

  const effectiveVideoUrl = resolvedVideoUrl || videoUrl;
  const canClone =
    effectiveVideoUrl.trim() !== '' &&
    avatarUrl.trim() !== '' &&
    processingStatus === 'idle';

  const resetState = useCallback(() => {
    setProcessingStatus('idle');
    setRequestId('');
    setResultVideoUrl('');
    setError('');
    setSavedToLibrary(false);
    setStep(1);
  }, []);

  // ── Video file handling ────────────────────────────────────────────

  const handleVideoFileChange = useCallback(
    async (file: File) => {
      if (!userId) {
        setError('You must be signed in to upload files.');
        return;
      }

      setVideoFile(file);
      setError('');
      setProcessingStatus('uploading');

      try {
        const result = await uploadMedia(file, 'video', userId);
        if (!result) {
          setError('Video upload failed. Please try again.');
          setProcessingStatus('idle');
          return;
        }
        setResolvedVideoUrl(result.url);
        setProcessingStatus('idle');
      } catch (err) {
        console.error('Video upload error:', err);
        setError('Video upload failed. Please try again.');
        setProcessingStatus('idle');
      }
    },
    [userId],
  );

  const onVideoInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) handleVideoFileChange(file);
    },
    [handleVideoFileChange],
  );

  const handleVideoDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDraggingVideo(false);
      const file = e.dataTransfer.files[0];
      if (file && file.type.startsWith('video/')) {
        handleVideoFileChange(file);
      }
    },
    [handleVideoFileChange],
  );

  // ── Avatar image upload ────────────────────────────────────────────

  const handleAvatarFileChange = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file || !userId) return;

      try {
        const result = await uploadMedia(file, 'image', userId);
        if (result) {
          setAvatarUrl(result.url);
          setAvatarName(file.name);
        }
      } catch (err) {
        console.error('Avatar upload error:', err);
      }
    },
    [userId],
  );

  // ── Polling ────────────────────────────────────────────────────────

  const startPolling = useCallback((rid: string) => {
    if (pollRef.current) clearInterval(pollRef.current);

    pollRef.current = setInterval(async () => {
      try {
        const res = await fetch(
          `/api/clone-video/status?requestId=${encodeURIComponent(rid)}`,
        );
        if (!res.ok) return;

        const data: CloneStatusResponse = await res.json();

        if (data.status === 'completed') {
          if (pollRef.current) clearInterval(pollRef.current);
          pollRef.current = null;
          setResultVideoUrl(data.videoUrl ?? '');
          setProcessingStatus('completed');
        } else if (data.status === 'failed') {
          if (pollRef.current) clearInterval(pollRef.current);
          pollRef.current = null;
          setError(data.error ?? 'Clone failed. Please try again.');
          setProcessingStatus('failed');
        } else {
          setProcessingStatus(data.status as ProcessingStatus);
        }
      } catch {
        // Silently retry on network errors
      }
    }, POLL_INTERVAL_MS);
  }, []);

  // ── Submit clone ───────────────────────────────────────────────────

  const handleClone = useCallback(async () => {
    if (!canClone) return;

    setError('');
    setResultVideoUrl('');
    setProcessingStatus('queued');
    setStep(3);

    try {
      const res = await fetch('/api/clone-video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageUrl: avatarUrl,
          videoUrl: effectiveVideoUrl,
          prompt: clonePrompt || undefined,
          characterOrientation: transferMode,
          keepOriginalSound,
        }),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(
          (body as { error?: string }).error ?? 'Failed to start clone',
        );
      }

      const data: { requestId: string; status: string } = await res.json();
      setRequestId(data.requestId);
      setProcessingStatus(
        (data.status as ProcessingStatus) ?? 'queued',
      );
      startPolling(data.requestId);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Something went wrong.',
      );
      setProcessingStatus('failed');
    }
  }, [
    canClone,
    avatarUrl,
    effectiveVideoUrl,
    clonePrompt,
    transferMode,
    keepOriginalSound,
    startPolling,
  ]);

  // ── Clear video ────────────────────────────────────────────────────

  const clearVideo = useCallback(() => {
    setVideoUrl('');
    setVideoFile(null);
    setResolvedVideoUrl('');
    if (videoInputRef.current) videoInputRef.current.value = '';
  }, []);

  // ── Derived state ─────────────────────────────────────────────────
  const isProcessing = processingStatus === 'queued' || processingStatus === 'processing';
  const canGoNext = effectiveVideoUrl.trim() !== '' && avatarUrl.trim() !== '';

  // ──────────────────────────────────────────────────────────────────
  //  Render
  // ──────────────────────────────────────────────────────────────────

  return (
    <div className="w-full">
      <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)]">

        {/* ── Header ─────────────────────────────────────────────── */}
        <div className="flex items-center justify-between px-4 md:px-7 pt-6 pb-2">
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-semibold text-[#171717] tracking-[-0.01em] leading-none">
              Clone Video
            </h2>
            {/* Info tooltip */}
            <div className="relative flex items-center">
              <button
                onClick={() => setShowInfoTooltip(!showInfoTooltip)}
                onBlur={() => setTimeout(() => setShowInfoTooltip(false), 200)}
                className="flex items-center justify-center w-5 h-5 rounded-full text-[#D1D5DB] hover:text-[#6B7280] hover:bg-[#F3F4F6] transition-colors"
              >
                <Info className="h-3.5 w-3.5" />
              </button>
              {showInfoTooltip && (
                <div className="absolute left-0 top-8 z-50 w-64 p-3 bg-[#171717] rounded-lg text-[12px] text-[#E5E5E5] leading-relaxed shadow-lg">
                  <p className="font-medium text-white mb-1">How Clone Video works</p>
                  <p>Upload a source video and select an avatar. The AI will replace the character in the video with your chosen avatar while preserving motion and scene.</p>
                  <div className="absolute -top-1.5 left-2 w-3 h-3 bg-[#171717] rotate-45" />
                </div>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            {/* Step indicator dots */}
            <div className="flex items-center gap-1">
              {[1, 2, 3].map(s => (
                <div
                  key={s}
                  className={`h-1.5 rounded-full transition-all ${
                    s === step ? 'w-5 bg-[#171717]' : s < step ? 'w-1.5 bg-[#171717]' : 'w-1.5 bg-[#D1D5DB]'
                  }`}
                />
              ))}
            </div>
            {/* Back button */}
            {step === 2 && (
              <button
                onClick={() => setStep(1)}
                className="px-3 py-1.5 text-[13px] text-[#6B7280] hover:text-[#171717] flex items-center gap-1.5 transition-colors"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back
              </button>
            )}
            {step === 3 && !isProcessing && processingStatus !== 'completed' && (
              <button
                onClick={() => setStep(2)}
                className="px-3 py-1.5 text-[13px] text-[#6B7280] hover:text-[#171717] flex items-center gap-1.5 transition-colors"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back
              </button>
            )}
          </div>
        </div>

        {/* ── Body ───────────────────────────────────────────────── */}
        <div className="px-4 md:px-7 pb-4">

          {/* ═══ Step 1: Source & Avatar ═══ */}
          {step === 1 && (
            <div className="space-y-5">

              {/* Source Video */}
              <div>
                <p className="text-[13px] font-medium text-[#6B7280] mb-2.5">Source Video</p>

                {/* URL input */}
                <div className="relative mb-3">
                  <div className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9CA3AF]">
                    <Link2 className="h-4 w-4" />
                  </div>
                  <input
                    type="url"
                    placeholder="Paste TikTok or video URL..."
                    value={videoUrl}
                    onChange={(e) => {
                      setVideoUrl(e.target.value);
                      setResolvedVideoUrl('');
                      setVideoFile(null);
                    }}
                    className="w-full bg-[#F9FAFB] border border-[rgba(34,42,53,0.06)] rounded-xl pl-10 pr-10 py-2.5 text-sm text-[#171717] placeholder-[#9CA3AF] focus:outline-none focus:border-[#C15F3C] focus:ring-[#C15F3C]/20 focus:bg-white transition-all"
                  />
                  {(videoUrl || resolvedVideoUrl) && (
                    <button
                      onClick={clearVideo}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9CA3AF] hover:text-[#6B7280]"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-3 mb-3">
                  <div className="flex-1 h-px bg-[#F3F4F6]" />
                  <span className="text-[11px] text-[#9CA3AF]">OR</span>
                  <div className="flex-1 h-px bg-[#F3F4F6]" />
                </div>

                {/* File upload / drag-and-drop */}
                <input
                  ref={videoInputRef}
                  type="file"
                  accept="video/*"
                  onChange={onVideoInputChange}
                  className="hidden"
                />

                {effectiveVideoUrl ? (
                  <div className="relative rounded-xl overflow-hidden border border-[rgba(34,42,53,0.06)]">
                    <video
                      src={effectiveVideoUrl}
                      controls
                      className="w-full max-h-48 object-contain bg-black"
                    />
                    <button
                      onClick={clearVideo}
                      className="absolute top-2 right-2 p-1.5 bg-[#171717] text-white rounded-full hover:bg-[#2A2A2A] transition-colors"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ) : (
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDraggingVideo(true);
                    }}
                    onDragLeave={() => setIsDraggingVideo(false)}
                    onDrop={handleVideoDrop}
                    onClick={() => videoInputRef.current?.click()}
                    className={`w-full py-10 bg-[#F9FAFB] border border-dashed rounded-xl text-[#9CA3AF] hover:border-[rgba(34,42,53,0.12)] hover:text-[#6B7280] transition-all flex flex-col items-center justify-center gap-2 cursor-pointer ${
                      isDraggingVideo
                        ? 'border-[#171717] bg-[#F3F4F6]'
                        : 'border-[rgba(34,42,53,0.06)]'
                    }`}
                  >
                    {processingStatus === 'uploading' ? (
                      <>
                        <Loader2 className="h-6 w-6 animate-spin" />
                        <span className="text-[13px] font-medium">Uploading video...</span>
                      </>
                    ) : videoFile ? (
                      <>
                        <Check className="h-6 w-6 text-green-600" />
                        <span className="text-[13px] font-medium text-[#171717]">{videoFile.name}</span>
                        <span className="text-[11px]">{(videoFile.size / (1024 * 1024)).toFixed(1)} MB</span>
                      </>
                    ) : (
                      <>
                        <Upload className="h-6 w-6" />
                        <span className="text-[13px] font-medium">Drag & drop or click to upload</span>
                        <span className="text-[11px]">MP4 recommended, up to 500MB</span>
                      </>
                    )}
                  </div>
                )}
              </div>

              {/* Avatar Image */}
              <div>
                <p className="text-[13px] font-medium text-[#6B7280] mb-2.5">Avatar Image</p>

                <div className="space-y-3">
                  <div className="relative">
                    <div className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9CA3AF]">
                      <Link2 className="h-4 w-4" />
                    </div>
                    <input
                      type="url"
                      placeholder="Paste image URL..."
                      value={avatarUrl}
                      onChange={(e) => {
                        setAvatarUrl(e.target.value);
                        setAvatarName('Custom Avatar');
                      }}
                      className="w-full bg-[#F9FAFB] border border-[rgba(34,42,53,0.06)] rounded-xl pl-10 pr-4 py-2.5 text-sm text-[#171717] placeholder-[#9CA3AF] focus:outline-none focus:border-[#C15F3C] focus:ring-[#C15F3C]/20 focus:bg-white transition-all"
                    />
                  </div>

                  <button
                    onClick={() => avatarInputRef.current?.click()}
                    className="flex items-center gap-2 px-4 py-2 bg-[#F9FAFB] border border-[rgba(34,42,53,0.06)] rounded-xl text-sm text-[#6B7280] hover:border-[rgba(34,42,53,0.12)] hover:text-[#171717] transition-all"
                  >
                    <Upload className="h-4 w-4" />
                    Upload image
                  </button>
                  <input
                    ref={avatarInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleAvatarFileChange}
                    className="hidden"
                  />
                </div>

                {/* Selected avatar preview */}
                {avatarUrl && (
                  <div className="mt-3 flex items-center gap-3 p-2.5 bg-[#F9FAFB] rounded-xl border border-[rgba(34,42,53,0.06)]">
                    <div className="relative w-9 h-9 rounded-full overflow-hidden bg-white border border-[rgba(34,42,53,0.06)] shrink-0">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={avatarUrl}
                        alt={avatarName || 'Selected avatar'}
                        loading="lazy"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[13px] font-medium text-[#171717] truncate">
                        {avatarName || 'Custom Avatar'}
                      </p>
                      <p className="text-[11px] text-[#9CA3AF] truncate">
                        Selected avatar
                      </p>
                    </div>
                    <button
                      onClick={() => {
                        setAvatarUrl('');
                        setAvatarName('');
                      }}
                      className="ml-auto text-[#9CA3AF] hover:text-[#6B7280]"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ═══ Step 2: Settings ═══ */}
          {step === 2 && (
            <div className="space-y-5">

              {/* Transfer Mode Pills */}
              <div>
                <p className="text-[13px] font-medium text-[#6B7280] mb-2.5">Transfer Mode</p>
                <div className="flex flex-wrap gap-2">
                  {TRANSFER_MODES.map((mode) => (
                    <button
                      key={mode.id}
                      onClick={() => setTransferMode(mode.id)}
                      className={`px-3.5 py-1.5 rounded-full text-[13px] border transition-all flex items-center gap-1.5 ${
                        transferMode === mode.id
                          ? 'border-[#171717] bg-[#171717] text-white'
                          : 'border-[rgba(34,42,53,0.06)] text-[#6B7280] hover:border-[rgba(34,42,53,0.12)] hover:text-[#171717]'
                      }`}
                    >
                      {mode.id === 'image' ? <ImageIcon className="h-3.5 w-3.5" /> : <Video className="h-3.5 w-3.5" />}
                      {mode.label}
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-[#9CA3AF] mt-1.5">
                  {TRANSFER_MODES.find(m => m.id === transferMode)?.description}
                </p>
              </div>

              {/* Clone Prompt */}
              <div>
                <p className="text-[13px] font-medium text-[#6B7280] mb-1.5">Clone Prompt</p>
                <textarea
                  value={clonePrompt}
                  onChange={(e) => setClonePrompt(e.target.value)}
                  rows={3}
                  className="w-full px-5 py-4 bg-[#F9FAFB] border border-[rgba(34,42,53,0.06)] rounded-xl text-[15px] text-[#171717] placeholder:text-[#C0C0C0] focus:outline-none focus:border-[#C15F3C] focus:ring-[#C15F3C]/20 focus:bg-white transition-all resize-none leading-relaxed"
                />
              </div>

              {/* Keep Original Sound */}
              <div className="flex items-center justify-between py-1">
                <div className="flex items-center gap-2">
                  {keepOriginalSound ? (
                    <Volume2 className="h-4 w-4 text-[#6B7280]" />
                  ) : (
                    <VolumeX className="h-4 w-4 text-[#9CA3AF]" />
                  )}
                  <span className="text-[13px] text-[#171717]">
                    Keep Original Sound
                  </span>
                </div>
                <button
                  onClick={() => setKeepOriginalSound((prev) => !prev)}
                  className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                    keepOriginalSound ? 'bg-[#171717]' : 'bg-[#F3F4F6]'
                  }`}
                >
                  <span
                    className={`inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform ${
                      keepOriginalSound ? 'translate-x-[18px]' : 'translate-x-[3px]'
                    }`}
                  />
                </button>
              </div>

              {/* Processing time notice */}
              <div className="flex items-start gap-2.5 p-3 bg-amber-50/60 border border-amber-100 rounded-xl">
                <AlertCircle className="h-4 w-4 text-amber-500 mt-0.5 shrink-0" />
                <div>
                  <p className="text-[13px] font-medium text-amber-900">Processing takes ~10 minutes</p>
                  <p className="text-[11px] text-amber-700 mt-0.5">You can leave this page and come back.</p>
                </div>
              </div>
            </div>
          )}

          {/* ═══ Step 3: Processing / Result ═══ */}
          {step === 3 && (
            <div>
              {/* Generating state */}
              {isProcessing && !resultVideoUrl && (
                <div className="py-16 flex flex-col items-center justify-center gap-4">
                  <div className="w-16 h-16 rounded-full border-2 border-[rgba(34,42,53,0.06)] border-t-[#C15F3C] animate-spin" />
                  <div className="text-center">
                    <p className="text-[15px] font-medium text-[#171717]">Cloning your video...</p>
                    <p className="text-[13px] text-[#9CA3AF] mt-1">Processing takes ~10 minutes</p>
                  </div>
                </div>
              )}

              {/* Failed state */}
              {processingStatus === 'failed' && (
                <div className="py-16 flex flex-col items-center justify-center gap-4">
                  <div className="w-16 h-16 rounded-full border-2 border-red-200 flex items-center justify-center">
                    <AlertCircle className="h-8 w-8 text-red-400" />
                  </div>
                  <div className="text-center">
                    <p className="text-[15px] font-medium text-[#171717]">Clone failed</p>
                    <p className="text-[13px] text-[#9CA3AF] mt-1">{error || 'Something went wrong. Please try again.'}</p>
                  </div>
                </div>
              )}

              {/* Video result */}
              {processingStatus === 'completed' && resultVideoUrl && (
                <div className="space-y-4">
                  <div className="relative rounded-xl overflow-hidden bg-black">
                    <video
                      src={resultVideoUrl}
                      controls
                      autoPlay
                      loop
                      className="w-full"
                    />
                  </div>
                  <PostGenActions
                    type="video"
                    outputUrl={resultVideoUrl}
                    generationId={requestId}
                    onRegenerate={() => {
                      setProcessingStatus('idle');
                      setResultVideoUrl('');
                      setRequestId('');
                    }}
                  />
                </div>
              )}
            </div>
          )}
        </div>

        {/* ── Bottom Toolbar ──────────────────────────────────────── */}
        <div className="flex items-center justify-between px-4 md:px-7 py-4 bg-[#F9FAFB]/50 border-t border-[rgba(34,42,53,0.06)] rounded-b-2xl">
          {/* Left side */}
          <div className="flex items-center gap-3">
            {step === 1 && (
              <div className="text-[13px] text-[#9CA3AF]">
                {effectiveVideoUrl && avatarUrl
                  ? 'Ready to configure'
                  : effectiveVideoUrl
                    ? 'Add an avatar image'
                    : 'Upload a source video'}
              </div>
            )}

            {step === 2 && (
              <CustomSelect
                value={transferMode}
                onChange={(v) => setTransferMode(v as TransferMode)}
                options={TRANSFER_MODES.map(m => ({ value: m.id, label: m.label }))}
                className="w-full sm:w-[160px]"
              />
            )}

            {step === 3 && isProcessing && (
              <div className="text-[13px] text-[#9CA3AF]">
                {processingStatus === 'queued' ? 'Queued...' : 'Processing (~10 min)...'}
              </div>
            )}

            {step === 3 && processingStatus === 'failed' && (
              <button
                onClick={resetState}
                className="px-3 py-1.5 text-[13px] text-[#6B7280] border border-[rgba(34,42,53,0.06)] rounded-lg flex items-center gap-1.5 hover:border-[rgba(34,42,53,0.12)] transition-all"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Try Again
              </button>
            )}

            {step === 3 && processingStatus === 'completed' && resultVideoUrl && (
              <div className="flex items-center gap-2">
                <a href={resultVideoUrl} download="cloned-video.mp4" target="_blank" rel="noopener noreferrer">
                  <button className="px-3 py-1.5 text-[13px] text-[#6B7280] border border-[rgba(34,42,53,0.06)] rounded-lg flex items-center gap-1.5 hover:border-[rgba(34,42,53,0.12)] transition-all">
                    <Download className="h-3.5 w-3.5" />
                    Download
                  </button>
                </a>
                <button
                  onClick={resetState}
                  className="px-3 py-1.5 text-[13px] text-[#6B7280] hover:text-[#171717] flex items-center gap-1.5 transition-colors"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  New Video
                </button>
              </div>
            )}
          </div>

          {/* Right side: primary action */}
          <div>
            {step === 1 && (
              <button
                onClick={() => setStep(2)}
                disabled={!canGoNext}
                className="w-10 h-10 flex items-center justify-center bg-[#171717] text-white rounded-full hover:bg-[#2A2A2A] transition-all disabled:opacity-40 disabled:cursor-not-allowed flex-shrink-0"
              >
                <ArrowRight className="h-4 w-4" />
              </button>
            )}
            {step === 2 && (
              <button
                onClick={handleClone}
                disabled={!canClone}
                className="w-10 h-10 flex items-center justify-center bg-[#171717] text-white rounded-full hover:bg-[#2A2A2A] transition-all disabled:opacity-40 disabled:cursor-not-allowed flex-shrink-0"
              >
                <Play className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Error display (shown below card when on step 1 or 2) */}
      {error && step !== 3 && (
        <div className="mt-3 flex items-start gap-2 p-3 bg-red-50 border border-red-100 rounded-xl">
          <AlertCircle className="h-4 w-4 text-red-500 mt-0.5 shrink-0" />
          <p className="text-sm text-red-800">{error}</p>
        </div>
      )}
    </div>
  );
}
