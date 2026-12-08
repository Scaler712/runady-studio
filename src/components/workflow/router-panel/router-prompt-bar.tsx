'use client';

/**
 * RouterPromptBar — the single input that kicks off the whole Router flow.
 *
 * Surfaces:
 *   - Empty-state hero on the workflow canvas
 *   - ⌘K overlay (Phase 9 — for now, only empty-state)
 *
 * Accepts text brief and/or image drop/paste. On submit:
 *   1. If image present → runs image-deconstruction (Phase 5 adds this)
 *   2. Calls /api/router/plan with brief + optional image context
 *   3. Renders PlanPreviewPanel with the result
 */

import { useState, useCallback, useRef, useEffect } from 'react';
import {
  Sparkles, ImageUp, Loader2, X as XIcon, ArrowRight, Pencil, ListChecks,
  Mic as MicIcon, User, Package, Palette, CircleHelp,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import type { WorkflowPlan } from './types';
import { PlanPreviewPanel } from './plan-preview-panel';
import { loadPrecedents, rankPrecedentsForBrief } from '@/lib/router/plan-precedents';
import { useAgentChatStore } from '@/components/workflow/agent-chat/use-agent-chat-store';

// ────────────────────────────────────────────────────────────────────────────
// Structured-form types + helpers

type IntakeMode = 'quick' | 'form';
type FormPlatform = 'tiktok' | 'reels' | 'shorts' | 'youtube' | 'instagram-feed';
type FormLength = '15' | '30' | '45' | '60';
type FormFramework = '' | 'PAS' | 'Before/After' | 'Founder story' | 'Us vs Them' | 'Show/Demo' | 'Social proof' | 'Receipts' | 'AIDA';

interface FormState {
  productName: string;
  productUrl: string;
  platform: FormPlatform;
  length: FormLength;
  framework: FormFramework;
  tone: string;
  additionalContext: string;
}

const DEFAULT_FORM: FormState = {
  productName: '',
  productUrl: '',
  platform: 'tiktok',
  length: '30',
  framework: '',
  tone: '',
  additionalContext: '',
};

const PLATFORM_META: Record<FormPlatform, { label: string; aspectHint: string }> = {
  tiktok: { label: 'TikTok', aspectHint: '9:16' },
  reels: { label: 'Instagram Reels', aspectHint: '9:16' },
  shorts: { label: 'YouTube Shorts', aspectHint: '9:16' },
  youtube: { label: 'YouTube', aspectHint: '16:9' },
  'instagram-feed': { label: 'Instagram Feed', aspectHint: '1:1 or 9:16' },
};

const MODE_STORAGE_KEY = 'router-intake-mode';

/** Compose a high-signal brief string from the structured form fields. */
function buildBriefFromForm(f: FormState): string {
  const lines: string[] = [];
  if (f.framework) lines.push(`${f.framework}:`);
  if (f.productName) lines.push(`Product: ${f.productName}`);
  if (f.productUrl) lines.push(`URL: ${f.productUrl}`);
  const platMeta = PLATFORM_META[f.platform];
  lines.push(`Platform: ${platMeta.label} (${platMeta.aspectHint}, ${f.length}s)`);
  if (f.tone) lines.push(`Tone: ${f.tone}`);
  if (f.additionalContext) {
    lines.push('');
    lines.push('Additional context:');
    lines.push(f.additionalContext);
  }
  return lines.join('\n');
}

function isFormReady(f: FormState): boolean {
  return !!(f.productName.trim() || f.productUrl.trim() || f.additionalContext.trim());
}

/** Shared input/textarea/select styling for the structured form fields. */
const FORM_INPUT_CLS = 'w-full h-9 px-2.5 bg-[#222] border border-white/[0.08] rounded-lg text-[12px] text-[#e0e0e0] placeholder:text-[#555] outline-none focus:border-[#C15F3C] focus:ring-1 focus:ring-[#C15F3C]/20 transition-colors disabled:opacity-50';

interface RouterPromptBarProps {
  /** Called after the user hits "Build on Canvas" (Phase 4 wires materialization).
   *  Receives the plan plus the original brief that produced it so the caller
   *  can record it as a precedent. */
  onMaterialize?: (plan: WorkflowPlan, brief: string) => void;
  /** Active workspace id — used to scope localStorage plan precedents so the
   *  Router can be seeded with past plans that worked for similar briefs. */
  workspaceId?: string | null;
  /** Customize placeholder */
  placeholder?: string;
  /** Additional className for the wrapper */
  className?: string;
}

/** Quick-action prefixes shown when an image is attached. */
const QUICK_ACTIONS: { label: string; prefix: string }[] = [
  { label: 'Recreate', prefix: 'Recreate this image faithfully' },
  { label: 'Variations', prefix: 'Generate 4 visual variations of this image keeping the subject and aesthetic consistent' },
  { label: 'Make video', prefix: 'Generate a short video in the style of this reference image' },
  { label: 'Save as character', prefix: 'Build a reusable AI influencer character based on this image' },
];

/**
 * Framework chips — user-selectable script frameworks. The Router reads these
 * prefixes (see system-prompt.ts rule #14) and directs the Scriptwriter LLM
 * accordingly. Shown whenever the user has typed a brief OR attached an image.
 */
const FRAMEWORK_CHIPS: { label: string; prefix: string; hint: string }[] = [
  { label: 'UGC PAS', prefix: 'UGC PAS', hint: 'Problem → Agitate → Solve' },
  { label: 'Before/After', prefix: 'Before/After', hint: 'Show the contrast' },
  { label: 'Founder story', prefix: 'Founder story', hint: 'Origin / obsession / sacrifice' },
  { label: 'Us vs Them', prefix: 'Us vs Them', hint: 'Competitor contrast' },
  { label: 'Show/Demo', prefix: 'Show/Demo', hint: 'Visual-first demonstration' },
];

export function RouterPromptBar({
  onMaterialize,
  workspaceId,
  placeholder = 'Describe what you want to make, or drop an image…',
  className,
}: RouterPromptBarProps) {
  const [brief, setBrief] = useState('');
  // Hand brief to the Agent panel when it opens, so the user doesn't lose
  // what they typed here. We can't subscribe to isOpen transitions cleanly
  // (the panel can be opened from launcher pill or ⌘K), so we hook into
  // the store directly: whenever isOpen flips to true and we have a brief,
  // park it in pendingDraft and clear our local state.
  const agentIsOpen = useAgentChatStore((s) => s.isOpen);
  const setPendingDraft = useAgentChatStore((s) => s.setPendingDraft);
  const briefRef = useRef('');
  briefRef.current = brief;
  useEffect(() => {
    if (!agentIsOpen) return;
    const text = briefRef.current.trim();
    if (!text) return;
    setPendingDraft(text);
    setBrief('');
  }, [agentIsOpen, setPendingDraft]);

  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [plan, setPlan] = useState<WorkflowPlan | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);

  // Asset state — image classification (pre-submit) + audio voice-clone clip.
  const [imageRole, setImageRole] = useState<{
    role: 'character' | 'product' | 'style';
    descriptor: string;
    confidence: 'low' | 'medium' | 'high';
  } | null>(null);
  const [classifyingImage, setClassifyingImage] = useState(false);
  const [imageHttpUrl, setImageHttpUrl] = useState<string | null>(null);

  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [audioDuration, setAudioDuration] = useState<number | null>(null);
  const [audioHttpUrl, setAudioHttpUrl] = useState<string | null>(null);
  const [uploadingAudio, setUploadingAudio] = useState(false);

  // Intake mode — quick (free-text textarea) or form (structured fields).
  // Persisted in localStorage so the user's last preference sticks across sessions.
  const [mode, setMode] = useState<IntakeMode>('quick');
  const [form, setForm] = useState<FormState>(DEFAULT_FORM);
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const stored = window.localStorage.getItem(MODE_STORAGE_KEY);
      if (stored === 'form' || stored === 'quick') setMode(stored);
    } catch {
      // localStorage unavailable (private mode, SSR) — silently use default
    }
  }, []);
  const switchMode = useCallback((next: IntakeMode) => {
    setMode(next);
    try {
      window.localStorage.setItem(MODE_STORAGE_KEY, next);
    } catch {
      // ignore
    }
  }, []);
  const updateForm = useCallback(
    <K extends keyof FormState>(key: K, value: FormState[K]) => {
      setForm((prev) => ({ ...prev, [key]: value }));
    },
    [],
  );

  const setFromFile = useCallback((file: File) => {
    if (!file.type.startsWith('image/')) {
      toast.error('Only image files are supported');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      toast.error('Image too large (max 8 MB)');
      return;
    }
    setImageFile(file);
    setImageRole(null);
    setImageHttpUrl(null);
    const reader = new FileReader();
    reader.onload = () => setImagePreview(reader.result as string);
    reader.readAsDataURL(file);

    // Asset confirmation pipeline: upload → classify → render preview line.
    // Both calls are non-blocking; failures fall back to generic preview copy
    // and the Router will re-classify server-side at submit time as backup.
    void (async () => {
      try {
        const fd = new FormData();
        fd.append('file', file, file.name);
        fd.append('fileName', file.name);
        const upRes = await fetch('/api/workflows/upload', { method: 'POST', body: fd });
        if (!upRes.ok) return;
        const upData = await upRes.json();
        if (!upData.url) return;
        setImageHttpUrl(upData.url);

        setClassifyingImage(true);
        const clsRes = await fetch('/api/router/classify-asset', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ imageUrl: upData.url }),
        });
        if (clsRes.ok) {
          const data = await clsRes.json();
          if (data.role && data.role.role) setImageRole(data.role);
        }
      } catch (err) {
        console.warn('[RouterPromptBar] image classify failed (non-fatal)', err);
      } finally {
        setClassifyingImage(false);
      }
    })();
  }, []);

  const onFilePick = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const f = e.target.files?.[0];
      if (f) setFromFile(f);
      if (fileInputRef.current) fileInputRef.current.value = '';
    },
    [setFromFile],
  );

  const onPaste = useCallback(
    (e: React.ClipboardEvent) => {
      const item = Array.from(e.clipboardData.items).find((it) => it.type.startsWith('image/'));
      if (!item) return;
      const file = item.getAsFile();
      if (file) {
        e.preventDefault();
        setFromFile(file);
      }
    },
    [setFromFile],
  );

  const clearImage = useCallback(() => {
    setImageFile(null);
    setImagePreview(null);
    setImageRole(null);
    setImageHttpUrl(null);
    setClassifyingImage(false);
  }, []);

  // Voice-clone audio attach. Reads duration via HTML5 Audio so the asset line
  // can flag Omni eligibility (3–15s, single speaker) before submit.
  const setFromAudio = useCallback((file: File) => {
    if (!file.type.startsWith('audio/')) {
      toast.error('Only audio files are supported (mp3, wav, m4a)');
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      toast.error('Audio too large (max 20 MB)');
      return;
    }
    setAudioFile(file);
    setAudioDuration(null);
    setAudioHttpUrl(null);

    // Read duration client-side — no server round-trip needed.
    const objectUrl = URL.createObjectURL(file);
    const a = new Audio();
    a.preload = 'metadata';
    a.src = objectUrl;
    a.onloadedmetadata = () => {
      if (Number.isFinite(a.duration)) setAudioDuration(a.duration);
      URL.revokeObjectURL(objectUrl);
    };
    a.onerror = () => {
      URL.revokeObjectURL(objectUrl);
    };

    // Upload in parallel so the URL is ready by the time the user hits submit.
    void (async () => {
      setUploadingAudio(true);
      try {
        const fd = new FormData();
        fd.append('file', file, file.name);
        fd.append('fileName', file.name);
        const upRes = await fetch('/api/workflows/upload', { method: 'POST', body: fd });
        if (!upRes.ok) return;
        const upData = await upRes.json();
        if (upData.url) setAudioHttpUrl(upData.url);
      } catch (err) {
        console.warn('[RouterPromptBar] audio upload failed (non-fatal)', err);
      } finally {
        setUploadingAudio(false);
      }
    })();
  }, []);

  const onAudioPick = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const f = e.target.files?.[0];
      if (f) setFromAudio(f);
      if (audioInputRef.current) audioInputRef.current.value = '';
    },
    [setFromAudio],
  );

  const clearAudio = useCallback(() => {
    setAudioFile(null);
    setAudioDuration(null);
    setAudioHttpUrl(null);
    setUploadingAudio(false);
  }, []);

  /**
   * Upload the attached image to Supabase storage and return a persistent URL.
   * Falls back to data URL if upload fails (Router still works — just less efficient).
   */
  const uploadImageIfPresent = useCallback(async (): Promise<{
    url?: string;
    base64?: string;
  }> => {
    if (!imageFile || !imagePreview) return {};
    // If asset confirmation already uploaded the image, reuse that URL.
    if (imageHttpUrl) return { url: imageHttpUrl };
    try {
      const fd = new FormData();
      fd.append('file', imageFile, imageFile.name);
      fd.append('fileName', imageFile.name);
      const res = await fetch('/api/workflows/upload', { method: 'POST', body: fd });
      if (res.ok) {
        const data = await res.json();
        if (data.url) return { url: data.url };
      }
    } catch (err) {
      console.warn('[RouterPromptBar] upload failed, will fall back to base64', err);
    }
    return { base64: imagePreview };
  }, [imageFile, imagePreview, imageHttpUrl]);

  const submitWithPrefix = useCallback(
    async (prefix?: string) => {
      if (loading) return;
      // In form mode the brief is composed from structured fields; the prefix
      // chips don't apply (the framework dropdown is the structured equivalent).
      const composedBrief = mode === 'form'
        ? buildBriefFromForm(form)
        : (prefix ? `${prefix}: ${brief}` : brief);
      const trimmed = composedBrief.trim();
      if (!trimmed && !imageFile) {
        toast.error(mode === 'form' ? 'Fill in product name, URL, or additional context' : 'Type a brief or drop an image');
        return;
      }

      setLoading(true);
      try {
        const uploaded = await uploadImageIfPresent();
        let imageContext: string | undefined;

        // Run Gemini deconstruction to get a text description for the Router.
        if (uploaded.url || uploaded.base64) {
          try {
            const deconRes = await fetch('/api/workflows/image-deconstruction', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                imageUrl: uploaded.url,
                imageBase64: uploaded.base64,
                provider: 'gemini',
                format: 'prose',
              }),
            });
            if (deconRes.ok) {
              const d = await deconRes.json();
              imageContext = d.text;
            }
          } catch (err) {
            console.warn('[RouterPromptBar] image decon failed, continuing', err);
          }
        }

        // Precedents — top-3 most-similar past plans from this workspace.
        // Sent to the planner as in-context examples so plan shape compounds
        // with each successful materialization. Pure local lookup, no
        // backend cost.
        let precedentsForPlan: { brief: string; framework?: string; sceneCount: number; plan: WorkflowPlan }[] = [];
        if (workspaceId) {
          try {
            const all = loadPrecedents(workspaceId);
            const ranked = rankPrecedentsForBrief(trimmed, all, 3);
            precedentsForPlan = ranked.map((r) => ({
              brief: r.precedent.brief,
              framework: r.precedent.framework,
              sceneCount: r.precedent.sceneCount,
              plan: r.precedent.plan,
            }));
          } catch (err) {
            console.warn('[RouterPromptBar] precedent lookup failed (non-fatal)', err);
          }
        }

        const res = await fetch('/api/router/plan', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            brief: trimmed || 'Use the referenced image as the primary visual reference and build an appropriate workflow.',
            imageContext,
            imageUrl: uploaded.url,
            imageRole: imageRole ?? undefined,
            audioUrl: audioHttpUrl ?? undefined,
            audioDurationSec: audioDuration ?? undefined,
            precedents: precedentsForPlan.length > 0 ? precedentsForPlan : undefined,
          }),
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({ error: `${res.status}` }));
          throw new Error(err.error || `Router failed (${res.status})`);
        }
        const data = await res.json();
        // Server-side podcast fast-path: backend detected a verbatim podcast
        // script and returned a delegate marker instead of an LLM-authored
        // plan. Call build_podcast_workflow directly via the agent tool
        // executor — no plan preview, no Build-on-Canvas step.
        if (data.delegate === 'build_podcast_workflow' && data.args) {
          try {
            const { executeTool } = await import('@/components/workflow/agent-chat/tool-executor');
            const result = await executeTool('build_podcast_workflow', data.args, 'agent');
            if (result.isError) {
              toast.error(`Podcast build failed: ${result.content.slice(0, 200)}`);
            } else {
              toast.success('Podcast workflow built — bind voice IDs in each video, then Run.');
            }
          } catch (e) {
            const msg = e instanceof Error ? e.message : 'unknown';
            toast.error(`Podcast build failed: ${msg}`);
          }
          return;
        }
        setPlan(data.plan as WorkflowPlan);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'Router failed');
      } finally {
        setLoading(false);
      }
    },
    [brief, mode, form, imageFile, loading, uploadImageIfPresent, imageRole, audioHttpUrl, audioDuration, workspaceId],
  );

  const submit = useCallback(() => submitWithPrefix(), [submitWithPrefix]);

  const onKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
        e.preventDefault();
        void submit();
      }
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        void submit();
      }
    },
    [submit],
  );

  return (
    <>
      <div
        className={cn(
          'w-full max-w-2xl mx-auto',
          'rounded-2xl border transition-all',
          isDragOver
            ? 'border-[#C15F3C] bg-[#C15F3C]/10 shadow-[0_0_0_4px_rgba(193,95,60,0.15)]'
            : 'border-white/[0.1] bg-[#1a1a1d] hover:border-white/[0.18]',
          className,
        )}
        onDragOver={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setIsDragOver(true);
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setIsDragOver(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setIsDragOver(false);
          const f = e.dataTransfer.files?.[0];
          if (f) setFromFile(f);
        }}
      >
        {/* Mode toggle — Quick free-text vs Structured form */}
        <div className="flex items-center gap-1 px-3 pt-2 pb-0">
          <button
            type="button"
            onClick={() => switchMode('quick')}
            disabled={loading}
            className={cn(
              'h-7 px-2.5 rounded-lg flex items-center gap-1.5 text-[11px] font-medium transition-colors',
              mode === 'quick'
                ? 'bg-[#C15F3C]/15 text-[#e0a28a] border border-[#C15F3C]/30'
                : 'text-[#888] hover:text-white hover:bg-white/[0.04]',
              'disabled:opacity-40',
            )}
          >
            <Pencil className="h-3 w-3" />
            Quick
          </button>
          <button
            type="button"
            onClick={() => switchMode('form')}
            disabled={loading}
            className={cn(
              'h-7 px-2.5 rounded-lg flex items-center gap-1.5 text-[11px] font-medium transition-colors',
              mode === 'form'
                ? 'bg-[#C15F3C]/15 text-[#e0a28a] border border-[#C15F3C]/30'
                : 'text-[#888] hover:text-white hover:bg-white/[0.04]',
              'disabled:opacity-40',
            )}
          >
            <ListChecks className="h-3 w-3" />
            Form
          </button>
        </div>

        {/* Combined asset confirmation: image + audio classification preview */}
        {(imagePreview || audioFile) && (
          <AssetConfirmation
            imagePreview={imagePreview}
            imageRole={imageRole}
            classifyingImage={classifyingImage}
            onClearImage={clearImage}
            audioFile={audioFile}
            audioDuration={audioDuration}
            uploadingAudio={uploadingAudio}
            audioReady={!!audioHttpUrl}
            onClearAudio={clearAudio}
          />
        )}

        {/* Quick-action buttons (image-attached briefs in quick mode) */}
        {imagePreview && mode === 'quick' && (
          <div className="px-3 pt-2 flex flex-wrap gap-1.5">
            {QUICK_ACTIONS.map((qa) => (
              <button
                key={qa.label}
                type="button"
                disabled={loading}
                onClick={() => submitWithPrefix(qa.prefix)}
                className="text-[10px] px-2 py-1 rounded-full border border-white/[0.1] text-[#aaa] hover:text-white hover:border-[#C15F3C] hover:bg-[#C15F3C]/10 transition-colors disabled:opacity-40"
              >
                {qa.label}
              </button>
            ))}
          </div>
        )}

        {/* Framework chips — only in quick mode (form mode has its own framework dropdown) */}
        {mode === 'quick' && (
          <div className="flex flex-wrap gap-1.5 px-3 pt-3 pb-1">
            {FRAMEWORK_CHIPS.map((fc) => (
              <button
                key={fc.label}
                type="button"
                disabled={loading}
                title={fc.hint}
                onClick={() => submitWithPrefix(fc.prefix)}
                className="text-[10px] px-2 py-1 rounded-full border border-white/[0.1] text-[#aaa] hover:text-white hover:border-[#C15F3C] hover:bg-[#C15F3C]/10 transition-colors disabled:opacity-40"
              >
                {fc.label}
              </button>
            ))}
          </div>
        )}

        {/* ────────────  FORM MODE  ──────────── */}
        {mode === 'form' && (
          <div className="px-3 pt-3 pb-2 space-y-2.5">
            {/* Product row */}
            <div className="grid grid-cols-2 gap-2">
              <FormField label="Product name">
                <input
                  type="text"
                  value={form.productName}
                  onChange={(e) => updateForm('productName', e.target.value)}
                  disabled={loading}
                  placeholder="Acme Bottle"
                  className={FORM_INPUT_CLS}
                />
              </FormField>
              <FormField label="Product URL">
                <input
                  type="url"
                  value={form.productUrl}
                  onChange={(e) => updateForm('productUrl', e.target.value)}
                  disabled={loading}
                  placeholder="https://example.com/product"
                  title="If filled, brand research is auto-scraped"
                  className={FORM_INPUT_CLS}
                />
              </FormField>
            </div>

            {/* Platform / Length / Framework row */}
            <div className="grid grid-cols-3 gap-2">
              <FormField label="Platform">
                <select
                  value={form.platform}
                  onChange={(e) => updateForm('platform', e.target.value as FormPlatform)}
                  disabled={loading}
                  className={FORM_INPUT_CLS}
                >
                  {(Object.keys(PLATFORM_META) as FormPlatform[]).map((p) => (
                    <option key={p} value={p}>{PLATFORM_META[p].label}</option>
                  ))}
                </select>
              </FormField>
              <FormField label="Length">
                <select
                  value={form.length}
                  onChange={(e) => updateForm('length', e.target.value as FormLength)}
                  disabled={loading}
                  className={FORM_INPUT_CLS}
                >
                  <option value="15">15s</option>
                  <option value="30">30s</option>
                  <option value="45">45s</option>
                  <option value="60">60s</option>
                </select>
              </FormField>
              <FormField label="Framework">
                <select
                  value={form.framework}
                  onChange={(e) => updateForm('framework', e.target.value as FormFramework)}
                  disabled={loading}
                  className={FORM_INPUT_CLS}
                >
                  <option value="">Let me decide</option>
                  <option value="PAS">PAS</option>
                  <option value="Before/After">Before/After</option>
                  <option value="Founder story">Founder</option>
                  <option value="Us vs Them">Us vs Them</option>
                  <option value="Show/Demo">Show/Demo</option>
                  <option value="Social proof">Social proof</option>
                  <option value="Receipts">Receipts</option>
                  <option value="AIDA">AIDA</option>
                </select>
              </FormField>
            </div>

            {/* Tone (optional) */}
            <FormField label="Tone (optional)">
              <input
                type="text"
                value={form.tone}
                onChange={(e) => updateForm('tone', e.target.value)}
                disabled={loading}
                placeholder="casual, like a friend who actually tried it"
                className="form-field-input"
              />
            </FormField>

            {/* Additional context */}
            <FormField label="Additional context (optional)">
              <textarea
                value={form.additionalContext}
                onChange={(e) => updateForm('additionalContext', e.target.value)}
                disabled={loading}
                rows={3}
                placeholder="paste customer quotes, transcript, brief notes, hook ideas…"
                className={cn(FORM_INPUT_CLS, 'h-auto py-2 resize-none leading-relaxed')}
              />
            </FormField>

            <div className="flex items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={loading}
                  title="Attach talent photo / product image"
                  className="h-9 px-3 rounded-lg text-[#aaa] hover:text-white hover:bg-white/[0.06] flex items-center gap-1.5 text-[11px] transition-colors disabled:opacity-40"
                >
                  <ImageUp className="h-3.5 w-3.5" />
                  {imageFile ? 'Image attached' : 'Attach image (optional)'}
                </button>
                <button
                  type="button"
                  onClick={() => audioInputRef.current?.click()}
                  disabled={loading}
                  title="Attach voice clip — triggers Seedance Omni voice cloning"
                  className={cn(
                    'h-9 px-3 rounded-lg flex items-center gap-1.5 text-[11px] transition-colors disabled:opacity-40',
                    audioFile
                      ? 'text-[#C15F3C] hover:bg-[#C15F3C]/10'
                      : 'text-[#aaa] hover:text-white hover:bg-white/[0.06]',
                  )}
                >
                  <MicIcon className="h-3.5 w-3.5" />
                  {audioFile ? 'Voice clip attached' : 'Voice clip (optional)'}
                </button>
              </div>
              <button
                type="button"
                onClick={submit}
                disabled={loading || (!isFormReady(form) && !imageFile && !audioFile)}
                title="Generate plan"
                className={cn(
                  'h-9 px-3 rounded-lg flex items-center gap-1.5 text-[12px] font-semibold transition-all',
                  'bg-gradient-to-br from-[#C15F3C] to-[#A8512F] text-white shadow-sm',
                  'hover:brightness-110 active:brightness-95',
                  'disabled:opacity-40 disabled:cursor-not-allowed disabled:brightness-100',
                )}
              >
                {loading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <ArrowRight className="h-3.5 w-3.5" />
                )}
                <span>{loading ? 'Planning…' : 'Generate plan'}</span>
              </button>
            </div>
          </div>
        )}

        {/* ────────────  QUICK MODE (free-text)  ──────────── */}
        {mode === 'quick' && (
        <div className="flex items-end gap-2 p-3">
          <div className="shrink-0 mt-1">
            <Sparkles className="h-5 w-5 text-[#C15F3C]" />
          </div>

          <textarea
            value={brief}
            onChange={(e) => setBrief(e.target.value)}
            onKeyDown={onKeyDown}
            onPaste={onPaste}
            placeholder={placeholder}
            disabled={loading}
            rows={2}
            className={cn(
              'flex-1 bg-transparent text-[14px] text-[#e0e0e0] placeholder:text-[#666]',
              'outline-none resize-none leading-relaxed',
              'min-h-[44px] max-h-[140px]',
              'disabled:opacity-60',
            )}
          />

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={loading}
              title="Attach image"
              className="w-9 h-9 rounded-lg text-[#888] hover:text-white hover:bg-white/[0.06] flex items-center justify-center transition-colors disabled:opacity-40"
            >
              <ImageUp className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => audioInputRef.current?.click()}
              disabled={loading}
              title="Attach voice clip (3–15s, single speaker — triggers Seedance Omni)"
              className={cn(
                'w-9 h-9 rounded-lg flex items-center justify-center transition-colors disabled:opacity-40',
                audioFile
                  ? 'text-[#C15F3C] hover:bg-[#C15F3C]/10'
                  : 'text-[#888] hover:text-white hover:bg-white/[0.06]',
              )}
            >
              <MicIcon className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={submit}
              disabled={loading || (!brief.trim() && !imageFile && !audioFile)}
              title="Generate plan (⌘↵)"
              className={cn(
                'h-9 px-3 rounded-lg flex items-center gap-1.5 text-[12px] font-semibold transition-all',
                'bg-gradient-to-br from-[#C15F3C] to-[#A8512F] text-white shadow-sm',
                'hover:brightness-110 active:brightness-95',
                'disabled:opacity-40 disabled:cursor-not-allowed disabled:brightness-100',
              )}
            >
              {loading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <ArrowRight className="h-3.5 w-3.5" />
              )}
              <span>{loading ? 'Planning…' : 'Plan'}</span>
            </button>
          </div>
        </div>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={onFilePick}
          className="hidden"
        />
        <input
          ref={audioInputRef}
          type="file"
          accept="audio/*"
          onChange={onAudioPick}
          className="hidden"
        />

        <div className="flex items-center justify-between px-4 pb-2 pt-0.5">
          <p className="text-[10px] text-[#555]">
            {mode === 'quick'
              ? '⌘↵ to submit · drop/paste image · Opus 4.6'
              : 'Fill product + URL → research auto-scrapes · Opus 4.6'}
          </p>
        </div>
      </div>

      {plan && (
        <PlanPreviewPanel
          plan={plan}
          originalBrief={mode === 'form' ? buildBriefFromForm(form) : brief}
          originalImageContext={imagePreview ?? undefined}
          onClose={() => setPlan(null)}
          onPlanUpdate={setPlan}
          onMaterialize={(p) => {
            const submittedBrief = mode === 'form' ? buildBriefFromForm(form) : brief;
            onMaterialize?.(p, submittedBrief);
            setPlan(null);
            setBrief('');
            setForm(DEFAULT_FORM);
            clearImage();
            clearAudio();
          }}
        />
      )}
    </>
  );
}

