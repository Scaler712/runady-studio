"use client";

import { Suspense, useCallback, useMemo } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CatalogFilters } from "./catalog-filters";
import { ExploreSearch } from "./explore-search";
import { ToolGrid } from "./tool-grid";
import { useToolFavorites } from "@/hooks/useToolFavorites";
import {
  ASPECT_RATIOS,
  TOOLS,
  filterTools,
  type AspectRatio,
  type ToolOutput,
} from "@/lib/tools-registry";

interface CatalogPageProps {
  /** Hard-coded output filter for this route. */
  output: ToolOutput;
  title: string;
  subtitle: string;
  /**
   * If set, the page renders this empty-state instead of the grid when
   * there are no tools for the output. Used for /audio (coming soon).
   */
  comingSoon?: { headline: string; body: string };
}

function CatalogContent({ output, title, subtitle, comingSoon }: CatalogPageProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { favorites } = useToolFavorites();

  const aspect = useMemo<AspectRatio | null>(() => {
    const raw = searchParams.get("aspect");
    return raw && (ASPECT_RATIOS as readonly string[]).includes(raw) ? (raw as AspectRatio) : null;
  }, [searchParams]);

  const query = searchParams.get("q") ?? "";
  const favoritesOnly = searchParams.get("favorites") === "1";

  const updateParam = useCallback(
    (key: string, value: string | null) => {
      const next = new URLSearchParams(searchParams.toString());
      if (value === null || value === "") next.delete(key);
      else next.set(key, value);
      const qs = next.toString();
      const path = window.location.pathname;
      router.replace(qs ? `${path}?${qs}` : path, { scroll: false });
    },
    [router, searchParams],
  );

  const filtered = useMemo(
    () =>
      filterTools(TOOLS, {
        output,
        aspect: aspect ?? undefined,
        query,
        favoritesOnly,
        favorites,
      }),
    [output, aspect, query, favoritesOnly, favorites],
  );

  // /audio (and any other coming-soon section): show the empty state up front,
  // skipping all filter UI.
  if (comingSoon && filterTools(TOOLS, { output }).length === 0) {
    return (
      <div className="mx-auto w-full max-w-[1400px] px-4 py-8 sm:px-6 lg:px-8">
        <header className="mb-10">
          <h1 className="text-2xl font-semibold tracking-tight text-[#171717]">{title}</h1>
          <p
            className="mt-1 text-[13px] text-[#9CA3AF]"
            style={{ fontVariantNumeric: "tabular-nums" }}
          >
            {subtitle}
          </p>
        </header>
        <div className="flex h-72 flex-col items-center justify-center rounded-2xl border border-dashed border-[#E5E7EB] bg-white text-center">
          <div className="mb-1 text-[15px] font-semibold text-[#171717]">{comingSoon.headline}</div>
          <div className="max-w-sm text-[13px] text-[#6B7280]">{comingSoon.body}</div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[1400px] px-4 py-8 sm:px-6 lg:px-8">
      <header className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight text-[#171717]">{title}</h1>
        <p
          className="mt-1 text-[13px] text-[#9CA3AF]"
          style={{ fontVariantNumeric: "tabular-nums" }}
        >
          {subtitle}
        </p>
      </header>

      <div className="mb-6 max-w-xl">
        <ExploreSearch
          value={query}
          onChange={(v) => updateParam("q", v || null)}
          favoritesOnly={favoritesOnly}
          onToggleFavorites={(v) => updateParam("favorites", v ? "1" : null)}
        />
      </div>

      <div className="flex flex-col gap-8 lg:flex-row">
        <CatalogFilters
          output={null /* this route is already filtered by output */}
          aspect={aspect}
          onOutputChange={() => {
            /* no-op — output is fixed by route */
          }}
          onAspectChange={(v) => updateParam("aspect", v)}
          onReset={() => {
            const next = new URLSearchParams(searchParams.toString());
            next.delete("aspect");
            const qs = next.toString();
            const path = window.location.pathname;
            router.replace(qs ? `${path}?${qs}` : path, { scroll: false });
          }}
          hideOutput
        />

        <div className="min-w-0 flex-1">
          <ToolGrid tools={filtered} />
        </div>
      </div>
    </div>
  );
}

export function CatalogPage(props: CatalogPageProps) {
  return (
    <Suspense
      fallback={<div className="p-8 text-[13px] text-[#9CA3AF]">Loading catalog…</div>}
    >
      <CatalogContent {...props} />
    </Suspense>
  );
}
