'use client';

import React, { Suspense, type ComponentType } from 'react';
import { Trash2 } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { useWorkflowStore } from '@/lib/workflows/store';
import type { WorkflowNodeType } from '@/lib/workflows/types';
import { NODE_CATALOG, NODE_TYPE_CATEGORY, CATEGORY_COLORS } from '@/lib/workflows/constants';
import { NodeOutputPreview } from './node-output-preview';
import { RetryConfigSection } from './configs/retry-config-section';

// Lazy-load all config components — only 1 is shown at a time
const RunnerConfig = React.lazy(() => import('./configs/runner-config').then(m => ({ default: m.RunnerConfig })));
const MediaConfig = React.lazy(() => import('./configs/media-config').then(m => ({ default: m.MediaConfig })));
const LLMConfig = React.lazy(() => import('./configs/llm-config').then(m => ({ default: m.LLMConfig })));
const ImageGenerationConfig = React.lazy(() => import('./configs/image-generation-config').then(m => ({ default: m.ImageGenerationConfig })));
const VideoGenerationConfig = React.lazy(() => import('./configs/video-generation-config').then(m => ({ default: m.VideoGenerationConfig })));
const AudioGenerationConfig = React.lazy(() => import('./configs/audio-generation-config').then(m => ({ default: m.AudioGenerationConfig })));
const LipsyncConfig = React.lazy(() => import('./configs/lipsync-config').then(m => ({ default: m.LipsyncConfig })));
const FaceSwapConfig = React.lazy(() => import('./configs/face-swap-config').then(m => ({ default: m.FaceSwapConfig })));
const ExportConfig = React.lazy(() => import('./configs/export-config').then(m => ({ default: m.ExportConfig })));
const ScriptGeneratorConfig = React.lazy(() => import('./configs/script-generator-config').then(m => ({ default: m.ScriptGeneratorConfig })));
const InfluencerConfig = React.lazy(() => import('./configs/influencer-config').then(m => ({ default: m.InfluencerConfig })));
const PanelConfig = React.lazy(() => import('./configs/panel-config').then(m => ({ default: m.PanelConfig })));
const UpscalerConfig = React.lazy(() => import('./configs/upscaler-config').then(m => ({ default: m.UpscalerConfig })));
const SmartAdsGeneratorConfig = React.lazy(() => import('./configs/smart-ads-generator-config').then(m => ({ default: m.SmartAdsGeneratorConfig })));
const CloneVideoConfig = React.lazy(() => import('./configs/clone-video-config').then(m => ({ default: m.CloneVideoConfig })));
const RemakeVideoConfig = React.lazy(() => import('./configs/remake-video-config').then(m => ({ default: m.RemakeVideoConfig })));
const InfluencerSwapConfig = React.lazy(() => import('./configs/influencer-swap-config').then(m => ({ default: m.InfluencerSwapConfig })));
const ContentReferenceConfig = React.lazy(() => import('./configs/content-reference-config').then(m => ({ default: m.ContentReferenceConfig })));
const YouTubeScraperConfig = React.lazy(() => import('./configs/youtube-scraper-config').then(m => ({ default: m.YouTubeScraperConfig })));
const TikTokScraperConfig = React.lazy(() => import('./configs/tiktok-scraper-config').then(m => ({ default: m.TikTokScraperConfig })));
const InstagramScraperConfig = React.lazy(() => import('./configs/instagram-scraper-config').then(m => ({ default: m.InstagramScraperConfig })));
const WebScraperConfig = React.lazy(() => import('./configs/web-scraper-config').then(m => ({ default: m.WebScraperConfig })));
const TextNoteConfig = React.lazy(() => import('./configs/text-note-config').then(m => ({ default: m.TextNoteConfig })));
const ChatConfig = React.lazy(() => import('./configs/chat-config').then(m => ({ default: m.ChatConfig })));
const FileConfig = React.lazy(() => import('./configs/file-config').then(m => ({ default: m.FileConfig })));
const LoopConfig = React.lazy(() => import('./configs/loop-config').then(m => ({ default: m.LoopConfig })));
const AgentConfig = React.lazy(() => import('./configs/agent-config').then(m => ({ default: m.AgentConfig })));
const VideoExtendConfig = React.lazy(() => import('./configs/video-extend-config').then(m => ({ default: m.VideoExtendConfig })));
const MirageConfig = React.lazy(() => import('./configs/mirage-config').then(m => ({ default: m.MirageConfig })));
const TextSplitterConfig = React.lazy(() => import('./configs/text-splitter-config').then(m => ({ default: m.TextSplitterConfig })));
const ConditionalConfig = React.lazy(() => import('./configs/conditional-config').then(m => ({ default: m.ConditionalConfig })));
const DelayConfig = React.lazy(() => import('./configs/delay-config').then(m => ({ default: m.DelayConfig })));
const WebhookConfig = React.lazy(() => import('./configs/webhook-config').then(m => ({ default: m.WebhookConfig })));
const ApprovalGateConfig = React.lazy(() => import('./configs/approval-gate-config').then(m => ({ default: m.ApprovalGateConfig })));
const UgcGeneratorConfig = React.lazy(() => import('./configs/ugc-generator-config').then(m => ({ default: m.UgcGeneratorConfig })));
const AssemblyConfig = React.lazy(() => import('./configs/assembly-config').then(m => ({ default: m.AssemblyConfig })));
const AudioVideoMergeConfig = React.lazy(() => import('./configs/audio-video-merge-config').then(m => ({ default: m.AudioVideoMergeConfig })));
const PopupInjectorConfig = React.lazy(() => import('./configs/popup-injector-config').then(m => ({ default: m.PopupInjectorConfig })));
const OverlayVideoConfig = React.lazy(() => import('./configs/overlay-video-config').then(m => ({ default: m.OverlayVideoConfig })));
const BgRemovalConfig = React.lazy(() => import('./configs/bg-removal-config').then(m => ({ default: m.BgRemovalConfig })));
const MusicGenerationConfig = React.lazy(() => import('./configs/music-generation-config').then(m => ({ default: m.MusicGenerationConfig })));
const VoiceIsolateConfig = React.lazy(() => import('./configs/voice-isolate-config').then(m => ({ default: m.VoiceIsolateConfig })));
const VoiceCloneConfig = React.lazy(() => import('./configs/voice-clone-config').then(m => ({ default: m.VoiceCloneConfig })));
const ColorGradeConfig = React.lazy(() => import('./configs/color-grade-config').then(m => ({ default: m.ColorGradeConfig })));
const ImageDeconstructionConfig = React.lazy(() => import('./configs/image-deconstruction-config').then(m => ({ default: m.ImageDeconstructionConfig })));

