'use client';

import { useState, useCallback } from 'react';
import { useWorkflowStore } from '@/lib/workflows/store';
import type { VideoGenerationNodeConfig } from '@/lib/workflows/types';
import { VIDEO_MODELS } from '@/lib/workflows/constants';
import type { VideoModelMeta, VideoModelBrand } from '@/lib/workflows/constants';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { VariablePicker } from '../variable-picker';
import { getBrandIcon, PROVIDER_LOGO_URLS } from './video-model-icons';
import {
  Film,
  Check,
  ChevronDown,
  Volume2,
  ImageIcon,
  Crown,
  Zap,
  Wand2,
  Lightbulb,
  ArrowRight,
  X,
  ImagePlus,
  Sparkles,
  Link2,
} from 'lucide-react';

// ---------------------------------------------------------------------------
// Provider Config (matching standalone video-gen page)
// ---------------------------------------------------------------------------

const PROVIDERS: { id: string; name: string; brand?: VideoModelBrand }[] = [
  { id: 'all', name: 'All' },
  { id: 'Google', name: 'Veo', brand: 'veo' },
  { id: 'Kuaishou', name: 'Kling', brand: 'kling' },
  { id: 'Runway', name: 'Runway', brand: 'runway' },
  { id: 'MiniMax', name: 'Hailuo', brand: 'hailuo' },
  { id: 'Bytedance', name: 'Seedance', brand: 'seedance' },
  { id: 'xAI', name: 'Grok', brand: 'grok' },
];

// ---------------------------------------------------------------------------
// Model Tips & Template Prompts (from standalone page)
// ---------------------------------------------------------------------------

const MODEL_TIPS: Record<string, { tip: string; templates: { label: string; prompt: string }[] }> = {
  'veo-3': {
    tip: 'Veo 3.1 excels at cinematic shots with natural camera movement. Include specific camera directions.',
    templates: [
      { label: 'Cinematic Product', prompt: 'Cinematic close-up dolly shot of a luxury product on a marble surface, warm golden hour lighting streaming through venetian blinds, shallow depth of field, anamorphic lens flare, 4K film grain' },
      { label: 'Urban Lifestyle', prompt: 'Tracking shot following a stylish person walking through a neon-lit Tokyo street at night, reflections on wet pavement, atmospheric fog, cinema verité style' },
    ],
  },
  'veo-3-fast': {
    tip: 'Veo 3.1 Fast for quick iterations. Same quality engine optimized for speed.',
    templates: [
      { label: 'Quick Product Demo', prompt: 'Clean product reveal shot, white studio background, item rotating slowly on turntable, soft diffused lighting, professional commercial style' },
    ],
  },
  'kling-pro': {
    tip: 'Kling 3.0 Pro offers highest quality output. Combine with reference images for brand consistency.',
    templates: [
      { label: 'Premium Commercial', prompt: 'Ultra-high-quality commercial shot: luxury product floating in mid-air surrounded by water droplets, frozen in time, studio lighting with rim light, hyper-realistic 4K' },
    ],
  },
  'kling-standard': {
    tip: 'Kling 3.0 supports multi-shot mode for scene transitions. Add reference images for style consistency.',
    templates: [
      { label: 'Multi-Scene Ad', prompt: 'Scene 1: Close-up of hands holding product. Scene 2: Person smiling while using it. Scene 3: Wide shot of the product on a clean desk. Natural lighting, warm color grading.' },
      { label: 'Action Sequence', prompt: 'Dynamic tracking shot of an athlete running through a mountain trail at sunrise, dust particles in the air, slow-motion moments, epic cinematic color grading' },
    ],
  },
  'kling-i2v': {
    tip: 'Upload a character or product image to animate. Works best with clear subjects against simple backgrounds.',
    templates: [
      { label: 'Character Animation', prompt: 'The person in the image turns to face the camera and smiles warmly, gentle hair movement from a light breeze, natural head tilt and eye contact' },
      { label: 'Product Animation', prompt: 'The product slowly rotates 360 degrees, revealing all sides, soft studio lighting, clean white background, professional commercial style' },
    ],
  },
  'runway-gen4': {
    tip: 'Runway Gen 4 excels at photorealistic and artistic styles. Upload a reference image for image-to-video.',
    templates: [
      { label: 'Artistic Style', prompt: 'A dreamlike scene transitioning from day to night, colors shifting from warm amber to cool blue, particles of light floating through the air, painterly quality' },
    ],
  },
  'runway-aleph': {
    tip: 'Aleph is for video-to-video editing. Best for restyling existing footage.',
    templates: [
      { label: 'Restyle Video', prompt: 'Transform this video into a Studio Ghibli anime style with hand-painted textures, warm pastel colors, and dreamy atmospheric effects' },
    ],
  },
  'hailuo-02-pro': {
    tip: 'Hailuo has a built-in prompt optimizer — keep it enabled for best results.',
    templates: [
      { label: 'Social Media Ad', prompt: 'Eye-catching social media video: product placed on a colorful gradient background that shifts and flows, text-ready composition with space for overlays, trendy aesthetic' },
    ],
  },
  'seedance-pro': {
    tip: 'Seedance supports audio generation and fixed lens mode. Enable "Generate Audio" for ambient sounds.',
    templates: [
      { label: 'Audio + Video', prompt: 'A cozy café scene: coffee being poured into a ceramic cup, steam rising gently, ambient café sounds, soft morning light through the window, ASMR quality audio' },
      { label: 'Fixed Camera', prompt: 'Fixed tripod shot of a busy street intersection in a European city, people and vehicles moving naturally, time-lapse feel with normal speed' },
    ],
  },
  'grok-imagine': {
    tip: 'Grok Imagine produces unique stylistic videos. Works well with creative and abstract prompts.',
    templates: [
      { label: 'Abstract Creative', prompt: 'Abstract fluid motion: swirling galaxies of color transitioning between cosmic purple and electric blue, organic shapes morphing and flowing, mesmerizing loop' },
    ],
  },
};

