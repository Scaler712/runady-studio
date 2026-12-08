"use client";

import Link from "next/link";
import { Heart } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Tool } from "@/lib/tools-registry";

interface ToolCardProps {
  tool: Tool;
  isFavorite: boolean;
  onToggleFavorite: (id: string) => void;
}

const OUTPUT_LABEL: Record<Tool["output"], string> = {
  video: "Video",
  image: "Image",
  audio: "Audio",
  apps: "App",
  ugc: "UGC",
};

export function ToolCard({ tool, isFavorite, onToggleFavorite }: ToolCardProps) {
  const Icon = tool.icon;

  return (
    <Link
      href={tool.href}
      prefetch={false}
      className={cn(
        "group relative flex flex-col overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white p-5",
        "transition-all duration-200",
        "hover:-translate-y-0.5 hover:border-[#171717]/20 hover:shadow-[0_8px_24px_-12px_rgba(23,23,23,0.18)]",
      )}
      aria-label={`Open ${tool.name}`}
    >
      {/* Top row: icon well + favorite */}
      <div className="mb-4 flex items-start justify-between">
        <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#F3F4F6] transition-colors duration-200 group-hover:bg-[#171717]">
          <Icon className="h-[18px] w-[18px] text-[#6B7280] transition-colors duration-200 group-hover:text-white" />
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onToggleFavorite(tool.id);
          }}
          className="grid h-7 w-7 place-items-center rounded-full text-[#9CA3AF] transition-colors hover:bg-[#F3F4F6] hover:text-[#171717]"
          aria-pressed={isFavorite}
          aria-label={isFavorite ? `Remove ${tool.name} from favorites` : `Add ${tool.name} to favorites`}
        >
          <Heart
            className={cn(
              "h-3.5 w-3.5 transition-colors",
              isFavorite ? "fill-rose-500 text-rose-500" : "",
            )}
          />
        </button>
      </div>

      {/* Title row */}
      <div className="mb-1 flex items-center gap-2">
        <h3 className="text-[15px] font-semibold leading-tight text-[#171717]">{tool.name}</h3>
        <span className="rounded-md bg-[#F3F4F6] px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-[#6B7280]">
          {OUTPUT_LABEL[tool.output]}
        </span>
      </div>

      {/* Tagline */}
      {tool.tagline && (
        <p className="mb-4 line-clamp-2 text-[13px] leading-snug text-[#6B7280]">{tool.tagline}</p>
      )}

      {/* Badge row */}
      <div className="mt-auto flex flex-wrap items-center gap-1">
        {tool.cost && (
          <span className="inline-flex items-center gap-1 rounded-full bg-[#F9FAFB] px-2 py-0.5 text-[11px] font-medium text-[#6B7280] ring-1 ring-inset ring-[#E5E7EB]">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
            {tool.cost}
          </span>
        )}
        {tool.categories.slice(0, 2).map((c) => (
          <span
            key={c}
            className="rounded-full bg-[#F9FAFB] px-2 py-0.5 text-[11px] font-medium text-[#6B7280] ring-1 ring-inset ring-[#E5E7EB]"
          >
            {c}
          </span>
        ))}
        {tool.capabilities?.slice(0, 1).map((c) => (
          <span
            key={c}
            className="rounded-full bg-[#F9FAFB] px-2 py-0.5 text-[11px] font-medium text-[#6B7280] ring-1 ring-inset ring-[#E5E7EB]"
          >
            {c}
          </span>
        ))}
      </div>

    </Link>
  );
}
