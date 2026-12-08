'use client';

import { useState, useRef, useCallback } from 'react';
import { Copy, ExternalLink, ChevronDown, ChevronRight, Play, Download } from 'lucide-react';
import { useWorkflowStore } from '@/lib/workflows/store';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import type {
  WorkflowNodeType,
  WorkflowNodeConfig,
  LLMNodeConfig,
  ImageGenerationNodeConfig,
  VideoGenerationNodeConfig,
  AudioGenerationNodeConfig,
  ScriptGeneratorNodeConfig,
  ContentReferenceNodeConfig,
  SmartAdsGeneratorNodeConfig,
  InfluencerNodeConfig,
} from '@/lib/workflows/types';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

function formatTokenCount(tokens: number): string {
  if (tokens >= 1000) {
    return `~${(tokens / 1000).toFixed(1)}k`;
  }
  return `~${tokens}`;
}

function isImageUrl(url: string): boolean {
  return /\.(jpg|jpeg|png|gif|webp|svg|bmp)(\?|$)/i.test(url);
}

function isVideoUrl(url: string): boolean {
  return /\.(mp4|webm|mov|avi)(\?|$)/i.test(url);
}

function isAudioUrl(url: string): boolean {
  return /\.(mp3|wav|ogg|aac|flac)(\?|$)/i.test(url);
}

function InlineVideoPlayer({ url }: { url: string }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);

  const togglePlay = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) { video.play(); setIsPlaying(true); }
    else { video.pause(); setIsPlaying(false); }
  }, []);

  return (
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
    <div className="relative cursor-pointer nowheel" onClick={togglePlay}>
      <video
        ref={videoRef}
        src={url}
        playsInline
        preload="auto"
        loop
        className="w-full rounded-sm"
        onEnded={() => setIsPlaying(false)}
        onPause={() => setIsPlaying(false)}
        onPlay={() => setIsPlaying(true)}
      />
      {!isPlaying && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/10 transition-opacity">
          <div className="w-10 h-10 rounded-full bg-black/60 shadow-lg flex items-center justify-center">
            <Play className="h-4 w-4 text-white ml-0.5 fill-current" />
          </div>
        </div>
      )}
    </div>
  );
}

