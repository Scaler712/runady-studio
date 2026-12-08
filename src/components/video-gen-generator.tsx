'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import {
  Play,
  Loader2,
  Check,
  Download,
  Copy,
  Sparkles,
  Video,
  Volume2,
  VolumeX,
  ExternalLink,
  X,
  Image as ImageIcon,
  Zap,
  Crown,
  ChevronDown,
  Film,
  Wand2,
  ImagePlus,
  Lightbulb,
  ArrowRight,
  Plus,
  ArrowUp,
  Settings,
} from 'lucide-react';
import { VIDEO_MODELS, type VideoModel, type ApiEndpoint } from '@/lib/kie-ai';
import { BrandModelSelect, providerToBrand } from '@/components/ui/brand-model-select';
import { MissingKeysBanner } from '@/components/missing-keys-banner';
import { PostGenActions } from '@/components/post-gen-actions';

// ─── Types ────────────────────────────────────────────────────
interface VideoGenGeneratorProps {
  initialPrompt?: string;
}

type GenerationState = 'idle' | 'generating' | 'polling' | 'success' | 'error';

interface GenerationResult {
  taskId: string;
  modelId: string;
  modelName: string;
  apiEndpoint: ApiEndpoint;
  videoUrl?: string;
  error?: string;
}

// ─── Provider Logos ────────────────────────────────────────────
const PROVIDER_LOGOS: Record<string, string> = {
  Google: 'https://cdn-b.saashub.com/images/app/service_logos/292/t4ykfd4iiqxu/large.png?1747831216',
  Kuaishou: 'https://raw.githubusercontent.com/lobehub/lobe-icons/refs/heads/master/packages/static-png/dark/kling-color.png',
  Runway: 'https://uxwing.com/wp-content/themes/uxwing/download/brands-and-social-media/runway-ai-icon.png',
  xAI: 'https://uxwing.com/wp-content/themes/uxwing/download/brands-and-social-media/grok-ai-icon.png',
  MiniMax: 'https://registry.npmmirror.com/@lobehub/icons-static-png/latest/files/dark/hailuo-color.png',
  Bytedance: 'https://seedance1.org/wp-content/uploads/2025/06/cropped-Seedance-1.0.png',
};

function ProviderLogo({ provider, size = 16, className = '' }: { provider: string; size?: number; className?: string }) {
  const logoUrl = PROVIDER_LOGOS[provider];
  if (!logoUrl) return <Video className={`text-[#9CA3AF] ${className}`} style={{ width: size, height: size }} />;
  return <img src={logoUrl} alt={provider} width={size} height={size} loading="lazy" className={`object-contain ${className}`} />;
}

// ─── Provider Config ────────────────────────────────────────────
const PROVIDERS = [
  { id: 'all', name: 'All Models' },
  { id: 'Google', name: 'Veo' },
  { id: 'Kuaishou', name: 'Kling' },
  { id: 'Runway', name: 'Runway' },
  { id: 'MiniMax', name: 'Hailuo' },
  { id: 'Bytedance', name: 'Seedance' },
  { id: 'xAI', name: 'Grok' },
] as const;

// Filter out backwards-compat duplicate model
const ALL_MODELS = VIDEO_MODELS.filter(m => m.id !== 'veo-3-pro');

