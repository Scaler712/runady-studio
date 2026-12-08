"use client";

import { useState, useRef, useEffect } from "react";
import { useWorkspace } from "@/context/workspace-context";
import {
  Upload,
  Download,
  Loader2,
  Info,
  Check,
  X,
  RefreshCw,
  Mic,
  Link,
  Sparkles,
  ArrowUpCircle,
  Zap,
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Video,
  Clock,
  Star,
  Users,
  Play,
  Pause,
  Settings,
  Plus,
  ArrowUp,
} from "lucide-react";
import { createGeneration } from "@/lib/supabase/generations";
import { createClient } from "@/lib/supabase/client";
import { BrandModelSelect, type BrandModelOption } from "@/components/ui/brand-model-select";
import { VoicePickerModal } from "@/components/workflow/configs/voice-picker-modal";
import type { VoiceLibraryEntry } from "@/lib/voice-library";
import { ActorPickerModal } from "@/components/actor-picker-modal";
import type { UgcActor } from "@/lib/supabase/actors";
import { PostGenActions } from '@/components/post-gen-actions';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type LipsyncModel =
  | "omnihuman-1.5"
  | "pixverse"
  | "sync-lipsync-2"
  | "sync-lipsync-2-pro"
  | "fabric-1.0";

type Resolution = "480p" | "720p" | "1080p";
type SyncMode = "cut_off" | "loop" | "bounce" | "silence" | "remap";
type GenerationStatus = "idle" | "uploading" | "queued" | "processing" | "completed" | "failed";
type UpscaleStatus = "idle" | "uploading" | "queued" | "processing" | "completed" | "failed";

interface GenerationState {
  status: GenerationStatus;
  requestId: string | null;
  videoUrl: string | null;
  error: string | null;
  logs: string[];
  startTime: number | null;
}

interface UpscaleState {
  status: UpscaleStatus;
  requestId: string | null;
  videoUrl: string | null;
  error: string | null;
  logs: string[];
  startTime: number | null;
}

// ---------------------------------------------------------------------------
// Model metadata
// ---------------------------------------------------------------------------

interface ModelInfo {
  id: LipsyncModel;
  name: string;
  description: string;
  inputType: "image" | "video";
  maxDuration: string;
  resolutions: Resolution[];
  defaultResolution: Resolution;
  badge?: string;
  hasSyncMode?: boolean;
  hasTurboMode?: boolean;
}

const MODELS: ModelInfo[] = [
  {
    id: "fabric-1.0",
    name: "Veed Fabric 1.0",
    description: "Image-to-video lipsync with good facial mapping. $0.08/sec (480p), $0.15/sec (720p).",
    inputType: "image",
    maxDuration: "~5 min",
    resolutions: ["480p", "720p"],
    defaultResolution: "720p",
    badge: "Recommended - Best Quality",
  },
  {
    id: "omnihuman-1.5",
    name: "OmniHuman 1.5",
    description: "Best quality talking-head from a single image. Vivid emotions & natural movement.",
    inputType: "image",
    maxDuration: "30s (1080p) / 60s (720p)",
    resolutions: ["720p", "1080p"],
    defaultResolution: "1080p",
    badge: "Premium",
    hasTurboMode: true,
  },
  {
    id: "sync-lipsync-2-pro",
    name: "Sync 2.0 Pro",
    description: "Premium lip sync on existing video. Best accuracy. $4.50/min of video.",
    inputType: "video",
    maxDuration: "~5 min",
    resolutions: [],
    defaultResolution: "720p",
    badge: "Great Quality",
    hasSyncMode: true,
  },
  {
    id: "sync-lipsync-2",
    name: "Sync 2.0",
    description: "Fast, high-quality lip sync on existing video. $3/min of video.",
    inputType: "video",
    maxDuration: "~5 min",
    resolutions: [],
    defaultResolution: "720p",
    hasSyncMode: true,
  },
  {
    id: "pixverse",
    name: "PixVerse",
    description: "High-quality lip sync on video input. Clean output with minimal artifacts. $0.04/sec.",
    inputType: "video",
    maxDuration: "~5 min",
    resolutions: [],
    defaultResolution: "720p",
  },
];

const SYNC_MODE_OPTIONS: { value: SyncMode; label: string; description: string }[] = [
  { value: "cut_off", label: "Cut Off", description: "Truncate audio to video length" },
  { value: "loop", label: "Loop", description: "Loop video to match audio" },
  { value: "bounce", label: "Bounce", description: "Bounce video frames to match audio" },
  { value: "silence", label: "Silence", description: "Pad audio with silence to match video" },
  { value: "remap", label: "Remap", description: "Remap audio speed to fit video" },
];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function getModelInfo(id: LipsyncModel): ModelInfo {
  return MODELS.find((m) => m.id === id)!;
}

/** Build the correct API call for each model */
function getApiConfig(model: LipsyncModel) {
  switch (model) {
    case "omnihuman-1.5":
      return { generateUrl: "/api/omnihuman-lipsync", statusUrl: "/api/omnihuman-lipsync/status", idField: "requestId" };
    case "pixverse":
      return { generateUrl: "/api/pixverse-lipsync", statusUrl: "/api/pixverse-lipsync/status", idField: "requestId" };
    case "sync-lipsync-2":
    case "sync-lipsync-2-pro":
      return { generateUrl: "/api/sync-lipsync", statusUrl: "/api/sync-lipsync/status", idField: "requestId" };
    case "fabric-1.0":
      return { generateUrl: "/api/generate-fabric", statusUrl: "/api/fabric-status", idField: "requestId" };
  }
}

