import type { Node, Edge } from '@xyflow/react';

// ---------------------------------------------------------------------------
// Node Types
// ---------------------------------------------------------------------------

export type WorkflowNodeType =
  | 'runner'
  | 'media'
  | 'llm'
  | 'image_generation'
  | 'video_generation'
  | 'audio_generation'
  | 'lipsync'
  | 'face_swap'
  | 'export'
  | 'script_generator'
  | 'influencer'
  | 'panel'
  | 'upscaler'
  | 'smart_ads_generator'
  | 'video_clone'
  | 'video_remake'
  | 'influencer_swap'
  | 'content_reference'
  | 'youtube_scraper'
  | 'tiktok_scraper'
  | 'instagram_scraper'
  | 'web_scraper'
  | 'text_note'
  | 'chat'
  | 'file'
  | 'loop'
  | 'agent'
  | 'video_extend'
  | 'mirage'
  | 'text_splitter'
  | 'conditional'
  | 'delay'
  | 'webhook'
  | 'approval_gate'
  | 'ugc_generator'
  | 'assembly'
  | 'audio_video_merge'
  | 'voice_isolate'
  | 'voice_clone'
  | 'color_grade'
  | 'image_deconstruction'
  | 'popup_injector'
  | 'overlay_video'
  | 'bg_removal'
  | 'music_generation';

// ---------------------------------------------------------------------------
// Per-Node Config Interfaces
// ---------------------------------------------------------------------------

export interface RunnerNodeConfig {
  mode: 'manual' | 'continuous' | 'scheduled';
  maxIterations: number;
  delayBetweenRuns: number; // seconds
  retryOnFailure: boolean;
  maxRetries: number;
  timeout: number; // seconds
}

export interface MediaItem {
  id: string;
  url: string;
  name: string;
  type: 'image' | 'video' | 'audio';
  thumbnailUrl?: string;
  dataUrl?: string; // base64 data URL for locally uploaded files
}

export interface MediaNodeConfig {
  mediaItems: MediaItem[];
  selectionMode: 'sequential' | 'random' | 'round_robin';
  currentIndex: number;
}

export interface LLMNodeConfig {
  provider: 'anthropic' | 'openai';
  model: string;
  systemPrompt: string;
  userPrompt: string;
  temperature: number;
  maxTokens: number;
  promptFromInput?: boolean;
  imageFromInput?: boolean; // Enable vision — sends upstream image to GPT-4o/Claude
  /** Optional skill id. When set, the skill's system prompt leads and this node's systemPrompt is appended. */
  skillId?: string;
  /** Optional operator id — provenance marker when this node was filled from a
   *  saved operator (the operator's instructions/model are copied into the
   *  fields above, so execution needs no extra lookup). */
  operatorId?: string;
}

export interface ImageGenerationNodeConfig {
  model: string;
  prompt: string;
  aspectRatio: '9:16' | '16:9' | '1:1';
  resolution: string;
  outputFormat: string;
  referenceImageUrl?: string;
  editMode?: boolean;
  imageUrls?: string[];
  numImages?: number;
  imageInput?: string | null;
  imageFromInput?: boolean;
  promptFromInput?: boolean;
  /** Realism tier 0–8; injects keywords at generation time */
  realismTier?: number;
  /** Camera profile id; injects camera vocabulary */
  cameraProfile?: string;
  /** Prepend "IMG_7291.HEIC" to bias toward real-phone-file aesthetic */
  iphoneTrick?: boolean;
  /** Quality tier — currently honored by gpt-image-2 (low|medium|high) */
  quality?: 'low' | 'medium' | 'high';
}

/** Single shot in a Kling 3.0 Custom Multi-Shot generation. */
export interface VideoShot {
  prompt: string;   // ≤ 512 chars per Kling 3.0 docs; validated at edit time
  duration: number; // 3–15 seconds; sum across shots ≤ 15s; max 6 shots
}

/** Kling 3.0 Element — binds facial/subject consistency across shots. */
export interface VideoElement {
  imageUrls: string[]; // 1–4 images per element (FAL accepts image set)
  label?: string;      // defaults to "Element1" for @-reference in prompts
}

