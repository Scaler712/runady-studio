"use client";

import { useState, useEffect, useRef } from "react";
import {
  Copy,
  Check,
  Loader2,
  ChevronDown,
  Sparkles,
  Zap,
  Shield,
  ArrowUp,
  Settings,
} from "lucide-react";
import { BrandGuardrails } from "@/lib/brand-guardrails";
import { BrandGuardrailsSummary } from "@/components/brand-guardrails-editor";

/* ── Inline CustomSelect (matches Smart Ads / Single Image pattern) ── */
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
const TONE_OPTIONS = [
  { value: "authentic and conversational", label: "Authentic" },
  { value: "enthusiastic and energetic", label: "Energetic" },
  { value: "calm and trustworthy", label: "Trustworthy" },
  { value: "funny and relatable", label: "Funny" },
  { value: "professional and informative", label: "Professional" },
];

const DURATION_OPTIONS = [
  { value: "10", label: "10s (~25w)" },
  { value: "15", label: "15s (~40w)" },
  { value: "20", label: "20s (~50w)" },
  { value: "24", label: "24s (~60w)" },
];

/* ── Types ───────────────────────────────────────────────────────────── */
interface ScriptTemplate {
  id: string;
  name: string;
  description: string;
}

interface ScriptGeneratorProps {
  onScriptGenerated?: (script: string) => void;
  productDescription?: string;
  guardrails?: Partial<BrandGuardrails>;
  onGuardrailsEdit?: () => void;
}