/* ── Custom Select ────────────────────────────────────────────────────── */
function CustomSelect({ label, value, options, onChange, icon }: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (v: string) => void;
  icon?: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const handler = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);
  const selected = options.find((o) => o.value === value);
  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen(!open)} className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[rgba(34,42,53,0.06)] bg-white hover:border-[rgba(34,42,53,0.12)] transition-colors text-[13px]">
        {icon}
        {label && <span className="text-[#9CA3AF] mr-0.5">{label}:</span>}
        <span className="text-[#171717] font-medium">{selected?.label || value}</span>
        {open ? <ChevronUp className="h-3 w-3 text-[#9CA3AF]" /> : <ChevronDown className="h-3 w-3 text-[#9CA3AF]" />}
      </button>
      {open && (
        <div className="absolute bottom-full mb-1 left-0 min-w-[140px] bg-white border border-[rgba(34,42,53,0.06)] rounded-lg shadow-lg py-1 z-50">
          {options.map((o) => (
            <button key={o.value} onClick={() => { onChange(o.value); setOpen(false); }}
              className={`w-full text-left px-3 py-1.5 text-[13px] hover:bg-[#F3F4F6] transition-colors ${o.value === value ? "text-[#171717] font-medium bg-[#F3F4F6]" : "text-[#6B7280]"}`}
            >{o.label}</button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ── Settings Popover ─────────────────────────────────────────────────── */
function SettingsPopover({
  selectedModel, onModelChange, models,
  resolution, onResolutionChange, modelInfo,
  turboMode, onTurboChange,
  syncMode, onSyncModeChange,
  onClose,
}: {
  selectedModel: LipsyncModel;
  onModelChange: (v: string) => void;
  models: ModelInfo[];
  resolution: Resolution;
  onResolutionChange: (v: string) => void;
  modelInfo: ModelInfo;
  turboMode: boolean;
  onTurboChange: (v: boolean) => void;
  syncMode: SyncMode;
  onSyncModeChange: (v: string) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const handler = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) onClose(); };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [onClose]);

  return (
    <div ref={ref} className="absolute bottom-full mb-2 right-0 w-72 bg-white border border-[rgba(34,42,53,0.06)] rounded-xl shadow-lg p-4 z-50 space-y-3">
      {/* Model */}
      <div>
        <label className="text-[11px] font-medium text-[#9CA3AF] uppercase tracking-wider block mb-1.5">Model</label>
        <select
          value={selectedModel}
          onChange={(e) => onModelChange(e.target.value)}
          className="w-full px-3 py-2 bg-[#F9FAFB] border border-[rgba(34,42,53,0.06)] rounded-lg text-[13px] text-[#171717] outline-none focus:border-[rgba(34,42,53,0.12)] transition-colors"
        >
          {models.map((m) => (
            <option key={m.id} value={m.id}>{m.name}{m.badge ? ` — ${m.badge}` : ''}</option>
          ))}
        </select>
      </div>

      {/* Resolution (if model supports it) */}
      {modelInfo.resolutions.length > 0 && (
        <div>
          <label className="text-[11px] font-medium text-[#9CA3AF] uppercase tracking-wider block mb-1.5">Quality</label>
          <div className="flex gap-1.5">
            {modelInfo.resolutions.map((r) => (
              <button
                key={r}
                onClick={() => onResolutionChange(r)}
                className={`flex-1 py-1.5 text-[12px] font-medium rounded-lg transition-all ${resolution === r ? 'bg-[#171717] text-white' : 'bg-[#F9FAFB] border border-[rgba(34,42,53,0.06)] text-[#6B7280] hover:border-[rgba(34,42,53,0.12)]'}`}
              >
                {r}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Turbo mode */}
      {modelInfo.hasTurboMode && (
        <label className="flex items-center gap-2.5 cursor-pointer">
          <input
            type="checkbox"
            checked={turboMode}
            onChange={(e) => onTurboChange(e.target.checked)}
            className="w-4 h-4 rounded border-[#D1D5DB] text-[#171717] focus:ring-[#171717]"
          />
          <div>
            <span className="text-[12px] font-medium text-[#171717]">Turbo Mode</span>
            <p className="text-[10px] text-[#9CA3AF]">Faster, slight quality trade-off</p>
          </div>
        </label>
      )}

      {/* Sync mode */}
      {modelInfo.hasSyncMode && (
        <div>
          <label className="text-[11px] font-medium text-[#9CA3AF] uppercase tracking-wider block mb-1.5">Sync Mode</label>
          <select
            value={syncMode}
            onChange={(e) => onSyncModeChange(e.target.value)}
            className="w-full px-3 py-2 bg-[#F9FAFB] border border-[rgba(34,42,53,0.06)] rounded-lg text-[13px] text-[#171717] outline-none focus:border-[rgba(34,42,53,0.12)] transition-colors"
          >
            {SYNC_MODE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>{opt.label} — {opt.description}</option>
            ))}
          </select>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main Component
// ---------------------------------------------------------------------------

export function LongFormUGCGenerator() {
  const { workspaceId } = useWorkspace();
  const [step, setStep] = useState<1 | 2>(1);

  // Model selection
  const [selectedModel, setSelectedModel] = useState<LipsyncModel>("fabric-1.0");
  const modelInfo = getModelInfo(selectedModel);

  // Visual input (image or video depending on model)
  const [visualFile, setVisualFile] = useState<File | null>(null);
  const [visualPreview, setVisualPreview] = useState<string | null>(null);
  const [visualUrl, setVisualUrl] = useState("");

  // Actor picker
  const [selectedActor, setSelectedActor] = useState<UgcActor | null>(null);
  const [actorPickerOpen, setActorPickerOpen] = useState(false);

  // Audio input
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [audioPreview, setAudioPreview] = useState<string | null>(null);
  const [audioUrl, setAudioUrl] = useState("");
  const [audioDuration, setAudioDuration] = useState<number | null>(null);

  // New layout state
  const [audioMode, setAudioMode] = useState<'tts' | 'upload'>('tts');
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Start frame image
  const [startFrame, setStartFrame] = useState<File | null>(null);
  const [startFramePreview, setStartFramePreview] = useState<string | null>(null);
  const startFrameInputRef = useRef<HTMLInputElement>(null);

  // Voice generation
  const [scriptText, setScriptText] = useState("");
  const [selectedVoice, setSelectedVoice] = useState<VoiceLibraryEntry | null>(null);
  const [voicePickerOpen, setVoicePickerOpen] = useState(false);
  const [isGeneratingAudio, setIsGeneratingAudio] = useState(false);
  const [voicePreviewPlaying, setVoicePreviewPlaying] = useState(false);
  const voicePreviewRef = useRef<HTMLAudioElement>(null);

  // Model-specific options
  const [resolution, setResolution] = useState<Resolution>(modelInfo.defaultResolution);
  const [syncMode, setSyncMode] = useState<SyncMode>("cut_off");
  const [turboMode, setTurboMode] = useState(false);

  // Generation state
  const [generation, setGeneration] = useState<GenerationState>({
    status: "idle", requestId: null, videoUrl: null, error: null, logs: [], startTime: null,
  });
  const [upscale, setUpscale] = useState<UpscaleState>({
    status: "idle", requestId: null, videoUrl: null, error: null, logs: [], startTime: null,
  });
  const [upscaleFactor, setUpscaleFactor] = useState(2);
  const [showUpscaleSettings, setShowUpscaleSettings] = useState(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const visualInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);
  const pollIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const upscalePollIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Reset resolution when model changes
  useEffect(() => {
    const info = getModelInfo(selectedModel);
    if (info.resolutions.length > 0) {
      setResolution(info.defaultResolution);
    }
    // Clear file-based visual input when switching models (keep actor)
    setVisualFile(null);
    setVisualPreview(null);
    setVisualUrl("");
  }, [selectedModel]);

  // Auto-populate voice from actor's voice fields
  useEffect(() => {
    if (selectedActor?.voice_id && selectedActor?.voice_name) {
      setSelectedVoice({
        id: selectedActor.voice_id,
        name: selectedActor.voice_name,
        description: '',
        provider: (selectedActor.voice_provider as 'elevenlabs') || 'elevenlabs',
        previewUrl: selectedActor.voice_sample_url || '',
        gender: 'female',
        age: 'young',
        accent: '',
        useCase: [],
        language: 'en',
        category: 'premade',
        tags: [],
      });
    } else if (selectedActor?.voice_sample_url && selectedActor?.voice_provider === 'chatterbox') {
      // Custom voice sample (no library voice_id)
      setSelectedVoice({
        id: '__custom_voice__',
        name: selectedActor.voice_name || 'Custom voice',
        description: 'Voice cloned from uploaded sample',
        provider: 'chatterbox' as 'elevenlabs',
        previewUrl: selectedActor.voice_sample_url,
        gender: 'female',
        age: 'young',
        accent: '',
        useCase: [],
        language: 'en',
        category: 'premade',
        tags: [],
      });
    }
  }, [selectedActor]);

  // Elapsed time ticker
  const [, setTick] = useState(0);
  useEffect(() => {
    const isActive = generation.startTime && ["uploading", "queued", "processing"].includes(generation.status);
    const isUpscaleActive = upscale.startTime && ["queued", "processing"].includes(upscale.status);
    if (!isActive && !isUpscaleActive) return;
    const interval = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(interval);
  }, [generation.startTime, generation.status, upscale.startTime, upscale.status]);

  useEffect(() => {
    return () => {
      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
      if (upscalePollIntervalRef.current) clearInterval(upscalePollIntervalRef.current);
      if (visualPreview) URL.revokeObjectURL(visualPreview);
      if (audioPreview) URL.revokeObjectURL(audioPreview);
    };
  }, [visualPreview, audioPreview]);

  // When actor is selected, auto-switch to image-input model if needed
  useEffect(() => {
    if (selectedActor && modelInfo.inputType === 'video') {
      setSelectedModel('fabric-1.0');
    }
  }, [selectedActor, modelInfo.inputType]);

  // Generate audio from script + voice
  const handleGenerateVoice = async () => {
    if (!scriptText.trim() || !selectedVoice) return;
    setIsGeneratingAudio(true);
    try {
      const useChatterbox = selectedActor?.voice_sample_url && selectedActor?.voice_provider === 'chatterbox';
      const ttsBody = useChatterbox
        ? { text: scriptText, provider: 'chatterbox', audioUrl: selectedActor.voice_sample_url }
        : { text: scriptText, voice: selectedVoice.id, provider: selectedVoice.provider };

      const response = await fetch("/api/text-to-speech", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(ttsBody),
      });
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Failed to generate audio");
      }
      const blob = await response.blob();
      const file = new File([blob], "generated-voice.mp3", { type: "audio/mpeg" });
      const url = URL.createObjectURL(blob);
      setAudioFile(file);
      setAudioPreview(url);
      const audio = new Audio(url);
      audio.addEventListener("loadedmetadata", () => setAudioDuration(audio.duration));
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to generate audio");
    } finally {
      setIsGeneratingAudio(false);
    }
  };

  const handleVisualFile = (file: File) => {
    const isImage = modelInfo.inputType === "image";
    if (isImage && !file.type.startsWith("image/")) return alert("Please select an image file");
    if (!isImage && !file.type.startsWith("video/")) return alert("Please select a video file");
    setVisualFile(file);
    setVisualPreview(URL.createObjectURL(file));
    setSelectedActor(null);
  };

  const handleAudioFile = (file: File) => {
    if (!file.type.startsWith("audio/")) return alert("Please select an audio file");
    setAudioFile(file);
    const url = URL.createObjectURL(file);
    setAudioPreview(url);
    const audio = new Audio(url);
    audio.addEventListener("loadedmetadata", () => setAudioDuration(audio.duration));
  };

  const uploadToFal = async (file: File): Promise<string> => {
    const formData = new FormData();
    formData.append("file", file);
    const response = await fetch("/api/fal-upload", { method: "POST", body: formData });
    if (!response.ok) {
      const data = await response.json();
      throw new Error(data.error || `Failed to upload file: ${response.status}`);
    }
    return (await response.json()).url;
  };

  const pollStatus = async (id: string) => {
    const api = getApiConfig(selectedModel);
    try {
      const param = api.idField === "jobId" ? `jobId=${id}` : `requestId=${id}`;
      const response = await fetch(`${api.statusUrl}?${param}`);
      const data = await response.json();

      if (data.error) {
        setGeneration((prev) => ({ ...prev, status: "failed", error: data.error }));
        if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
        return;
      }

      const videoUrl = data.videoUrl || data.url || data.outputUrl || null;
      const status = (data.status || "").toLowerCase();

      if ((status === "completed" || status === "done") && videoUrl) {
        setGeneration((prev) => ({ ...prev, status: "completed", videoUrl }));
        if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
        saveToHistory(videoUrl, selectedModel);
      } else if (status === "failed") {
        setGeneration((prev) => ({ ...prev, status: "failed", error: data.error || "Generation failed" }));
        if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
      } else {
        setGeneration((prev) => ({
          ...prev,
          status: status === "queued" || status === "in_queue" ? "queued" : "processing",
          logs: data.logs || prev.logs,
        }));
      }
    } catch (error) {
      console.error("Poll error:", error);
    }
  };

  const pollUpscaleStatus = async (requestId: string) => {
    try {
      const response = await fetch(`/api/topaz-status?requestId=${requestId}`);
      const data = await response.json();
      if (data.error) {
        setUpscale((prev) => ({ ...prev, status: "failed", error: data.error }));
        if (upscalePollIntervalRef.current) clearInterval(upscalePollIntervalRef.current);
        return;
      }
      if (data.status === "completed" && data.videoUrl) {
        setUpscale((prev) => ({ ...prev, status: "completed", videoUrl: data.videoUrl }));
        if (upscalePollIntervalRef.current) clearInterval(upscalePollIntervalRef.current);
        saveToHistory(data.videoUrl, "upscale");
      } else if (data.status === "failed") {
        setUpscale((prev) => ({ ...prev, status: "failed", error: data.error || "Upscaling failed" }));
        if (upscalePollIntervalRef.current) clearInterval(upscalePollIntervalRef.current);
      } else {
        setUpscale((prev) => ({ ...prev, status: data.status === "queued" ? "queued" : "processing", logs: data.logs || prev.logs }));
      }
    } catch (error) {
      console.error("Upscale poll error:", error);
    }
  };

  const saveToHistory = async (videoUrl: string, model: string) => {
    try {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      await createGeneration({
        user_id: user.id,
      workspace_id: workspaceId || undefined,
        type: "video",
        prompt: `Long Form UGC — ${getModelInfo(selectedModel).name}`,
        model: model === "upscale" ? "topaz-upscale" : model,
        status: "completed",
        output_url: videoUrl,
        config: { model: selectedModel, resolution, audioDuration },
      });
    } catch (error) {
      console.error("Failed to save:", error);
    }
  };

  const handleGenerate = async () => {
    const finalVisualUrl = selectedActor?.image_url || null;
    const finalAudioUrl: string | null = null;
    if (!finalVisualUrl && !visualFile) return alert(`Please provide ${modelInfo.inputType === "image" ? "an image" : "a video"} — select an actor or upload a file`);
    if (!audioFile) return alert("Please provide an audio file — generate with TTS or upload one");

    setStep(2);
    setGeneration({ status: "uploading", requestId: null, videoUrl: null, error: null, logs: [], startTime: Date.now() });
    setUpscale({ status: "idle", requestId: null, videoUrl: null, error: null, logs: [], startTime: null });

    try {
      let uploadedVisualUrl: string | null = finalVisualUrl;
      let uploadedAudioUrl: string | null = finalAudioUrl;
      if (!uploadedVisualUrl && visualFile) {
        setGeneration((prev) => ({ ...prev, logs: [`Uploading ${modelInfo.inputType}...`] }));
        uploadedVisualUrl = await uploadToFal(visualFile);
      }
      if (!uploadedAudioUrl && audioFile) {
        setGeneration((prev) => ({ ...prev, logs: [...prev.logs, "Uploading audio..."] }));
        uploadedAudioUrl = await uploadToFal(audioFile);
      }
      setGeneration((prev) => ({ ...prev, status: "queued", logs: [...prev.logs, "Starting generation..."] }));

      const api = getApiConfig(selectedModel);

      // Build request body based on model
      let body: Record<string, unknown> = {};
      switch (selectedModel) {
        case "omnihuman-1.5":
          body = { imageUrl: uploadedVisualUrl, audioUrl: uploadedAudioUrl, resolution, turboMode };
          break;
        case "pixverse":
          body = { videoUrl: uploadedVisualUrl, audioUrl: uploadedAudioUrl };
          break;
        case "sync-lipsync-2":
          body = { videoUrl: uploadedVisualUrl, audioUrl: uploadedAudioUrl, model: "lipsync-2", syncMode };
          break;
        case "sync-lipsync-2-pro":
          body = { videoUrl: uploadedVisualUrl, audioUrl: uploadedAudioUrl, model: "lipsync-2-pro", syncMode };
          break;
        case "fabric-1.0":
          body = { imageUrl: uploadedVisualUrl, audioUrl: uploadedAudioUrl, resolution };
          break;
      }

      const response = await fetch(api.generateUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await response.json();
      if (!response.ok || data.error) throw new Error(data.error || "Failed to start");

      const genId = data.requestId || data.jobId;
      setGeneration((prev) => ({ ...prev, requestId: genId, logs: [...prev.logs, "Queued..."] }));
      pollIntervalRef.current = setInterval(() => pollStatus(genId), 5000);
      setTimeout(() => pollStatus(genId), 2000);
    } catch (error) {
      setGeneration((prev) => ({ ...prev, status: "failed", error: error instanceof Error ? error.message : "Failed" }));
    }
  };

  const handleUpscale = async () => {
    if (!generation.videoUrl) return;
    setUpscale({ status: "queued", requestId: null, videoUrl: null, error: null, logs: ["Starting..."], startTime: Date.now() });
    try {
      const response = await fetch("/api/topaz-upscale", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ videoUrl: generation.videoUrl, upscaleFactor }),
      });
      const data = await response.json();
      if (!response.ok || data.error) throw new Error(data.error || "Failed to start");
      setUpscale((prev) => ({ ...prev, requestId: data.requestId, logs: [...prev.logs, "Queued..."] }));
      upscalePollIntervalRef.current = setInterval(() => pollUpscaleStatus(data.requestId), 5000);
      setTimeout(() => pollUpscaleStatus(data.requestId), 2000);
    } catch (error) {
      setUpscale((prev) => ({ ...prev, status: "failed", error: error instanceof Error ? error.message : "Failed" }));
    }
  };

  const reset = () => {
    setGeneration({ status: "idle", requestId: null, videoUrl: null, error: null, logs: [], startTime: null });
    setUpscale({ status: "idle", requestId: null, videoUrl: null, error: null, logs: [], startTime: null });
    setShowUpscaleSettings(false);
    setStep(1);
  };

  const elapsedTime = generation.startTime ? Math.floor((Date.now() - generation.startTime) / 1000) : 0;
  const upscaleElapsedTime = upscale.startTime ? Math.floor((Date.now() - upscale.startTime) / 1000) : 0;
  const isGenerating = ["uploading", "queued", "processing"].includes(generation.status);
  const isUpscaling = ["queued", "processing"].includes(upscale.status);
  const currentVideoUrl = upscale.videoUrl || generation.videoUrl;
  const canGoBack = step === 2 && !isGenerating && !isUpscaling;

  // Handle start frame upload
  const handleStartFrame = (file: File) => {
    setStartFrame(file);
    const url = URL.createObjectURL(file);
    setStartFramePreview(url);
  };

  return (
    <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)]">
      {/* ── Body ─────────────────────────────────────────────── */}
      <div className="px-5 md:px-7 py-5">
        {step === 1 ? (
          <div>
            {/* ── Start Frame / Actor ── */}
            <div className="mb-4">
              <p className="text-[12px] font-medium text-[#9CA3AF] mb-2.5">Start Frame</p>
              {selectedActor ? (
                <div className="relative w-[80px] h-[100px] rounded-xl overflow-hidden bg-[#F3F4F6] group cursor-pointer" onClick={() => setActorPickerOpen(true)}>
                  <img src={selectedActor.image_url} alt={selectedActor.name} loading="lazy" className="w-full h-full object-cover" />
                  <button
                    onClick={(e) => { e.stopPropagation(); setSelectedActor(null); setSelectedVoice(null); }}
                    className="absolute top-1 right-1 w-5 h-5 bg-black/50 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    <X className="h-3 w-3 text-white" />
                  </button>
                  <div className="absolute bottom-0 left-0 right-0 bg-black/60 px-1.5 py-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                    <p className="text-[9px] text-white truncate text-center">{selectedActor.name}</p>
                  </div>
                </div>
              ) : (
                <button
                  onClick={() => setActorPickerOpen(true)}
                  className="w-[80px] h-[100px] rounded-xl border-2 border-dashed border-[#D1D5DB] flex items-center justify-center hover:border-[#9CA3AF] transition-colors cursor-pointer bg-transparent"
                >
                  <Plus className="h-5 w-5 text-[#D1D5DB]" />
                </button>
              )}
            </div>

            {/* ── Script Textarea ── */}
            <textarea
              value={scriptText}
              onChange={(e) => { if (e.target.value.length <= 5000) setScriptText(e.target.value); }}
              placeholder="Add script..."
              rows={6}
              className="w-full text-[15px] text-[#171717] placeholder:text-[#D1D5DB] outline-none resize-none bg-transparent leading-relaxed"
              autoFocus
            />

            {/* ── TTS Voice Bar (when tts mode, no audio yet) ── */}
            {audioMode === 'tts' && !audioPreview && (
              <>
                <div className="border-t border-[rgba(34,42,53,0.06)]" />
                <div className="flex items-center gap-2 py-3">
                  <button
                    onClick={() => setVoicePickerOpen(true)}
                    className="flex-1 flex items-center gap-2 px-3 py-2 bg-[#F9FAFB] border border-[rgba(34,42,53,0.06)] rounded-lg hover:border-[rgba(34,42,53,0.12)] transition-colors"
                  >
                    <Mic className="h-3.5 w-3.5 text-[#9CA3AF]" />
                    <span className="text-[13px] text-[#171717] font-medium truncate">
                      {selectedVoice ? selectedVoice.name : "Choose voice..."}
                    </span>
                    {selectedVoice && selectedVoice.previewUrl && (
                      <span
                        role="button"
                        tabIndex={0}
                        onClick={(e) => {
                          e.stopPropagation();
                          e.preventDefault();
                          if (!voicePreviewRef.current) return;
                          if (voicePreviewPlaying) {
                            voicePreviewRef.current.pause();
                            voicePreviewRef.current.currentTime = 0;
                            setVoicePreviewPlaying(false);
                          } else {
                            voicePreviewRef.current.play().catch(console.error);
                            setVoicePreviewPlaying(true);
                          }
                        }}
                        className="ml-auto p-1 rounded-full hover:bg-[#E5E7EB] transition-colors cursor-pointer"
                      >
                        {voicePreviewPlaying ? <Pause className="h-3 w-3 text-[#171717]" /> : <Play className="h-3 w-3 text-[#171717]" />}
                      </span>
                    )}
                    {!selectedVoice && <ChevronDown className="h-3.5 w-3.5 text-[#9CA3AF] ml-auto" />}
                  </button>
                  <button
                    onClick={handleGenerateVoice}
                    disabled={!scriptText.trim() || !selectedVoice || isGeneratingAudio}
                    className="px-4 py-2 bg-[#171717] text-white text-[13px] font-medium rounded-lg hover:bg-[#2A2A2A] transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1.5 flex-shrink-0"
                  >
                    {isGeneratingAudio ? (
                      <><Loader2 className="h-3.5 w-3.5 animate-spin" />Generating...</>
                    ) : (
                      <><Sparkles className="h-3.5 w-3.5" />Generate Voice</>
                    )}
                  </button>
                </div>
                {selectedVoice?.previewUrl && (
                  <audio
                    ref={voicePreviewRef}
                    src={selectedVoice.previewUrl}
                    preload="none"
                    onEnded={() => setVoicePreviewPlaying(false)}
                  />
                )}
              </>
            )}

            {/* ── Generated audio preview (TTS mode) ── */}
            {audioMode === 'tts' && audioPreview && (
              <>
                <div className="border-t border-[rgba(34,42,53,0.06)]" />
                <div className="py-3">
                  <div className="flex items-center gap-3 mb-2">
                    <div className="w-8 h-8 rounded-lg bg-[#171717] flex items-center justify-center flex-shrink-0">
                      <Mic className="h-3.5 w-3.5 text-white" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[13px] font-medium text-[#171717] truncate">Generated Audio</p>
                      <p className="text-[11px] text-[#9CA3AF]">
                        {selectedVoice?.name} · {audioDuration ? `${Math.floor(audioDuration / 60)}:${String(Math.floor(audioDuration % 60)).padStart(2, "0")}` : "Loading..."}
                      </p>
                    </div>
                    <button onClick={() => { setAudioFile(null); setAudioPreview(null); setAudioDuration(null); }} className="p-1.5 text-[#9CA3AF] hover:text-[#171717] hover:bg-[#E5E7EB] rounded-lg transition-colors flex-shrink-0">
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <audio ref={audioRef} src={audioPreview} controls className="w-full h-8 [&::-webkit-media-controls-panel]:bg-[#F9FAFB] [&::-webkit-media-controls-panel]:rounded-lg" />
                </div>
              </>
            )}

            {/* ── Upload Audio Zone (upload mode) ── */}
            {audioMode === 'upload' && (
              <>
                <div className="border-t border-[rgba(34,42,53,0.06)]" />
                <div className="py-3">
                  {audioPreview ? (
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-[#171717] flex items-center justify-center flex-shrink-0">
                        <Mic className="h-3.5 w-3.5 text-white" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-[13px] font-medium text-[#171717] truncate">{audioFile?.name}</p>
                        <p className="text-[11px] text-[#9CA3AF]">
                          {audioDuration ? `${Math.floor(audioDuration / 60)}:${String(Math.floor(audioDuration % 60)).padStart(2, "0")}` : "Loading..."}
                        </p>
                      </div>
                      <button onClick={() => { setAudioFile(null); setAudioPreview(null); setAudioDuration(null); }} className="p-1.5 text-[#9CA3AF] hover:text-[#171717] hover:bg-[#E5E7EB] rounded-lg transition-colors flex-shrink-0">
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => audioInputRef.current?.click()}
                      onDragOver={(e) => { e.preventDefault(); e.currentTarget.classList.add("border-[#9CA3AF]"); }}
                      onDragLeave={(e) => { e.currentTarget.classList.remove("border-[#9CA3AF]"); }}
                      onDrop={(e) => { e.preventDefault(); e.currentTarget.classList.remove("border-[#9CA3AF]"); const file = e.dataTransfer.files[0]; if (file) handleAudioFile(file); }}
                      className="w-full py-8 bg-[#F9FAFB] border border-dashed border-[rgba(34,42,53,0.06)] rounded-xl text-[#9CA3AF] hover:border-[rgba(34,42,53,0.12)] hover:text-[#6B7280] transition-all flex flex-col items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Upload className="h-5 w-5" />
                      <span className="text-[12px] font-medium">Drop audio or click to upload</span>
                      <span className="text-[10px]">MP3, WAV, M4A</span>
                    </button>
                  )}
                  {audioPreview && (
                    <audio ref={audioRef} src={audioPreview} controls className="w-full h-8 mt-2 [&::-webkit-media-controls-panel]:bg-[#F9FAFB] [&::-webkit-media-controls-panel]:rounded-lg" />
                  )}
                </div>
              </>
            )}

            <input ref={audioInputRef} type="file" accept="audio/*" className="hidden" onChange={(e) => { const file = e.target.files?.[0]; if (file) handleAudioFile(file); }} />
            <input
              ref={visualInputRef}
              type="file"
              accept={modelInfo.inputType === "image" ? "image/*" : "video/*"}
              className="hidden"
              onChange={(e) => { const file = e.target.files?.[0]; if (file) handleVisualFile(file); }}
            />

            <VoicePickerModal
              open={voicePickerOpen}
              onClose={() => setVoicePickerOpen(false)}
              onSelect={(voice) => { setSelectedVoice(voice); setVoicePreviewPlaying(false); }}
              selectedVoiceId={selectedVoice?.id}
            />
            <ActorPickerModal
              open={actorPickerOpen}
              onClose={() => setActorPickerOpen(false)}
              onSelect={(actor) => {
                setSelectedActor(actor);
                setVisualFile(null);
                setVisualPreview(null);
              }}
              selectedActorId={selectedActor?.id}
            />
          </div>
        ) : (
          /* ── Step 2: Generating / Result ──────────────────── */
          <div className="mt-3">
            {isGenerating && !currentVideoUrl && (
              <div className="flex flex-col items-center justify-center py-16">
                <div className="relative mb-6">
                  <div className="w-16 h-16 rounded-full border-2 border-[rgba(34,42,53,0.06)] border-t-[#C15F3C] animate-spin" />
                  <Sparkles className="h-5 w-5 text-[#171717] absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" />
                </div>
                <p className="text-[15px] font-medium text-[#171717] mb-1">
                  {generation.status === "uploading" ? "Uploading files..." : generation.status === "queued" ? "Queued for generation..." : "Generating your video..."}
                </p>
                <p className="text-[13px] text-[#9CA3AF]">
                  Using {modelInfo.name} — this usually takes 2–5 minutes
                </p>
                <p className="text-[12px] text-[#D1D5DB] mt-3">
                  {Math.floor(elapsedTime / 60)}:{String(elapsedTime % 60).padStart(2, "0")} elapsed
                </p>
              </div>
            )}

            {generation.status === "failed" && !currentVideoUrl && (
              <div className="flex flex-col items-center justify-center py-16">
                <div className="w-12 h-12 rounded-full bg-red-50 flex items-center justify-center mb-4">
                  <X className="h-5 w-5 text-red-500" />
                </div>
                <p className="text-[15px] font-medium text-[#171717] mb-1">Generation failed</p>
                <p className="text-[13px] text-[#9CA3AF] mb-4 text-center max-w-sm">{generation.error}</p>
                <button onClick={handleGenerate} className="flex items-center gap-1.5 px-4 py-2 bg-[#171717] text-white text-[13px] font-medium rounded-lg hover:bg-[#2A2A2A] transition-colors">
                  <RefreshCw className="h-3.5 w-3.5" />
                  Retry
                </button>
              </div>
            )}

            {currentVideoUrl && (
              <div className="space-y-4">
                <div className="rounded-xl overflow-hidden bg-black aspect-[9/16] max-h-[500px] mx-auto" style={{ maxWidth: 280 }}>
                  <video ref={videoRef} src={currentVideoUrl} className="w-full h-full object-contain" controls autoPlay loop />
                </div>
                {upscale.videoUrl && (
                  <p className="text-[12px] text-green-600 flex items-center justify-center gap-1">
                    <Check className="h-3.5 w-3.5" />
                    Upscaled {upscaleFactor}x
                  </p>
                )}

                {generation.status === "completed" && !upscale.videoUrl && (
                  <div className="border-t border-[rgba(34,42,53,0.06)] pt-4">
                    <button onClick={() => setShowUpscaleSettings(!showUpscaleSettings)} className="flex items-center gap-1.5 text-[13px] text-[#6B7280] hover:text-[#171717] transition-colors mx-auto">
                      <ArrowUpCircle className="h-3.5 w-3.5" />
                      {showUpscaleSettings ? "Hide upscale" : "Upscale video"}
                    </button>
                    {showUpscaleSettings && (
                      <div className="mt-3 p-4 bg-[#F9FAFB] rounded-xl space-y-3 max-w-xs mx-auto">
                        <div className="flex gap-2">
                          {[2, 4].map((f) => (
                            <button key={f} onClick={() => setUpscaleFactor(f)} className={`flex-1 py-2 text-[13px] font-medium rounded-lg transition-all ${upscaleFactor === f ? "bg-[#171717] text-white" : "bg-white border border-[rgba(34,42,53,0.06)] text-[#6B7280] hover:border-[rgba(34,42,53,0.12)]"}`}>{f}x</button>
                          ))}
                        </div>
                        <button onClick={handleUpscale} disabled={isUpscaling} className="w-full py-2.5 bg-[#171717] text-white text-[13px] font-medium rounded-lg hover:bg-[#2A2A2A] transition-colors disabled:opacity-50 flex items-center justify-center gap-1.5">
                          {isUpscaling ? <><Loader2 className="h-3.5 w-3.5 animate-spin" />Upscaling...</> : <><Zap className="h-3.5 w-3.5" />Upscale {upscaleFactor}x</>}
                        </button>
                      </div>
                    )}
                    {isUpscaling && (
                      <p className="mt-2 text-[12px] text-[#9CA3AF] text-center">
                        Upscaling... {Math.floor(upscaleElapsedTime / 60)}:{String(upscaleElapsedTime % 60).padStart(2, "0")}
                      </p>
                    )}
                    {upscale.status === "failed" && <p className="mt-2 text-[12px] text-red-500 text-center">{upscale.error}</p>}
                  </div>
                )}

                <PostGenActions
                  type="video"
                  outputUrl={currentVideoUrl}
                  generationId={generation.requestId}
                  onRegenerate={() => {
                    setGeneration({ status: 'idle', requestId: null, videoUrl: null, error: null, logs: [], startTime: null });
                  }}
                />
              </div>
            )}
          </div>
        )}
      </div>

      {/* ── Bottom Toolbar ───────────────────────────────────── */}
      <div className="px-5 md:px-7 py-3 bg-[#F9FAFB]/50 border-t border-[rgba(34,42,53,0.06)] rounded-b-2xl flex items-center justify-between gap-3">
        {step === 1 ? (
          <>
            {/* Left: Actor chip + Audio mode toggle */}
            <div className="flex items-center gap-2">
              <button
                onClick={() => setActorPickerOpen(true)}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[rgba(34,42,53,0.06)] bg-white hover:border-[rgba(34,42,53,0.12)] transition-colors text-[13px]"
              >
                {selectedActor ? (
                  <>
                    <div className="w-5 h-5 rounded-full overflow-hidden bg-[#E5E7EB] flex-shrink-0">
                      <img src={selectedActor.image_url} alt="" loading="lazy" className="w-full h-full object-cover" />
                    </div>
                    <span className="text-[#171717] font-medium">1 Actor</span>
                  </>
                ) : (
                  <>
                    <Users className="h-3.5 w-3.5 text-[#9CA3AF]" />
                    <span className="text-[#9CA3AF] font-medium">Add Actor</span>
                  </>
                )}
              </button>

              {/* Audio mode toggle */}
              <div className="flex items-center rounded-lg border border-[rgba(34,42,53,0.06)] bg-white overflow-hidden">
                <button
                  onClick={() => setAudioMode('tts')}
                  className={`px-2.5 py-2 text-[12px] font-medium transition-all ${audioMode === 'tts' ? 'bg-[#171717] text-white' : 'text-[#9CA3AF] hover:text-[#171717]'}`}
                >
                  TTS
                </button>
                <button
                  onClick={() => setAudioMode('upload')}
                  className={`px-2.5 py-2 text-[12px] font-medium transition-all ${audioMode === 'upload' ? 'bg-[#171717] text-white' : 'text-[#9CA3AF] hover:text-[#171717]'}`}
                >
                  Upload
                </button>
              </div>
            </div>

            {/* Right: Char count + Settings gear + Generate */}
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-[#D1D5DB] hidden sm:inline">{scriptText.length} / 5,000</span>

              {/* Settings gear */}
              <div className="relative">
                <button
                  onClick={() => setSettingsOpen(!settingsOpen)}
                  className={`p-2 rounded-lg border transition-colors ${settingsOpen ? 'border-[#171717] bg-[#F3F4F6] text-[#171717]' : 'border-[rgba(34,42,53,0.06)] bg-white text-[#9CA3AF] hover:text-[#171717] hover:border-[rgba(34,42,53,0.12)]'}`}
                >
                  <Settings className="h-3.5 w-3.5" />
                </button>
                {settingsOpen && <SettingsPopover
                  selectedModel={selectedModel}
                  onModelChange={(v) => setSelectedModel(v as LipsyncModel)}
                  models={(selectedActor ? MODELS.filter((m) => m.inputType === "image") : MODELS)}
                  resolution={resolution}
                  onResolutionChange={(v) => setResolution(v as Resolution)}
                  modelInfo={modelInfo}
                  turboMode={turboMode}
                  onTurboChange={setTurboMode}
                  syncMode={syncMode}
                  onSyncModeChange={(v) => setSyncMode(v as SyncMode)}
                  onClose={() => setSettingsOpen(false)}
                />}
              </div>

              <button
                onClick={handleGenerate}
                disabled={isGenerating || (!visualFile && !selectedActor?.image_url) || !audioFile}
                className="w-10 h-10 flex items-center justify-center bg-[#171717] text-white rounded-full hover:bg-[#2A2A2A] transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex-shrink-0"
              >
                <ArrowUp className="h-4 w-4" />
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="flex items-center gap-2">
              {isGenerating && !currentVideoUrl && (
                <span className="text-[13px] text-[#9CA3AF] flex items-center gap-1.5">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  {generation.status === "uploading" ? "Uploading..." : generation.status === "queued" ? "Queued..." : "Generating..."}
                </span>
              )}
              {currentVideoUrl && (
                <>
                  <a
                    href={currentVideoUrl}
                    download="long-form-ugc.mp4"
                    className="flex items-center gap-1.5 px-3 py-2 border border-[rgba(34,42,53,0.06)] rounded-lg text-[13px] text-[#6B7280] hover:border-[rgba(34,42,53,0.12)] hover:text-[#171717] transition-colors"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download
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
  );
}
