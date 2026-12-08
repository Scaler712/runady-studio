'use client';

/**
 * CharacterBuilder — modal form for creating a new AI character.
 *
 * Fields:
 *   - Basics: name, niche, vibe
 *   - Identity card: age, ethnicity, skin hex, hair, eyes, marks
 *   - Realism keywords (chips)
 *   - Prompt seed (dense paragraph)
 *   - Reference images (uploaded to Supabase storage)
 */

import { useCallback, useRef, useState } from 'react';
import { X as XIcon, Loader2, Upload, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import type { Character } from '@/lib/supabase/characters';

interface CharacterBuilderProps {
  onClose: () => void;
  onCreated: (c: Character) => void;
}

const DEFAULT_REALISM: string[] = [
  'visible pores',
  'peach fuzz',
  'subsurface skin scattering',
  'micro wrinkles',
  'natural skin imperfections',
];

const NICHE_OPTIONS = [
  'fashion', 'lifestyle', 'fitness', 'beauty', 'food', 'travel', 'sports', 'tech', 'other',
];

const VIBE_OPTIONS = [
  'clean girl', 'street', 'editorial', 'luxury', 'athletic', 'cozy', 'bold', 'minimalist', 'other',
];

export function CharacterBuilder({ onClose, onCreated }: CharacterBuilderProps) {
  const [name, setName] = useState('');
  const [niche, setNiche] = useState('');
  const [vibe, setVibe] = useState('');
  const [age, setAge] = useState('');
  const [ethnicity, setEthnicity] = useState('');
  const [skinHex, setSkinHex] = useState('');
  const [hair, setHair] = useState('');
  const [eyes, setEyes] = useState('');
  const [marks, setMarks] = useState('');
  const [signatureAccessory, setSignatureAccessory] = useState('');
  const [realism, setRealism] = useState<string[]>(DEFAULT_REALISM);
  const [realismInput, setRealismInput] = useState('');
  const [promptSeed, setPromptSeed] = useState('');
  const [referenceImages, setReferenceImages] = useState<string[]>([]);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const addRealism = useCallback(() => {
    const v = realismInput.trim();
    if (!v || realism.includes(v)) return;
    setRealism((prev) => [...prev, v]);
    setRealismInput('');
  }, [realismInput, realism]);

  const removeRealism = useCallback((v: string) => {
    setRealism((prev) => prev.filter((k) => k !== v));
  }, []);

  const uploadReference = useCallback(async (file: File) => {
    if (!file.type.startsWith('image/')) {
      toast.error('Image files only');
      return;
    }
    setUploadingImage(true);
    try {
      const fd = new FormData();
      fd.append('file', file, file.name);
      fd.append('fileName', file.name);
      const res = await fetch('/api/workflows/upload', { method: 'POST', body: fd });
      if (!res.ok) throw new Error(`Upload failed (${res.status})`);
      const data = await res.json();
      if (!data.url) throw new Error('No URL returned from upload');
      setReferenceImages((prev) => [...prev, data.url]);
      toast.success('Reference image added');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploadingImage(false);
    }
  }, []);

  const onFilePick = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const f = e.target.files?.[0];
      if (f) void uploadReference(f);
      if (fileInputRef.current) fileInputRef.current.value = '';
    },
    [uploadReference],
  );

  const save = useCallback(async () => {
    if (!name.trim()) {
      toast.error('Name is required');
      return;
    }
    if (!promptSeed.trim()) {
      toast.error('Prompt seed is required');
      return;
    }
    setSaving(true);
    try {
      const identityCard: Record<string, unknown> = {};
      if (age) identityCard.age = Number(age) || age;
      if (ethnicity) identityCard.ethnicity = ethnicity;
      if (skinHex) identityCard.skin_tone_hex = skinHex;
      if (hair) identityCard.hair = { description: hair };
      if (eyes) identityCard.eyes = { description: eyes };
      if (marks) identityCard.distinguishing_marks = marks.split(',').map((s) => s.trim()).filter(Boolean);
      if (signatureAccessory) identityCard.signature_accessory = signatureAccessory;

      const res = await fetch('/api/library/characters', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          niche: niche || null,
          vibe: vibe || null,
          identity_card: identityCard,
          prompt_seed: promptSeed.trim(),
          realism_keywords: realism,
          reference_images: referenceImages,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: `${res.status}` }));
        throw new Error(err.error || `Save failed (${res.status})`);
      }
      const data = await res.json();
      onCreated(data.character as Character);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  }, [name, niche, vibe, age, ethnicity, skinHex, hair, eyes, marks, signatureAccessory, realism, promptSeed, referenceImages, onCreated]);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] bg-[#1a1a1d] border border-white/[0.08] rounded-2xl shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="shrink-0 px-5 py-3.5 border-b border-white/[0.08] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#C15F3C]" />
            <h2 className="text-[15px] font-semibold text-white">New Character</h2>
          </div>
          <button
            onClick={onClose}
            className="w-7 h-7 rounded-lg text-[#888] hover:text-white hover:bg-white/[0.06] flex items-center justify-center"
          >
            <XIcon className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {/* Basics */}
          <Section title="Basics">
            <Field label="Name *">
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Mia"
                className={inputCls}
              />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Niche">
                <select value={niche} onChange={(e) => setNiche(e.target.value)} className={inputCls}>
                  <option value="">—</option>
                  {NICHE_OPTIONS.map((n) => (
                    <option key={n} value={n}>{n}</option>
                  ))}
                </select>
              </Field>
              <Field label="Vibe">
                <select value={vibe} onChange={(e) => setVibe(e.target.value)} className={inputCls}>
                  <option value="">—</option>
                  {VIBE_OPTIONS.map((v) => (
                    <option key={v} value={v}>{v}</option>
                  ))}
                </select>
              </Field>
            </div>
          </Section>

          {/* Identity */}
          <Section title="Identity">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Age">
                <input
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  placeholder="24"
                  className={inputCls}
                />
              </Field>
              <Field label="Ethnicity">
                <input
                  value={ethnicity}
                  onChange={(e) => setEthnicity(e.target.value)}
                  placeholder="mixed Black and Latina"
                  className={inputCls}
                />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Skin tone hex">
                <input
                  value={skinHex}
                  onChange={(e) => setSkinHex(e.target.value)}
                  placeholder="#D4A574"
                  className={inputCls}
                />
              </Field>
              <Field label="Signature accessory">
                <input
                  value={signatureAccessory}
                  onChange={(e) => setSignatureAccessory(e.target.value)}
                  placeholder="gold hoop earrings"
                  className={inputCls}
                />
              </Field>
            </div>
            <Field label="Hair">
              <input
                value={hair}
                onChange={(e) => setHair(e.target.value)}
                placeholder="Dark brown wavy, caramel highlights, mid-chest length"
                className={inputCls}
              />
            </Field>
            <Field label="Eyes">
              <input
                value={eyes}
                onChange={(e) => setEyes(e.target.value)}
                placeholder="Almond, dark brown, long lashes"
                className={inputCls}
              />
            </Field>
            <Field label="Distinguishing marks (comma-separated)">
              <input
                value={marks}
                onChange={(e) => setMarks(e.target.value)}
                placeholder="beauty mark below left eye, small scar on chin"
                className={inputCls}
              />
            </Field>
          </Section>

          {/* Realism keywords */}
          <Section title="Realism keywords">
            <div className="flex flex-wrap gap-1.5 mb-2">
              {realism.map((k) => (
                <span
                  key={k}
                  className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 bg-[#C15F3C]/15 border border-[#C15F3C]/30 text-[#e9a689] rounded-full"
                >
                  {k}
                  <button
                    onClick={() => removeRealism(k)}
                    className="hover:text-white ml-0.5"
                  >
                    <XIcon className="h-2.5 w-2.5" />
                  </button>
                </span>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                value={realismInput}
                onChange={(e) => setRealismInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addRealism();
                  }
                }}
                placeholder="Add keyword (Enter)"
                className={inputCls}
              />
              <button
                onClick={addRealism}
                className="px-3 py-1.5 bg-[#2a2a2e] text-[#ccc] rounded-lg text-[12px] hover:bg-[#333]"
              >
                Add
              </button>
            </div>
          </Section>

          {/* Prompt seed */}
          <Section title="Prompt seed *">
            <p className="text-[11px] text-[#888] mb-1.5">
              One dense paragraph. Injected into every generation for consistency.
            </p>
            <textarea
              value={promptSeed}
              onChange={(e) => setPromptSeed(e.target.value)}
              placeholder="24-year-old mixed Black and Latina woman with warm golden #D4A574 skin tone, dark brown wavy hair with caramel highlights falling to mid-chest, almond-shaped dark brown eyes with long natural lashes, small beauty mark below her left eye, gold hoop earrings always visible, confident casual expression, identity stays locked on reference face across all generations..."
              rows={5}
              className={cn(inputCls, 'font-mono text-[11.5px] leading-relaxed')}
            />
          </Section>

          {/* Reference images */}
          <Section title="Reference images">
            <div className="flex flex-wrap gap-2 mb-2">
              {referenceImages.map((url, i) => (
                <div key={url} className="relative w-16 h-16 rounded-lg overflow-hidden border border-white/[0.08]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={url} alt={`ref ${i}`} className="w-full h-full object-cover" />
                  <button
                    onClick={() =>
                      setReferenceImages((prev) => prev.filter((u) => u !== url))
                    }
                    className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-black/70 text-white flex items-center justify-center"
                  >
                    <XIcon className="h-2.5 w-2.5" />
                  </button>
                </div>
              ))}
              <button
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingImage}
                className="w-16 h-16 rounded-lg border border-dashed border-white/[0.15] flex items-center justify-center text-[#666] hover:border-white/[0.3] hover:text-[#aaa] transition-colors disabled:opacity-40"
              >
                {uploadingImage ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
              </button>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={onFilePick}
              className="hidden"
            />
            <p className="text-[10px] text-[#666]">
              Uploaded to Supabase storage — persistent URLs used in workflows.
            </p>
          </Section>
        </div>

        {/* Footer */}
        <div className="shrink-0 border-t border-white/[0.08] px-5 py-3 flex items-center justify-end gap-2">
          <Button variant="ghost" onClick={onClose} className="text-[#aaa] hover:text-white">
            Cancel
          </Button>
          <Button
            onClick={save}
            disabled={saving || !name.trim() || !promptSeed.trim()}
            className="bg-gradient-to-br from-[#C15F3C] to-[#A8512F] text-white hover:brightness-110 disabled:opacity-40"
          >
            {saving ? <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" /> : null}
            Save character
          </Button>
        </div>
      </div>
    </div>
  );
}

// ────────────────────────────────────────────────────────────────────────────

const inputCls =
  'w-full px-3 py-1.5 bg-[#1f1f22] border border-white/[0.08] rounded-lg text-[12px] text-[#e0e0e0] outline-none focus:border-[#C15F3C] focus:ring-1 focus:ring-[#C15F3C]/20';

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2.5">
      <p className="text-[10px] uppercase tracking-wider text-[#888] font-semibold">{title}</p>
      <div className="space-y-2.5">{children}</div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="text-[11px] text-[#aaa]">{label}</span>
      {children}
    </label>
  );
}
