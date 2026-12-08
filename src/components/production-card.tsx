'use client';

import { useState } from 'react';
import Image from 'next/image';
import {
  Play,
  Download,
  Trash2,
  MoreVertical,
  Clock,
  User,
  Mic,
  ExternalLink,
  Copy,
  Eye,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Progress } from '@/components/ui/progress';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

// ============================================================================
// Types
// ============================================================================

export type ProductionStatus =
  | 'draft'
  | 'queued'
  | 'generating_audio'
  | 'generating_video'
  | 'post_processing'
  | 'completed'
  | 'failed';

export interface Production {
  id: string;
  title: string;
  thumbnailUrl?: string | null;
  status: ProductionStatus;
  progress?: number;
  characterName?: string;
  voiceName?: string;
  duration?: number;
  createdAt: string;
  completedAt?: string | null;
  videoUrl?: string | null;
  errorMessage?: string | null;
}

interface ProductionCardProps {
  production: Production;
  onView?: (production: Production) => void;
  onExport?: (production: Production) => void;
  onDelete?: (production: Production) => void;
  onDuplicate?: (production: Production) => void;
  className?: string;
}

// ============================================================================
// Constants
// ============================================================================

const STATUS_CONFIG: Record<
  ProductionStatus,
  { label: string; color: string; bgColor: string }
> = {
  draft: {
    label: 'Draft',
    color: 'text-[#6B7280]',
    bgColor: 'bg-[#F3F4F6]',
  },
  queued: {
    label: 'Queued',
    color: 'text-amber-600',
    bgColor: 'bg-amber-100',
  },
  generating_audio: {
    label: 'Generating Audio',
    color: 'text-blue-600',
    bgColor: 'bg-blue-100',
  },
  generating_video: {
    label: 'Generating Video',
    color: 'text-[#374151]',
    bgColor: 'bg-[#F3F4F6]',
  },
  post_processing: {
    label: 'Post-Processing',
    color: 'text-indigo-600',
    bgColor: 'bg-indigo-100',
  },
  completed: {
    label: 'Completed',
    color: 'text-green-600',
    bgColor: 'bg-green-100',
  },
  failed: {
    label: 'Failed',
    color: 'text-red-600',
    bgColor: 'bg-red-100',
  },
};

