'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import {
  Upload,
  Loader2,
  Check,
  X,
  Download,
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  Search,
  CheckCircle2,
  Save,
  User,
  Trash2,
  RefreshCw,
  ScanFace,
  Plus,
  ImageIcon,
} from 'lucide-react';
import { getSupabaseClient } from '@/lib/supabase/client';
import { createGeneration } from '@/lib/supabase/generations';
import { addBgTask } from '@/lib/background-tasks';
import { useWorkspace } from '@/context/workspace-context';
import {
  saveAvatar,
  loadAvatars,
  deleteAvatar,
  type SavedAvatar,
} from '@/lib/workflows/saved-avatars';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type GenerationStatus =
  | 'idle'
  | 'scraping'
  | 'analyzing'
  | 'generating'
  | 'completed'
  | 'failed';

interface ScrapedImage {
  url: string;
  thumbnail?: string;
  selected: boolean;
  profileUsername?: string;
  caption?: string;
}

interface GeneratedResult {
  url: string;
  prompt: string;
  sourceUrl: string;
}

type ReferenceSource = 'instagram' | 'upload' | 'url';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const ASPECT_RATIOS = [
  { value: '9:16', label: '9:16' },
  { value: '16:9', label: '16:9' },
  { value: '1:1', label: '1:1' },
];

const RESOLUTIONS = [
  { value: '1K', label: '1K' },
  { value: '2K', label: '2K' },
  { value: '4K', label: '4K' },
];

const POLL_INTERVAL_MS = 3000;

// ---------------------------------------------------------------------------
// CustomSelect
// ---------------------------------------------------------------------------

