'use client';

import { CheckCircle2, XCircle, Loader2, Clock, Copy, ExternalLink, SkipForward, Download } from 'lucide-react';
import { useWorkflowStore } from '@/lib/workflows/store';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';

function isImageUrl(url: string): boolean {
  return /\.(jpg|jpeg|png|gif|webp|svg|bmp)(\?|$)/i.test(url);
}

function isVideoUrl(url: string): boolean {
  return /\.(mp4|webm|mov|avi)(\?|$)/i.test(url);
}

function isAudioUrl(url: string): boolean {
  return /\.(mp3|wav|ogg|aac|flac)(\?|$)/i.test(url);
}

function DownloadButton({ url }: { url: string }) {
  return (
    <a
      href={url}
      download
      target="_blank"
      rel="noopener noreferrer"
      className="absolute top-1.5 right-1.5 w-7 h-7 rounded-md bg-black/60 backdrop-blur-sm flex items-center justify-center text-white/80 hover:text-white hover:bg-black/80 transition-all opacity-0 group-hover:opacity-100 z-10"
      title="Download"
    >
      <Download className="h-3.5 w-3.5" />
    </a>
  );
}

function MediaPreview({ url }: { url: string }) {
  if (isVideoUrl(url)) {
    return (
      <div className="relative group">
        <video
          src={url}
          controls
          playsInline
          preload="metadata"
          className="w-full rounded-md border border-[#333]"
        />
        <DownloadButton url={url} />
      </div>
    );
  }
  if (isImageUrl(url)) {
    return (
      <div className="relative group">
        <img
          src={url}
          alt="Output"
          loading="lazy"
          className="w-full rounded-md border border-[#333] object-contain"
        />
        <DownloadButton url={url} />
      </div>
    );
  }
  if (isAudioUrl(url)) {
    return (
      <audio src={url} controls className="w-full" preload="metadata" />
    );
  }
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="text-xs text-blue-600 hover:underline flex items-center gap-1 break-all"
    >
      {url}
      <ExternalLink className="h-3 w-3 shrink-0" />
    </a>
  );
}

function TextBlock({ label, text }: { label: string; text: string }) {
  return (
    <div className="space-y-1">
      <p className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wide">{label}</p>
      <div className="relative group">
        <pre className="text-xs text-[#e0e0e0] bg-[#222] border border-[#333] rounded-md p-2.5 whitespace-pre-wrap break-words max-h-40 overflow-y-auto">
          {text}
        </pre>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            navigator.clipboard.writeText(text);
            toast.success('Copied to clipboard');
          }}
          className="absolute top-1 right-1 h-6 w-6 p-0 opacity-0 group-hover:opacity-100 transition-opacity text-[#ABABAB] hover:text-[#e0e0e0] hover:bg-[#2a2a2a]"
        >
          <Copy className="h-3 w-3" />
        </Button>
      </div>
    </div>
  );
}

export function NodeOutputPreview({ nodeId }: { nodeId: string }) {
  const nodeState = useWorkflowStore(
    (s) => s.execution?.nodeStates?.[nodeId],
  );

  if (!nodeState || nodeState.status === 'pending') return null;

  const { status, error } = nodeState;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const output = nodeState.output as Record<string, any> | undefined;

  return (
    <div className="border-t border-[#333] pt-4 space-y-3">
      {/* Status header */}
      <div className="flex items-center gap-2">
        {status === 'completed' && (
          <>
            <CheckCircle2 className="h-4 w-4 text-green-500" />
            <span className="text-xs font-medium text-green-700">Completed</span>
          </>
        )}
        {status === 'failed' && (
          <>
            <XCircle className="h-4 w-4 text-red-500" />
            <span className="text-xs font-medium text-red-700">Failed</span>
          </>
        )}
        {(status === 'running' || status === 'polling') && (
          <>
            <Loader2 className="h-4 w-4 text-blue-500 animate-spin" />
            <span className="text-xs font-medium text-blue-700">
              {status === 'polling' ? 'Waiting for result...' : 'Running...'}
            </span>
          </>
        )}
        {status === 'skipped' && (
          <>
            <SkipForward className="h-4 w-4 text-amber-500" />
            <span className="text-xs font-medium text-amber-700">Skipped</span>
          </>
        )}
      </div>

      {/* Error display */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-md p-2.5">
          <p className="text-xs text-red-700">{error}</p>
        </div>
      )}

      {/* Output preview */}
      {output && status === 'completed' && (
        <div className="space-y-3">
          {/* Primary media URL */}
          {typeof output.url === 'string' && output.url && (
            <div className="space-y-1">
              <p className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wide">Output</p>
              <MediaPreview url={output.url} />
            </div>
          )}

          {/* Multiple URLs (e.g. smart ads) */}
          {Array.isArray(output.urls) && output.urls.length > 0 && (
            <div className="space-y-1">
              <p className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wide">
                Outputs ({output.urls.length})
              </p>
              <div className="grid grid-cols-2 gap-2">
                {(output.urls as string[]).slice(0, 6).map((url, i) => (
                  <MediaPreview key={i} url={url} />
                ))}
              </div>
            </div>
          )}

          {/* Text output */}
          {typeof output.text === 'string' && output.text && (
            <TextBlock label="Text Output" text={output.text} />
          )}

          {/* Generated prompt */}
          {typeof output.prompt === 'string' && output.prompt && (
            <TextBlock label="Generated Prompt" text={output.prompt} />
          )}

          {/* Script output */}
          {typeof output.script === 'string' && output.script && (
            <TextBlock label="Script" text={output.script} />
          )}

          {/* Analysis */}
          {output.analysis && typeof output.analysis === 'object' && (
            <TextBlock
              label="Analysis"
              text={JSON.stringify(output.analysis, null, 2)}
            />
          )}
        </div>
      )}
    </div>
  );
}
