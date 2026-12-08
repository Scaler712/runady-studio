'use client';

import { useCallback, useState } from 'react';
import { type Node, type NodeProps } from '@xyflow/react';
import { Link, Youtube, Globe, Instagram, Play } from 'lucide-react';
import type { WorkflowNodeData, ContentReferenceNodeConfig } from '@/lib/workflows/types';
import { NODE_CATALOG } from '@/lib/workflows/constants';
import { useWorkflowStore } from '@/lib/workflows/store';
import { BaseNode } from './base-node';
import { NodeOutputBadges, InlineTranscript } from './node-expanded-content';
import { InlineInput } from './node-inline-editor';

function detectPlatform(url: string): ContentReferenceNodeConfig['platform'] {
  if (!url) return 'auto';
  try {
    const hostname = new URL(url).hostname;
    if (hostname.includes('youtube.com') || hostname.includes('youtu.be')) return 'youtube';
    if (hostname.includes('tiktok.com')) return 'tiktok';
    if (hostname.includes('instagram.com')) return 'instagram';
    return 'web';
  } catch {
    return 'auto';
  }
}

function detectPlatformLabel(url: string): string {
  try {
    const hostname = new URL(url).hostname;
    if (hostname.includes('youtube.com') || hostname.includes('youtu.be')) return 'YouTube';
    if (hostname.includes('tiktok.com')) return 'TikTok';
    if (hostname.includes('instagram.com')) return 'Instagram';
    return 'Web Page';
  } catch {
    return 'Invalid URL';
  }
}

/** Extract YouTube video ID from various URL formats */
function getYouTubeVideoId(url: string): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    // youtube.com/watch?v=ID
    if (parsed.hostname.includes('youtube.com')) {
      return parsed.searchParams.get('v');
    }
    // youtu.be/ID
    if (parsed.hostname.includes('youtu.be')) {
      return parsed.pathname.slice(1).split('/')[0] || null;
    }
  } catch {
    // Not a valid URL
  }
  return null;
}

/** Get thumbnail URL for a given platform URL */
function getThumbnailUrl(url: string): string | null {
  const ytId = getYouTubeVideoId(url);
  if (ytId) {
    return `https://img.youtube.com/vi/${ytId}/hqdefault.jpg`;
  }
  return null;
}

function PlatformIcon({ platform }: { platform: string }) {
  switch (platform) {
    case 'youtube':
      return <Youtube className="h-3.5 w-3.5 text-red-500" />;
    case 'instagram':
      return <Instagram className="h-3.5 w-3.5 text-pink-500" />;
    default:
      return <Globe className="h-3.5 w-3.5 text-[#666]" />;
  }
}

const CONTENT_REFERENCE_INPUT_SLOTS = NODE_CATALOG.find((n) => n.type === 'content_reference')?.inputSlots;

export function ContentReferenceNode({ id, data, selected }: NodeProps<Node<WorkflowNodeData>>) {
  const config = data.config as ContentReferenceNodeConfig;
  const updateNodeConfig = useWorkflowStore((s) => s.updateNodeConfig);
  const nodeStatus = useWorkflowStore((s) => s.execution?.nodeStates?.[id]?.status);
  const [thumbnailError, setThumbnailError] = useState(false);

  const nodeOutput = useWorkflowStore((s) => s.execution?.nodeStates?.[id]?.output) as Record<string, unknown> | undefined;

  const subtitle = config.url ? detectPlatformLabel(config.url) : 'No URL set';
  const detectedPlatform = detectPlatform(config.url);
  const thumbnailUrl = getThumbnailUrl(config.url);
  const executeSingleNode = useWorkflowStore((s) => s.executeSingleNode);
  const executeFromNode = useWorkflowStore((s) => s.executeFromNode);
  const isRunning = nodeStatus === 'running' || nodeStatus === 'polling';

  // Extracted title from execution output
  const extractedTitle = typeof nodeOutput?.title === 'string' ? nodeOutput.title : null;

  const handleUrlChange = useCallback((url: string) => {
    const platform = detectPlatform(url);
    updateNodeConfig(id, { url, platform });
    setThumbnailError(false);
  }, [id, updateNodeConfig]);

  const inlineContent = (
    <div className="space-y-2.5">
      {/* URL input */}
      <InlineInput
        label="Content URL"
        value={config.url}
        onChange={handleUrlChange}
        placeholder="https://youtube.com/watch?v=..."
      />

      {/* Thumbnail preview for YouTube */}
      {thumbnailUrl && !thumbnailError && (
        <div className="relative rounded-lg overflow-hidden border border-white/[0.08] bg-[#222]">
          <img
            src={thumbnailUrl}
            alt="Video thumbnail"
            loading="lazy"
            className="w-full h-auto object-cover max-h-[140px]"
            onError={() => setThumbnailError(true)}
          />
          {/* Play overlay */}
          <div className="absolute inset-0 flex items-center justify-center bg-black/20">
            <div className="w-8 h-8 rounded-full bg-red-600 flex items-center justify-center shadow-lg">
              <Play className="h-4 w-4 text-white fill-white ml-0.5" />
            </div>
          </div>
        </div>
      )}

      {/* Platform detection badge */}
      {config.url && (
        <div className="flex items-center gap-1.5 text-[11px] text-[#888]">
          <PlatformIcon platform={detectedPlatform} />
          <span>Detected: {detectPlatformLabel(config.url)}</span>
        </div>
      )}

      {/* Title preview from execution output */}
      {extractedTitle ? (
        <div className="text-[11px] text-[#ccc] bg-[#222] rounded-lg px-2 py-1.5 border border-white/[0.08]">
          <span className="text-[10px] font-medium text-[#666] uppercase tracking-widest">Preview: </span>
          <span className="truncate tracking-[-0.01em]">{extractedTitle}</span>
        </div>
      ) : config.url && nodeStatus !== 'running' && nodeStatus !== 'polling' ? (
        <div className="text-[10px] text-[#666] italic tracking-[-0.01em]">
          Run node to extract content
        </div>
      ) : null}

      {/* Inline transcript/output after execution */}
      <InlineTranscript nodeId={id} label="Content" />
    </div>
  );

  return (
    <BaseNode
      type="content_reference"
      selected={!!selected}
      label={data.label}
      subtitle={subtitle}
      icon={<Link className="h-5 w-5" />}
      hasTarget={true}
      hasSource={true}
      inputSlots={CONTENT_REFERENCE_INPUT_SLOTS}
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
