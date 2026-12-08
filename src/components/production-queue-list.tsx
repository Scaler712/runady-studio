'use client';

import { useState, useCallback } from 'react';
import {
  GripVertical,
  X,
  Play,
  Pause,
  Clock,
  ChevronUp,
  ChevronDown,
  AlertCircle,
  Zap,
  MoreVertical,
} from 'lucide-react';
import { cn } from '@/lib/utils';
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

export interface QueuedProduction {
  id: string;
  title: string;
  characterName?: string;
  estimatedDuration?: number; // seconds
  priority: 'normal' | 'high';
  position: number;
  createdAt: string;
  estimatedStartTime?: string;
}

interface ProductionQueueListProps {
  items: QueuedProduction[];
  currentItemId?: string | null;
  onReorder?: (itemId: string, newPosition: number) => void;
  onRemove?: (itemId: string) => void;
  onPriorityChange?: (itemId: string, priority: 'normal' | 'high') => void;
  onPauseQueue?: () => void;
  onResumeQueue?: () => void;
  isPaused?: boolean;
  className?: string;
}

interface QueueItemProps {
  item: QueuedProduction;
  index: number;
  totalItems: number;
  isCurrent: boolean;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  onRemove?: () => void;
  onSetPriority?: (priority: 'normal' | 'high') => void;
  isDragging?: boolean;
  onDragStart?: () => void;
  onDragEnd?: () => void;
}

// ============================================================================
// Helpers
// ============================================================================

function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const mins = Math.floor(seconds / 60);
  return `${mins}m`;
}

