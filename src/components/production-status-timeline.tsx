'use client';

import {
  Check,
  Clock,
  Mic,
  Video,
  Wand2,
  AlertCircle,
  Loader2,
  FileText,
  Layers,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type { ProductionStatus } from './production-card';

// ============================================================================
// Types
// ============================================================================

export interface ProductionStage {
  id: ProductionStatus;
  name: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  completedAt?: string | null;
  startedAt?: string | null;
  estimatedDuration?: number; // seconds
}

interface ProductionStatusTimelineProps {
  currentStatus: ProductionStatus;
  stages?: Partial<Record<ProductionStatus, { completedAt?: string; startedAt?: string }>>;
  errorMessage?: string | null;
  orientation?: 'horizontal' | 'vertical';
  className?: string;
}

// ============================================================================
// Constants
// ============================================================================

const STAGE_ORDER: ProductionStatus[] = [
  'draft',
  'queued',
  'generating_audio',
  'generating_video',
  'post_processing',
  'completed',
];

const STAGE_CONFIG: Record<
  ProductionStatus,
  { name: string; description: string; icon: React.ComponentType<{ className?: string }> }
> = {
  draft: {
    name: 'Draft',
    description: 'Production configured and ready',
    icon: FileText,
  },
  queued: {
    name: 'Queued',
    description: 'Waiting in production queue',
    icon: Clock,
  },
  generating_audio: {
    name: 'Generating Audio',
    description: 'Creating voiceover from script',
    icon: Mic,
  },
  generating_video: {
    name: 'Generating Video',
    description: 'AI video generation in progress',
    icon: Video,
  },
  post_processing: {
    name: 'Post-Processing',
    description: 'Adding captions and music',
    icon: Wand2,
  },
  completed: {
    name: 'Completed',
    description: 'Video ready for export',
    icon: Check,
  },
  failed: {
    name: 'Failed',
    description: 'An error occurred',
    icon: AlertCircle,
  },
};

// ============================================================================
// Helpers
// ============================================================================

function formatTime(dateString: string): string {
  const date = new Date(dateString);
  return date.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
}

function calculateDuration(startedAt: string, completedAt: string): string {
  const start = new Date(startedAt);
  const end = new Date(completedAt);
  const diffSeconds = Math.round((end.getTime() - start.getTime()) / 1000);
  return formatDuration(diffSeconds);
}

// ============================================================================
// Component
// ============================================================================

export function ProductionStatusTimeline({
  currentStatus,
  stages = {},
  errorMessage,
  orientation = 'vertical',
  className,
}: ProductionStatusTimelineProps) {
  const currentIndex = STAGE_ORDER.indexOf(currentStatus);
  const isFailed = currentStatus === 'failed';

  return (
    <div
      className={cn(
        'relative',
        orientation === 'horizontal' ? 'flex items-start gap-2' : 'space-y-0',
        className
      )}
    >
      {STAGE_ORDER.map((stageId, index) => {
        const config = STAGE_CONFIG[stageId];
        const stageData = stages[stageId];
        const Icon = config.icon;

        const isCompleted = currentIndex > index || currentStatus === 'completed';
        const isCurrent = currentIndex === index && !isFailed;
        const isPending = currentIndex < index;
        const isFailedStage = isFailed && currentIndex === index;

        return (
          <div
            key={stageId}
            className={cn(
              'relative',
              orientation === 'horizontal' ? 'flex-1' : 'flex gap-4'
            )}
          >
            {/* Connector line */}
            {index < STAGE_ORDER.length - 1 && orientation === 'vertical' && (
              <div
                className={cn(
                  'absolute left-4 top-10 w-0.5 h-[calc(100%-24px)]',
                  isCompleted ? 'bg-green-500' : 'bg-[#EBEBEB]'
                )}
              />
            )}
            {index < STAGE_ORDER.length - 1 && orientation === 'horizontal' && (
              <div
                className={cn(
                  'absolute top-4 left-1/2 w-full h-0.5',
                  isCompleted ? 'bg-green-500' : 'bg-[#EBEBEB]'
                )}
              />
            )}

            {/* Stage icon */}
            <div
              className={cn(
                'relative z-10 flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center transition-all',
                isCompleted && 'bg-green-500 text-white',
                isCurrent && 'bg-gray-500 text-white',
                isFailedStage && 'bg-red-500 text-white',
                isPending && 'bg-[#F8F8F7] text-[#ABABAB] border border-[#EBEBEB]'
              )}
            >
              {isCompleted ? (
                <Check className="h-4 w-4" />
              ) : isCurrent ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : isFailedStage ? (
                <AlertCircle className="h-4 w-4" />
              ) : (
                <Icon className="h-4 w-4" />
              )}
            </div>

            {/* Stage content */}
            <div
              className={cn(
                'pb-6',
                orientation === 'horizontal' && 'text-center pt-2'
              )}
            >
              <div className="flex items-center gap-2">
                <p
                  className={cn(
                    'font-medium text-sm',
                    isCompleted && 'text-green-700',
                    isCurrent && 'text-gray-800',
                    isFailedStage && 'text-red-700',
                    isPending && 'text-[#ABABAB]'
                  )}
                >
                  {config.name}
                </p>
                {isCurrent && (
                  <span className="px-1.5 py-0.5 bg-gray-100 text-gray-800 text-[10px] font-medium rounded">
                    In Progress
                  </span>
                )}
              </div>

              <p
                className={cn(
                  'text-xs mt-0.5',
                  isFailedStage ? 'text-red-600' : 'text-[#6B6B6B]'
                )}
              >
                {isFailedStage && errorMessage ? errorMessage : config.description}
              </p>

              {/* Timing info */}
              {stageData?.completedAt && stageData?.startedAt && (
                <p className="text-[10px] text-[#ABABAB] mt-1">
                  Completed in{' '}
                  {calculateDuration(stageData.startedAt, stageData.completedAt)} at{' '}
                  {formatTime(stageData.completedAt)}
                </p>
              )}
              {isCurrent && stageData?.startedAt && (
                <p className="text-[10px] text-gray-700 mt-1">
                  Started at {formatTime(stageData.startedAt)}
                </p>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ============================================================================
// Compact Timeline
// ============================================================================

interface CompactTimelineProps {
  currentStatus: ProductionStatus;
  progress?: number;
  className?: string;
}

export function CompactTimeline({
  currentStatus,
  progress = 0,
  className,
}: CompactTimelineProps) {
  const currentIndex = STAGE_ORDER.indexOf(currentStatus);
  const isFailed = currentStatus === 'failed';
  const isCompleted = currentStatus === 'completed';

  return (
    <div className={cn('space-y-2', className)}>
      <div className="flex items-center justify-between text-xs">
        <span
          className={cn(
            'font-medium',
            isFailed && 'text-red-600',
            isCompleted && 'text-green-600',
            !isFailed && !isCompleted && 'text-[#1A1A1A]'
          )}
        >
          {STAGE_CONFIG[currentStatus].name}
        </span>
        {!isFailed && !isCompleted && progress > 0 && (
          <span className="text-[#6B6B6B]">{progress}%</span>
        )}
      </div>

      <div className="flex gap-1">
        {STAGE_ORDER.slice(0, -1).map((stageId, index) => {
          const isStageCompleted = currentIndex > index || isCompleted;
          const isStageCurrent = currentIndex === index && !isFailed;
          const isStageFailedHere = isFailed && currentIndex === index;

          return (
            <div
              key={stageId}
              className={cn(
                'flex-1 h-1.5 rounded-full transition-all',
                isStageCompleted && 'bg-green-500',
                isStageCurrent && 'bg-gray-500',
                isStageFailedHere && 'bg-red-500',
                !isStageCompleted && !isStageCurrent && !isStageFailedHere && 'bg-[#EBEBEB]'
              )}
            >
              {isStageCurrent && (
                <div
                  className="h-full bg-gray-600 rounded-full transition-all"
                  style={{ width: `${progress}%` }}
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ============================================================================
// Timeline with Estimated Times
// ============================================================================

interface EstimatedTimelineProps {
  currentStatus: ProductionStatus;
  estimatedTimes: Partial<Record<ProductionStatus, number>>; // seconds
  elapsedTime?: number; // seconds
  className?: string;
}

export function EstimatedTimeline({
  currentStatus,
  estimatedTimes,
  elapsedTime = 0,
  className,
}: EstimatedTimelineProps) {
  const currentIndex = STAGE_ORDER.indexOf(currentStatus);
  const totalEstimated = Object.values(estimatedTimes).reduce(
    (acc, val) => acc + (val || 0),
    0
  );
  const completedTime = STAGE_ORDER.slice(0, currentIndex).reduce(
    (acc, stage) => acc + (estimatedTimes[stage] || 0),
    0
  );

  return (
    <div className={cn('space-y-4', className)}>
      <div className="flex items-center justify-between text-sm">
        <span className="text-[#6B6B6B]">
          {STAGE_CONFIG[currentStatus].name}
        </span>
        <span className="font-medium text-[#1A1A1A]">
          ~{formatDuration(totalEstimated - completedTime)} remaining
        </span>
      </div>

      <div className="relative h-2 bg-[#EBEBEB] rounded-full overflow-hidden">
        <div
          className="absolute inset-y-0 left-0 bg-gradient-to-r from-green-500 to-gray-600 rounded-full transition-all"
          style={{ width: `${(completedTime / totalEstimated) * 100}%` }}
        />
        <div
          className="absolute inset-y-0 bg-gray-400 rounded-full transition-all animate-pulse"
          style={{
            left: `${(completedTime / totalEstimated) * 100}%`,
            width: `${((estimatedTimes[currentStatus] || 0) / totalEstimated) * 100}%`,
          }}
        />
      </div>

      <div className="flex justify-between text-xs text-[#ABABAB]">
        <span>Elapsed: {formatDuration(elapsedTime)}</span>
        <span>Total: ~{formatDuration(totalEstimated)}</span>
      </div>
    </div>
  );
}

export default ProductionStatusTimeline;
