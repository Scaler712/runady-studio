'use client';

import { useState, useCallback, useEffect, useRef } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CheckCircle2, Loader2, Search, Play, Eye, Heart, Clock } from 'lucide-react';
import { toast } from 'sonner';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface ReelItem {
  shortCode: string;
  thumbnailBase64: string;
  caption: string;
  viewCount: number;
  likeCount: number;
  duration: number;
  ownerUsername: string;
  reelUrl: string;
}

interface InstagramReelBrowserProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onImport: (reels: ReelItem[]) => void;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function formatDuration(seconds: number): string {
  if (!seconds || seconds <= 0) return '';
  const m = Math.floor(seconds / 60);
  const s = Math.round(seconds % 60);
  return m > 0 ? `${m}:${s.toString().padStart(2, '0')}` : `0:${s.toString().padStart(2, '0')}`;
}

function formatCount(n: number): string {
  if (!n || n <= 0) return '0';
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toString();
}

const MAX_SELECTION = 10;

// ---------------------------------------------------------------------------
// Loading indicator with elapsed timer + skeleton grid
// ---------------------------------------------------------------------------

function LoadingIndicator({ username }: { username: string }) {
  const [elapsed, setElapsed] = useState(0);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    intervalRef.current = setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, []);

  const progress = Math.min(95, (elapsed / 60) * 100); // Cap at 95% (never shows 100 until done)

  return (
    <div className="space-y-6">
      {/* Status banner */}
      <div className="flex flex-col items-center justify-center pt-8 pb-4 gap-3">
        <Loader2 className="h-8 w-8 animate-spin text-[#ABABAB]" />
        <div className="text-center space-y-1">
          <p className="text-sm text-[#9A9A9A]">
            Scraping reels from @{username}...
          </p>
          <p className="text-xs text-[#CDCDCD]">
            {elapsed < 10 ? 'Connecting to Instagram...' :
             elapsed < 30 ? 'Fetching reels & thumbnails...' :
             elapsed < 50 ? 'Almost there, processing media...' :
             'Still working, large profiles take longer...'}
          </p>
        </div>

        {/* Progress bar */}
        <div className="w-48 h-1.5 bg-[#2a2a2a] rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-pink-500 to-purple-500 rounded-full transition-all duration-1000 ease-out"
            style={{ width: `${progress}%` }}
          />
        </div>

        {/* Elapsed timer */}
        <p className="text-[11px] text-[#CDCDCD] tabular-nums">
          {elapsed}s elapsed
        </p>
      </div>

      {/* Skeleton grid — gives visual feedback that content is coming */}
      <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
        {Array.from({ length: 8 }).map((_, i) => (
          <div
            key={i}
            className="aspect-[9/16] rounded-lg bg-[#222] animate-pulse"
            style={{ animationDelay: `${i * 120}ms` }}
          />
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function InstagramReelBrowser({
  open,
  onOpenChange,
  onImport,
}: InstagramReelBrowserProps) {
  const [username, setUsername] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [reels, setReels] = useState<ReelItem[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);

  // ── Fetch reels from API ──
  const handleBrowse = useCallback(async () => {
    const handle = username.trim().replace(/^@/, '');
    if (!handle) {
      toast.error('Enter an Instagram username');
      return;
    }

    setIsLoading(true);
    setError(null);
    setReels([]);
    setSelected(new Set());
    setHasSearched(true);

    try {
      const res = await fetch('/api/instagram/scrape', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profiles: [handle],
          limit: 50,
          contentFilter: 'video',
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => null);
        const msg = data?.error || `Request failed (${res.status})`;

        if (res.status === 429) {
          setError('Apify API quota exceeded. Check your Apify plan or upgrade.');
        } else if (res.status === 401) {
          setError('Authentication required. Please sign in first.');
        } else {
          setError(msg);
        }
        return;
      }

      const data = await res.json();
      const items: ReelItem[] = (data.images || []).map(
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (item: any) => ({
          shortCode: item.shortCode || '',
          thumbnailBase64: item.thumbnail || '',
          caption: item.caption || '',
          viewCount: item.videoViewCount || 0,
          likeCount: item.likesCount || 0,
          duration: item.videoDuration || 0,
          ownerUsername: item.profileUsername || handle,
          reelUrl: item.shortCode
            ? `https://www.instagram.com/reel/${item.shortCode}/`
            : '',
        }),
      );

      if (items.length === 0) {
        setError(`No reels found for @${handle}. Make sure the account is public and has video content.`);
        return;
      }

      setReels(items);
    } catch (err) {
      console.error('[ReelBrowser]', err);
      setError('Network error. Please try again.');
    } finally {
      setIsLoading(false);
    }
  }, [username]);

  // ── Selection ──
  const toggleSelection = useCallback(
    (shortCode: string) => {
      setSelected((prev) => {
        const next = new Set(prev);
        if (next.has(shortCode)) {
          next.delete(shortCode);
        } else {
          if (next.size >= MAX_SELECTION) {
            toast.warning(`Maximum ${MAX_SELECTION} reels can be selected at once`);
            return prev;
          }
          next.add(shortCode);
        }
        return next;
      });
    },
    [],
  );

  const selectFirstN = useCallback(
    (n: number) => {
      const codes = reels.slice(0, n).map((r) => r.shortCode).filter(Boolean);
      setSelected(new Set(codes));
    },
    [reels],
  );

  const clearSelection = useCallback(() => setSelected(new Set()), []);

  // ── Import ──
  const handleImport = useCallback(() => {
    const selectedReels = reels.filter((r) => selected.has(r.shortCode));
    if (selectedReels.length === 0) {
      toast.error('Select at least one reel to import');
      return;
    }
    onImport(selectedReels);
    // Reset state
    setReels([]);
    setSelected(new Set());
    setUsername('');
    setHasSearched(false);
    setError(null);
  }, [reels, selected, onImport]);

  // Reset on close
  const handleOpenChange = useCallback(
    (value: boolean) => {
      if (!value) {
        setReels([]);
        setSelected(new Set());
        setUsername('');
        setIsLoading(false);
        setError(null);
        setHasSearched(false);
      }
      onOpenChange(value);
    },
    [onOpenChange],
  );

  const selectedCount = selected.size;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-3xl max-h-[85vh] flex flex-col p-0 gap-0">
        {/* Header */}
        <DialogHeader className="px-6 pt-6 pb-4 border-b border-[#333]">
          <DialogTitle className="text-lg font-semibold text-[#e0e0e0]">
            Browse Instagram Reels
          </DialogTitle>
          <DialogDescription className="text-sm text-[#9A9A9A]">
            Search a profile and select reels to import as scraper nodes
          </DialogDescription>
        </DialogHeader>

        {/* Search bar */}
        <div className="px-6 pt-4 pb-3">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[#ABABAB] text-sm">
                @
              </span>
              <Input
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && !isLoading && handleBrowse()}
                placeholder="username"
                className="pl-7 h-10 text-sm"
                disabled={isLoading}
              />
            </div>
            <Button
              onClick={handleBrowse}
              disabled={isLoading || !username.trim()}
              className="h-10 px-4 bg-[#1A1A1A] hover:bg-[#333] text-white"
            >
              {isLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  <Search className="h-4 w-4 mr-1.5" />
                  Browse
                </>
              )}
            </Button>
          </div>
        </div>

        {/* Selection bar (only when reels are loaded) */}
        {reels.length > 0 && (
          <div className="px-6 pb-3 flex items-center justify-between">
            <span className="text-xs text-[#9A9A9A]">
              {reels.length} reels found
            </span>
            <div className="flex gap-2">
              <button
                onClick={() => selectFirstN(Math.min(10, reels.length))}
                className="text-xs text-blue-600 hover:underline"
              >
                Select first {Math.min(10, reels.length)}
              </button>
              <span className="text-xs text-[#D4D4D4]">|</span>
              <button
                onClick={clearSelection}
                className="text-xs text-[#ABABAB] hover:underline"
              >
                Clear all
              </button>
            </div>
          </div>
        )}

        {/* Content area */}
        <div className="flex-1 overflow-y-auto px-6 pb-4 min-h-0">
          {/* Loading state with elapsed timer */}
          {isLoading && (
            <LoadingIndicator username={username.trim().replace(/^@/, '')} />
          )}

          {/* Error state */}
          {error && !isLoading && (
            <div className="flex flex-col items-center justify-center py-16 gap-2">
              <p className="text-sm text-red-500 text-center max-w-md">
                {error}
              </p>
            </div>
          )}

          {/* Empty state */}
          {!isLoading && !error && reels.length === 0 && hasSearched && (
            <div className="flex flex-col items-center justify-center py-16 gap-2">
              <p className="text-sm text-[#ABABAB]">No reels found</p>
            </div>
          )}

          {/* Initial state */}
          {!isLoading && !error && reels.length === 0 && !hasSearched && (
            <div className="flex flex-col items-center justify-center py-16 gap-2">
              <Play className="h-10 w-10 text-[#D4D4D4]" />
              <p className="text-sm text-[#ABABAB]">
                Enter an Instagram username to browse their reels
              </p>
            </div>
          )}

          {/* Reel grid */}
          {reels.length > 0 && !isLoading && (
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
              {reels.map((reel) => {
                const isSelected = selected.has(reel.shortCode);
                return (
                  <button
                    key={reel.shortCode}
                    onClick={() => toggleSelection(reel.shortCode)}
                    className={`relative aspect-[9/16] rounded-lg overflow-hidden border-2 transition-all group ${
                      isSelected
                        ? 'border-rose-500 ring-1 ring-rose-200'
                        : 'border-transparent hover:border-[#ABABAB]'
                    }`}
                  >
                    {/* Thumbnail */}
                    {reel.thumbnailBase64 ? (
                      <img
                        src={reel.thumbnailBase64}
                        alt={reel.caption || 'Reel'}
                        loading="lazy"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full bg-[#222] flex items-center justify-center">
                        <Play className="h-6 w-6 text-[#CDCDCD]" />
                      </div>
                    )}

                    {/* Selection check */}
                    {isSelected && (
                      <div className="absolute top-1.5 right-1.5 bg-rose-500 rounded-full p-0.5">
                        <CheckCircle2 className="h-3.5 w-3.5 text-white" />
                      </div>
                    )}

                    {/* Duration badge */}
                    {reel.duration > 0 && (
                      <div className="absolute top-1.5 left-1.5 bg-black/60 text-white text-[10px] px-1.5 py-0.5 rounded flex items-center gap-0.5">
                        <Clock className="h-2.5 w-2.5" />
                        {formatDuration(reel.duration)}
                      </div>
                    )}

                    {/* Bottom overlay with stats */}
                    <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/70 to-transparent p-2 pt-6">
                      <div className="flex items-center gap-2 text-white text-[10px]">
                        {reel.viewCount > 0 && (
                          <span className="flex items-center gap-0.5">
                            <Eye className="h-2.5 w-2.5" />
                            {formatCount(reel.viewCount)}
                          </span>
                        )}
                        {reel.likeCount > 0 && (
                          <span className="flex items-center gap-0.5">
                            <Heart className="h-2.5 w-2.5" />
                            {formatCount(reel.likeCount)}
                          </span>
                        )}
                      </div>
                      {reel.caption && (
                        <p className="text-white text-[9px] mt-0.5 line-clamp-2 leading-tight opacity-80">
                          {reel.caption}
                        </p>
                      )}
                    </div>

                    {/* Hover play icon */}
                    <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-black/10">
                      <Play className="h-8 w-8 text-white drop-shadow-lg" />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        {reels.length > 0 && (
          <div className="px-6 py-4 border-t border-[#333] flex items-center justify-between bg-[#1e1e1e]">
            <span className="text-sm text-[#9A9A9A]">
              {selectedCount} reel{selectedCount !== 1 ? 's' : ''} selected
            </span>
            <Button
              onClick={handleImport}
              disabled={selectedCount === 0}
              className="bg-[#1A1A1A] hover:bg-[#333] text-white px-6"
            >
              Import {selectedCount} Reel{selectedCount !== 1 ? 's' : ''}
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
