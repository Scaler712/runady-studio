import { RunnerNode } from './runner-node';
import { MediaNode } from './media-node';
import { LLMNode } from './llm-node';
import { ImageGenerationNode } from './image-generation-node';
import { VideoGenerationNode } from './video-generation-node';
import { AudioGenerationNode } from './audio-generation-node';
import { LipsyncNode } from './lipsync-node';
import { FaceSwapNode } from './face-swap-node';
import { ExportNode } from './export-node';
import { ScriptGeneratorNode } from './script-generator-node';
import { InfluencerNode } from './influencer-node';
import { PanelNode } from './panel-node';
import { UpscalerNode } from './upscaler-node';
import { SmartAdsGeneratorNode } from './smart-ads-generator-node';
import { CloneVideoNode } from './clone-video-node';
import { RemakeVideoNode } from './remake-video-node';
import { InfluencerSwapNode } from './influencer-swap-node';
import { ContentReferenceNode } from './content-reference-node';
import { YouTubeScraperNode } from './youtube-scraper-node';
import { TikTokScraperNode } from './tiktok-scraper-node';
import { InstagramScraperNode } from './instagram-scraper-node';
import { WebScraperNode } from './web-scraper-node';
import { TextNoteNode } from './text-note-node';
import { ChatNode } from './chat-node';
import { FileNode } from './file-node';
import { LoopNode } from './loop-node';
import { AgentNode } from './agent-node';
import { VideoExtendNode } from './video-extend-node';
import { MirageNode } from './mirage-node';
import { TextSplitterNode } from './text-splitter-node';
import { ConditionalNode } from './conditional-node';
import { DelayNode } from './delay-node';
import { WebhookNode } from './webhook-node';
import { ApprovalGateNode } from './approval-gate-node';
import { UgcGeneratorNode } from './ugc-generator-node';
import { AssemblyNode } from './assembly-node';
import { AudioVideoMergeNode } from './audio-video-merge-node';
import { PopupInjectorNode } from './popup-injector-node';
import { OverlayVideoNode } from './overlay-video-node';
import { BgRemovalNode } from './bg-removal-node';
import { MusicGenerationNode } from './music-generation-node';
import { VoiceIsolateNode } from './voice-isolate-node';
import { VoiceCloneNode } from './voice-clone-node';
import { ColorGradeNode } from './color-grade-node';
import { ImageDeconstructionNode } from './image-deconstruction-node';

export const nodeTypes = {
  runner: RunnerNode,
  media: MediaNode,
  llm: LLMNode,
  image_generation: ImageGenerationNode,
  video_generation: VideoGenerationNode,
  audio_generation: AudioGenerationNode,
  lipsync: LipsyncNode,
  face_swap: FaceSwapNode,
  export: ExportNode,
  script_generator: ScriptGeneratorNode,
  influencer: InfluencerNode,
  panel: PanelNode,
  upscaler: UpscalerNode,
  smart_ads_generator: SmartAdsGeneratorNode,
  video_clone: CloneVideoNode,
  video_remake: RemakeVideoNode,
  influencer_swap: InfluencerSwapNode,
  content_reference: ContentReferenceNode,
  youtube_scraper: YouTubeScraperNode,
  tiktok_scraper: TikTokScraperNode,
  instagram_scraper: InstagramScraperNode,
  web_scraper: WebScraperNode,
  text_note: TextNoteNode,
  chat: ChatNode,
  file: FileNode,
  loop: LoopNode,
  agent: AgentNode,
  video_extend: VideoExtendNode,
  mirage: MirageNode,
  text_splitter: TextSplitterNode,
  conditional: ConditionalNode,
  delay: DelayNode,
  webhook: WebhookNode,
  approval_gate: ApprovalGateNode,
  ugc_generator: UgcGeneratorNode,
  assembly: AssemblyNode,
  audio_video_merge: AudioVideoMergeNode,
  popup_injector: PopupInjectorNode,
  overlay_video: OverlayVideoNode,
  bg_removal: BgRemovalNode,
  music_generation: MusicGenerationNode,
  voice_isolate: VoiceIsolateNode,
  voice_clone: VoiceCloneNode,
  color_grade: ColorGradeNode,
  image_deconstruction: ImageDeconstructionNode,
};