function formatEstimatedTime(dateString: string): string {
  const date = new Date(dateString);
  return date.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

function calculateWaitTime(items: QueuedProduction[], position: number): number {
  return items
    .filter((item) => item.position < position)
    .reduce((acc, item) => acc + (item.estimatedDuration || 120), 0);
}

// ============================================================================
// Queue Item Component
// ============================================================================

function QueueItem({
  item,
  index,
  totalItems,
  isCurrent,
  onMoveUp,
  onMoveDown,
  onRemove,
  onSetPriority,
  isDragging,
  onDragStart,
  onDragEnd,
}: QueueItemProps) {
  return (
    <div
      className={cn(
        'group flex items-center gap-3 p-3 rounded-xl border transition-all',
        isCurrent
          ? 'bg-[#F9FAFB] border-[rgba(34,42,53,0.06)]'
          : 'bg-white border-[rgba(34,42,53,0.06)] hover:border-[#DCDCDC]',
        isDragging && 'opacity-50 border-dashed',
        item.priority === 'high' && !isCurrent && 'border-l-4 border-l-amber-500'
      )}
      draggable={!isCurrent}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
    >
      {/* Drag Handle */}
      {!isCurrent && (
        <div className="cursor-grab active:cursor-grabbing opacity-0 group-hover:opacity-100 transition-opacity">
          <GripVertical className="h-4 w-4 text-[#9CA3AF]" />
        </div>
      )}

      {/* Position */}
      <div
        className={cn(
          'w-8 h-8 rounded-lg flex items-center justify-center text-sm font-medium flex-shrink-0',
          isCurrent
            ? 'bg-[#F9FAFB]0 text-white'
            : 'bg-[#F3F4F6] text-[#374151]'
        )}
      >
        {isCurrent ? (
          <Play className="h-4 w-4" />
        ) : (
          <span>{item.position}</span>
        )}
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <p
            className={cn(
              'font-medium truncate',
              isCurrent ? 'text-[#171717]' : 'text-[#171717]'
            )}
          >
            {item.title}
          </p>
          {item.priority === 'high' && (
            <span className="px-1.5 py-0.5 bg-amber-100 text-amber-700 text-[10px] font-medium rounded flex items-center gap-0.5">
              <Zap className="h-2.5 w-2.5" />
              Priority
            </span>
          )}
        </div>
        <div className="flex items-center gap-3 text-xs text-[#374151] mt-0.5">
          {item.characterName && <span>{item.characterName}</span>}
          {item.estimatedDuration && (
            <span className="flex items-center gap-1">
              <Clock className="h-3 w-3" />
              ~{formatDuration(item.estimatedDuration)}
            </span>
          )}
        </div>
      </div>

      {/* Actions */}
      {!isCurrent && (
        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          {/* Move buttons */}
          <div className="flex flex-col">
            <button
              onClick={onMoveUp}
              disabled={index === 0}
              className="p-1 rounded hover:bg-[#F3F4F6] disabled:opacity-30 disabled:cursor-not-allowed"
              title="Move up"
            >
              <ChevronUp className="h-3 w-3 text-[#374151]" />
            </button>
            <button
              onClick={onMoveDown}
              disabled={index === totalItems - 1}
              className="p-1 rounded hover:bg-[#F3F4F6] disabled:opacity-30 disabled:cursor-not-allowed"
              title="Move down"
            >
              <ChevronDown className="h-3 w-3 text-[#374151]" />
            </button>
          </div>

          {/* More menu */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="p-1.5 rounded hover:bg-[#F3F4F6]">
                <MoreVertical className="h-4 w-4 text-[#374151]" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-40">
              <DropdownMenuItem
                onClick={() =>
                  onSetPriority?.(item.priority === 'high' ? 'normal' : 'high')
                }
              >
                <Zap className="h-4 w-4 mr-2" />
                {item.priority === 'high' ? 'Remove Priority' : 'Set Priority'}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={onRemove}
                className="text-red-600 focus:text-red-600"
              >
                <X className="h-4 w-4 mr-2" />
                Remove
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      )}

      {/* Current indicator animation */}
      {isCurrent && (
        <div className="flex items-center gap-1">
          <span className="w-1.5 h-1.5 rounded-full bg-[#F9FAFB]0 animate-pulse" />
          <span
            className="w-1.5 h-1.5 rounded-full bg-[#F9FAFB]0 animate-pulse"
            style={{ animationDelay: '0.2s' }}
          />
          <span
            className="w-1.5 h-1.5 rounded-full bg-[#F9FAFB]0 animate-pulse"
            style={{ animationDelay: '0.4s' }}
          />
        </div>
      )}
    </div>
  );
}

// ============================================================================
// Main Component
// ============================================================================

export function ProductionQueueList({
  items,
  currentItemId,
  onReorder,
  onRemove,
  onPriorityChange,
  onPauseQueue,
  onResumeQueue,
  isPaused = false,
  className,
}: ProductionQueueListProps) {
  const [draggedItemId, setDraggedItemId] = useState<string | null>(null);

  const currentItem = items.find((item) => item.id === currentItemId);
  const queuedItems = items
    .filter((item) => item.id !== currentItemId)
    .sort((a, b) => a.position - b.position);

  const totalWaitTime = queuedItems.reduce(
    (acc, item) => acc + (item.estimatedDuration || 120),
    0
  );

  const handleMoveUp = useCallback(
    (itemId: string, currentIndex: number) => {
      if (currentIndex === 0) return;
      const newPosition = queuedItems[currentIndex - 1].position;
      onReorder?.(itemId, newPosition);
    },
    [queuedItems, onReorder]
  );

  const handleMoveDown = useCallback(
    (itemId: string, currentIndex: number) => {
      if (currentIndex === queuedItems.length - 1) return;
      const newPosition = queuedItems[currentIndex + 1].position;
      onReorder?.(itemId, newPosition);
    },
    [queuedItems, onReorder]
  );

  if (items.length === 0) {
    return (
      <div className={cn('text-center py-12', className)}>
        <div className="w-16 h-16 rounded-full bg-[#F3F4F6] flex items-center justify-center mx-auto mb-4">
          <Clock className="h-8 w-8 text-[#9CA3AF]" />
        </div>
        <h3 className="text-lg font-medium text-[#171717] mb-1">Queue Empty</h3>
        <p className="text-sm text-[#374151]">
          No productions are currently queued
        </p>
      </div>
    );
  }

  return (
    <div className={cn('space-y-4', className)}>
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-medium text-[#171717]">Production Queue</h3>
          <p className="text-xs text-[#374151] mt-0.5">
            {queuedItems.length} item{queuedItems.length !== 1 ? 's' : ''} - Est.{' '}
            {formatDuration(totalWaitTime)} total
          </p>
        </div>
        <button
          onClick={isPaused ? onResumeQueue : onPauseQueue}
          className={cn(
            'flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-all',
            isPaused
              ? 'bg-green-100 text-green-700 hover:bg-green-200'
              : 'bg-amber-100 text-amber-700 hover:bg-amber-200'
          )}
        >
          {isPaused ? (
            <>
              <Play className="h-4 w-4" />
              Resume Queue
            </>
          ) : (
            <>
              <Pause className="h-4 w-4" />
              Pause Queue
            </>
          )}
        </button>
      </div>

      {/* Paused Warning */}
      {isPaused && (
        <div className="flex items-center gap-2 p-3 bg-amber-50 border border-amber-200 rounded-xl text-sm text-amber-700">
          <AlertCircle className="h-4 w-4 flex-shrink-0" />
          <span>Queue is paused. No new productions will start.</span>
        </div>
      )}

      {/* Current Item */}
      {currentItem && (
        <div className="space-y-2">
          <p className="text-xs font-medium text-[#9CA3AF] uppercase tracking-wider">
            Currently Processing
          </p>
          <QueueItem
            item={currentItem}
            index={-1}
            totalItems={queuedItems.length}
            isCurrent={true}
          />
        </div>
      )}

      {/* Queue Items */}
      {queuedItems.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-medium text-[#9CA3AF] uppercase tracking-wider">
            Up Next ({queuedItems.length})
          </p>
          <div className="space-y-2">
            {queuedItems.map((item, index) => (
              <QueueItem
                key={item.id}
                item={item}
                index={index}
                totalItems={queuedItems.length}
                isCurrent={false}
                onMoveUp={() => handleMoveUp(item.id, index)}
                onMoveDown={() => handleMoveDown(item.id, index)}
                onRemove={() => onRemove?.(item.id)}
                onSetPriority={(priority) => onPriorityChange?.(item.id, priority)}
                isDragging={draggedItemId === item.id}
                onDragStart={() => setDraggedItemId(item.id)}
                onDragEnd={() => setDraggedItemId(null)}
              />
            ))}
          </div>
        </div>
      )}

      {/* Wait Time Summary */}
      {queuedItems.length > 0 && (
        <div className="p-4 bg-[#F3F4F6] rounded-xl">
          <div className="flex items-center justify-between text-sm">
            <span className="text-[#374151]">Estimated completion</span>
            <span className="font-medium text-[#171717]">
              ~{formatDuration(totalWaitTime + (currentItem?.estimatedDuration || 0))}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// Mini Queue Widget
// ============================================================================

interface MiniQueueWidgetProps {
  items: QueuedProduction[];
  currentItemId?: string | null;
  onViewQueue?: () => void;
  className?: string;
}

export function MiniQueueWidget({
  items,
  currentItemId,
  onViewQueue,
  className,
}: MiniQueueWidgetProps) {
  const queuedCount = items.filter((item) => item.id !== currentItemId).length;
  const currentItem = items.find((item) => item.id === currentItemId);

  if (items.length === 0) return null;

  return (
    <button
      onClick={onViewQueue}
      className={cn(
        'flex items-center gap-3 p-3 bg-white rounded-xl border border-[rgba(34,42,53,0.06)] hover:border-[#DCDCDC] transition-all w-full text-left',
        className
      )}
    >
      <div className="w-10 h-10 rounded-lg bg-[#F3F4F6] flex items-center justify-center flex-shrink-0">
        <Play className="h-5 w-5 text-[#374151]" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="font-medium text-[#171717] truncate text-sm">
          {currentItem?.title || 'Processing...'}
        </p>
        <p className="text-xs text-[#374151]">
          {queuedCount > 0
            ? `+${queuedCount} in queue`
            : 'No items in queue'}
        </p>
      </div>
      <div className="flex items-center gap-1">
        <span className="w-1.5 h-1.5 rounded-full bg-[#F9FAFB]0 animate-pulse" />
        <span
          className="w-1.5 h-1.5 rounded-full bg-[#F9FAFB]0 animate-pulse"
          style={{ animationDelay: '0.2s' }}
        />
        <span
          className="w-1.5 h-1.5 rounded-full bg-[#F9FAFB]0 animate-pulse"
          style={{ animationDelay: '0.4s' }}
        />
      </div>
    </button>
  );
}

export default ProductionQueueList;
