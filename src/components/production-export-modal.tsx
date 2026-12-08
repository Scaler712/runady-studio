'use client';

import { useState, useCallback } from 'react';
import {
  X,
  Download,
  Check,
  Loader2,
  ExternalLink,
  Copy,
  Share2,
  Monitor,
  Smartphone,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Progress } from '@/components/ui/progress';

// ============================================================================
// Types
// ============================================================================

export type Platform =
  | 'tiktok'
  | 'instagram_reels'
  | 'instagram_feed'
  | 'youtube_shorts'
  | 'youtube'
  | 'facebook'
  | 'twitter'
  | 'linkedin';

export interface PlatformConfig {
  id: Platform;
  name: string;
  icon: string;
  aspectRatio: string;
  maxDuration: number; // seconds
  maxFileSize: number; // MB
  recommended: {
    resolution: string;
    fps: number;
    bitrate: string;
  };
}

export interface ExportJob {
  id: string;
  platform: Platform;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  progress: number;
  downloadUrl?: string;
  errorMessage?: string;
}

interface ProductionExportModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  productionId: string;
  productionTitle: string;
  videoDuration: number;
  onExport: (platforms: Platform[]) => Promise<ExportJob[]>;
  className?: string;
}

// ============================================================================
// Constants
// ============================================================================

const PLATFORMS: PlatformConfig[] = [
  {
    id: 'tiktok',
    name: 'TikTok',
    icon: '/icons/tiktok.svg',
    aspectRatio: '9:16',
    maxDuration: 180,
    maxFileSize: 287,
    recommended: { resolution: '1080x1920', fps: 30, bitrate: '12 Mbps' },
  },
  {
    id: 'instagram_reels',
    name: 'Instagram Reels',
    icon: '/icons/instagram.svg',
    aspectRatio: '9:16',
    maxDuration: 90,
    maxFileSize: 250,
    recommended: { resolution: '1080x1920', fps: 30, bitrate: '10 Mbps' },
  },
  {
    id: 'instagram_feed',
    name: 'Instagram Feed',
    icon: '/icons/instagram.svg',
    aspectRatio: '4:5',
    maxDuration: 60,
    maxFileSize: 250,
    recommended: { resolution: '1080x1350', fps: 30, bitrate: '10 Mbps' },
  },
  {
    id: 'youtube_shorts',
    name: 'YouTube Shorts',
    icon: '/icons/youtube.svg',
    aspectRatio: '9:16',
    maxDuration: 60,
    maxFileSize: 256,
    recommended: { resolution: '1080x1920', fps: 30, bitrate: '12 Mbps' },
  },
  {
    id: 'youtube',
    name: 'YouTube',
    icon: '/icons/youtube.svg',
    aspectRatio: '16:9',
    maxDuration: 43200,
    maxFileSize: 128000,
    recommended: { resolution: '1920x1080', fps: 30, bitrate: '16 Mbps' },
  },
  {
    id: 'facebook',
    name: 'Facebook',
    icon: '/icons/facebook.svg',
    aspectRatio: '16:9',
    maxDuration: 240,
    maxFileSize: 4000,
    recommended: { resolution: '1920x1080', fps: 30, bitrate: '8 Mbps' },
  },
  {
    id: 'twitter',
    name: 'X (Twitter)',
    icon: '/icons/twitter.svg',
    aspectRatio: '16:9',
    maxDuration: 140,
    maxFileSize: 512,
    recommended: { resolution: '1920x1080', fps: 30, bitrate: '6 Mbps' },
  },
  {
    id: 'linkedin',
    name: 'LinkedIn',
    icon: '/icons/linkedin.svg',
    aspectRatio: '16:9',
    maxDuration: 600,
    maxFileSize: 5000,
    recommended: { resolution: '1920x1080', fps: 30, bitrate: '8 Mbps' },
  },
];

