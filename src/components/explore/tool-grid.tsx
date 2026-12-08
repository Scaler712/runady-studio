"use client";

import { useToolFavorites } from "@/hooks/useToolFavorites";
import type { Tool } from "@/lib/tools-registry";
import { ToolCard } from "./tool-card";

interface ToolGridProps {
  tools: Tool[];
}

export function ToolGrid({ tools }: ToolGridProps) {
  const { isFavorite, toggle } = useToolFavorites();

  if (tools.length === 0) {
    return (
      <div className="flex h-64 flex-col items-center justify-center rounded-2xl border border-dashed border-[#E5E7EB] text-center text-[13px] text-[#9CA3AF]">
        <div className="mb-1 text-[14px] font-medium text-[#171717]">
          No tools match your filters
        </div>
        <div>Try clearing the filter or search term.</div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-3 2xl:grid-cols-4">
      {tools.map((t) => (
        <ToolCard key={t.id} tool={t} isFavorite={isFavorite(t.id)} onToggleFavorite={toggle} />
      ))}
    </div>
  );
}