export interface VideoGenerationNodeConfig {
  model: string;
  prompt: string;
  duration: number;
  aspectRatio: string; // '9:16' | '16:9' | '1:1' | '4:3' | '3:4' | '21:9' | '2:3'
  sourceType: 'text_to_video' | 'image_to_video' | 'video_to_video';
  generateAudio?: boolean;
  // Extended generation fields
  negativePrompt?: string;
  voiceControl?: boolean;
  voiceIds?: { id: string; label: string }[];
  multiShotMode?: boolean;
  // Kling 3.0 Custom Multi-Shot — 1–6 shots, total duration ≤ 15s
  shots?: VideoShot[];
  shotType?: 'customize' | 'intelligent';
  // Kling 3.0 Element Reference — max 1 element for facial binding
  elements?: VideoElement[];
  // Image input for I2V models
  imageUrl?: string;
  imageUrls?: string[];
  // Start/end frame images (Kling 3.0, Seedance I2V)
  startImageUrl?: string;
  endImageUrl?: string;
  // Reference arrays (Seedance R2V)
  videoUrls?: string[];
  audioUrls?: string[];
  promptFromInput?: boolean;
  // Provider-specific options
  mode?: 'std' | 'pro';           // Kling 3.0
  sound?: boolean;                  // Kling 3.0
  promptOptimizer?: boolean;        // Hailuo
  fixedLens?: boolean;              // Seedance
  resolution?: string;              // Runway, Grok ('720p' | '1080p')
}

export interface AudioGenerationNodeConfig {
  provider: 'elevenlabs' | 'minimax' | 'chatterbox';
  voiceId: string;
  voiceName: string;
  voiceDescription?: string; // Rich description from voice library
  voiceGender?: 'male' | 'female';
  voiceTags?: string[];      // Tags like ['Calm', 'Narration', 'American']
  voicePreviewUrl?: string;  // Preview audio URL for playback
  model?: string;            // ElevenLabs model e.g. 'eleven_multilingual_v2'
  textSource: 'template' | 'input';
  textTemplate: string;
  stability: number;
  similarityBoost: number;
  textFromInput?: boolean;
  // Chatterbox-specific
  audioUrl?: string;         // Reference audio URL for voice cloning
  audioFileName?: string;    // Original file name for display
  cfg?: number;              // 0.0-1.0, default 0.6
  temperature?: number;      // 0.05-5.0, default 0.7
  exaggeration?: number;     // 0.25-2.0, default 0.25
  removeSilence?: boolean;   // default false
  silenceDuration?: number;  // default 0.3
  silenceThreshold?: number; // default -35
}

export interface LipsyncNodeConfig {
  model: 'fabric-1.0' | 'sync-lipsync-2' | 'sync-lipsync-2-pro' | 'pixverse' | 'omnihuman-1.5';
  resolution: '720p' | '1080p';
  syncMode?: 'cut_off' | 'loop' | 'bounce' | 'silence' | 'remap';
  turboMode?: boolean;
}

export interface VideoExtendNodeConfig {
  method: 'veo-extend' | 'seedance-r2v' | 'seedance-i2v';
  prompt: string;
  duration: '5s' | '7s' | '10s';
  resolution: '720p' | '1080p';
  aspectRatio: 'auto' | '16:9' | '9:16';
  generateAudio: boolean;
  negativePrompt?: string;
  // Seedance-specific: model variant for R2V/I2V
  seedanceModel?: 'seedance-2' | 'seedance-2-fast';
  // Whether to carry audio from source video for voice continuity
  carryAudio?: boolean;
}

export interface FaceSwapNodeConfig {
  sourceType: 'upload' | 'upstream';  // Where face comes from
  sourceFaceUrl: string;  // If upload, the face image URL
  targetType: 'image' | 'video';
  enhanceFace: boolean;
  similarity: number; // 0-1, how closely to match
}

export interface ExportNodeConfig {
  destination: 'library' | 'download';
  format: 'mp4' | 'webm' | 'png' | 'jpg' | 'webp' | 'gif';
  quality: 'standard' | 'high';
  fileNameTemplate: string;
}

export interface ScriptGeneratorNodeConfig {
  productDescription: string;
  targetAudience: string;
  hookTypes: ('pain' | 'benefit' | 'fomo' | 'question' | 'story')[];
  hooksPerType: number;
  textFromInput?: boolean;
}

export interface InfluencerNodeConfig {
  mode: 'selector' | 'generate';
  characterId: string;
  characterName: string;
  prompt: string;
  aspectRatio: '9:16' | '16:9' | '1:1';
  resolution: string;
  includePromptDetails: boolean;
  promptFromInput?: boolean;
}