// Platform icons as SVG
const PLATFORM_ICONS: Record<Platform, React.ReactNode> = {
  tiktok: (
    <svg viewBox="0 0 24 24" className="w-full h-full">
      <path
        fill="currentColor"
        d="M19.59 6.69a4.83 4.83 0 01-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 01-5.2 1.74 2.89 2.89 0 012.31-4.64 2.93 2.93 0 01.88.13V9.4a6.84 6.84 0 00-1-.05A6.33 6.33 0 005 20.1a6.34 6.34 0 0010.86-4.43v-7a8.16 8.16 0 004.77 1.52v-3.4a4.85 4.85 0 01-1-.1z"
      />
    </svg>
  ),
  instagram_reels: (
    <svg viewBox="0 0 24 24" className="w-full h-full">
      <path
        fill="currentColor"
        d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"
      />
    </svg>
  ),
  instagram_feed: (
    <svg viewBox="0 0 24 24" className="w-full h-full">
      <path
        fill="currentColor"
        d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073z"
      />
    </svg>
  ),
  youtube_shorts: (
    <svg viewBox="0 0 24 24" className="w-full h-full">
      <path
        fill="currentColor"
        d="M23 9.71a8.5 8.5 0 00-4.09-7.23 8.5 8.5 0 00-8.42.08 8.5 8.5 0 00-3.27 3.77 8.5 8.5 0 00-.78 4.09A8.5 8.5 0 001 14.29a8.5 8.5 0 004.09 7.23 8.5 8.5 0 008.42-.08 8.5 8.5 0 003.27-3.77 8.5 8.5 0 00.78-4.09A8.5 8.5 0 0023 9.71zM10 15V9l5 3z"
      />
    </svg>
  ),
  youtube: (
    <svg viewBox="0 0 24 24" className="w-full h-full">
      <path
        fill="currentColor"
        d="M23.498 6.186a3.016 3.016 0 00-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 00.502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 002.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 002.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"
      />
    </svg>
  ),
  facebook: (
    <svg viewBox="0 0 24 24" className="w-full h-full">
      <path
        fill="currentColor"
        d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"
      />
    </svg>
  ),
  twitter: (
    <svg viewBox="0 0 24 24" className="w-full h-full">
      <path
        fill="currentColor"
        d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"
      />
    </svg>
  ),
  linkedin: (
    <svg viewBox="0 0 24 24" className="w-full h-full">
      <path
        fill="currentColor"
        d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"
      />
    </svg>
  ),
};

// ============================================================================
// Component
// ============================================================================

