import type { NodeDataType } from './types';
import type {
  WorkflowNodeType,
  NodeCatalogEntry,
  RunnerNodeConfig,
  MediaNodeConfig,
  LLMNodeConfig,
  ImageGenerationNodeConfig,
  VideoGenerationNodeConfig,
  AudioGenerationNodeConfig,
  LipsyncNodeConfig,
  FaceSwapNodeConfig,
  ExportNodeConfig,
  ScriptGeneratorNodeConfig,
  InfluencerNodeConfig,
  PanelNodeConfig,
  PanelColor,
  UpscalerNodeConfig,
  SmartAdsGeneratorNodeConfig,
  CloneVideoNodeConfig,
  RemakeVideoNodeConfig,
  InfluencerSwapNodeConfig,
  ContentReferenceNodeConfig,
  YouTubeScraperNodeConfig,
  TikTokScraperNodeConfig,
  InstagramScraperNodeConfig,
  WebScraperNodeConfig,
  TextNoteNodeConfig,
  TextNoteColor,
  ChatNodeConfig,
  FileNodeConfig,
  LoopNodeConfig,
  AgentNodeConfig,
  VideoExtendNodeConfig,
  MirageNodeConfig,
  TextSplitterNodeConfig,
  ConditionalNodeConfig,
  DelayNodeConfig,
  WebhookNodeConfig,
  ApprovalGateNodeConfig,
  UgcGeneratorNodeConfig,
  AssemblyNodeConfig,
  AudioVideoMergeNodeConfig,
  PopupInjectorNodeConfig,
  OverlayVideoNodeConfig,
  BgRemovalNodeConfig,
  MusicGenerationNodeConfig,
  VoiceIsolateNodeConfig,
  VoiceCloneNodeConfig,
  ColorGradeNodeConfig,
  ImageDeconstructionNodeConfig,
} from './types';

// ---------------------------------------------------------------------------
// Data-Type Colors — used for handle borders and edge strokes
// ---------------------------------------------------------------------------

export const DATA_TYPE_COLORS: Record<NodeDataType, string> = {
  text:  '#eab308',   // yellow
  image: '#22c55e',   // green
  video: '#3b82f6',   // blue
  audio: '#a855f7',   // purple
  any:   '#888888',   // gray
};

// ---------------------------------------------------------------------------
// Node Colors — category-based color system (2025 premium design)
// ---------------------------------------------------------------------------

export type NodeCategory = 'control' | 'input' | 'scraping' | 'generation' | 'processing' | 'output';

interface CategoryColorScheme {
  iconBg: string;      // e.g., 'bg-violet-500/10'
  iconText: string;    // e.g., 'text-violet-600'
  accentDot: string;   // e.g., 'bg-violet-500'
  badgeBg: string;     // e.g., 'bg-violet-50'
  badgeText: string;   // e.g., 'text-violet-700'
}

export const CATEGORY_COLORS: Record<NodeCategory, CategoryColorScheme> = {
  control: {
    iconBg: 'bg-slate-500/10',
    iconText: 'text-slate-600',
    accentDot: 'bg-slate-500',
    badgeBg: 'bg-slate-50',
    badgeText: 'text-slate-700'
  },
  input: {
    iconBg: 'bg-blue-500/10',
    iconText: 'text-blue-600',
    accentDot: 'bg-blue-500',
    badgeBg: 'bg-blue-50',
    badgeText: 'text-blue-700'
  },
  scraping: {
    iconBg: 'bg-cyan-500/10',
    iconText: 'text-cyan-600',
    accentDot: 'bg-cyan-500',
    badgeBg: 'bg-cyan-50',
    badgeText: 'text-cyan-700'
  },
  generation: {
    iconBg: 'bg-violet-500/10',
    iconText: 'text-violet-600',
    accentDot: 'bg-violet-500',
    badgeBg: 'bg-violet-50',
    badgeText: 'text-violet-700'
  },
  processing: {
    iconBg: 'bg-amber-500/10',
    iconText: 'text-amber-600',
    accentDot: 'bg-amber-500',
    badgeBg: 'bg-amber-50',
    badgeText: 'text-amber-700'
  },
  output: {
    iconBg: 'bg-emerald-500/10',
    iconText: 'text-emerald-600',
    accentDot: 'bg-emerald-500',
    badgeBg: 'bg-emerald-50',
    badgeText: 'text-emerald-700'
  },
};

// Map each node type to its category for color lookup
export const NODE_TYPE_CATEGORY: Record<WorkflowNodeType, NodeCategory> = {
  runner: 'control',
  chat: 'control',
  panel: 'control',
  media: 'input',
  influencer: 'input',
  content_reference: 'scraping',
  youtube_scraper: 'scraping',
  tiktok_scraper: 'scraping',
  instagram_scraper: 'scraping',
  web_scraper: 'scraping',
  text_note: 'input',
  file: 'input',
  llm: 'generation',
  image_generation: 'generation',
  video_generation: 'generation',
  audio_generation: 'generation',
  script_generator: 'generation',
  smart_ads_generator: 'generation',
  video_remake: 'generation',
  influencer_swap: 'generation',
  lipsync: 'processing',
  face_swap: 'processing',
  upscaler: 'processing',
  video_clone: 'generation',
  assembly: 'processing',
  audio_video_merge: 'processing',
  popup_injector: 'processing',
  overlay_video: 'processing',
  bg_removal: 'processing',
  music_generation: 'generation',
  voice_isolate: 'processing',
  voice_clone: 'processing',
  color_grade: 'processing',
  video_extend: 'processing',
  mirage: 'processing',
  text_splitter: 'processing',
  export: 'output',
  loop: 'control',
  agent: 'generation',
  conditional: 'control',
  delay: 'control',
  webhook: 'output',
  approval_gate: 'control',
  ugc_generator: 'generation',
  image_deconstruction: 'generation',
};

interface NodeColorScheme {
  bg: string;
  border: string;
  borderSelected: string;
  icon: string;
  handle: string;
  edge: string;
  badgeBg: string;
  badgeText: string;
  headerStrip: string;
  iconBg: string;
}

// Keep NODE_COLORS for backward compat — derived from category
export const NODE_COLORS: Record<WorkflowNodeType, NodeColorScheme> = Object.fromEntries(
  (Object.keys(NODE_TYPE_CATEGORY) as WorkflowNodeType[]).map((type) => {
    const cat = NODE_TYPE_CATEGORY[type];
    const c = CATEGORY_COLORS[cat];

    // Special case for panel and text_note — keep their custom backgrounds
    const bg = type === 'panel' ? 'bg-blue-950/30' : type === 'text_note' ? 'bg-[#191919]/70' : 'bg-[#191919]/70';
    const border = type === 'text_note' ? 'border border-yellow-800/20' : 'border border-white/[0.08]';

    return [type, {
      bg,
      border,
      borderSelected: 'border-[#C15F3C]',
      icon: c.iconText,
      handle: '!bg-[#9CA3AF]',
      edge: '#d1d5db',
      badgeBg: c.badgeBg,
      badgeText: c.badgeText,
      headerStrip: c.accentDot,
      iconBg: c.iconBg,
    }];
  }),
) as Record<WorkflowNodeType, NodeColorScheme>;

// Panel color options for user selection
export const PANEL_COLORS: Record<PanelColor, { bg: string; border: string; borderSelected: string }> = {
  blue: { bg: 'bg-blue-950/20', border: 'border border-blue-800/30', borderSelected: 'border-solid border-blue-500' },
  purple: { bg: 'bg-purple-950/20', border: 'border border-purple-800/30', borderSelected: 'border-solid border-purple-500' },
  green: { bg: 'bg-green-950/20', border: 'border border-green-800/30', borderSelected: 'border-solid border-green-500' },
  orange: { bg: 'bg-orange-950/20', border: 'border border-orange-800/30', borderSelected: 'border-solid border-orange-500' },
  gray: { bg: 'bg-gray-900/30', border: 'border border-gray-700/30', borderSelected: 'border-solid border-gray-500' },
};

