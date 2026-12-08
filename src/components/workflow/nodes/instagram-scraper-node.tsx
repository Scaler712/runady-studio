'use client';

import { useCallback } from 'react';
import { type Node, type NodeProps, Handle, Position, NodeResizer } from '@xyflow/react';
import { Instagram, Play, Eye, Heart, Clock, Loader2, Check, X, ChevronsRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { WorkflowNodeData, InstagramScraperNodeConfig } from '@/lib/workflows/types';
import { NODE_CATALOG } from '@/lib/workflows/constants';
import { useWorkflowStore } from '@/lib/workflows/store';
import { BaseNode } from './base-node';
import { NodeOutputBadges, InlineTranscript } from './node-expanded-content';
import { InlineInput } from './node-inline-editor';

function detectContentType(url: string): InstagramScraperNodeConfig['contentType'] {
  if (!url) return 'auto';
  try {
    const path = new URL(url).pathname;
    if (path.includes('/reel/') || path.includes('/reels/')) return 'reel';
    if (path.includes('/p/')) return 'post';
    if (path.split('/').filter(Boolean).length === 1) return 'profile';
    return 'auto';
  } catch {
    return 'auto';
  }
}

function contentTypeLabel(type: string): string {
  const map: Record<string, string> = {
    reel: 'Instagram Reel',
    post: 'Instagram Post',
    profile: 'Instagram Profile',
    auto: 'Instagram',
  };
  return map[type] || 'Instagram';
}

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

const INPUT_SLOTS = NODE_CATALOG.find((n) => n.type === 'instagram_scraper')?.inputSlots;

import { HANDLE_CLASS, HANDLE_STYLE, getHandleColorStyle } from './handle-styles';

// ---------------------------------------------------------------------------
// Rich Thumbnail Card — displayed when thumbnailUrl is present
// ---------------------------------------------------------------------------
function ThumbnailCard({
  id,
  config,
  selected,
  data,
}: {
  id: string;
  config: InstagramScraperNodeConfig;
  selected: boolean;
  data: WorkflowNodeData;
}) {
  const nodeStatus = useWorkflowStore((s) => s.execution?.nodeStates?.[id]?.status);
  const executeSingleNode = useWorkflowStore((s) => s.executeSingleNode);
  const executeFromNode = useWorkflowStore((s) => s.executeFromNode);
  const customLabel = useWorkflowStore(
    (s) => s.nodes.find((n) => n.id === id)?.data.customLabel,
  );
  const isRunning = nodeStatus === 'running' || nodeStatus === 'polling';

  const displayName = customLabel || (config.ownerUsername ? `@${config.ownerUsername}` : data.label);

  return (
    <>
      <NodeResizer
        isVisible={!!selected}
        minWidth={200}
        minHeight={180}
        lineClassName="!border-[#9CA3AF]/30"
        handleClassName="!w-2.5 !h-2.5 !bg-[#9CA3AF] !border-2 !border-white !rounded-full"
      />

      <div
        className={cn(
          'relative rounded-xl overflow-hidden border transition-all',
          selected
            ? 'border-solid border-[#C15F3C] shadow-none'
            : 'border-white/[0.08] shadow-none hover:border-white/20',
        )}
        style={{ width: '220px', minHeight: '180px' }}
      >
        {/* Target handle (left) */}
        <Handle
          type="target"
          position={Position.Left}
          id="input"
          className={HANDLE_CLASS}
          style={{ ...HANDLE_STYLE, ...getHandleColorStyle('any') }}
        />

        {/* Instagram gradient header bar */}
        <div className="bg-gradient-to-r from-pink-500 via-rose-500 to-purple-500 px-2.5 py-1.5 flex items-center gap-1.5">
          <Instagram className="h-3 w-3 text-white/90" />
          <span className="text-[10px] font-medium text-white truncate flex-1">
            {displayName}
          </span>
          {config.duration && config.duration > 0 && (
            <span className="text-[9px] text-white/80 flex items-center gap-0.5">
              <Clock className="h-2.5 w-2.5" />
              {formatDuration(config.duration)}
            </span>
          )}
        </div>

        {/* Thumbnail preview */}
        <div className="relative aspect-[9/16] max-h-[200px] bg-white/[0.05] overflow-hidden">
          {config.thumbnailUrl ? (
            <img
              src={config.thumbnailUrl}
              alt={config.caption || 'Reel thumbnail'}
              loading="lazy"
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-[#222]">
              <Play className="h-8 w-8 text-[#666]" />
            </div>
          )}

          {/* Bottom gradient overlay with stats */}
          <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/70 via-black/30 to-transparent p-2 pt-6">
            <div className="flex items-center gap-2.5 text-white text-[10px]">
              {config.viewCount && config.viewCount > 0 && (
                <span className="flex items-center gap-0.5">
                  <Eye className="h-2.5 w-2.5" />
                  {formatCount(config.viewCount)}
                </span>
              )}
              {config.likeCount && config.likeCount > 0 && (
                <span className="flex items-center gap-0.5">
                  <Heart className="h-2.5 w-2.5" />
                  {formatCount(config.likeCount)}
                </span>
              )}
            </div>
            {config.caption && (
              <p className="text-white text-[9px] mt-0.5 line-clamp-2 leading-tight opacity-80">
                {config.caption}
              </p>
            )}
          </div>

          {/* Execution overlay */}
          {isRunning && (
            <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
              <Loader2 className="h-6 w-6 text-white animate-spin" />
            </div>
          )}
        </div>

        {/* Footer bar — Run + downstream */}
        <div className="bg-transparent border-t border-white/[0.08] px-2 py-1 flex items-center justify-between gap-1">
          <span className="text-[9px] text-[#666] truncate">
            {contentTypeLabel(detectContentType(config.url))}
          </span>
          <div className="flex items-center gap-1 shrink-0">
            <button
              onClick={(e) => { e.stopPropagation(); executeFromNode(id); }}
              disabled={isRunning}
              className="w-4 h-4 rounded flex items-center justify-center text-[#666] hover:text-[#ccc] transition-colors disabled:opacity-50"
              title="Run from here downstream"
            >
              <ChevronsRight className="h-2.5 w-2.5" />
            </button>
            <button
              onClick={(e) => { e.stopPropagation(); executeSingleNode(id); }}
              disabled={isRunning}
              className={cn(
                'h-5 rounded-md flex items-center justify-center gap-1 px-2 text-[9px] font-medium transition-all disabled:opacity-50',
                isRunning
                  ? 'bg-white/[0.05] text-[#ccc]'
                  : 'bg-gray-800 text-white hover:bg-gray-700',
              )}
              title="Run this node"
            >
              {isRunning ? (
                <><Loader2 className="h-2 w-2 animate-spin" /><span>Running</span></>
              ) : (
                <><Play className="h-2 w-2 fill-current" /><span>Run</span></>
              )}
            </button>
          </div>
        </div>

        {/* Source handle (right) */}
        <Handle
          type="source"
          position={Position.Right}
          id="circle-handle"
          className={HANDLE_CLASS}
          style={{ ...HANDLE_STYLE, ...getHandleColorStyle('video') }}
        />
      </div>

      {/* Execution status badge */}
      {nodeStatus && nodeStatus !== 'pending' && (
        <div
          className={cn(
            'absolute -top-2 -right-2 w-5 h-5 rounded-full flex items-center justify-center shadow-sm border-2 border-white z-20',
            nodeStatus === 'completed' && 'bg-green-500',
            nodeStatus === 'failed' && 'bg-red-500',
            (nodeStatus === 'running' || nodeStatus === 'polling') && 'bg-blue-500',
          )}
        >
          {nodeStatus === 'completed' && <Check className="h-3 w-3 text-white" />}
          {nodeStatus === 'failed' && <X className="h-3 w-3 text-white" />}
          {(nodeStatus === 'running' || nodeStatus === 'polling') && (
            <Loader2 className="h-3 w-3 text-white animate-spin" />
          )}
        </div>
      )}

      {/* Output badges */}
      <div className="absolute -bottom-7 left-2 flex gap-1.5 z-10">
        <NodeOutputBadges nodeId={id} />
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------
// Main component — switches between rich thumbnail card and plain BaseNode
// ---------------------------------------------------------------------------
export function InstagramScraperNode({ id, data, selected }: NodeProps<Node<WorkflowNodeData>>) {
  const config = data.config as InstagramScraperNodeConfig;
  const updateNodeConfig = useWorkflowStore((s) => s.updateNodeConfig);
  const nodeStatus = useWorkflowStore((s) => s.execution?.nodeStates?.[id]?.status);
  const nodeOutput = useWorkflowStore((s) => s.execution?.nodeStates?.[id]?.output) as Record<string, unknown> | undefined;
  const executeSingleNode = useWorkflowStore((s) => s.executeSingleNode);
  const executeFromNode = useWorkflowStore((s) => s.executeFromNode);

  const isRunning = nodeStatus === 'running' || nodeStatus === 'polling';
  const extractedTitle = typeof nodeOutput?.title === 'string' ? nodeOutput.title : null;
  const detectedType = detectContentType(config.url);

  // ── Rich thumbnail mode (imported from reel browser) ──
  if (config.thumbnailUrl) {
    return (
      <ThumbnailCard
        id={id}
        config={config}
        selected={!!selected}
        data={data}
      />
    );
  }

  // ── Plain mode (manually added node, no thumbnail) ──
  const handleUrlChange = useCallback((url: string) => {
    const contentType = detectContentType(url);
    updateNodeConfig(id, { url, contentType });
  }, [id, updateNodeConfig]);

  const inlineContent = (
    <div className="space-y-2.5">
      <InlineInput
        label="Instagram URL"
        value={config.url}
        onChange={handleUrlChange}
        placeholder="https://instagram.com/reel/... or /p/..."
      />

      {config.url && (
        <div className="flex items-center gap-1.5 text-[11px] text-[#888]">
          <Instagram className="h-3.5 w-3.5 text-pink-500" />
          <span>{contentTypeLabel(detectedType)}</span>
        </div>
      )}

      {extractedTitle ? (
        <div className="text-[11px] text-[#ccc] bg-[#222] rounded-lg px-2 py-1.5 border border-white/[0.08]">
          <span className="text-[10px] font-medium text-[#666] uppercase tracking-widest">Caption: </span>
          <span className="truncate tracking-[-0.01em]">{extractedTitle}</span>
        </div>
      ) : config.url && !isRunning ? (
        <div className="text-[10px] text-[#666] italic tracking-[-0.01em]">
          Run node to extract {detectedType === 'reel' ? 'transcript' : 'content'}
        </div>
      ) : null}

      <InlineTranscript nodeId={id} label="Transcript" />
    </div>
  );

  return (
    <BaseNode
      type="instagram_scraper"
      selected={!!selected}
      label={data.label}
      subtitle={config.url ? contentTypeLabel(detectedType) : 'No URL set'}
      icon={<Instagram className="h-5 w-5" />}
      hasTarget={true}
      hasSource={true}
      inputSlots={INPUT_SLOTS}
      isConfigured={!!config.url}
      nodeId={id}
      content={inlineContent}
      onPlay={() => executeSingleNode(id)}
      onRunDownstream={() => executeFromNode(id)}
      isRunning={isRunning}
      outputBadges={<NodeOutputBadges nodeId={id} />}
    />
  );
}