const CONFIG_FORMS: Record<WorkflowNodeType, ComponentType<{ nodeId: string }>> = {
  runner: RunnerConfig,
  media: MediaConfig,
  llm: LLMConfig,
  image_generation: ImageGenerationConfig,
  video_generation: VideoGenerationConfig,
  audio_generation: AudioGenerationConfig,
  lipsync: LipsyncConfig,
  face_swap: FaceSwapConfig,
  export: ExportConfig,
  script_generator: ScriptGeneratorConfig,
  influencer: InfluencerConfig,
  panel: PanelConfig,
  upscaler: UpscalerConfig,
  smart_ads_generator: SmartAdsGeneratorConfig,
  video_clone: CloneVideoConfig,
  video_remake: RemakeVideoConfig,
  influencer_swap: InfluencerSwapConfig,
  content_reference: ContentReferenceConfig,
  youtube_scraper: YouTubeScraperConfig,
  tiktok_scraper: TikTokScraperConfig,
  instagram_scraper: InstagramScraperConfig,
  web_scraper: WebScraperConfig,
  text_note: TextNoteConfig,
  chat: ChatConfig,
  file: FileConfig,
  loop: LoopConfig,
  agent: AgentConfig,
  video_extend: VideoExtendConfig,
  mirage: MirageConfig,
  text_splitter: TextSplitterConfig,
  conditional: ConditionalConfig,
  delay: DelayConfig,
  webhook: WebhookConfig,
  approval_gate: ApprovalGateConfig,
  ugc_generator: UgcGeneratorConfig,
  assembly: AssemblyConfig,
  audio_video_merge: AudioVideoMergeConfig,
  popup_injector: PopupInjectorConfig,
  overlay_video: OverlayVideoConfig,
  bg_removal: BgRemovalConfig,
  music_generation: MusicGenerationConfig,
  voice_isolate: VoiceIsolateConfig,
  voice_clone: VoiceCloneConfig,
  color_grade: ColorGradeConfig,
  image_deconstruction: ImageDeconstructionConfig,
};