// ============================================================================
// Helpers
// ============================================================================

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function formatDate(dateString: string): string {
  const date = new Date(dateString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays === 0) {
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    if (diffHours === 0) {
      const diffMins = Math.floor(diffMs / (1000 * 60));
      return diffMins <= 1 ? 'Just now' : `${diffMins}m ago`;
    }
    return `${diffHours}h ago`;
  }
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

// ============================================================================
// Component
// ============================================================================

export function ProductionCard({
  production,
  onView,
  onExport,
  onDelete,
  onDuplicate,
  className,
}: ProductionCardProps) {
  const [isHovered, setIsHovered] = useState(false);
  const statusConfig = STATUS_CONFIG[production.status];
  const isInProgress = ['queued', 'generating_audio', 'generating_video', 'post_processing'].includes(
    production.status
  );

  return (
    <div
      className={cn(
        'group relative bg-white rounded-xl border border-[rgba(34,42,53,0.06)] overflow-hidden transition-all hover:shadow-lg hover:border-[#DCDCDC]',
        className
      )}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Thumbnail */}
      <div className="relative aspect-video bg-gradient-to-br from-[#F3F4F6] to-[#E5E7EB]">
        {production.thumbnailUrl ? (
          <Image
            src={production.thumbnailUrl}
            alt={production.title}
            fill
            className="object-cover"
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="w-16 h-16 rounded-full bg-white/50 flex items-center justify-center">
              <Play className="h-8 w-8 text-[#9CA3AF]" />
            </div>
          </div>
        )}

        {/* Play overlay on hover */}
        {production.status === 'completed' && isHovered && (
          <div className="absolute inset-0 bg-black/40 flex items-center justify-center transition-opacity">
            <button
              onClick={() => onView?.(production)}
              className="w-16 h-16 rounded-full bg-white flex items-center justify-center hover:scale-105 transition-transform"
            >
              <Play className="h-8 w-8 text-[#171717] ml-1" />
            </button>
          </div>
        )}

        {/* Duration badge */}
        {production.duration && (
          <div className="absolute bottom-2 right-2 px-2 py-0.5 bg-black/70 rounded text-xs text-white font-medium">
            {formatDuration(production.duration)}
          </div>
        )}

        {/* Progress overlay */}
        {isInProgress && typeof production.progress === 'number' && (
          <div className="absolute inset-x-0 bottom-0 p-2 bg-gradient-to-t from-black/50 to-transparent">
            <Progress value={production.progress} className="h-1.5" />
            <p className="text-xs text-white mt-1 text-center">
              {production.progress}%
            </p>
          </div>
        )}
      </div>

      {/* Content */}
      <div className="p-4">
        {/* Title and Menu */}
        <div className="flex items-start justify-between gap-2 mb-2">
          <h3 className="font-medium text-[#171717] line-clamp-2 flex-1">
            {production.title}
          </h3>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="p-1 rounded-lg hover:bg-[#F3F4F6] transition-colors opacity-0 group-hover:opacity-100">
                <MoreVertical className="h-4 w-4 text-[#374151]" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuItem onClick={() => onView?.(production)}>
                <Eye className="h-4 w-4 mr-2" />
                View Details
              </DropdownMenuItem>
              {production.status === 'completed' && (
                <>
                  <DropdownMenuItem onClick={() => onExport?.(production)}>
                    <Download className="h-4 w-4 mr-2" />
                    Export
                  </DropdownMenuItem>
                  <DropdownMenuItem>
                    <ExternalLink className="h-4 w-4 mr-2" />
                    Open in New Tab
                  </DropdownMenuItem>
                </>
              )}
              <DropdownMenuItem onClick={() => onDuplicate?.(production)}>
                <Copy className="h-4 w-4 mr-2" />
                Duplicate
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => onDelete?.(production)}
                className="text-red-600 focus:text-red-600"
              >
                <Trash2 className="h-4 w-4 mr-2" />
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Status Badge */}
        <div className="flex items-center gap-2 mb-3">
          <span
            className={cn(
              'inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium',
              statusConfig.bgColor,
              statusConfig.color
            )}
          >
            {isInProgress && (
              <span className="w-1.5 h-1.5 rounded-full bg-current animate-pulse mr-1.5" />
            )}
            {statusConfig.label}
          </span>
        </div>

        {/* Error message */}
        {production.status === 'failed' && production.errorMessage && (
          <p className="text-xs text-red-600 bg-red-50 rounded-lg p-2 mb-3 line-clamp-2">
            {production.errorMessage}
          </p>
        )}

        {/* Meta info */}
        <div className="flex flex-wrap gap-3 text-xs text-[#374151]">
          {production.characterName && (
            <div className="flex items-center gap-1">
              <User className="h-3 w-3" />
              <span>{production.characterName}</span>
            </div>
          )}
          {production.voiceName && (
            <div className="flex items-center gap-1">
              <Mic className="h-3 w-3" />
              <span>{production.voiceName}</span>
            </div>
          )}
        </div>

        {/* Date */}
        <div className="flex items-center gap-1 mt-3 text-xs text-[#9CA3AF]">
          <Clock className="h-3 w-3" />
          <span>{formatDate(production.createdAt)}</span>
        </div>
      </div>

      {/* Quick Actions (visible on hover) */}
      {production.status === 'completed' && (
        <div
          className={cn(
            'absolute bottom-4 right-4 flex gap-2 transition-opacity',
            isHovered ? 'opacity-100' : 'opacity-0'
          )}
        >
          <button
            onClick={() => onExport?.(production)}
            className="p-2 rounded-lg bg-[#171717] text-white hover:bg-[#2a2a2a] transition-colors"
            title="Export"
          >
            <Download className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// Grid Component
// ============================================================================

interface ProductionGridProps {
  productions: Production[];
  onView?: (production: Production) => void;
  onExport?: (production: Production) => void;
  onDelete?: (production: Production) => void;
  onDuplicate?: (production: Production) => void;
  className?: string;
}

export function ProductionGrid({
  productions,
  onView,
  onExport,
  onDelete,
  onDuplicate,
  className,
}: ProductionGridProps) {
  if (productions.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <div className="w-16 h-16 rounded-full bg-[#F3F4F6] flex items-center justify-center mb-4">
          <Play className="h-8 w-8 text-[#9CA3AF]" />
        </div>
        <h3 className="text-lg font-medium text-[#171717] mb-1">
          No productions yet
        </h3>
        <p className="text-sm text-[#374151]">
          Create your first video production to get started
        </p>
      </div>
    );
  }

  return (
    <div
      className={cn(
        'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4',
        className
      )}
    >
      {productions.map((production) => (
        <ProductionCard
          key={production.id}
          production={production}
          onView={onView}
          onExport={onExport}
          onDelete={onDelete}
          onDuplicate={onDuplicate}
        />
      ))}
    </div>
  );
}

export default ProductionCard;