export function ProductionExportModal({
  open,
  onOpenChange,
  productionId,
  productionTitle,
  videoDuration,
  onExport,
  className,
}: ProductionExportModalProps) {
  const [selectedPlatforms, setSelectedPlatforms] = useState<Set<Platform>>(
    new Set()
  );
  const [exportJobs, setExportJobs] = useState<ExportJob[]>([]);
  const [isExporting, setIsExporting] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);

  const togglePlatform = (platform: Platform) => {
    setSelectedPlatforms((prev) => {
      const next = new Set(prev);
      if (next.has(platform)) {
        next.delete(platform);
      } else {
        next.add(platform);
      }
      return next;
    });
  };

  const selectAll = () => {
    setSelectedPlatforms(new Set(PLATFORMS.map((p) => p.id)));
  };

  const clearAll = () => {
    setSelectedPlatforms(new Set());
  };

  const handleExport = useCallback(async () => {
    if (selectedPlatforms.size === 0) return;

    setIsExporting(true);
    try {
      const jobs = await onExport(Array.from(selectedPlatforms));
      setExportJobs(jobs);
    } catch (error) {
      console.error('Export failed:', error);
    } finally {
      setIsExporting(false);
    }
  }, [selectedPlatforms, onExport]);

  const copyUrl = async (url: string) => {
    await navigator.clipboard.writeText(url);
    setCopiedUrl(url);
    setTimeout(() => setCopiedUrl(null), 2000);
  };

  const allCompleted =
    exportJobs.length > 0 &&
    exportJobs.every((job) => job.status === 'completed');
  const hasErrors = exportJobs.some((job) => job.status === 'failed');

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={cn('sm:max-w-2xl', className)}>
        <DialogHeader>
          <DialogTitle>Export Video</DialogTitle>
          <DialogDescription>
            Export &quot;{productionTitle}&quot; for different platforms
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-4">
          {exportJobs.length === 0 ? (
            <>
              {/* Platform Selection */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <label className="text-sm font-medium text-[#1A1A1A]">
                    Select Platforms
                  </label>
                  <div className="flex gap-2">
                    <button
                      onClick={selectAll}
                      className="text-xs text-gray-700 hover:text-gray-800"
                    >
                      Select all
                    </button>
                    <span className="text-[#EBEBEB]">|</span>
                    <button
                      onClick={clearAll}
                      className="text-xs text-[#6B6B6B] hover:text-[#1A1A1A]"
                    >
                      Clear
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {PLATFORMS.map((platform) => {
                    const isSelected = selectedPlatforms.has(platform.id);
                    const exceedsDuration = videoDuration > platform.maxDuration;

                    return (
                      <button
                        key={platform.id}
                        onClick={() => togglePlatform(platform.id)}
                        disabled={exceedsDuration}
                        className={cn(
                          'relative p-3 rounded-xl border-2 transition-all flex flex-col items-center',
                          isSelected
                            ? 'border-[#1A1A1A] bg-[#F8F8F7]'
                            : 'border-[#EBEBEB] hover:border-[#DCDCDC]',
                          exceedsDuration && 'opacity-50 cursor-not-allowed'
                        )}
                      >
                        {isSelected && (
                          <div className="absolute top-2 right-2 w-4 h-4 rounded-full bg-[#1A1A1A] flex items-center justify-center">
                            <Check className="h-2.5 w-2.5 text-white" />
                          </div>
                        )}
                        <div className="w-8 h-8 mb-2 text-[#1A1A1A]">
                          {PLATFORM_ICONS[platform.id]}
                        </div>
                        <span className="text-xs font-medium text-[#1A1A1A]">
                          {platform.name}
                        </span>
                        <span className="text-[10px] text-[#ABABAB]">
                          {platform.aspectRatio}
                        </span>
                        {exceedsDuration && (
                          <span className="text-[10px] text-red-500 mt-1">
                            Max {platform.maxDuration}s
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Platform Details */}
              {selectedPlatforms.size > 0 && (
                <div className="p-4 bg-[#F8F8F7] rounded-xl">
                  <p className="text-xs font-medium text-[#ABABAB] uppercase tracking-wider mb-3">
                    Export Settings
                  </p>
                  <div className="space-y-2">
                    {Array.from(selectedPlatforms).map((platformId) => {
                      const platform = PLATFORMS.find(
                        (p) => p.id === platformId
                      );
                      if (!platform) return null;

                      return (
                        <div
                          key={platformId}
                          className="flex items-center justify-between text-sm"
                        >
                          <span className="text-[#1A1A1A]">{platform.name}</span>
                          <span className="text-[#6B6B6B]">
                            {platform.recommended.resolution} @{' '}
                            {platform.recommended.fps}fps
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          ) : (
            <>
              {/* Export Progress */}
              <div className="space-y-3">
                {exportJobs.map((job) => {
                  const platform = PLATFORMS.find((p) => p.id === job.platform);
                  if (!platform) return null;

                  return (
                    <div
                      key={job.id}
                      className="p-4 bg-[#F8F8F7] rounded-xl space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className="w-6 h-6 text-[#1A1A1A]">
                            {PLATFORM_ICONS[job.platform]}
                          </div>
                          <span className="font-medium text-[#1A1A1A]">
                            {platform.name}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          {job.status === 'processing' && (
                            <Loader2 className="h-4 w-4 text-gray-700 animate-spin" />
                          )}
                          {job.status === 'completed' && (
                            <Check className="h-4 w-4 text-green-600" />
                          )}
                          {job.status === 'failed' && (
                            <X className="h-4 w-4 text-red-600" />
                          )}
                          <span
                            className={cn(
                              'text-xs font-medium',
                              job.status === 'processing' && 'text-gray-700',
                              job.status === 'completed' && 'text-green-600',
                              job.status === 'failed' && 'text-red-600',
                              job.status === 'pending' && 'text-[#ABABAB]'
                            )}
                          >
                            {job.status === 'processing'
                              ? `${job.progress}%`
                              : job.status.charAt(0).toUpperCase() +
                                job.status.slice(1)}
                          </span>
                        </div>
                      </div>

                      {job.status === 'processing' && (
                        <Progress value={job.progress} className="h-1.5" />
                      )}

                      {job.status === 'completed' && job.downloadUrl && (
                        <div className="flex gap-2 pt-2">
                          <a
                            href={job.downloadUrl}
                            download
                            className="flex-1 flex items-center justify-center gap-2 py-2 bg-[#1A1A1A] text-white rounded-lg text-sm hover:bg-[#333] transition-colors"
                          >
                            <Download className="h-4 w-4" />
                            Download
                          </a>
                          <button
                            onClick={() => copyUrl(job.downloadUrl!)}
                            className="flex items-center justify-center gap-2 px-3 py-2 bg-white border border-[#EBEBEB] rounded-lg text-sm hover:bg-[#F8F8F7] transition-colors"
                          >
                            {copiedUrl === job.downloadUrl ? (
                              <Check className="h-4 w-4 text-green-600" />
                            ) : (
                              <Copy className="h-4 w-4" />
                            )}
                          </button>
                        </div>
                      )}

                      {job.status === 'failed' && job.errorMessage && (
                        <p className="text-xs text-red-600 bg-red-50 p-2 rounded">
                          {job.errorMessage}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Download All */}
              {allCompleted && (
                <div className="flex gap-3">
                  <button className="flex-1 flex items-center justify-center gap-2 py-3 bg-[#1A1A1A] text-white rounded-xl font-medium hover:bg-[#333] transition-colors">
                    <Download className="h-5 w-5" />
                    Download All ({exportJobs.length} files)
                  </button>
                  <button className="flex items-center justify-center gap-2 px-4 py-3 border border-[#EBEBEB] rounded-xl hover:bg-[#F8F8F7] transition-colors">
                    <Share2 className="h-5 w-5" />
                  </button>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        {exportJobs.length === 0 && (
          <div className="flex justify-end gap-3 pt-4 border-t border-[#EBEBEB]">
            <button
              onClick={() => onOpenChange(false)}
              className="px-4 py-2 text-[#6B6B6B] hover:text-[#1A1A1A] transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleExport}
              disabled={selectedPlatforms.size === 0 || isExporting}
              className="flex items-center gap-2 px-6 py-2 bg-[#1A1A1A] text-white rounded-xl font-medium hover:bg-[#333] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isExporting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Exporting...
                </>
              ) : (
                <>
                  <Download className="h-4 w-4" />
                  Export ({selectedPlatforms.size})
                </>
              )}
            </button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

export default ProductionExportModal;
