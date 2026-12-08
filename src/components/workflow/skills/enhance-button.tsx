'use client';

/**
 * EnhanceButton — ✨ button next to prompt textareas on generation nodes.
 *
 * On click: calls /api/router/enhance with the current prompt + target model.
 * Replaces the prompt with the enhanced version. Undoable via normal Cmd+Z
 * since the replacement flows through updateNodeConfig which pushes history.
 */

import { useState, useCallback } from 'react';
import { Sparkles, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

interface EnhanceButtonProps {
  /** Current prompt text */
  prompt: string;
  /** Called with the enhanced prompt after success */
  onEnhanced: (enhancedPrompt: string) => void;
  /** Target model (helps auto-pick the right skill) */
  targetModel?: string;
  /** Explicit skill id (if already selected elsewhere) */
  skillId?: string;
  /** Extra content hints (e.g., ["ugc", "ad"]) */
  contentHints?: string[];
  /** Optional upstream context (character name, product, etc.) */
  context?: string;
  /** Disabled state */
  disabled?: boolean;
  /** Compact styling (for tight node UIs) */
  compact?: boolean;
  /** Custom label (defaults to "Enhance") */
  label?: string;
  className?: string;
}

export function EnhanceButton({
  prompt,
  onEnhanced,
  targetModel,
  skillId,
  contentHints,
  context,
  disabled,
  compact = false,
  label = 'Enhance',
  className,
}: EnhanceButtonProps) {
  const [loading, setLoading] = useState(false);

  const handleClick = useCallback(
    async (e: React.MouseEvent) => {
      e.stopPropagation();
      if (loading) return;
      if (!prompt || !prompt.trim()) {
        toast.error('Write a prompt first, then Enhance');
        return;
      }
      setLoading(true);
      try {
        const res = await fetch('/api/router/enhance', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt,
            skillId,
            targetModel,
            contentHints,
            context,
          }),
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({ error: `${res.status}` }));
          throw new Error(err.error || `Enhance failed (${res.status})`);
        }
        const data = await res.json();
        if (!data.enhanced) {
          throw new Error('Enhance returned empty result');
        }
        onEnhanced(data.enhanced);
        const skillName = data.skillName ? ` · ${data.skillName}` : '';
        toast.success(`Prompt enhanced${skillName}`);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'Enhance failed');
      } finally {
        setLoading(false);
      }
    },
    [prompt, skillId, targetModel, contentHints, context, onEnhanced, loading],
  );

  return (
    <button
      type="button"
      onClick={handleClick}
      onPointerDownCapture={(e) => e.stopPropagation()}
      disabled={disabled || loading}
      className={cn(
        'nodrag inline-flex items-center gap-1 rounded-lg transition-all',
        'bg-gradient-to-br from-[#C15F3C] to-[#A8512F]',
        'text-white font-medium tracking-tight',
        'hover:brightness-110 active:brightness-95',
        'disabled:opacity-40 disabled:cursor-not-allowed',
        'shadow-sm',
        compact ? 'text-[10px] px-2 py-1' : 'text-[11px] px-2.5 py-1.5',
        className,
      )}
      title="Enhance this prompt with AI (✨ Opus 4.6 + matching skill)"
    >
      {loading ? (
        <Loader2 className={compact ? 'h-3 w-3 animate-spin' : 'h-3.5 w-3.5 animate-spin'} />
      ) : (
        <Sparkles className={compact ? 'h-3 w-3' : 'h-3.5 w-3.5'} />
      )}
      <span>{loading ? 'Enhancing…' : label}</span>
    </button>
  );
}
