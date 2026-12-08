"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { ChevronDown, Check } from "lucide-react";
import { PROVIDER_LOGO_URLS } from "@/components/workflow/configs/video-model-icons";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface BrandModelOption {
  id: string;
  label: string;
  /** Provider/brand key — must match PROVIDER_LOGO_URLS or EXTRA_LOGO_URLS */
  brand: string;
  /** Optional badge text (e.g. "Recommended", "Premium", "Free") */
  badge?: string;
  /** Optional sub-text shown below the label */
  detail?: string;
  /** Group header — options with the same group are grouped together */
  group?: string;
}

interface BrandModelSelectProps {
  value: string;
  onChange: (value: string) => void;
  models: BrandModelOption[];
  label?: string;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
}

// Extra logo URLs not in the workflow icon file
const EXTRA_LOGO_URLS: Record<string, string> = {
  openai: "https://registry.npmmirror.com/@lobehub/icons-static-png/latest/files/dark/openai-color.png",
  veed: "https://cdn.prod.website-files.com/603c87adb15be3cb0b3e9951/64c8eabe52c9be3d6e0bce64_veed-icon-big.png",
  hedra: "https://asset.brandfetch.io/id0DGlMdwu/idhXcv2L7-.png",
  sync: "https://registry.npmmirror.com/@lobehub/icons-static-png/latest/files/dark/sync-color.png",
  lipsyncdev: "https://avatars.githubusercontent.com/u/142654508",
  pixverse: "https://registry.npmmirror.com/@lobehub/icons-static-png/latest/files/dark/pixverse-color.png",
  "nano-banana": "https://registry.npmmirror.com/@lobehub/icons-static-png/latest/files/dark/ideogram-color.png",
  flux: "https://registry.npmmirror.com/@lobehub/icons-static-png/latest/files/dark/flux-color.png",
  omnihuman: "https://raw.githubusercontent.com/lobehub/lobe-icons/refs/heads/master/packages/static-png/dark/bytedance-color.png",
};

function getLogoUrl(brand: string): string | undefined {
  const key = brand.toLowerCase();
  return PROVIDER_LOGO_URLS[key] ?? EXTRA_LOGO_URLS[key];
}

/** Map kie-ai / workflow provider names to logo brand keys */
const PROVIDER_TO_BRAND: Record<string, string> = {
  Google: "veo",
  Kuaishou: "kling",
  Runway: "runway",
  xAI: "grok",
  MiniMax: "hailuo",
  Bytedance: "seedance",
};

export function providerToBrand(provider: string): string {
  return PROVIDER_TO_BRAND[provider] ?? provider.toLowerCase();
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function BrandModelSelect({
  value,
  onChange,
  models,
  label,
  placeholder = "Select model…",
  disabled = false,
  className = "",
}: BrandModelSelectProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  // Close on click outside
  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  const selected = models.find((m) => m.id === value);

  // Group models
  const groups: { header: string | null; items: BrandModelOption[] }[] = [];
  const seen = new Set<string>();
  for (const m of models) {
    const key = m.group ?? "__none__";
    if (!seen.has(key)) {
      seen.add(key);
      groups.push({ header: m.group ?? null, items: models.filter((x) => (x.group ?? "__none__") === key) });
    }
  }

  return (
    <div ref={ref} className={`relative ${className}`}>
      {label && (
        <label className="text-[11px] font-semibold text-[#9CA3AF] uppercase tracking-wide block mb-1.5">
          {label}
        </label>
      )}

      {/* Trigger */}
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen(!open)}
        className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border transition-all text-left ${
          open
            ? "border-[#171717] ring-1 ring-[#171717]"
            : "border-[rgba(34,42,53,0.06)] hover:border-[rgba(34,42,53,0.12)]"
        } bg-white disabled:opacity-50 disabled:cursor-not-allowed`}
      >
        <div className="flex items-center gap-2 min-w-0">
          {selected ? (
            <>
              <BrandLogo brand={selected.brand} size={18} />
              <span className="text-[13px] font-semibold text-[#171717] truncate">{selected.label}</span>
              {selected.badge && <Badge text={selected.badge} />}
            </>
          ) : (
            <span className="text-[13px] text-[#9CA3AF]">{placeholder}</span>
          )}
        </div>
        <ChevronDown className={`h-4 w-4 text-[#9CA3AF] flex-shrink-0 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {/* Dropdown */}
      {open && (
        <div className="absolute z-50 mt-1 w-full bg-white rounded-xl border border-[rgba(34,42,53,0.06)] shadow-lg py-1 max-h-[340px] overflow-y-auto">
          {groups.map((g, gi) => (
            <div key={gi}>
              {g.header && (
                <div className="px-3 pt-2.5 pb-1 text-[10px] font-semibold text-[#9CA3AF] uppercase tracking-wider">
                  {g.header}
                </div>
              )}
              {g.items.map((m) => {
                const isSelected = value === m.id;
                return (
                  <button
                    key={m.id}
                    onClick={() => { onChange(m.id); setOpen(false); }}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-left transition-colors ${
                      isSelected ? "bg-[#F3F4F6]" : "hover:bg-[#F9FAFB]"
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <BrandLogo brand={m.brand} size={16} />
                      <span className="text-[12px] font-medium text-[#171717] truncate">{m.label}</span>
                      {m.badge && <Badge text={m.badge} />}
                    </div>
                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      {m.detail && (
                        <span className="text-[10px] text-[#D1D5DB]">{m.detail}</span>
                      )}
                      {isSelected && <Check className="h-3.5 w-3.5 text-[#171717]" />}
                    </div>
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

function BrandLogo({ brand, size = 16 }: { brand: string; size?: number }) {
  const url = getLogoUrl(brand);
  const [errored, setErrored] = useState(false);
  const handleError = useCallback(() => setErrored(true), []);

  if (!url || errored) {
    return (
      <div
        className="rounded bg-[#F3F4F6] flex items-center justify-center flex-shrink-0"
        style={{ width: size, height: size }}
      >
        <span className="text-[8px] font-bold text-[#9CA3AF]">{brand.slice(0, 2).toUpperCase()}</span>
      </div>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={url}
      alt={brand}
      width={size}
      height={size}
      loading="lazy"
      className="object-contain flex-shrink-0 rounded-sm"
      onError={handleError}
    />
  );
}

function Badge({ text }: { text: string }) {
  // Color variants based on content
  const isRecommended = text.toLowerCase().includes("recommended") || text.toLowerCase().includes("best");
  const isPremium = text.toLowerCase().includes("premium") || text.toLowerCase().includes("pro");
  const isFree = text.toLowerCase().includes("free");

  let colors = "bg-[#F3F4F6] text-[#6B7280]";
  if (isRecommended) colors = "bg-emerald-50 text-emerald-700 border border-emerald-200";
  else if (isPremium) colors = "bg-amber-50 text-amber-700 border border-amber-200";
  else if (isFree) colors = "bg-blue-50 text-blue-600 border border-blue-200";

  return (
    <span className={`px-1.5 py-0.5 text-[9px] font-semibold rounded-full ${colors}`}>
      {text}
    </span>
  );
}
