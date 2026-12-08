'use client';

import { useState, useRef, useCallback, useEffect, useMemo } from 'react';
import NextImage from 'next/image';
import { canOptimizeImage } from '@/lib/utils';
import {
  Upload, Trash2, Search, FolderOpen, Video, Music, Image,
  Film, Download, Loader2, Play, Pause, Sparkles, Clock, Calendar,
  X, ChevronDown, Globe,
} from 'lucide-react';
import { AppLayout } from '@/components/app-layout';
import { AuthGuard } from '@/components/auth-guard';
import { CommunityPostModal } from '@/components/community-post-modal';
import { EmptyState } from '@/components/empty-state';
import { useAuth } from '@/hooks/useAuth';
import { useWorkspace } from '@/context/workspace-context';
import {
  type MediaType,
  uploadMedia,
  createMediaItem,
  getMediaItems,
  deleteMediaItem,
} from '@/lib/supabase/media';
import { getGenerations, deleteGeneration } from '@/lib/supabase/generations';

type ViewMode = 'all' | 'generated' | 'uploaded';
type ContentType = 'all' | 'video' | 'image' | 'audio';
type SortOrder = 'newest' | 'oldest';

function formatTimeAgo(date: string): string {
  const now = new Date();
  const then = new Date(date);
  const diffMs = now.getTime() - then.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMins / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;
  return then.toLocaleDateString();
}

function formatDate(date: string): string {
  return new Date(date).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatExpiresIn(date: string): string {
  const now = new Date();
  const expires = new Date(date);
  const diffMs = expires.getTime() - now.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays <= 0) return 'Expiring soon';
  if (diffDays === 1) return '1 day left';
  return `${diffDays} days left`;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// Unified item type
interface LibraryItem {
  id: string;
  type: 'video' | 'image' | 'audio';
  source: 'generated' | 'uploaded';
  name: string;
  url: string;
  thumbnailUrl?: string;
  createdAt: string;
  expiresAt?: string;
  model?: string;
  prompt?: string;
  fileSize?: number;
  campaignId?: string | null;
}

// ─── Lightbox ────────────────────────────────────────────────
function Lightbox({
  item,
  onClose,
  onDownload,
  onDelete,
  onShare,
}: {
  item: LibraryItem;
  onClose: () => void;
  onDownload: () => void;
  onDelete: () => void;
  onShare: () => void;
}) {
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleKey);
      document.body.style.overflow = '';
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/80 backdrop-blur-sm" onClick={onClose} />

      {/* Content */}
      <div className="relative z-10 max-w-[90vw] max-h-[90vh] flex flex-col items-center">
        {/* Close button */}
        <button
          onClick={onClose}
          className="absolute -top-12 right-0 p-2 text-white/70 hover:text-white transition-colors"
        >
          <X className="h-6 w-6" />
        </button>

        {/* Media */}
        <div className="max-w-[90vw] max-h-[75vh] flex items-center justify-center">
          {item.type === 'video' ? (
            <video
              src={item.url}
              className="max-w-full max-h-[75vh] rounded-xl"
              controls
              autoPlay
              playsInline
            />
          ) : item.type === 'image' ? (
            <img
              src={item.url}
              alt={item.name}
              loading="lazy"
              className="max-w-full max-h-[75vh] rounded-xl object-contain"
            />
          ) : (
            <div className="w-80 h-40 bg-[#374151] rounded-xl flex items-center justify-center">
              <Music className="h-12 w-12 text-white/80" />
            </div>
          )}
        </div>

        {/* Info bar */}
        <div className="mt-4 flex items-center gap-3 bg-white/10 backdrop-blur-md rounded-xl px-4 py-2.5">
          <p className="text-sm text-white/90 max-w-md truncate">{item.name}</p>
          <div className="w-px h-4 bg-white/20" />
          <span className="text-xs text-white/60">{formatTimeAgo(item.createdAt)}</span>
          <div className="w-px h-4 bg-white/20" />
          <button
            onClick={onShare}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-white/20 hover:bg-white/30 rounded-lg text-xs text-white font-medium transition-colors"
          >
            <Globe className="h-3.5 w-3.5" />
            Share
          </button>
          <button
            onClick={onDownload}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-white/20 hover:bg-white/30 rounded-lg text-xs text-white font-medium transition-colors"
          >
            <Download className="h-3.5 w-3.5" />
            Download
          </button>
          <button
            onClick={onDelete}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-red-500/30 hover:bg-red-500/50 rounded-lg text-xs text-white font-medium transition-colors"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Lazy video thumbnail ────────────────────────────────────
function VideoThumb({
  item,
  onOpen,
  isErrored,
  onError,
}: {
  item: LibraryItem;
  onOpen: () => void;
  isErrored: boolean;
  onError: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [loaded, setLoaded] = useState(false);
  const observerRef = useRef<IntersectionObserver | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Lazy load: only set src when visible
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    observerRef.current = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && videoRef.current && !videoRef.current.src) {
          videoRef.current.src = item.url;
          observerRef.current?.disconnect();
        }
      },
      { rootMargin: '200px' }
    );
    observerRef.current.observe(el);

    return () => observerRef.current?.disconnect();
  }, [item.url]);

  if (isErrored) {
    return (
      <div
        className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#374151] to-[#6B7280] text-white/70 gap-2 p-4 cursor-pointer"
        onClick={onOpen}
      >
        <Film className="h-10 w-10" />
        <p className="text-[11px] text-center">Video unavailable</p>
      </div>
    );
  }

  return (
    <div ref={containerRef} className="w-full h-full relative cursor-pointer" onClick={onOpen}>
      <video
        ref={videoRef}
        className="w-full h-full object-cover"
        preload="metadata"
        playsInline
        muted
        onLoadedData={() => setLoaded(true)}
        onError={onError}
      />
      {!loaded && (
        <div className="absolute inset-0 bg-[#F3F4F6] flex items-center justify-center">
          <Film className="h-8 w-8 text-[#D1D5DB]" />
        </div>
      )}
      <div className="absolute inset-0 flex items-center justify-center bg-black/0 hover:bg-black/10 transition-colors">
        <div className="w-12 h-12 rounded-full bg-white/95 flex items-center justify-center shadow-lg">
          <Play className="h-5 w-5 text-[#171717] ml-0.5" />
        </div>
      </div>
    </div>
  );
}

