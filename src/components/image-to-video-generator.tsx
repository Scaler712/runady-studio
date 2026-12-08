'use client';

import { useState, useRef, useEffect } from 'react';
import {
  Upload, X, Loader2, Download, RefreshCw, Sparkles,
  ArrowLeft, Info, ChevronDown, Plus, ArrowUp,
} from 'lucide-react';
import { toast } from 'sonner';
import { BrandModelSelect } from '@/components/ui/brand-model-select';
import { PostGenActions } from '@/components/post-gen-actions';
import { useAuth } from "@/hooks/useAuth";
import { useWorkspace } from "@/context/workspace-context";
import { createGeneration } from '@/lib/supabase/generations';

interface ImageToVideoGeneratorProps {
  onVideoGenerated?: (videoUrl: string) => void;
}

const ANIMATION_STYLES = [
  { id: 'subtle', name: 'Subtle Motion', description: 'Gentle movement, breathing effect' },
  { id: 'dynamic', name: 'Dynamic', description: 'More pronounced movement and energy' },
  { id: 'cinematic', name: 'Cinematic', description: 'Camera movement, zoom, pan' },
  { id: 'product-spin', name: 'Product Spin', description: 'Rotate product 360 degrees' },
  { id: 'zoom-in', name: 'Zoom In', description: 'Slow zoom into the subject' },
  { id: 'parallax', name: 'Parallax', description: '3D depth effect, layers moving' },
];

const VIDEO_MODELS = [
  { id: 'kling-1.6-pro', name: 'Kling 1.6 Pro', description: 'Best for image-to-video', icon: '🎬' },
  { id: 'wan-i2v', name: 'Wan Image-to-Video', description: 'Good quality, fast', icon: '🌊' },
  { id: 'runway-gen3', name: 'Runway Gen-3', description: 'High quality motion', icon: '✨' },
];

const DURATIONS = [
  { value: '5', label: '5 seconds' },
  { value: '10', label: '10 seconds' },
  { value: '15', label: '15 seconds' },
];

const ASPECT_RATIOS = [
  { value: '9:16', label: '9:16 Portrait' },
  { value: '16:9', label: '16:9 Landscape' },
  { value: '1:1', label: '1:1 Square' },
];

// ── CustomSelect (matches Smart Ads pattern) ──────────────────────────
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

