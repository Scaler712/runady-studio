'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import {
  Upload,
  Loader2,
  Check,
  X,
  Download,
  ArrowRight,
  ChevronDown,
  Search,
  Info,
  CheckCircle2,
  Save,
  User,
  Trash2,
  RefreshCw,
  AlertTriangle,
  Plus,
  Video,
  Play,
  Link2,
} from 'lucide-react';
import { Tooltip, TooltipTrigger, TooltipContent } from '@/components/ui/tooltip';
import { getSupabaseClient } from '@/lib/supabase/client';
import { uploadMedia } from '@/lib/supabase/media';
import { createGeneration } from '@/lib/supabase/generations';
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
  | 'uploading'
  | 'generating'
  | 'completed'
  | 'failed';

type VideoSource = 'instagram' | 'upload' | 'url';

interface VideoItem {
  displayUrl: string; // thumbnail or proxy URL for display
  videoUrl: string; // actual video URL (Supabase, CDN, etc.)
  thumbnailOriginalUrl?: string; // original IG thumbnail URL (for uploading to fal as scene reference)
  selected: boolean;
  label?: string;
  duration?: number;
}

interface GeneratedResult {
  url: string;
  sourceLabel: string;
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const MAX_VIDEO_SELECTIONS = 3;
const POLL_INTERVAL_MS = 5000;
const POLL_TIMEOUT_MS = 900_000; // 15 min — Kling V3 can take ~11 min with cold start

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

function friendlyError(error: string): string {
  if (error.includes('credits exhausted') || error.includes('usage limit')) return 'API quota exceeded. Check your Apify plan.';
  if (error.includes('Invalid Apify')) return 'Scraping not configured.';
  if (error.includes('timeout') || error.includes('Timeout')) return 'Scraping timed out. Try again.';
  if (error.includes('expired')) return 'Video URL expired. Try re-scraping.';
  return error;
}

function formatDuration(seconds: number): string {
  if (!seconds) return '';
  const m = Math.floor(seconds / 60);
  const s = Math.round(seconds % 60);
  return m > 0 ? `${m}:${s.toString().padStart(2, '0')}` : `${s}s`;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function VideoSwapGenerator() {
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

  // Video source
  const [videoSource, setVideoSource] = useState<VideoSource>('instagram');
  const [showVideoPicker, setShowVideoPicker] = useState(false);

  // Instagram scrape
  const [profileInput, setProfileInput] = useState('');
  const [profiles, setProfiles] = useState<string[]>([]);
  const [scrapedVideos, setScrapedVideos] = useState<VideoItem[]>([]);
  const [isScraping, setIsScraping] = useState(false);
  const [scrapeError, setScrapeError] = useState<string | null>(null);

  // Upload
  const [uploadedVideos, setUploadedVideos] = useState<VideoItem[]>([]);
  const [isUploadingVideo, setIsUploadingVideo] = useState(false);
  const videoUploadRef = useRef<HTMLInputElement>(null);

  // Paste URL
  const [videoUrlInput, setVideoUrlInput] = useState('');
  const [isResolvingUrl, setIsResolvingUrl] = useState(false);

  // Settings
  const [characterOrientation, setCharacterOrientation] = useState<'video' | 'image'>('video');
  const [keepOriginalSound, setKeepOriginalSound] = useState(true);

  // Video preview modal
  const [previewVideoUrl, setPreviewVideoUrl] = useState<string | null>(null);

  // Generation
  const [generationStatus, setGenerationStatus] = useState<GenerationStatus>('idle');
  const [generationProgress, setGenerationProgress] = useState('');
  const [results, setResults] = useState<GeneratedResult[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [savedToLibrary, setSavedToLibrary] = useState(false);
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (!['generating', 'uploading', 'scraping'].includes(generationStatus)) { setElapsed(0); return; }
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
    Promise.all(results.map(r =>
      createGeneration({ user_id: userId, workspace_id: workspaceId || undefined, type: 'video', prompt: 'Video Swap (Kling V3 Motion Control)', model: 'kling-3.0-standard', status: 'completed', output_url: r.url,
 config: { source: 'video-swap', characterOrientation, keepOriginalSound } })
    )).then(() => setSavedToLibrary(true));
  }, [results, userId, savedToLibrary, characterOrientation, keepOriginalSound]);

  // Derived
  const allVideos = videoSource === 'instagram' ? scrapedVideos : uploadedVideos;
  const selectedVideos = allVideos.filter(v => v.selected);
  const selectedCount = selectedVideos.length;
  const canGenerate = avatarImages.length > 0 && selectedCount > 0;
  const isGenerating = generationStatus === 'generating' || generationStatus === 'uploading';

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

  const handleScrape = async () => {
    // Auto-add whatever is in the input field
    const trimmed = profileInput.trim();
    let activeProfiles = [...profiles];
    if (trimmed) {
      // If user pasted a reel/post URL, route to the paste-URL handler instead
      if (trimmed.includes('instagram.com/reel/') || trimmed.includes('instagram.com/p/')) {
        setProfileInput('');
        setVideoSource('url');
        // Route to the URL handler directly with the reel URL
        handleAddVideoUrl(trimmed);
        return;
      }
      const newProfiles = trimmed.split(',').map(p => p.trim()).filter(p => p && !activeProfiles.includes(p));
      if (newProfiles.length > 0) {
        activeProfiles = [...activeProfiles, ...newProfiles];
        setProfiles(activeProfiles);
      }
      setProfileInput('');
    }
    if (activeProfiles.length === 0) return;
    setIsScraping(true); setScrapeError(null); setGenerationStatus('scraping');
    try {
      const res = await fetch('/api/instagram/scrape', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profiles: activeProfiles, limit: 50, forceRefresh: true, contentFilter: 'video' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `Scrape failed: ${res.status}`);

      const allItems = data.images || [];
      const videoItems = allItems.filter((img: { type?: string }) => (img.type || '').toLowerCase() === 'video');
      const videos: VideoItem[] = videoItems
        .filter((img: { videoUrl?: string }) => !!img.videoUrl)
        .map((img: { url: string; thumbnail?: string; videoUrl: string; profileUsername?: string; caption?: string; videoDuration?: number }) => ({
          displayUrl: img.thumbnail?.startsWith('data:image/') ? img.thumbnail : `/api/image-proxy?url=${encodeURIComponent(img.url)}`,
          videoUrl: img.videoUrl,
          thumbnailOriginalUrl: img.url, // original IG image URL for scene reference
          selected: false,
          label: img.profileUsername ? `@${img.profileUsername}` : undefined,
          duration: img.videoDuration || 0,
        }));
      setScrapedVideos(videos);
      if (videos.length === 0) {
        setScrapeError(videoItems.length > 0
          ? `Found ${videoItems.length} video posts but no video URLs returned. Profile may be private.`
          : 'No video posts found. Make sure the profile is public and has Reels.');
      }
    } catch (err) { setScrapeError(friendlyError(err instanceof Error ? err.message : 'Scrape failed')); }
    finally { setIsScraping(false); setGenerationStatus('idle'); }
  };

  // ── Upload video file ──
  const handleVideoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !userId) return;
    setIsUploadingVideo(true);
    try {
      const result = await uploadMedia(file, 'video', userId);
      if (result) {
        setUploadedVideos(prev => [...prev, {
          displayUrl: result.url,
          videoUrl: result.url,
          selected: true,
          label: file.name,
        }]);
        setVideoSource('upload');
      }
    } catch (err) { console.error('Video upload error:', err); }
    finally {
      setIsUploadingVideo(false);
      if (videoUploadRef.current) videoUploadRef.current.value = '';
    }
  };

  // ── Paste URL ──
  const handleAddVideoUrl = async (overrideUrl?: string) => {
    const trimmed = (overrideUrl || videoUrlInput).trim();
    if (!trimmed) return;

    // If it's an IG post/reel URL, we need to extract the video via scraping
    if (trimmed.includes('instagram.com/reel/') || trimmed.includes('instagram.com/p/')) {
      setIsResolvingUrl(true);
      setVideoUrlInput('');
      setShowVideoPicker(true);
      setVideoSource('url');
      try {
        const shortCode = trimmed.match(/\/(p|reel)\/([^/?]+)/)?.[2];
        if (!shortCode) throw new Error('Could not parse Instagram URL');

        console.log(`[VideoSwap] Fetching reel ${shortCode} via scrape...`);
        const res = await fetch('/api/instagram/scrape', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ profiles: [trimmed], limit: 5, forceRefresh: true, contentFilter: 'video' }),
        });
        const data = await res.json();
        console.log(`[VideoSwap] Scrape response:`, data);
        if (!res.ok) throw new Error(data.error || 'Failed to fetch video');

        const allItems = data.images || [];
        const videoItem = allItems.find((img: { videoUrl?: string; shortCode?: string }) =>
          img.videoUrl && (img.shortCode === shortCode || true)
        );
        if (!videoItem?.videoUrl) {
          throw new Error(`No video URL found. Got ${allItems.length} items but none had a video URL. The reel may be private or the URL may be invalid.`);
        }

        setUploadedVideos(prev => [...prev, {
          displayUrl: videoItem.thumbnail?.startsWith('data:image/') ? videoItem.thumbnail : `/api/image-proxy?url=${encodeURIComponent(videoItem.url || videoItem.displayUrl)}`,
          videoUrl: videoItem.videoUrl,
          thumbnailOriginalUrl: videoItem.url, // original IG image URL for scene reference
          selected: true,
          label: 'Instagram Reel',
          duration: videoItem.videoDuration || 0,
        }]);
        setVideoSource('upload');
      } catch (err) {
        console.error('[VideoSwap] Reel fetch error:', err);
        setError(err instanceof Error ? err.message : 'Failed to extract video');
      }
      setIsResolvingUrl(false);
    } else {
      // Direct video URL — add it directly
      setUploadedVideos(prev => [...prev, {
        displayUrl: trimmed,
        videoUrl: trimmed,
        selected: true,
        label: 'Pasted URL',
      }]);
      setVideoSource('upload');
      setVideoUrlInput('');
    }
  };

  // ── Selection ──
  const toggleVideo = (index: number) => {
    const setter = videoSource === 'instagram' ? setScrapedVideos : setUploadedVideos;
    setter(prev => {
      const updated = [...prev];
      const video = updated[index];
      if (!video.selected && prev.filter(v => v.selected).length >= MAX_VIDEO_SELECTIONS) return prev;
      updated[index] = { ...video, selected: !video.selected };
      return updated;
    });
  };

  const removeUploadedVideo = (i: number) => setUploadedVideos(prev => prev.filter((_, idx) => idx !== i));

  // ── Polling ──
  const pollVideoStatus = useCallback(
    async (requestId: string): Promise<{ url: string } | null> => {
      return new Promise((resolve, reject) => {
        let pollCount = 0;
        const interval = setInterval(async () => {
          try {
            pollCount++;
            const res = await fetch(`/api/video-swap/status?requestId=${requestId}`);
            const data = await res.json();
            console.log(`[VideoSwap Poll #${pollCount}] requestId=${requestId}`, JSON.stringify(data));
            if (data.status === 'completed' && data.url) { clearInterval(interval); resolve({ url: data.url }); }
            else if (data.status === 'completed' && !data.url) {
              clearInterval(interval);
              // Extract meaningful error from fal details
              const detail = data.details?.[0] || '';
              const msgMatch = detail.match(/"msg":"([^"]+)"/);
              const errMsg = msgMatch ? msgMatch[1] : (data.error || 'Video completed but no URL returned');
              reject(new Error(errMsg));
            }
            else if (data.status === 'failed') { clearInterval(interval); reject(new Error(data.error || 'Video generation failed')); }
          } catch (err) { console.error('Poll error:', err); }
        }, POLL_INTERVAL_MS);
        setTimeout(() => { clearInterval(interval); reject(new Error('Video generation timed out after 15 minutes')); }, POLL_TIMEOUT_MS);
      });
    }, []
  );

  // ── Generate ──
  const handleGenerate = async () => {
    if (!canGenerate) return;
    setError(null); setResults([]); setSavedToLibrary(false);

    const generatedResults: GeneratedResult[] = [];

    try {
      // Upload avatar to fal storage (resize to max 1024px to stay under fal's 10MB limit)
      setGenerationStatus('uploading');
      setGenerationProgress('Uploading avatar to fal.ai...');
      const avatarBlob = await fetch(avatarImages[0]).then(r => r.blob());
      const resizedBlob = await new Promise<Blob>((resolve) => {
        const img = new window.Image();
        img.onload = () => {
          const MAX = 1024;
          let w = img.width, h = img.height;
          if (w > MAX || h > MAX) {
            const scale = MAX / Math.max(w, h);
            w = Math.round(w * scale);
            h = Math.round(h * scale);
          }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d')!;
          ctx.drawImage(img, 0, 0, w, h);
          canvas.toBlob((blob) => resolve(blob!), 'image/jpeg', 0.85);
        };
        img.src = URL.createObjectURL(avatarBlob);
      });
      console.log(`[VideoSwap] Avatar resized: ${(resizedBlob.size / 1024).toFixed(0)}KB`);
      const avatarFile = new File([resizedBlob], `avatar-${Date.now()}.jpg`, { type: 'image/jpeg' });
      const avatarFormData = new FormData();
      avatarFormData.append('file', avatarFile);
      const avatarUploadRes = await fetch('/api/fal-upload', { method: 'POST', body: avatarFormData });
      const avatarUploadData = await avatarUploadRes.json();
      console.log(`[VideoSwap] Avatar upload response:`, avatarUploadData);
      if (!avatarUploadRes.ok || !avatarUploadData.url) throw new Error(avatarUploadData.error || 'Failed to upload avatar');
      const falAvatarUrl = avatarUploadData.url;

      // For each selected video: upload to fal (for IG CDN URLs) or use directly, then submit
      setGenerationStatus('generating');
      interface ActiveJob { requestId: string; label: string; }
      const activeJobs: ActiveJob[] = [];

      for (let i = 0; i < selectedVideos.length; i++) {
        const video = selectedVideos[i];
        setGenerationProgress(`Processing video ${i + 1}/${selectedVideos.length}...`);

        try {
          let falVideoUrl = video.videoUrl;

          // Determine if this is an external URL that needs proxying to fal storage
          // Supabase URLs (our own storage) and fal.ai URLs can be used directly
          const isOurStorage = video.videoUrl.includes('supabase.co') || video.videoUrl.includes('fal.media') || video.videoUrl.includes('fal.ai');

          if (!isOurStorage) {
            setGenerationProgress(`Uploading video ${i + 1}/${selectedVideos.length} to fal.ai...`);
            console.log(`[VideoSwap] Uploading external video to fal: ${video.videoUrl.substring(0, 80)}...`);
            const uploadRes = await fetch('/api/video-swap/upload-video', {
              method: 'POST', headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ videoUrl: video.videoUrl }),
            });
            const uploadData = await uploadRes.json();
            console.log(`[VideoSwap] Upload response:`, uploadData);
            if (!uploadRes.ok || !uploadData.url) throw new Error(uploadData.error || 'Failed to upload video to fal');
            falVideoUrl = uploadData.url;
          }

          // Upload video thumbnail to fal for scene reference
          let falThumbnailUrl: string | undefined;
          if (video.thumbnailOriginalUrl) {
            try {
              console.log(`[VideoSwap] Uploading thumbnail for scene reference: ${video.thumbnailOriginalUrl.substring(0, 80)}...`);
              const thumbRes = await fetch('/api/video-swap/upload-video', {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ videoUrl: video.thumbnailOriginalUrl }),
              });
              const thumbData = await thumbRes.json();
              if (thumbRes.ok && thumbData.url) {
                falThumbnailUrl = thumbData.url;
                console.log(`[VideoSwap] Thumbnail uploaded: ${falThumbnailUrl}`);
              }
            } catch (err) {
              console.warn(`[VideoSwap] Thumbnail upload failed, will use avatar as image_url`, err);
            }
          }

          setGenerationProgress(`Submitting job ${i + 1}/${selectedVideos.length}...`);
          console.log(`[VideoSwap] Submitting: avatar=${falAvatarUrl.substring(0, 50)}... video=${falVideoUrl.substring(0, 50)}... thumbnail=${falThumbnailUrl?.substring(0, 50) || 'none'}`);
          const submitRes = await fetch('/api/video-swap', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ imageUrl: falAvatarUrl, videoUrl: falVideoUrl, thumbnailUrl: falThumbnailUrl, characterOrientation, keepOriginalSound }),
          });
          const submitData = await submitRes.json();
          console.log(`[VideoSwap] Submit response:`, JSON.stringify(submitData));
          if (!submitRes.ok || !submitData.requestId) throw new Error(submitData.error || 'Failed to submit job');
          console.log(`[VideoSwap] Job queued: ${submitData.requestId}, fal response:`, submitData.falResponse);
          activeJobs.push({ requestId: submitData.requestId, label: video.label || `Video ${i + 1}` });
        } catch (err) {
          console.error(`[VideoSwap] Video ${i + 1} failed:`, err);
          setError(err instanceof Error ? err.message : `Video ${i + 1} failed`);
        }
      }

      if (activeJobs.length === 0) throw new Error('All video uploads/submissions failed');

      setGenerationProgress(`Generating ${activeJobs.length} video${activeJobs.length > 1 ? 's' : ''} with Kling V3...`);
      const pollResults = await Promise.allSettled(
        activeJobs.map(async (job) => {
          const result = await pollVideoStatus(job.requestId);
          return { job, result };
        })
      );

      for (const pr of pollResults) {
        if (pr.status === 'fulfilled' && pr.value.result) {
          generatedResults.push({ url: pr.value.result.url, sourceLabel: pr.value.job.label });
        }
      }

      if (generatedResults.length === 0) throw new Error('No videos were generated successfully');
      setResults(generatedResults);
      setGenerationStatus('completed');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Generation failed');
      setGenerationStatus('failed');
      if (generatedResults.length > 0) setResults(generatedResults);
    }
  };

  const handleDownload = async (url: string) => {
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error();
      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = blobUrl; a.download = `video-swap-${Date.now()}.mp4`;
      document.body.appendChild(a); a.click(); document.body.removeChild(a); URL.revokeObjectURL(blobUrl);
    } catch { window.open(url, '_blank'); }
  };

  const reset = () => {
    setGenerationStatus('idle'); setResults([]); setError(null); setGenerationProgress(''); setSavedToLibrary(false);
  };

  // ─────────────────────────────────────────────────────────────────────────
  // RENDER
  // ─────────────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-[22px] font-bold text-[#171717]">Video Swap</h1>
        <p className="text-[14px] text-[#9CA3AF] mt-1">
          Swap your AI avatar into any video using Kling V3 Motion Control
        </p>
      </div>

      {/* Preview flow: Face + Video(s) → Result */}
      {(avatarImages.length > 0 || selectedCount > 0 || results.length > 0) && (
        <div className="flex items-center justify-center gap-4 py-4">
          {/* Face */}
          <div className="text-center">
            {avatarImages.length > 0 ? (
              <img src={avatarImages[0]} alt="Face" loading="lazy" className="w-20 h-20 rounded-2xl object-cover border border-[rgba(34,42,53,0.08)] shadow-sm" />
            ) : (
              <div className="w-20 h-20 rounded-2xl bg-[#F3F4F6] border border-dashed border-[rgba(34,42,53,0.12)] flex items-center justify-center">
                <User className="h-6 w-6 text-[#D1D5DB]" />
              </div>
            )}
            <p className="text-[11px] text-[#9CA3AF] mt-1.5 font-medium">Face</p>
          </div>

          <Plus className="h-4 w-4 text-[#D1D5DB] flex-shrink-0" />

          {/* Video */}
          <div className="text-center">
            {selectedCount > 0 ? (
              <div className="relative w-20 h-20 rounded-2xl overflow-hidden border border-[rgba(34,42,53,0.08)] shadow-sm bg-black">
                <div className="absolute inset-0 flex items-center justify-center">
                  <Play className="h-5 w-5 text-white fill-white" />
                </div>
                {selectedCount > 1 && (
                  <div className="absolute bottom-0.5 right-0.5 bg-black/60 rounded-md px-1 py-0.5 text-[9px] text-white font-medium">
                    x{selectedCount}
                  </div>
                )}
              </div>
            ) : (
              <div className="w-20 h-20 rounded-2xl bg-[#F3F4F6] border border-dashed border-[rgba(34,42,53,0.12)] flex items-center justify-center">
                <Video className="h-6 w-6 text-[#D1D5DB]" />
              </div>
            )}
            <p className="text-[11px] text-[#9CA3AF] mt-1.5 font-medium">Video{selectedCount > 1 ? 's' : ''}</p>
          </div>

          <ArrowRight className="h-4 w-4 text-[#C15F3C] flex-shrink-0" />

          {/* Result */}
          <div className="text-center">
            {results.length > 0 ? (
              <div className="relative w-20 h-20 rounded-2xl overflow-hidden border-2 border-[#C15F3C] shadow-sm bg-black">
                <video src={results[0].url} className="w-full h-full object-cover" muted />
                <div className="absolute inset-0 flex items-center justify-center">
                  <Play className="h-5 w-5 text-white fill-white" />
                </div>
              </div>
            ) : (
              <div className="w-20 h-20 rounded-2xl bg-[#FDF8F6] border border-dashed border-[#C15F3C]/30 flex items-center justify-center">
                <Video className="h-6 w-6 text-[#C15F3C]/40" />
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
          className="relative bg-[#F9FAFB] rounded-2xl border border-[rgba(34,42,53,0.06)] overflow-hidden cursor-pointer hover:border-[rgba(34,42,53,0.12)] transition-all"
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
                  <p className="text-[12px] text-white font-medium">1 reference</p>
                </div>
                <button onClick={e => { e.stopPropagation(); avatarInputRef.current?.click(); }} className="p-1.5 bg-white/20 rounded-lg hover:bg-white/30 transition-colors">
                  <RefreshCw className="h-3.5 w-3.5 text-white" />
                </button>
              </div>
            </div>
          ) : (
            <div className="aspect-[4/3] flex flex-col items-center justify-center gap-3 px-6">
              <div className="w-12 h-12 rounded-full border border-dashed border-[rgba(34,42,53,0.12)] flex items-center justify-center bg-white">
                <User className="h-5 w-5 text-[#D1D5DB]" />
              </div>
              <div className="text-center">
                <p className="text-[12px] text-[#6B7280] uppercase tracking-wider font-medium">Face</p>
                <p className="text-[12px] text-[#9CA3AF]">Upload 1 clear headshot</p>
              </div>
            </div>
          )}
        </div>

        {/* ─── VIDEO BOX ─── */}
        <div
          className="relative bg-[#F9FAFB] rounded-2xl border border-[rgba(34,42,53,0.06)] overflow-hidden cursor-pointer hover:border-[rgba(34,42,53,0.12)] transition-all"
          onClick={() => setShowVideoPicker(!showVideoPicker)}
        >
          <input ref={videoUploadRef} type="file" accept="video/*" onChange={handleVideoUpload} className="hidden" />
          {selectedCount > 0 ? (
            <div className="aspect-[4/3] relative bg-black">
              {selectedVideos[0]?.displayUrl && (
                <img src={selectedVideos[0].displayUrl} alt="" loading="lazy" className="w-full h-full object-cover absolute inset-0" />
              )}
              <div className="absolute inset-0 flex items-center justify-center">
                <Play className="h-10 w-10 text-white/60 fill-white/60" />
              </div>
              <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />
              <div className="absolute bottom-3 left-3">
                <p className="text-[10px] text-white/70 uppercase tracking-wider font-medium">Video</p>
                <p className="text-[12px] text-white font-medium">{selectedCount} selected</p>
              </div>
              <button onClick={e => { e.stopPropagation(); setShowVideoPicker(true); }} className="absolute bottom-3 right-3 p-1.5 bg-white/20 rounded-lg hover:bg-white/30 transition-colors">
                <RefreshCw className="h-3.5 w-3.5 text-white" />
              </button>
            </div>
          ) : (
            <div className="aspect-[4/3] flex flex-col items-center justify-center gap-3 px-6">
              <div className="w-12 h-12 rounded-full border border-dashed border-[rgba(34,42,53,0.12)] flex items-center justify-center bg-white">
                <Video className="h-5 w-5 text-[#D1D5DB]" />
              </div>
              <div className="text-center">
                <p className="text-[12px] text-[#6B7280] uppercase tracking-wider font-medium">Video</p>
                <p className="text-[12px] text-[#9CA3AF]">Scrape, upload, or paste</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ─── Avatar picker dropdown ─── */}
      {showAvatarPicker && (
        <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-4 space-y-3 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-[13px] font-medium text-[#171717]">Avatar Image</p>
            <button onClick={() => setShowAvatarPicker(false)} className="p-1 hover:bg-[#F3F4F6] rounded-lg"><X className="h-3.5 w-3.5 text-[#9CA3AF]" /></button>
          </div>

          <button onClick={() => avatarInputRef.current?.click()} className="w-full flex items-center gap-3 px-3 py-3 bg-[#FDF8F6] border border-[#C15F3C]/15 rounded-xl text-[13px] text-[#C15F3C] font-medium hover:bg-[#FAEEE9] transition-colors">
            <div className="w-8 h-8 rounded-lg bg-[#C15F3C]/10 flex items-center justify-center flex-shrink-0"><Upload className="h-4 w-4 text-[#C15F3C]" /></div>
            <div className="text-left">
              <span className="block">Upload Face Reference</span>
              <span className="text-[10px] text-[#C15F3C]/60 font-normal">1 clear headshot photo</span>
            </div>
          </button>

          {avatarImages.length > 0 && (
            <div className="space-y-2 pt-1">
              <p className="text-[11px] font-medium text-[#9CA3AF] uppercase tracking-wider">Current Reference</p>
              <div className="grid grid-cols-5 gap-2">
                {avatarImages.map((url, i) => (
                  <div key={i} className="relative aspect-square rounded-xl overflow-hidden border border-[rgba(34,42,53,0.06)]">
                    <img src={url} alt="" loading="lazy" className="w-full h-full object-cover" />
                    <button onClick={() => removeAvatarImage(i)} className="absolute top-1 right-1 p-0.5 bg-red-500 text-white rounded-full hover:bg-red-600"><X className="h-2.5 w-2.5" /></button>
                  </div>
                ))}
              </div>
              {!showSaveAvatar ? (
                <button onClick={() => setShowSaveAvatar(true)} className="w-full flex items-center justify-center gap-1.5 px-3 py-2 bg-[#171717] text-white rounded-xl text-[12px] font-medium hover:bg-[#2A2A2A]">
                  <Save className="h-3.5 w-3.5" /> Save as Avatar
                </button>
              ) : (
                <div className="flex gap-2">
                  <input value={avatarName} onChange={e => setAvatarName(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleSaveAvatar()} placeholder="Avatar name..." className="flex-1 px-3 py-2 text-[13px] bg-[#F9FAFB] border border-[rgba(34,42,53,0.06)] rounded-lg" autoFocus />
                  <button onClick={handleSaveAvatar} disabled={!avatarName.trim() || isSavingAvatar} className="px-4 py-2 bg-[#171717] text-white rounded-lg text-[13px] font-medium disabled:opacity-40">
                    {isSavingAvatar ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Save'}
                  </button>
                  <button onClick={() => { setShowSaveAvatar(false); setAvatarName(''); }} className="px-2 text-[#9CA3AF] hover:text-[#171717]"><X className="h-3.5 w-3.5" /></button>
                </div>
              )}
            </div>
          )}

          {savedAvatars.length > 0 && (
            <div className="space-y-1.5">
              {avatarImages.length > 0 && <div className="border-t border-[rgba(34,42,53,0.06)] mt-1" />}
              <p className="text-[11px] font-medium text-[#9CA3AF] uppercase tracking-wider">Saved Avatars</p>
              {savedAvatars.map(avatar => (
                <div
                  key={avatar.id}
                  className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-[13px] cursor-pointer group transition-all ${avatarImages.length > 0 && avatarImages[0] === avatar.image_urls[0] ? 'bg-[#FDF8F6] border border-[#C15F3C]/15' : 'bg-[#F9FAFB] hover:bg-[#F3F4F6] border border-transparent'}`}
                  onClick={() => { setAvatarImages(avatar.image_urls); setShowAvatarPicker(false); }}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img src={avatar.image_urls[0]} alt={avatar.name} loading="lazy" className="w-9 h-9 rounded-lg object-cover border border-[rgba(34,42,53,0.06)]" />
                    <div className="min-w-0">
                      <span className="truncate font-medium text-[#171717] block">{avatar.name}</span>
                      <span className="text-[10px] text-[#9CA3AF]">{avatar.image_urls.length} ref{avatar.image_urls.length !== 1 ? 's' : ''}</span>
                    </div>
                  </div>
                  <button onClick={e => { e.stopPropagation(); handleDeleteAvatar(avatar.id); }} className="text-[#D1D5DB] hover:text-red-500 opacity-0 group-hover:opacity-100 ml-2"><Trash2 className="h-3 w-3" /></button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ─── Video picker dropdown ─── */}
      {showVideoPicker && (
        <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-4 space-y-3 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-[13px] font-medium text-[#171717]">Choose Video</p>
            <button onClick={() => setShowVideoPicker(false)} className="p-1 hover:bg-[#F3F4F6] rounded-lg"><X className="h-3.5 w-3.5 text-[#9CA3AF]" /></button>
          </div>

          {/* Source toggle */}
          <div className="flex gap-1 p-1 bg-[#F3F4F6] rounded-lg">
            <button onClick={() => setVideoSource('instagram')} className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md text-[12px] font-medium transition-all ${videoSource === 'instagram' ? 'bg-white text-[#171717] shadow-sm' : 'text-[#6B7280]'}`}>
              <Search className="h-3 w-3" /> Instagram
            </button>
            <button onClick={() => setVideoSource('url')} className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md text-[12px] font-medium transition-all ${videoSource === 'url' ? 'bg-white text-[#171717] shadow-sm' : 'text-[#6B7280]'}`}>
              <Link2 className="h-3 w-3" /> Paste URL
            </button>
            <button onClick={() => setVideoSource('upload')} className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md text-[12px] font-medium transition-all ${videoSource === 'upload' ? 'bg-white text-[#171717] shadow-sm' : 'text-[#6B7280]'}`}>
              <Upload className="h-3 w-3" /> Upload
            </button>
          </div>

          {/* ── Instagram ── */}
          {videoSource === 'instagram' && (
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
              <div className="flex gap-2">
                <button onClick={handleScrape} disabled={(profiles.length === 0 && !profileInput.trim()) || isScraping} className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-[#171717] text-white rounded-xl text-[13px] font-medium disabled:opacity-40">
                  {isScraping ? <><Loader2 className="h-3.5 w-3.5 animate-spin" /> Scraping...</> : <><Search className="h-3.5 w-3.5" /> Scrape Videos</>}
                </button>
                {scrapedVideos.length > 0 && (
                  <button onClick={handleScrape} disabled={isScraping} className="px-3 py-2.5 border border-[rgba(34,42,53,0.06)] rounded-xl text-[#6B7280] hover:border-[rgba(34,42,53,0.12)] disabled:opacity-40" title="Re-scrape"><RefreshCw className="h-3.5 w-3.5" /></button>
                )}
              </div>
              {scrapeError && <p className="text-[12px] text-red-600 bg-red-50 px-3 py-2 rounded-xl border border-red-100">{scrapeError}</p>}
              {scrapedVideos.length > 0 && (
                <div className="grid grid-cols-3 md:grid-cols-4 gap-2 max-h-[320px] overflow-y-auto">
                  {scrapedVideos.map((video, i) => (
                    <button key={i} onClick={() => toggleVideo(i)} className={`relative aspect-[9/16] rounded-xl overflow-hidden border-2 transition-all ${video.selected ? 'border-[#C15F3C] ring-1 ring-[#C15F3C]/20' : selectedCount >= MAX_VIDEO_SELECTIONS && !video.selected ? 'border-transparent opacity-40 cursor-not-allowed' : 'border-transparent hover:border-[#D1D5DB]'}`}>
                      <img src={video.displayUrl} alt="" loading="lazy" className="w-full h-full object-cover" />
                      <div className="absolute bottom-1 left-1 flex items-center gap-1 bg-black/60 rounded-md px-1.5 py-0.5">
                        <Play className="h-2.5 w-2.5 text-white fill-white" />
                        {(video.duration ?? 0) > 0 && <span className="text-[10px] text-white">{formatDuration(video.duration!)}</span>}
                      </div>
                      {video.selected && <div className="absolute top-1 right-1 bg-[#C15F3C] rounded-full p-0.5"><CheckCircle2 className="h-3 w-3 text-white" /></div>}
                      {(video.duration ?? 0) > 30 && <div className="absolute top-1 left-1 bg-amber-500 rounded-full p-0.5" title="Over 30s"><AlertTriangle className="h-2.5 w-2.5 text-white" /></div>}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ── Paste URL ── */}
          {videoSource === 'url' && (
            <div className="space-y-3">
              <div className="flex gap-2">
                <input
                  value={videoUrlInput}
                  onChange={e => setVideoUrlInput(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && handleAddVideoUrl()}
                  placeholder="Paste Instagram reel URL or direct video URL..."
                  className="flex-1 px-3 py-2 text-[13px] bg-[#F9FAFB] border border-[rgba(34,42,53,0.06)] rounded-lg"
                  disabled={isResolvingUrl}
                />
                <button onClick={() => handleAddVideoUrl()} disabled={!videoUrlInput.trim() || isResolvingUrl} className="px-4 py-2 bg-[#171717] text-white rounded-lg text-[13px] font-medium disabled:opacity-40 flex items-center gap-1.5">
                  {isResolvingUrl ? <><Loader2 className="h-3.5 w-3.5 animate-spin" /> Fetching...</> : 'Add'}
                </button>
              </div>
              <p className="text-[11px] text-[#9CA3AF]">Works with Instagram reel URLs or direct .mp4 video URLs</p>
            </div>
          )}

          {/* ── Upload ── */}
          {videoSource === 'upload' && (
            <div className="space-y-3">
              {uploadedVideos.length > 0 && (
                <div className="space-y-2">
                  {uploadedVideos.map((video, i) => (
                    <div key={i} onClick={() => toggleVideo(i)} className={`flex items-center justify-between px-3 py-2.5 rounded-xl cursor-pointer transition-all ${video.selected ? 'bg-[#FDF8F6] border border-[#C15F3C]/15' : 'bg-[#F9FAFB] hover:bg-[#F3F4F6] border border-transparent'}`}>
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-9 h-9 rounded-lg bg-black/10 flex items-center justify-center flex-shrink-0">
                          <Play className="h-4 w-4 text-[#6B7280]" />
                        </div>
                        <div className="min-w-0">
                          <span className="truncate text-[13px] font-medium text-[#171717] block">{video.label || 'Video'}</span>
                          {(video.duration ?? 0) > 0 && <span className="text-[10px] text-[#9CA3AF]">{formatDuration(video.duration!)}</span>}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {video.selected && <CheckCircle2 className="h-4 w-4 text-[#C15F3C]" />}
                        <button onClick={e => { e.stopPropagation(); removeUploadedVideo(i); }} className="text-[#D1D5DB] hover:text-red-500"><X className="h-3.5 w-3.5" /></button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              <button
                onClick={() => videoUploadRef.current?.click()}
                disabled={isUploadingVideo}
                className="w-full flex items-center justify-center gap-2 px-4 py-3 border border-dashed border-[rgba(34,42,53,0.12)] rounded-xl text-[13px] text-[#6B7280] hover:border-[rgba(34,42,53,0.24)] hover:bg-[#F9FAFB] transition-all disabled:opacity-40"
              >
                {isUploadingVideo ? <><Loader2 className="h-4 w-4 animate-spin" /> Uploading...</> : <><Upload className="h-4 w-4" /> Upload Video File</>}
              </button>
              <p className="text-[11px] text-[#9CA3AF]">MP4, MOV, WebM. Best results with videos under 30 seconds.</p>
            </div>
          )}

          {/* Uploaded videos shown in URL tab too */}
          {videoSource === 'url' && uploadedVideos.length > 0 && (
            <div className="space-y-2 pt-1 border-t border-[rgba(34,42,53,0.06)]">
              <p className="text-[11px] font-medium text-[#9CA3AF] uppercase tracking-wider">Added Videos</p>
              {uploadedVideos.map((video, i) => (
                <div key={i} onClick={() => toggleVideo(i)} className={`flex items-center justify-between px-3 py-2 rounded-xl cursor-pointer transition-all ${video.selected ? 'bg-[#FDF8F6] border border-[#C15F3C]/15' : 'bg-[#F9FAFB] border border-transparent'}`}>
                  <div className="flex items-center gap-2 min-w-0">
                    <Play className="h-3.5 w-3.5 text-[#6B7280] flex-shrink-0" />
                    <span className="truncate text-[12px] text-[#171717]">{video.label}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    {video.selected && <CheckCircle2 className="h-3.5 w-3.5 text-[#C15F3C]" />}
                    <button onClick={e => { e.stopPropagation(); removeUploadedVideo(i); }} className="text-[#D1D5DB] hover:text-red-500"><X className="h-3 w-3" /></button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}


      {/* ─── Settings row ─── */}
      <div className="flex items-end gap-3">
        <div className="flex-1 grid grid-cols-2 gap-3">
          <div>
            <label className="text-[11px] font-medium text-[#9CA3AF] mb-1 flex items-center gap-1">
              Character Orientation
              <Tooltip>
                <TooltipTrigger asChild>
                  <Info className="w-3 h-3 text-[#6B7280] cursor-help" />
                </TooltipTrigger>
                <TooltipContent side="top" className="max-w-[260px] text-xs leading-relaxed">
                  <strong>From Video</strong> — your avatar copies the pose and movements of the person in the original video. Best for most use cases.<br /><br />
                  <strong>From Image</strong> — your avatar keeps its own pose from the uploaded image. Video must be 10 seconds or less.
                </TooltipContent>
              </Tooltip>
            </label>
            <CustomSelect value={characterOrientation} onChange={(v) => setCharacterOrientation(v as 'video' | 'image')} options={[{ value: 'video', label: 'From Video' }, { value: 'image', label: 'From Image' }]} />
          </div>
          <div>
            <label className="text-[11px] font-medium text-[#9CA3AF] block mb-1">Keep Sound</label>
            <CustomSelect value={keepOriginalSound ? 'yes' : 'no'} onChange={(v) => setKeepOriginalSound(v === 'yes')} options={[{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }]} />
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
            <Video className="h-4 w-4" />
            Generate {selectedCount > 0 ? `${selectedCount} Video${selectedCount > 1 ? 's' : ''}` : ''}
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
              <span className="text-[13px] font-medium text-[#171717]">{results.length} Video{results.length !== 1 ? 's' : ''} Generated</span>
            </div>
            {savedToLibrary && <span className="text-[11px] text-[#C15F3C] font-medium">Saved to library</span>}
          </div>
          <div className="p-4 space-y-4">
            {results.map((r, i) => (
              <div key={i} className="rounded-xl overflow-hidden border border-[rgba(34,42,53,0.06)]">
                <video src={r.url} controls className="w-full max-h-[400px] bg-black" />
                <div className="p-3 flex items-center justify-between bg-[#F9FAFB]">
                  <span className="text-[12px] text-[#6B7280]">{r.sourceLabel}</span>
                  <button onClick={() => handleDownload(r.url)} className="flex items-center gap-1.5 px-3 py-1.5 bg-[#171717] text-white rounded-lg text-[12px] font-medium hover:bg-[#2A2A2A] transition-colors">
                    <Download className="h-3 w-3" /> Download
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ─── Video Preview Modal ─── */}
      {previewVideoUrl && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-6" onClick={() => setPreviewVideoUrl(null)}>
          <div className="relative max-w-lg w-full rounded-2xl overflow-hidden bg-black" onClick={e => e.stopPropagation()}>
            <button onClick={() => setPreviewVideoUrl(null)} className="absolute top-3 right-3 z-10 p-1.5 bg-black/60 rounded-full text-white hover:bg-black/80"><X className="h-4 w-4" /></button>
            <video src={previewVideoUrl} controls autoPlay className="w-full max-h-[70vh]" />
          </div>
        </div>
      )}
    </div>
  );
}