// ─── Image thumbnail ─────────────────────────────────────────
function ImageThumb({
  item,
  onOpen,
}: {
  item: LibraryItem;
  onOpen: () => void;
}) {
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(false);

  if (error) {
    return (
      <div
        className="w-full h-full flex flex-col items-center justify-center bg-[#F3F4F6] text-[#9CA3AF] gap-2 cursor-pointer"
        onClick={onOpen}
      >
        <Image className="h-8 w-8" />
        <p className="text-[11px]">Image unavailable</p>
      </div>
    );
  }

  const src = item.thumbnailUrl || item.url;
  const cls = `w-full h-full object-cover transition-opacity duration-200 ${loaded ? 'opacity-100' : 'opacity-0'}`;
  return (
    <div className="w-full h-full relative cursor-pointer" onClick={onOpen}>
      {!loaded && (
        <div className="absolute inset-0 bg-[#F3F4F6] animate-pulse flex items-center justify-center">
          <Image className="h-8 w-8 text-[#D1D5DB]" />
        </div>
      )}
      {canOptimizeImage(src) ? (
        <NextImage
          src={src}
          alt={item.name}
          fill
          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
          quality={60}
          className={cls}
          onLoad={() => setLoaded(true)}
          onError={() => setError(true)}
        />
      ) : (
        <img
          src={src}
          alt={item.name}
          className={cls}
          loading="lazy"
          onLoad={() => setLoaded(true)}
          onError={() => setError(true)}
        />
      )}
    </div>
  );
}

