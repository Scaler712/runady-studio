'use client';

import { memo, useCallback, useState, useRef } from 'react';
import { type Node, type NodeProps } from '@xyflow/react';
import { Clapperboard, Download, Loader2, Play } from 'lucide-react';
import type { WorkflowNodeData, VideoGenerationNodeConfig } from '@/lib/workflows/types';
import { VIDEO_MODELS, NODE_CATALOG } from '@/lib/workflows/constants';
import { useWorkflowStore } from '@/lib/workflows/store';
import { BaseNode } from './base-node';
import { NodeOutputBadges } from './node-expanded-content';
import { ModelChip } from './model-chip';

const VIDEO_MODEL_OPTIONS = VIDEO_MODELS.map((m) => ({ value: m.value, label: m.label }));
const ALL_VIDEO_GEN_SLOTS = NODE_CATALOG.find((n) => n.type === 'video_generation')?.inputSlots || [];
// Base slots (always shown)
const BASE_SLOTS = ALL_VIDEO_GEN_SLOTS.filter(s => s.id === 'text_prompt' || s.id === 'source_media');
// Frame slots (shown when model supports image input)
const FRAME_SLOTS = ALL_VIDEO_GEN_SLOTS.filter(s => s.id === 'start_frame' || s.id === 'end_frame');
// Element slot (shown when model supports Kling 3.0 Element Reference)
const ELEMENT_SLOTS = ALL_VIDEO_GEN_SLOTS.filter(s => s.id === 'element_image');
// Reference slots — shown when the selected model supports Seedance-Omni-style
// multi-ref inputs (@Image1..N, @Audio1..N, @Video1..N tokens). Without these
// the slots are invisible and any template edges targeting them have nowhere
// to land — which is why Seedance-Omni templates looked disconnected.
const REF_IMAGE_SLOTS = ALL_VIDEO_GEN_SLOTS.filter(s => s.id === 'reference_image');
const REF_AUDIO_SLOTS = ALL_VIDEO_GEN_SLOTS.filter(s => s.id === 'reference_audio');
const REF_VIDEO_SLOTS = ALL_VIDEO_GEN_SLOTS.filter(s => s.id === 'reference_video');

// ---------------------------------------------------------------------------
// Inline video player: full-bleed, play overlay, no native controls.
// Memoized + preload="metadata" so multiple nodes on the canvas don't all buffer
// in parallel (which causes decoder/network contention and visible stutter).
// ---------------------------------------------------------------------------
const InlineVideoPlayer = memo(function InlineVideoPlayer({ url }: { url: string }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);

  const togglePlay = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      video.play().catch(() => {});
    } else {
      video.pause();
    }
  }, []);

  return (
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
    <div
      className="relative cursor-pointer nowheel group -mx-3 -mb-2.5 -mt-2"
      onClick={togglePlay}
    >
      <video
        ref={videoRef}
        src={url}
        playsInline
        preload="metadata"
        loop
        className="w-full rounded-sm"
        onEnded={() => setIsPlaying(false)}
        onPause={() => setIsPlaying(false)}
        onPlay={() => setIsPlaying(true)}
      />
      {/* Play overlay — centered triangle, fades on play */}
      {!isPlaying && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/10 transition-opacity">
          <div className="w-10 h-10 rounded-full bg-black/60 shadow-lg flex items-center justify-center">
            <Play className="h-4 w-4 text-white ml-0.5 fill-current" />
          </div>
        </div>
      )}
      {/* Download button — top-right, fades in on hover */}
      <a
        href={url}
        download
        target="_blank"
        rel="noopener noreferrer"
        onClick={(e) => e.stopPropagation()}
        className="absolute top-2 right-2 w-7 h-7 rounded-md bg-black/60 backdrop-blur-sm flex items-center justify-center text-white/80 hover:text-white hover:bg-black/80 transition-all opacity-0 group-hover:opacity-100"
        title="Download video"
      >
        <Download className="h-3.5 w-3.5" />
      </a>
    </div>
  );
});