export type PanelColor = 'blue' | 'purple' | 'green' | 'orange' | 'gray';

export interface PanelNodeConfig {
  name: string;
  color: PanelColor;
  isCollapsed: boolean;
}

export interface UpscalerNodeConfig {
  engine?: 'fal-esrgan' | 'wavespeed-ultimate'; // optional for backward compat with saved workflows
  // FAL ESRGAN fields
  scale: 2 | 4;
  model: 'real-esrgan' | 'clarity' | 'creative';
  denoise: number; // 0-1
  faceEnhance: boolean;
  // WaveSpeed Ultimate fields
  targetResolution?: '2k' | '4k' | '8k';
  outputFormat?: 'jpeg' | 'png' | 'webp';
}

export interface SmartAdsGeneratorNodeConfig {
  // Source Mode
  sourceMode: 'url' | 'manual';

  // URL-based (auto-fetch)
  productUrl: string;
  industry: string;

  // Manual input
  productDescription: string;
  targetAudience: string;
  brandVoice: string;

  // Creative Settings
  angleIds: string[];      // Selected angles from knowledge base (8 options)
  styleIds: string[];      // Selected styles from knowledge base (9 options)
  variationCount: 1 | 2 | 3 | 4 | 5 | 6;

  // Custom Text (optional - if provided, uses these instead of AI-generated)
  useCustomText: boolean;
  customHeadlines: string[];  // One per variation
  customSubheadlines: string[];  // One per variation
  customCtas: string[];  // One per variation

  // Custom Style (optional - adds custom style description)
  useCustomStyle: boolean;
  customStyleDescription: string;

  // Image Settings
  aspectRatio: '1:1' | '4:5' | '9:16' | '16:9';
  resolution: '1K' | '2K';
  referenceImageUrls: string[];

  // Export Settings
  autoExportToLibrary: boolean;
  campaignId: string | null;  // Optional: Add media to specific campaign

  // Cached analysis results (stored for re-use)
  analysisCache?: {
    productSummary: string;
    keyBenefits: string[];
    suggestedAngles: string[];
    suggestedStyles: string[];
  };
}

export interface CloneVideoItem {
  videoUrl: string;
  displayUrl: string;
  thumbnailOriginalUrl?: string;
  selected: boolean;
  label?: string;
  duration?: number;
}

export interface CloneVideoNodeConfig {
  sourceVideoUrl: string;
  characterOrientation: 'image' | 'video'; // "image" = Avatar Transfer, "video" = Motion Transfer
  prompt: string;
  keepOriginalSound: boolean;
  videoFromInput: boolean;
  // Avatar source
  avatarImages: string[];
  avatarName: string;
  avatarFromInput: boolean;
  // Video source
  profiles: string[];
  scrapedVideos: CloneVideoItem[];
  uploadedVideos: CloneVideoItem[];
}

export interface RemakeVideoNodeConfig {
  sourceVideoUrl: string;
  model: string;
  duration: number;
  aspectRatio: '9:16' | '16:9' | '1:1';
  videoFromInput: boolean;
  avatarDescription: string;
}

export interface InfluencerSwapImage {
  url: string;
  thumbnail?: string; // base64 data URI for display (Instagram CDN blocks CORS)
  selected: boolean;
  profileUsername?: string;
  caption?: string;
  analysis?: {
    pose: string;
    outfit: string;
    scene: string;
    style: string;
    camera: string;
    mood: string;
    generatedPrompt: string;
  };
  generatedUrl?: string;
}

export interface InfluencerSwapNodeConfig {
  profiles: string[];
  scrapedImages: InfluencerSwapImage[];
  manualReferenceImages: string[];
  generationModel: 'z-image-turbo' | 'nano-banana-2';
  aspectRatio: '9:16' | '16:9' | '1:1';
  resolution: '1K' | '2K' | '4K';
  outputFormat: 'png' | 'jpg' | 'webp';
  templateId?: string;
  templateName?: string;
  autoExportToLibrary: boolean;
  autoUpscale: boolean;
  upscaleResolution: '2k' | '4k';
  autoMode?: boolean;       // Auto-scrape + auto-select on each execution
  autoSelectCount?: number; // How many random images to pick per run (default 1)
  previouslyUsedUrls?: string[]; // Track source IG URLs used in past runs to avoid repeats
}

