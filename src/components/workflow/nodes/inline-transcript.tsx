'use client';

import { useState } from 'react';
import { Copy, ChevronDown, ChevronRight } from 'lucide-react';
import { useWorkflowStore } from '@/lib/workflows/store';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';

// ---------------------------------------------------------------------------
// Helpers (duplicated from node-expanded-content to keep this file standalone)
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
            className="text-[#666] hover:text-[#ccc]"
          >
            {isCollapsed ? <ChevronRight className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
          </button>
        )}
        <p className="text-[10px] font-medium text-[#666] uppercase tracking-widest">{label}</p>
        <span className="text-[9px] text-[#666] font-mono">{formatTokenCount(tokens)} tokens</span>
      </div>
      {!isCollapsed && (
        <div className="relative group">
          <pre className="text-[11px] text-[#ccc] bg-[#222]/80 border border-white/[0.08] rounded-lg p-2 whitespace-pre-wrap break-words max-h-48 overflow-y-auto leading-relaxed tracking-[-0.01em]">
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
// InlineTranscript — robust inline display of scraped content
// Shows transcript/text/description with copy support, used by all scraper nodes
// ---------------------------------------------------------------------------

interface InlineTranscriptProps {
  nodeId: string;
  /** Label for the text section, e.g. "Transcript", "Page Content" */
  label?: string;
}

export function InlineTranscript({ nodeId, label = 'Transcript' }: InlineTranscriptProps) {
  const nodeState = useWorkflowStore(
    (s) => s.execution?.nodeStates?.[nodeId],
  );

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const output = nodeState?.output as Record<string, any> | undefined;
  const isCompleted = nodeState?.status === 'completed';

  if (!isCompleted || !output) return null;

  // Pick the best text content available
  const transcript = typeof output.transcript === 'string' ? output.transcript : '';
  const text = typeof output.text === 'string' ? output.text : '';
  const description = typeof output.description === 'string' ? output.description : '';
  const summary = typeof output.summary === 'string' ? output.summary : '';

  const primaryText = transcript || text || description;

  if (!primaryText && !summary) {
    // Execution completed but no text content extracted
    return (
      <div className="text-[10px] text-amber-400 bg-amber-500/10 rounded-lg px-2 py-1.5 border border-amber-500/20">
        Completed — no transcript extracted. Video transcription may have failed.
      </div>
    );
  }

  return (
    <div className="space-y-2 border-t border-white/[0.08] pt-2 mt-1">
      {primaryText && (
        <CopyableText label={label} text={primaryText} collapsible />
      )}
      {summary && (
        <CopyableText label="Summary" text={summary} collapsible />
      )}
    </div>
  );
}
