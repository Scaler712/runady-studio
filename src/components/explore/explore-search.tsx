"use client";

import { Search } from "lucide-react";
import { cn } from "@/lib/utils";

interface ExploreSearchProps {
  value: string;
  onChange: (next: string) => void;
  favoritesOnly: boolean;
  onToggleFavorites: (next: boolean) => void;
}

export function ExploreSearch({
  value,
  onChange,
  favoritesOnly,
  onToggleFavorites,
}: ExploreSearchProps) {
  return (
    <div className="space-y-3">
      <label className="relative block">
        <span className="sr-only">Search tools</span>
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
        <input
          type="search"
          placeholder="Search…"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={cn(
            "w-full rounded-xl bg-white py-2.5 pl-10 pr-3 text-[13px] text-[#171717]",
            "placeholder:text-[#9CA3AF]",
            "border border-[#E5E7EB] transition-colors focus:border-[#171717]/30 focus:outline-none focus:ring-2 focus:ring-[#171717]/5",
          )}
        />
      </label>

      <div className="flex items-center gap-1">
        <TabPill active={!favoritesOnly} onClick={() => onToggleFavorites(false)}>
          All Generators
        </TabPill>
        <TabPill active={favoritesOnly} onClick={() => onToggleFavorites(true)}>
          Favorites
        </TabPill>
      </div>
    </div>
  );
}

function TabPill({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "rounded-lg px-3 py-1.5 text-[13px] font-medium transition-colors",
        active
          ? "bg-[#F3F4F6] text-[#171717]"
          : "text-[#9CA3AF] hover:bg-[#F9FAFB] hover:text-[#171717]",
      )}
    >
      {children}
    </button>
  );
}
