'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Search } from 'lucide-react';
import { cn } from '@/lib/utils';
import { NODE_CATALOG } from '@/lib/workflows/constants';
import type { NodeCatalogEntry, WorkflowNodeType } from '@/lib/workflows/types';
import { NodeIcon } from './add-node-panel';

// Quick node search palette — opened with "/" on the canvas or by dropping a
// connection on empty space. Keyboard-first: type to filter, arrows to move,
// Enter to insert.

const CATEGORY_LABELS: Record<string, string> = {
  generation: 'AI Generation',
  processing: 'Processing',
  scraping: 'Content Sources',
  input: 'Media & Input',
  control: 'Control',
  output: 'Output',
};

const CATEGORY_ORDER = ['generation', 'processing', 'input', 'scraping', 'control', 'output'];

interface NodeCommandPaletteProps {
  open: boolean;
  onClose: () => void;
  onSelect: (type: WorkflowNodeType) => void;
  /** Optional context line shown under the search input (e.g. "Connect from Video Gen") */
  hint?: string;
}

export function NodeCommandPalette({ open, onClose, onSelect, hint }: NodeCommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);

  const results = useMemo(() => {
    const visible = NODE_CATALOG.filter((n) => !n.hidden);
    const q = query.trim().toLowerCase();
    let filtered: NodeCatalogEntry[];
    if (!q) {
      filtered = visible;
    } else {
      filtered = visible
        .map((n) => {
          const label = n.label.toLowerCase();
          const type = n.type.toLowerCase();
          const desc = n.description.toLowerCase();
          let score = 0;
          if (label.startsWith(q)) score = 4;
          else if (label.includes(q)) score = 3;
          else if (type.includes(q)) score = 2;
          else if (desc.includes(q)) score = 1;
          return { n, score };
        })
        .filter((r) => r.score > 0)
        .sort((a, b) => b.score - a.score)
        .map((r) => r.n);
    }
    // Stable category grouping when not searching; flat ranked list when searching
    if (!q) {
      return CATEGORY_ORDER.flatMap((cat) => filtered.filter((n) => n.category === cat));
    }
    return filtered;
  }, [query]);

  // Reset state via event handlers (close/select), not effects — the input
  // remounts on each open (component returns null when closed), so autoFocus
  // handles focus.
  const reset = useCallback(() => {
    setQuery('');
    setActiveIndex(0);
  }, []);

  const close = useCallback(() => {
    reset();
    onClose();
  }, [reset, onClose]);

  // Keep the active row in view
  useEffect(() => {
    const el = listRef.current?.querySelector<HTMLElement>(`[data-index="${activeIndex}"]`);
    el?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        close();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((i) => Math.min(i + 1, results.length - 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((i) => Math.max(i - 1, 0));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const entry = results[activeIndex];
        if (entry) {
          onSelect(entry.type);
          close();
        }
      }
    },
    [results, activeIndex, onSelect, close],
  );

  // Precompute category headers (only shown when browsing, not searching)
  const rows = useMemo(
    () =>
      results.map((entry, i) => ({
        entry,
        showHeader: !query && (i === 0 || results[i - 1].category !== entry.category),
      })),
    [results, query],
  );

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-start justify-center pt-[18vh] bg-black/40 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="w-[520px] max-w-[calc(100vw-32px)] rounded-2xl bg-[#161618] border border-white/10 shadow-2xl overflow-hidden">
        <div className="flex items-center gap-2.5 px-4 border-b border-white/[0.08]">
          <Search className="h-4 w-4 text-white/40 shrink-0" />
          <input
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={handleKeyDown}
            placeholder="Search nodes…"
            className="flex-1 bg-transparent py-3.5 text-[14px] text-white placeholder:text-white/30 focus:outline-none"
          />
          <kbd className="text-[10px] text-white/30 border border-white/10 rounded px-1.5 py-0.5">esc</kbd>
        </div>
        {hint && (
          <div className="px-4 py-2 text-[11px] text-[#C15F3C] bg-[#C15F3C]/10 border-b border-white/[0.06]">
            {hint}
          </div>
        )}
        <div ref={listRef} className="max-h-[340px] overflow-y-auto py-1.5">
          {results.length === 0 && (
            <p className="px-4 py-6 text-center text-[12px] text-white/35">No nodes match “{query}”</p>
          )}
          {rows.map(({ entry, showHeader }, i) => {
            return (
              <div key={entry.type}>
                {showHeader && (
                  <p className="px-4 pt-2.5 pb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/30">
                    {CATEGORY_LABELS[entry.category] ?? entry.category}
                  </p>
                )}
                <button
                  type="button"
                  data-index={i}
                  onClick={() => {
                    onSelect(entry.type);
                    close();
                  }}
                  onMouseEnter={() => setActiveIndex(i)}
                  className={cn(
                    'w-full flex items-center gap-3 px-4 py-2 text-left transition-colors',
                    i === activeIndex ? 'bg-white/[0.07]' : 'hover:bg-white/[0.04]',
                  )}
                >
                  <span className="w-7 h-7 rounded-lg bg-white/[0.06] flex items-center justify-center shrink-0">
                    <NodeIcon iconName={entry.icon} className="h-3.5 w-3.5 text-white/70" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[13px] text-white/90 leading-tight">{entry.label}</span>
                    <span className="block text-[11px] text-white/35 truncate">{entry.description}</span>
                  </span>
                </button>
              </div>
            );
          })}
        </div>
        <div className="flex items-center gap-3 px-4 py-2 border-t border-white/[0.08] text-[10px] text-white/30">
          <span><kbd className="border border-white/10 rounded px-1">↑↓</kbd> navigate</span>
          <span><kbd className="border border-white/10 rounded px-1">↵</kbd> insert</span>
          <span className="ml-auto">Tip: press <kbd className="border border-white/10 rounded px-1">/</kbd> on the canvas</span>
        </div>
      </div>
    </div>,
    document.body,
  );
}