export interface ContentReferenceNodeConfig {
  url: string;
  platform: 'youtube' | 'tiktok' | 'instagram' | 'web' | 'auto';
  extractKeyFrames: boolean;
  summarize: boolean;
}

// ---------------------------------------------------------------------------
// Scraper Node Configs
// ---------------------------------------------------------------------------

export interface YouTubeScraperNodeConfig {
  url: string;
  transcribe: boolean;
  summarize: boolean;
  extractKeyFrames: boolean;
}

export interface TikTokScraperNodeConfig {
  url: string;
  transcribe: boolean;
  summarize: boolean;
}

export interface InstagramScraperNodeConfig {
  url: string;
  contentType: 'reel' | 'post' | 'profile' | 'auto';
  transcribe: boolean;
  summarize: boolean;
  /** Base64 or URL thumbnail for visual preview (set when imported from reel browser) */
  thumbnailUrl?: string;
  /** Caption text from the reel/post */
  caption?: string;
  /** View count for display */
  viewCount?: number;
  /** Like count for display */
  likeCount?: number;
  /** Video duration in seconds */
  duration?: number;
  /** Owner username */
  ownerUsername?: string;
}

export interface WebScraperNodeConfig {
  url: string;
  extractionMode: 'full_text' | 'article_only' | 'structured';
  summarize: boolean;
}

export type TextNoteColor = 'yellow' | 'blue' | 'green' | 'pink' | 'gray';

export interface TextNoteNodeConfig {
  content: string;
  fontSize: 'sm' | 'base' | 'lg';
  color: TextNoteColor;
}

export interface FileNodeConfig {
  fileName: string;
  fileType: 'pdf' | 'txt' | 'md' | 'docx' | 'csv' | 'auto';
  fileUrl: string;         // Supabase storage URL after upload
  fileDataUrl?: string;    // Local base64 for preview/immediate use
  fileSize: number;        // bytes
  extractedText: string;   // Extracted plain text from file
  isExtracting: boolean;   // Loading state while extracting
}

export interface ChatMessageAttachment {
  type: 'image';
  url: string;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  /** Images attached to this message (user input or vision model) */
  attachments?: ChatMessageAttachment[];
  /** When assistant responds via Create Image action */
  generatedImageUrl?: string;
  /** Extended thinking trace (Deep Think) */
  thinking?: string;
  /** Web search citations (Anthropic web_search) */
  sources?: { url: string; title?: string }[];
}

export interface ChatSession {
  id: string;
  title: string;
  messages: ChatMessage[];
  createdAt: string;
}

export interface ChatPreset {
  id: string;
  name: string;
  systemPrompt: string;
}

export interface ChatNodeConfig {
  provider: 'anthropic' | 'openai';
  model: string;
  systemPrompt: string;
  /** Active session messages (backward compatible) */
  messages: ChatMessage[];
  /** Saved chat sessions */
  sessions?: ChatSession[];
  /** Currently active session ID */
  activeSessionId?: string | null;
  /** Enable Claude extended thinking */
  deepThink?: boolean;
  /** Enable Anthropic web search tool */
  webSearch?: boolean;
  /** ID of the preset currently driving systemPrompt (for UI pill). */
  activePresetId?: string | null;
}

export interface LoopNodeConfig {
  mode: 'array' | 'count';
  /** Template variable for array source, e.g. "media_1.output.urls" */
  sourceField: string;
  /** Number of iterations (count mode) */
  iterations: number;
  /** Max concurrent iterations (1 = sequential) */
  maxConcurrent: number;
}

export type AgentTool =
  | 'generate_text' | 'generate_image' | 'generate_video'
  | 'generate_audio' | 'scrape_web' | 'analyze_image';

export type AgentMode =
  | 'script_writer' | 'prompt_variation' | 'image_agent'
  | 'clean_prompting' | 'grab_frame' | 'extract_audio' | 'analyze_input';

export interface AgentToolResult {
  toolName: AgentTool | 'finish';
  input: Record<string, unknown>;
  output: Record<string, unknown>;
  timestamp: string;
}

export interface AgentNodeConfig {
  provider: 'anthropic' | 'openai';
  model: string;
  temperature: number;
  maxTokens: number;
  goal: string;
  mode: AgentMode;
  maxIterations: number;
  goalFromInput: boolean;
  /** @deprecated Kept for backward compat with saved workflows — mode determines tools now */
  enabledTools?: AgentTool[];
  /** @deprecated Kept for backward compat with saved workflows */
  systemPrompt?: string;
  toolHistory?: AgentToolResult[];
}