// Text Note color options for user selection
export const NOTE_COLORS: Record<TextNoteColor, { bg: string; border: string; headerStrip: string; text: string }> = {
  yellow: { bg: 'bg-yellow-950/15', border: 'border border-yellow-800/20', headerStrip: 'bg-yellow-500', text: 'text-yellow-100' },
  blue: { bg: 'bg-blue-950/15', border: 'border border-blue-800/20', headerStrip: 'bg-blue-500', text: 'text-blue-100' },
  green: { bg: 'bg-green-950/15', border: 'border border-green-800/20', headerStrip: 'bg-green-500', text: 'text-green-100' },
  pink: { bg: 'bg-pink-950/15', border: 'border border-pink-800/20', headerStrip: 'bg-pink-500', text: 'text-pink-100' },
  gray: { bg: 'bg-[#191919]/70', border: 'border border-white/[0.08]', headerStrip: 'bg-gray-500', text: 'text-gray-200' },
};

// ---------------------------------------------------------------------------
// Default Configs
// ---------------------------------------------------------------------------

const DEFAULT_RUNNER: RunnerNodeConfig = {
  mode: 'manual',
  maxIterations: 1,
  delayBetweenRuns: 5,
  retryOnFailure: false,
  maxRetries: 3,
  timeout: 300,
};

const DEFAULT_MEDIA: MediaNodeConfig = {
  mediaItems: [],
  selectionMode: 'round_robin',
  currentIndex: 0,
};

const DEFAULT_LLM: LLMNodeConfig = {
  provider: 'anthropic',
  model: 'claude-sonnet-4-6',
  systemPrompt: '',
  userPrompt: '',
  temperature: 0.7,
  maxTokens: 1000,
  promptFromInput: false,
  imageFromInput: false,
};

const DEFAULT_IMAGE_GEN: ImageGenerationNodeConfig = {
  model: 'nano-banana-2',
  prompt: '',
  aspectRatio: '9:16',
  resolution: '4K',
  outputFormat: 'png',
  editMode: false,
  imageUrls: [],
  numImages: 1,
  promptFromInput: false,
  imageFromInput: false,
};

const DEFAULT_VIDEO_GEN: VideoGenerationNodeConfig = {
  model: 'veo-3',
  prompt: '',
  duration: 8,
  aspectRatio: '16:9',
  sourceType: 'text_to_video',
  generateAudio: true,
  promptFromInput: false,
};

const DEFAULT_AUDIO_GEN: AudioGenerationNodeConfig = {
  provider: 'elevenlabs',
  voiceId: '21m00Tcm4TlvDq8ikWAM', // Rachel (ElevenLabs default)
  voiceName: 'Rachel',
  textSource: 'input',
  textTemplate: '',
  stability: 0.5,
  similarityBoost: 0.75,
  textFromInput: false,
};

const DEFAULT_LIPSYNC: LipsyncNodeConfig = {
  model: 'sync-lipsync-2',
  resolution: '720p',
  syncMode: 'cut_off',
};

const DEFAULT_VIDEO_EXTEND: VideoExtendNodeConfig = {
  method: 'seedance-r2v',
  prompt: 'Continue the scene naturally, maintaining the same style and motion.',
  duration: '7s',
  resolution: '720p',
  aspectRatio: 'auto',
  generateAudio: true,
  seedanceModel: 'seedance-2-fast',
  carryAudio: true,
};

const DEFAULT_FACE_SWAP: FaceSwapNodeConfig = {
  sourceType: 'upstream',
  sourceFaceUrl: '',
  targetType: 'image',
  enhanceFace: true,
  similarity: 0.8,
};

const DEFAULT_EXPORT: ExportNodeConfig = {
  destination: 'library',
  format: 'mp4',
  quality: 'high',
  fileNameTemplate: 'workflow-{{date}}-{{index}}',
};

const DEFAULT_SCRIPT_GENERATOR: ScriptGeneratorNodeConfig = {
  productDescription: '',
  targetAudience: '',
  hookTypes: ['pain', 'benefit', 'fomo'],
  hooksPerType: 5,
  textFromInput: false,
};

const DEFAULT_INFLUENCER: InfluencerNodeConfig = {
  mode: 'selector',
  characterId: '',
  characterName: '',
  prompt: '',
  aspectRatio: '9:16',
  resolution: '2K',
  includePromptDetails: true,
  promptFromInput: false,
};

const DEFAULT_PANEL: PanelNodeConfig = {
  name: 'New Panel',
  color: 'blue',
  isCollapsed: false,
};

const DEFAULT_UPSCALER: UpscalerNodeConfig = {
  engine: 'fal-esrgan',
  scale: 2,
  model: 'real-esrgan',
  denoise: 0,
  faceEnhance: false,
  targetResolution: '4k',
  outputFormat: 'png',
};

const DEFAULT_SMART_ADS_GENERATOR: SmartAdsGeneratorNodeConfig = {
  sourceMode: 'url',
  productUrl: '',
  industry: '',
  productDescription: '',
  targetAudience: '',
  brandVoice: '',
  angleIds: [],
  styleIds: [],
  variationCount: 3,
  useCustomText: false,
  customHeadlines: [],
  customSubheadlines: [],
  customCtas: [],
  useCustomStyle: false,
  customStyleDescription: '',
  aspectRatio: '1:1',
  resolution: '2K',
  referenceImageUrls: [],
  autoExportToLibrary: true,
  campaignId: null,
};

const DEFAULT_CLONE_VIDEO: CloneVideoNodeConfig = {
  sourceVideoUrl: '',
  characterOrientation: 'image',
  prompt: 'Replace the character with avatar from second image. Keep same pose, framing.',
  keepOriginalSound: true,
  videoFromInput: true,
  avatarImages: [],
  avatarName: '',
  avatarFromInput: false,
  profiles: [],
  scrapedVideos: [],
  uploadedVideos: [],
};

const DEFAULT_REMAKE_VIDEO: RemakeVideoNodeConfig = {
  sourceVideoUrl: '',
  model: 'veo-3-fast',
  duration: 8,
  aspectRatio: '9:16',
  videoFromInput: true,
  avatarDescription: '',
};

const DEFAULT_INFLUENCER_SWAP: InfluencerSwapNodeConfig = {
  profiles: [],
  scrapedImages: [],
  manualReferenceImages: [],
  generationModel: 'z-image-turbo',
  aspectRatio: '9:16',
  resolution: '2K',
  outputFormat: 'png',
  autoExportToLibrary: true,
  autoUpscale: false,
  upscaleResolution: '4k',
  autoMode: false,
  autoSelectCount: 1,
};

const DEFAULT_CONTENT_REFERENCE: ContentReferenceNodeConfig = {
  url: '',
  platform: 'auto',
  extractKeyFrames: false,
  summarize: false,
};

const DEFAULT_YOUTUBE_SCRAPER: YouTubeScraperNodeConfig = {
  url: '',
  transcribe: true,
  summarize: false,
  extractKeyFrames: false,
};

const DEFAULT_TIKTOK_SCRAPER: TikTokScraperNodeConfig = {
  url: '',
  transcribe: true,
  summarize: false,
};

const DEFAULT_INSTAGRAM_SCRAPER: InstagramScraperNodeConfig = {
  url: '',
  contentType: 'auto',
  transcribe: true,
  summarize: false,
};

const DEFAULT_WEB_SCRAPER: WebScraperNodeConfig = {
  url: '',
  extractionMode: 'full_text',
  summarize: false,
};

const DEFAULT_TEXT_NOTE: TextNoteNodeConfig = {
  content: '',
  fontSize: 'sm',
  color: 'yellow',
};

const DEFAULT_FILE: FileNodeConfig = {
  fileName: '',
  fileType: 'auto',
  fileUrl: '',
  fileSize: 0,
  extractedText: '',
  isExtracting: false,
};

const DEFAULT_CHAT: ChatNodeConfig = {
  provider: 'anthropic',
  model: 'claude-sonnet-4-6',
  systemPrompt: 'You are a helpful creative assistant. Use the connected flow data as context to help brainstorm ideas, write scripts, and provide feedback.',
  messages: [],
};

const DEFAULT_LOOP: LoopNodeConfig = {
  mode: 'count',
  sourceField: '',
  iterations: 3,
  maxConcurrent: 1,
};

const DEFAULT_AGENT: AgentNodeConfig = {
  provider: 'anthropic',
  model: 'claude-sonnet-4-6',
  temperature: 0.7,
  maxTokens: 4096,
  goal: '',
  mode: 'script_writer',
  maxIterations: 5,
  goalFromInput: false,
};


const DEFAULT_MIRAGE: MirageNodeConfig = {
  mode: 'captions',
  templateId: '',
  templateName: '',
  model: 'mirage-video-1-latest',
  creatorName: '',
  resolution: '4k',
};

