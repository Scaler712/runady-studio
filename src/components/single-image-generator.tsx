"use client";

import { useState, useEffect, useRef } from "react";
import {
  Download,
  Sparkles,
  RefreshCw,
  ZoomIn,
  Upload,
  X,
  Info,
  ArrowLeft,
  ChevronDown,
  Plus,
  ArrowUp,
} from "lucide-react";
import { IMAGE_MODELS } from "@/lib/workflows/constants";
import { BrandModelSelect } from "@/components/ui/brand-model-select";
import { useAuth } from "@/hooks/useAuth";
import { useWorkspace } from "@/context/workspace-context";
import { createGeneration } from "@/lib/supabase/generations";
import { PostGenActions } from '@/components/post-gen-actions';
import { MissingKeysBanner } from '@/components/missing-keys-banner';

/* ── Inline CustomSelect (matches Smart Ads pattern) ────────────────── */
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
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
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
                  ? "text-[#171717] font-medium"
                  : "text-[#6B7280]"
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

/* ── Constants ───────────────────────────────────────────────────────── */
const ASPECT_RATIOS = [
  { value: "9:16", label: "9:16 Portrait" },
  { value: "16:9", label: "16:9 Landscape" },
  { value: "1:1", label: "1:1 Square" },
];

const RESOLUTIONS = [
  { value: "1K", label: "1K (Fast)" },
  { value: "2K", label: "2K (Balanced)" },
  { value: "4K", label: "4K (High Quality)" },
];

/* ── Component ───────────────────────────────────────────────────────── */
interface SingleImageGeneratorProps {
  onImageGenerated?: (url: string) => void;
}

