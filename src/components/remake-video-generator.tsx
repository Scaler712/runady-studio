'use client';

import { useState, useRef, useCallback, useEffect } from 'react';
import { PostGenActions } from '@/components/post-gen-actions';
import {
  RefreshCw,
  Upload,
  Link2,
  Loader2,
  Download,
  Copy,
  Check,
  ChevronDown,
  ChevronUp,
  Sparkles,
  X,
  ArrowLeft,
  Info,
} from 'lucide-react';
import { VIDEO_MODELS, VIDEO_DURATIONS, ASPECT_RATIOS } from '@/lib/workflows/constants';
import { BrandModelSelect } from '@/components/ui/brand-model-select';
import { getSupabaseClient } from '@/lib/supabase/client';
import { uploadMedia } from '@/lib/supabase/media';
import { createGeneration } from '@/lib/supabase/generations';
import { extractVideoFrames } from '@/lib/video-frames';
import { useAuth } from "@/hooks/useAuth";
import { useWorkspace } from "@/context/workspace-context";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type Phase = 'idle' | 'uploading' | 'analyzing' | 'generating' | 'completed' | 'failed';

interface AnalysisResult {
  analysis: string;
  remakePrompt: string;
  rawAnalysis?: string;
}

// ---------------------------------------------------------------------------
// Filtered constants
// ---------------------------------------------------------------------------

const REMAKE_MODELS = VIDEO_MODELS.filter(
  (m) => m.value.startsWith('veo')
);

const REMAKE_DURATIONS = VIDEO_DURATIONS.filter((d) =>
  [5, 10, 15].includes(d.value)
);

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
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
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

