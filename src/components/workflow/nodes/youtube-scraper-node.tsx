'use client';

import { useCallback, useState } from 'react';
import { type Node, type NodeProps } from '@xyflow/react';
import { Youtube, Play } from 'lucide-react';
import type { WorkflowNodeData, YouTubeScraperNodeConfig } from '@/lib/workflows/types';
import { NODE_CATALOG } from '@/lib/workflows/constants';
import { useWorkflowStore } from '@/lib/workflows/store';
import { BaseNode } from './base-node';
import { NodeOutputBadges, InlineTranscript } from './node-expanded-content';
import { InlineInput } from './node-inline-editor';

/** Extract YouTube video ID from various URL formats */
function getYouTubeVideoId(url: string): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.hostname.includes('youtube.com')) {
      return parsed.searchParams.get('v');
    }
    if (parsed.hostname.includes('youtu.be')) {
      return parsed.pathname.slice(1).split('/')[0] || null;
    }
  } catch {
    // Not a valid URL
  }
  return null;
}

const INPUT_SLOTS = NODE_CATALOG.find((n) => n.type === 'youtube_scraper')?.inputSlots;

export function YouTubeScraperNode({ id, data, selected }: NodeProps<Node<WorkflowNodeData>>) {
  const config = data.config as YouTubeScraperNodeConfig;
  const updateNodeConfig = useWorkflowStore((s) => s.updateNodeConfig);
  const nodeStatus = useWorkflowStore((s) => s.execution?.nodeStates?.[id]?.status);
  const nodeOutput = useWorkflowStore((s) => s.execution?.nodeStates?.[id]?.output) as Record<string, unknown> | undefined;
  const executeSingleNode = useWorkflowStore((s) => s.executeSingleNode);
  const executeFromNode = useWorkflowStore((s) => s.executeFromNode);
  const [thumbnailError, setThumbnailError] = useState(false);

  const isRunning = nodeStatus === 'running' || nodeStatus === 'polling';
  const videoId = getYouTubeVideoId(config.url);
  const thumbnailUrl = videoId ? `https://img.youtube.com/vi/${videoId}/hqdefault.jpg` : null;
  const extractedTitle = typeof nodeOutput?.title === 'string' ? nodeOutput.title : null;

  const handleUrlChange = useCallback((url: string) => {
    updateNodeConfig(id, { url });
    setThumbnailError(false);
  }, [id, updateNodeConfig]);

  const inlineContent = (
    <div className="space-y-2.5">
      <InlineInput
        label="YouTube URL"
        value={config.url}
        onChange={handleUrlChange}
        placeholder="https://youtube.com/watch?v=..."
      />

      {/* Thumbnail preview */}
      {thumbnailUrl && !thumbnailError && (
        <div className="relative rounded-lg overflow-hidden border border-white/[0.08] bg-[#222]">
          <img
            src={thumbnailUrl}
            alt="Video thumbnail"
            loading="lazy"
            className="w-full h-auto object-cover max-h-[140px]"
            onError={() => setThumbnailError(true)}
          />
          <div className="absolute inset-0 flex items-center justify-center bg-black/20">
            <div className="w-8 h-8 rounded-full bg-red-600 flex items-center justify-center shadow-lg">
              <Play className="h-4 w-4 text-white fill-white ml-0.5" />
            </div>
          </div>
        </div>
      )}

      {/* Platform badge */}
      {config.url && (
        <div className="flex items-center gap-1.5 text-[11px] text-[#888]">
          <Youtube className="h-3.5 w-3.5 text-red-500" />
          <span>YouTube Video</span>
        </div>
      )}

      {/* Title preview from execution */}
      {extractedTitle ? (
        <div className="text-[11px] text-[#ccc] bg-[#222] rounded-lg px-2 py-1.5 border border-white/[0.08]">
          <span className="text-[10px] font-medium text-[#666] uppercase tracking-widest">Title: </span>
          <span className="truncate tracking-[-0.01em]">{extractedTitle}</span>
        </div>
      ) : config.url && !isRunning ? (
        <div className="text-[10px] text-[#666] italic tracking-[-0.01em]">Run node to extract transcript</div>
      ) : null}

      {/* Inline transcript/output after execution */}
      <InlineTranscript nodeId={id} label="Transcript" />
    </div>
  );

  return (
    <BaseNode
      type="youtube_scraper"
      selected={!!selected}
      label={data.label}
      subtitle={config.url ? 'YouTube Video' : 'No URL set'}
      icon={<Youtube className="h-5 w-5" />}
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
