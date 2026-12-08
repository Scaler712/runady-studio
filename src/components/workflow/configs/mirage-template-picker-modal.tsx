'use client';

import { useState, useCallback, useEffect, useMemo } from 'react';
import { Search, X, Check, Captions } from 'lucide-react';
import { cn } from '@/lib/utils';
import { MIRAGE_CAPTION_TEMPLATES, type MACaptionTemplate } from '@/lib/mirage';

// ---------------------------------------------------------------------------
// MirageTemplatePickerModal — full-screen overlay for browsing caption templates
// ---------------------------------------------------------------------------

interface MirageTemplatePickerModalProps {
  open: boolean;
  onClose: () => void;
  onSelect: (template: MACaptionTemplate) => void;
  selectedTemplateId?: string;
}

export function MirageTemplatePickerModal({
  open,
  onClose,
  onSelect,
  selectedTemplateId,
}: MirageTemplatePickerModalProps) {
  const [search, setSearch] = useState('');
  const [templates, setTemplates] = useState<MACaptionTemplate[]>(MIRAGE_CAPTION_TEMPLATES);
  const [loading, setLoading] = useState(false);

  // Fetch templates from API on mount
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);

    fetch('/api/workflows/mirage?action=templates')
      .then((res) => res.json())
      .then((data) => {
        if (cancelled) return;
        const fetched = data.templates || [];
        if (fetched.length > 0) {
          setTemplates(fetched);
        }
      })
      .catch(() => {
        // Fallback to hardcoded templates (already set)
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => { cancelled = true; };
  }, [open]);

  const filtered = useMemo(() => {
    if (!search.trim()) return templates;
    const q = search.toLowerCase();
    return templates.filter((t) => t.name.toLowerCase().includes(q));
  }, [templates, search]);

  const handleSelect = useCallback(
    (template: MACaptionTemplate) => {
      onSelect(template);
      onClose();
    },
    [onSelect, onClose],
  );

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />

      {/* Modal */}
      <div className="relative w-full max-w-3xl max-h-[85vh] bg-[#1e1e1e] rounded-2xl shadow-2xl flex flex-col overflow-hidden mx-4">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#333]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#1A1A1A] flex items-center justify-center">
              <Captions className="h-4.5 w-4.5 text-white" />
            </div>
            <div>
              <h2 className="text-[15px] font-semibold text-[#e0e0e0]">Caption Templates</h2>
              <p className="text-[11px] text-[#ABABAB]">
                {templates.length} templates available
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-[#ABABAB] hover:text-[#e0e0e0] hover:bg-[#F8F8F7] rounded-xl transition-all"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Search */}
        <div className="px-6 py-4 border-b border-[#333]">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#ABABAB]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search templates by name..."
              className="w-full pl-10 pr-4 py-2.5 bg-[#222] border border-[#333] rounded-xl text-[13px] text-[#e0e0e0] placeholder:text-[#CDCDCD] focus:outline-none focus:ring-1 focus:ring-[#1A1A1A] focus:border-[#1A1A1A] transition-all"
              autoFocus
            />
            {search && (
              <button
                onClick={() => setSearch('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-0.5 text-[#ABABAB] hover:text-[#e0e0e0]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Template Grid */}
        <div className="flex-1 overflow-y-auto px-6 py-4">
          {loading ? (
            <div className="flex items-center justify-center py-16">
              <div className="animate-spin h-6 w-6 border-2 border-[#1A1A1A] border-t-transparent rounded-full" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <div className="w-12 h-12 rounded-2xl bg-[#F8F8F7] flex items-center justify-center mb-3">
                <Captions className="h-6 w-6 text-[#CDCDCD]" />
              </div>
              <p className="text-[13px] text-[#ABABAB] mb-1">No templates match your search</p>
              <button
                onClick={() => setSearch('')}
                className="text-[12px] text-[#e0e0e0] underline underline-offset-2 hover:no-underline"
              >
                Clear search
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2.5">
              {filtered.map((template) => (
                <TemplateCard
                  key={template.id}
                  template={template}
                  isSelected={template.id === selectedTemplateId}
                  onSelect={() => handleSelect(template)}
                />
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-[#333] flex items-center justify-between">
          <p className="text-[11px] text-[#CDCDCD]">
            {filtered.length} of {templates.length} templates
          </p>
          <p className="text-[11px] text-[#CDCDCD]">
            Powered by Mirage AI
          </p>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// TemplateCard
// ---------------------------------------------------------------------------

function TemplateCard({
  template,
  isSelected,
  onSelect,
}: {
  template: MACaptionTemplate;
  isSelected: boolean;
  onSelect: () => void;
}) {
  const previewUrl = template.preview_url || template.previewUrl || template.thumbnail_url || template.thumbnailUrl;
  const isVideo = previewUrl?.match(/\.(mp4|webm|mov)(\?|$)/i);

  // Proxy external CDN URLs through our API to avoid CORS issues
  const proxiedUrl = previewUrl
    ? `/api/workflows/mirage?action=proxy&url=${encodeURIComponent(previewUrl)}`
    : null;

  return (
    <button
      onClick={onSelect}
      className={cn(
        'group relative flex flex-col items-center gap-1.5 p-2 rounded-xl border-2 transition-all text-left',
        'hover:border-[#1A1A1A] hover:shadow-md',
        isSelected
          ? 'border-[#1A1A1A] bg-[#F8F8F7] shadow-sm'
          : 'border-[#333] bg-[#1e1e1e]',
      )}
    >
      {/* Selected indicator */}
      {isSelected && (
        <div className="absolute top-1.5 right-1.5 z-10 w-4 h-4 rounded-full bg-[#1A1A1A] flex items-center justify-center">
          <Check className="h-2.5 w-2.5 text-white" />
        </div>
      )}

      {/* Preview — compact fixed height, cropped to show caption style */}
      {proxiedUrl ? (
        <div className="w-full h-28 rounded-lg overflow-hidden bg-[#2a2a2a]">
          {isVideo ? (
            <video
              src={proxiedUrl}
              muted
              loop
              playsInline
              autoPlay
              className="w-full h-full object-cover object-bottom"
            />
          ) : (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={proxiedUrl}
              alt={template.name}
              loading="lazy"
              className="w-full h-full object-cover object-bottom"
            />
          )}
        </div>
      ) : (
        <div className="w-full h-28 rounded-lg bg-gradient-to-br from-[#F0F0EF] to-[#E5E5E3] flex items-center justify-center">
          <Captions className="h-6 w-6 text-[#CDCDCD]" />
        </div>
      )}

      {/* Name */}
      <span className="text-[11px] font-medium text-[#e0e0e0] w-full text-center truncate">
        {template.name}
      </span>
    </button>
  );
}