export function VideoGenerationNode({ id, data, selected }: NodeProps<Node<WorkflowNodeData>>) {
  const config = data.config as VideoGenerationNodeConfig;
  const executeSingleNode = useWorkflowStore((s) => s.executeSingleNode);
  const executeFromNode = useWorkflowStore((s) => s.executeFromNode);
  const updateNodeConfig = useWorkflowStore((s) => s.updateNodeConfig);

  // Execution state — drives the two-state rendering
  const nodeState = useWorkflowStore((s) => s.execution?.nodeStates?.[id]);
  const nodeStatus = nodeState?.status;
  const isRunning = nodeStatus === 'running' || nodeStatus === 'polling';
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const output = nodeState?.output as Record<string, any> | undefined;
  const hasVideo = nodeStatus === 'completed' && !!output?.url;

  const selectedModel = VIDEO_MODELS.find((m) => m.value === config.model);
  const modelLabel = selectedModel?.label || config.model;
  const subtitle = `${config.duration}s · ${config.aspectRatio}`;

  // Show start/end frame slots when model supports image input
  const supportsFrames = selectedModel?.supportsImageInput || selectedModel?.type === 'image_to_video';
  const showElementSlot = !!selectedModel?.supportsElements;
  // Seedance-Omni-style multi-ref inputs — only render when the model declares
  // capacity. Without these the slots are invisible and template edges that
  // target them have nowhere to land.
  const showRefImage = (selectedModel?.maxRefImages ?? 0) > 0;
  const showRefAudio = (selectedModel?.maxRefAudio ?? 0) > 0;
  const showRefVideo = (selectedModel?.maxRefVideos ?? 0) > 0;
  const inputSlots = [
    ...BASE_SLOTS,
    ...(supportsFrames ? FRAME_SLOTS : []),
    ...(showElementSlot ? ELEMENT_SLOTS : []),
    ...(showRefImage ? REF_IMAGE_SLOTS : []),
    ...(showRefAudio ? REF_AUDIO_SLOTS : []),
    ...(showRefVideo ? REF_VIDEO_SLOTS : []),
  ];

  const handleModelChange = useCallback((value: string) => {
    updateNodeConfig(id, { model: value });
  }, [id, updateNodeConfig]);

  // ---------------------------------------------------------------------------
  // Two-state rendering:
  //   State A (before gen): input slots + model chip + Run
  //   State B (after gen):  full-bleed video via content + model chip + Run (slots hidden)
  //
  // Video uses `content` prop with negative margins to counteract the content
  // wrapper's padding (px-3 pb-2.5 pt-2), giving full-bleed appearance while
  // staying inside the normal content flow (avoids h-full stretching issues).
  // ---------------------------------------------------------------------------

  const inlineContent = hasVideo ? (
    <InlineVideoPlayer url={output!.url as string} />
  ) : isRunning ? (
    <div className="h-[100px] rounded-lg bg-[#222] border border-white/[0.08] flex flex-col items-center justify-center gap-2">
      <Loader2 className="h-5 w-5 animate-spin text-[#666]" />
      <span className="text-[11px] text-[#666] font-medium tracking-[-0.01em]">Generating video…</span>
    </div>
  ) : undefined;

  return (
    <BaseNode
      type="video_generation"
      selected={!!selected}
      label={data.label}
      subtitle={subtitle}
      icon={<Clapperboard className="h-5 w-5" />}
      hasTarget={true}
      hasSource={true}
      isConfigured={!!config.prompt || config.promptFromInput}
      nodeId={id}
      inputSlots={inputSlots}
      hideSlotLabels={hasVideo || isRunning}
      content={inlineContent}
      defaultWidth={420}
      resizable={false}
      autoHeight
      onPlay={() => executeSingleNode(id)}
      onRunDownstream={() => executeFromNode(id)}
      isRunning={isRunning}
      outputBadges={<NodeOutputBadges nodeId={id} />}
      modelSelector={
        <ModelChip
          value={config.model}
          onChange={handleModelChange}
          options={VIDEO_MODEL_OPTIONS}
          displayLabel={modelLabel}
        />
      }
    />
  );
}