// ─── Model Tips & Templates ────────────────────────────────────
const MODEL_TIPS: Record<string, { tip: string; templates: { label: string; prompt: string }[] }> = {
  'veo-3-quality': {
    tip: 'Veo 3.1 excels at cinematic shots with natural camera movement. Include specific camera directions like "dolly in", "tracking shot", or "slow pan".',
    templates: [
      {
        label: 'Cinematic Product',
        prompt: 'Cinematic close-up dolly shot of a luxury product on a marble surface, warm golden hour lighting streaming through venetian blinds, shallow depth of field, anamorphic lens flare, 4K film grain',
      },
      {
        label: 'Urban Lifestyle',
        prompt: 'Tracking shot following a stylish person walking through a neon-lit Tokyo street at night, reflections on wet pavement, atmospheric fog, cinema verité style',
      },
    ],
  },
  'veo-3-fast': {
    tip: 'Use Veo 3.1 Fast for quick iterations. Same quality engine as Quality mode but optimized for speed.',
    templates: [
      {
        label: 'Quick Product Demo',
        prompt: 'Clean product reveal shot, white studio background, item rotating slowly on turntable, soft diffused lighting, professional commercial style',
      },
    ],
  },
  'kling-3-standard': {
    tip: 'Kling 3.0 supports multi-shot mode for scene transitions. Enable "Multi-Shot" for AI-generated scene cuts. Add reference images for style consistency.',
    templates: [
      {
        label: 'Multi-Scene Ad',
        prompt: 'Scene 1: Close-up of hands holding product. Scene 2: Person smiling while using it. Scene 3: Wide shot of the product on a clean desk. Natural lighting, warm color grading.',
      },
      {
        label: 'Action Sequence',
        prompt: 'Dynamic tracking shot of an athlete running through a mountain trail at sunrise, dust particles in the air, slow-motion moments, epic cinematic color grading',
      },
    ],
  },
  'kling-3-pro': {
    tip: 'Kling 3.0 Pro offers the highest quality output. Use Pro mode for commercial-grade results. Combine with reference images for brand consistency.',
    templates: [
      {
        label: 'Premium Commercial',
        prompt: 'Ultra-high-quality commercial shot: luxury product floating in mid-air surrounded by water droplets, frozen in time, studio lighting with rim light, hyper-realistic 4K',
      },
    ],
  },
  'kling-image-to-video': {
    tip: 'Upload a character or product image to animate. Works best with clear subjects against simple backgrounds. Add a negative prompt to avoid unwanted elements.',
    templates: [
      {
        label: 'Character Animation',
        prompt: 'The person in the image turns to face the camera and smiles warmly, gentle hair movement from a light breeze, natural head tilt and eye contact',
      },
      {
        label: 'Product Animation',
        prompt: 'The product slowly rotates 360 degrees, revealing all sides, soft studio lighting, clean white background, professional commercial style',
      },
    ],
  },
  'runway-gen4': {
    tip: 'Runway Gen 4 excels at photorealistic and artistic styles. Upload a reference image for image-to-video generation. Supports wide aspect ratios like 4:3.',
    templates: [
      {
        label: 'Artistic Style',
        prompt: 'A dreamlike scene transitioning from day to night, colors shifting from warm amber to cool blue, particles of light floating through the air, painterly quality',
      },
    ],
  },
  'runway-aleph': {
    tip: 'Aleph is for video-to-video editing. Best for restyling existing footage, adding/removing elements, or changing the mood of a video clip.',
    templates: [
      {
        label: 'Restyle Video',
        prompt: 'Transform this video into a Studio Ghibli anime style with hand-painted textures, warm pastel colors, and dreamy atmospheric effects',
      },
    ],
  },
  'hailuo-02-pro': {
    tip: 'Hailuo has a built-in prompt optimizer — keep it enabled for best results. It enhances your prompt automatically for cinematic quality.',
    templates: [
      {
        label: 'Social Media Ad',
        prompt: 'Eye-catching social media video: product placed on a colorful gradient background that shifts and flows, text-ready composition with space for overlays, trendy aesthetic',
      },
    ],
  },
  'seedance-pro': {
    tip: 'Seedance supports audio generation and fixed lens mode. Enable "Generate Audio" for ambient sound effects. Use "Fixed Lens" for stable tripod-style shots.',
    templates: [
      {
        label: 'Audio + Video',
        prompt: 'A cozy café scene: coffee being poured into a ceramic cup, steam rising gently, ambient café sounds, soft morning light through the window, ASMR quality audio',
      },
      {
        label: 'Fixed Camera',
        prompt: 'Fixed tripod shot of a busy street intersection in a European city, people and vehicles moving naturally, time-lapse feel with normal speed, architectural details',
      },
    ],
  },
  'grok-imagine': {
    tip: 'Grok Imagine produces unique stylistic videos. Works well with creative and abstract prompts. Supports up to 1080p resolution.',
    templates: [
      {
        label: 'Abstract Creative',
        prompt: 'Abstract fluid motion: swirling galaxies of color transitioning between cosmic purple and electric blue, organic shapes morphing and flowing, mesmerizing loop',
      },
    ],
  },
};

// Default tips for models without specific ones
const DEFAULT_TIPS = {
  tip: 'Describe your scene in detail including camera movement, lighting, and mood for best results.',
  templates: [
    {
      label: 'General Product Shot',
      prompt: 'Professional product showcase: item centered in frame, rotating slowly, clean studio background with soft gradient, premium lighting setup with key light and fill light',
    },
  ],
};