export interface TextSplitterNodeConfig {
  instruction: string;
  splitCount: number;
  provider: 'anthropic' | 'openai';
  model: string;
}

export interface MirageNodeConfig {
  mode: 'captions' | 'video' | 'creator' | 'ads';
  // Captions
  templateId: string;
  templateName: string;
  // Video
  model: string;
  // Creator & Ads
  creatorName: string;
  resolution: 'fhd' | '4k';
}



export interface ConditionalNodeConfig {
  expression: string; // e.g., "output.score > 80"
  mode: 'expression' | 'contains' | 'equals' | 'greater_than' | 'less_than';
  field: string; // field name to evaluate from upstream output
  compareValue: string; // value to compare against
}

export interface DelayNodeConfig {
  duration: number; // amount to wait
  unit: 'seconds' | 'minutes' | 'hours';
}

export interface WebhookNodeConfig {
  url: string;
  method: 'GET' | 'POST' | 'PUT' | 'PATCH';
  headers: Record<string, string>;
  bodyTemplate: string; // JSON template with {{variable}} placeholders
  timeout: number; // seconds
}

export interface ApprovalGateNodeConfig {
  message: string; // message to show to reviewer
  notifyEmail: boolean;
  autoApproveAfter: number; // hours (0 = no auto-approve)
}

export interface UgcGeneratorNodeConfig {
  // Actor / Image
  actorImageUrl: string;
  actorName: string;
  // Script
  script: string;
  scriptFromInput: boolean;
  // Voice / TTS
  ttsProvider: 'elevenlabs' | 'minimax' | 'chatterbox';
  voiceId: string;
  voiceName: string;
  // Chatterbox-specific
  audioUrl?: string;
  audioFileName?: string;
  cfg?: number;
  ttsTemperature?: number;
  exaggeration?: number;
  // ElevenLabs / MiniMax
  stability?: number;
  similarityBoost?: number;
  // Lipsync
  lipsyncModel: 'fabric-1.0' | 'omnihuman-1.5' | 'sync-lipsync-2' | 'sync-lipsync-2-pro' | 'pixverse';
  lipsyncResolution: '720p' | '1080p';
  syncMode?: 'cut_off' | 'loop' | 'bounce' | 'silence' | 'remap';
  turboMode?: boolean;
  // Upscale
  enableUpscale: boolean;
  upscaleEngine: 'fal-esrgan' | 'wavespeed-ultimate';
  upscaleTarget: '2k' | '4k';
}

export interface AssemblyNodeConfig {
  resolution: 'square_hd' | 'square' | 'portrait_4_3' | 'portrait_16_9' | 'landscape_4_3' | 'landscape_16_9' | 'custom';
  customWidth?: number;
  customHeight?: number;
  targetFps?: number;
  manualVideoUrls: string[];
}

export interface AudioVideoMergeNodeConfig {
  startOffset?: number;
  manualVideoUrl: string;
  manualAudioUrl: string;
}

export type PopupPosition =
  | 'top-left'
  | 'top-center'
  | 'top-right'
  | 'middle-left'
  | 'center'
  | 'middle-right'
  | 'bottom-left'
  | 'bottom-center'
  | 'bottom-right';

export interface PopupInjectorNodeConfig {
  /** When the popup appears (seconds). 0 = start. */
  t_start: number;
  /** When the popup disappears (seconds). 0 = visible until end of video. */
  t_end: number;
  /** Anchor position on the base frame. */
  position: PopupPosition;
  /** Popup width as % of base width (5–100). */
  size_pct: number;
  /** Popup opacity (0–1). */
  opacity: number;
  /** Edge padding from anchor, in pixels. */
  padding_px: number;
  /** How to handle the optional SFX audio input. */
  audio_mode: 'mix' | 'replace' | 'mute';
  /** Manual overrides — used only when the corresponding input is not connected. */
  manualVideoUrl: string;
  manualImageUrl: string;
  manualAudioUrl: string;
}

export interface MusicGenerationNodeConfig {
  /** Free-form prompt describing the music — genre, mood, tempo, instruments. */
  prompt: string;
  /** Pull the prompt from an upstream text/LLM node instead of the inline field. */
  promptFromInput: boolean;
  /** Output length in seconds (5–300). */
  duration: number;
}