const DEFAULT_TEXT_SPLITTER: TextSplitterNodeConfig = {
  instruction: '',
  splitCount: 3,
  provider: 'anthropic',
  model: 'claude-sonnet-4-6',
};

const DEFAULT_CONDITIONAL: ConditionalNodeConfig = {
  expression: '',
  mode: 'expression',
  field: '',
  compareValue: '',
};

const DEFAULT_DELAY: DelayNodeConfig = {
  duration: 5,
  unit: 'seconds',
};

const DEFAULT_WEBHOOK: WebhookNodeConfig = {
  url: '',
  method: 'POST',
  headers: {},
  bodyTemplate: '{}',
  timeout: 30,
};

const DEFAULT_APPROVAL_GATE: ApprovalGateNodeConfig = {
  message: 'Please review and approve to continue.',
  notifyEmail: false,
  autoApproveAfter: 0,
};

const DEFAULT_UGC_GENERATOR: UgcGeneratorNodeConfig = {
  actorImageUrl: '',
  actorName: '',
  script: '',
  scriptFromInput: false,
  ttsProvider: 'elevenlabs',
  voiceId: '21m00Tcm4TlvDq8ikWAM',
  voiceName: 'Rachel',
  stability: 0.5,
  similarityBoost: 0.75,
  lipsyncModel: 'fabric-1.0',
  lipsyncResolution: '720p',
  enableUpscale: false,
  upscaleEngine: 'wavespeed-ultimate',
  upscaleTarget: '4k',
};

const DEFAULT_ASSEMBLY: AssemblyNodeConfig = {
  resolution: 'portrait_16_9',
  manualVideoUrls: [],
};

const DEFAULT_AUDIO_VIDEO_MERGE: AudioVideoMergeNodeConfig = {
  manualVideoUrl: '',
  manualAudioUrl: '',
};

const DEFAULT_POPUP_INJECTOR: PopupInjectorNodeConfig = {
  t_start: 0,
  t_end: 0,
  position: 'bottom-center',
  size_pct: 30,
  opacity: 1,
  padding_px: 20,
  audio_mode: 'mix',
  manualVideoUrl: '',
  manualImageUrl: '',
  manualAudioUrl: '',
};

const DEFAULT_OVERLAY_VIDEO: OverlayVideoNodeConfig = {
  t_start: 0,
  t_end: 0,
  position: 'bottom-center',
  size_pct: 30,
  opacity: 1,
  padding_px: 20,
  audio_mode: 'mute_overlay',
  chromakey_enabled: false,
  chromakey_color: '#00FF00',
  chromakey_similarity: 0.3,
  swap_inputs: false,
  manualBaseUrl: '',
  manualOverlayUrl: '',
};

const DEFAULT_BG_REMOVAL: BgRemovalNodeConfig = {
  mode: 'auto',
  imageQuality: 'quality',
  manualUrl: '',
};

const DEFAULT_MUSIC_GENERATION: MusicGenerationNodeConfig = {
  prompt: '',
  promptFromInput: false,
  duration: 30,
};

const DEFAULT_VOICE_ISOLATE: VoiceIsolateNodeConfig = {
  manualUrl: '',
};

const DEFAULT_VOICE_CLONE: VoiceCloneNodeConfig = {
  voiceName: '',
  provider: 'elevenlabs',
  manualAudioUrl: '',
  removeBackgroundNoise: false,
};

const DEFAULT_IMAGE_DECONSTRUCTION: ImageDeconstructionNodeConfig = {
  provider: 'gemini',
  format: 'prose',
  imageFromInput: false,
};

const DEFAULT_COLOR_GRADE: ColorGradeNodeConfig = {
  preset: 'ugc-realism',
  temperature: -3,
  tint: 2,
  saturation: -6,
  exposure: -3,
  contrast: 12,
  highlights: -35,
  shadows: 18,
  fade: 6,
  grain: 0,
  vignette: 0,
};

// Lipsync model → required input type mapping
export const LIPSYNC_MODEL_INPUT_TYPE: Record<string, 'image' | 'video'> = {
  'omnihuman-1.5': 'image',
  'fabric-1.0': 'image',
  'sync-lipsync-2': 'video',
  'sync-lipsync-2-pro': 'video',
  'pixverse': 'video',
};

// Export for use in store
export { DEFAULT_PANEL, DEFAULT_LOOP, DEFAULT_AGENT };

// ---------------------------------------------------------------------------
// Node Catalog
// ---------------------------------------------------------------------------

