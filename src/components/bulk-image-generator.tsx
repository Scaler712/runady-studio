"use client";

import { useState, useEffect, useRef } from "react";
import {
  Plus,
  Trash2,
  Download,
  Clock,
  Sparkles,
  RefreshCw,
  ZoomIn,
  X,
  Archive,
  Upload,
  Copy,
  Info,
  ArrowLeft,
  ChevronDown,
  Check,
  AlertCircle,
  ArrowUp,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useWorkspace } from "@/context/workspace-context";
import { createGeneration } from "@/lib/supabase/generations";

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
interface PromptItem {
  id: string;
  prompt: string;
  taskId?: string;
  status: "pending" | "queued" | "processing" | "completed" | "failed";
  outputUrl?: string;
  error?: string;
}

const ASPECT_RATIOS = [
  { value: "9:16", label: "9:16 Portrait" },
  { value: "16:9", label: "16:9 Landscape" },
  { value: "1:1", label: "1:1 Square" },
  { value: "4:5", label: "4:5 Instagram" },
];

const RESOLUTIONS = [
  { value: "1K", label: "1K (Fast)" },
  { value: "2K", label: "2K (Balanced)" },
  { value: "4K", label: "4K (High Quality)" },
];

const PROMPT_TEMPLATES = [
  "Professional headshot of a [age] [ethnicity] [gender], natural lighting, clean background",
  "Lifestyle photo of person using [product] at home, warm ambient lighting",
  "Close-up portrait with soft bokeh background, natural expression",
  "Person in modern office setting, professional attire, confident pose",
  "Outdoor portrait with golden hour lighting, casual style",
];

