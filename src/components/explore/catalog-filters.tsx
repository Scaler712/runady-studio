"use client";

import { cn } from "@/lib/utils";
import {
  ASPECT_RATIOS,
  OUTPUT_LABELS,
  OUTPUT_ORDER,
  type AspectRatio,
  type ToolOutput,
} from "@/lib/tools-registry";

interface CatalogFiltersProps {
  output: ToolOutput | null;
  aspect: AspectRatio | null;
  onOutputChange: (next: ToolOutput | null) => void;
  onAspectChange: (next: AspectRatio | null) => void;
  onReset: () => void;
  /** When true, the OUTPUT chip group is omitted (route already filters by output). */
  hideOutput?: boolean;
}

export function CatalogFilters({
  output,
  aspect,
  onOutputChange,
  onAspectChange,
  onReset,
  hideOutput,
}: CatalogFiltersProps) {
  const hasFilter = (!hideOutput && output !== null) || aspect !== null;

  return (
    <aside className="w-full shrink-0 lg:w-56">
      <div className="flex items-center justify-between">
        <h3 className="text-[11px] font-semibold tracking-[0.16em] text-[#9CA3AF]">FILTERS</h3>
        <button
          type="button"
          onClick={onReset}
          disabled={!hasFilter}
          className={cn(
            "text-[11px] font-medium transition-colors",
            hasFilter ? "text-[#6B7280] hover:text-[#171717]" : "text-[#D1D5DB]",
          )}
        >
          Reset
        </button>
      </div>

      {!hideOutput && (
        <FilterGroup label="OUTPUT">
          {OUTPUT_ORDER.map((o) => (
            <FilterChip
              key={o}
              active={output === o}
              onClick={() => onOutputChange(output === o ? null : o)}
            >
              {OUTPUT_LABELS[o]}
            </FilterChip>
          ))}
        </FilterGroup>
      )}

      <FilterGroup label="ASPECT RATIO">
        {ASPECT_RATIOS.map((a) => (
          <FilterChip
            key={a}
            active={aspect === a}
            onClick={() => onAspectChange(aspect === a ? null : a)}
          >
            {a}
          </FilterChip>
        ))}
      </FilterGroup>
    </aside>
  );
}

function FilterGroup({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="mt-6">
      <div className="mb-2 text-[10px] font-semibold tracking-[0.18em] text-[#9CA3AF]">{label}</div>
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </div>
  );
}

function FilterChip({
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
        "rounded-full px-3 py-1 text-[12px] font-medium transition-colors",
        active
          ? "bg-[#171717] text-white"
          : "bg-white text-[#6B7280] ring-1 ring-[#E5E7EB] hover:border-[#171717]/20 hover:text-[#171717]",
      )}
    >
      {children}
    </button>
  );
}