export const NODE_CATALOG: NodeCatalogEntry[] = [
  // Control
  {
    type: 'runner',
    label: 'Runner',
    description: 'Triggers and schedules workflow execution',
    icon: 'Play',
    category: 'control',
    defaultConfig: DEFAULT_RUNNER,
    hasTarget: false,
    hasSource: true,
    outputType: 'any',
  },
  {
    type: 'panel',
    label: 'Group',
    description: 'Group nodes together as a knowledge base — drag nodes in to combine outputs',
    icon: 'Group',
    category: 'control',
    defaultConfig: DEFAULT_PANEL,
    hasTarget: true,
    hasSource: true,
    outputType: 'any',
    inputSlots: [
      { id: 'input', label: 'Input', accepts: ['any'], multiple: true, optional: true, hint: 'Any node output' },
    ],
  },
  {
    type: 'loop',
    label: 'Loop',
    description: 'Iterate over arrays or run N times — executes downstream nodes per iteration',
    icon: 'Repeat',
    category: 'control',
    defaultConfig: DEFAULT_LOOP,
    hasTarget: true,
    hasSource: true,
    outputType: 'any',
    inputSlots: [
      { id: 'input', label: 'Input array', accepts: ['any'], multiple: true, optional: true, hint: 'Array source (Media, LLM, etc.)' },
    ],
  },
  {
    type: 'conditional',
    label: 'Conditional',
    description: 'If/else branching — route data based on conditions',
    icon: 'GitBranch',
    category: 'control',
    defaultConfig: DEFAULT_CONDITIONAL,
    hasTarget: true,
    hasSource: true,
    outputType: 'any',
    inputSlots: [
      { id: 'input', label: 'Input', accepts: ['any'], multiple: false, optional: false, hint: 'Data to evaluate' },
    ],
    outputSlots: [
      { id: 'true', label: 'True', type: 'any' },
      { id: 'false', label: 'False', type: 'any' },
    ],
  },
  {
    type: 'delay',
    label: 'Delay',
    description: 'Wait before continuing — rate limiting, scheduling',
    icon: 'Timer',
    category: 'control',
    defaultConfig: DEFAULT_DELAY,
    hasTarget: true,
    hasSource: true,
    outputType: 'any',
    inputSlots: [
      { id: 'input', label: 'Input', accepts: ['any'], multiple: true, optional: true, hint: 'Pass-through data' },
    ],
  },
  {
    type: 'webhook',
    label: 'Webhook',
    description: 'HTTP request to external service — Zapier, n8n, custom APIs',
    icon: 'Webhook',
    category: 'control',
    defaultConfig: DEFAULT_WEBHOOK,
    hasTarget: true,
    hasSource: true,
    outputType: 'any',
    inputSlots: [
      { id: 'input', label: 'Input', accepts: ['any'], multiple: true, optional: true, hint: 'Data to include in request' },
    ],
  },
  {
    type: 'approval_gate',
    label: 'Approval Gate',
    description: 'Pause workflow for human review — approve or reject to continue',
    icon: 'ShieldCheck',
    category: 'control',
    defaultConfig: DEFAULT_APPROVAL_GATE,
    hasTarget: true,
    hasSource: true,
    outputType: 'any',
    inputSlots: [
      { id: 'input', label: 'Input', accepts: ['any'], multiple: true, optional: true, hint: 'Data to review' },
    ],
  },
  // Input
  {
    type: 'media',
    label: 'Media',
    description: 'Upload or select media assets with rotation',
    icon: 'ImagePlus',
    category: 'input',
    defaultConfig: DEFAULT_MEDIA,
    hasTarget: true,
    hasSource: true,
    outputType: 'image',
    inputSlots: [
      { id: 'input', label: 'Input', accepts: ['any'], multiple: true, optional: true, hint: 'Any node output' },
    ],
  },
  // Generation
  {
    type: 'llm',
    label: 'LLM',
    description: 'Generate text with AI (scripts, prompts, copy)',
    icon: 'MessageSquare',
    category: 'generation',
    defaultConfig: DEFAULT_LLM,
    hasTarget: true,
    hasSource: true,
    outputType: 'text',
    inputSlots: [
      { id: 'text_prompt', label: 'Text prompt', accepts: ['text', 'any'], multiple: true, optional: true, hint: 'LLM, Script, Text Note, or Scraper' },
      { id: 'image_input', label: 'Image (Vision)', accepts: ['image'], multiple: true, optional: true, hint: 'Image Gen, Media, or Identity Swap' },
    ],
  },
  {
    type: 'image_deconstruction',
    label: 'Image Deconstruction',
    description: 'Image breakdown / analyze / describe — upload or connect an image and get a hyper-detailed photorealistic reconstruction prompt you can feed into Image Generation',
    icon: 'ScanSearch',
    category: 'generation',
    defaultConfig: DEFAULT_IMAGE_DECONSTRUCTION,
    hasTarget: true,
    hasSource: true,
    outputType: 'text',
    inputSlots: [
      { id: 'image_input', label: 'Image', accepts: ['image'], multiple: false, optional: true, hint: 'Media, Image Gen, or Identity Swap' },
    ],
  },
  {
    type: 'image_generation',
    label: 'Image Generation',
    description: 'Generate or edit images with AI',
    icon: 'Sparkles',
    category: 'generation',
    defaultConfig: DEFAULT_IMAGE_GEN,
    hasTarget: true,
    hasSource: true,
    outputType: 'image',
    inputSlots: [
      { id: 'text_prompt', label: 'Text prompt', accepts: ['text', 'any'], multiple: true, optional: true, hint: 'LLM, Script, or Text Note' },
      { id: 'reference_image', label: 'Reference image', accepts: ['image'], multiple: true, optional: true, hint: 'Media, Image Gen, or Character Image' },
    ],
  },
  {
    type: 'video_generation',
    label: 'Video Generation',
    description: 'Generate video with Veo, Kling, Runway, Hailuo, Seedance, or Grok',
    icon: 'Video',
    category: 'generation',
    defaultConfig: DEFAULT_VIDEO_GEN,
    hasTarget: true,
    hasSource: true,
    outputType: 'video',
    inputSlots: [
      { id: 'text_prompt', label: 'Text prompt', accepts: ['text', 'any'], multiple: true, optional: true, hint: 'LLM, Script, or Text Note' },
      { id: 'source_media', label: 'Source media', accepts: ['image', 'video'], multiple: false, optional: true, hint: 'Image Gen, Media, or Video node' },
      { id: 'start_frame', label: 'Start frame', accepts: ['image'], multiple: false, optional: true, hint: 'First frame reference image' },
      { id: 'end_frame', label: 'End frame', accepts: ['image'], multiple: false, optional: true, hint: 'Last frame reference image' },
      { id: 'element_image', label: 'Element ref (Kling 3.0)', accepts: ['image'], multiple: true, optional: true, hint: 'Facial/subject binding — @Element1' },
      { id: 'reference_image', label: 'Image references (Seedance Omni)', accepts: ['image'], multiple: true, optional: true, hint: 'Up to 9 — @Image1..@Image9 in prompt' },
      { id: 'reference_audio', label: 'Audio references (Seedance Omni)', accepts: ['audio'], multiple: true, optional: true, hint: 'Up to 3, total ≤15s — @Audio1..@Audio3 (voice cloning)' },
      { id: 'reference_video', label: 'Video references (Seedance Omni)', accepts: ['video'], multiple: true, optional: true, hint: 'Up to 3 — @Video1..@Video3 in prompt' },
    ],
  },
  {
    type: 'audio_generation',
    label: 'Audio / TTS',
    description: 'Generate speech from text',
    icon: 'Mic',
    category: 'generation',
    defaultConfig: DEFAULT_AUDIO_GEN,
    hasTarget: true,
    hasSource: true,
    outputType: 'audio',
    inputSlots: [
      { id: 'text_input', label: 'Text input', accepts: ['text', 'any'], multiple: true, optional: true, hint: 'LLM, Script, or Text Note' },
    ],
  },
  {
    type: 'agent',
    label: 'AI Agent',
    description: 'Autonomous AI that plans and executes multi-step generation tasks',
    icon: 'Bot',
    category: 'generation',
    defaultConfig: DEFAULT_AGENT,
    hasTarget: true,
    hasSource: true,
    outputType: 'any',
    inputSlots: [
      { id: 'goal_input', label: 'Goal / Context', accepts: ['text', 'any'], multiple: true, optional: true, hint: 'LLM, Text Note, Scraper, or any node' },
      { id: 'media_input', label: 'Media', accepts: ['image', 'video'], multiple: true, optional: true, hint: 'Image Gen, Video Gen, or Media' },
    ],
  },
  {
    type: 'ugc_generator',
    label: 'UGC Generator',
    description: 'End-to-end longform UGC: Actor → TTS → Lipsync → Upscale',
    icon: 'Clapperboard',
    category: 'generation',
    defaultConfig: DEFAULT_UGC_GENERATOR,
    hasTarget: true,
    hasSource: true,
    outputType: 'video',
    inputSlots: [
      { id: 'script_input', label: 'Script', accepts: ['text', 'any'], multiple: false, optional: true, hint: 'LLM, Script Gen, or Text Note' },
      { id: 'image_input', label: 'Actor Image', accepts: ['image'], multiple: false, optional: true, hint: 'Media, Image Gen, or Influencer' },
    ],
  },
  // Processing
  {
    type: 'assembly',
    label: 'Assembly',
    description: 'Merge multiple videos into one using FFmpeg',
    icon: 'Combine',
    category: 'processing',
    defaultConfig: DEFAULT_ASSEMBLY,
    hasTarget: true,
    hasSource: true,
    outputType: 'video',
    inputSlots: [
      { id: 'video', label: 'Videos', accepts: ['video'], multiple: true, optional: false, hint: 'Connect multiple video sources' },
    ],
  },
  {
    type: 'audio_video_merge',
    label: 'Audio + Video',
    description: 'Merge a video track with an audio track using FFmpeg',
    icon: 'Combine',
    category: 'processing',
    defaultConfig: DEFAULT_AUDIO_VIDEO_MERGE,
    hasTarget: true,
    hasSource: true,
    outputType: 'video',
    inputSlots: [
      { id: 'video_input', label: 'Video', accepts: ['video'], multiple: false, optional: true, hint: 'Video source' },
      { id: 'audio_input', label: 'Audio', accepts: ['audio'], multiple: false, optional: true, hint: 'Audio source' },
    ],
  },
  {
    type: 'popup_injector',
    label: 'Popup Injector',
    description: 'Inject a popup image (and optional SFX) onto a video at a trigger window',
    icon: 'PictureInPicture2',
    category: 'processing',
    defaultConfig: DEFAULT_POPUP_INJECTOR,
    hasTarget: true,
    hasSource: true,
    outputType: 'video',
    inputSlots: [
      { id: 'video', label: 'Base Video', accepts: ['video'], multiple: false, optional: false, hint: 'Video to overlay onto' },
      { id: 'image', label: 'Popup Image', accepts: ['image'], multiple: false, optional: false, hint: 'Image to inject' },
      { id: 'audio', label: 'SFX Audio', accepts: ['audio'], multiple: false, optional: true, hint: 'Optional sound effect at trigger' },
    ],
  },
  {
    type: 'overlay_video',
    label: 'Overlay Video',
    description: 'Composite an overlay video onto a base video — supports chroma key, position, opacity, timing',
    icon: 'Layers',
    category: 'processing',
    defaultConfig: DEFAULT_OVERLAY_VIDEO,
    hasTarget: true,
    hasSource: true,
    outputType: 'video',
    inputSlots: [
      { id: 'base', label: 'Base Video', accepts: ['video'], multiple: false, optional: false, hint: 'The video that fills the frame' },
      { id: 'overlay', label: 'Overlay Video', accepts: ['video'], multiple: false, optional: false, hint: 'The video composited on top' },
    ],
  },
  {
    type: 'bg_removal',
    label: 'Background Removal',
    description: 'Remove background from an image or video — auto-detects input type',
    icon: 'Eraser',
    category: 'processing',
    defaultConfig: DEFAULT_BG_REMOVAL,
    hasTarget: true,
    hasSource: true,
    outputType: 'any',
    inputSlots: [
      { id: 'media', label: 'Image or Video', accepts: ['image', 'video'], multiple: false, optional: false, hint: 'Source to cut out' },
    ],
  },
  {
    type: 'music_generation',
    label: 'Music Generation',
    description: 'Generate background music from a text prompt (genre / mood / tempo / instruments)',
    icon: 'Music',
    category: 'generation',
    defaultConfig: DEFAULT_MUSIC_GENERATION,
    hasTarget: true,
    hasSource: true,
    outputType: 'audio',
    inputSlots: [
      { id: 'text_input', label: 'Text prompt', accepts: ['text', 'any'], multiple: true, optional: true, hint: 'LLM, Script, or Text Note' },
    ],
  },
  {
    type: 'voice_isolate',
    label: 'Voice Isolate',
    description: 'Extract clean voice from video or audio, removing background noise and music',
    icon: 'AudioLines',
    category: 'processing',
    defaultConfig: DEFAULT_VOICE_ISOLATE,
    hasTarget: true,
    hasSource: true,
    outputType: 'audio',
    inputSlots: [
      { id: 'media_input', label: 'Video / Audio', accepts: ['video', 'audio'], multiple: false, optional: true, hint: 'Video or audio with voice to isolate' },
    ],
  },
  {
    type: 'voice_clone',
    label: 'Voice Clone',
    description: 'Clone a voice from an audio sample via ElevenLabs or MiniMax',
    icon: 'Copy',
    category: 'processing',
    defaultConfig: DEFAULT_VOICE_CLONE,
    hasTarget: true,
    hasSource: true,
    outputType: 'any',
    inputSlots: [
      { id: 'audio_input', label: 'Audio', accepts: ['audio'], multiple: false, optional: true, hint: 'Clean voice audio sample' },
    ],
  },
  {
    type: 'color_grade',
    label: 'Color Grade',
    description: 'Apply cinematic color grading — temperature, contrast, highlights, shadows, fade, grain',
    icon: 'Palette',
    category: 'processing',
    defaultConfig: DEFAULT_COLOR_GRADE,
    hasTarget: true,
    hasSource: true,
    outputType: 'video',
    inputSlots: [
      { id: 'video', label: 'Video', accepts: ['video'], multiple: false, optional: false, hint: 'Video to color grade' },
    ],
  },
  {
    type: 'lipsync',
    label: 'Lipsync',
    description: 'Sync lips to audio on image or video',
    icon: 'AudioLines',
    category: 'processing',
    defaultConfig: DEFAULT_LIPSYNC,
    hasTarget: true,
    hasSource: true,
    outputType: 'video',
    inputSlots: [
      { id: 'video', label: 'Video / Image', accepts: ['video', 'image'], multiple: false, optional: false, hint: 'Video Gen, Media, or Image Gen' },
      { id: 'audio', label: 'Audio', accepts: ['audio'], multiple: false, optional: false, hint: 'Audio / TTS node' },
    ],
  },
  {
    type: 'face_swap',
    label: 'Face Swap',
    description: 'Swap faces between images or onto videos',
    icon: 'ScanFace',
    category: 'processing',
    defaultConfig: DEFAULT_FACE_SWAP,
    hasTarget: true,
    hasSource: true,
    outputType: 'image',
    inputSlots: [
      { id: 'source_face', label: 'Source face', accepts: ['image'], multiple: false, optional: false, hint: 'Media or Character Image node' },
      { id: 'target', label: 'Target image/video', accepts: ['image', 'video'], multiple: false, optional: false, hint: 'Image Gen, Video Gen, or Media' },
    ],
  },
  {
    type: 'video_extend',
    label: 'Video Extend',
    description: 'Extend videos using Veo 3.1 (up to 30s)',
    icon: 'Film',
    category: 'processing',
    defaultConfig: DEFAULT_VIDEO_EXTEND,
    hasTarget: true,
    hasSource: true,
    outputType: 'video',
    inputSlots: [
      { id: 'video', label: 'Video', accepts: ['video'], multiple: false, optional: false, hint: 'Video Gen or Media node' },
      { id: 'text_prompt', label: 'Prompt', accepts: ['text', 'any'], multiple: false, optional: true, hint: 'LLM, Script, or Text Note' },
    ],
  },
  {
    type: 'mirage',
    label: 'Mirage AI',
    description: 'Add captions or generate talking-head video',
    icon: 'Captions',
    category: 'processing',
    defaultConfig: DEFAULT_MIRAGE,
    hasTarget: true,
    hasSource: true,
    outputType: 'video',
    inputSlots: [
      { id: 'video', label: 'Video', accepts: ['video'], multiple: false, optional: true, hint: 'Video for captions' },
      { id: 'image', label: 'Image', accepts: ['image'], multiple: false, optional: true, hint: 'Portrait for video gen' },
      { id: 'audio', label: 'Audio', accepts: ['audio'], multiple: false, optional: true, hint: 'Audio for video gen' },
      { id: 'text', label: 'Script', accepts: ['text', 'any'], multiple: false, optional: true, hint: 'Script for AI Creator/Ads' },
    ],
  },
  {
    type: 'text_splitter',
    label: 'Text Splitter',
    description: 'Split text into multiple prompts using AI',
    icon: 'Scissors',
    category: 'processing',
    defaultConfig: DEFAULT_TEXT_SPLITTER,
    hasTarget: true,
    hasSource: true,
    outputType: 'text',
    inputSlots: [
      { id: 'text_input', label: 'Text input', accepts: ['text', 'any'], multiple: true, optional: true, hint: 'Connect LLM, Script, or Text Note' },
    ],
    outputSlots: [
      { id: 'output_1', label: 'Prompt 1', type: 'text' },
      { id: 'output_2', label: 'Prompt 2', type: 'text' },
      { id: 'output_3', label: 'Prompt 3', type: 'text' },
      { id: 'output_4', label: 'Prompt 4', type: 'text' },
      { id: 'output_5', label: 'Prompt 5', type: 'text' },
    ],
  },
  // Output
  {
    type: 'export',
    label: 'Export',
    description: 'Save output to library or download',
    icon: 'Download',
    category: 'output',
    defaultConfig: DEFAULT_EXPORT,
    hasTarget: true,
    hasSource: false,
    outputType: 'any',
    inputSlots: [
      { id: 'content', label: 'Content', accepts: ['any'], multiple: true, optional: false, hint: 'Video, Image, Audio, or any node' },
    ],
  },
  // New Processing Nodes
  {
    type: 'script_generator',
    label: 'Script Generator',
    description: 'Generate viral hook variations for products',
    icon: 'FileText',
    category: 'generation',
    defaultConfig: DEFAULT_SCRIPT_GENERATOR,
    hasTarget: true,
    hasSource: true,
    outputType: 'text',
    inputSlots: [
      { id: 'text_prompt', label: 'Text prompt', accepts: ['text', 'any'], multiple: true, optional: true, hint: 'LLM, Text Note, or Scraper' },
    ],
  },
  // NOTE: 'influencer' (Character Image) removed from catalog — kept in types/store for backward compat
  {
    type: 'upscaler',
    label: 'Image Upscaler',
    description: 'Upscale images with AI (2x or 4x)',
    icon: 'Maximize2',
    category: 'processing',
    defaultConfig: DEFAULT_UPSCALER,
    hasTarget: true,
    hasSource: true,
    outputType: 'image',
    inputSlots: [
      { id: 'image', label: 'Base image', accepts: ['image'], multiple: false, optional: false, hint: 'Image Gen, Media, or Influencer' },
    ],
  },
  {
    type: 'smart_ads_generator',
    label: 'Smart Ads',
    description: 'Generate multiple ad creatives with AI-powered copy and images',
    icon: 'Zap',
    category: 'generation',
    defaultConfig: DEFAULT_SMART_ADS_GENERATOR,
    hasTarget: true,
    hasSource: true,
    outputType: 'image',
    inputSlots: [
      { id: 'text_prompt', label: 'Text prompt', accepts: ['text', 'any'], multiple: true, optional: true, hint: 'LLM, Script, or Text Note' },
      { id: 'reference_image', label: 'Reference images', accepts: ['image'], multiple: true, optional: true, hint: 'Media, Image Gen, or Character Image' },
    ],
  },
  {
    type: 'video_clone',
    label: 'Clone Video',
    description: 'Swap your avatar into any video using Kling V3 Motion Control',
    icon: 'Copy',
    category: 'generation',
    defaultConfig: DEFAULT_CLONE_VIDEO,
    hasTarget: true,
    hasSource: true,
    outputType: 'video',
    inputSlots: [
      { id: 'video', label: 'Source video', accepts: ['video'], multiple: false, optional: true, hint: 'Video Gen or Media node' },
      { id: 'avatar', label: 'Avatar', accepts: ['image'], multiple: false, optional: true, hint: 'Media or Character Image node' },
    ],
  },
  {
    type: 'video_remake',
    label: 'Remake Video',
    description: 'Analyze a video and recreate it',
    icon: 'RefreshCw',
    category: 'generation',
    defaultConfig: DEFAULT_REMAKE_VIDEO,
    hasTarget: true,
    hasSource: true,
    outputType: 'video',
    inputSlots: [
      { id: 'video', label: 'Source video', accepts: ['video'], multiple: false, optional: false, hint: 'Video Gen or Media node' },
    ],
  },
  {
    type: 'influencer_swap',
    label: 'Identity Swap',
    description: 'Scrape IG profiles, analyze images, generate identity-locked variations',
    icon: 'UserCheck',
    category: 'generation',
    defaultConfig: DEFAULT_INFLUENCER_SWAP,
    hasTarget: true,
    hasSource: true,
    outputType: 'image',
    inputSlots: [
      { id: 'reference_image', label: 'Reference images', accepts: ['image'], multiple: true, optional: true, hint: 'Media or Character Image node' },
    ],
  },
  {
    type: 'content_reference',
    label: 'Content Reference',
    description: 'Extract transcript & metadata from URLs (YouTube, TikTok, IG, web)',
    icon: 'Link',
    category: 'scraping',
    defaultConfig: DEFAULT_CONTENT_REFERENCE,
    hasTarget: true,
    hasSource: true,
    outputType: 'text',
    inputSlots: [
      { id: 'input', label: 'Input', accepts: ['any'], multiple: true, optional: true, hint: 'Any node output' },
    ],
  },
  // Scraping — dedicated platform scrapers
  {
    type: 'youtube_scraper',
    label: 'YouTube Scraper',
    description: 'Extract transcript, metadata & thumbnails from YouTube videos',
    icon: 'YoutubeIcon',
    category: 'scraping',
    defaultConfig: DEFAULT_YOUTUBE_SCRAPER,
    hasTarget: true,
    hasSource: true,
    outputType: 'text',
    inputSlots: [
      { id: 'input', label: 'Input', accepts: ['any'], multiple: true, optional: true, hint: 'Any node output' },
    ],
  },
  {
    type: 'tiktok_scraper',
    label: 'TikTok Scraper',
    description: 'Extract transcript & metadata from TikTok videos',
    icon: 'TiktokIcon',
    category: 'scraping',
    defaultConfig: DEFAULT_TIKTOK_SCRAPER,
    hasTarget: true,
    hasSource: true,
    outputType: 'text',
    inputSlots: [
      { id: 'input', label: 'Input', accepts: ['any'], multiple: true, optional: true, hint: 'Any node output' },
    ],
  },
  {
    type: 'instagram_scraper',
    label: 'Instagram Scraper',
    description: 'Extract transcript & metadata from Instagram reels and posts',
    icon: 'InstagramIcon',
    category: 'scraping',
    defaultConfig: DEFAULT_INSTAGRAM_SCRAPER,
    hasTarget: true,
    hasSource: true,
    outputType: 'text',
    inputSlots: [
      { id: 'input', label: 'Input', accepts: ['any'], multiple: true, optional: true, hint: 'Any node output' },
    ],
  },
  {
    type: 'web_scraper',
    label: 'Web Scraper',
    description: 'Extract text, title & description from any web page',
    icon: 'WebScraperIcon',
    category: 'scraping',
    defaultConfig: DEFAULT_WEB_SCRAPER,
    hasTarget: true,
    hasSource: true,
    outputType: 'text',
    inputSlots: [
      { id: 'input', label: 'Input', accepts: ['any'], multiple: true, optional: true, hint: 'Any node output' },
    ],
  },
  // File — document upload & text extraction
  {
    type: 'file',
    label: 'File',
    description: 'Upload PDF, TXT, DOCX, or MD files — extracts text as output',
    icon: 'FileUp',
    category: 'input',
    defaultConfig: DEFAULT_FILE,
    hasTarget: true,
    hasSource: true,
    outputType: 'text',
    inputSlots: [
      { id: 'input', label: 'Input', accepts: ['any'], multiple: true, optional: true, hint: 'Any node output' },
    ],
  },
  // Data Source — content IS output
  {
    type: 'text_note',
    label: 'Text Note',
    description: 'Data source — content IS output, no execution needed',
    icon: 'StickyNote',
    category: 'input',
    defaultConfig: DEFAULT_TEXT_NOTE,
    hasTarget: true,
    hasSource: true,
    outputType: 'text',
  },
  // Chat
  {
    type: 'chat',
    label: 'Chat',
    description: 'Interactive AI chat — not executed during automated workflow runs',
    icon: 'MessagesSquare',
    category: 'control',
    defaultConfig: DEFAULT_CHAT,
    hasTarget: true,
    hasSource: true,
    outputType: 'text',
    inputSlots: [
      { id: 'context', label: 'Context', accepts: ['any'], multiple: true, optional: true, hint: 'Any node to use as context' },
    ],
  },
];