const DEFAULT_TIPS = {
  tip: 'Describe your scene in detail including camera movement, lighting, and mood for best results.',
  templates: [
    { label: 'General Product Shot', prompt: 'Professional product showcase: item centered in frame, rotating slowly, clean studio background with soft gradient, premium lighting setup with key light and fill light' },
  ],
};

// ---------------------------------------------------------------------------
// ProviderLogo — renders brand logo from URL
// ---------------------------------------------------------------------------

function ProviderLogo({ brand, size = 14, className = '' }: { brand: string; size?: number; className?: string }) {
  const url = PROVIDER_LOGO_URLS[brand];
  if (!url) return <Film className={`text-[#ABABAB] ${className}`} style={{ width: size, height: size }} />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={url} alt={brand} width={size} height={size} loading="lazy" className={`object-contain ${className}`} />;
}

// ---------------------------------------------------------------------------
// ImageUploadZone
// ---------------------------------------------------------------------------

function ImageUploadZone({
  images,
  onChange,
  maxImages = 1,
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
  const [uploading, setUploading] = useState(false);

  const uploadToStorage = useCallback(
    async (file: File) => {
      if (!file.type.startsWith('image/') || images.length >= maxImages) return;
      setUploading(true);
      try {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('fileName', file.name);
        const res = await fetch('/api/workflows/upload', { method: 'POST', body: formData });
        if (!res.ok) {
          const err = await res.json().catch(() => ({ error: 'Upload failed' }));
          throw new Error(err.error || 'Upload failed');
        }
        const { url } = await res.json();
        onChange([...images, url]);
      } catch (err) {
        console.error('[ImageUploadZone] Upload failed:', err);
      } finally {
        setUploading(false);
      }
    },
    [images, onChange, maxImages],
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      const files = Array.from(e.dataTransfer.files);
      files.slice(0, maxImages - images.length).forEach(uploadToStorage);
    },
    [uploadToStorage, images.length, maxImages],
  );

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label className="text-[11px] font-semibold text-[#777] uppercase tracking-wide">{label}</label>
        {images.length > 0 && (
          <button onClick={() => onChange([])} className="text-[11px] text-red-400 hover:text-red-400 transition-colors">
            Clear
          </button>
        )}
      </div>

      {images.length > 0 && (
        <div className="flex gap-2">
          {images.map((img, i) => (
            <div key={i} className="relative group w-16 h-16 rounded-xl overflow-hidden border border-[#333]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={img} alt="" loading="lazy" className="w-full h-full object-cover" />
              <button
                onClick={() => onChange(images.filter((_, idx) => idx !== i))}
                className="absolute inset-0 flex items-center justify-center bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <X className="h-3.5 w-3.5 text-white" />
              </button>
            </div>
          ))}
        </div>
      )}

      {images.length < maxImages && (
        <div
          onDrop={handleDrop}
          onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
          onDragLeave={(e) => { e.preventDefault(); setIsDragging(false); }}
        >
          <label
            className={`flex items-center gap-2.5 w-full px-3 py-2.5 rounded-xl border-2 border-dashed cursor-pointer transition-all ${
              uploading
                ? 'border-[#C15F3C] bg-[#C15F3C]/10 cursor-wait'
                : isDragging
                  ? 'border-[#1A1A1A] bg-[#222]'
                  : 'border-[#333] hover:border-[#444] hover:bg-[#222]'
            }`}
          >
            <div className="w-7 h-7 rounded-lg bg-[#2a2a2a] flex items-center justify-center flex-shrink-0">
              {uploading ? (
                <div className="h-3.5 w-3.5 border-2 border-[#C15F3C] border-t-transparent rounded-full animate-spin" />
              ) : (
                <ImagePlus className="h-3.5 w-3.5 text-[#ABABAB]" />
              )}
            </div>
            <div>
              <p className="text-[11px] font-medium text-[#666]">
                {uploading ? 'Uploading...' : 'Drop image or click to upload'}
              </p>
              <p className="text-[10px] text-[#CDCDCD]">{hint}</p>
            </div>
            <input
              type="file"
              className="hidden"
              accept="image/png,image/jpeg,image/webp"
              disabled={uploading}
              onChange={(e) => {
                const files = Array.from(e.target.files || []);
                files.slice(0, maxImages - images.length).forEach(uploadToStorage);
                e.target.value = '';
              }}
            />
          </label>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main Component
// ---------------------------------------------------------------------------

export function VideoGenerationConfig({ nodeId }: { nodeId: string }) {
  const nodes = useWorkflowStore((s) => s.nodes);
  const edges = useWorkflowStore((s) => s.edges);
  const updateNodeConfig = useWorkflowStore((s) => s.updateNodeConfig);
  const node = nodes.find((n) => n.id === nodeId);
  const [activeProvider, setActiveProvider] = useState('all');
  const [showAdvanced, setShowAdvanced] = useState(false);

  if (!node) return null;

  const config = node.data.config as VideoGenerationNodeConfig;

  // Detect connections to all input handles
  const getConnectedNode = (handle: string) => {
    const edge = edges.find((e) => e.target === nodeId && e.targetHandle === handle);
    return edge ? nodes.find((n) => n.id === edge.source) : null;
  };
  const hasConnectedMedia = !!getConnectedNode('source_media');
  const hasConnectedTextPrompt = !!getConnectedNode('text_prompt');
  const hasConnectedStartFrame = !!getConnectedNode('start_frame');
  const hasConnectedEndFrame = !!getConnectedNode('end_frame');
  const hasConnectedElementImage = !!getConnectedNode('element_image');
  // Seedance Omni multi-ref slots (count edges, not just first)
  const refImageCount = edges.filter((e) => e.target === nodeId && e.targetHandle === 'reference_image').length;
  const refAudioCount = edges.filter((e) => e.target === nodeId && e.targetHandle === 'reference_audio').length;
  const refVideoCount = edges.filter((e) => e.target === nodeId && e.targetHandle === 'reference_video').length;

  const update = (changes: Partial<VideoGenerationNodeConfig>) => {
    updateNodeConfig(nodeId, changes);
  };

  // Current model metadata
  const selectedModel = VIDEO_MODELS.find((m) => m.value === config.model);
  const modelDurations = selectedModel?.durations || [5, 10];

  // Model tips
  const modelTips = MODEL_TIPS[config.model] || DEFAULT_TIPS;

  // Filter models by provider
  const filteredModels = activeProvider === 'all'
    ? VIDEO_MODELS
    : VIDEO_MODELS.filter(m => m.provider === activeProvider);

  // Aspect ratios for the selected model
  const aspectRatios = selectedModel?.aspectRatios || ['9:16', '16:9', '1:1'];

  // Has advanced features?
  const hasAdvanced = !!(
    selectedModel?.supportsMode ||
    selectedModel?.supportsSound ||
    selectedModel?.supportsPromptOptimizer ||
    selectedModel?.supportsFixedLens ||
    selectedModel?.supportsGenerateAudio ||
    selectedModel?.supportsResolution
  );

  // Model selection handler
  const handleModelSelect = (modelValue: string) => {
    const newModel = VIDEO_MODELS.find((m) => m.value === modelValue);
    if (!newModel) return;

    const newDurations = newModel.durations;
    const newDuration = newDurations.includes(config.duration)
      ? config.duration
      : newDurations[0];

    const newAspectRatios = newModel.aspectRatios || ['9:16', '16:9', '1:1'];
    const newAspectRatio = newAspectRatios.includes(config.aspectRatio)
      ? config.aspectRatio
      : newAspectRatios[0];

    update({
      model: modelValue,
      sourceType: newModel.type as VideoGenerationNodeConfig['sourceType'],
      duration: newDuration,
      aspectRatio: newAspectRatio,
      generateAudio: newModel.supportsAudio ? config.generateAudio : undefined,
      // Clear start/end frame images when switching to a model that doesn't support them
      startImageUrl: newModel.supportsStartEndImage ? config.startImageUrl : undefined,
      endImageUrl: newModel.supportsStartEndImage ? config.endImageUrl : undefined,
    });
  };

  // Template prompt handler
  const useTemplate = (templatePrompt: string) => {
    update({ prompt: templatePrompt });
  };

  // AR display helpers
  const AR_DISPLAY: Record<string, { icon: string; label: string }> = {
    '9:16': { icon: 'w-2 h-3', label: 'Portrait' },
    '16:9': { icon: 'w-3 h-2', label: 'Landscape' },
    '1:1': { icon: 'w-2.5 h-2.5', label: 'Square' },
    '4:3': { icon: 'w-2.5 h-2', label: '4:3' },
    '3:4': { icon: 'w-2 h-2.5', label: '3:4' },
    '21:9': { icon: 'w-4 h-1.5', label: 'Ultra-wide' },
    '2:3': { icon: 'w-2 h-3', label: '2:3' },
  };

  const [showModelPicker, setShowModelPicker] = useState(false);

  return (
    <div className="space-y-5">

      {/* ── Prompt From Input ── */}
      <div className="space-y-2">
        <label className="text-[14px] text-[#777]">Prompt</label>
        <div className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-[#252530]">
          <div>
            <span className="text-[14px] font-medium text-white">Prompt From Input</span>
            <p className="text-[12px] text-[#555] mt-0.5">Use prompt from connected node</p>
          </div>
          <button
            onClick={() => update({ promptFromInput: !config.promptFromInput })}
            className={`w-[48px] h-[26px] rounded-full transition-colors relative ${config.promptFromInput ? 'bg-[#6366f1]' : 'bg-[#333]'}`}
          >
            <div className={`absolute top-[3px] w-[20px] h-[20px] rounded-full bg-white shadow-sm transition-all ${config.promptFromInput ? 'left-[25px]' : 'left-[3px]'}`} />
          </button>
        </div>
        {config.promptFromInput && (
          <div className="px-3 py-2.5 rounded-xl bg-[#252530] border border-[#333]">
            <p className="text-[12px] text-[#999]">Prompt will come from a connected upstream node</p>
          </div>
        )}
      </div>

      {/* ── Aspect Ratio ── */}
      <div className="space-y-2">
        <label className="text-[14px] text-[#777]">Aspect Ratio</label>
        <select
          value={config.aspectRatio}
          onChange={(e) => update({ aspectRatio: e.target.value })}
          className="w-full h-[52px] bg-[#252530] border-0 rounded-xl px-4 text-[15px] text-white focus:outline-none focus:ring-1 focus:ring-[#6366f1]"
        >
          {aspectRatios.map(ar => (
            <option key={ar} value={ar}>{ar}</option>
          ))}
        </select>
      </div>

      {/* ── Duration (sec) ── */}
      <div className="space-y-2">
        <label className="text-[14px] text-[#777]">Duration (sec)</label>
        <select
          value={config.duration}
          onChange={(e) => update({ duration: Number(e.target.value) })}
          className="w-full h-[52px] bg-[#252530] border-0 rounded-xl px-4 text-[15px] text-white focus:outline-none focus:ring-1 focus:ring-[#6366f1]"
        >
          {modelDurations.map(d => (
            <option key={d} value={d}>{d}</option>
          ))}
        </select>
      </div>

      {/* ── Resolution — Runway Gen4, Grok only ── */}
      {selectedModel?.supportsResolution && (
        <div className="space-y-2">
          <label className="text-[14px] text-[#777]">Resolution</label>
          <select
            value={(config as unknown as Record<string, unknown>).resolution as string || '720p'}
            onChange={(e) => update({ resolution: e.target.value } as Partial<VideoGenerationNodeConfig>)}
            className="w-full h-[52px] bg-[#252530] border-0 rounded-xl px-4 text-[15px] text-white focus:outline-none focus:ring-1 focus:ring-[#6366f1]"
          >
            <option value="480p">480p</option>
            <option value="720p">720p</option>
            <option value="1080p">1080p</option>
          </select>
        </div>
      )}

      {/* ── Generate audio — only models that support it ── */}
      {(selectedModel?.supportsAudio || selectedModel?.supportsGenerateAudio) && (
        <div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => update({ generateAudio: !config.generateAudio })}
              className={`w-[18px] h-[18px] rounded flex items-center justify-center shrink-0 ${config.generateAudio ? 'bg-[#6366f1]' : 'border-2 border-[#444]'}`}
            >
              {config.generateAudio && <Check className="h-3 w-3 text-white" />}
            </button>
            <span className="text-[14px] font-medium text-white">Generate audio</span>
          </div>
          <p className="text-[12px] text-[#555] mt-1 ml-7">
            {selectedModel?.supportsGenerateAudio
              ? 'AI-generated speech and sound effects'
              : 'Native audio from the model'}
          </p>
        </div>
      )}

      {/* ── Voice Control — Kling 3.0 (fal.ai supports voice_id) ── */}
      {(config.model.startsWith('kling')) && (
        <>
          <div className="flex items-center justify-between">
            <div>
              <span className="text-[14px] font-medium text-[#777]">Voice Control</span>
              <p className="text-[12px] text-[#555] mt-0.5">Control specific voices in your video</p>
            </div>
            <button
              onClick={() => update({ voiceControl: !config.voiceControl })}
              className={`w-[48px] h-[26px] rounded-full transition-colors relative ${config.voiceControl ? 'bg-[#6366f1]' : 'bg-[#333]'}`}
            >
              <div className={`absolute top-[3px] w-[20px] h-[20px] rounded-full bg-white shadow-sm transition-all ${config.voiceControl ? 'left-[25px]' : 'left-[3px]'}`} />
            </button>
          </div>
          {config.voiceControl && (
            <div className="space-y-3">
              {(config.voiceIds || [{ id: '', label: 'voice_1' }]).map((voice, i) => (
                <div key={i} className="flex items-center gap-2">
                  <span className="text-[12px] text-[#555] w-[50px] shrink-0">{voice.label}</span>
                  <input
                    value={voice.id}
                    onChange={(e) => {
                      const newVoices = [...(config.voiceIds || [{ id: '', label: 'voice_1' }])];
                      newVoices[i] = { ...voice, id: e.target.value };
                      update({ voiceIds: newVoices });
                    }}
                    className="flex-1 h-[42px] bg-[#252530] border-0 rounded-lg px-3 text-[13px] text-white font-mono focus:outline-none focus:ring-1 focus:ring-[#6366f1]"
                    placeholder="Voice ID from fal.ai"
                  />
                  <button
                    onClick={() => {
                      const newVoices = (config.voiceIds || []).filter((_, j) => j !== i);
                      update({ voiceIds: newVoices.length ? newVoices : undefined });
                    }}
                    className="text-[#555] hover:text-white shrink-0"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ))}
              <button
                onClick={() => {
                  const currentVoices = config.voiceIds || [{ id: '', label: 'voice_1' }];
                  const idx = currentVoices.length + 1;
                  update({ voiceIds: [...currentVoices, { id: '', label: `voice_${idx}` }] });
                }}
                className="text-[13px] text-[#6366f1] hover:text-[#818cf8] flex items-center gap-1 font-medium"
              >
                <span>+</span> Add Voice ID
              </button>
              <p className="text-[11px] text-[#555]">Use {'<<<voice_1>>>'} in prompt to reference</p>
            </div>
          )}
        </>
      )}

      {/* ── Negative Prompt — Kling only ── */}
      {config.model.startsWith('kling') && (
        <div className="space-y-2">
          <label className="text-[14px] text-[#777]">Negative Prompt (optional)</label>
          <input
            value={config.negativePrompt || ''}
            onChange={(e) => update({ negativePrompt: e.target.value })}
            placeholder="blur, distort, low quality, static, frozen"
            className="w-full h-[52px] bg-[#252530] border-0 rounded-xl px-4 text-[14px] text-white focus:outline-none focus:ring-1 focus:ring-[#6366f1]"
          />
        </div>
      )}

      {/* ── Custom Multi-Shot — Kling 3.0 only (supportsMultiShot capability) ── */}
      {selectedModel?.supportsMultiShot && (() => {
        const shots = config.shots ?? [];
        const totalDuration = shots.reduce((sum, s) => sum + (s.duration || 0), 0);
        const overBudget = totalDuration > 15 || shots.length > 6;
        return (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[14px] font-medium text-white">Custom Multi-Shot</span>
                <p className="text-[12px] text-[#555] mt-0.5">Up to 6 shots per generation, total ≤ 15s</p>
              </div>
              <button
                onClick={() => {
                  if (shots.length) {
                    update({ shots: undefined, shotType: undefined });
                  } else {
                    update({
                      shots: [
                        { prompt: '', duration: 4 },
                        { prompt: '', duration: 6 },
                      ],
                      shotType: 'customize',
                    });
                  }
                }}
                className={`w-[48px] h-[26px] rounded-full transition-colors relative ${shots.length ? 'bg-[#6366f1]' : 'bg-[#333]'}`}
              >
                <div className={`absolute top-[3px] w-[20px] h-[20px] rounded-full bg-white shadow-sm transition-all ${shots.length ? 'left-[25px]' : 'left-[3px]'}`} />
              </button>
            </div>

            {shots.length > 0 && (
              <>
                <div className="space-y-3">
                  {shots.map((shot, i) => (
                    <div key={i} className="rounded-xl bg-[#1a1a22] border border-[#2a2a30] p-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[12px] font-medium text-[#999]">Shot {i + 1}</span>
                        <button
                          disabled={shots.length <= 1}
                          onClick={() => {
                            const next = shots.filter((_, j) => j !== i);
                            update({ shots: next });
                          }}
                          className="text-[#555] hover:text-white disabled:opacity-30 disabled:cursor-not-allowed"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                      <Textarea
                        value={shot.prompt}
                        onChange={(e) => {
                          const next = [...shots];
                          next[i] = { ...shot, prompt: e.target.value.slice(0, 512) };
                          update({ shots: next });
                        }}
                        rows={4}
                        placeholder={`Shot ${i + 1} description (e.g. frontal medium shot, she speaks…)`}
                        className="w-full bg-[#252530] border-0 rounded-lg px-3 py-2 text-[13px] text-white focus:outline-none focus:ring-1 focus:ring-[#6366f1] resize-none"
                      />
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] text-[#555]">{shot.prompt.length}/512</span>
                        <div className="flex items-center gap-2">
                          <span className="text-[12px] text-[#777]">Duration</span>
                          <input
                            type="range"
                            min={3}
                            max={15}
                            step={1}
                            value={shot.duration}
                            onChange={(e) => {
                              const next = [...shots];
                              next[i] = { ...shot, duration: Number(e.target.value) };
                              update({ shots: next });
                            }}
                            className="w-[120px] accent-[#6366f1]"
                          />
                          <span className="text-[12px] font-mono text-white w-[32px] text-right">{shot.duration}s</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-between">
                  <button
                    disabled={shots.length >= 6 || totalDuration + 3 > 15}
                    onClick={() => {
                      const remaining = 15 - totalDuration;
                      const newDuration = Math.max(3, Math.min(5, remaining));
                      update({ shots: [...shots, { prompt: '', duration: newDuration }] });
                    }}
                    className="text-[13px] text-[#6366f1] hover:text-[#818cf8] disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1 font-medium"
                  >
                    <span>+</span> Add Shot
                  </button>
                  <span className={`text-[12px] font-mono ${overBudget ? 'text-red-400' : 'text-[#777]'}`}>
                    Total: {totalDuration}s / 15s · {shots.length}/6 shots
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-[12px] text-[#777] w-[90px] shrink-0">Shot type</span>
                  <select
                    value={config.shotType ?? 'customize'}
                    onChange={(e) => update({ shotType: e.target.value as 'customize' | 'intelligent' })}
                    className="flex-1 h-[38px] bg-[#252530] border-0 rounded-lg px-3 text-[13px] text-white focus:outline-none focus:ring-1 focus:ring-[#6366f1]"
                  >
                    <option value="customize">Customize (you direct each shot)</option>
                    <option value="intelligent">Intelligent (model plans transitions)</option>
                  </select>
                </div>

                <p className="text-[11px] text-[#555]">Top-level Prompt and Duration are ignored while multi-shot is active.</p>
              </>
            )}
          </div>
        );
      })()}

      {/* ── Seedance Omni — multi-channel reference panel ── */}
      {selectedModel?.supportsTokenizedRefs && (
        <div className="space-y-2">
          <div>
            <span className="text-[14px] font-medium text-white">Omni References (@Image / @Audio / @Video)</span>
            <p className="text-[12px] text-[#555] mt-0.5">
              Connect Media nodes to the Image / Audio / Video ref slots. Reference them in the prompt as
              {' '}<code className="bg-[#252530] px-1 rounded text-[11px]">@Image1</code>,{' '}
              <code className="bg-[#252530] px-1 rounded text-[11px]">@Audio1</code>,{' '}
              <code className="bg-[#252530] px-1 rounded text-[11px]">@Video1</code>.
            </p>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div className={`px-3 py-2 rounded-xl text-[12px] ${refImageCount > 0 ? 'bg-emerald-900/20 border border-emerald-800/30 text-emerald-400' : 'bg-[#252530] text-[#666]'}`}>
              Images: {refImageCount} / {selectedModel?.maxRefImages ?? 9}
              {refImageCount > (selectedModel?.maxRefImages ?? 9) && (
                <p className="text-[10px] text-amber-400 mt-0.5">Will be truncated</p>
              )}
            </div>
            <div className={`px-3 py-2 rounded-xl text-[12px] ${refAudioCount > 0 ? 'bg-emerald-900/20 border border-emerald-800/30 text-emerald-400' : 'bg-[#252530] text-[#666]'}`}>
              Audio: {refAudioCount} / {selectedModel?.maxRefAudio ?? 3}
              {selectedModel?.supportsVoiceClone && refAudioCount === 0 && (
                <p className="text-[10px] text-[#555] mt-0.5">Voice cloning</p>
              )}
            </div>
            <div className={`px-3 py-2 rounded-xl text-[12px] ${refVideoCount > 0 ? 'bg-emerald-900/20 border border-emerald-800/30 text-emerald-400' : 'bg-[#252530] text-[#666]'}`}>
              Videos: {refVideoCount} / {selectedModel?.maxRefVideos ?? 3}
            </div>
          </div>
        </div>
      )}

      {/* ── Element Reference — Kling 3.0 only (supportsElements capability) ── */}
      {selectedModel?.supportsElements && (
        <div className="space-y-2">
          <div>
            <span className="text-[14px] font-medium text-white">Element Reference (@Element1)</span>
            <p className="text-[12px] text-[#555] mt-0.5">Binds facial/subject consistency across shots. Max 1 element.</p>
          </div>
          {hasConnectedElementImage ? (
            <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-[#252530] border border-emerald-800/30">
              <div className="w-2 h-2 rounded-full bg-emerald-500" />
              <span className="text-[12px] text-emerald-400">Element image from connected node</span>
            </div>
          ) : (
            <>
              <ImageUploadZone
                images={config.elements?.[0]?.imageUrls || []}
                onChange={(imgs) => update({ elements: imgs.length ? [{ imageUrls: imgs, label: 'Element1' }] : undefined })}
                maxImages={4}
                label="Reference image"
                hint="Upload 1–4 images of the subject, or connect an element_image edge"
              />
              <p className="text-[11px] text-[#555]">Reference in prompt as <code className="bg-[#252530] px-1 rounded">@Element1</code>.</p>
            </>
          )}
        </div>
      )}

      {/* ── Prompt Optimizer — Hailuo only ── */}
      {selectedModel?.supportsPromptOptimizer && (
        <div className="flex items-center justify-between">
          <div>
            <span className="text-[14px] font-medium text-[#777]">Prompt Optimizer</span>
            <p className="text-[12px] text-[#555] mt-0.5">Auto-enhance your prompt for better results</p>
          </div>
          <button
            onClick={() => update({ promptOptimizer: !(config as unknown as Record<string, unknown>).promptOptimizer } as Partial<VideoGenerationNodeConfig>)}
            className={`w-[48px] h-[26px] rounded-full transition-colors relative ${(config as unknown as Record<string, unknown>).promptOptimizer !== false ? 'bg-[#6366f1]' : 'bg-[#333]'}`}
          >
            <div className={`absolute top-[3px] w-[20px] h-[20px] rounded-full bg-white shadow-sm transition-all ${(config as unknown as Record<string, unknown>).promptOptimizer !== false ? 'left-[25px]' : 'left-[3px]'}`} />
          </button>
        </div>
      )}

      {/* ── Fixed Lens — Seedance Pro only ── */}
      {selectedModel?.supportsFixedLens && (
        <div className="flex items-center justify-between">
          <div>
            <span className="text-[14px] font-medium text-[#777]">Fixed Lens</span>
            <p className="text-[12px] text-[#555] mt-0.5">Lock camera position (no movement)</p>
          </div>
          <button
            onClick={() => update({ fixedLens: !(config as unknown as Record<string, unknown>).fixedLens } as Partial<VideoGenerationNodeConfig>)}
            className={`w-[48px] h-[26px] rounded-full transition-colors relative ${(config as unknown as Record<string, unknown>).fixedLens ? 'bg-[#6366f1]' : 'bg-[#333]'}`}
          >
            <div className={`absolute top-[3px] w-[20px] h-[20px] rounded-full bg-white shadow-sm transition-all ${(config as unknown as Record<string, unknown>).fixedLens ? 'left-[25px]' : 'left-[3px]'}`} />
          </button>
        </div>
      )}

      {/* ── Mode (std/pro) — Kling only ── */}
      {selectedModel?.supportsMode && (
        <div className="space-y-2">
          <label className="text-[14px] text-[#777]">Quality Mode</label>
          <select
            value={(config as unknown as Record<string, unknown>).mode as string || 'pro'}
            onChange={(e) => update({ mode: e.target.value } as Partial<VideoGenerationNodeConfig>)}
            className="w-full h-[52px] bg-[#252530] border-0 rounded-xl px-4 text-[15px] text-white focus:outline-none focus:ring-1 focus:ring-[#6366f1]"
          >
            <option value="std">Standard</option>
            <option value="pro">Pro</option>
          </select>
        </div>
      )}

      {/* ── Start / End Image — Kling pro/standard only ── */}
      {selectedModel?.supportsStartEndImage && (
        <div className="space-y-2">
          <label className="text-[14px] text-[#777]">Start / End Frame</label>
          {hasConnectedStartFrame ? (
            <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-[#252530] border border-emerald-800/30">
              <div className="w-2 h-2 rounded-full bg-emerald-500" />
              <span className="text-[12px] text-emerald-400">Start frame from connected node</span>
            </div>
          ) : (
            <ImageUploadZone
              images={config.startImageUrl ? [config.startImageUrl] : []}
              onChange={(imgs) => update({ startImageUrl: imgs[0] || undefined })}
              maxImages={1}
              label="Start Frame"
              hint="First frame of the video"
            />
          )}
          {hasConnectedEndFrame ? (
            <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-[#252530] border border-emerald-800/30">
              <div className="w-2 h-2 rounded-full bg-emerald-500" />
              <span className="text-[12px] text-emerald-400">End frame from connected node</span>
            </div>
          ) : (
            <ImageUploadZone
              images={config.endImageUrl ? [config.endImageUrl] : []}
              onChange={(imgs) => update({ endImageUrl: imgs[0] || undefined })}
              maxImages={1}
              label="End Frame"
              hint="Last frame of the video"
            />
          )}
        </div>
      )}

      {/* ── Connection status indicators ── */}
      {(hasConnectedTextPrompt || hasConnectedMedia) && (
        <div className="space-y-1.5 pt-2 border-t border-[#2a2a30]">
          <label className="text-[11px] text-[#555] uppercase tracking-wider">Connected Inputs</label>
          {hasConnectedTextPrompt && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#252530]">
              <div className="w-2 h-2 rounded-full bg-yellow-500" />
              <span className="text-[12px] text-[#999]">Text prompt from upstream node</span>
            </div>
          )}
          {hasConnectedMedia && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#252530]">
              <div className="w-2 h-2 rounded-full bg-green-500" />
              <span className="text-[12px] text-[#999]">Source media from upstream node</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// Model picker removed: the panel shows only settings fields
// Model selection happens via the node header dropdown