function DownloadButton({ url }: { url: string }) {
  const handleDownload = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      const res = await fetch(url);
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      const ext = isVideoUrl(url) ? 'mp4' : isImageUrl(url) ? 'png' : 'file';
      a.download = `output-${Date.now()}.${ext}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(blobUrl);
      toast.success('Download started');
    } catch {
      // Fallback: open in new tab
      window.open(url, '_blank');
    }
  };

  return (
    <button
      onClick={handleDownload}
      onPointerDownCapture={(e) => e.stopPropagation()}
      className="absolute top-2 right-2 z-10 w-8 h-8 rounded-lg bg-black/60 backdrop-blur-sm flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-black/80"
      title="Download"
    >
      <Download className="h-4 w-4 text-white" />
    </button>
  );
}

function InlineMedia({ url, fullBleed = false }: { url: string; fullBleed?: boolean }) {
  if (isVideoUrl(url)) {
    return fullBleed ? (
      <div className="-mx-3 -mb-2.5 -mt-2 relative group">
        <DownloadButton url={url} />
        <InlineVideoPlayer url={url} />
      </div>
    ) : (
      <div className="relative group">
        <DownloadButton url={url} />
        <InlineVideoPlayer url={url} />
      </div>
    );
  }
  if (isImageUrl(url)) {
    return (
      <div className={cn('relative group', fullBleed ? '-mx-3 -mb-2.5 -mt-2' : '')}>
        <DownloadButton url={url} />
        <img
          src={url}
          alt="Output"
          loading="lazy"
          className="w-full rounded-sm"
        />
      </div>
    );
  }
  if (isAudioUrl(url)) {
    return <audio src={url} controls className="w-full" preload="metadata" />;
  }
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="text-[10px] text-[#C15F3C] hover:underline flex items-center gap-1 break-all"
    >
      {url}
      <ExternalLink className="h-2.5 w-2.5 shrink-0" />
    </a>
  );
}

function CopyableText({ label, text, collapsible = false }: { label: string; text: string; collapsible?: boolean }) {
  const [isCollapsed, setIsCollapsed] = useState(collapsible && text.length > 200);
  const tokens = estimateTokens(text);

  return (
    <div className="space-y-1">
      <div className="flex items-center gap-1.5">
        {collapsible && text.length > 200 && (
          <button
            onClick={(e) => { e.stopPropagation(); setIsCollapsed(!isCollapsed); }}
            onPointerDownCapture={(e) => e.stopPropagation()}
            className="text-[#666] hover:text-[#888]"
          >
            {isCollapsed ? <ChevronRight className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
          </button>
        )}
        <p className="text-[10px] font-medium text-[#666] uppercase tracking-widest">{label}</p>
        <span className="text-[9px] text-[#555] font-mono tabular-nums">{formatTokenCount(tokens)} tokens</span>
      </div>
      {!isCollapsed && (
        <div className="relative group">
          <pre className="text-[11px] text-[#888] tracking-[-0.01em] bg-[#222] border border-white/[0.08] rounded-lg p-2.5 whitespace-pre-wrap break-words max-h-48 overflow-y-auto leading-relaxed">
            {text}
          </pre>
          <Button
            variant="ghost"
            size="sm"
            onClick={(e) => {
              e.stopPropagation();
              navigator.clipboard.writeText(text);
              toast.success('Copied');
            }}
            className="absolute top-0.5 right-0.5 h-5 w-5 p-0 opacity-0 group-hover:opacity-100 transition-opacity text-[#666] hover:text-[#e0e0e0] hover:bg-white/[0.05]"
          >
            <Copy className="h-2.5 w-2.5" />
          </Button>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Output type badge (AI Flow Chat style) — exported for use below nodes
// ---------------------------------------------------------------------------

const BADGE_STYLES: Record<string, { bg: string; text: string; label: string }> = {
  text: { bg: 'bg-green-500/15', text: 'text-green-400', label: 'Text' },
  image: { bg: 'bg-amber-500/15', text: 'text-amber-400', label: 'Image' },
  video: { bg: 'bg-pink-500/15', text: 'text-pink-400', label: 'Video' },
  audio: { bg: 'bg-cyan-500/15', text: 'text-cyan-400', label: 'Audio' },
  web: { bg: 'bg-blue-500/15', text: 'text-blue-400', label: 'Web Content' },
  script: { bg: 'bg-indigo-500/15', text: 'text-indigo-400', label: 'Script' },
  data: { bg: 'bg-white/[0.08]', text: 'text-[#ccc]', label: 'Data' },
};

/** Renders output badges as small colored chips with expandable preview — use below nodes via BaseNode.outputBadges */
export function NodeOutputBadges({ nodeId }: { nodeId: string }) {
  const [isExpanded, setIsExpanded] = useState(false);
  const nodeState = useWorkflowStore(
    (s) => s.execution?.nodeStates?.[nodeId],
  );

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const output = nodeState?.output as Record<string, any> | undefined;
  if (nodeState?.status !== 'completed' || !output) return null;

  const outputType = getOutputType(output);
  const outputTokens = getOutputTokens(output);
  const cfg = BADGE_STYLES[outputType] || BADGE_STYLES.data;

  // Get preview text for expansion
  const previewText = typeof output.text === 'string' ? output.text
    : typeof output.transcript === 'string' ? output.transcript
    : typeof output.script === 'string' ? output.script
    : typeof output.prompt === 'string' ? output.prompt
    : null;

  return (
    <div className="flex flex-col gap-1">
      <button
        onClick={(e) => { e.stopPropagation(); setIsExpanded(!isExpanded); }}
        onPointerDownCapture={(e) => e.stopPropagation()}
        className={cn(
          'inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium cursor-pointer hover:opacity-80 transition-opacity',
          cfg.bg, cfg.text,
        )}
      >
        <div className="w-1.5 h-1.5 rounded-full bg-current opacity-70" />
        <span>{cfg.label}</span>
        {outputTokens > 0 && (
          <span className="opacity-60 font-mono text-[9px] tabular-nums">{formatTokenCount(outputTokens)}</span>
        )}
        <ChevronDown className={cn('h-2.5 w-2.5 opacity-60 transition-transform', isExpanded && 'rotate-180')} />
      </button>
      {isExpanded && previewText && (
        <div
          className="bg-[#222] border border-white/[0.08] rounded-xl shadow-sm px-2 py-1.5 text-[10px] text-[#888] max-w-[280px] max-h-[120px] overflow-y-auto break-words whitespace-pre-wrap nowheel"
          onPointerDownCapture={(e) => e.stopPropagation()}
        >
          {previewText.slice(0, 300)}{previewText.length > 300 ? '...' : ''}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Config text extraction per node type
// ---------------------------------------------------------------------------

function getConfigText(type: WorkflowNodeType, config: WorkflowNodeConfig): { label: string; text: string }[] {
  const sections: { label: string; text: string }[] = [];

  switch (type) {
    case 'llm': {
      const c = config as LLMNodeConfig;
      if (c.systemPrompt) sections.push({ label: 'System Prompt', text: c.systemPrompt });
      if (c.userPrompt) sections.push({ label: 'User Prompt', text: c.userPrompt });
      break;
    }
    case 'image_generation': {
      const c = config as ImageGenerationNodeConfig;
      if (c.prompt) sections.push({ label: 'Prompt', text: c.prompt });
      break;
    }
    case 'video_generation': {
      const c = config as VideoGenerationNodeConfig;
      if (c.prompt) sections.push({ label: 'Prompt', text: c.prompt });
      break;
    }
    case 'audio_generation': {
      const c = config as AudioGenerationNodeConfig;
      if (c.textTemplate) sections.push({ label: 'Text Template', text: c.textTemplate });
      break;
    }
    case 'script_generator': {
      const c = config as ScriptGeneratorNodeConfig;
      if (c.productDescription) sections.push({ label: 'Product', text: c.productDescription });
      break;
    }
    case 'content_reference': {
      const c = config as ContentReferenceNodeConfig;
      if (c.url) sections.push({ label: 'URL', text: c.url });
      break;
    }
    case 'smart_ads_generator': {
      const c = config as SmartAdsGeneratorNodeConfig;
      if (c.productUrl) sections.push({ label: 'Product URL', text: c.productUrl });
      if (c.productDescription) sections.push({ label: 'Product', text: c.productDescription });
      break;
    }
    case 'influencer': {
      const c = config as InfluencerNodeConfig;
      if (c.prompt) sections.push({ label: 'Prompt', text: c.prompt });
      break;
    }
  }

  return sections;
}

// Determine the output type for badge display
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function getOutputType(output: Record<string, any>): string {
  if (typeof output.url === 'string') {
    if (isVideoUrl(output.url)) return 'video';
    if (isImageUrl(output.url)) return 'image';
    if (isAudioUrl(output.url)) return 'audio';
  }
  if (Array.isArray(output.urls) && output.urls.length > 0) {
    if (isVideoUrl(output.urls[0])) return 'video';
    if (isImageUrl(output.urls[0])) return 'image';
  }
  if (output.transcript) return 'web';
  if (output.script) return 'script';
  if (output.text || output.prompt) return 'text';
  return 'data';
}

// Count total tokens in output
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function getOutputTokens(output: Record<string, any>): number {
  let total = 0;
  for (const value of Object.values(output)) {
    if (typeof value === 'string') {
      total += estimateTokens(value);
    } else if (typeof value === 'object' && value !== null) {
      total += estimateTokens(JSON.stringify(value));
    }
  }
  return total;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

interface NodeExpandedContentProps {
  nodeId: string;
  type: WorkflowNodeType;
  config: WorkflowNodeConfig;
  /** When true, skip config text display — only show execution outputs */
  outputOnly?: boolean;
  /** When true, media renders full-bleed (negative margins to fill node edge-to-edge) */
  fullBleed?: boolean;
}

export function NodeExpandedContent({ nodeId, type, config, outputOnly, fullBleed = false }: NodeExpandedContentProps) {
  const nodeState = useWorkflowStore(
    (s) => s.execution?.nodeStates?.[nodeId],
  );

  const configSections = outputOnly ? [] : getConfigText(type, config);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const output = nodeState?.output as Record<string, any> | undefined;
  const hasOutput = nodeState?.status === 'completed' && output;

  if (configSections.length === 0 && !hasOutput) {
    return null;
  }

  return (
    <div className="space-y-2">
      {/* Config / prompt text — shown when not in outputOnly mode */}
      {configSections.map((section, i) => (
        <CopyableText key={i} label={section.label} text={section.text} />
      ))}

      {/* Execution output */}
      {hasOutput && (
        <div className={cn('space-y-2', !fullBleed && 'border-t border-white/[0.08] pt-2')}>
          {/* Output badge is now rendered BELOW the node via NodeOutputBadges — no inline badge */}

          {/* Primary media URL */}
          {typeof output.url === 'string' && output.url && (
            <InlineMedia url={output.url} fullBleed={fullBleed} />
          )}

          {/* Multiple URLs — grid layout, no full-bleed for multi-image */}
          {Array.isArray(output.urls) && output.urls.length > 0 && (
            <div className={fullBleed ? '-mx-3 -mb-2.5 -mt-2 grid grid-cols-2 gap-0.5' : 'grid grid-cols-2 gap-1.5'}>
              {(output.urls as string[]).slice(0, 4).map((url, i) => (
                <InlineMedia key={i} url={url} />
              ))}
            </div>
          )}

          {/* Text output */}
          {typeof output.text === 'string' && output.text && (
            <CopyableText label="Response" text={output.text} collapsible />
          )}

          {/* Prompt output */}
          {typeof output.prompt === 'string' && output.prompt && (
            <CopyableText label="Generated Prompt" text={output.prompt} collapsible />
          )}

          {/* Script */}
          {typeof output.script === 'string' && output.script && (
            <CopyableText label="Script" text={output.script} collapsible />
          )}

          {/* Transcript */}
          {typeof output.transcript === 'string' && output.transcript && (
            <CopyableText label="Transcript" text={output.transcript} collapsible />
          )}

          {/* Analysis */}
          {output.analysis && typeof output.analysis === 'object' && (
            <CopyableText
              label="Analysis"
              text={JSON.stringify(output.analysis, null, 2)}
              collapsible
            />
          )}
        </div>
      )}
    </div>
  );
}

// InlineTranscript is in its own file to avoid Turbopack code-gen issues
// with multiple exports. See ./inline-transcript.tsx
export { InlineTranscript } from './inline-transcript';