export function RemakeVideoGenerator() {
  const { user } = useAuth();
  const { workspaceId } = useWorkspace();

  // Source
  const [videoUrl, setVideoUrl] = useState('');
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);

  // Settings
  const [selectedModel, setSelectedModel] = useState('veo-3-1-fast');
  const [duration, setDuration] = useState(10);
  const [aspectRatio, setAspectRatio] = useState('9:16');
  const [avatarDescription, setAvatarDescription] = useState('');

  // Processing
  const [phase, setPhase] = useState<Phase>('idle');
  const [analysis, setAnalysis] = useState<string | null>(null);
  const [remakePrompt, setRemakePrompt] = useState<string | null>(null);
  const [editedPrompt, setEditedPrompt] = useState<string | null>(null);
  const [taskId, setTaskId] = useState<string | null>(null);
  const [resultVideoUrl, setResultVideoUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Library save
  const [savedToLibrary, setSavedToLibrary] = useState(false);

  // UI
  const [step, setStep] = useState<1 | 2>(1);
  const [showInfoTooltip, setShowInfoTooltip] = useState(false);
  const [analysisExpanded, setAnalysisExpanded] = useState(false);
  const [copied, setCopied] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [showPromptEditor, setShowPromptEditor] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Clean up polling on unmount
  useEffect(() => {
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, []);

  // Save to library when remake completes
  useEffect(() => {
    if (savedToLibrary || !resultVideoUrl || !user) return;
    createGeneration({
      user_id: user.id,
      workspace_id: workspaceId || undefined,
      type: 'video',
      prompt: editedPrompt || remakePrompt || 'Remade video',
      model: selectedModel,
      status: 'completed',
      output_url: resultVideoUrl,
      config: { source: 'remake-video', taskId, aspectRatio, duration },
    }).then(gen => { if (gen) setSavedToLibrary(true); });
  }, [resultVideoUrl, user, savedToLibrary]);

  // -------------------------------------------------------------------------
  // File upload
  // -------------------------------------------------------------------------

  const handleFileUpload = useCallback(async (file: File) => {
    if (!file.type.startsWith('video/')) {
      setError('Please upload a video file (MP4 recommended).');
      return;
    }

    setPhase('uploading');
    setError(null);

    try {
      const supabase = getSupabaseClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setError('You must be signed in to upload files.');
        setPhase('idle');
        return;
      }

      const result = await uploadMedia(file, 'video', user.id);

      if (!result) {
        setError('Upload failed. Please try again.');
        setPhase('idle');
        return;
      }

      setVideoUrl(result.url);
      setUploadedFileName(file.name);
      setPhase('idle');
    } catch (err) {
      console.error('Upload error:', err);
      setError('Upload failed. Please try again.');
      setPhase('idle');
    }
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      setIsDragOver(false);
      const file = e.dataTransfer.files[0];
      if (file) handleFileUpload(file);
    },
    [handleFileUpload]
  );

  const handleDragOver = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(true);
  }, []);

  const handleDragLeave = useCallback(() => {
    setIsDragOver(false);
  }, []);

  // -------------------------------------------------------------------------
  // Polling
  // -------------------------------------------------------------------------

  const pollForVideoCompletion = useCallback((id: string) => {
    if (pollRef.current) clearInterval(pollRef.current);

    pollRef.current = setInterval(async () => {
      try {
        const res = await fetch(`/api/video-status?taskId=${id}`);
        const data = await res.json();

        if (data.status === 'completed' || data.status === 'success') {
          if (pollRef.current) clearInterval(pollRef.current);
          pollRef.current = null;
          setResultVideoUrl(data.videoUrl);
          setPhase('completed');
        } else if (data.status === 'failed') {
          if (pollRef.current) clearInterval(pollRef.current);
          pollRef.current = null;
          setError(data.error || 'Video generation failed.');
          setPhase('failed');
        }
      } catch {
        // Swallow network errors, keep polling
      }
    }, 10000);
  }, []);

  // -------------------------------------------------------------------------
  // Main pipeline
  // -------------------------------------------------------------------------

  const handleRemake = useCallback(
    async (overridePrompt?: string) => {
      if (!videoUrl) return;

      setError(null);
      setResultVideoUrl(null);
      setAnalysis(null);
      setRemakePrompt(null);
      setEditedPrompt(null);
      setShowPromptEditor(false);
      setPhase('analyzing');
      setStep(2);

      try {
        // Step 0: Extract frames client-side (GPT-4o Vision only accepts images, not video)
        let frames: string[];
        try {
          frames = await extractVideoFrames(videoUrl);
        } catch (frameErr) {
          console.error('Frame extraction error:', frameErr);
          setError('Failed to extract video frames. Make sure the video is accessible.');
          setPhase('failed');
          return;
        }

        // Step 1: Analyze
        const analyzeRes = await fetch('/api/remake-video', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            videoUrl,
            frames,
            avatarDescription: avatarDescription.trim() || undefined,
          }),
        });

        const analyzeData: AnalysisResult & { error?: string } =
          await analyzeRes.json();

        if (!analyzeRes.ok) {
          setError(analyzeData.error || 'Analysis failed.');
          setPhase('failed');
          return;
        }

        setAnalysis(analyzeData.analysis);
        setRemakePrompt(analyzeData.remakePrompt);
        setEditedPrompt(analyzeData.remakePrompt);

        const promptToUse = overridePrompt || analyzeData.remakePrompt;

        // Step 2: Generate
        setPhase('generating');

        const genRes = await fetch('/api/workflows/video', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt: promptToUse,
            model: selectedModel,
            duration,
            aspectRatio,
          }),
        });

        const genData: { taskId?: string; error?: string } =
          await genRes.json();

        if (!genRes.ok) {
          setError(genData.error || 'Generation failed.');
          setPhase('failed');
          return;
        }

        if (genData.taskId) {
          setTaskId(genData.taskId);
          pollForVideoCompletion(genData.taskId);
        }
      } catch (err) {
        console.error('Remake error:', err);
        setError('Something went wrong. Please try again.');
        setPhase('failed');
      }
    },
    [
      videoUrl,
      avatarDescription,
      selectedModel,
      duration,
      aspectRatio,
      pollForVideoCompletion,
    ]
  );

  const handleRegenerate = useCallback(() => {
    if (editedPrompt) {
      setPhase('generating');
      setError(null);
      setResultVideoUrl(null);

      (async () => {
        try {
          const genRes = await fetch('/api/workflows/video', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              prompt: editedPrompt,
              model: selectedModel,
              duration,
              aspectRatio,
            }),
          });

          const genData: { taskId?: string; error?: string } =
            await genRes.json();

          if (!genRes.ok) {
            setError(genData.error || 'Generation failed.');
            setPhase('failed');
            return;
          }

          if (genData.taskId) {
            setTaskId(genData.taskId);
            pollForVideoCompletion(genData.taskId);
          }
        } catch {
          setError('Something went wrong. Please try again.');
          setPhase('failed');
        }
      })();
    }
  }, [editedPrompt, selectedModel, duration, aspectRatio, pollForVideoCompletion]);

  // -------------------------------------------------------------------------
  // Helpers
  // -------------------------------------------------------------------------

  const handleCopyPrompt = useCallback(() => {
    if (remakePrompt) {
      navigator.clipboard.writeText(remakePrompt);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }, [remakePrompt]);

  const clearSource = useCallback(() => {
    setVideoUrl('');
    setUploadedFileName(null);
    setPhase('idle');
    setAnalysis(null);
    setRemakePrompt(null);
    setEditedPrompt(null);
    setResultVideoUrl(null);
    setError(null);
    setTaskId(null);
    setShowPromptEditor(false);
    setSavedToLibrary(false);
    setStep(1);
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  }, []);

  const isProcessing = phase === 'uploading' || phase === 'analyzing' || phase === 'generating';

  // -------------------------------------------------------------------------
  // Render
  // -------------------------------------------------------------------------

  return (
    <div className="w-full">
      <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)]">

        {/* ── Header ─────────────────────────────────────────────── */}
        <div className="flex items-center justify-between px-4 md:px-7 pt-6 pb-2">
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-semibold text-[#171717] tracking-[-0.01em] leading-none">
              Remake Video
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
                  <p className="font-medium text-white mb-1">How Remake works</p>
                  <p>GPT-4o analyzes your source video to extract the core prompt, then generates a unique variation of the content.</p>
                  <div className="absolute -top-1.5 left-2 w-3 h-3 bg-[#171717] rotate-45" />
                </div>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            {/* Step indicator dots */}
            <div className="flex items-center gap-1">
              {[1, 2].map(s => (
                <div
                  key={s}
                  className={`h-1.5 rounded-full transition-all ${
                    s === step ? 'w-5 bg-[#171717]' : s < step ? 'w-1.5 bg-[#171717]' : 'w-1.5 bg-[#E5E5E5]'
                  }`}
                />
              ))}
            </div>
            {/* Back button (step 2 only, when not processing) */}
            {step === 2 && !isProcessing && (
              <button
                onClick={() => { setStep(1); setPhase('idle'); }}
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

          {/* Step 1: Setup */}
          {step === 1 && (
            <div className="space-y-5">
              {/* Source video URL input */}
              <div>
                <div className="relative">
                  <div className="absolute left-3 top-1/2 -translate-y-1/2">
                    <Link2 className="w-4 h-4 text-[#9CA3AF]" />
                  </div>
                  <input
                    type="text"
                    placeholder="Paste video URL..."
                    value={videoUrl}
                    onChange={(e) => {
                      setVideoUrl(e.target.value);
                      setUploadedFileName(null);
                    }}
                    disabled={isProcessing}
                    className="w-full pl-10 pr-10 py-2.5 bg-[#F9FAFB] border border-[rgba(34,42,53,0.06)] rounded-xl text-sm text-[#171717] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#C15F3C] focus:ring-[#C15F3C]/20 focus:bg-white transition-all disabled:opacity-50"
                  />
                  {videoUrl && (
                    <button
                      onClick={clearSource}
                      disabled={isProcessing}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9CA3AF] hover:text-[#6B7280] disabled:opacity-50"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {/* Divider */}
                <div className="flex items-center gap-3 my-3">
                  <div className="flex-1 h-px bg-[#EBEBEB]" />
                  <span className="text-xs text-[#9CA3AF]">or</span>
                  <div className="flex-1 h-px bg-[#EBEBEB]" />
                </div>

                {/* Upload area */}
                <div
                  onDrop={handleDrop}
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onClick={() => !isProcessing && fileInputRef.current?.click()}
                  className={`w-full py-10 bg-[#F9FAFB] border border-dashed rounded-xl text-[#9CA3AF] transition-all flex flex-col items-center justify-center gap-2 cursor-pointer ${
                    isDragOver
                      ? 'border-[#1A1A1A] bg-[#F3F4F6]'
                      : 'border-[rgba(34,42,53,0.06)] hover:border-[rgba(34,42,53,0.12)] hover:text-[#6B7280]'
                  } ${isProcessing ? 'pointer-events-none opacity-50' : ''}`}
                >
                  {phase === 'uploading' ? (
                    <>
                      <Loader2 className="h-6 w-6 animate-spin" />
                      <span className="text-[13px] font-medium">Uploading...</span>
                    </>
                  ) : (
                    <>
                      <Upload className="h-6 w-6" />
                      <span className="text-[13px] font-medium">
                        {uploadedFileName ? (
                          <>
                            <span className="text-[#171717]">{uploadedFileName}</span>{' '}uploaded
                          </>
                        ) : (
                          <>Drag & drop a video or <span className="text-[#171717] underline">browse</span></>
                        )}
                      </span>
                      <span className="text-[11px]">Max 15 seconds, MP4 recommended</span>
                    </>
                  )}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="video/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleFileUpload(file);
                      e.target.value = '';
                    }}
                  />
                </div>
              </div>

              {/* Video preview */}
              {videoUrl && phase !== 'uploading' && (
                <div className="rounded-xl overflow-hidden bg-black">
                  <video
                    src={videoUrl}
                    controls
                    className="w-full max-h-56 object-contain"
                    preload="metadata"
                  />
                </div>
              )}

              {/* Avatar description (optional) */}
              <div>
                <p className="text-[13px] font-medium text-[#6B7280] mb-1.5">
                  Avatar Description <span className="text-[#9CA3AF] font-normal">(optional)</span>
                </p>
                <textarea
                  value={avatarDescription}
                  onChange={(e) => setAvatarDescription(e.target.value)}
                  disabled={isProcessing}
                  placeholder="e.g. A young woman with brown hair and blue eyes, wearing a white t-shirt..."
                  rows={3}
                  className="w-full px-5 py-4 bg-[#F9FAFB] border border-[rgba(34,42,53,0.06)] rounded-xl text-[15px] text-[#171717] placeholder:text-[#C0C0C0] focus:outline-none focus:border-[#C15F3C] focus:ring-[#C15F3C]/20 focus:bg-white transition-all resize-none leading-relaxed disabled:opacity-50"
                />
                <p className="text-[11px] text-[#9CA3AF] mt-1">
                  If provided, replaces the original person with this character description
                </p>
              </div>

              {/* Inline error (step 1) */}
              {error && (
                <div className="flex items-start gap-2 px-4 py-3 bg-red-50 border border-red-200 rounded-xl">
                  <X className="w-4 h-4 text-red-500 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-[13px] text-red-700">{error}</p>
                    <button
                      onClick={() => { setError(null); setPhase('idle'); }}
                      className="text-[11px] text-red-500 hover:text-red-700 underline mt-1"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Step 2: Processing / Result */}
          {step === 2 && (
            <div>
              {/* Analyzing state */}
              {phase === 'analyzing' && (
                <div className="py-16 flex flex-col items-center justify-center gap-4">
                  <div className="w-16 h-16 rounded-full border-2 border-[rgba(34,42,53,0.06)] border-t-[#C15F3C] animate-spin" />
                  <div className="text-center">
                    <p className="text-[15px] font-medium text-[#171717]">Analyzing video with GPT-4o...</p>
                    <p className="text-[13px] text-[#9CA3AF] mt-1">Extracting the core visual prompt from your source video</p>
                  </div>
                </div>
              )}

              {/* Generating state */}
              {phase === 'generating' && (
                <div className="py-16 flex flex-col items-center justify-center gap-4">
                  <div className="w-16 h-16 rounded-full border-2 border-[rgba(34,42,53,0.06)] border-t-[#C15F3C] animate-spin" />
                  <div className="text-center">
                    <p className="text-[15px] font-medium text-[#171717]">Generating video...</p>
                    <p className="text-[13px] text-[#9CA3AF] mt-1">This may take a few minutes. You can leave this page open.</p>
                    {taskId && (
                      <p className="text-[11px] text-[#9CA3AF] font-mono mt-1">
                        Task: {taskId.slice(0, 12)}...
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* Completed: video result */}
              {phase === 'completed' && resultVideoUrl && (
                <div className="space-y-4">
                  <div className="relative rounded-xl overflow-hidden bg-black">
                    <video
                      src={resultVideoUrl}
                      controls
                      autoPlay
                      className="w-full max-h-96 object-contain"
                    />
                  </div>
                  <PostGenActions
                    type="video"
                    outputUrl={resultVideoUrl}
                    generationId={taskId}
                    onRegenerate={() => {
                      setPhase('idle');
                      setResultVideoUrl(null);
                      setTaskId(null);
                    }}
                  />

                  {/* Prompt used */}
                  {(editedPrompt || remakePrompt) && (
                    <div>
                      <p className="text-[11px] font-medium text-[#6B7280] mb-1.5">
                        Prompt Used
                      </p>
                      <p className="text-[12px] text-[#9CA3AF] bg-[#F9FAFB] rounded-xl p-3 leading-relaxed">
                        {editedPrompt || remakePrompt}
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* Failed state */}
              {phase === 'failed' && error && (
                <div className="py-12 flex flex-col items-center justify-center gap-3">
                  <div className="flex items-start gap-2 px-4 py-3 bg-red-50 border border-red-200 rounded-xl max-w-md">
                    <X className="w-4 h-4 text-red-500 mt-0.5 shrink-0" />
                    <div>
                      <p className="text-[13px] text-red-700">{error}</p>
                      <button
                        onClick={() => { setError(null); setPhase('idle'); setStep(1); }}
                        className="text-[11px] text-red-500 hover:text-red-700 underline mt-1"
                      >
                        Go back
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Collapsible prompt section (when analysis exists) */}
              {remakePrompt && (phase === 'generating' || phase === 'completed') && (
                <div className="mt-4 border border-[rgba(34,42,53,0.06)] rounded-xl overflow-hidden">
                  <button
                    onClick={() => setAnalysisExpanded(!analysisExpanded)}
                    className="w-full flex items-center justify-between px-4 py-3 hover:bg-[#F9FAFB]/50 transition-colors"
                  >
                    <div className="flex items-center gap-2">
                      <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                      <span className="text-[13px] font-medium text-[#171717]">
                        Extracted Prompt
                      </span>
                    </div>
                    {analysisExpanded ? (
                      <ChevronUp className="w-3.5 h-3.5 text-[#9CA3AF]" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5 text-[#9CA3AF]" />
                    )}
                  </button>

                  {analysisExpanded && (
                    <div className="px-4 pb-4 space-y-3">
                      {/* Raw analysis */}
                      {analysis && (
                        <div>
                          <p className="text-[11px] font-medium text-[#6B7280] mb-1.5">
                            Video Analysis
                          </p>
                          <div className="bg-[#171717] rounded-lg p-3 max-h-40 overflow-y-auto">
                            <pre className="text-[11px] text-gray-300 whitespace-pre-wrap font-mono leading-relaxed">
                              {analysis}
                            </pre>
                          </div>
                        </div>
                      )}

                      {/* Remake prompt */}
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <p className="text-[11px] font-medium text-[#6B7280]">
                            Prompt
                          </p>
                          <button
                            onClick={handleCopyPrompt}
                            className="flex items-center gap-1 text-[11px] text-[#9CA3AF] hover:text-[#6B7280] transition-colors"
                          >
                            {copied ? (
                              <><Check className="w-3 h-3" /> Copied</>
                            ) : (
                              <><Copy className="w-3 h-3" /> Copy</>
                            )}
                          </button>
                        </div>

                        {showPromptEditor ? (
                          <textarea
                            value={editedPrompt ?? ''}
                            onChange={(e) => setEditedPrompt(e.target.value)}
                            rows={6}
                            className="w-full px-3 py-2.5 bg-[#F9FAFB] border border-[rgba(34,42,53,0.06)] rounded-lg text-[13px] text-[#171717] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[rgba(34,42,53,0.12)] focus:bg-white transition-all resize-none font-mono"
                          />
                        ) : (
                          <div className="bg-[#171717] rounded-lg p-3 max-h-40 overflow-y-auto">
                            <pre className="text-[11px] text-gray-300 whitespace-pre-wrap font-mono leading-relaxed">
                              {remakePrompt}
                            </pre>
                          </div>
                        )}

                        {/* Edit / Regenerate actions */}
                        <div className="flex gap-2 mt-2">
                          <button
                            onClick={() => setShowPromptEditor(!showPromptEditor)}
                            className="text-[11px] text-[#6B7280] hover:text-[#171717] transition-colors underline"
                          >
                            {showPromptEditor ? 'Cancel Edit' : 'Edit Prompt'}
                          </button>
                          {showPromptEditor && editedPrompt !== remakePrompt && (
                            <button
                              onClick={handleRegenerate}
                              disabled={phase === 'generating'}
                              className="flex items-center gap-1 text-[11px] text-amber-600 hover:text-amber-700 transition-colors underline disabled:opacity-50"
                            >
                              <RefreshCw className="w-3 h-3" />
                              Regenerate with Edits
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* ── Bottom Toolbar ──────────────────────────────────────── */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between px-4 md:px-7 py-4 bg-[#F9FAFB]/50 border-t border-[rgba(34,42,53,0.06)] rounded-b-2xl">
          {/* Left side */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full sm:w-auto">
            {step === 1 && (
              <>
                <BrandModelSelect
                  value={selectedModel}
                  onChange={setSelectedModel}
                  models={REMAKE_MODELS.map(m => ({ id: m.value, label: m.label, brand: m.brand || 'veo' }))}
                  disabled={isProcessing}
                  className="w-full sm:w-[200px]"
                />
                <CustomSelect
                  value={String(duration)}
                  onChange={(v) => setDuration(Number(v))}
                  options={REMAKE_DURATIONS.map(d => ({ value: String(d.value), label: d.label }))}
                  disabled={isProcessing}
                  className="w-full sm:w-[120px]"
                />
                <CustomSelect
                  value={aspectRatio}
                  onChange={setAspectRatio}
                  options={ASPECT_RATIOS.map(ar => ({ value: ar.value, label: ar.value }))}
                  disabled={isProcessing}
                  className="w-full sm:w-[110px]"
                />
              </>
            )}
            {step === 2 && phase === 'analyzing' && (
              <div className="text-[13px] text-[#9CA3AF]">
                Analyzing video...
              </div>
            )}
            {step === 2 && phase === 'generating' && (
              <div className="text-[13px] text-[#9CA3AF]">
                Generating video...
              </div>
            )}
            {step === 2 && phase === 'completed' && resultVideoUrl && (
              <div className="flex items-center gap-2">
                <a href={resultVideoUrl} download="remade-video.mp4" target="_blank" rel="noopener noreferrer">
                  <button className="px-3 py-1.5 text-[13px] text-[#6B7280] border border-[rgba(34,42,53,0.06)] rounded-lg flex items-center gap-1.5 hover:border-[rgba(34,42,53,0.12)] transition-all">
                    <Download className="h-3.5 w-3.5" />
                    Download
                  </button>
                </a>
                <button
                  onClick={clearSource}
                  className="px-3 py-1.5 text-[13px] text-[#6B7280] hover:text-[#171717] flex items-center gap-1.5 transition-colors"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Remake Again
                </button>
              </div>
            )}
          </div>

          {/* Right side: primary action */}
          <div>
            {step === 1 && (
              <button
                onClick={() => handleRemake()}
                disabled={!videoUrl || isProcessing}
                className="w-10 h-10 flex items-center justify-center bg-[#171717] text-white rounded-full hover:bg-[#2A2A2A] transition-all disabled:opacity-40 disabled:cursor-not-allowed flex-shrink-0"
              >
                {isProcessing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <RefreshCw className="h-4 w-4" />
                )}
              </button>
            )}
            {step === 2 && phase === 'generating' && remakePrompt && (
              <button
                onClick={() => { setAnalysisExpanded(true); setShowPromptEditor(true); }}
                className="px-3 py-1.5 text-[13px] text-[#6B7280] border border-[rgba(34,42,53,0.06)] rounded-lg flex items-center gap-1.5 hover:border-[rgba(34,42,53,0.12)] transition-all"
              >
                Edit Prompt
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