// Category display names
const CATEGORY_LABELS: Record<string, string> = {
  control: 'Control',
  input: 'Input',
  scraping: 'Scraping',
  generation: 'Generation',
  processing: 'Processing',
  output: 'Output',
};

function ConfigSkeleton() {
  return (
    <div className="space-y-3 animate-pulse">
      <div className="h-4 bg-[#2a2a2a] rounded w-1/3" />
      <div className="h-9 bg-[#2a2a2a] rounded-lg" />
      <div className="h-4 bg-[#2a2a2a] rounded w-1/2" />
      <div className="h-9 bg-[#2a2a2a] rounded-lg" />
    </div>
  );
}

export function NodeConfigPanel() {
  const { selectedNodeId, nodes } = useWorkflowStore(useShallow((s) => ({
    selectedNodeId: s.selectedNodeId,
    nodes: s.nodes,
  })));
  const selectNode = useWorkflowStore((s) => s.selectNode);
  const deleteNode = useWorkflowStore((s) => s.deleteNode);
  const updateNodeLabel = useWorkflowStore((s) => s.updateNodeLabel);
  const node = nodes.find((n) => n.id === selectedNodeId);

  if (!node) return null;

  const ConfigForm = CONFIG_FORMS[node.data.type as WorkflowNodeType] as ComponentType<{ nodeId: string }> | undefined;
  const catalogEntry = NODE_CATALOG.find((e) => e.type === node.data.type);
  const category = NODE_TYPE_CATEGORY[node.data.type] || 'control';
  const colors = CATEGORY_COLORS[category];
  const iconName = catalogEntry?.icon || 'MessageSquare';
  const categoryLabel = CATEGORY_LABELS[category] || 'Node';

  // Model name for breadcrumb (from config if available)
  const modelLabel = (node.data.config as unknown as Record<string, string>)?.model || node.data.label;

  return (
    <div
      className="absolute right-5 top-16 w-[340px] max-h-[75vh] z-50 flex flex-col workflow-config-panel bg-[#212126] rounded-2xl overflow-hidden shadow-2xl"
    >
      {/* Header: SETTINGS — MODEL NAME */}
      <div className="px-4 pt-3 pb-2">
        <span className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#555]">
          Settings — {modelLabel.toUpperCase()}
        </span>
      </div>

      {/* Scrollable config form */}
      <div className="flex-1 overflow-y-auto min-h-0">
        <div className="px-4 pb-3 space-y-3">
          {ConfigForm ? (
            <Suspense fallback={<ConfigSkeleton />}>
              <ConfigForm nodeId={node.id} />
            </Suspense>
          ) : (
            <div className="text-center py-8 text-sm text-[#555]">
              <p className="font-medium text-[#777] mb-1">No configuration</p>
              <p>Node type: {node.data.type}</p>
            </div>
          )}
          {!['text_note', 'panel', 'runner'].includes(node.data.type) && (
            <RetryConfigSection nodeId={node.id} />
          )}
          <NodeOutputPreview nodeId={node.id} />
        </div>
      </div>

      {/* Footer — delete */}
      <div className="px-4 py-2 border-t border-[#1a1a1a]">
        <button
          onClick={() => {
            deleteNode(node.id);
            selectNode(null);
          }}
          className="flex items-center gap-1.5 text-[11px] text-[#444] hover:text-red-400 transition-colors w-full justify-center py-1"
        >
          <Trash2 className="h-3 w-3" />
          <span>Delete</span>
        </button>
      </div>
    </div>
  );
}
