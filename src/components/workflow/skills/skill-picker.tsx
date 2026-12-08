'use client';

/**
 * SkillPicker — dropdown that lists all available skills, grouped by tag.
 *
 * Used in:
 *   - LLM node config (side panel)
 *   - LLM node inline (compact form factor)
 *
 * Fetches skill list from /api/skills once and caches.
 */

import { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { SkillListEntry } from '@/lib/workflows/skills/types';

// Module-level cache — avoids re-fetching the list across many renders
let _cachedSkills: SkillListEntry[] | null = null;
let _cachePromise: Promise<SkillListEntry[]> | null = null;

async function fetchSkills(): Promise<SkillListEntry[]> {
  if (_cachedSkills) return _cachedSkills;
  if (_cachePromise) return _cachePromise;
  _cachePromise = (async () => {
    const res = await fetch('/api/skills');
    if (!res.ok) throw new Error(`Failed to load skills (${res.status})`);
    const data = await res.json();
    _cachedSkills = data.skills as SkillListEntry[];
    return _cachedSkills;
  })();
  return _cachePromise;
}

export function useSkills() {
  const [skills, setSkills] = useState<SkillListEntry[] | null>(_cachedSkills);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (_cachedSkills) return;
    fetchSkills()
      .then(setSkills)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load skills'));
  }, []);

  return { skills, error };
}

interface SkillPickerProps {
  value?: string;
  onChange: (skillId: string | undefined) => void;
  /** Show a "None" option to allow clearing */
  allowClear?: boolean;
  /** Compact styling for inline use on nodes */
  compact?: boolean;
  /** Optional className */
  className?: string;
}

export function SkillPicker({
  value,
  onChange,
  allowClear = true,
  compact = false,
  className,
}: SkillPickerProps) {
  const { skills, error } = useSkills();

  const selected = skills?.find((s) => s.id === value);

  return (
    <div className={cn('space-y-1', className)}>
      <label
        className={cn(
          'flex items-center gap-1 text-[#888] uppercase tracking-wide',
          compact ? 'text-[9px]' : 'text-[10px] font-medium',
        )}
      >
        <Sparkles className={compact ? 'h-2.5 w-2.5' : 'h-3 w-3'} />
        Skill
      </label>
      <select
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value || undefined)}
        onPointerDownCapture={(e) => e.stopPropagation()}
        className={cn(
          'nodrag nowheel nopan w-full bg-[#222] border border-white/[0.08] rounded-lg',
          'text-[#e0e0e0] outline-none cursor-pointer',
          'focus:border-[#C15F3C] focus:ring-1 focus:ring-[#C15F3C]/20 transition-colors',
          compact ? 'text-[11px] px-2 py-1 h-7' : 'text-[12px] px-2.5 py-1.5',
        )}
        title={selected?.description}
      >
        {allowClear && <option value="">— No skill —</option>}
        {!skills && <option disabled>Loading skills...</option>}
        {error && <option disabled>Error: {error}</option>}
        {skills?.map((s) => (
          <option key={s.id} value={s.id} title={s.description}>
            {s.name}
          </option>
        ))}
      </select>
      {selected && (
        <p
          className={cn(
            'text-[#666] leading-snug',
            compact ? 'text-[10px]' : 'text-[11px]',
          )}
        >
          {selected.description}
        </p>
      )}
    </div>
  );
}