// ────────────────────────────────────────────────────────────────────────────
// Tiny labelled-field wrapper used by the structured form.

function FormField({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block space-y-1">
      <span className="text-[10px] uppercase tracking-wide text-[#777] font-medium">{label}</span>
      {children}
    </label>
  );
}

// ────────────────────────────────────────────────────────────────────────────
// AssetConfirmation — pre-submit summary of attached assets so the user can
// catch misclassifications before any LLM call.

const ROLE_META: Record<
  'character' | 'product' | 'style',
  { icon: typeof User; label: string; effect: string }
> = {
  character: {
    icon: User,
    label: 'Character photo',
    effect: 'will wire as master ref → fan out to every scene',
  },
  product: {
    icon: Package,
    label: 'Product photo',
    effect: 'will wire into product/CTA scenes as reference_image',
  },
  style: {
    icon: Palette,
    label: 'Style reference',
    effect: 'will be deconstructed and fed to the Scriptwriter as inspiration',
  },
};

function omniEligibility(durationSec: number | null): {
  ok: boolean;
  message: string;
} {
  if (durationSec === null) return { ok: false, message: 'reading duration…' };
  if (durationSec < 3) return { ok: false, message: `only ${durationSec.toFixed(1)}s — need ≥3s for clean voice clone` };
  if (durationSec > 15) return { ok: false, message: `${durationSec.toFixed(1)}s exceeds Omni 15s audio cap — trim before submit` };
  return { ok: true, message: `${durationSec.toFixed(1)}s — Omni-eligible (will switch to seedance-2-ref for voice clone)` };
}