export function SingleImageGenerator({ onImageGenerated }: SingleImageGeneratorProps) {
  const { user } = useAuth();
  const { workspaceId } = useWorkspace();

  /* Step state */
  const [step, setStep] = useState<1 | 2>(1);
  const [showInfoTooltip, setShowInfoTooltip] = useState(false);

  /* Form state */
  const [prompt, setPrompt] = useState("");
  const [model, setModel] = useState<"nano-banana-2" | "z-image-turbo">("z-image-turbo");
  const [aspectRatio, setAspectRatio] = useState("9:16");
  const [resolution, setResolution] = useState("2K");
  const [referenceImage, setReferenceImage] = useState<string | null>(null);
  const [referenceFile, setReferenceFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  /* Generation state */
  const [taskId, setTaskId] = useState<string | null>(null);
  const [taskProvider, setTaskProvider] = useState<"kie" | "wavespeed">("kie");
  const [status, setStatus] = useState<"idle" | "uploading" | "generating" | "completed" | "failed">("idle");
  const [outputUrl, setOutputUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [savedToLibrary, setSavedToLibrary] = useState(false);

  /* Elapsed time ticker */
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    if (status !== "generating" && status !== "uploading") {
      setElapsed(0);
      return;
    }
    const t = setInterval(() => setElapsed((p) => p + 1), 1000);
    return () => clearInterval(t);
  }, [status]);

  /* Save to library when generation completes */
  useEffect(() => {
    if (savedToLibrary || !outputUrl || !user) return;
    createGeneration({
      user_id: user.id,
      workspace_id: workspaceId || undefined,
      type: "image",
      prompt,
      model,
      status: "completed",
      output_url: outputUrl,
      config: { source: "single-image", aspectRatio, resolution },
    }).then((gen) => {
      if (gen) setSavedToLibrary(true);
    });
  }, [outputUrl, user, savedToLibrary]);

  /* Poll for status */
  useEffect(() => {
    if (!taskId || status !== "generating") return;

    const statusUrl =
      taskProvider === "wavespeed"
        ? `/api/wavespeed/status?taskId=${taskId}`
        : `/api/image-status?taskId=${taskId}`;

    const interval = setInterval(async () => {
      try {
        const response = await fetch(statusUrl);
        const data = await response.json();

        if ((data.status === "completed" || data.status === "success") && data.imageUrl) {
          setOutputUrl(data.imageUrl);
          setStatus("completed");
          onImageGenerated?.(data.imageUrl);
          clearInterval(interval);
        } else if (data.status === "failed" || data.status === "fail") {
          setError(data.error || data.failMsg || "Generation failed");
          setStatus("failed");
          clearInterval(interval);
        }
      } catch (err) {
        console.error("Poll error:", err);
      }
    }, 3000);

    return () => clearInterval(interval);
  }, [taskId, status, taskProvider, onImageGenerated]);

  /* Handlers */
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 50 * 1024 * 1024) {
        setError("Image must be less than 50MB");
        return;
      }
      setReferenceFile(file);
      const reader = new FileReader();
      reader.onload = (ev) => {
        setReferenceImage(ev.target?.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const removeReferenceImage = () => {
    setReferenceImage(null);
    setReferenceFile(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleGenerate = async () => {
    if (!prompt.trim()) {
      setError("Please enter a prompt");
      return;
    }

    setError(null);
    setOutputUrl(null);
    setTaskId(null);
    setStep(2);

    try {
      const body: Record<string, unknown> = {
        prompt,
        aspect_ratio: aspectRatio,
        resolution,
        model,
      };

      // Upload reference image first
      if (referenceFile) {
        setStatus("uploading");
        const formData = new FormData();
        formData.append("file", referenceFile);
        formData.append("fileName", referenceFile.name);

        const uploadRes = await fetch("/api/workflows/upload", {
          method: "POST",
          body: formData,
        });
        const uploadData = await uploadRes.json();

        if (!uploadRes.ok || !uploadData.url) {
          throw new Error(uploadData.error || "Reference image upload failed");
        }

        body.reference_image = uploadData.url;
      }

      setStatus("generating");

      const response = await fetch("/api/generate-image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      const data = await response.json();

      if (!response.ok || data.error) {
        throw new Error(data.error || "Failed to start generation");
      }

      if (data.imageUrl) {
        setOutputUrl(data.imageUrl);
        setStatus("completed");
        onImageGenerated?.(data.imageUrl);
      } else if (data.taskId) {
        setTaskId(data.taskId);
        setTaskProvider(data.provider === "wavespeed" ? "wavespeed" : "kie");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Generation failed");
      setStatus("failed");
    }
  };

  const handleDownload = async () => {
    if (!outputUrl) return;
    const { proxyDownload } = await import('@/lib/proxy-fetch');
    await proxyDownload(outputUrl, `runady-image-${Date.now()}.png`);
  };

  const reset = () => {
    setStep(1);
    setStatus("idle");
    setOutputUrl(null);
    setTaskId(null);
    setError(null);
    setSavedToLibrary(false);
  };

  const isGenerating = status === "generating" || status === "uploading";
  const fmtTime = (s: number) =>
    `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

  /* ── Render ─────────────────────────────────────────────────────────── */
  return (
    <>
      <MissingKeysBanner />
      <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)]">
        {/* ─ Body ───────────────────────────────────────────────────── */}
        <div className="px-5 md:px-7 py-5">
          {step === 1 ? (
            <div>
              {/* Reference Image Upload (compact Start Frame style) */}
              <div className="mb-4">
                <p className="text-[12px] font-medium text-[#9CA3AF] mb-2.5">
                  Reference Image <span className="text-[#D1D5DB] font-normal">(Optional)</span>
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                />
                {referenceImage ? (
                  <div className="relative w-[80px] h-[100px] rounded-xl overflow-hidden bg-[#F3F4F6] group">
                    <img src={referenceImage} alt="Reference" loading="lazy" className="w-full h-full object-cover" />
                    <button
                      onClick={removeReferenceImage}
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

              {/* Prompt */}
              <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Describe the image you want to generate..."
                className="w-full text-[15px] text-[#171717] placeholder:text-[#D1D5DB] outline-none resize-none bg-transparent leading-relaxed min-h-[120px]"
                autoFocus
              />

              {/* Aspect Ratio Pills */}
              <div className="mt-4">
                <div className="flex flex-wrap gap-2">
                  {ASPECT_RATIOS.map((ar) => (
                    <button
                      key={ar.value}
                      onClick={() => setAspectRatio(ar.value)}
                      className={`px-4 py-2 rounded-full text-[13px] font-medium transition-all ${
                        aspectRatio === ar.value
                          ? "bg-[#171717] text-white"
                          : "bg-[#F3F4F6] text-[#6B7280] hover:bg-[#E5E7EB]"
                      }`}
                    >
                      {ar.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Error */}
              {error && (
                <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-xl">
                  <p className="text-sm text-red-600">{error}</p>
                </div>
              )}
            </div>
          ) : (
            /* ── Step 2: Generating / Result ──────────────────────── */
            <div className="mt-3">
              {isGenerating ? (
                <div className="flex flex-col items-center justify-center py-20">
                  <div className="relative mb-6">
                    <div className="w-16 h-16 border-[3px] border-[rgba(34,42,53,0.06)] border-t-[#C15F3C] rounded-full animate-spin" />
                  </div>
                  <p className="text-[15px] font-medium text-[#171717] mb-1">
                    {status === "uploading"
                      ? "Uploading reference image..."
                      : "Generating your image..."}
                  </p>
                  <p className="text-[13px] text-[#9CA3AF]">
                    This usually takes 30–60 seconds
                  </p>
                  <span className="mt-3 text-[12px] text-[#D1D5DB] tabular-nums">
                    {fmtTime(elapsed)}
                  </span>
                </div>
              ) : status === "failed" ? (
                <div className="flex flex-col items-center justify-center py-20">
                  <div className="w-12 h-12 rounded-full bg-red-50 flex items-center justify-center mb-4">
                    <X className="h-5 w-5 text-red-500" />
                  </div>
                  <p className="text-[15px] font-medium text-[#171717] mb-1">
                    Generation Failed
                  </p>
                  <p className="text-[13px] text-[#9CA3AF] max-w-sm text-center">
                    {error || "Something went wrong. Please try again."}
                  </p>
                  <button
                    onClick={reset}
                    className="mt-4 px-4 py-2 bg-[#171717] text-white text-[13px] font-medium rounded-lg hover:bg-[#2A2A2A] transition-colors flex items-center gap-1.5"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Try Again
                  </button>
                </div>
              ) : outputUrl ? (
                <div>
                  <div
                    className="relative w-full rounded-xl border border-[rgba(34,42,53,0.06)] overflow-hidden bg-[#F9FAFB] flex items-center justify-center cursor-pointer"
                    style={{ aspectRatio: aspectRatio.replace(":", "/"), maxHeight: 500 }}
                    onClick={() => setShowPreview(true)}
                  >
                    <img
                      src={outputUrl}
                      alt="Generated"
                      loading="lazy"
                      className="w-full h-full object-contain"
                    />
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setShowPreview(true);
                      }}
                      className="absolute top-3 right-3 p-2 bg-[#171717]/50 backdrop-blur-sm rounded-lg hover:bg-[#171717]/70 transition-colors"
                    >
                      <ZoomIn className="h-4 w-4 text-white" />
                    </button>
                  </div>
                  <p className="text-[11px] text-[#D1D5DB] text-center mt-3">
                    Click image to view full size •{" "}
                    {model === "z-image-turbo"
                      ? "Z-Image Turbo (WaveSpeed)"
                      : "Nano Banana 2"}
                  </p>
                  <PostGenActions
                    type="image"
                    outputUrl={outputUrl}
                    generationId={taskId}
                    onRegenerate={() => {
                      setOutputUrl(null);
                      setTaskId(null);
                    }}
                  />
                </div>
              ) : null}
            </div>
          )}
        </div>

        {/* ─ Bottom Toolbar ──────────────────────────────────────────── */}
        <div className="px-5 md:px-7 py-3 bg-[#F9FAFB]/50 border-t border-[rgba(34,42,53,0.06)] rounded-b-2xl flex items-center justify-between gap-3">
          {step === 1 ? (
            <>
              <div className="flex items-center gap-3">
                <BrandModelSelect
                  value={model}
                  onChange={(v) =>
                    setModel(v as "nano-banana-2" | "z-image-turbo")
                  }
                  models={IMAGE_MODELS.map(m => ({
                    id: m.value,
                    label: m.label,
                    brand: m.value === "nano-banana-2" ? "nano-banana" : "flux",
                  }))}
                  className="w-[200px]"
                />
                <CustomSelect
                  label="Resolution"
                  value={resolution}
                  options={RESOLUTIONS}
                  onChange={setResolution}
                />
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleGenerate}
                  disabled={!prompt.trim()}
                  className="w-10 h-10 flex items-center justify-center bg-[#171717] text-white rounded-full hover:bg-[#2A2A2A] transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex-shrink-0"
                >
                  <ArrowUp className="h-4 w-4" />
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center gap-2">
                {isGenerating ? (
                  <span className="text-[13px] text-[#9CA3AF]">
                    {status === "uploading"
                      ? "Uploading..."
                      : "Processing image..."}
                  </span>
                ) : outputUrl ? (
                  <>
                    <button
                      onClick={handleDownload}
                      className="flex items-center gap-1.5 px-3 py-2 border border-[rgba(34,42,53,0.06)] rounded-lg text-[13px] text-[#6B7280] hover:border-[rgba(34,42,53,0.12)] hover:text-[#171717] transition-colors"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Download
                    </button>
                    <button
                      onClick={reset}
                      className="flex items-center gap-1.5 px-3 py-2 border border-[rgba(34,42,53,0.06)] rounded-lg text-[13px] text-[#6B7280] hover:border-[rgba(34,42,53,0.12)] hover:text-[#171717] transition-colors"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      New Image
                    </button>
                  </>
                ) : null}
              </div>
              <div />
            </>
          )}
        </div>
      </div>

      {/* ─ Fullscreen Preview Modal ────────────────────────────────── */}
      {showPreview && outputUrl && (
        <div
          className="fixed inset-0 bg-black/90 z-50 flex items-center justify-center p-4"
          onClick={() => setShowPreview(false)}
        >
          <button
            onClick={() => setShowPreview(false)}
            className="absolute top-4 right-4 p-2 bg-white/10 backdrop-blur-sm rounded-full hover:bg-white/20 transition-colors"
          >
            <X className="h-5 w-5 text-white" />
          </button>
          <img
            src={outputUrl}
            alt="Preview"
            loading="lazy"
            className="max-w-full max-h-full object-contain"
            onClick={(e) => e.stopPropagation()}
          />
          <button
            onClick={(e) => {
              e.stopPropagation();
              handleDownload();
            }}
            className="absolute bottom-6 left-1/2 -translate-x-1/2 px-5 py-2.5 bg-white text-[#171717] text-[13px] font-medium rounded-lg flex items-center gap-2 hover:bg-gray-100 transition-colors shadow-lg"
          >
            <Download className="h-4 w-4" />
            Download
          </button>
        </div>
      )}
    </>
  );
}