// ── Main Component ────────────────────────────────────────────────────
export function ImageToVideoGenerator({ onVideoGenerated }: ImageToVideoGeneratorProps) {
  const { user } = useAuth();
  const { workspaceId } = useWorkspace();

  // Form state
  const [uploadedImage, setUploadedImage] = useState<string | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [prompt, setPrompt] = useState('');
  const [animationStyle, setAnimationStyle] = useState('subtle');
  const [selectedModel, setSelectedModel] = useState('kling-1.6-pro');
  const [duration, setDuration] = useState('5');
  const [aspectRatio, setAspectRatio] = useState('9:16');

  // Generation state
  const [step, setStep] = useState<1 | 2>(1);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isPolling, setIsPolling] = useState(false);
  const [generatedVideoUrl, setGeneratedVideoUrl] = useState<string | null>(null);
  const [taskId, setTaskId] = useState<string | null>(null);

  // Library save state
  const [savedToLibrary, setSavedToLibrary] = useState(false);

  // UI state
  const [showInfoTooltip, setShowInfoTooltip] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Save to library when generation completes
  useEffect(() => {
    if (savedToLibrary || !generatedVideoUrl || !user) return;
    const motionPrompt = ANIMATION_STYLES.find(s => s.id === animationStyle)?.name || animationStyle;
    const fullPrompt = prompt.trim() ? `${prompt}. ${motionPrompt}` : motionPrompt;
    createGeneration({
      user_id: user.id,
      workspace_id: workspaceId || undefined,
      type: 'video',
      prompt: fullPrompt,
      model: selectedModel,
      status: 'completed',
      output_url: generatedVideoUrl,
      config: { source: 'image-to-video', animationStyle, duration, aspectRatio },
    }).then(gen => { if (gen) setSavedToLibrary(true); });
  }, [generatedVideoUrl, user, savedToLibrary]);
  // eslint-disable-next-line -- intentionally omitting prompt/animationStyle/selectedModel/duration/aspectRatio from deps (captured at save time)

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 10 * 1024 * 1024) {
        toast.error('Image must be under 10MB');
        return;
      }
      setImageFile(file);
      const reader = new FileReader();
      reader.onload = (ev) => {
        setUploadedImage(ev.target?.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const removeImage = () => {
    setUploadedImage(null);
    setImageFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const generateMotionPrompt = () => {
    switch (animationStyle) {
      case 'subtle':
        return 'Subtle gentle motion, slight breathing movement, ambient atmosphere comes alive, soft natural sway';
      case 'dynamic':
        return 'Dynamic energetic motion, elements move with purpose, engaging movement throughout';
      case 'cinematic':
        return 'Cinematic camera movement, slow dolly or pan, professional film quality motion';
      case 'product-spin':
        return 'Smooth 360-degree rotation, product slowly spins to reveal all angles, turntable effect';
      case 'zoom-in':
        return 'Slow cinematic zoom into the subject, dramatic reveal, focus intensifies';
      case 'parallax':
        return '3D parallax depth effect, foreground and background move at different speeds, immersive depth';
      default:
        return '';
    }
  };

  const handleGenerate = async () => {
    if (!uploadedImage) {
      toast.error('Please upload an image first');
      return;
    }

    setIsGenerating(true);
    setGeneratedVideoUrl(null);
    setStep(2);

    try {
      const motionPrompt = generateMotionPrompt();
      const fullPrompt = prompt.trim()
        ? `${prompt}. ${motionPrompt}`
        : motionPrompt;

      const response = await fetch('/api/image-to-video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: uploadedImage,
          prompt: fullPrompt,
          duration: Number(duration),
          aspectRatio,
          model: selectedModel,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to start generation');
      }

      setTaskId(data.taskId);
      toast.success('Video generation started!');
      pollForCompletion(data.taskId);
    } catch (error) {
      console.error('Generation error:', error);
      toast.error(error instanceof Error ? error.message : 'Failed to generate video');
      setIsGenerating(false);
    }
  };

  const pollForCompletion = async (id: string) => {
    setIsPolling(true);
    const maxAttempts = 120;
    let attempts = 0;

    const poll = async () => {
      if (attempts >= maxAttempts) {
        toast.error('Generation timed out');
        setIsGenerating(false);
        setIsPolling(false);
        return;
      }

      try {
        const response = await fetch(`/api/image-to-video?taskId=${id}`);
        const data = await response.json();

        if (data.status === 'success' || data.status === 'completed') {
          setGeneratedVideoUrl(data.videoUrl);
          onVideoGenerated?.(data.videoUrl);
          toast.success('Video generated!');
          setIsGenerating(false);
          setIsPolling(false);
          return;
        }

        if (data.status === 'failed' || data.status === 'fail') {
          toast.error(data.error || 'Generation failed');
          setIsGenerating(false);
          setIsPolling(false);
          return;
        }

        attempts++;
        setTimeout(poll, 5000);
      } catch (error) {
        console.error('Polling error:', error);
        attempts++;
        setTimeout(poll, 5000);
      }
    };

    poll();
  };

  const reset = () => {
    setUploadedImage(null);
    setImageFile(null);
    setPrompt('');
    setGeneratedVideoUrl(null);
    setTaskId(null);
    setIsGenerating(false);
    setIsPolling(false);
    setSavedToLibrary(false);
    setStep(1);
  };

  return (
    <div className="w-full">
      <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)]">

        {/* ── Body ───────────────────────────────────────────────── */}
        <div className="px-5 md:px-7 py-5">

          {/* Step 1: Setup */}
          {step === 1 && (
            <div>
              {/* Image Upload (compact Start Frame style) */}
              <div className="mb-4">
                <p className="text-[12px] font-medium text-[#9CA3AF] mb-2.5">Source Image</p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                />
                {uploadedImage ? (
                  <div className="relative w-[80px] h-[100px] rounded-xl overflow-hidden bg-[#F3F4F6] group">
                    <img src={uploadedImage} alt="Uploaded" loading="lazy" className="w-full h-full object-cover" />
                    <button
                      onClick={removeImage}
                      className="absolute top-1 right-1 w-5 h-5 bg-black/50 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <X className="h-3 w-3 text-white" />
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="w-[80px] h-[100px] rounded-xl border-2 border-dashed border-[#D1D5DB] flex items-center justify-center hover:border-[#9CA3AF] transition-colors cursor-pointer bg-transparent"
                  >
                    <Plus className="h-5 w-5 text-[#D1D5DB]" />
                  </button>
                )}
              </div>

              {/* Motion Description */}
              <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Describe any additional motion or effects you want..."
                rows={4}
                className="w-full text-[15px] text-[#171717] placeholder:text-[#D1D5DB] outline-none resize-none bg-transparent leading-relaxed"
                autoFocus
              />

              {/* Animation Style Pills */}
              <div className="mt-4">
                <p className="text-[12px] font-medium text-[#9CA3AF] mb-2">Animation Style</p>
                <div className="flex flex-wrap gap-2">
                  {ANIMATION_STYLES.map((style) => (
                    <button
                      key={style.id}
                      onClick={() => setAnimationStyle(style.id)}
                      className={`px-3.5 py-1.5 rounded-full text-[13px] border transition-all ${
                        animationStyle === style.id
                          ? 'border-[#171717] bg-[#171717] text-white'
                          : 'border-[rgba(34,42,53,0.06)] text-[#6B7280] hover:border-[rgba(34,42,53,0.12)] hover:text-[#171717]'
                      }`}
                    >
                      {style.name}
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-[#9CA3AF] mt-1.5">
                  {ANIMATION_STYLES.find(s => s.id === animationStyle)?.description}
                </p>
              </div>
            </div>
          )}

          {/* Step 2: Generating / Result */}
          {step === 2 && (
            <div>
              {/* Generating state */}
              {isGenerating && !generatedVideoUrl && (
                <div className="py-16 flex flex-col items-center justify-center gap-4">
                  <div className="w-16 h-16 rounded-full border-2 border-[rgba(34,42,53,0.06)] border-t-[#C15F3C] animate-spin" />
                  <div className="text-center">
                    <p className="text-[15px] font-medium text-[#171717]">Generating your video...</p>
                    <p className="text-[13px] text-[#9CA3AF] mt-1">This usually takes 1-3 minutes</p>
                  </div>
                </div>
              )}

              {/* Video result */}
              {generatedVideoUrl && (
                <div className="space-y-4">
                  <div className="relative rounded-xl overflow-hidden bg-black">
                    <video
                      src={generatedVideoUrl}
                      controls
                      autoPlay
                      loop
                      className="w-full"
                    />
                  </div>
                  <PostGenActions
                    type="video"
                    outputUrl={generatedVideoUrl}
                    generationId={taskId}
                    onRegenerate={() => {
                      setGeneratedVideoUrl(null);
                      setTaskId(null);
                    }}
                  />
                </div>
              )}
            </div>
          )}
        </div>

        {/* ── Bottom Toolbar ──────────────────────────────────────── */}
        <div className="px-5 md:px-7 py-3 bg-[#F9FAFB]/50 border-t border-[rgba(34,42,53,0.06)] rounded-b-2xl flex items-center justify-between gap-3">
          {step === 1 ? (
            <>
              <div className="flex items-center gap-3">
                <BrandModelSelect
                  value={selectedModel}
                  onChange={setSelectedModel}
                  models={VIDEO_MODELS.map(m => ({
                    id: m.id,
                    label: m.name,
                    brand: m.id.startsWith('kling') ? 'kling' : m.id.startsWith('wan') ? 'kling' : 'runway',
                  }))}
                  className="w-[200px]"
                />
                <CustomSelect
                  value={duration}
                  onChange={setDuration}
                  options={DURATIONS}
                  className="w-[120px]"
                />
                <CustomSelect
                  value={aspectRatio}
                  onChange={setAspectRatio}
                  options={ASPECT_RATIOS}
                  className="w-[130px]"
                />
              </div>
              <button
                onClick={handleGenerate}
                disabled={isGenerating || !uploadedImage}
                className="w-10 h-10 flex items-center justify-center bg-[#171717] text-white rounded-full hover:bg-[#2A2A2A] transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex-shrink-0"
              >
                {isGenerating ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ArrowUp className="h-4 w-4" />
                )}
              </button>
            </>
          ) : (
            <>
              <div className="flex items-center gap-2">
                {isGenerating && !generatedVideoUrl && (
                  <span className="text-[13px] text-[#9CA3AF]">
                    {isPolling ? 'Generating video...' : 'Starting generation...'}
                  </span>
                )}
                {generatedVideoUrl && (
                  <>
                    <a href={generatedVideoUrl} download="animated-video.mp4">
                      <button className="flex items-center gap-1.5 px-3 py-2 border border-[rgba(34,42,53,0.06)] rounded-lg text-[13px] text-[#6B7280] hover:border-[rgba(34,42,53,0.12)] hover:text-[#171717] transition-colors">
                        <Download className="h-3.5 w-3.5" />
                        Download
                      </button>
                    </a>
                    <button
                      onClick={reset}
                      className="flex items-center gap-1.5 px-3 py-2 border border-[rgba(34,42,53,0.06)] rounded-lg text-[13px] text-[#6B7280] hover:border-[rgba(34,42,53,0.12)] hover:text-[#171717] transition-colors"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      New Video
                    </button>
                  </>
                )}
              </div>
              <div />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