export interface BgRemovalNodeConfig {
  /** auto: pick by input type. image / video: force a specific path. */
  mode: 'auto' | 'image' | 'video';
  /** Quality tier for image bg-removal. fast = rembg, quality = birefnet. */
  imageQuality: 'fast' | 'quality';
  /** Manual override — used only when no input is connected. */
  manualUrl: string;
}

export interface OverlayVideoNodeConfig {
  /** When the overlay appears (seconds). 0 = start. */
  t_start: number;
  /** When the overlay disappears (seconds). 0 = visible until end of base. */
  t_end: number;
  /** Anchor position on the base frame. */
  position: PopupPosition;
  /** Overlay width as % of base width (5–100). */
  size_pct: number;
  /** Overlay opacity (0–1). */
  opacity: number;
  /** Edge padding from anchor, in pixels. */
  padding_px: number;
  /** Audio handling — mix overlay audio with base, replace base, or mute the overlay's track. */
  audio_mode: 'mix' | 'replace' | 'mute_overlay';
  /** Enable chroma key to remove a solid background color from the overlay. */
  chromakey_enabled: boolean;
  /** Color to key out — CSS color name or hex (#RRGGBB). */
  chromakey_color: string;
  /** Similarity tolerance for the chroma key (0.01–0.5). */
  chromakey_similarity: number;
  /** Swap base/overlay if the upstream edges are wired in reverse order. */
  swap_inputs: boolean;
  /** Manual overrides — used only when the corresponding input is not connected. */
  manualBaseUrl: string;
  manualOverlayUrl: string;
}

export interface VoiceIsolateNodeConfig {
  manualUrl: string;
}

export interface VoiceCloneNodeConfig {
  voiceName: string;
  provider: 'elevenlabs' | 'minimax';
  manualAudioUrl: string;
  removeBackgroundNoise: boolean;
}

export interface ImageDeconstructionNodeConfig {
  /** Vision model used for analysis */
  provider: 'gemini' | 'openai' | 'anthropic';
  /**
   * 'prose' = hyper-detailed reconstruction (includes anatomy — triggers safety filters).
   * 'json' = structured schema.
   * 'character-ref' = SFW identity-only, safe for image-gen master references.
   */
  format: 'prose' | 'json' | 'character-ref';
  /** Uploaded image (data URL) when the user drops a file directly into the node */
  imageDataUrl?: string;
  /** Remote URL (from upstream node output) */
  imageUrl?: string;
  /** Display name for the uploaded file */
  imageFileName?: string;
  /** When true, pull the image from the connected `image_input` slot */
  imageFromInput?: boolean;
}

export interface ColorGradeNodeConfig {
  preset: 'none' | 'ugc-realism' | 'cinematic-warm' | 'cinematic-cool' | 'vintage-film' | 'desaturated' | 'high-contrast';
  temperature: number;    // -100 to +100 (color temp shift)
  tint: number;           // -100 to +100 (green-magenta shift)
  saturation: number;     // -100 to +100
  exposure: number;       // -100 to +100
  contrast: number;       // -100 to +100
  highlights: number;     // -100 to +100
  shadows: number;        // -100 to +100
  fade: number;           // 0 to +100 (lifts blacks)
  grain: number;          // 0 to +100 (film grain amount)
  vignette: number;       // 0 to +100 (corner darkening)
}

// Union for all configs
export type WorkflowNodeConfig =
  | RunnerNodeConfig
  | MediaNodeConfig
  | LLMNodeConfig
  | ImageGenerationNodeConfig
  | VideoGenerationNodeConfig
  | AudioGenerationNodeConfig
  | LipsyncNodeConfig
  | FaceSwapNodeConfig
  | ExportNodeConfig
  | ScriptGeneratorNodeConfig
  | InfluencerNodeConfig
  | PanelNodeConfig
  | UpscalerNodeConfig
  | SmartAdsGeneratorNodeConfig
  | CloneVideoNodeConfig
  | RemakeVideoNodeConfig
  | InfluencerSwapNodeConfig
  | ContentReferenceNodeConfig
  | YouTubeScraperNodeConfig
  | TikTokScraperNodeConfig
  | InstagramScraperNodeConfig
  | WebScraperNodeConfig
  | TextNoteNodeConfig
  | ChatNodeConfig
  | FileNodeConfig
  | LoopNodeConfig
  | AgentNodeConfig
  | VideoExtendNodeConfig
  | MirageNodeConfig
  | TextSplitterNodeConfig
  | ConditionalNodeConfig
  | DelayNodeConfig
  | WebhookNodeConfig
  | ApprovalGateNodeConfig
  | UgcGeneratorNodeConfig
  | AssemblyNodeConfig
  | AudioVideoMergeNodeConfig
  | VoiceIsolateNodeConfig
  | VoiceCloneNodeConfig
  | ColorGradeNodeConfig
  | ImageDeconstructionNodeConfig
  | PopupInjectorNodeConfig
  | OverlayVideoNodeConfig
  | BgRemovalNodeConfig
  | MusicGenerationNodeConfig;