interface AssetConfirmationProps {
  imagePreview: string | null;
  imageRole: { role: 'character' | 'product' | 'style'; descriptor: string; confidence: 'low' | 'medium' | 'high' } | null;
  classifyingImage: boolean;
  onClearImage: () => void;
  audioFile: File | null;
  audioDuration: number | null;
  uploadingAudio: boolean;
  audioReady: boolean;
  onClearAudio: () => void;
}

function AssetConfirmation({
  imagePreview,
  imageRole,
  classifyingImage,
  onClearImage,
  audioFile,
  audioDuration,
  uploadingAudio,
  audioReady,
  onClearAudio,
}: AssetConfirmationProps) {
  const meta = imageRole ? ROLE_META[imageRole.role] : null;
  const RoleIcon = meta?.icon ?? CircleHelp;
  const audioVerdict = audioFile ? omniEligibility(audioDuration) : null;

  return (
    <div className="px-3 pt-3 space-y-2">
      {imagePreview && (
        <div className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-[#151517] border border-white/[0.06]">
          <div className="relative rounded-lg overflow-hidden w-12 h-12 shrink-0 border border-white/[0.08]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={imagePreview} alt="reference" className="w-full h-full object-cover" />
          </div>
          <div className="flex-1 min-w-0">
            {classifyingImage && !imageRole ? (
              <p className="text-[11px] text-[#888] flex items-center gap-1.5">
                <Loader2 className="h-3 w-3 animate-spin" />
                Classifying image…
              </p>
            ) : imageRole && meta ? (
              <>
                <p className="text-[12px] text-white font-medium flex items-center gap-1.5">
                  <RoleIcon className="h-3.5 w-3.5 text-[#C15F3C]" />
                  {meta.label}
                  {imageRole.confidence === 'low' && (
                    <span className="text-[9px] uppercase tracking-wider text-amber-400 px-1 py-0.5 rounded bg-amber-500/10 border border-amber-500/20">low confidence</span>
                  )}
                </p>
                <p className="text-[10px] text-[#888] leading-snug mt-0.5">
                  {meta.effect}
                  {imageRole.descriptor ? ` · ${imageRole.descriptor}` : ''}
                </p>
              </>
            ) : (
              <p className="text-[11px] text-[#aaa]">
                Image attached · will be deconstructed at plan time
              </p>
            )}
          </div>
          <button
            onClick={onClearImage}
            title="Remove image"
            className="shrink-0 w-6 h-6 rounded-md text-[#666] hover:text-white hover:bg-white/[0.06] flex items-center justify-center"
          >
            <XIcon className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {audioFile && (
        <div className={cn(
          'flex items-center gap-2.5 px-3 py-2 rounded-xl border',
          audioVerdict?.ok
            ? 'bg-[#C15F3C]/8 border-[#C15F3C]/25'
            : 'bg-[#151517] border-white/[0.06]',
        )}>
          <div className={cn(
            'shrink-0 w-12 h-12 rounded-lg flex items-center justify-center',
            audioVerdict?.ok ? 'bg-[#C15F3C]/15 text-[#C15F3C]' : 'bg-white/[0.04] text-[#888]',
          )}>
            <MicIcon className="h-5 w-5" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-[12px] text-white font-medium truncate">
              Voice clip · {audioFile.name}
            </p>
            <p className={cn(
              'text-[10px] leading-snug mt-0.5',
              audioVerdict?.ok ? 'text-[#e0a28a]' : 'text-[#888]',
            )}>
              {uploadingAudio
                ? 'Uploading…'
                : !audioReady
                  ? (audioVerdict?.message ?? 'preparing…')
                  : (audioVerdict?.message ?? 'ready')}
            </p>
          </div>
          <button
            onClick={onClearAudio}
            title="Remove voice clip"
            className="shrink-0 w-6 h-6 rounded-md text-[#666] hover:text-white hover:bg-white/[0.06] flex items-center justify-center"
          >
            <XIcon className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