// Grouped by category for the toolbar
export const NODE_CATEGORIES = [
  { label: 'Control', nodes: NODE_CATALOG.filter((n) => n.category === 'control') },
  { label: 'Input', nodes: NODE_CATALOG.filter((n) => n.category === 'input') },
  { label: 'Scraping', nodes: NODE_CATALOG.filter((n) => n.category === 'scraping') },
  { label: 'Generation', nodes: NODE_CATALOG.filter((n) => n.category === 'generation') },
  { label: 'Processing', nodes: NODE_CATALOG.filter((n) => n.category === 'processing') },
  { label: 'Output', nodes: NODE_CATALOG.filter((n) => n.category === 'output') },
];

// Ordered categories for the Add Node side panel
export const PANEL_CATEGORIES: { key: NodeCategory; label: string }[] = [
  { key: 'generation', label: 'AI Generation' },
  { key: 'processing', label: 'Processing' },
  { key: 'scraping', label: 'Scraping' },
  { key: 'input', label: 'Input / Context' },
  { key: 'control', label: 'Control' },
  { key: 'output', label: 'Output' },
];

// Frequently used node types for the quick-access grid
export const FREQUENTLY_USED_TYPES: WorkflowNodeType[] = [
  'llm',
  'image_generation',
  'video_generation',
  'audio_generation',
  'media',
  'export',
];