/* ── Component ───────────────────────────────────────────────────────── */
export function BulkImageGenerator() {
  const { user } = useAuth();
  const { workspaceId } = useWorkspace();
  const savedItemIdsRef = useRef<Set<string>>(new Set());

  /* Step state */
  const [step, setStep] = useState<1 | 2>(1);
  const [showInfoTooltip, setShowInfoTooltip] = useState(false);

  /* Form state */
  const [prompts, setPrompts] = useState<PromptItem[]>([
    { id: "1", prompt: "", status: "pending" },
  ]);
  const [aspectRatio, setAspectRatio] = useState("9:16");
  const [resolution, setResolution] = useState("2K");
  const [isGenerating, setIsGenerating] = useState(false);
  const [bulkPromptInput, setBulkPromptInput] = useState("");
  const [showBulkInput, setShowBulkInput] = useState(false);
  const [previewImage, setPreviewImage] = useState<{ url: string; prompt: string } | null>(null);
  const [isDownloadingZip, setIsDownloadingZip] = useState(false);
  const [referenceImage, setReferenceImage] = useState<string | null>(null);
  const [referenceFile, setReferenceFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  /* Elapsed time ticker */
  const [elapsed, setElapsed] = useState(0);
  const hasActiveJobs = prompts.some((p) => p.status === "queued");
  useEffect(() => {
    if (!hasActiveJobs && !isGenerating) {
      setElapsed(0);
      return;
    }
    const t = setInterval(() => setElapsed((p) => p + 1), 1000);
    return () => clearInterval(t);
  }, [hasActiveJobs, isGenerating]);

  /* Poll for status updates */
  useEffect(() => {
    const queuedItems = prompts.filter((p) => p.taskId && p.status === "queued");
    if (queuedItems.length === 0) return;

    const interval = setInterval(async () => {
      const taskIds = queuedItems
        .map((p) => p.taskId)
        .filter(Boolean)
        .join(",");
      if (!taskIds) return;

      try {
        const response = await fetch(`/api/bulk-generate?taskIds=${taskIds}`);
        const data = await response.json();

        if (data.statuses) {
          setPrompts((prev) =>
            prev.map((p) => {
              const statusUpdate = data.statuses.find(
                (s: { taskId: string }) => s.taskId === p.taskId
              );
              if (!statusUpdate) return p;

              return {
                ...p,
                status:
                  statusUpdate.status === "success"
                    ? "completed"
                    : statusUpdate.status === "fail"
                    ? "failed"
                    : statusUpdate.status === "waiting"
                    ? "queued"
                    : p.status,
                outputUrl: statusUpdate.outputUrl || p.outputUrl,
                error: statusUpdate.error || p.error,
              };
            })
          );
        }
      } catch (err) {
        console.error("Failed to poll status:", err);
      }
    }, 3000);

    return () => clearInterval(interval);
  }, [prompts]);

  /* Save completed images to library */
  useEffect(() => {
    if (!user) return;
    const newlyCompleted = prompts.filter(
      (p) =>
        p.status === "completed" &&
        p.outputUrl &&
        !savedItemIdsRef.current.has(p.id)
    );
    for (const item of newlyCompleted) {
      savedItemIdsRef.current.add(item.id);
      createGeneration({
        user_id: user.id,
      workspace_id: workspaceId || undefined,
        type: "image",
        prompt: item.prompt,
        model: "nai-v3-banana-pro",
        status: "completed",
        output_url: item.outputUrl!,
        config: { source: "bulk-image", aspectRatio, resolution },
      });
    }
  }, [prompts, user]);

  /* Prompt management */
  const addPrompt = () => {
    setPrompts((prev) => [
      ...prev,
      { id: String(Date.now()), prompt: "", status: "pending" },
    ]);
  };

  const removePrompt = (id: string) => {
    setPrompts((prev) => prev.filter((p) => p.id !== id));
  };

  const updatePrompt = (id: string, prompt: string) => {
    setPrompts((prev) =>
      prev.map((p) => (p.id === id ? { ...p, prompt } : p))
    );
  };

  const handleBulkAdd = () => {
    const lines = bulkPromptInput.split("\n").filter((line) => line.trim());
    const newPrompts: PromptItem[] = lines.map((line, index) => ({
      id: String(Date.now() + index),
      prompt: line.trim(),
      status: "pending",
    }));
    setPrompts((prev) => [
      ...prev.filter((p) => p.prompt.trim()),
      ...newPrompts,
    ]);
    setBulkPromptInput("");
    setShowBulkInput(false);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 10 * 1024 * 1024) return;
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
    const validPrompts = prompts.filter(
      (p) => p.prompt.trim() && p.status === "pending"
    );
    if (validPrompts.length === 0) return;

    setIsGenerating(true);
    setStep(2);

    try {
      const response = await fetch("/api/bulk-generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: validPrompts.map((p) => ({
            prompt: p.prompt,
            aspectRatio,
          })),
          type: "image",
          defaultModel: "nai-v3-banana-pro",
          defaultAspectRatio: aspectRatio,
          referenceImage: referenceImage || undefined,
        }),
      });

      const data = await response.json();

      if (data.results) {
        setPrompts((prev) =>
          prev.map((p) => {
            const result = data.results.find(
              (r: {
                prompt: string;
                taskId?: string;
                status: string;
                error?: string;
              }) => r.prompt === p.prompt
            );
            if (!result) return p;

            return {
              ...p,
              taskId: result.taskId,
              status: result.status === "queued" ? "queued" : "failed",
              error: result.error,
            };
          })
        );
      }
    } catch (err) {
      console.error("Bulk generation error:", err);
    } finally {
      setIsGenerating(false);
    }
  };

  const downloadAllAsZip = async () => {
    const completed = prompts.filter((p) => p.outputUrl);
    if (completed.length === 0) return;

    setIsDownloadingZip(true);

    try {
      const JSZip = (await import("jszip")).default;
      const zip = new JSZip();

      const { proxyFetch } = await import('@/lib/proxy-fetch');
      for (let i = 0; i < completed.length; i++) {
        const item = completed[i];
        if (!item.outputUrl) continue;

        try {
          const response = await proxyFetch(item.outputUrl);
          const blob = await response.blob();
          const fileName = `image-${i + 1}-${item.prompt
            .slice(0, 30)
            .replace(/[^a-zA-Z0-9]/g, "_")}.png`;
          zip.file(fileName, blob);
        } catch (err) {
          console.error(`Failed to fetch image ${i + 1}:`, err);
        }
      }

      const zipBlob = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(zipBlob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `runady-images-${Date.now()}.zip`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("ZIP creation error:", err);
      for (const item of completed) {
        if (!item.outputUrl) continue;
        window.open(item.outputUrl, "_blank");
        await new Promise((r) => setTimeout(r, 300));
      }
    } finally {
      setIsDownloadingZip(false);
    }
  };

  const resetAll = () => {
    setStep(1);
    setPrompts([{ id: "1", prompt: "", status: "pending" }]);
    savedItemIdsRef.current = new Set();
    setReferenceImage(null);
    setReferenceFile(null);
  };

  const completedCount = prompts.filter((p) => p.status === "completed").length;
  const pendingCount = prompts.filter(
    (p) => p.prompt.trim() && p.status === "pending"
  ).length;
  const queuedCount = prompts.filter((p) => p.status === "queued").length;
  const failedCount = prompts.filter((p) => p.status === "failed").length;
  const totalWithPrompts = prompts.filter((p) => p.prompt.trim()).length;

  const fmtTime = (s: number) =>
    `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

  /* ── Render ─────────────────────────────────────────────────────────── */
  return (
    <>
      <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)]">
        {/* ─ Body ───────────────────────────────────────────────────── */}
        <div className="px-5 md:px-7 py-5">
          {step === 1 ? (
            <div className="space-y-5">
              {/* Reference Image (compact Start Frame style) */}
              <div>
                <p className="text-[12px] font-medium text-[#9CA3AF] mb-2.5">
                  Reference Image <span className="text-[#D1D5DB] font-normal">(Optional — applies to all)</span>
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

              {/* Bulk Paste Toggle */}
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setShowBulkInput(!showBulkInput)}
                  className={`px-3 py-1.5 rounded-full text-[12px] font-medium transition-all flex items-center gap-1.5 ${
                    showBulkInput
                      ? "bg-[#171717] text-white"
                      : "bg-[#F3F4F6] text-[#6B7280] hover:bg-[#E5E7EB]"
                  }`}
                >
                  <Copy className="h-3 w-3" />
                  Paste Multiple
                </button>
                {prompts.length > 1 && (
                  <button
                    onClick={resetAll}
                    className="px-3 py-1.5 rounded-full text-[12px] font-medium bg-[#F3F4F6] text-[#9CA3AF] hover:text-red-500 hover:bg-red-50 transition-all flex items-center gap-1.5"
                  >
                    <RefreshCw className="h-3 w-3" />
                    Reset
                  </button>
                )}
              </div>

              {/* Bulk Paste Area */}
              {showBulkInput && (
                <div className="space-y-2">
                  <textarea
                    value={bulkPromptInput}
                    onChange={(e) => setBulkPromptInput(e.target.value)}
                    placeholder="Paste multiple prompts, one per line..."
                    className="w-full bg-[#F9FAFB] border border-[rgba(34,42,53,0.06)] rounded-xl px-5 py-4 text-[14px] text-[#171717] placeholder:text-[#D1D5DB] focus:outline-none focus:border-[#C15F3C] focus:ring-[#C15F3C]/20 transition-colors resize-none min-h-[100px] font-mono"
                  />
                  <button
                    onClick={handleBulkAdd}
                    disabled={
                      !bulkPromptInput
                        .split("\n")
                        .some((l) => l.trim())
                    }
                    className="w-full py-2 bg-[#171717] text-white text-[13px] font-medium rounded-lg hover:bg-[#2A2A2A] transition-colors disabled:opacity-40"
                  >
                    Add{" "}
                    {
                      bulkPromptInput.split("\n").filter((l) => l.trim())
                        .length
                    }{" "}
                    Prompts
                  </button>
                </div>
              )}

              {/* Prompt List */}
              <div>
                <label className="text-[13px] font-medium text-[#6B7280] mb-2 block">
                  Prompts{" "}
                  <span className="text-[#D1D5DB] font-normal">
                    ({prompts.length})
                  </span>
                </label>
                <div className="space-y-2 max-h-[320px] overflow-y-auto pr-1">
                  {prompts.map((item, index) => (
                    <div key={item.id} className="flex gap-2 items-start">
                      <div className="flex-shrink-0 w-6 h-6 rounded-full bg-[#F3F4F6] flex items-center justify-center text-[11px] text-[#9CA3AF] font-medium mt-1.5">
                        {index + 1}
                      </div>
                      <div className="flex-1">
                        <input
                          type="text"
                          value={item.prompt}
                          onChange={(e) =>
                            updatePrompt(item.id, e.target.value)
                          }
                          placeholder="Enter image prompt..."
                          className="w-full px-3 py-2 bg-[#F9FAFB] border border-[rgba(34,42,53,0.06)] rounded-lg text-[13px] text-[#171717] placeholder:text-[#D1D5DB] focus:outline-none focus:border-[#C15F3C] focus:ring-[#C15F3C]/20 transition-colors"
                        />
                      </div>
                      {prompts.length > 1 && (
                        <button
                          onClick={() => removePrompt(item.id)}
                          className="mt-1.5 p-1 text-[#D1D5DB] hover:text-red-500 transition-colors"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                <button
                  onClick={addPrompt}
                  className="mt-2 w-full py-2 border border-dashed border-[rgba(34,42,53,0.06)] rounded-lg text-[12px] text-[#9CA3AF] hover:text-[#6B7280] hover:border-[rgba(34,42,53,0.12)] transition-colors flex items-center justify-center gap-1.5"
                >
                  <Plus className="h-3 w-3" />
                  Add Another Prompt
                </button>
              </div>

              {/* Quick Templates */}
              <div>
                <label className="text-[11px] text-[#9CA3AF] uppercase tracking-wide font-medium mb-1.5 block">
                  Quick Templates
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {PROMPT_TEMPLATES.slice(0, 3).map((template, i) => (
                    <button
                      key={i}
                      onClick={() => {
                        const emptyPrompt = prompts.find(
                          (p) => !p.prompt.trim() && p.status === "pending"
                        );
                        if (emptyPrompt) {
                          updatePrompt(emptyPrompt.id, template);
                        } else {
                          setPrompts((prev) => [
                            ...prev,
                            {
                              id: String(Date.now()),
                              prompt: template,
                              status: "pending",
                            },
                          ]);
                        }
                      }}
                      className="text-[11px] px-2.5 py-1.5 bg-[#F3F4F6] hover:bg-[#E5E7EB] rounded-full text-[#6B7280] transition-colors"
                    >
                      {template.slice(0, 45)}...
                    </button>
                  ))}
                </div>
              </div>

              {/* Aspect Ratio Pills */}
              <div>
                <label className="text-[13px] font-medium text-[#6B7280] mb-2 block">
                  Aspect Ratio
                </label>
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
            </div>
          ) : (
            /* ── Step 2: Generating / Results ──────────────────────── */
            <div className="mt-3">
              {/* Progress header */}
              {(hasActiveJobs || isGenerating) && (
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 border-[2px] border-[rgba(34,42,53,0.06)] border-t-[#C15F3C] rounded-full animate-spin" />
                    <div>
                      <p className="text-[14px] font-medium text-[#171717]">
                        Generating images...
                      </p>
                      <p className="text-[12px] text-[#9CA3AF]">
                        {completedCount} of {totalWithPrompts} completed •{" "}
                        {fmtTime(elapsed)}
                      </p>
                    </div>
                  </div>
                  {/* Progress bar */}
                  <div className="w-24 h-1.5 bg-[#F3F4F6] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#171717] rounded-full transition-all duration-500"
                      style={{
                        width: `${
                          totalWithPrompts > 0
                            ? (completedCount / totalWithPrompts) * 100
                            : 0
                        }%`,
                      }}
                    />
                  </div>
                </div>
              )}

              {/* All done banner */}
              {!hasActiveJobs &&
                !isGenerating &&
                completedCount > 0 &&
                completedCount === totalWithPrompts && (
                  <div className="flex items-center gap-3 mb-4 p-3 bg-green-50 border border-green-100 rounded-xl">
                    <div className="w-8 h-8 rounded-full bg-green-100 flex items-center justify-center flex-shrink-0">
                      <Check className="h-4 w-4 text-green-600" />
                    </div>
                    <div>
                      <p className="text-[13px] font-medium text-green-800">
                        All {completedCount} images generated successfully
                      </p>
                      <p className="text-[11px] text-green-600">
                        Click any image to preview or download all as ZIP
                      </p>
                    </div>
                  </div>
                )}

              {/* Failed items notice */}
              {failedCount > 0 && !hasActiveJobs && (
                <div className="flex items-center gap-3 mb-4 p-3 bg-red-50 border border-red-100 rounded-xl">
                  <AlertCircle className="h-4 w-4 text-red-500 flex-shrink-0" />
                  <p className="text-[13px] text-red-700">
                    {failedCount} image{failedCount !== 1 ? "s" : ""} failed to
                    generate
                  </p>
                </div>
              )}

              {/* Image Grid */}
              <div className="grid grid-cols-3 gap-3">
                {prompts
                  .filter((p) => p.prompt.trim())
                  .map((item, index) => (
                    <div key={item.id} className="relative group">
                      {item.status === "completed" && item.outputUrl ? (
                        <button
                          onClick={() =>
                            setPreviewImage({
                              url: item.outputUrl!,
                              prompt: item.prompt,
                            })
                          }
                          className="w-full aspect-square rounded-xl overflow-hidden border border-[rgba(34,42,53,0.06)] bg-[#F9FAFB] relative"
                        >
                          <img
                            src={item.outputUrl}
                            alt={item.prompt}
                            loading="lazy"
                            className="w-full h-full object-cover"
                          />
                          <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors flex items-center justify-center">
                            <ZoomIn className="h-5 w-5 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                          </div>
                        </button>
                      ) : item.status === "queued" ? (
                        <div className="w-full aspect-square rounded-xl border border-[rgba(34,42,53,0.06)] bg-[#F9FAFB] flex flex-col items-center justify-center gap-2">
                          <Clock className="h-4 w-4 text-[#D1D5DB] animate-pulse" />
                          <span className="text-[11px] text-[#9CA3AF]">
                            Processing
                          </span>
                        </div>
                      ) : item.status === "failed" ? (
                        <div className="w-full aspect-square rounded-xl border border-red-200 bg-red-50 flex flex-col items-center justify-center gap-2">
                          <AlertCircle className="h-4 w-4 text-red-400" />
                          <span className="text-[11px] text-red-500">
                            Failed
                          </span>
                        </div>
                      ) : (
                        <div className="w-full aspect-square rounded-xl border border-[rgba(34,42,53,0.06)] bg-[#F9FAFB] flex items-center justify-center">
                          <span className="text-[11px] text-[#D1D5DB]">
                            Pending
                          </span>
                        </div>
                      )}
                      {/* Number badge */}
                      <div className="absolute top-2 left-2 w-5 h-5 rounded-full bg-[#171717]/60 backdrop-blur-sm flex items-center justify-center text-[10px] text-white font-medium">
                        {index + 1}
                      </div>
                    </div>
                  ))}
              </div>

              {/* Prompt list (collapsed) */}
              {!hasActiveJobs && !isGenerating && completedCount > 0 && (
                <div className="mt-4 space-y-1">
                  {prompts
                    .filter((p) => p.prompt.trim())
                    .map((item, index) => (
                      <div
                        key={item.id}
                        className="flex items-center gap-2 text-[12px]"
                      >
                        <span className="text-[#D1D5DB] w-4 text-right flex-shrink-0">
                          {index + 1}
                        </span>
                        <span
                          className={`truncate ${
                            item.status === "completed"
                              ? "text-[#6B7280]"
                              : item.status === "failed"
                              ? "text-red-400"
                              : "text-[#9CA3AF]"
                          }`}
                        >
                          {item.prompt}
                        </span>
                        {item.status === "completed" && (
                          <Check className="h-3 w-3 text-green-500 flex-shrink-0" />
                        )}
                        {item.status === "failed" && (
                          <X className="h-3 w-3 text-red-400 flex-shrink-0" />
                        )}
                      </div>
                    ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* ─ Bottom Toolbar ──────────────────────────────────────────── */}
        <div className="px-5 md:px-7 py-3 bg-[#F9FAFB]/50 border-t border-[rgba(34,42,53,0.06)] rounded-b-2xl flex items-center justify-between gap-3">
          {step === 1 ? (
            <>
              <div className="flex items-center gap-3">
                <CustomSelect
                  label="Resolution"
                  value={resolution}
                  options={RESOLUTIONS}
                  onChange={setResolution}
                />
                {pendingCount > 0 && (
                  <span className="text-[11px] text-[#D1D5DB]">{pendingCount} image{pendingCount !== 1 ? 's' : ''}</span>
                )}
              </div>
              <button
                onClick={handleGenerate}
                disabled={isGenerating || pendingCount === 0}
                className="w-10 h-10 flex items-center justify-center bg-[#171717] text-white rounded-full hover:bg-[#2A2A2A] transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex-shrink-0"
              >
                <ArrowUp className="h-4 w-4" />
              </button>
            </>
          ) : (
            <>
              <div className="flex items-center gap-2">
                {hasActiveJobs || isGenerating ? (
                  <span className="text-[13px] text-[#9CA3AF]">
                    Processing {queuedCount} image
                    {queuedCount !== 1 ? "s" : ""}...
                  </span>
                ) : completedCount > 0 ? (
                  <>
                    <button
                      onClick={downloadAllAsZip}
                      disabled={isDownloadingZip}
                      className="flex items-center gap-1.5 px-3 py-2 bg-[#171717] text-white text-[13px] font-medium rounded-lg hover:bg-[#2A2A2A] transition-colors disabled:opacity-50"
                    >
                      {isDownloadingZip ? (
                        <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      ) : (
                        <Archive className="h-3.5 w-3.5" />
                      )}
                      Download ZIP
                    </button>
                    <button
                      onClick={resetAll}
                      className="flex items-center gap-1.5 px-3 py-2 border border-[rgba(34,42,53,0.06)] rounded-lg text-[13px] text-[#6B7280] hover:border-[rgba(34,42,53,0.12)] hover:text-[#171717] transition-colors"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      New Batch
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
      {previewImage && (
        <div
          className="fixed inset-0 bg-black/90 z-50 flex items-center justify-center p-4"
          onClick={() => setPreviewImage(null)}
        >
          <button
            onClick={() => setPreviewImage(null)}
            className="absolute top-4 right-4 p-2 bg-white/10 backdrop-blur-sm rounded-full hover:bg-white/20 transition-colors"
          >
            <X className="h-5 w-5 text-white" />
          </button>
          <div className="max-w-4xl max-h-[90vh] flex flex-col items-center">
            <img
              src={previewImage.url}
              alt={previewImage.prompt}
              loading="lazy"
              className="max-w-full max-h-[80vh] object-contain rounded-lg"
              onClick={(e) => e.stopPropagation()}
            />
            <p className="text-white/80 text-[13px] mt-4 max-w-lg text-center">
              {previewImage.prompt}
            </p>
            <button
              onClick={(e) => {
                e.stopPropagation();
                const a = document.createElement("a");
                a.href = previewImage.url;
                a.download = "runady-image.png";
                a.click();
              }}
              className="mt-4 px-5 py-2.5 bg-white text-[#171717] text-[13px] font-medium rounded-lg flex items-center gap-2 hover:bg-gray-100 transition-colors shadow-lg"
            >
              <Download className="h-4 w-4" />
              Download
            </button>
          </div>
        </div>
      )}
    </>
  );
}