/* ── Component ───────────────────────────────────────────────────────── */
export function ScriptGenerator({
  onScriptGenerated,
  productDescription,
  guardrails,
  onGuardrailsEdit,
}: ScriptGeneratorProps) {
  const [templates, setTemplates] = useState<ScriptTemplate[]>([]);
  const [selectedTemplate, setSelectedTemplate] = useState("problem-solution");
  const [product, setProduct] = useState("");
  const [targetAudience, setTargetAudience] = useState("");
  const [tone, setTone] = useState("authentic and conversational");
  const [duration, setDuration] = useState(24);
  const [customHooks, setCustomHooks] = useState("");
  const [customInstructions, setCustomInstructions] = useState("");
  const [websiteUrl, setWebsiteUrl] = useState("");

  const [generatedScript, setGeneratedScript] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);

  useEffect(() => {
    fetch("/api/generate-script")
      .then((res) => res.json())
      .then((data) => {
        if (data.templates) {
          setTemplates(data.templates);
        }
      })
      .catch(console.error);
  }, []);

  const handleGenerate = async () => {
    setIsGenerating(true);
    setError(null);

    try {
      const response = await fetch("/api/generate-script", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          product,
          productDescription,
          targetAudience,
          tone,
          template: selectedTemplate,
          duration,
          hooks: customHooks || undefined,
          customInstructions: customInstructions || undefined,
          websiteUrl: websiteUrl || undefined,
          guardrails: guardrails || undefined,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to generate script");
      }

      setGeneratedScript(data.script);
      onScriptGenerated?.(data.script);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate script");
    } finally {
      setIsGenerating(false);
    }
  };

  const copyScript = () => {
    navigator.clipboard.writeText(generatedScript);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const extractMainScript = (script: string): string => {
    const mainMatch = script.match(
      /\*\*Main Script\*\*[\s\S]*?(?=\*\*Hook Variations|\*\*Visual|##\s*\d|$)/i
    );

    let cleanScript = "";
    if (mainMatch) {
      cleanScript = mainMatch[0];
    } else {
      const quotedMatch = script.match(/"([^"]+)"/g);
      if (quotedMatch && quotedMatch.length > 0) {
        cleanScript = quotedMatch.map((q) => q.replace(/"/g, "")).join("\n");
      } else {
        cleanScript = script;
      }
    }

    return cleanScript
      .replace(/\*\*Main Script\*\*/gi, "")
      .replace(/\*\*[^*]+\*\*/g, "")
      .replace(/##[^\n]+\n/g, "")
      .replace(/\*[^*]+\*/g, (match) => match.slice(1, -1))
      .replace(/\[.*?\]/g, "")
      .replace(/`[^`]+`/g, (match) => match.slice(1, -1))
      .replace(/^[-*]\s+/gm, "")
      .replace(/^\d+\.\s+/gm, "")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
  };

  const useScript = () => {
    const mainScript = extractMainScript(generatedScript);
    onScriptGenerated?.(mainScript);
  };

  /* ── Render ──────────────────────────────────────────────────────────── */
  return (
    <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)]">
      {/* ─ Body ───────────────────────────────────────────────────────── */}
      <div className="px-5 md:px-7 py-5">
        {/* Template Style Pills */}
        {templates.length > 0 && (
          <div className="mb-4">
            <div className="flex flex-wrap gap-2">
              {templates.map((template) => (
                <button
                  key={template.id}
                  onClick={() => setSelectedTemplate(template.id)}
                  className={`px-4 py-2 rounded-full text-[13px] font-medium transition-all ${
                    selectedTemplate === template.id
                      ? "bg-[#171717] text-white"
                      : "bg-[#F3F4F6] text-[#6B7280] hover:bg-[#E5E7EB]"
                  }`}
                  title={template.description}
                >
                  {template.name}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Borderless Textarea */}
        <textarea
          value={product}
          onChange={(e) => setProduct(e.target.value)}
          placeholder="Describe your product or topic..."
          className="w-full text-[15px] text-[#171717] placeholder:text-[#D1D5DB] outline-none resize-none bg-transparent leading-relaxed min-h-[120px]"
          autoFocus
        />

        {/* Generating State */}
        {isGenerating && (
          <div className="flex items-center gap-2 py-4">
            <Loader2 className="h-4 w-4 animate-spin text-[#9CA3AF]" />
            <span className="text-[13px] text-[#9CA3AF]">
              Generating script with Claude AI...
            </span>
          </div>
        )}

        {/* Error */}
        {error && (
          <div className="mt-3 p-3 bg-red-50 border border-red-200 rounded-xl">
            <p className="text-sm text-red-600">{error}</p>
          </div>
        )}

        {/* Generated Script Output */}
        {generatedScript && !isGenerating && (
          <div className="mt-4">
            <div className="bg-[#F9FAFB] rounded-xl p-4">
              <div className="max-h-[300px] overflow-y-auto whitespace-pre-wrap text-[13px] text-[#171717] leading-relaxed">
                {generatedScript}
              </div>
              <div className="flex items-center gap-2 mt-3 pt-3 border-t border-[rgba(34,42,53,0.06)]">
                <button
                  onClick={copyScript}
                  className="flex items-center gap-1.5 px-3 py-1.5 border border-[rgba(34,42,53,0.06)] rounded-lg text-[13px] text-[#6B7280] hover:border-[rgba(34,42,53,0.12)] hover:text-[#171717] transition-colors"
                >
                  {copied ? (
                    <Check className="h-3.5 w-3.5 text-green-500" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  {copied ? "Copied" : "Copy"}
                </button>
                <button
                  onClick={useScript}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-[#171717] text-white rounded-lg text-[13px] font-medium hover:bg-[#2A2A2A] transition-colors"
                >
                  <Zap className="h-3.5 w-3.5" />
                  Use Main Script
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Advanced Settings Panel (slides open above toolbar) */}
        {showAdvanced && (
          <div className="mt-4 pt-4 border-t border-[rgba(34,42,53,0.06)] space-y-4">
            {/* Target Audience */}
            <div>
              <label className="text-[12px] font-medium text-[#9CA3AF] mb-1.5 block">
                Target Audience
              </label>
              <input
                type="text"
                value={targetAudience}
                onChange={(e) => setTargetAudience(e.target.value)}
                placeholder="e.g., Busy professionals aged 25-40"
                className="w-full px-3 py-2 text-[13px] text-[#171717] placeholder:text-[#D1D5DB] border border-[rgba(34,42,53,0.06)] rounded-lg outline-none focus:border-[rgba(34,42,53,0.15)] transition-colors"
              />
            </div>

            {/* Custom Hooks */}
            <div>
              <label className="text-[12px] font-medium text-[#9CA3AF] mb-1.5 block">
                Custom Hooks
              </label>
              <textarea
                value={customHooks}
                onChange={(e) => setCustomHooks(e.target.value)}
                placeholder="e.g., &quot;I tried every sleep supplement...&quot;"
                className="w-full px-3 py-2 text-[13px] text-[#171717] placeholder:text-[#D1D5DB] border border-[rgba(34,42,53,0.06)] rounded-lg outline-none focus:border-[rgba(34,42,53,0.15)] transition-colors resize-none min-h-[60px]"
              />
            </div>

            {/* Custom Instructions */}
            <div>
              <label className="text-[12px] font-medium text-[#9CA3AF] mb-1.5 block">
                Custom Instructions
              </label>
              <textarea
                value={customInstructions}
                onChange={(e) => setCustomInstructions(e.target.value)}
                placeholder="e.g., Include a specific call-to-action, mention a feature..."
                className="w-full px-3 py-2 text-[13px] text-[#171717] placeholder:text-[#D1D5DB] border border-[rgba(34,42,53,0.06)] rounded-lg outline-none focus:border-[rgba(34,42,53,0.15)] transition-colors resize-none min-h-[60px]"
              />
            </div>

            {/* Website URL */}
            <div>
              <label className="text-[12px] font-medium text-[#9CA3AF] mb-1.5 block">
                Website / Product Page URL
              </label>
              <input
                type="url"
                value={websiteUrl}
                onChange={(e) => setWebsiteUrl(e.target.value)}
                placeholder="https://example.com/product"
                className="w-full px-3 py-2 text-[13px] text-[#171717] placeholder:text-[#D1D5DB] border border-[rgba(34,42,53,0.06)] rounded-lg outline-none focus:border-[rgba(34,42,53,0.15)] transition-colors"
              />
              <p className="text-[11px] text-[#D1D5DB] mt-1">
                Claude will research this page to understand your product
              </p>
            </div>

            {/* Brand Guardrails */}
            {onGuardrailsEdit && (
              <div>
                <label className="text-[12px] font-medium text-[#9CA3AF] mb-1.5 flex items-center gap-1">
                  <Shield className="h-3 w-3" />
                  Brand Guardrails
                </label>
                <BrandGuardrailsSummary
                  guardrails={guardrails || {}}
                  onClick={onGuardrailsEdit}
                />
                <p className="text-[11px] text-[#D1D5DB] mt-1">
                  Define brand voice, forbidden words, and required elements
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* ─ Bottom Toolbar ──────────────────────────────────────────────── */}
      <div className="px-5 md:px-7 py-3 bg-[#F9FAFB]/50 border-t border-[rgba(34,42,53,0.06)] rounded-b-2xl flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <CustomSelect
            label="Tone"
            value={tone}
            options={TONE_OPTIONS}
            onChange={setTone}
          />
          <CustomSelect
            label="Duration"
            value={String(duration)}
            options={DURATION_OPTIONS}
            onChange={(v) => setDuration(Number(v))}
          />
          <button
            type="button"
            onClick={() => setShowAdvanced(!showAdvanced)}
            className={`w-8 h-8 flex items-center justify-center rounded-lg transition-colors ${
              showAdvanced
                ? "bg-[#171717] text-white"
                : "text-[#9CA3AF] hover:text-[#6B7280] hover:bg-[#F3F4F6]"
            }`}
            title="Advanced settings"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
        <button
          onClick={handleGenerate}
          disabled={isGenerating || !product.trim()}
          className="w-10 h-10 flex items-center justify-center bg-[#171717] text-white rounded-full hover:bg-[#2A2A2A] transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex-shrink-0"
        >
          {isGenerating ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <ArrowUp className="h-4 w-4" />
          )}
        </button>
      </div>
    </div>
  );
}