// ---------------------------------------------------------------------------
// Video model options (for config forms)
// ---------------------------------------------------------------------------

export type VideoModelBrand = 'veo' | 'kling' | 'runway' | 'hailuo' | 'seedance' | 'grok';
export type VideoModelTier = 'pro' | 'standard' | 'fast';
export type VideoModelProvider = 'Google' | 'Kuaishou' | 'Runway' | 'MiniMax' | 'Bytedance' | 'xAI';
/** Which backend API this model runs through */
export type VideoModelBackend = 'fal' | 'kie' | 'piapi';

export interface VideoModelMeta {
  value: string;
  label: string;
  type: 'text_to_video' | 'image_to_video' | 'video_to_video';
  durations: number[];
  brand: VideoModelBrand;
  provider: VideoModelProvider;
  /** Which API backend to route to: 'fal' = fal.ai, 'kie' = Kie.ai */
  backend: VideoModelBackend;
  /** For Kie.ai models — the model ID used in kie-ai.ts VIDEO_MODELS */
  kieModelId?: string;
  /** For PiAPI models — the task_type sent to POST /api/v1/task */
  piapiTaskType?: 'seedance-2' | 'seedance-2-fast';
  description: string;
  tags: string[];
  inputType: string;
  supportsAudio: boolean;
  qualityTier: VideoModelTier;
  supportsImageInput?: boolean;
  supportsMode?: boolean;
  supportsSound?: boolean;
  supportsPromptOptimizer?: boolean;
  supportsFixedLens?: boolean;
  supportsGenerateAudio?: boolean;
  supportsResolution?: boolean;
  supportsStartEndImage?: boolean;
  /** Kling 3.0 Custom Multi-Shot — up to 6 shots, total ≤ 15s */
  supportsMultiShot?: boolean;
  /** Kling 3.0 Element Reference — binds facial/subject consistency across shots */
  supportsElements?: boolean;
  /** Seedance R2V (Omni) — max @Image references */
  maxRefImages?: number;
  /** Seedance R2V (Omni) — max @Video references */
  maxRefVideos?: number;
  /** Seedance R2V (Omni) — max @Audio references (total clip duration ≤ 15s) */
  maxRefAudio?: number;
  /** Seedance R2V (Omni) — model clones a voice from @Audio1 reference clip */
  supportsVoiceClone?: boolean;
  /** Seedance R2V (Omni) — prompt uses @Image1..N / @Video1..N / @Audio1..N tokens */
  supportsTokenizedRefs?: boolean;
  aspectRatios?: string[];
  category?: 'text-to-video' | 'image-to-video' | 'video-to-video';
}