// ─── Quality Badge ─────────────────────────────────────────────
function QualityBadge({ quality }: { quality: string }) {
  if (quality === 'Premium') return (
    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[9px] font-semibold rounded-full bg-amber-50 text-amber-700 border border-amber-200">
      <Crown className="h-2.5 w-2.5" />
      Pro
    </span>
  );
  if (quality === 'Standard') return (
    <span className="px-1.5 py-0.5 text-[9px] font-semibold rounded-full bg-gray-50 text-gray-500 border border-gray-200">
      Lite
    </span>
  );
  return null;
}

// ─── Image Upload Zone ─────────────────────────────────────────
function ImageUploadZone({
  images,
  onChange,
  maxImages = 2,
  label = 'Reference Image',
  hint = 'Upload an image to guide the generation',
}: {
  images: string[];
  onChange: (images: string[]) => void;
  maxImages?: number;
  label?: string;
  hint?: string;
}) {
  const [isDragging, setIsDragging] = useState(false);

  const handleFile = useCallback(
    (file: File) => {
      if (!file.type.startsWith('image/') || images.length >= maxImages) return;
      const reader = new FileReader();
      reader.onload = (e) => {
        const result = e.target?.result as string;
        onChange([...images, result]);
      };
      reader.readAsDataURL(file);
    },
    [images, onChange, maxImages]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      const files = Array.from(e.dataTransfer.files);
      files.slice(0, maxImages - images.length).forEach(handleFile);
    },
    [handleFile, images.length, maxImages]
  );

  const handleDragOver = useCallback((e: React.DragEvent) => { e.preventDefault(); setIsDragging(true); }, []);
  const handleDragLeave = useCallback((e: React.DragEvent) => { e.preventDefault(); setIsDragging(false); }, []);

  const handleInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = Array.from(e.target.files || []);
      files.slice(0, maxImages - images.length).forEach(handleFile);
    },
    [handleFile, images.length, maxImages]
  );

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label className="text-[11px] font-semibold text-[#9CA3AF] uppercase tracking-wide">{label}</label>
        {images.length > 0 && (
          <button onClick={() => onChange([])} className="text-[11px] text-red-400 hover:text-red-600 transition-colors">
            Clear all
          </button>
        )}
      </div>

      {/* Uploaded images */}
      {images.length > 0 && (
        <div className="flex gap-2">
          {images.map((img, i) => (
            <div key={i} className="relative group w-20 h-20 rounded-xl overflow-hidden border border-[rgba(34,42,53,0.06)]">
              <img src={img} alt="" loading="lazy" className="w-full h-full object-cover" />
              <button
                onClick={() => onChange(images.filter((_, idx) => idx !== i))}
                className="absolute inset-0 flex items-center justify-center bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <X className="h-4 w-4 text-white" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Upload zone */}
      {images.length < maxImages && (
        <div
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
        >
          <label
            className={`flex items-center gap-3 w-full px-4 py-3 rounded-xl border-2 border-dashed cursor-pointer transition-all ${
              isDragging
                ? 'border-[#171717] bg-[#F9FAFB]'
                : 'border-[rgba(34,42,53,0.06)] hover:border-[rgba(34,42,53,0.12)] hover:bg-[#F9FAFB]'
            }`}
          >
            <div className="w-8 h-8 rounded-lg bg-[#F3F4F6] flex items-center justify-center flex-shrink-0">
              <ImagePlus className="h-4 w-4 text-[#9CA3AF]" />
            </div>
            <div>
              <p className="text-[12px] font-medium text-[#6B7280]">
                {images.length === 0 ? 'Drop image or click to upload' : `Add another (${images.length}/${maxImages})`}
              </p>
              <p className="text-[10px] text-[#D1D5DB]">{hint}</p>
            </div>
            <input type="file" className="hidden" accept="image/png,image/jpeg,image/webp" onChange={handleInputChange} />
          </label>
        </div>
      )}
    </div>
  );
}

// ─── Inline CustomSelect ─────────────────────────────────────────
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

// ─── Main Component ─────────────────────────────────────────────
export function VideoGenGenerator({ initialPrompt = '' }: VideoGenGeneratorProps) {
  // State
  const [activeProvider, setActiveProvider] = useState('all');
  const [selectedModel, setSelectedModel] = useState<VideoModel>(ALL_MODELS.find(m => m.id === 'veo-3-quality') || ALL_MODELS[0]);
  const [prompt, setPrompt] = useState(initialPrompt);
  const [duration, setDuration] = useState(selectedModel.defaultDuration);
  const [aspectRatio, setAspectRatio] = useState(selectedModel.aspectRatios[0]);
  const [quality, setQuality] = useState<string>('high');
  const [resolution, setResolution] = useState<string>('1080p');
  const [mode, setMode] = useState<'std' | 'pro'>('std');
  const [sound, setSound] = useState(true);
  const [promptOptimizer, setPromptOptimizer] = useState(true);
  const [fixedLens, setFixedLens] = useState(false);
  const [generateAudio, setGenerateAudio] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [referenceImages, setReferenceImages] = useState<string[]>([]);

  // Generation state
  const [genState, setGenState] = useState<GenerationState>('idle');
  const [result, setResult] = useState<GenerationResult | null>(null);
  const [progress, setProgress] = useState(0);
  const [errorMessage, setErrorMessage] = useState('');
  const [copied, setCopied] = useState(false);

  const pollRef = useRef<NodeJS.Timeout | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Get model tips
  const modelTips = MODEL_TIPS[selectedModel.id] || DEFAULT_TIPS;

  // Update defaults when model changes
  useEffect(() => {
    setDuration(selectedModel.defaultDuration);
    setAspectRatio(selectedModel.aspectRatios[0]);
    if (selectedModel.supportsMode && selectedModel.id.includes('pro')) {
      setMode('pro');
    } else {
      setMode('std');
    }
    setSound(selectedModel.supportsSound ?? selectedModel.audioSupported);
    setReferenceImages([]);
  }, [selectedModel]);

  // Cleanup polling on unmount
  useEffect(() => {
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, []);

  // Poll for video status
  const pollStatus = useCallback((taskId: string, apiEndpoint: ApiEndpoint) => {
    if (pollRef.current) clearInterval(pollRef.current);

    pollRef.current = setInterval(async () => {
      try {
        const res = await fetch(`/api/video-status?taskId=${taskId}&apiEndpoint=${apiEndpoint}`);
        const data = await res.json();

        if (data.status === 'success') {
          clearInterval(pollRef.current!);
          pollRef.current = null;
          setProgress(100);
          setResult(prev => prev ? { ...prev, videoUrl: data.videoUrl || data.videoUrls?.[0] } : null);
          setGenState('success');
        } else if (data.status === 'fail') {
          clearInterval(pollRef.current!);
          pollRef.current = null;
          setErrorMessage(data.error || 'Video generation failed');
          setGenState('error');
        } else {
          setProgress(data.progress || Math.min(progress + 2, 95));
        }
      } catch {
        // Network error — keep polling
      }
    }, 5000);
  }, [progress]);

  // Generate
  const handleGenerate = async () => {
    if (!prompt.trim()) return;

    setGenState('generating');
    setProgress(0);
    setErrorMessage('');
    setResult(null);

    try {
      const res = await fetch('/api/video-gen', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: prompt.trim(),
          modelId: selectedModel.id,
          duration,
          aspectRatio,
          quality,
          resolution,
          imageUrls: referenceImages.length > 0 ? referenceImages : undefined,
          mode: selectedModel.supportsMode ? mode : undefined,
          sound: selectedModel.supportsSound ? sound : undefined,
          promptOptimizer: selectedModel.supportsPromptOptimizer ? promptOptimizer : undefined,
          fixedLens: selectedModel.supportsFixedLens ? fixedLens : undefined,
          generateAudio: selectedModel.supportsGenerateAudio ? generateAudio : undefined,
        }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to start generation');
      }

      const genResult: GenerationResult = {
        taskId: data.taskId,
        modelId: data.modelId,
        modelName: data.modelName,
        apiEndpoint: data.apiEndpoint,
      };

      setResult(genResult);
      setGenState('polling');
      setProgress(5);
      pollStatus(data.taskId, data.apiEndpoint);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Generation failed');
      setGenState('error');
    }
  };

  const copyPrompt = () => {
    navigator.clipboard.writeText(prompt);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const useTemplate = (templatePrompt: string) => {
    setPrompt(templatePrompt);
  };

  // Filter models
  const filteredModels = activeProvider === 'all'
    ? ALL_MODELS
    : ALL_MODELS.filter(m => m.provider === activeProvider);

  // Duration options — use explicit steps when available
  const getDurationOptions = () => {
    if (selectedModel.durationSteps?.length) return selectedModel.durationSteps;
    // Fallback: generate sensible steps from min/max
    const options: number[] = [];
    for (let d = selectedModel.minDuration; d <= selectedModel.maxDuration; d++) {
      if (d <= 10 || d % 5 === 0) options.push(d);
    }
    if (!options.includes(selectedModel.maxDuration)) options.push(selectedModel.maxDuration);
    return options;
  };

  const isGenerating = genState === 'generating' || genState === 'polling';

  // Helper: handle compact image upload via hidden input
  const handleFileInput = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file || !file.type.startsWith('image/')) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        const result = ev.target?.result as string;
        setReferenceImages(prev => [...prev.slice(0, (selectedModel.id.includes('veo') ? 1 : 0)), result]);
      };
      reader.readAsDataURL(file);
      e.target.value = '';
    },
    [selectedModel]
  );

  // Build duration options for CustomSelect
  const durationOptions = getDurationOptions().map(d => ({ value: String(d), label: `${d}s` }));

  // Build aspect ratio options for CustomSelect
  const aspectRatioOptions = selectedModel.aspectRatios.map(ar => {
    const displayName = ar === 'portrait' ? '9:16' : ar === 'landscape' ? '16:9' : ar;
    const label = ar === 'portrait' || ar === '9:16' ? '9:16 Vertical' :
      ar === 'landscape' || ar === '16:9' ? '16:9 Horizontal' :
      ar === '1:1' ? '1:1 Square' :
      ar === '4:3' ? '4:3' :
      ar === '3:4' ? '3:4' :
      ar === '21:9' ? '21:9 Ultra-wide' : ar;
    return { value: ar, label };
  });

  // Check if model has any advanced options
  const hasAdvancedOptions = selectedModel.supportsMode || selectedModel.supportsSound || selectedModel.supportsPromptOptimizer || selectedModel.supportsFixedLens || selectedModel.supportsGenerateAudio || selectedModel.supportsResolution;

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <MissingKeysBanner />
      {/* ──── Main Card ──── */}
      <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)]">
        {/* ─ Body ─────────────────────────────────────────────────── */}
        <div className="px-5 md:px-7 py-5">
          {/* Tips & Templates (compact) */}
          <div className="mb-4">
            <div className="flex items-start gap-2 mb-2">
              <Lightbulb className="h-3.5 w-3.5 text-amber-500 mt-0.5 flex-shrink-0" />
              <p className="text-[11px] text-[#9CA3AF] leading-relaxed">{modelTips.tip}</p>
            </div>
            {modelTips.templates.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {modelTips.templates.map((t, i) => (
                  <button
                    key={i}
                    onClick={() => useTemplate(t.prompt)}
                    className="group flex items-center gap-1 px-2.5 py-1 bg-[#F3F4F6] rounded-full text-[11px] font-medium text-[#6B7280] hover:text-[#171717] hover:bg-[#E5E7EB] transition-all"
                  >
                    {t.label}
                    <ArrowRight className="h-2.5 w-2.5 text-[#D1D5DB] group-hover:text-[#9CA3AF] transition-colors" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Reference Image (compact 80x100) — only when model supports it */}
          {selectedModel.supportsImageInput && (
            <div className="mb-4">
              <p className="text-[12px] font-medium text-[#9CA3AF] mb-2.5">
                {selectedModel.category === 'image-to-video' ? 'Source Image' : 'Reference Image'}{' '}
                {selectedModel.category !== 'image-to-video' && <span className="text-[#D1D5DB] font-normal">(Optional)</span>}
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleFileInput}
                className="hidden"
              />
              <div className="flex gap-2">
                {referenceImages.map((img, i) => (
                  <div key={i} className="relative w-[80px] h-[100px] rounded-xl overflow-hidden bg-[#F3F4F6] group">
                    <img src={img} alt="" loading="lazy" className="w-full h-full object-cover" />
                    <button
                      onClick={() => setReferenceImages(referenceImages.filter((_, idx) => idx !== i))}
                      className="absolute top-1 right-1 w-5 h-5 bg-black/50 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <X className="h-3 w-3 text-white" />
                    </button>
                  </div>
                ))}
                {referenceImages.length < (selectedModel.id.includes('veo') ? 2 : 1) && (
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="w-[80px] h-[100px] rounded-xl border-2 border-dashed border-[#D1D5DB] flex items-center justify-center hover:border-[#9CA3AF] transition-colors cursor-pointer bg-transparent"
                  >
                    <Plus className="h-5 w-5 text-[#D1D5DB]" />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Prompt (clean, borderless textarea) */}
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Describe your video scene in detail — include camera angles, lighting, movement, and mood..."
            className="w-full text-[15px] text-[#171717] placeholder:text-[#D1D5DB] outline-none resize-none bg-transparent leading-relaxed min-h-[120px]"
            disabled={isGenerating}
            autoFocus
          />
        </div>

        {/* ─ Advanced Settings Panel (slides open above toolbar) ── */}
        {showAdvanced && (
          <div className="px-5 md:px-7 pb-3 space-y-4 border-t border-[rgba(34,42,53,0.06)] pt-4">
            {/* Duration pills */}
            <div>
              <label className="text-[11px] font-semibold text-[#9CA3AF] uppercase tracking-wide mb-2 block">Duration</label>
              <div className="flex flex-wrap gap-1.5">
                {getDurationOptions().map(d => (
                  <button
                    key={d}
                    onClick={() => setDuration(d)}
                    disabled={isGenerating}
                    className={`px-3 py-1.5 text-[12px] font-medium rounded-lg transition-all ${
                      duration === d
                        ? 'bg-[#171717] text-white'
                        : 'bg-[#F3F4F6] text-[#9CA3AF] hover:text-[#6B7280] hover:bg-[#E5E7EB]'
                    } disabled:opacity-50`}
                  >
                    {d}s
                  </button>
                ))}
              </div>
            </div>

            {/* Aspect ratio pills */}
            <div>
              <label className="text-[11px] font-semibold text-[#9CA3AF] uppercase tracking-wide mb-2 block">Aspect Ratio</label>
              <div className="flex flex-wrap gap-1.5">
                {selectedModel.aspectRatios.map(ar => {
                  const displayName = ar === 'portrait' ? '9:16' : ar === 'landscape' ? '16:9' : ar;
                  return (
                    <button
                      key={ar}
                      onClick={() => setAspectRatio(ar)}
                      disabled={isGenerating}
                      className={`px-3 py-1.5 text-[12px] font-medium rounded-lg transition-all flex items-center gap-1.5 ${
                        aspectRatio === ar
                          ? 'bg-[#171717] text-white'
                          : 'bg-[#F3F4F6] text-[#9CA3AF] hover:text-[#6B7280] hover:bg-[#E5E7EB]'
                      } disabled:opacity-50`}
                    >
                      <span className={`inline-block border ${aspectRatio === ar ? 'border-white/40' : 'border-[rgba(34,42,53,0.12)]'} rounded-sm ${
                        ar === 'portrait' || ar === '9:16' ? 'w-2 h-3' :
                        ar === 'landscape' || ar === '16:9' ? 'w-3 h-2' :
                        ar === '1:1' ? 'w-2.5 h-2.5' :
                        ar === '4:3' || ar === '3:4' ? 'w-2.5 h-2' :
                        ar === '21:9' ? 'w-4 h-1.5' : 'w-3 h-2'
                      }`} />
                      {displayName}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Model-specific advanced options */}

            {/* Resolution */}
            {selectedModel.supportsResolution && (
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-[#9CA3AF]">Resolution</span>
                <div className="flex gap-1.5">
                  {(selectedModel.id === 'grok-imagine' ? ['480p', '720p', '1080p'] : ['720p', '1080p']).map(r => (
                    <button
                      key={r}
                      onClick={() => setResolution(r)}
                      className={`px-2.5 py-1 text-[11px] font-medium rounded-lg transition-all ${
                        resolution === r
                          ? 'bg-[#171717] text-white'
                          : 'bg-[#F3F4F6] text-[#9CA3AF] hover:bg-[#E5E7EB]'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Mode (Kling) */}
            {selectedModel.supportsMode && (
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-[#9CA3AF]">Mode</span>
                <div className="flex gap-1.5">
                  <button
                    onClick={() => setMode('std')}
                    className={`px-2.5 py-1 text-[11px] font-medium rounded-lg transition-all ${
                      mode === 'std' ? 'bg-[#171717] text-white' : 'bg-[#F3F4F6] text-[#9CA3AF] hover:bg-[#E5E7EB]'
                    }`}
                  >
                    Standard
                  </button>
                  <button
                    onClick={() => setMode('pro')}
                    className={`px-2.5 py-1 text-[11px] font-medium rounded-lg transition-all flex items-center gap-1 ${
                      mode === 'pro' ? 'bg-[#171717] text-white' : 'bg-[#F3F4F6] text-[#9CA3AF] hover:bg-[#E5E7EB]'
                    }`}
                  >
                    <Crown className="h-2.5 w-2.5" /> Pro
                  </button>
                </div>
              </div>
            )}

            {/* Sound */}
            {selectedModel.supportsSound && (
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-[#9CA3AF]">Sound</span>
                <button
                  onClick={() => setSound(!sound)}
                  className={`flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium rounded-lg transition-all ${
                    sound ? 'bg-[#171717] text-white' : 'bg-[#F3F4F6] text-[#9CA3AF] hover:bg-[#E5E7EB]'
                  }`}
                >
                  {sound ? <Volume2 className="h-3 w-3" /> : <VolumeX className="h-3 w-3" />}
                  {sound ? 'On' : 'Off'}
                </button>
              </div>
            )}

            {/* Prompt Optimizer */}
            {selectedModel.supportsPromptOptimizer && (
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-medium text-[#9CA3AF]">Prompt Optimizer</span>
                  <p className="text-[10px] text-[#D1D5DB]">AI-enhanced prompt for better results</p>
                </div>
                <button
                  onClick={() => setPromptOptimizer(!promptOptimizer)}
                  className={`flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium rounded-lg transition-all ${
                    promptOptimizer ? 'bg-[#171717] text-white' : 'bg-[#F3F4F6] text-[#9CA3AF] hover:bg-[#E5E7EB]'
                  }`}
                >
                  <Sparkles className="h-3 w-3" />
                  {promptOptimizer ? 'On' : 'Off'}
                </button>
              </div>
            )}

            {/* Fixed Lens */}
            {selectedModel.supportsFixedLens && (
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-medium text-[#9CA3AF]">Fixed Lens</span>
                  <p className="text-[10px] text-[#D1D5DB]">Stable tripod-style shot</p>
                </div>
                <button
                  onClick={() => setFixedLens(!fixedLens)}
                  className={`flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium rounded-lg transition-all ${
                    fixedLens ? 'bg-[#171717] text-white' : 'bg-[#F3F4F6] text-[#9CA3AF] hover:bg-[#E5E7EB]'
                  }`}
                >
                  <Film className="h-3 w-3" />
                  {fixedLens ? 'On' : 'Off'}
                </button>
              </div>
            )}

            {/* Generate Audio */}
            {selectedModel.supportsGenerateAudio && (
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-medium text-[#9CA3AF]">Generate Audio</span>
                  <p className="text-[10px] text-[#D1D5DB]">AI-generated ambient sound</p>
                </div>
                <button
                  onClick={() => setGenerateAudio(!generateAudio)}
                  className={`flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium rounded-lg transition-all ${
                    generateAudio ? 'bg-[#171717] text-white' : 'bg-[#F3F4F6] text-[#9CA3AF] hover:bg-[#E5E7EB]'
                  }`}
                >
                  <Wand2 className="h-3 w-3" />
                  {generateAudio ? 'On' : 'Off'}
                </button>
              </div>
            )}
          </div>
        )}

        {/* ─ Bottom Toolbar ────────────────────────────────────────── */}
        <div className="px-5 md:px-7 py-3 bg-[#F9FAFB]/50 border-t border-[rgba(34,42,53,0.06)] rounded-b-2xl flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 flex-wrap">
            <BrandModelSelect
              value={selectedModel.id}
              onChange={(v) => {
                const m = ALL_MODELS.find(m => m.id === v);
                if (m) setSelectedModel(m);
              }}
              models={ALL_MODELS.map(m => ({
                id: m.id,
                label: m.name,
                brand: providerToBrand(m.provider),
                detail: `${m.resolution} · ${m.minDuration}–${m.maxDuration}s`,
                group: PROVIDERS.find(p => p.id === m.provider)?.name || m.provider,
                badge: m.quality === 'Premium' ? 'Pro' : undefined,
              }))}
              disabled={isGenerating}
              className="w-[200px]"
            />
            <CustomSelect
              label="Duration"
              value={String(duration)}
              options={durationOptions}
              onChange={(v) => setDuration(Number(v))}
            />
            <CustomSelect
              label="Ratio"
              value={aspectRatio}
              options={aspectRatioOptions}
              onChange={setAspectRatio}
            />
            {hasAdvancedOptions && (
              <button
                onClick={() => setShowAdvanced(!showAdvanced)}
                className={`w-8 h-8 flex items-center justify-center rounded-lg transition-colors ${
                  showAdvanced ? 'bg-[#171717] text-white' : 'text-[#9CA3AF] hover:text-[#6B7280] hover:bg-[#F3F4F6]'
                }`}
                title="Advanced settings"
              >
                <Settings className="h-4 w-4" />
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] text-[#D1D5DB] tabular-nums">{prompt.length} / 5,000</span>
            <button
              onClick={handleGenerate}
              disabled={!prompt.trim() || isGenerating}
              className="w-10 h-10 flex items-center justify-center bg-[#171717] text-white rounded-full hover:bg-[#2A2A2A] disabled:opacity-40 disabled:cursor-not-allowed transition-all flex-shrink-0"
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

      {/* ──── Progress (separate card below) ──── */}
      {isGenerating && (
        <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-5">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-[#F3F4F6] flex items-center justify-center">
                <ProviderLogo provider={selectedModel.provider} size={16} />
              </div>
              <div>
                <p className="text-[12px] font-semibold text-[#171717]">
                  {genState === 'generating' ? 'Submitting...' : `Generating with ${result?.modelName || selectedModel.name}`}
                </p>
                <p className="text-[10px] text-[#D1D5DB]">This can take 1–5 minutes</p>
              </div>
            </div>
            <span className="text-[13px] font-bold text-[#171717] tabular-nums">{progress}%</span>
          </div>
          <div className="h-1.5 bg-[#F3F4F6] rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#171717] to-[#6B7280] rounded-full transition-all duration-700"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}

      {/* ──── Error ──── */}
      {genState === 'error' && (
        <div className="bg-red-50 rounded-2xl border border-red-200 p-5">
          <p className="text-[13px] font-medium text-red-800 mb-1">Generation Failed</p>
          <p className="text-[12px] text-red-600">{errorMessage}</p>
          <button
            onClick={() => { setGenState('idle'); setErrorMessage(''); }}
            className="mt-3 px-4 py-2 bg-white border border-red-200 rounded-xl text-[12px] font-medium text-red-700 hover:bg-red-50 transition-all"
          >
            Try Again
          </button>
        </div>
      )}

      {/* ──── Success — Video Player ──── */}
      {genState === 'success' && result?.videoUrl && (
        <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] overflow-hidden">
          <div className="px-5 py-4 border-b border-[rgba(34,42,53,0.06)] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-green-50 flex items-center justify-center">
                <Check className="h-4 w-4 text-green-600" />
              </div>
              <div>
                <h3 className="text-[13px] font-semibold text-[#171717]">Video Ready</h3>
                <p className="text-[11px] text-[#9CA3AF]">{result.modelName}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <a
                href={result.videoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1.5 px-3 py-1.5 bg-[#F3F4F6] border border-[rgba(34,42,53,0.06)] rounded-lg text-[11px] font-medium text-[#6B7280] hover:text-[#171717] hover:border-[rgba(34,42,53,0.12)] transition-all"
              >
                <ExternalLink className="h-3 w-3" />
                Open
              </a>
              <a
                href={result.videoUrl}
                download
                className="flex items-center gap-1.5 px-3 py-1.5 bg-[#171717] rounded-lg text-[11px] font-medium text-white hover:bg-[#2A2A2A] transition-all"
              >
                <Download className="h-3 w-3" />
                Download
              </a>
            </div>
          </div>
          <div className="p-4">
            <video
              ref={videoRef}
              src={result.videoUrl}
              controls
              autoPlay
              loop
              className="w-full rounded-xl bg-black"
              style={{
                aspectRatio: aspectRatio === '9:16' || aspectRatio === 'portrait' ? '9/16' :
                  aspectRatio === '16:9' || aspectRatio === 'landscape' ? '16/9' :
                  aspectRatio === '21:9' ? '21/9' :
                  aspectRatio === '4:3' ? '4/3' :
                  aspectRatio === '3:4' ? '3/4' : '1/1',
                maxHeight: '500px',
                objectFit: 'contain',
              }}
            />
          </div>
          <PostGenActions
            type="video"
            outputUrl={result.videoUrl}
            generationId={result.taskId}
            onRegenerate={() => {
              setGenState('idle');
              setResult(null);
            }}
          />
        </div>
      )}
    </div>
  );
}