// ─── Sort Dropdown ───────────────────────────────────────────
function SortDropdown({
  value,
  onChange,
}: {
  value: SortOrder;
  onChange: (v: SortOrder) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-1.5 text-sm text-[#6B7280] hover:text-[#171717] transition-colors"
      >
        {value === 'newest' ? 'Newest' : 'Oldest'}
        <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="absolute bottom-full mb-1 right-0 bg-white rounded-xl border border-[rgba(34,42,53,0.06)] shadow-lg py-1 min-w-[120px] z-20">
          {(['newest', 'oldest'] as const).map((option) => (
            <button
              key={option}
              onClick={() => { onChange(option); setOpen(false); }}
              className={`w-full text-left px-3 py-2 text-sm transition-colors ${
                value === option
                  ? 'text-[#171717] font-medium bg-[#F9FAFB]'
                  : 'text-[#6B7280] hover:bg-[#F9FAFB]'
              }`}
            >
              {option === 'newest' ? 'Newest' : 'Oldest'}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Type badge helper ───────────────────────────────────────
function TypeBadge({ type }: { type: 'video' | 'image' | 'audio' }) {
  const config = {
    video: { icon: Video, label: 'Video', bg: 'bg-black/70' },
    image: { icon: Image, label: 'Image', bg: 'bg-black/70' },
    audio: { icon: Music, label: 'Audio', bg: 'bg-black/70' },
  }[type];
  const Icon = config.icon;

  return (
    <div className={`absolute top-3 right-3 px-2 py-1 ${config.bg} backdrop-blur-sm rounded-lg text-[10px] text-white font-medium flex items-center gap-1 pointer-events-none`}>
      <Icon className="h-3 w-3" />
      {config.label}
    </div>
  );
}

// ─── Skeleton Card ───────────────────────────────────────────
function SkeletonCard() {
  return (
    <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] overflow-hidden animate-pulse">
      <div className="aspect-[4/5]">
        <div className="w-full h-full bg-[#F3F4F6]" />
      </div>
      <div className="p-3.5 space-y-2.5">
        <div className="h-3 bg-[#F3F4F6] rounded-full w-3/4" />
        <div className="flex items-center gap-2">
          <div className="h-2.5 bg-[#F3F4F6] rounded-full w-16" />
          <div className="h-2.5 bg-[#F3F4F6] rounded-full w-20" />
        </div>
        <div className="flex items-center justify-between pt-1">
          <div className="h-2.5 bg-[#F3F4F6] rounded-full w-12" />
          <div className="flex gap-1">
            <div className="h-7 w-7 bg-[#F3F4F6] rounded-lg" />
            <div className="h-7 w-7 bg-[#F3F4F6] rounded-lg" />
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Main Library ────────────────────────────────────────────
function LibraryContent() {
  const { user } = useAuth();
  const { workspaceId } = useWorkspace();
  const [viewMode, setViewMode] = useState<ViewMode>('all');
  const [contentType, setContentType] = useState<ContentType>('all');
  const [sortOrder, setSortOrder] = useState<SortOrder>('newest');
  const [items, setItems] = useState<LibraryItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [erroredIds, setErroredIds] = useState<Set<string>>(new Set());
  const [lightboxItem, setLightboxItem] = useState<LibraryItem | null>(null);
  const [shareItem, setShareItem] = useState<LibraryItem | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const dataLoadedRef = useRef<string | null>(null);

  // Load ALL items once per workspace, filter client-side
  useEffect(() => {
    if (!user || !workspaceId || dataLoadedRef.current === workspaceId) return;
    dataLoadedRef.current = workspaceId;

    const loadItems = async () => {
      setIsLoading(true);
      const allItems: LibraryItem[] = [];

      try {
        // Load both sources in parallel
        const [generations, mediaItems] = await Promise.all([
          getGenerations(workspaceId, { limit: 200 }),
          getMediaItems(workspaceId, {}),
        ]);

        for (const gen of generations) {
          if (gen.output_url) {
            allItems.push({
              id: gen.id,
              type: gen.type as 'video' | 'image' | 'audio',
              source: 'generated',
              name: gen.prompt?.slice(0, 50) + ((gen.prompt?.length || 0) > 50 ? '...' : '') || 'Generation',
              url: gen.output_url,
              thumbnailUrl: gen.thumbnail_url || undefined,
              createdAt: gen.created_at || new Date().toISOString(),
              expiresAt: gen.expires_at || undefined,
              model: gen.model,
              prompt: gen.prompt,
            });
          }
        }

        for (const media of mediaItems) {
          allItems.push({
            id: media.id,
            type: media.type === 'broll' ? 'video' : media.type as 'video' | 'image' | 'audio',
            source: 'uploaded',
            name: media.name,
            url: media.file_url,
            thumbnailUrl: media.thumbnail_url || undefined,
            createdAt: media.created_at,
            fileSize: media.file_size,
            campaignId: media.campaign_id,
          });
        }

        allItems.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        setItems(allItems);
      } catch (err) {
        console.error('Failed to load library:', err);
        setError('Failed to load library. Please refresh.');
      } finally {
        setIsLoading(false);
      }
    };

    loadItems();
  }, [user, workspaceId]);

  // Client-side filtering and sorting
  const filteredItems = useMemo(() => {
    const filtered = items.filter(item => {
      // Source filter
      if (viewMode === 'generated' && item.source !== 'generated') return false;
      if (viewMode === 'uploaded' && item.source !== 'uploaded') return false;

      // Type filter
      if (contentType === 'video' && item.type !== 'video') return false;
      if (contentType === 'image' && item.type !== 'image') return false;
      if (contentType === 'audio' && item.type !== 'audio') return false;

      // Search filter
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        return item.name.toLowerCase().includes(q) ||
               item.prompt?.toLowerCase().includes(q);
      }

      return true;
    });

    // Sort
    return filtered.sort((a, b) => {
      const aTime = new Date(a.createdAt).getTime();
      const bTime = new Date(b.createdAt).getTime();
      return sortOrder === 'newest' ? bTime - aTime : aTime - bTime;
    });
  }, [items, viewMode, contentType, searchQuery, sortOrder]);

  const handleFileSelect = useCallback(async (files: FileList | null) => {
    if (!files || files.length === 0 || !user) return;

    setIsUploading(true);
    setError(null);
    setUploadProgress(0);

    const fileArr = Array.from(files);
    const total = fileArr.length;
    let completed = 0;

    // Upload in parallel; each file resolves to an item or null, then we splice all in at once.
    const results = await Promise.all(
      fileArr.map(async (file) => {
        try {
          const fileType = file.type.startsWith('video/') ? 'video' :
                          file.type.startsWith('image/') ? 'image' :
                          file.type.startsWith('audio/') ? 'audio' : 'video';

          const result = await uploadMedia(file, fileType as MediaType, user.id);

          if (!result) return null;

          const mediaItem = await createMediaItem(user.id, {
            name: file.name,
            type: fileType as MediaType,
            file_url: result.url,
            file_size: file.size,
          });

          if (!mediaItem) return null;

          completed++;
          setUploadProgress((completed / total) * 100);

          return {
            id: mediaItem.id,
            type: fileType as 'video' | 'image' | 'audio',
            source: 'uploaded' as const,
            name: file.name,
            url: result.url,
            createdAt: mediaItem.created_at,
            fileSize: file.size,
          };
        } catch (err) {
          console.error('Upload error:', err);
          setError(`Failed to upload ${file.name}`);
          return null;
        }
      })
    );

    const newItems = results.filter((item) => item !== null) as LibraryItem[];
    if (newItems.length > 0) {
      setItems((prev) => [...newItems, ...prev]);
    }

    setIsUploading(false);
    setUploadProgress(0);
  }, [user]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    handleFileSelect(e.dataTransfer.files);
  }, [handleFileSelect]);

  const handleDelete = async (item: LibraryItem) => {
    if (!confirm(`Delete "${item.name}"?`)) return;

    let success = false;
    if (item.source === 'generated') {
      success = await deleteGeneration(item.id);
    } else {
      const urlParts = item.url.split('/media/');
      const path = urlParts[1] || '';
      success = await deleteMediaItem(item.id, path);
    }

    if (success) {
      setItems(prev => prev.filter(i => i.id !== item.id));
      if (lightboxItem?.id === item.id) setLightboxItem(null);
    }
  };

  const handleDownload = async (item: LibraryItem) => {
    const ext = item.type === 'video' ? '.mp4' : item.type === 'image' ? '.png' : '';
    const filename = item.name.includes('.') ? item.name : `${item.name}${ext}`;
    try {
      const res = await fetch(`/api/download-proxy?url=${encodeURIComponent(item.url)}&filename=${encodeURIComponent(filename)}`);
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(blobUrl);
    } catch {
      // Fallback: open proxy URL directly (will download due to Content-Disposition header)
      window.open(`/api/download-proxy?url=${encodeURIComponent(item.url)}&filename=${encodeURIComponent(filename)}`, '_blank');
    }
  };

  // Content type pill configs
  const contentPills: { key: ContentType; label: string; icon?: typeof Video }[] = [
    { key: 'all', label: 'All' },
    { key: 'video', label: 'Videos', icon: Video },
    { key: 'image', label: 'Images', icon: Image },
    { key: 'audio', label: 'Audio', icon: Music },
  ];

  return (
    <AppLayout>
      <div className="max-w-7xl mx-auto p-4 md:p-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
          <div>
            <h1 className="text-2xl font-semibold text-[#171717] tracking-tight">Library</h1>
            <p className="text-[#9CA3AF] text-sm mt-1">Generated content auto-deletes after 14 days</p>
          </div>

          <div className="flex items-center gap-3">
            {/* Search */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#9CA3AF]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search..."
                className="pl-10 pr-4 py-2.5 bg-[#F9FAFB] border-none rounded-full text-sm text-[#171717] placeholder:text-[#D1D5DB] focus:outline-none focus:ring-2 focus:ring-[#171717]/10 w-full sm:w-48 transition-all"
              />
            </div>

            {/* Upload Button */}
            <input
              ref={fileInputRef}
              type="file"
              accept="video/*,image/*,audio/*"
              multiple
              className="hidden"
              onChange={(e) => handleFileSelect(e.target.files)}
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading}
              className="px-4 py-2.5 bg-[#171717] hover:bg-[#2a2a2a] text-white text-sm font-medium rounded-full transition-all disabled:opacity-50 flex items-center gap-2"
            >
              {isUploading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {Math.round(uploadProgress)}%
                </>
              ) : (
                <>
                  <Upload className="h-4 w-4" />
                  Upload
                </>
              )}
            </button>
          </div>
        </div>

        {/* Filter pills + Sort */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
          <div className="flex flex-wrap items-center gap-6">
            {/* Content type pills */}
            <div className="flex items-center gap-1.5">
              {contentPills.map(({ key, label, icon: Icon }) => (
                <button
                  key={key}
                  onClick={() => setContentType(key)}
                  className={`px-3 py-1.5 text-[13px] font-medium rounded-full transition-all flex items-center gap-1.5 ${
                    contentType === key
                      ? 'bg-[#171717] text-white'
                      : 'bg-[#F3F4F6] text-[#6B7280] hover:bg-[#E5E7EB]'
                  }`}
                >
                  {Icon && <Icon className="h-3.5 w-3.5" />}
                  {label}
                </button>
              ))}
            </div>

            {/* Divider */}
            <div className="w-px h-5 bg-[#E5E7EB]" />

            {/* Source pills */}
            <div className="flex items-center gap-1.5">
              {(['all', 'generated', 'uploaded'] as const).map((mode) => (
                <button
                  key={mode}
                  onClick={() => setViewMode(mode)}
                  className={`px-3 py-1.5 text-[13px] font-medium rounded-full transition-all flex items-center gap-1.5 ${
                    viewMode === mode
                      ? 'bg-[#171717] text-white'
                      : 'bg-[#F3F4F6] text-[#6B7280] hover:bg-[#E5E7EB]'
                  }`}
                >
                  {mode === 'generated' && <Sparkles className="h-3.5 w-3.5" />}
                  {mode === 'uploaded' && <Upload className="h-3.5 w-3.5" />}
                  {mode.charAt(0).toUpperCase() + mode.slice(1)}
                </button>
              ))}
            </div>
          </div>

          {/* Sort + count */}
          <div className="flex items-center gap-4">
            <span className="text-[11px] text-[#9CA3AF] uppercase tracking-wide font-medium">
              {filteredItems.length} item{filteredItems.length !== 1 ? 's' : ''}
            </span>
            <SortDropdown value={sortOrder} onChange={setSortOrder} />
          </div>
        </div>

        {/* Content */}
        <div onDrop={handleDrop} onDragOver={(e) => e.preventDefault()}>
          {error && (
            <div className="mb-4 px-4 py-3 bg-red-50 border border-red-100 rounded-xl text-sm text-red-600">
              {error}
            </div>
          )}

          {isLoading ? (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
              {[...Array(10)].map((_, i) => (
                <SkeletonCard key={i} />
              ))}
            </div>
          ) : filteredItems.length === 0 ? (
            <EmptyState
              icon={FolderOpen}
              title={viewMode === 'generated' ? 'No generated content yet' :
                     viewMode === 'uploaded' ? 'No uploads yet' : 'Your library is empty'}
              description={viewMode === 'generated' ? 'Generate your first ad creative to see it here.' :
                           viewMode === 'uploaded' ? 'Drop files here or click the upload button above.' :
                           'Generated content and uploaded media will appear here.'}
              actionLabel="Generate Content"
              actionHref="/generate"
              secondaryAction={{ label: "Browse Templates", href: "/templates" }}
              tips={[
                "Videos and images you create are saved automatically",
                "Generated content auto-deletes after 14 days - download to keep",
                "Use filters to quickly find videos or images",
              ]}
            />
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
              {filteredItems.map((item) => (
                <div
                  key={item.id}
                  className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] overflow-hidden hover:shadow-md transition-all group"
                >
                  {/* Preview */}
                  <div className={`aspect-[4/5] bg-[#F9FAFB] relative`}>
                    {item.type === 'video' ? (
                      <VideoThumb
                        item={item}
                        onOpen={() => setLightboxItem(item)}
                        isErrored={erroredIds.has(item.id)}
                        onError={() => setErroredIds(prev => new Set([...prev, item.id]))}
                      />
                    ) : item.type === 'image' ? (
                      <ImageThumb
                        item={item}
                        onOpen={() => setLightboxItem(item)}
                      />
                    ) : (
                      <div
                        className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#374151] to-[#6B7280] cursor-pointer"
                        onClick={() => setLightboxItem(item)}
                      >
                        <Music className="h-12 w-12 text-white/80" />
                      </div>
                    )}

                    {/* Type badge (top-right) */}
                    <TypeBadge type={item.type} />

                    {/* Source badge (top-left) */}
                    <div className="absolute top-3 left-3 px-2 py-1 bg-black/70 backdrop-blur-sm rounded-lg text-[10px] text-white font-medium flex items-center gap-1 pointer-events-none">
                      {item.source === 'generated' ? (
                        <>
                          <Sparkles className="h-3 w-3" />
                          AI
                        </>
                      ) : (
                        <>
                          <Upload className="h-3 w-3" />
                          Upload
                        </>
                      )}
                    </div>

                    {/* Expiry badge */}
                    {item.expiresAt && (
                      <div className="absolute bottom-3 left-3 px-2 py-1 bg-black/70 backdrop-blur-sm rounded-lg text-[10px] text-white flex items-center gap-1 pointer-events-none">
                        <Calendar className="h-3 w-3" />
                        {formatExpiresIn(item.expiresAt)}
                      </div>
                    )}
                  </div>

                  {/* Info */}
                  <div className="p-3.5">
                    <p className="text-sm text-[#171717] font-medium line-clamp-1 mb-1" title={item.name}>
                      {item.name}
                    </p>

                    {/* Model + Campaign */}
                    <div className="flex items-center gap-1.5 mb-2">
                      {item.model && (
                        <span className="text-[11px] text-[#9CA3AF] uppercase tracking-wide font-medium">
                          {item.model}
                        </span>
                      )}
                      {item.campaignId && (
                        <span className="inline-flex items-center px-1.5 py-0.5 text-[9px] font-semibold rounded-full bg-[#F3F4F6] text-[#6B7280]">
                          Campaign
                        </span>
                      )}
                    </div>

                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5 text-xs text-[#9CA3AF]">
                        <span>{formatDate(item.createdAt)}</span>
                        {item.fileSize && (
                          <span className="text-[#D1D5DB]">·</span>
                        )}
                        {item.fileSize && (
                          <span>{formatFileSize(item.fileSize)}</span>
                        )}
                      </div>

                      <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={(e) => { e.stopPropagation(); handleDownload(item); }}
                          className="p-1.5 text-[#9CA3AF] hover:text-[#171717] hover:bg-[#F9FAFB] rounded-lg transition-all"
                          title="Download"
                        >
                          <Download className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={(e) => { e.stopPropagation(); handleDelete(item); }}
                          className="p-1.5 text-[#9CA3AF] hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                          title="Delete"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Lightbox */}
      {lightboxItem && (
        <Lightbox
          item={lightboxItem}
          onClose={() => setLightboxItem(null)}
          onDownload={() => handleDownload(lightboxItem)}
          onDelete={() => handleDelete(lightboxItem)}
          onShare={() => {
            setShareItem(lightboxItem);
          }}
        />
      )}

      {/* Community Share Modal */}
      {shareItem && (
        <CommunityPostModal
          isOpen={!!shareItem}
          onClose={() => setShareItem(null)}
          mediaUrl={shareItem.url}
          thumbnailUrl={shareItem.thumbnailUrl}
          mediaType={shareItem.type === 'video' ? 'video' : 'image'}
          generationId={shareItem.source === 'generated' ? shareItem.id : undefined}
          prompt={shareItem.prompt}
          model={shareItem.model}
        />
      )}
    </AppLayout>
  );
}

export default function LibraryPage() {
  return (
    <AuthGuard>
      <LibraryContent />
    </AuthGuard>
  );
}
