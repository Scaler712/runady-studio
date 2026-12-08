"use client";

import { useState } from "react";
import { Monitor, Smartphone, Square, Download, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface ExportFormat {
  id: string;
  name: string;
  ratio: string;
  dimensions: string;
  icon: React.ReactNode;
  platforms: string[];
}

const EXPORT_FORMATS: ExportFormat[] = [
  {
    id: "9:16",
    name: "Portrait",
    ratio: "9:16",
    dimensions: "1080x1920",
    icon: <Smartphone className="h-4 w-4" />,
    platforms: ["TikTok", "Reels", "Shorts", "Stories"],
  },
  {
    id: "16:9",
    name: "Landscape",
    ratio: "16:9",
    dimensions: "1920x1080",
    icon: <Monitor className="h-4 w-4" />,
    platforms: ["YouTube", "LinkedIn", "Twitter"],
  },
  {
    id: "1:1",
    name: "Square",
    ratio: "1:1",
    dimensions: "1080x1080",
    icon: <Square className="h-4 w-4" />,
    platforms: ["Instagram Feed", "Facebook", "LinkedIn"],
  },
];

interface ExportFormatsProps {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}

export function ExportFormats({ value, onChange, disabled }: ExportFormatsProps) {
  return (
    <div className="space-y-2">
      <label className="text-[10px] font-medium text-[#9CA3AF] uppercase tracking-widest">Export Format</label>
      <div className="grid grid-cols-3 gap-2">
        {EXPORT_FORMATS.map((format) => (
          <button
            key={format.id}
            onClick={() => onChange(format.id)}
            disabled={disabled}
            className={cn(
              "p-3 rounded-xl border-2 text-left transition-all",
              value === format.id
                ? "border-[#C15F3C] bg-[#C15F3C]/5"
                : "border-[rgba(34,42,53,0.07)] hover:border-[rgba(34,42,53,0.15)]",
              disabled && "opacity-50 cursor-not-allowed"
            )}
          >
            <div className="flex items-center gap-2 mb-1">
              {format.icon}
              <span className="font-medium text-sm">{format.name}</span>
              {value === format.id && (
                <Check className="h-3 w-3 text-[#C15F3C] ml-auto" />
              )}
            </div>
            <div className="text-xs text-[#6B7280]">{format.ratio}</div>
            <div className="text-[10px] text-[#9CA3AF] mt-1">
              {format.platforms.slice(0, 2).join(", ")}
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

interface ExportFormatsCompactProps {
  value: string;
  onChange: (value: string) => void;
}

export function ExportFormatsCompact({ value, onChange }: ExportFormatsCompactProps) {
  return (
    <div className="flex gap-1 bg-[#F3F4F6] rounded-xl p-1">
      {EXPORT_FORMATS.map((format) => (
        <button
          key={format.id}
          onClick={() => onChange(format.id)}
          className={cn(
            "flex-1 px-2 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center justify-center gap-1",
            value === format.id
              ? "bg-white shadow-sm text-[#171717]"
              : "text-[#6B7280] hover:text-[#171717]"
          )}
          title={format.platforms.join(", ")}
        >
          {format.icon}
          {format.ratio}
        </button>
      ))}
    </div>
  );
}

export function getExportDimensions(ratio: string): { width: number; height: number } {
  switch (ratio) {
    case "16:9":
      return { width: 1920, height: 1080 };
    case "1:1":
      return { width: 1080, height: 1080 };
    case "9:16":
    default:
      return { width: 1080, height: 1920 };
  }
}

export function getAspectRatioForModel(ratio: string, _model: string): string {
  // All models use exact ratios
  return ratio;
}