export const VIDEO_MODELS: VideoModelMeta[] = [
  // ── Google Veo 3 — Kie.ai backend ──
  {
    value: 'veo-3',
    label: 'Veo 3.1 Quality',
    type: 'text_to_video',
    durations: [5, 8],
    brand: 'veo',
    provider: 'Google',
    backend: 'kie',
    kieModelId: 'veo-3-quality',
    description: 'Google flagship — highest fidelity with native audio.',
    tags: ['Audio included', 'Natural motion', '4K'],
    inputType: 'Text prompt',
    supportsAudio: true,
    supportsImageInput: true,
    qualityTier: 'pro',
    aspectRatios: ['16:9', '9:16'],
    category: 'text-to-video',
  },
  {
    value: 'veo-3-fast',
    label: 'Veo 3.1 Fast',
    type: 'text_to_video',
    durations: [5, 8],
    brand: 'veo',
    provider: 'Google',
    backend: 'kie',
    kieModelId: 'veo-3-fast',
    description: 'Faster Veo 3 variant. Optimized for speed with audio.',
    tags: ['Audio included', 'Fast', 'Social content'],
    inputType: 'Text prompt',
    supportsAudio: true,
    supportsImageInput: true,
    qualityTier: 'fast',
    aspectRatios: ['16:9', '9:16'],
    category: 'text-to-video',
  },
  {
    value: 'veo-3.1',
    label: 'Veo 3.1 Image-to-Video',
    type: 'image_to_video',
    durations: [4, 6, 8],
    brand: 'veo',
    provider: 'Google',
    backend: 'fal',
    description: 'Google Veo 3.1 via fal.ai — image-to-video with audio.',
    tags: ['Audio included', 'Image-to-video', '1080p'],
    inputType: 'Image + text',
    supportsAudio: true,
    supportsImageInput: true,
    qualityTier: 'pro',
    aspectRatios: ['16:9', '9:16'],
    category: 'image-to-video',
  },
  {
    value: 'veo-3.1-ref',
    label: 'Veo 3.1 Reference-to-Video',
    type: 'text_to_video',
    durations: [8],
    brand: 'veo',
    provider: 'Google',
    backend: 'fal',
    description: 'Google Veo 3.1 reference-to-video — up to 3 image references for subject consistency. 8s fixed.',
    tags: ['Reference', 'Multi-image', 'Audio included', '1080p'],
    inputType: 'Text + up to 3 image references',
    supportsAudio: true,
    supportsImageInput: true,
    supportsGenerateAudio: true,
    maxRefImages: 3,
    qualityTier: 'pro',
    aspectRatios: ['16:9', '9:16'],
    category: 'text-to-video',
  },

  // ── Kling 3.0 (Kuaishou) — fal.ai backend ──
  {
    value: 'kling-pro',
    label: 'Kling 3.0 Pro',
    type: 'text_to_video',
    durations: [3, 5, 10, 15],
    brand: 'kling',
    provider: 'Kuaishou',
    backend: 'fal',
    description: 'Professional video with multi-shot and audio. Pro mode quality.',
    tags: ['Long form', 'Audio included', 'Multi-shot'],
    inputType: 'Text prompt',
    supportsAudio: true,
    supportsImageInput: true,
    supportsMode: true,
    supportsSound: true,
    supportsStartEndImage: true,
    supportsMultiShot: true,
    supportsElements: true,
    qualityTier: 'pro',
    aspectRatios: ['9:16', '16:9', '1:1'],
    category: 'text-to-video',
  },
  {
    value: 'kling-standard',
    label: 'Kling 3.0 Standard',
    type: 'text_to_video',
    durations: [3, 5, 10, 15],
    brand: 'kling',
    provider: 'Kuaishou',
    backend: 'kie',
    kieModelId: 'kling-3-standard',
    description: 'Cost-effective video with up to 15s. Good for batch content.',
    tags: ['Long form', 'Audio included', 'Batch content'],
    inputType: 'Text prompt',
    supportsAudio: true,
    supportsImageInput: true,
    supportsMode: true,
    supportsSound: true,
    supportsStartEndImage: true,
    qualityTier: 'standard',
    aspectRatios: ['9:16', '16:9', '1:1'],
    category: 'text-to-video',
  },
  {
    value: 'kling-i2v',
    label: 'Kling Image-to-Video',
    type: 'image_to_video',
    durations: [5, 10],
    brand: 'kling',
    provider: 'Kuaishou',
    backend: 'kie',
    kieModelId: 'kling-image-to-video',
    description: 'Animate images with Kling quality. Photorealistic people.',
    tags: ['Image-to-Video', 'Start Frame', 'Characters'],
    inputType: 'Text + Image',
    supportsAudio: false,
    supportsImageInput: true,
    qualityTier: 'standard',
    aspectRatios: ['9:16', '16:9', '1:1'],
    category: 'image-to-video',
  },

  // ── Runway (Kie.ai) ──
  {
    value: 'runway-gen4',
    label: 'Runway Gen 4',
    type: 'text_to_video',
    durations: [5, 10],
    brand: 'runway',
    provider: 'Runway',
    backend: 'kie',
    kieModelId: 'runway-gen4',
    description: 'Text/image-to-video with photorealistic and artistic styles.',
    tags: ['Photorealistic', 'Artistic', 'Image Input'],
    inputType: 'Text + Image',
    supportsAudio: false,
    supportsImageInput: true,
    supportsResolution: true,
    qualityTier: 'pro',
    aspectRatios: ['16:9', '9:16', '1:1', '4:3', '3:4'],
    category: 'text-to-video',
  },
  {
    value: 'runway-aleph',
    label: 'Runway Aleph',
    type: 'video_to_video',
    durations: [5],
    brand: 'runway',
    provider: 'Runway',
    backend: 'kie',
    kieModelId: 'runway-aleph',
    description: 'Video-to-video editing — restyle, add/remove elements.',
    tags: ['Video-to-Video', 'Restyle', 'Edit'],
    inputType: 'Text + Video',
    supportsAudio: false,
    qualityTier: 'pro',
    aspectRatios: ['16:9', '9:16', '1:1', '4:3', '21:9'],
    category: 'video-to-video',
  },

  // ── Hailuo (MiniMax, via Kie.ai) ──
  {
    value: 'hailuo-02-pro',
    label: 'Hailuo O2 Pro',
    type: 'text_to_video',
    durations: [5, 8],
    brand: 'hailuo',
    provider: 'MiniMax',
    backend: 'kie',
    kieModelId: 'hailuo-02-pro',
    description: 'High-quality text-to-video with built-in prompt optimizer.',
    tags: ['Prompt Optimizer', 'Social Ads', '1080p'],
    inputType: 'Text prompt',
    supportsAudio: false,
    supportsPromptOptimizer: true,
    qualityTier: 'pro',
    aspectRatios: ['16:9', '9:16', '1:1'],
    category: 'text-to-video',
  },

  // ── Seedance (Bytedance, via Kie.ai) ──
  {
    value: 'seedance-pro',
    label: 'Seedance 1.5 Pro',
    type: 'text_to_video',
    durations: [5, 8, 10],
    brand: 'seedance',
    provider: 'Bytedance',
    backend: 'kie',
    kieModelId: 'seedance-pro',
    description: 'Bytedance text/image-to-video with AI audio generation.',
    tags: ['AI Audio', 'Fixed Lens', 'Image Input'],
    inputType: 'Text + Image',
    supportsAudio: true,
    supportsImageInput: true,
    supportsFixedLens: true,
    supportsGenerateAudio: true,
    qualityTier: 'pro',
    aspectRatios: ['16:9', '9:16', '1:1'],
    category: 'text-to-video',
  },

  // ── Seedance 2 (Bytedance, via fal.ai) ──
  {
    value: 'seedance-2',
    label: 'Seedance 2',
    type: 'text_to_video',
    durations: [4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
    brand: 'seedance',
    provider: 'Bytedance',
    backend: 'fal',
    description: 'Bytedance Seedance 2 text-to-video via fal.ai. Cinematic output with native audio, up to 15s.',
    tags: ['Seedance 2', 'Native Audio', '15s'],
    inputType: 'Text prompt',
    supportsAudio: true,
    supportsGenerateAudio: true,
    qualityTier: 'pro',
    aspectRatios: ['21:9', '16:9', '4:3', '1:1', '3:4', '9:16'],
    category: 'text-to-video',
  },
  {
    value: 'seedance-2-fast',
    label: 'Seedance 2 Fast',
    type: 'text_to_video',
    durations: [4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
    brand: 'seedance',
    provider: 'Bytedance',
    backend: 'fal',
    description: 'Bytedance Seedance 2 Fast text-to-video. Faster/cheaper variant.',
    tags: ['Seedance 2 Fast', 'Cheap', '15s'],
    inputType: 'Text prompt',
    supportsAudio: true,
    supportsGenerateAudio: true,
    qualityTier: 'fast',
    aspectRatios: ['21:9', '16:9', '4:3', '1:1', '3:4', '9:16'],
    category: 'text-to-video',
  },
  {
    value: 'seedance-2-i2v',
    label: 'Seedance 2 Image-to-Video',
    type: 'image_to_video',
    durations: [5, 10],
    brand: 'seedance',
    provider: 'Bytedance',
    backend: 'fal',
    description: 'Seedance 2 image-to-video with start/end frame control.',
    tags: ['Seedance 2', 'Image Input', 'Start/End Frame'],
    inputType: 'Text + Start/End Frame',
    supportsAudio: true,
    supportsImageInput: true,
    supportsStartEndImage: true,
    supportsGenerateAudio: true,
    qualityTier: 'pro',
    aspectRatios: ['16:9', '9:16', '1:1'],
    category: 'image-to-video',
  },
  {
    value: 'seedance-2-i2v-fast',
    label: 'Seedance 2 Fast Image-to-Video',
    type: 'image_to_video',
    durations: [5, 10],
    brand: 'seedance',
    provider: 'Bytedance',
    backend: 'fal',
    description: 'Seedance 2 Fast image-to-video. Faster/cheaper variant.',
    tags: ['Seedance 2 Fast', 'Image Input', 'Start/End Frame'],
    inputType: 'Text + Start/End Frame',
    supportsAudio: true,
    supportsImageInput: true,
    supportsStartEndImage: true,
    supportsGenerateAudio: true,
    qualityTier: 'fast',
    aspectRatios: ['16:9', '9:16', '1:1'],
    category: 'image-to-video',
  },
  {
    value: 'seedance-2-ref',
    label: 'Seedance 2 Omni (Reference-to-Video)',
    type: 'text_to_video',
    durations: [4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
    brand: 'seedance',
    provider: 'Bytedance',
    backend: 'fal',
    description: 'Seedance 2 Omni — multi-ref + native voice cloning. Up to 9 image references, 3 video references, 3 audio references. Use @Image1..N / @Video1..N / @Audio1..N tokens.',
    tags: ['Seedance 2', 'Omni', 'Voice clone', 'Multi-ref', '15s'],
    inputType: 'Text + Image/Video/Audio references',
    supportsAudio: true,
    supportsImageInput: true,
    supportsGenerateAudio: true,
    maxRefImages: 9,
    maxRefVideos: 3,
    maxRefAudio: 3,
    supportsVoiceClone: true,
    supportsTokenizedRefs: true,
    qualityTier: 'pro',
    aspectRatios: ['21:9', '16:9', '4:3', '1:1', '3:4', '9:16'],
    category: 'text-to-video',
  },
  {
    value: 'seedance-2-ref-fast',
    label: 'Seedance 2 Omni Fast',
    type: 'text_to_video',
    durations: [4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
    brand: 'seedance',
    provider: 'Bytedance',
    backend: 'fal',
    description: 'Seedance 2 Omni Fast — faster/cheaper. Robotic motion. Default to non-fast variant unless cost-constrained.',
    tags: ['Seedance 2 Fast', 'Omni', 'Voice clone', 'Multi-ref', '15s'],
    inputType: 'Text + Image/Video/Audio references',
    supportsAudio: true,
    supportsImageInput: true,
    supportsGenerateAudio: true,
    maxRefImages: 9,
    maxRefVideos: 3,
    maxRefAudio: 3,
    supportsVoiceClone: true,
    supportsTokenizedRefs: true,
    qualityTier: 'fast',
    aspectRatios: ['21:9', '16:9', '4:3', '1:1', '3:4', '9:16'],
    category: 'text-to-video',
  },

  // ── Grok Imagine (xAI, via Kie.ai) ──
  {
    value: 'grok-imagine',
    label: 'Grok Imagine Video',
    type: 'text_to_video',
    durations: [4, 6, 8],
    brand: 'grok',
    provider: 'xAI',
    backend: 'kie',
    kieModelId: 'grok-imagine',
    description: 'xAI text-to-video with unique stylistic output, up to 1080p.',
    tags: ['Creative', 'Abstract', '1080p'],
    inputType: 'Text prompt',
    supportsAudio: false,
    supportsResolution: true,
    qualityTier: 'standard',
    aspectRatios: ['2:3', '16:9'],
    category: 'text-to-video',
  },
];

export const LLM_MODELS: Record<string, { value: string; label: string }[]> = {
  anthropic: [
    { value: 'claude-sonnet-4-6', label: 'Claude Sonnet 4.6' },
    { value: 'claude-haiku-4-5-20251001', label: 'Claude Haiku 4.5' },
    { value: 'claude-opus-4-6', label: 'Claude Opus 4.6' },
    { value: 'claude-3-5-sonnet-20241022', label: 'Claude 3.5 Sonnet' },
    { value: 'claude-3-5-haiku-20241022', label: 'Claude 3.5 Haiku' },
  ],
  openai: [
    { value: 'gpt-4o', label: 'GPT-4o' },
    { value: 'gpt-4o-mini', label: 'GPT-4o Mini' },
    { value: 'o3-mini', label: 'o3-mini' },
  ],
};

export const ASPECT_RATIOS = [
  { value: '9:16', label: '9:16 (Portrait)' },
  { value: '16:9', label: '16:9 (Landscape)' },
  { value: '1:1', label: '1:1 (Square)' },
];

// All possible video duration values (in seconds) — superset across all models
// Individual model durations are in VIDEO_MODELS[].durations
export const VIDEO_DURATIONS: { value: number; label: string }[] = [
  { value: 4, label: '4s' },
  { value: 5, label: '5s' },
  { value: 6, label: '6s' },
  { value: 8, label: '8s' },
  { value: 10, label: '10s' },
  { value: 12, label: '12s' },
  { value: 15, label: '15s' },
];

// Image generation models
export const IMAGE_MODELS = [
  { value: 'nano-banana-2', label: 'Nano Banana 2' },
  { value: 'gpt-image-2', label: 'GPT Image 2 (OpenAI)' },
  { value: 'z-image-turbo', label: 'Z-Image Turbo (WaveSpeed)' },
];

// GPT Image 2 quality tiers (fal.ai: openai/gpt-image-2)
export const IMAGE_QUALITY_OPTIONS = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
];

// Upscaler engine options
export const UPSCALER_ENGINES = [
  { value: 'fal-esrgan', label: 'FAL ESRGAN (2x/4x)' },
  { value: 'wavespeed-ultimate', label: 'WaveSpeed Ultimate (2K/4K/8K)' },
];

// WaveSpeed upscaler target resolutions
export const WAVESPEED_UPSCALER_RESOLUTIONS = [
  { value: '2k', label: '2K' },
  { value: '4k', label: '4K' },
  { value: '8k', label: '8K' },
];

// Image resolution options
export const IMAGE_RESOLUTIONS = [
  { value: '1K', label: '1K (1024px)' },
  { value: '2K', label: '2K (2048px)' },
  { value: '4K', label: '4K (4096px)' },
];

// Image output format options
export const IMAGE_OUTPUT_FORMATS = [
  { value: 'png', label: 'PNG' },
  { value: 'jpg', label: 'JPG' },
  { value: 'webp', label: 'WebP' },
];

// Script Generator hook types
export const HOOK_TYPES = [
  { value: 'pain' as const, label: 'Pain Point' },
  { value: 'benefit' as const, label: 'Benefit' },
  { value: 'fomo' as const, label: 'FOMO' },
  { value: 'question' as const, label: 'Question' },
  { value: 'story' as const, label: 'Story' },
];