// ---------------------------------------------------------------------------
// Per-Node Retry Config (overrides Runner global retry settings)
// ---------------------------------------------------------------------------

export interface NodeRetryConfig {
  enabled: boolean;
  maxRetries: number;       // 1-10
  baseBackoffMs: number;    // 500-30000ms
}

// ---------------------------------------------------------------------------
// React Flow Node Data
// ---------------------------------------------------------------------------

export interface WorkflowNodeData extends Record<string, unknown> {
  type: WorkflowNodeType;
  label: string;
  config: WorkflowNodeConfig;
  description?: string;
  icon?: string;
  isConfigured?: boolean;
  invertLogo?: boolean;
  isCollapsed?: boolean;
  customLabel?: string;
  retryConfig?: NodeRetryConfig;
  /** Persisted output from last execution (survives page reload) */
  lastOutput?: Record<string, unknown>;
  lastOutputAt?: string;
  /** Stamped on every config edit — drives "Run changed" (rerun only nodes
   *  edited since their last output, plus downstream dependents) */
  configUpdatedAt?: string;
}

export type WorkflowNode = Node<WorkflowNodeData>;
export type WorkflowEdge = Edge;

// ---------------------------------------------------------------------------
// ---------------------------------------------------------------------------
// Node Data Types — input slots & output types for connection system
// ---------------------------------------------------------------------------

export type NodeDataType = 'text' | 'image' | 'video' | 'audio' | 'any';

export interface NodeInputSlot {
  id: string;            // e.g., 'text_prompt', 'media', 'reference_image'
  label: string;         // e.g., "Text prompt", "Media & Files"
  accepts: NodeDataType[];
  multiple: boolean;     // Can accept multiple connections?
  optional: boolean;
  /** Short hint shown when empty, e.g. "Connect LLM, Script, or Text Note" */
  hint?: string;
}

export interface NodeOutputSlot {
  id: string;
  label: string;
  type: NodeDataType;
}

// Node Catalog Entry (for palette/toolbar)
// ---------------------------------------------------------------------------

export interface NodeCatalogEntry {
  type: WorkflowNodeType;
  label: string;
  description: string;
  icon: string;
  category: 'control' | 'input' | 'scraping' | 'generation' | 'processing' | 'output';
  defaultConfig: WorkflowNodeConfig;
  hasTarget: boolean;
  hasSource: boolean;
  /** Output data type this node produces */
  outputType?: NodeDataType;
  /** Named input slots for typed connections */
  inputSlots?: NodeInputSlot[];
  /** Named output slots (for nodes with multiple outputs like Text Splitter) */
  outputSlots?: NodeOutputSlot[];
  /** Hide from the add-node palette (deferred features) */
  hidden?: boolean;
}

// ---------------------------------------------------------------------------
// Execution Types (Phase 2)
// ---------------------------------------------------------------------------

export type NodeExecutionStatus =
  | 'idle'
  | 'pending'
  | 'running'
  | 'polling'
  | 'completed'
  | 'failed'
  | 'skipped'
  | 'retrying';

export interface NodeExecutionState {
  nodeId: string;
  status: NodeExecutionStatus;
  startedAt?: string;
  completedAt?: string;
  output?: Record<string, unknown>;
  error?: string;
  progress?: number;
  taskId?: string;
  retryCount?: number;
}

export interface WorkflowExecution {
  id: string;
  workflowId: string;
  userId: string;
  status: 'running' | 'completed' | 'failed' | 'cancelled';
  nodeStates: Record<string, NodeExecutionState>;
  iteration: number;
  startedAt: string;
  completedAt?: string;
  error?: string;
}
