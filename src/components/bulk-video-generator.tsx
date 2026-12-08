"use client";

import { useState, useEffect, useRef } from "react";
import {
  Video,
  Plus,
  Trash2,
  Loader2,
  Download,
  XCircle,
  Clock,
  Sparkles,
  RefreshCw,
  Play,
  Archive,
  X,
  Check,
  LayoutGrid,
  List,
  Info,
  ArrowLeft,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { VIDEO_MODELS, type VideoModel } from "@/lib/kie-ai";
import { BrandModelSelect, providerToBrand } from "@/components/ui/brand-model-select";
import { useAuth } from "@/hooks/useAuth";
import { useWorkspace } from "@/context/workspace-context";
import { createGeneration } from "@/lib/supabase/generations";

type Mode = "bulk" | "compare";

interface PromptItem {
  id: string;
  prompt: string;
  taskId?: string;
  status: "pending" | "queued" | "processing" | "completed" | "failed";
  outputUrl?: string;
  error?: string;
  model?: string;
}

const ASPECT_RATIOS = [
  { value: "9:16", label: "9:16 (Portrait)" },
  { value: "16:9", label: "16:9 (Landscape)" },
  { value: "1:1", label: "1:1 (Square)" },
];

const DURATIONS = [
  { value: 5, label: "5s" },
  { value: 10, label: "10s" },
  { value: 15, label: "15s" },
];

// Filter to models that work well for bulk generation
const BULK_MODELS = VIDEO_MODELS.filter(m =>
  !m.id.includes("sequence") &&
  !m.id.includes("image") &&
  !m.id.includes("characters")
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
        className="w-full flex items-center justify-between gap-2 px-3 py-1.5 text-[13px] bg-[#F9FAFB] border border-[rgba(34,42,53,0.06)] rounded-lg text-[#171717] hover:border-[rgba(34,42,53,0.12)] focus:outline-none focus:border-[#C15F3C] focus:ring-[#C15F3C]/20 focus:bg-white transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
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

export function BulkVideoGenerator() {
  const { user } = useAuth();
  const { workspaceId } = useWorkspace();
  const savedItemIdsRef = useRef<Set<string>>(new Set());

  // Mode
  const [mode, setMode] = useState<Mode>("bulk");

  // Prompts
  const [prompts, setPrompts] = useState<PromptItem[]>([
    { id: "1", prompt: "", status: "pending" },
  ]);
  const [selectedModel, setSelectedModel] = useState("kling-turbo");
  const [selectedModels, setSelectedModels] = useState<string[]>(["veo-3-1-fast", "kling-turbo"]);
  const [comparePrompt, setComparePrompt] = useState("");
  const [aspectRatio, setAspectRatio] = useState("9:16");
  const [duration, setDuration] = useState(5);
  const [isGenerating, setIsGenerating] = useState(false);
  const [bulkPromptInput, setBulkPromptInput] = useState("");
  const [showBulkInput, setShowBulkInput] = useState(false);
  const [previewVideo, setPreviewVideo] = useState<{ url: string; prompt: string; model?: string } | null>(null);
  const [isDownloadingZip, setIsDownloadingZip] = useState(false);

  // UI
  const [step, setStep] = useState<1 | 2>(1);
  const [showInfoTooltip, setShowInfoTooltip] = useState(false);
  const [resultsExpanded, setResultsExpanded] = useState(true);

  // Poll for status updates
  useEffect(() => {
    const queuedItems = prompts.filter(p => p.taskId && (p.status === "queued" || p.status === "processing"));
    if (queuedItems.length === 0) return;

    const interval = setInterval(async () => {
      const taskIds = queuedItems.map(p => p.taskId).filter(Boolean).join(",");
      if (!taskIds) return;

      try {
        const response = await fetch(`/api/bulk-generate?taskIds=${taskIds}`);
        const data = await response.json();

        if (data.statuses) {
          setPrompts(prev => prev.map(p => {
            const statusUpdate = data.statuses.find((s: { taskId: string }) => s.taskId === p.taskId);
            if (!statusUpdate) return p;

            return {
              ...p,
              status: statusUpdate.status === "success" ? "completed" :
                      statusUpdate.status === "fail" ? "failed" :
                      statusUpdate.status === "waiting" ? "queued" : p.status,
              outputUrl: statusUpdate.outputUrl || p.outputUrl,
              error: statusUpdate.error || p.error,
            };
          }));
        }
      } catch (err) {
        console.error("Poll error:", err);
      }
    }, 5000);

    return () => clearInterval(interval);
  }, [prompts]);

  // Save completed videos to library
  useEffect(() => {
    if (!user) return;
    const newlyCompleted = prompts.filter(
      p => p.status === "completed" && p.outputUrl && !savedItemIdsRef.current.has(p.id)
    );
    for (const item of newlyCompleted) {
      savedItemIdsRef.current.add(item.id);
      createGeneration({
        user_id: user.id,
      workspace_id: workspaceId || undefined,
        type: 'video',
        prompt: item.prompt,
        model: item.model || selectedModel,
        status: 'completed',
        output_url: item.outputUrl!,
        config: { source: 'bulk-video', aspectRatio, duration },
      });
    }
  }, [prompts, user]);

  const addPrompt = () => {
    setPrompts(prev => [
      ...prev,
      { id: String(Date.now()), prompt: "", status: "pending" },
    ]);
  };

  const removePrompt = (id: string) => {
    setPrompts(prev => prev.filter(p => p.id !== id));
  };

  const updatePrompt = (id: string, prompt: string) => {
    setPrompts(prev => prev.map(p => p.id === id ? { ...p, prompt } : p));
  };

  const handleBulkAdd = () => {
    const lines = bulkPromptInput.split("\n").filter(line => line.trim());
    const newPrompts: PromptItem[] = lines.map((line, index) => ({
      id: String(Date.now() + index),
      prompt: line.trim(),
      status: "pending",
    }));
    setPrompts(prev => [...prev.filter(p => p.prompt.trim()), ...newPrompts]);
    setBulkPromptInput("");
    setShowBulkInput(false);
  };

  const toggleModelSelection = (modelId: string) => {
    setSelectedModels(prev =>
      prev.includes(modelId)
        ? prev.filter(m => m !== modelId)
        : [...prev, modelId]
    );
  };

  const handleGenerate = async () => {
    setIsGenerating(true);
    setStep(2);

    try {
      if (mode === "bulk") {
        // Bulk mode: multiple prompts, one model
        const validPrompts = prompts.filter(p => p.prompt.trim() && p.status === "pending");
        if (validPrompts.length === 0) {
          setIsGenerating(false);
          return;
        }

        const response = await fetch("/api/bulk-generate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            items: validPrompts.map(p => ({
              prompt: p.prompt,
              aspectRatio,
              duration,
              model: BULK_MODELS.find(m => m.id === selectedModel)?.paramModel,
            })),
            type: "video",
            defaultModel: BULK_MODELS.find(m => m.id === selectedModel)?.paramModel,
            defaultAspectRatio: aspectRatio,
            defaultDuration: duration,
          }),
        });

        const data = await response.json();

        if (data.results) {
          setPrompts(prev => prev.map(p => {
            const result = data.results.find((r: { prompt: string }) => r.prompt === p.prompt);
            if (!result) return p;
            return {
              ...p,
              taskId: result.taskId,
              status: result.status === "queued" ? "queued" : "failed",
              error: result.error,
              model: selectedModel,
            };
          }));
        }
      } else {
        // Compare mode: one prompt, multiple models
        if (!comparePrompt.trim() || selectedModels.length === 0) {
          setIsGenerating(false);
          return;
        }

        const items = selectedModels.map(modelId => {
          const model = BULK_MODELS.find(m => m.id === modelId);
          return {
            prompt: comparePrompt,
            aspectRatio,
            duration: Math.min(duration, model?.maxDuration || duration),
            model: model?.paramModel,
          };
        });

        const response = await fetch("/api/bulk-generate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            items,
            type: "video",
            defaultAspectRatio: aspectRatio,
            defaultDuration: duration,
          }),
        });

        const data = await response.json();

        if (data.results) {
          const newPrompts: PromptItem[] = data.results.map((result: { taskId?: string; status: string; error?: string }, index: number) => ({
            id: String(Date.now() + index),
            prompt: comparePrompt,
            taskId: result.taskId,
            status: result.status === "queued" ? "queued" : "failed",
            error: result.error,
            model: selectedModels[index],
          }));
          setPrompts(newPrompts);
        }
      }
    } catch (err) {
      console.error("Bulk generation error:", err);
    } finally {
      setIsGenerating(false);
    }
  };

  const downloadAllAsZip = async () => {
    const completed = prompts.filter(p => p.outputUrl);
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
          const modelName = item.model ? `-${item.model}` : "";
          const fileName = `video-${i + 1}${modelName}.mp4`;
          zip.file(fileName, blob);
        } catch (err) {
          console.error(`Failed to fetch video ${i + 1}:`, err);
        }
      }

      const zipBlob = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(zipBlob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `runady-videos-${Date.now()}.zip`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("ZIP creation error:", err);
      for (const item of completed) {
        if (item.outputUrl) window.open(item.outputUrl, "_blank");
      }
    } finally {
      setIsDownloadingZip(false);
    }
  };

  const resetAll = () => {
    setPrompts([{ id: "1", prompt: "", status: "pending" }]);
    setComparePrompt("");
    savedItemIdsRef.current = new Set();
    setStep(1);
  };

  const completedCount = prompts.filter(p => p.status === "completed").length;
  const pendingCount = mode === "bulk"
    ? prompts.filter(p => p.prompt.trim() && p.status === "pending").length
    : (comparePrompt.trim() && selectedModels.length > 0 ? selectedModels.length : 0);
  const queuedCount = prompts.filter(p => p.status === "queued" || p.status === "processing").length;
  const isProcessing = queuedCount > 0 || isGenerating;
  const allDone = step === 2 && !isProcessing && completedCount > 0;
  const hasFailed = prompts.some(p => p.status === "failed");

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
              Bulk Video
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
                <div className="absolute left-0 top-8 z-50 w-72 p-3 bg-[#171717] rounded-lg text-[12px] text-[#E5E5E5] leading-relaxed shadow-lg">
                  <p className="font-medium text-white mb-1">How Bulk Video works</p>
                  <p className="mb-1.5"><strong>Bulk Prompts:</strong> Generate multiple videos from different prompts using one model. Up to 10 per batch.</p>
                  <p><strong>Compare Models:</strong> Test one prompt across multiple models for side-by-side comparison.</p>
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
                    s === step ? 'w-5 bg-[#171717]' : s < step ? 'w-1.5 bg-[#171717]' : 'w-1.5 bg-[#D1D5DB]'
                  }`}
                />
              ))}
            </div>
            {/* Back button (step 2 only, when not processing) */}
            {step === 2 && !isProcessing && (
              <button
                onClick={() => setStep(1)}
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

              {/* Mode Toggle */}
              <div className="flex gap-2">
                {([
                  { key: "bulk" as const, label: "Bulk Prompts", icon: List },
                  { key: "compare" as const, label: "Compare Models", icon: LayoutGrid },
                ] as const).map(({ key, label, icon: Icon }) => (
                  <button
                    key={key}
                    onClick={() => setMode(key)}
                    className={`px-3.5 py-1.5 rounded-full text-[13px] border transition-all flex items-center gap-1.5 ${
                      mode === key
                        ? 'border-[#171717] bg-[#171717] text-white'
                        : 'border-[rgba(34,42,53,0.06)] text-[#6B7280] hover:border-[rgba(34,42,53,0.12)] hover:text-[#171717]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {label}
                  </button>
                ))}
              </div>

              {/* ═══ Bulk Mode ═══ */}
              {mode === "bulk" && (
                <div className="space-y-4">
                  {/* Bulk paste toggle */}
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setShowBulkInput(!showBulkInput)}
                      className="flex items-center gap-1.5 px-3 py-1.5 text-[13px] text-[#6B7280] border border-[rgba(34,42,53,0.06)] rounded-lg hover:border-[rgba(34,42,53,0.12)] hover:text-[#171717] transition-all"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Paste Multiple
                    </button>
                    {prompts.length > 1 && (
                      <button
                        onClick={resetAll}
                        className="flex items-center gap-1.5 px-3 py-1.5 text-[13px] text-red-500 border border-red-200 rounded-lg hover:border-red-300 hover:text-red-600 transition-all"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        Reset
                      </button>
                    )}
                  </div>

                  {/* Bulk paste area */}
                  {showBulkInput && (
                    <div className="space-y-2">
                      <textarea
                        value={bulkPromptInput}
                        onChange={(e) => setBulkPromptInput(e.target.value)}
                        placeholder="Paste multiple prompts, one per line..."
                        rows={4}
                        className="w-full px-5 py-4 bg-[#F9FAFB] border border-[rgba(34,42,53,0.06)] rounded-xl text-[15px] text-[#171717] placeholder:text-[#C0C0C0] focus:outline-none focus:border-[#C15F3C] focus:ring-[#C15F3C]/20 focus:bg-white transition-all resize-none leading-relaxed font-mono"
                      />
                      <button
                        onClick={handleBulkAdd}
                        disabled={!bulkPromptInput.trim()}
                        className="w-full px-4 py-2 bg-[#171717] text-white text-[13px] font-medium rounded-lg hover:bg-[#2A2A2A] transition-all disabled:opacity-30 disabled:cursor-not-allowed"
                      >
                        Add {bulkPromptInput.split("\n").filter(l => l.trim()).length} Prompts
                      </button>
                    </div>
                  )}

                  {/* Prompt list */}
                  <div className="space-y-2 max-h-[320px] overflow-y-auto">
                    {prompts.map((item, index) => (
                      <div key={item.id} className="flex gap-2 items-start">
                        <div className="flex-shrink-0 w-5 h-5 rounded-full bg-[#F3F4F6] flex items-center justify-center text-[10px] text-[#6B7280] font-medium mt-2">
                          {index + 1}
                        </div>
                        <div className="flex-1">
                          {item.status === "pending" ? (
                            <input
                              type="text"
                              value={item.prompt}
                              onChange={(e) => updatePrompt(item.id, e.target.value)}
                              placeholder="Enter video prompt..."
                              className="w-full px-3 py-2 bg-[#F9FAFB] border border-[rgba(34,42,53,0.06)] rounded-lg text-[13px] text-[#171717] placeholder:text-[#C0C0C0] focus:outline-none focus:border-[#C15F3C] focus:ring-[#C15F3C]/20 focus:bg-white transition-all"
                            />
                          ) : (
                            <div className="px-3 py-2 bg-[#F9FAFB] rounded-lg text-[13px] text-[#6B7280] truncate">
                              {item.prompt}
                            </div>
                          )}
                        </div>
                        {item.status === "pending" && prompts.length > 1 && (
                          <button
                            onClick={() => removePrompt(item.id)}
                            className="p-1.5 mt-1.5 text-[#D1D5DB] hover:text-red-500 transition-colors"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>

                  <button
                    onClick={addPrompt}
                    className="w-full py-2 border border-dashed border-[rgba(34,42,53,0.06)] rounded-lg text-[13px] text-[#9CA3AF] hover:border-[rgba(34,42,53,0.12)] hover:text-[#6B7280] transition-all flex items-center justify-center gap-1.5"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Another Prompt
                  </button>
                </div>
              )}

              {/* ═══ Compare Mode ═══ */}
              {mode === "compare" && (
                <div className="space-y-4">
                  {/* Single prompt input */}
                  <div>
                    <p className="text-[13px] font-medium text-[#6B7280] mb-1.5">Video Prompt</p>
                    <textarea
                      value={comparePrompt}
                      onChange={(e) => setComparePrompt(e.target.value)}
                      placeholder="Enter a prompt to test across multiple models..."
                      rows={3}
                      className="w-full px-5 py-4 bg-[#F9FAFB] border border-[rgba(34,42,53,0.06)] rounded-xl text-[15px] text-[#171717] placeholder:text-[#C0C0C0] focus:outline-none focus:border-[#C15F3C] focus:ring-[#C15F3C]/20 focus:bg-white transition-all resize-none leading-relaxed"
                    />
                  </div>

                  {/* Model selection */}
                  <div>
                    <p className="text-[13px] font-medium text-[#6B7280] mb-2">
                      Select Models <span className="text-[#9CA3AF] font-normal">({selectedModels.length} selected)</span>
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      {BULK_MODELS.map(model => (
                        <button
                          key={model.id}
                          onClick={() => toggleModelSelection(model.id)}
                          className={`p-2.5 text-left rounded-xl border transition-all ${
                            selectedModels.includes(model.id)
                              ? "border-[#171717] bg-[#F3F4F6] ring-1 ring-[#171717]"
                              : "border-[rgba(34,42,53,0.06)] hover:border-[rgba(34,42,53,0.12)]"
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <span className="text-[13px]">{model.icon}</span>
                            <span className="text-[13px] font-medium text-[#171717]">{model.name}</span>
                          </div>
                          <div className="text-[11px] text-[#9CA3AF] mt-0.5">
                            {model.provider} • {model.maxDuration}s max
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Step 2: Processing / Results */}
          {step === 2 && (
            <div>
              {/* Processing state */}
              {isProcessing && !completedCount && (
                <div className="py-16 flex flex-col items-center justify-center gap-4">
                  <div className="w-16 h-16 rounded-full border-2 border-[rgba(34,42,53,0.06)] border-t-[#C15F3C] animate-spin" />
                  <div className="text-center">
                    <p className="text-[15px] font-medium text-[#171717]">
                      Generating {queuedCount} video{queuedCount !== 1 ? 's' : ''}...
                    </p>
                    <p className="text-[13px] text-[#9CA3AF] mt-1">
                      {mode === "bulk"
                        ? `Using ${BULK_MODELS.find(m => m.id === selectedModel)?.name || selectedModel}`
                        : `Comparing ${selectedModels.length} models`
                      }
                    </p>
                  </div>
                </div>
              )}

              {/* Results (show as soon as any complete or when all done) */}
              {(completedCount > 0 || hasFailed) && (
                <div className="space-y-4">

                  {/* Progress bar */}
                  {isProcessing && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-[11px] text-[#9CA3AF]">
                        <span>{completedCount} of {prompts.filter(p => p.taskId).length} complete</span>
                        <span className="flex items-center gap-1">
                          <Clock className="h-3 w-3 animate-pulse" />
                          Processing...
                        </span>
                      </div>
                      <div className="h-1.5 bg-[#F3F4F6] rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#171717] rounded-full transition-all duration-500"
                          style={{ width: `${(completedCount / Math.max(prompts.filter(p => p.taskId).length, 1)) * 100}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {/* Bulk mode results list */}
                  {mode === "bulk" && (
                    <div className="space-y-2">
                      {prompts.filter(p => p.taskId).map((item, index) => (
                        <div key={item.id} className="flex items-center gap-3 p-2.5 rounded-xl border border-[rgba(34,42,53,0.06)] bg-[#F9FAFB]/50">
                          {/* Thumbnail / status */}
                          {(item.status === "queued" || item.status === "processing") && (
                            <div className="w-14 h-14 rounded-lg bg-[#F3F4F6] flex items-center justify-center shrink-0">
                              <Loader2 className="h-5 w-5 animate-spin text-[#9CA3AF]" />
                            </div>
                          )}
                          {item.status === "completed" && item.outputUrl && (
                            <button
                              onClick={() => setPreviewVideo({ url: item.outputUrl!, prompt: item.prompt, model: item.model })}
                              className="relative w-14 h-14 rounded-lg overflow-hidden shrink-0 group"
                            >
                              <video src={item.outputUrl} className="w-full h-full object-cover" muted />
                              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                <Play className="h-4 w-4 text-white" />
                              </div>
                            </button>
                          )}
                          {item.status === "failed" && (
                            <div className="w-14 h-14 rounded-lg bg-red-50 flex items-center justify-center shrink-0">
                              <XCircle className="h-5 w-5 text-red-400" />
                            </div>
                          )}

                          {/* Info */}
                          <div className="flex-1 min-w-0">
                            <p className="text-[13px] text-[#171717] truncate">{item.prompt}</p>
                            <p className="text-[11px] text-[#9CA3AF] mt-0.5">
                              {item.status === "completed" && (
                                <span className="text-green-600 flex items-center gap-1 inline-flex">
                                  <Check className="h-3 w-3" /> Done
                                </span>
                              )}
                              {(item.status === "queued" || item.status === "processing") && "Processing..."}
                              {item.status === "failed" && (
                                <span className="text-red-500">{item.error || "Failed"}</span>
                              )}
                            </p>
                          </div>

                          {/* Download button */}
                          {item.status === "completed" && item.outputUrl && (
                            <a
                              href={item.outputUrl}
                              download={`video-${index + 1}.mp4`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-2 text-[#9CA3AF] hover:text-[#171717] transition-colors shrink-0"
                            >
                              <Download className="h-4 w-4" />
                            </a>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Compare mode results grid */}
                  {mode === "compare" && (
                    <div className="grid grid-cols-2 gap-3">
                      {prompts.filter(p => p.taskId).map((item) => {
                        const model = BULK_MODELS.find(m => m.id === item.model);
                        return (
                          <div key={item.id} className="rounded-xl border border-[rgba(34,42,53,0.06)] overflow-hidden bg-[#F9FAFB]/50">
                            <div className="px-3 py-2 border-b border-[rgba(34,42,53,0.06)] flex items-center gap-1.5">
                              <span className="text-[12px]">{model?.icon}</span>
                              <span className="text-[12px] font-medium text-[#171717]">{model?.name || item.model}</span>
                            </div>
                            {(item.status === "queued" || item.status === "processing") && (
                              <div className="aspect-video bg-[#F3F4F6] flex items-center justify-center">
                                <Loader2 className="h-6 w-6 animate-spin text-[#9CA3AF]" />
                              </div>
                            )}
                            {item.status === "completed" && item.outputUrl && (
                              <button
                                onClick={() => setPreviewVideo({ url: item.outputUrl!, prompt: item.prompt, model: model?.name })}
                                className="relative w-full"
                              >
                                <video src={item.outputUrl} className="w-full aspect-video object-cover" muted />
                                <div className="absolute inset-0 flex items-center justify-center bg-black/30 opacity-0 hover:opacity-100 transition-opacity">
                                  <Play className="h-8 w-8 text-white" />
                                </div>
                              </button>
                            )}
                            {item.status === "failed" && (
                              <div className="aspect-video bg-red-50 flex items-center justify-center">
                                <XCircle className="h-6 w-6 text-red-400" />
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* ── Bottom Toolbar ──────────────────────────────────────── */}
        <div className="flex items-center justify-between px-4 md:px-7 py-4 bg-[#F9FAFB]/50 border-t border-[rgba(34,42,53,0.06)] rounded-b-2xl">
          {/* Left side */}
          <div className="flex items-center gap-3">
            {step === 1 && mode === "bulk" && (
              <>
                <BrandModelSelect
                  value={selectedModel}
                  onChange={setSelectedModel}
                  models={BULK_MODELS.map(m => ({ id: m.id, label: m.name, brand: providerToBrand(m.provider) }))}
                  className="w-[200px]"
                />
                <CustomSelect
                  value={aspectRatio}
                  onChange={setAspectRatio}
                  options={ASPECT_RATIOS.map(ar => ({ value: ar.value, label: ar.value }))}
                  className="w-[100px]"
                />
                <CustomSelect
                  value={String(duration)}
                  onChange={(v) => setDuration(Number(v))}
                  options={DURATIONS.map(d => ({ value: String(d.value), label: d.label }))}
                  className="w-[80px]"
                />
              </>
            )}
            {step === 1 && mode === "compare" && (
              <>
                <CustomSelect
                  value={aspectRatio}
                  onChange={setAspectRatio}
                  options={ASPECT_RATIOS.map(ar => ({ value: ar.value, label: ar.value }))}
                  className="w-[100px]"
                />
                <CustomSelect
                  value={String(duration)}
                  onChange={(v) => setDuration(Number(v))}
                  options={DURATIONS.map(d => ({ value: String(d.value), label: d.label }))}
                  className="w-[80px]"
                />
              </>
            )}
            {step === 2 && isProcessing && (
              <div className="text-[13px] text-[#9CA3AF] flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 animate-pulse" />
                {completedCount}/{prompts.filter(p => p.taskId).length} complete
              </div>
            )}
            {step === 2 && !isProcessing && completedCount > 0 && (
              <div className="flex items-center gap-2">
                <button
                  onClick={downloadAllAsZip}
                  disabled={isDownloadingZip}
                  className="px-3 py-1.5 text-[13px] text-[#6B7280] border border-[rgba(34,42,53,0.06)] rounded-lg flex items-center gap-1.5 hover:border-[rgba(34,42,53,0.12)] transition-all disabled:opacity-50"
                >
                  {isDownloadingZip ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Archive className="h-3.5 w-3.5" />
                  )}
                  Download ZIP
                </button>
                <button
                  onClick={resetAll}
                  className="px-3 py-1.5 text-[13px] text-[#6B7280] hover:text-[#171717] flex items-center gap-1.5 transition-colors"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  New Batch
                </button>
              </div>
            )}
          </div>

          {/* Right side: primary action */}
          <div>
            {step === 1 && (
              <button
                onClick={handleGenerate}
                disabled={isGenerating || pendingCount === 0}
                className="px-5 py-2 bg-[#171717] text-white text-[13px] font-medium rounded-lg hover:bg-[#2A2A2A] transition-all disabled:opacity-30 disabled:cursor-not-allowed flex items-center gap-2"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Starting...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-3.5 w-3.5" />
                    Generate {pendingCount} Video{pendingCount !== 1 ? "s" : ""}
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Video Preview Modal */}
      {previewVideo && (
        <div
          className="fixed inset-0 bg-black/90 z-50 flex items-center justify-center p-4"
          onClick={() => setPreviewVideo(null)}
        >
          <button
            onClick={() => setPreviewVideo(null)}
            className="absolute top-4 right-4 p-2 text-white hover:text-gray-300 transition-colors"
          >
            <X className="h-6 w-6" />
          </button>

          <div className="max-w-2xl w-full flex flex-col items-center">
            <video
              src={previewVideo.url}
              className="max-w-full max-h-[70vh] rounded-lg"
              controls
              autoPlay
              onClick={(e) => e.stopPropagation()}
            />
            {previewVideo.model && (
              <p className="text-white text-sm mt-3 font-medium">
                {previewVideo.model}
              </p>
            )}
            <p className="text-white/70 text-xs mt-1 max-w-md text-center">
              {previewVideo.prompt.length > 100
                ? `${previewVideo.prompt.slice(0, 100)}...`
                : previewVideo.prompt
              }
            </p>
            <a
              href={previewVideo.url}
              download="runady-video.mp4"
              onClick={(e) => e.stopPropagation()}
              className="mt-4 px-4 py-2 bg-white text-black rounded-lg flex items-center gap-2 hover:bg-gray-100 transition-colors text-sm font-medium"
            >
              <Download className="h-4 w-4" />
              Download
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
