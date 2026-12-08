'use client';

import { useState, useCallback, useRef, useEffect } from 'react';
import { cn } from '@/lib/utils';

// ---------------------------------------------------------------------------
// InlineTextarea — Editable textarea inside a node
// ---------------------------------------------------------------------------

interface InlineTextareaProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  minRows?: number;
  maxRows?: number;
  label?: string;
  className?: string;
}

export function InlineTextarea({
  value,
  onChange,
  placeholder = 'Type here...',
  minRows = 2,
  maxRows = 8,
  label,
  className,
}: InlineTextareaProps) {
  const [localValue, setLocalValue] = useState(value);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Sync external changes when textarea is not focused
  useEffect(() => {
    if (document.activeElement !== textareaRef.current) {
      setLocalValue(value);
    }
  }, [value]);

  const handleBlur = useCallback(() => {
    if (localValue !== value) {
      onChange(localValue);
    }
  }, [localValue, value, onChange]);

  // Auto-resize textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    const lineHeight = 18; // ~text-[12px] leading
    const minHeight = minRows * lineHeight;
    const maxHeight = maxRows * lineHeight;
    el.style.height = `${Math.min(Math.max(el.scrollHeight, minHeight), maxHeight)}px`;
  }, [localValue, minRows, maxRows]);

  return (
    <div className="space-y-1">
      {label && (
        <p className="text-[10px] font-medium text-[#666] uppercase tracking-wide">{label}</p>
      )}
      <textarea
        ref={textareaRef}
        value={localValue}
        onChange={(e) => setLocalValue(e.target.value)}
        onBlur={handleBlur}
        onWheel={(e) => e.stopPropagation()}
        onPointerDownCapture={(e) => e.stopPropagation()}
        placeholder={placeholder}
        className={cn(
          'nodrag nowheel nopan w-full text-[12px] bg-[#222] border border-white/[0.08] rounded px-2.5 py-2 font-mono',
          'text-[#e0e0e0] placeholder:text-[#666] resize-none outline-none',
          'focus:border-[#C15F3C] focus:ring-1 focus:ring-[#C15F3C]/20 transition-colors',
          'leading-[18px]',
          className,
        )}
        rows={minRows}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// InlineInput — Single-line input inside a node
// ---------------------------------------------------------------------------

interface InlineInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  label?: string;
  type?: string;
  className?: string;
}

export function InlineInput({
  value,
  onChange,
  placeholder = '',
  label,
  type = 'text',
  className,
}: InlineInputProps) {
  const [localValue, setLocalValue] = useState(value);
  const inputRef = useRef<HTMLInputElement>(null);

  // Sync external changes when input is not focused
  useEffect(() => {
    if (document.activeElement !== inputRef.current) {
      setLocalValue(value);
    }
  }, [value]);

  const handleBlur = useCallback(() => {
    if (localValue !== value) {
      onChange(localValue);
    }
  }, [localValue, value, onChange]);

  return (
    <div className="space-y-1">
      {label && (
        <p className="text-[10px] font-medium text-[#666] uppercase tracking-wide">{label}</p>
      )}
      <input
        ref={inputRef}
        type={type}
        value={localValue}
        onChange={(e) => setLocalValue(e.target.value)}
        onBlur={handleBlur}
        onWheel={(e) => e.stopPropagation()}
        onPointerDownCapture={(e) => e.stopPropagation()}
        placeholder={placeholder}
        className={cn(
          'nodrag nowheel nopan w-full text-[12px] bg-[#222] border border-white/[0.08] rounded px-2.5 py-1.5',
          'text-[#e0e0e0] placeholder:text-[#666] outline-none',
          'focus:border-[#C15F3C] focus:ring-1 focus:ring-[#C15F3C]/20 transition-colors',
          className,
        )}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// InlineSelect — Compact dropdown inside a node
// ---------------------------------------------------------------------------

interface InlineSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
  label?: string;
  className?: string;
}

export function InlineSelect({
  value,
  onChange,
  options,
  label,
  className,
}: InlineSelectProps) {
  return (
    <div className="space-y-1">
      {label && (
        <p className="text-[10px] font-medium text-[#666] uppercase tracking-wide">{label}</p>
      )}
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onPointerDownCapture={(e) => e.stopPropagation()}
        className={cn(
          'nodrag nowheel nopan w-full text-[11px] bg-[#222] border border-white/[0.08] rounded px-2 py-1 h-7',
          'text-[#e0e0e0] outline-none cursor-pointer',
          'focus:border-[#C15F3C] focus:ring-1 focus:ring-[#C15F3C]/20 transition-colors',
          'appearance-none bg-[url("data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2212%22%20height%3D%2212%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22%239ca3af%22%20stroke-width%3D%222%22%3E%3Cpath%20d%3D%22m6%209%206%206%206-6%22%2F%3E%3C%2Fsvg%3E")] bg-no-repeat bg-[right_6px_center] pr-6',
          className,
        )}
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  );
}

// ---------------------------------------------------------------------------
// FromInputBadge — Shows when a node reads from upstream
// ---------------------------------------------------------------------------

export function FromInputBadge({ label = 'From connected input' }: { label?: string }) {
  return (
    <div className="flex items-center gap-1.5 px-2.5 py-2 bg-[#C15F3C]/10 border border-[#C15F3C]/20 rounded-xl text-[11px] text-[#C15F3C]">
      <svg className="h-3 w-3 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M5 12h14M12 5l7 7-7 7" />
      </svg>
      <span>{label}</span>
    </div>
  );
}