function CustomSelect({ value, onChange, options, disabled, className = '' }: {
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  disabled?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const selectedLabel = options.find(o => o.value === value)?.label || value;

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    if (open) document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [open]);

  return (
    <div ref={ref} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => !disabled && setOpen(!open)}
        disabled={disabled}
        className="w-full flex items-center justify-between gap-2 px-3 py-1.5 text-[13px] bg-[#F9FAFB] border border-[rgba(34,42,53,0.06)] rounded-lg text-[#171717] hover:border-[rgba(34,42,53,0.12)] transition-all cursor-pointer disabled:opacity-40"
      >
        <span className="truncate">{selectedLabel}</span>
        <ChevronDown className={`h-3.5 w-3.5 text-[#9CA3AF] transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="absolute left-0 right-0 z-50 bg-white border border-[rgba(34,42,53,0.06)] rounded-lg shadow-[0_4px_20px_rgba(0,0,0,0.08)] py-1 max-h-48 overflow-y-auto bottom-full mb-1">
          {options.map(o => (
            <button
              key={o.value}
              type="button"
              onClick={() => { onChange(o.value); setOpen(false); }}
              className={`w-full text-left px-3 py-2 text-[13px] transition-colors ${o.value === value ? 'bg-[#F3F4F6] text-[#171717] font-medium' : 'text-[#6B7280] hover:bg-[#F9FAFB]'}`}
            >
              {o.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function displayUrl(img: ScrapedImage): string {
  if (img.thumbnail) return img.thumbnail;
  if (img.url.startsWith('/') || img.url.startsWith('data:') || img.url.includes('supabase.co')) return img.url;
  return `/api/image-proxy?url=${encodeURIComponent(img.url)}`;
}

function friendlyError(error: string): string {
  if (error.includes('credits exhausted') || error.includes('usage limit')) return 'API quota exceeded. Check your Apify plan.';
  if (error.includes('Invalid Apify')) return 'Scraping not configured.';
  if (error.includes('timeout') || error.includes('Timeout')) return 'Scraping timed out. Try again.';
  return error;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function IdentitySwapGenerator() {
  const { workspaceId } = useWorkspace();
  const [userId, setUserId] = useState<string | null>(null);

  // Avatar
  const [avatarImages, setAvatarImages] = useState<string[]>([]);
  const [savedAvatars, setSavedAvatars] = useState<SavedAvatar[]>([]);
  const [showSaveAvatar, setShowSaveAvatar] = useState(false);
  const [avatarName, setAvatarName] = useState('');
  const [isSavingAvatar, setIsSavingAvatar] = useState(false);
  const [showAvatarPicker, setShowAvatarPicker] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement>(null);

  // Scene / Reference
  const [referenceSource, setReferenceSource] = useState<ReferenceSource>('instagram');
  const [profileInput, setProfileInput] = useState('');
  const [profiles, setProfiles] = useState<string[]>([]);
  const [scrapedImages, setScrapedImages] = useState<ScrapedImage[]>([]);
  const [isScraping, setIsScraping] = useState(false);
  const [scrapeError, setScrapeError] = useState<string | null>(null);
  const [wasCached, setWasCached] = useState(false);
  const [uploadedRefs, setUploadedRefs] = useState<ScrapedImage[]>([]);
  const refUploadInputRef = useRef<HTMLInputElement>(null);
  const [showScenePicker, setShowScenePicker] = useState(false);
  const [imageUrlInput, setImageUrlInput] = useState('');

  // Settings
  const [aspectRatio, setAspectRatio] = useState('9:16');
  const [resolution, setResolution] = useState('2K');

  // Generation
  const [generationStatus, setGenerationStatus] = useState<GenerationStatus>('idle');
  const [generationProgress, setGenerationProgress] = useState('');
  const [results, setResults] = useState<GeneratedResult[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [savedToLibrary, setSavedToLibrary] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!['generating', 'analyzing', 'scraping'].includes(generationStatus)) { setElapsed(0); return; }
    const t = setInterval(() => setElapsed(p => p + 1), 1000);
    return () => clearInterval(t);
  }, [generationStatus]);

  useEffect(() => {
    getSupabaseClient().auth.getUser().then((r: { data: { user: { id: string } | null } }) => {
      if (r.data.user) setUserId(r.data.user.id);
    });
  }, []);

  useEffect(() => { loadAvatars().then(setSavedAvatars).catch(() => {}); }, []);

  useEffect(() => {
    if (savedToLibrary || results.length === 0 || !userId) return;
    Promise.all(results.map((r, i) =>
      createGeneration({ user_id: userId, workspace_id: workspaceId || undefined, type: 'image', prompt: `Identity Swap ${new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}${results.length > 1 ? ` #${i + 1}` : ''}`, model: 'nano-banana-2', status: 'completed', output_url: r.url,
 config: { source: 'identity-swap', aspectRatio, resolution, originalPrompt: r.prompt } })
    )).then(() => setSavedToLibrary(true));
  }, [results, userId, savedToLibrary]);

  // Derived
  const allRefs = referenceSource === 'instagram' ? scrapedImages : uploadedRefs; // 'url' pasted images go into uploadedRefs too
  const selectedScene = allRefs.find(img => img.selected);
  const canGenerate = avatarImages.length > 0 && !!selectedScene;

  // ── Avatar ──
  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const formData = new FormData();
    formData.append('file', file);
    formData.append('fileName', file.name);
    try {
      const res = await fetch('/api/workflows/upload', { method: 'POST', body: formData });
      const data = await res.json();
      if (res.ok && data.url) setAvatarImages(prev => [...prev, data.url]);
    } catch (err) { console.error('Upload error:', err); }
    if (avatarInputRef.current) avatarInputRef.current.value = '';
  };

  const removeAvatarImage = (i: number) => setAvatarImages(prev => prev.filter((_, idx) => idx !== i));

  const handleSaveAvatar = async () => {
    if (!avatarName.trim() || avatarImages.length === 0) return;
    setIsSavingAvatar(true);
    try {
      await saveAvatar(avatarName.trim(), avatarImages);
      setAvatarName(''); setShowSaveAvatar(false);
      setSavedAvatars(await loadAvatars());
    } catch {} finally { setIsSavingAvatar(false); }
  };

  const handleDeleteAvatar = async (id: string) => {
    try { await deleteAvatar(id); setSavedAvatars(prev => prev.filter(a => a.id !== id)); } catch {}
  };

  // ── Scrape ──
  const addProfile = () => {
    const trimmed = profileInput.trim();
    if (!trimmed) return;
    const newProfiles = trimmed.split(',').map(p => p.trim()).filter(p => p && !profiles.includes(p));
    if (newProfiles.length > 0) setProfiles(prev => [...prev, ...newProfiles]);
    setProfileInput('');
  };

  const handleScrape = async (forceRefresh = false) => {
    if (profiles.length === 0) return;
    setIsScraping(true); setScrapeError(null); setWasCached(false); setGenerationStatus('scraping');
    try {
      const res = await fetch('/api/instagram/scrape', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profiles, limit: 20, forceRefresh }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `Scrape failed: ${res.status}`);
      if (data.cached) setWasCached(true);
      setScrapedImages((data.images || []).map((img: { url: string; thumbnail?: string; profileUsername?: string; caption?: string }) => ({
        url: img.url, thumbnail: img.thumbnail?.startsWith('data:image/') ? img.thumbnail : undefined,
        selected: false, profileUsername: img.profileUsername, caption: img.caption,
      })));
    } catch (err) { setScrapeError(friendlyError(err instanceof Error ? err.message : 'Scrape failed')); }
    finally { setIsScraping(false); setGenerationStatus('idle'); }
  };

  // ── Upload ref ──
  const handleRefUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;
    for (const file of Array.from(files)) {
      const formData = new FormData();
      formData.append('file', file); formData.append('fileName', file.name);
      try {
        const res = await fetch('/api/workflows/upload', { method: 'POST', body: formData });
        const data = await res.json();
        if (res.ok && data.url) {
          // Deselect others, select new
          setUploadedRefs(prev => [...prev.map(r => ({ ...r, selected: false })), { url: data.url, selected: true, caption: file.name }]);
        }
      } catch {}
    }
    if (refUploadInputRef.current) refUploadInputRef.current.value = '';
  };

  const removeUploadedRef = (i: number) => setUploadedRefs(prev => prev.filter((_, idx) => idx !== i));

  // ── Paste image URL ──
  const [isExtractingUrl, setIsExtractingUrl] = useState(false);
  const handleAddImageUrl = async () => {
    const trimmed = imageUrlInput.trim();
    if (!trimmed) return;

    let imageUrl = trimmed;

    // If it's an Instagram post/reel URL, extract the actual image
    if (trimmed.includes('instagram.com/p/') || trimmed.includes('instagram.com/reel/')) {
      setIsExtractingUrl(true);
      try {
        const res = await fetch('/api/instagram/post-image', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: trimmed }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to extract image');
        imageUrl = data.imageUrl;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to extract image from Instagram post';
        setScrapeError(msg);
        setIsExtractingUrl(false);
        return;
      }
      setIsExtractingUrl(false);
    }

    // Deselect others, select new
    setUploadedRefs(prev => [...prev.map(r => ({ ...r, selected: false })), { url: imageUrl, selected: true, caption: 'Pasted URL' }]);
    setReferenceSource('upload'); // switch to upload tab so it shows
    setImageUrlInput('');
    setShowScenePicker(false);
  };

  // ── Selection (single) ──
  const selectScene = (index: number) => {
    if (referenceSource === 'instagram') {
      setScrapedImages(prev => prev.map((img, i) => ({ ...img, selected: i === index ? !img.selected : false })));
    } else {
      setUploadedRefs(prev => prev.map((img, i) => ({ ...img, selected: i === index ? !img.selected : false })));
    }
    setShowScenePicker(false);
  };

  // ── Polling ──
  const pollImageStatus = useCallback(
    async (taskId: string, provider: 'wavespeed' | 'kie'): Promise<string | null> => {
      const statusUrl = provider === 'wavespeed' ? `/api/wavespeed/status?taskId=${taskId}` : `/api/image-status?taskId=${taskId}`;
      return new Promise((resolve, reject) => {
        let pollCount = 0;
        const interval = setInterval(async () => {
          try {
            pollCount++;
            const res = await fetch(statusUrl);
            const data = await res.json();
            console.log(`[Poll #${pollCount}] taskId=${taskId}`, JSON.stringify(data));
            if ((data.status === 'completed' || data.status === 'success') && data.imageUrl) { clearInterval(interval); resolve(data.imageUrl); }
            else if (data.status === 'completed' || data.status === 'success') { clearInterval(interval); reject(new Error('No image URL found')); }
            else if (data.status === 'failed' || data.status === 'fail') { clearInterval(interval); reject(new Error(data.failMsg || 'Generation failed')); }
          } catch (err) { console.error('Poll error:', err); }
        }, POLL_INTERVAL_MS);
        setTimeout(() => { clearInterval(interval); reject(new Error('Timed out after 6 minutes')); }, 360_000);
      });
    }, []
  );

  // ── Generate ──
  const handleGenerate = async () => {
    if (!canGenerate || !selectedScene) return;
    setError(null); setResults([]); setSavedToLibrary(false);

    const generatedResults: GeneratedResult[] = [];

    try {
      // Analyze
      setGenerationStatus('analyzing');
      setGenerationProgress('Analyzing pose...');
      const analyzeRes = await fetch('/api/instagram/analyze', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageUrls: [selectedScene.url], mode: 'identity-swap' }),
      });
      const analyzeData = await analyzeRes.json();
      if (!analyzeRes.ok) throw new Error(analyzeData.error || 'Analysis failed');
      const prompt = analyzeData.analyses?.[0]?.analysis?.generatedPrompt;
      if (!prompt) throw new Error('No prompt generated');

      // Ensure pose image is accessible — upload to our storage if needed.
      // External URLs (Instagram CDN, etc.) may be blocked by the AI model.
      setGenerationStatus('generating');
      setGenerationProgress('Preparing images...');
      let poseUrl = selectedScene.thumbnail || selectedScene.url;

      // Upload base64 or external URLs to our storage so Kie can access them
      const needsUpload = poseUrl.startsWith('data:') ||
        poseUrl.includes('cdninstagram.com') ||
        poseUrl.includes('fbcdn.net') ||
        poseUrl.includes('instagram.com');

      if (needsUpload) {
        try {
          const blob = await fetch(
            poseUrl.startsWith('data:') ? poseUrl : `/api/image-proxy?url=${encodeURIComponent(poseUrl)}`
          ).then(r => r.blob());
          const file = new File([blob], `pose-${Date.now()}.jpg`, { type: blob.type || 'image/jpeg' });
          const fd = new FormData(); fd.append('file', file); fd.append('fileName', file.name);
          const upRes = await fetch('/api/workflows/upload', { method: 'POST', body: fd });
          const upData = await upRes.json();
          if (upRes.ok && upData.url) {
            console.log(`[Identity Swap] Re-uploaded pose image: ${upData.url.slice(0, 80)}...`);
            poseUrl = upData.url;
          }
        } catch (err) {
          console.warn('[Identity Swap] Failed to re-upload pose, using original URL:', err);
        }
      }

      setGenerationProgress('Generating...');
      const imageInput = [poseUrl, ...avatarImages].slice(0, 14);

      // ── Diagnostic logging ──
      console.log('═══════════════════════════════════════════');
      console.log('[Identity Swap] GENERATION DEBUG');
      console.log('[Identity Swap] Scene URL (sent to analyze):', selectedScene.url?.slice(0, 100));
      console.log('[Identity Swap] Pose URL (@1):', poseUrl?.slice(0, 100));
      console.log('[Identity Swap] Avatar images (@2+):', avatarImages.map((u, i) => `@${i+2}: ${u.slice(0, 80)}`));
      console.log('[Identity Swap] Total image_input count:', imageInput.length);
      console.log('[Identity Swap] FULL PROMPT:', prompt);
      console.log('[Identity Swap] image_input URLs:');
      imageInput.forEach((u, i) => console.log(`  @${i+1}: ${u}`));
      console.log('═══════════════════════════════════════════');

      const res = await fetch('/api/generate-image', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, model: 'nano-banana-2', aspect_ratio: aspectRatio, resolution, output_format: 'png', image_input: imageInput }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Generation failed');

      if (data.imageUrl) {
        // Instant result (rare)
        generatedResults.push({ url: data.imageUrl, prompt, sourceUrl: selectedScene.url });
        setResults(generatedResults);
        setGenerationStatus('completed');
      } else if (data.taskId) {
        const provider = data.provider === 'wavespeed' ? 'wavespeed' as const : 'kie' as const;

        // Register background task — survives navigation
        if (userId) {
          addBgTask({
            id: `idswap-${data.taskId}`,
            taskId: data.taskId,
            provider,
            type: 'identity-swap',
            prompt,
            sourceUrl: selectedScene.url,
            config: { aspectRatio, resolution },
            userId,
            createdAt: Date.now(),
            status: 'polling',
          });
        }

        setGenerationProgress('Generating — you can leave this page');

        // Also poll in-page for users who stay
        try {
          const imageUrl = await pollImageStatus(data.taskId, provider);
          if (imageUrl) {
            generatedResults.push({ url: imageUrl, prompt, sourceUrl: selectedScene.url });
            setResults(generatedResults);
            setGenerationStatus('completed');
            // Mark bg task as completed IMMEDIATELY so poller doesn't double-notify
            const { updateBgTask: updateTask } = await import('@/lib/background-tasks');
            updateTask(`idswap-${data.taskId}`, { status: 'completed', imageUrl });
          }
        } catch {
          // If in-page poll fails/times out, bg poller will handle it
          setGenerationStatus('idle');
          setGenerationProgress('');
          return;
        }
      }

      if (generatedResults.length === 0) throw new Error('No image generated');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Generation failed');
      setGenerationStatus('failed');
      if (generatedResults.length > 0) setResults(generatedResults);
    }
  };

  const handleDownload = async (url: string) => {
    try {
      const response = await fetch(`/api/proxy-image?url=${encodeURIComponent(url)}`);
      if (!response.ok) throw new Error();
      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = blobUrl; a.download = `identity-swap-${Date.now()}.png`;
      document.body.appendChild(a); a.click(); document.body.removeChild(a); URL.revokeObjectURL(blobUrl);
    } catch { window.open(url, '_blank'); }
  };

  const reset = () => {
    setGenerationStatus('idle'); setResults([]); setError(null); setGenerationProgress(''); setSavedToLibrary(false);
  };

  const isGenerating = generationStatus === 'generating' || generationStatus === 'analyzing';

  // ─────────────────────────────────────────────────────────────────────────
  // RENDER
  // ─────────────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-[22px] font-bold text-[#171717]">Identity Swap</h1>
        <p className="text-[14px] text-[#9CA3AF] mt-1">
          Recreate any pose with your AI avatar
        </p>
      </div>

      {/* Preview flow: Reference + Scene → Result */}
      {(avatarImages.length > 0 || selectedScene || results.length > 0) && (
        <div className="flex items-center justify-center gap-4 py-4">
          {/* Face preview */}
          <div className="text-center">
            {avatarImages.length > 0 ? (
              <img src={avatarImages[0]} alt="Face" loading="lazy" className="w-20 h-20 rounded-2xl object-cover border border-[rgba(34,42,53,0.08)] shadow-sm" />
            ) : (
              <div className="w-20 h-20 rounded-2xl bg-[#F3F4F6] border border-dashed border-[rgba(34,42,53,0.12)] flex items-center justify-center">
                <User className="h-6 w-6 text-[#D1D5DB]" />
              </div>
            )}
            <p className="text-[11px] text-[#9CA3AF] mt-1.5 font-medium">Reference</p>
          </div>

          <Plus className="h-4 w-4 text-[#D1D5DB] flex-shrink-0" />

          {/* Scene preview */}
          <div className="text-center">
            {selectedScene ? (
              <img src={displayUrl(selectedScene)} alt="Scene" loading="lazy" className="w-20 h-20 rounded-2xl object-cover border border-[rgba(34,42,53,0.08)] shadow-sm" />
            ) : (
              <div className="w-20 h-20 rounded-2xl bg-[#F3F4F6] border border-dashed border-[rgba(34,42,53,0.12)] flex items-center justify-center">
                <ImageIcon className="h-6 w-6 text-[#D1D5DB]" />
              </div>
            )}
            <p className="text-[11px] text-[#9CA3AF] mt-1.5 font-medium">Scene</p>
          </div>

          <ArrowRight className="h-4 w-4 text-[#C15F3C] flex-shrink-0" />

          {/* Result preview */}
          <div className="text-center">
            {results.length > 0 ? (
              <img src={results[0].url} alt="Result" loading="lazy" className="w-20 h-20 rounded-2xl object-cover border-2 border-[#C15F3C] shadow-sm" />
            ) : (
              <div className="w-20 h-20 rounded-2xl bg-[#FDF8F6] border border-dashed border-[#C15F3C]/30 flex items-center justify-center">
                <ScanFace className="h-6 w-6 text-[#C15F3C]/40" />
              </div>
            )}
            <p className={`text-[11px] mt-1.5 font-medium ${results.length > 0 ? 'text-[#C15F3C]' : 'text-[#D1D5DB]'}`}>Result</p>
          </div>
        </div>
      )}

      {/* Two-box layout */}
      <div className="grid grid-cols-2 gap-4">
        {/* ─── FACE BOX ─── */}
        <div
          className="relative bg-[#F9FAFB] rounded-2xl border border-[rgba(34,42,53,0.06)] overflow-hidden cursor-pointer hover:border-[rgba(34,42,53,0.12)] transition-all group"
          onClick={() => setShowAvatarPicker(!showAvatarPicker)}
        >
          <input ref={avatarInputRef} type="file" accept="image/*" onChange={handleAvatarUpload} className="hidden" />

          {avatarImages.length > 0 ? (
            <div className="aspect-[4/3] relative">
              <img src={avatarImages[0]} alt="Avatar" loading="lazy" className="w-full h-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />
              <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between">
                <div>
                  <p className="text-[10px] text-white/70 uppercase tracking-wider font-medium">Face</p>
                  <p className="text-[12px] text-white font-medium">{avatarImages.length} reference{avatarImages.length !== 1 ? 's' : ''}</p>
                </div>
                <button
                  onClick={e => { e.stopPropagation(); avatarInputRef.current?.click(); }}
                  className="p-1.5 bg-white/20 rounded-lg hover:bg-white/30 transition-colors"
                >
                  <Plus className="h-3.5 w-3.5 text-white" />
                </button>
              </div>
              {avatarImages.length > 1 && (
                <div className="absolute top-2 right-2 flex -space-x-2">
                  {avatarImages.slice(1, 4).map((url, i) => (
                    <img key={i} src={url} alt="" loading="lazy" className="w-7 h-7 rounded-lg object-cover border-2 border-white" />
                  ))}
                  {avatarImages.length > 4 && (
                    <div className="w-7 h-7 rounded-lg bg-black/40 border-2 border-white flex items-center justify-center text-[9px] text-white font-medium">
                      +{avatarImages.length - 4}
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="aspect-[4/3] flex flex-col items-center justify-center gap-3 px-6">
              <div className="w-12 h-12 rounded-full border border-dashed border-[rgba(34,42,53,0.12)] flex items-center justify-center bg-white">
                <User className="h-5 w-5 text-[#D1D5DB]" />
              </div>
              <div className="text-center">
                <p className="text-[12px] text-[#6B7280] uppercase tracking-wider font-medium">Face</p>
                <p className="text-[12px] text-[#9CA3AF]">Upload reference</p>
              </div>
            </div>
          )}
        </div>

        {/* ─── SCENE BOX ─── */}
        <div
          className="relative bg-[#F9FAFB] rounded-2xl border border-[rgba(34,42,53,0.06)] overflow-hidden cursor-pointer hover:border-[rgba(34,42,53,0.12)] transition-all group"
          onClick={() => setShowScenePicker(!showScenePicker)}
        >
          <input ref={refUploadInputRef} type="file" accept="image/*" multiple onChange={handleRefUpload} className="hidden" />

          {selectedScene ? (
            <div className="aspect-[4/3] relative">
              <img src={displayUrl(selectedScene)} alt="Scene" loading="lazy" className="w-full h-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />
              <div className="absolute bottom-3 left-3">
                <p className="text-[10px] text-white/70 uppercase tracking-wider font-medium">Scene</p>
                <p className="text-[12px] text-white font-medium">Pose selected</p>
              </div>
              <button
                onClick={e => { e.stopPropagation(); setShowScenePicker(true); }}
                className="absolute bottom-3 right-3 p-1.5 bg-white/20 rounded-lg hover:bg-white/30 transition-colors"
              >
                <RefreshCw className="h-3.5 w-3.5 text-white" />
              </button>
            </div>
          ) : (
            <div className="aspect-[4/3] flex flex-col items-center justify-center gap-3 px-6">
              <div className="w-12 h-12 rounded-full border border-dashed border-[rgba(34,42,53,0.12)] flex items-center justify-center bg-white">
                <ImageIcon className="h-5 w-5 text-[#D1D5DB]" />
              </div>
              <div className="text-center">
                <p className="text-[12px] text-[#6B7280] uppercase tracking-wider font-medium">Scene</p>
                <p className="text-[12px] text-[#9CA3AF]">Upload or scrape</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ─── Avatar picker dropdown ─── */}
      {showAvatarPicker && (
        <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-4 space-y-3 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-[13px] font-medium text-[#171717]">Avatar Images</p>
            <button onClick={() => setShowAvatarPicker(false)} className="p-1 hover:bg-[#F3F4F6] rounded-lg">
              <X className="h-3.5 w-3.5 text-[#9CA3AF]" />
            </button>
          </div>

          {/* ── Create New Avatar ── */}
          <button
            onClick={() => avatarInputRef.current?.click()}
            className="w-full flex items-center gap-3 px-3 py-3 bg-[#FDF8F6] border border-[#C15F3C]/15 rounded-xl text-[13px] text-[#C15F3C] font-medium hover:bg-[#FAEEE9] transition-colors"
          >
            <div className="w-8 h-8 rounded-lg bg-[#C15F3C]/10 flex items-center justify-center flex-shrink-0">
              <Plus className="h-4 w-4 text-[#C15F3C]" />
            </div>
            <div className="text-left">
              <span className="block">Upload New Face References</span>
              <span className="text-[10px] text-[#C15F3C]/60 font-normal">Upload 1-5 photos of the same person</span>
            </div>
          </button>

          {/* ── Current uploaded images (before saving) ── */}
          {avatarImages.length > 0 && (
            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-medium text-[#9CA3AF] uppercase tracking-wider">Current References</p>
                <span className="text-[11px] text-[#9CA3AF]">{avatarImages.length} image{avatarImages.length !== 1 ? 's' : ''}</span>
              </div>
              <div className="grid grid-cols-5 gap-2">
                {avatarImages.map((url, i) => (
                  <div key={i} className="relative aspect-square rounded-xl overflow-hidden border border-[rgba(34,42,53,0.06)]">
                    <img src={url} alt={`Avatar ${i + 1}`} loading="lazy" className="w-full h-full object-cover" />
                    <button
                      onClick={() => removeAvatarImage(i)}
                      className="absolute top-1 right-1 p-0.5 bg-red-500 text-white rounded-full hover:bg-red-600"
                    >
                      <X className="h-2.5 w-2.5" />
                    </button>
                  </div>
                ))}
                <button
                  onClick={() => avatarInputRef.current?.click()}
                  className="aspect-square rounded-xl border border-dashed border-[rgba(34,42,53,0.12)] flex items-center justify-center hover:bg-[#F9FAFB] transition-colors"
                >
                  <Plus className="h-4 w-4 text-[#9CA3AF]" />
                </button>
              </div>

              {/* Save as avatar */}
              {!showSaveAvatar ? (
                <button onClick={() => setShowSaveAvatar(true)} className="w-full flex items-center justify-center gap-1.5 px-3 py-2 bg-[#171717] text-white rounded-xl text-[12px] font-medium hover:bg-[#2A2A2A] transition-colors">
                  <Save className="h-3.5 w-3.5" /> Save as Avatar
                </button>
              ) : (
                <div className="flex gap-2">
                  <input value={avatarName} onChange={e => setAvatarName(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleSaveAvatar()} placeholder="Avatar name..." className="flex-1 px-3 py-2 text-[13px] bg-[#F9FAFB] border border-[rgba(34,42,53,0.06)] rounded-lg" autoFocus />
                  <button onClick={handleSaveAvatar} disabled={!avatarName.trim() || isSavingAvatar} className="px-4 py-2 bg-[#171717] text-white rounded-lg text-[13px] font-medium disabled:opacity-40">
                    {isSavingAvatar ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Save'}
                  </button>
                  <button onClick={() => { setShowSaveAvatar(false); setAvatarName(''); }} className="px-2 text-[#9CA3AF] hover:text-[#171717]">
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>
          )}

          {/* ── Saved Avatars ── */}
          {savedAvatars.length > 0 && (
            <div className="space-y-1.5">
              {(avatarImages.length > 0) && <div className="border-t border-[rgba(34,42,53,0.06)] mt-1" />}
              <p className="text-[11px] font-medium text-[#9CA3AF] uppercase tracking-wider">Saved Avatars</p>
              {savedAvatars.map(avatar => (
                <div
                  key={avatar.id}
                  className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-[13px] cursor-pointer group transition-all ${
                    avatarImages.length > 0 && avatarImages[0] === avatar.image_urls[0]
                      ? 'bg-[#FDF8F6] border border-[#C15F3C]/15'
                      : 'bg-[#F9FAFB] hover:bg-[#F3F4F6] border border-transparent'
                  }`}
                  onClick={() => { setAvatarImages(avatar.image_urls); setShowAvatarPicker(false); }}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img src={avatar.image_urls[0]} alt={avatar.name} loading="lazy" className="w-9 h-9 rounded-lg object-cover border border-[rgba(34,42,53,0.06)]" />
                    <div className="min-w-0">
                      <span className="truncate font-medium text-[#171717] block">{avatar.name}</span>
                      <span className="text-[10px] text-[#9CA3AF]">{avatar.image_urls.length} reference{avatar.image_urls.length !== 1 ? 's' : ''}</span>
                    </div>
                  </div>
                  <button onClick={e => { e.stopPropagation(); handleDeleteAvatar(avatar.id); }} className="text-[#D1D5DB] hover:text-red-500 opacity-0 group-hover:opacity-100 ml-2">
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ─── Scene picker dropdown ─── */}
      {showScenePicker && (
        <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-4 space-y-3 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-[13px] font-medium text-[#171717]">Choose Scene</p>
            <button onClick={() => setShowScenePicker(false)} className="p-1 hover:bg-[#F3F4F6] rounded-lg">
              <X className="h-3.5 w-3.5 text-[#9CA3AF]" />
            </button>
          </div>

          {/* Source toggle */}
          <div className="flex gap-1 p-1 bg-[#F3F4F6] rounded-lg">
            <button
              onClick={() => setReferenceSource('instagram')}
              className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md text-[12px] font-medium transition-all ${referenceSource === 'instagram' ? 'bg-white text-[#171717] shadow-sm' : 'text-[#6B7280]'}`}
            >
              <Search className="h-3 w-3" /> Instagram
            </button>
            <button
              onClick={() => setReferenceSource('url')}
              className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md text-[12px] font-medium transition-all ${referenceSource === 'url' ? 'bg-white text-[#171717] shadow-sm' : 'text-[#6B7280]'}`}
            >
              <ImageIcon className="h-3 w-3" /> Paste URL
            </button>
            <button
              onClick={() => setReferenceSource('upload')}
              className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md text-[12px] font-medium transition-all ${referenceSource === 'upload' ? 'bg-white text-[#171717] shadow-sm' : 'text-[#6B7280]'}`}
            >
              <Upload className="h-3 w-3" /> Upload
            </button>
          </div>

          {referenceSource === 'instagram' && (
            <div className="space-y-3">
              <div className="flex gap-2">
                <input value={profileInput} onChange={e => setProfileInput(e.target.value)} onKeyDown={e => e.key === 'Enter' && addProfile()} placeholder="@username" className="flex-1 px-3 py-2 text-[13px] bg-[#F9FAFB] border border-[rgba(34,42,53,0.06)] rounded-lg" />
                <button onClick={addProfile} disabled={!profileInput.trim()} className="px-3 py-2 bg-[#171717] text-white rounded-lg text-[13px] disabled:opacity-40"><Plus className="h-4 w-4" /></button>
              </div>
              {profiles.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {profiles.map((p, i) => (
                    <span key={i} className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#F3F4F6] rounded-lg text-[12px] text-[#171717]">
                      {p}
                      <button onClick={() => setProfiles(prev => prev.filter((_, idx) => idx !== i))} className="text-[#9CA3AF] hover:text-red-500"><X className="h-3 w-3" /></button>
                    </span>
                  ))}
                </div>
              )}
              <button onClick={() => handleScrape(false)} disabled={profiles.length === 0 || isScraping} className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-[#171717] text-white rounded-xl text-[13px] font-medium disabled:opacity-40">
                {isScraping ? <><Loader2 className="h-3.5 w-3.5 animate-spin" /> Scraping...</> : <><Search className="h-3.5 w-3.5" /> Scrape</>}
              </button>
              {scrapeError && <p className="text-[12px] text-red-600 bg-red-50 px-3 py-2 rounded-xl border border-red-100">{scrapeError}</p>}
              {wasCached && <p className="text-[11px] text-green-600 bg-green-50 px-3 py-1.5 rounded-lg border border-green-100">From cache</p>}
              {scrapedImages.length > 0 && (
                <div className="grid grid-cols-4 md:grid-cols-5 gap-2 max-h-[280px] overflow-y-auto">
                  {scrapedImages.map((img, i) => (
                    <button key={i} onClick={() => selectScene(i)} className={`relative aspect-square rounded-xl overflow-hidden border-2 transition-all ${img.selected ? 'border-[#C15F3C] ring-1 ring-[#C15F3C]/20' : 'border-transparent hover:border-[#D1D5DB]'}`}>
                      <img src={displayUrl(img)} alt="" loading="lazy" className="w-full h-full object-cover" />
                      {img.selected && <div className="absolute top-1 right-1 bg-[#C15F3C] rounded-full p-0.5"><CheckCircle2 className="h-3 w-3 text-white" /></div>}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {referenceSource === 'url' && (
            <div className="space-y-3">
              <div className="flex gap-2">
                <input
                  value={imageUrlInput}
                  onChange={e => { setImageUrlInput(e.target.value); setScrapeError(null); }}
                  onKeyDown={e => e.key === 'Enter' && handleAddImageUrl()}
                  placeholder="Paste Instagram post URL or direct image URL..."
                  className="flex-1 px-3 py-2 text-[13px] bg-[#F9FAFB] border border-[rgba(34,42,53,0.06)] rounded-lg"
                  disabled={isExtractingUrl}
                />
                <button
                  onClick={handleAddImageUrl}
                  disabled={!imageUrlInput.trim() || isExtractingUrl}
                  className="px-4 py-2 bg-[#171717] text-white rounded-lg text-[13px] font-medium disabled:opacity-40 flex items-center gap-1.5"
                >
                  {isExtractingUrl ? <><Loader2 className="h-3.5 w-3.5 animate-spin" /> Extracting...</> : 'Add'}
                </button>
              </div>
              {scrapeError && referenceSource === 'url' && (
                <div className="text-[12px] text-red-600 bg-red-50 px-3 py-2 rounded-xl border border-red-100">
                  {scrapeError}
                  <button
                    onClick={() => { setScrapeError(null); setReferenceSource('upload'); }}
                    className="ml-2 underline font-medium hover:text-red-700"
                  >
                    Switch to Upload
                  </button>
                </div>
              )}
              <p className="text-[11px] text-[#9CA3AF]">
                Works with Instagram post/reel URLs, or any direct image URL
              </p>
            </div>
          )}

          {referenceSource === 'upload' && (
            <div className="space-y-3">
              {uploadedRefs.length > 0 && (
                <div className="grid grid-cols-4 gap-2">
                  {uploadedRefs.map((img, i) => (
                    <div key={i} onClick={() => selectScene(i)} className={`relative aspect-square rounded-xl overflow-hidden border-2 cursor-pointer transition-all ${img.selected ? 'border-[#C15F3C] ring-1 ring-[#C15F3C]/20' : 'border-transparent hover:border-[#D1D5DB]'}`}>
                      <img src={img.url} alt="" loading="lazy" className="w-full h-full object-cover" />
                      {img.selected && <div className="absolute top-1 right-1 bg-[#C15F3C] rounded-full p-0.5"><CheckCircle2 className="h-3 w-3 text-white" /></div>}
                      <button onClick={e => { e.stopPropagation(); removeUploadedRef(i); }} className="absolute top-1 left-1 p-0.5 bg-red-500 text-white rounded-full hover:bg-red-600"><X className="h-2.5 w-2.5" /></button>
                    </div>
                  ))}
                </div>
              )}
              <button onClick={() => refUploadInputRef.current?.click()} className="w-full flex items-center justify-center gap-2 px-4 py-3 border border-dashed border-[rgba(34,42,53,0.12)] rounded-xl text-[13px] text-[#6B7280] hover:border-[rgba(34,42,53,0.24)] hover:bg-[#F9FAFB] transition-all">
                <ImageIcon className="h-4 w-4" /> Upload Image
              </button>
            </div>
          )}
        </div>
      )}

      {/* ─── Settings row ─── */}
      <div className="flex items-end gap-3">
        <div className="flex-1 grid grid-cols-2 gap-3">
          <div>
            <label className="text-[11px] font-medium text-[#9CA3AF] block mb-1">Aspect Ratio</label>
            <CustomSelect value={aspectRatio} onChange={setAspectRatio} options={ASPECT_RATIOS} />
          </div>
          <div>
            <label className="text-[11px] font-medium text-[#9CA3AF] block mb-1">Resolution</label>
            <CustomSelect value={resolution} onChange={setResolution} options={RESOLUTIONS} />
          </div>
        </div>
      </div>

      {/* ─── Generate button ─── */}
      <button
        onClick={handleGenerate}
        disabled={!canGenerate || isGenerating}
        className="w-full px-6 py-3.5 bg-[#C15F3C] text-white rounded-2xl text-[14px] font-semibold hover:bg-[#A8512F] transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
      >
        {isGenerating ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            {generationProgress} ({elapsed}s)
          </>
        ) : (
          <>
            <ScanFace className="h-4 w-4" />
            Generate
          </>
        )}
      </button>

      {/* ─── Error ─── */}
      {error && generationStatus === 'failed' && (
        <div className="text-center">
          <p className="text-[13px] text-red-600 mb-3">{error}</p>
          <button onClick={reset} className="px-4 py-2 bg-[#C15F3C] text-white rounded-xl text-[13px] font-medium hover:bg-[#A8512F]">Try Again</button>
        </div>
      )}

      {/* ─── Results ─── */}
      {results.length > 0 && (
        <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] overflow-hidden">
          <div className="p-4 border-b border-[rgba(34,42,53,0.06)] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-[#C15F3C]" />
              <span className="text-[13px] font-medium text-[#171717]">Result</span>
            </div>
            {savedToLibrary && (
              <span className="text-[11px] text-[#C15F3C] font-medium">Saved to library</span>
            )}
          </div>
          <div className="p-4">
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              {results.map((r, i) => (
                <div
                  key={i}
                  className="group relative rounded-xl overflow-hidden border border-[rgba(34,42,53,0.06)] cursor-pointer"
                  onClick={() => setLightboxUrl(r.url)}
                >
                  <img src={r.url} alt={`Generated ${i + 1}`} loading="lazy" className="w-full aspect-[3/4] object-cover" />
                  <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors" />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ─── Lightbox ─── */}
      {lightboxUrl && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-6"
          onClick={() => setLightboxUrl(null)}
        >
          <div className="relative max-w-4xl max-h-[90vh] flex flex-col items-center" onClick={e => e.stopPropagation()}>
            <img
              src={lightboxUrl}
              alt="Generated result"
              loading="lazy"
              className="max-w-full max-h-[80vh] object-contain rounded-2xl shadow-2xl"
            />
            <div className="flex items-center gap-3 mt-4">
              <button
                onClick={() => handleDownload(lightboxUrl)}
                className="px-5 py-2.5 bg-white text-[#171717] rounded-xl text-[13px] font-medium flex items-center gap-2 hover:bg-[#F3F4F6] transition-colors shadow-lg"
              >
                <Download className="h-4 w-4" /> Download
              </button>
              <button
                onClick={() => setLightboxUrl(null)}
                className="px-5 py-2.5 bg-white/10 text-white rounded-xl text-[13px] font-medium hover:bg-white/20 transition-colors"
              >
                Close
              </button>
            </div>
          </div>
          <button
            onClick={() => setLightboxUrl(null)}
            className="absolute top-6 right-6 p-2 bg-white/10 rounded-full hover:bg-white/20 transition-colors"
          >
            <X className="h-5 w-5 text-white" />
          </button>
        </div>
      )}
    </div>
  );
}
