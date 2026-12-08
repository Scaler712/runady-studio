'use client';

import { useCallback } from 'react';
import { X, MessageSquare, ImagePlus, Video, AudioLines, FileText, Clapperboard, Mic, ScanFace, Download, Sparkles, Wand2, UserRound, Layers, Globe, StickyNote, Bot, File, Send, Repeat, Film, Captions, Scissors, GitBranch, Timer, Webhook, ShieldCheck, Combine, Copy, Palette, ScanSearch, PictureInPicture2, Music } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { WorkflowNodeType, NodeDataType } from '@/lib/workflows/types';

// ---------------------------------------------------------------------------
// Data-type color palette
// ---------------------------------------------------------------------------

const DATA_TYPE_COLORS: Record<NodeDataType, { bg: string; text: string; border: string }> = {
  text:  { bg: 'bg-blue-500/15',    text: 'text-blue-300',    border: 'border-blue-500/20' },
  image: { bg: 'bg-violet-500/15',  text: 'text-violet-300',  border: 'border-violet-500/20' },
  video: { bg: 'bg-emerald-500/15', text: 'text-emerald-300', border: 'border-emerald-500/20' },
  audio: { bg: 'bg-amber-500/15',   text: 'text-amber-300',   border: 'border-amber-500/20' },
  any:   { bg: 'bg-white/[0.06]',   text: 'text-[#999]',      border: 'border-white/10' },
};

// ---------------------------------------------------------------------------
// Compact icon map — tiny icons for pills
// ---------------------------------------------------------------------------

const PILL_ICON_MAP: Record<WorkflowNodeType, React.FC<{ className?: string }>> = {
  runner:            Clapperboard,
  media:             ImagePlus,
  llm:               MessageSquare,
  image_generation:  Sparkles,
  video_generation:  Video,
  audio_generation:  AudioLines,
  lipsync:           Mic,
  face_swap:         ScanFace,
  export:            Download,
  script_generator:  FileText,
  influencer:        UserRound,
  panel:             Layers,
  upscaler:          Wand2,
  smart_ads_generator: Sparkles,
  video_clone:       Video,
  video_remake:      Video,
  influencer_swap:   UserRound,
  content_reference: Globe,
  youtube_scraper:   Video,
  tiktok_scraper:    AudioLines,
  instagram_scraper: ImagePlus,
  web_scraper:       Globe,
  text_note:         StickyNote,
  chat:              Bot,
  file:              File,
  loop:              Repeat,
  agent:             Bot,
  video_extend:      Film,
  mirage:            Captions,
  text_splitter:     Scissors,
  conditional:       GitBranch,
  delay:             Timer,
  webhook:           Webhook,
  approval_gate:     ShieldCheck,
  ugc_generator:     Clapperboard,
  assembly:          Combine,
  audio_video_merge: Combine,
  popup_injector: PictureInPicture2,
  overlay_video: Layers,
  bg_removal: Scissors,
  music_generation: Music,
  voice_isolate: AudioLines,
  voice_clone: Copy,
  color_grade: Palette,
  image_deconstruction: ScanSearch,
};

// ---------------------------------------------------------------------------
// ConnectionPill — shows a connected source node as a colored tag
// ---------------------------------------------------------------------------

interface ConnectionPillProps {
  edgeId: string;
  sourceNodeLabel: string;
  sourceNodeType: WorkflowNodeType;
  dataType: NodeDataType;
  onDisconnect: (edgeId: string) => void;
}

export function ConnectionPill({
  edgeId,
  sourceNodeLabel,
  sourceNodeType,
  dataType,
  onDisconnect,
}: ConnectionPillProps) {
  const colors = DATA_TYPE_COLORS[dataType] || DATA_TYPE_COLORS.any;
  const Icon = PILL_ICON_MAP[sourceNodeType] || FileText;

  const handleDisconnect = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      e.preventDefault();
      onDisconnect(edgeId);
    },
    [edgeId, onDisconnect],
  );

  // Truncate long labels
  const shortLabel = sourceNodeLabel.length > 20 ? sourceNodeLabel.slice(0, 18) + '…' : sourceNodeLabel;

  return (
    <div
      className={cn(
        'inline-flex items-center gap-1 pl-1.5 pr-0.5 py-0.5 rounded-full border transition-all',
        colors.bg,
        colors.border,
        'hover:shadow-sm',
      )}
      title={sourceNodeLabel}
    >
      <Icon className={cn('h-2.5 w-2.5 shrink-0', colors.text)} />
      <span className={cn('text-[10px] font-medium leading-none whitespace-nowrap', colors.text)}>
        {shortLabel}
      </span>
      <button
        onClick={handleDisconnect}
        onPointerDownCapture={(e) => e.stopPropagation()}
        className={cn(
          'h-3.5 w-3.5 rounded flex items-center justify-center shrink-0',
          'hover:bg-black/10 transition-colors',
          colors.text,
        )}
        title="Disconnect"
      >
        <X className="h-2 w-2" />
      </button>
    </div>
  );
}

// Export the color map for reuse
export { DATA_TYPE_COLORS };
