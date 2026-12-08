// Kie.ai Video Generation Client
// Supports: Veo 3.1, Kling 3.0, Runway Gen 4, Grok Imagine, Hailuo, Seedance, and more

export interface VideoGenerationInput {
  prompt?: string;
  aspect_ratio?: string;
  n_frames?: string;
  size?: 'standard' | 'high';
  remove_watermark?: boolean;
  duration?: string;
  negative_prompt?: string;
  cfg_scale?: number;
  // For Image-to-Video
  image_urls?: string[];
  input_urls?: string[];
  // For Characters
  character_prompt?: string;
  character_id?: string;
  character_id_list?: string[];
  character_file_url?: string;
  safety_instruction?: string;
  sound?: boolean;
  // Kling 3.0 specific
  mode?: 'std' | 'pro';
  start_image_url?: string;
  end_image_url?: string;
  multi_shots?: boolean;
  // Grok specific
  resolution?: string;
  // Seedance specific
  fixed_lens?: boolean;
  generate_audio?: boolean;
  // Hailuo specific
  prompt_optimizer?: boolean;
  // Veo 3.1 specific (uses different endpoint)
  imageUrls?: string[];
  model?: string;
  generationType?: 'TEXT_2_VIDEO' | 'FIRST_AND_LAST_FRAMES_2_VIDEO' | 'REFERENCE_2_VIDEO';
  seeds?: number;
  enableTranslation?: boolean;
  watermark?: string;
  // Runway specific (uses different endpoint)
  quality?: string;
  aspectRatio?: string;
  imageUrl?: string;
  waterMark?: string;
}

// Which API endpoint group a model uses
// 'piapi' is a sentinel for models routed through PiAPI (https://piapi.ai)
// instead of Kie.ai — the dispatch happens before reaching the Kie client.
export type ApiEndpoint = 'market' | 'veo' | 'runway' | 'aleph' | 'piapi' | 'fal';

export interface VideoGenerationRequest {
  model: string;
  input: VideoGenerationInput;
  callBackUrl?: string;
}

export interface VideoGenerationResponse {
  code: number;
  msg: string;
  data: {
    taskId: string;
  };
}

export interface VideoStatusResponse {
  code: number;
  msg: string;
  data: {
    taskId: string;
    model: string;
    state: 'waiting' | 'success' | 'fail';
    param: string;
    resultJson?: string;
    failCode?: string;
    failMsg?: string;
    costTime?: number;
    completeTime?: number;
    createTime: number;
  };
}

export interface VideoModel {
  id: string;
  name: string;
  description: string;
  provider: string;
  quality: 'Premium' | 'High' | 'Standard';
  resolution: string;
  minDuration: number;
  maxDuration: number;
  defaultDuration: number;
  audioSupported: boolean;
  aspectRatios: string[];
  paramModel: string;
  apiEndpoint: ApiEndpoint;
  supportsNegativePrompt: boolean;
  supportsCfgScale: boolean;
  supportsImageInput: boolean;
  supportsCharacters: boolean;
  icon: string;
  costPerSecond?: number;
  // Per-model feature flags
  supportsMode?: boolean; // Kling 3.0 std/pro
  supportsSound?: boolean;
  supportsPromptOptimizer?: boolean; // Hailuo
  supportsFixedLens?: boolean; // Seedance
  supportsGenerateAudio?: boolean; // Seedance
  supportsResolution?: boolean; // Grok, Runway
  category?: 'text-to-video' | 'image-to-video' | 'video-to-video' | 'characters';
  /** Explicit duration steps shown in the UI. If omitted, derived from min/max. */
  durationSteps?: number[];
}

// ─── All Video Models ──────────────────────────────────────────
export const VIDEO_MODELS: VideoModel[] = [
  // ── Google Veo 3.1 ────────────────────────────────────────
  {
    id: 'veo-3-quality',
    name: 'Veo 3.1 Quality',
    description: 'Google flagship - highest fidelity with audio (~8s)',
    provider: 'Google',
    quality: 'Premium',
    resolution: '1080p-4K',
    minDuration: 8,
    maxDuration: 8,
    defaultDuration: 8,
    durationSteps: [8],
    audioSupported: true,
    aspectRatios: ['16:9', '9:16'],
    paramModel: 'veo3',
    apiEndpoint: 'veo',
    supportsNegativePrompt: false,
    supportsCfgScale: false,
    supportsImageInput: true,
    supportsCharacters: false,
    icon: '🌟',
    category: 'text-to-video',
  },
  {
    id: 'veo-3-fast',
    name: 'Veo 3.1 Fast',
    description: 'Google cost-efficient with strong visual quality (~8s)',
    provider: 'Google',
    quality: 'High',
    resolution: '1080p',
    minDuration: 8,
    maxDuration: 8,
    defaultDuration: 8,
    durationSteps: [8],
    audioSupported: true,
    aspectRatios: ['16:9', '9:16'],
    paramModel: 'veo3_fast',
    apiEndpoint: 'veo',
    supportsNegativePrompt: false,
    supportsCfgScale: false,
    supportsImageInput: true,
    supportsCharacters: false,
    icon: '⚡',
    category: 'text-to-video',
  },
  // Keep old ID for backwards compat
  {
    id: 'veo-3-pro',
    name: 'Google Veo 3 Pro',
    description: "Google's photorealistic video generation with 4K support",
    provider: 'Google',
    quality: 'Premium',
    resolution: '1080p-4K',
    minDuration: 5,
    maxDuration: 8,
    defaultDuration: 8,
    audioSupported: true,
    aspectRatios: ['16:9', '9:16'],
    paramModel: 'veo3',
    apiEndpoint: 'veo',
    supportsNegativePrompt: false,
    supportsCfgScale: false,
    supportsImageInput: false,
    supportsCharacters: false,
    icon: '🌟',
    category: 'text-to-video',
  },

  // ── Kling 3.0 (Kuaishou) ─────────────────────────────────
  {
    id: 'kling-3-standard',
    name: 'Kling 3.0 Standard',
    description: 'Latest Kling with element references and multi-shot',
    provider: 'Kuaishou',
    quality: 'High',
    resolution: '1080p',
    minDuration: 3,
    maxDuration: 15,
    defaultDuration: 5,
    durationSteps: [3, 5, 10, 15],
    audioSupported: true,
    aspectRatios: ['16:9', '9:16', '1:1'],
    paramModel: 'kling-3.0/video',
    apiEndpoint: 'market',
    supportsNegativePrompt: false,
    supportsCfgScale: false,
    supportsImageInput: true,
    supportsCharacters: false,
    supportsMode: true,
    supportsSound: true,
    icon: '🎬',
    category: 'text-to-video',
  },
  {
    id: 'kling-3-pro',
    name: 'Kling 3.0 Pro',
    description: 'Kling 3.0 in pro mode for higher quality output (via fal.ai)',
    provider: 'Kuaishou',
    quality: 'Premium',
    resolution: '1080p',
    minDuration: 3,
    maxDuration: 15,
    defaultDuration: 5,
    durationSteps: [3, 5, 10, 15],
    audioSupported: true,
    aspectRatios: ['16:9', '9:16', '1:1'],
    paramModel: 'kling-pro',
    apiEndpoint: 'fal',
    supportsNegativePrompt: false,
    supportsCfgScale: false,
    supportsImageInput: true,
    supportsCharacters: false,
    supportsMode: true,
    supportsSound: true,
    icon: '🎬',
    category: 'text-to-video',
  },

  // ── Kling 2.6 (Kuaishou) ─────────────────────────────────
  {
    id: 'kling-turbo',
    name: 'Kling 2.6 Turbo',
    description: 'Fast video generation with optional audio',
    provider: 'Kuaishou',
    quality: 'Standard',
    resolution: '720p-1080p',
    minDuration: 5,
    maxDuration: 10,
    defaultDuration: 5,
    durationSteps: [5, 10],
    audioSupported: true,
    aspectRatios: ['16:9', '9:16', '1:1'],
    paramModel: 'kling-2.6/text-to-video',
    apiEndpoint: 'market',
    supportsNegativePrompt: false,
    supportsCfgScale: false,
    supportsImageInput: false,
    supportsCharacters: false,
    icon: '⚡',
    category: 'text-to-video',
  },
  {
    id: 'kling-pro',
    name: 'Kling 2.6 Pro',
    description: 'High-quality video with native audio support',
    provider: 'Kuaishou',
    quality: 'High',
    resolution: '1080p',
    minDuration: 5,
    maxDuration: 10,
    defaultDuration: 5,
    durationSteps: [5, 10],
    audioSupported: true,
    aspectRatios: ['16:9', '9:16', '1:1'],
    paramModel: 'kling-2.6/text-to-video',
    apiEndpoint: 'market',
    supportsNegativePrompt: false,
    supportsCfgScale: false,
    supportsImageInput: false,
    supportsCharacters: false,
    icon: '🎥',
    category: 'text-to-video',
  },
  {
    id: 'kling-image-to-video',
    name: 'Kling Image-to-Video',
    description: 'Animate character images with Kling (supports photorealistic people)',
    provider: 'Kuaishou',
    quality: 'High',
    resolution: '1080p',
    minDuration: 5,
    maxDuration: 10,
    defaultDuration: 5,
    durationSteps: [5, 10],
    audioSupported: false,
    aspectRatios: ['16:9', '9:16', '1:1'],
    paramModel: 'kling-2.6/image-to-video',
    apiEndpoint: 'market',
    supportsNegativePrompt: true,
    supportsCfgScale: true,
    supportsImageInput: true,
    supportsCharacters: false,
    icon: '🎭',
    category: 'image-to-video',
  },
  {
    id: 'kling-scene-sequence',
    name: 'Kling Scene Sequence (30-60s)',
    description: 'Stitch multiple scenes for longer videos',
    provider: 'Kuaishou',
    quality: 'High',
    resolution: '1080p',
    minDuration: 30,
    maxDuration: 60,
    defaultDuration: 30,
    durationSteps: [30, 45, 60],
    audioSupported: false,
    aspectRatios: ['16:9', '9:16', '1:1'],
    paramModel: 'sequence',
    apiEndpoint: 'market',
    supportsNegativePrompt: false,
    supportsCfgScale: false,
    supportsImageInput: false,
    supportsCharacters: false,
    icon: '🎬',
    costPerSecond: 0.03,
    category: 'text-to-video',
  },

  // ── Runway ────────────────────────────────────────────────
  {
    id: 'runway-gen4',
    name: 'Runway Gen 4',
    description: 'Text-to-video and image-to-video with 720p/1080p',
    provider: 'Runway',
    quality: 'High',
    resolution: '720p-1080p',
    minDuration: 5,
    maxDuration: 10,
    defaultDuration: 5,
    durationSteps: [5, 10],
    audioSupported: false,
    aspectRatios: ['16:9', '9:16', '1:1', '4:3', '3:4'],
    paramModel: 'runway-gen4',
    apiEndpoint: 'runway',
    supportsNegativePrompt: false,
    supportsCfgScale: false,
    supportsImageInput: true,
    supportsCharacters: false,
    supportsResolution: true,
    icon: '🎬',
    category: 'text-to-video',
  },
  {
    id: 'runway-aleph',
    name: 'Runway Aleph',
    description: 'Video-to-video editing: restyle, add/remove objects',
    provider: 'Runway',
    quality: 'High',
    resolution: '1080p',
    minDuration: 5,
    maxDuration: 5,
    defaultDuration: 5,
    durationSteps: [5],
    audioSupported: false,
    aspectRatios: ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9'],
    paramModel: 'runway-aleph',
    apiEndpoint: 'aleph',
    supportsNegativePrompt: false,
    supportsCfgScale: false,
    supportsImageInput: false,
    supportsCharacters: false,
    icon: '✨',
    category: 'video-to-video',
  },

  // ── Grok Imagine (xAI) ───────────────────────────────────
  {
    id: 'grok-imagine',
    name: 'Grok Imagine Video',
    description: 'xAI text-to-video with up to 1080p resolution',
    provider: 'xAI',
    quality: 'High',
    resolution: '480p-1080p',
    minDuration: 4,
    maxDuration: 8,
    defaultDuration: 6,
    durationSteps: [4, 6, 8],
    audioSupported: false,
    aspectRatios: ['2:3', '16:9'],
    paramModel: 'grok-imagine/text-to-video',
    apiEndpoint: 'market',
    supportsNegativePrompt: false,
    supportsCfgScale: false,
    supportsImageInput: false,
    supportsCharacters: false,
    supportsResolution: true,
    icon: '🤖',
    category: 'text-to-video',
  },

  // ── Hailuo (MiniMax) ─────────────────────────────────────
  {
    id: 'hailuo-02-pro',
    name: 'Hailuo O2 Pro',
    description: 'High-quality text-to-video with prompt optimization (~6s)',
    provider: 'MiniMax',
    quality: 'Premium',
    resolution: '1080p',
    minDuration: 6,
    maxDuration: 6,
    defaultDuration: 6,
    durationSteps: [6],
    audioSupported: false,
    aspectRatios: ['16:9', '9:16', '1:1'],
    paramModel: 'hailuo/02-text-to-video-pro',
    apiEndpoint: 'market',
    supportsNegativePrompt: false,
    supportsCfgScale: false,
    supportsImageInput: false,
    supportsCharacters: false,
    supportsPromptOptimizer: true,
    icon: '🌊',
    category: 'text-to-video',
  },
  {
    id: 'hailuo-02-standard',
    name: 'Hailuo O2 Standard',
    description: 'Cost-effective text-to-video from MiniMax (~6s)',
    provider: 'MiniMax',
    quality: 'High',
    resolution: '720p-1080p',
    minDuration: 6,
    maxDuration: 6,
    defaultDuration: 6,
    durationSteps: [6],
    audioSupported: false,
    aspectRatios: ['16:9', '9:16', '1:1'],
    paramModel: 'hailuo/02-text-to-video-standard',
    apiEndpoint: 'market',
    supportsNegativePrompt: false,
    supportsCfgScale: false,
    supportsImageInput: false,
    supportsCharacters: false,
    supportsPromptOptimizer: true,
    icon: '🌊',
    category: 'text-to-video',
  },

  // ── Seedance (Bytedance) ──────────────────────────────────
  {
    id: 'seedance-pro',
    name: 'Seedance 1.5 Pro',
    description: 'Bytedance text/image-to-video with audio generation',
    provider: 'Bytedance',
    quality: 'High',
    resolution: '720p',
    minDuration: 5,
    maxDuration: 10,
    defaultDuration: 8,
    durationSteps: [5, 8, 10],
    audioSupported: true,
    aspectRatios: ['16:9', '9:16', '1:1'],
    paramModel: 'bytedance/seedance-1.5-pro',
    apiEndpoint: 'market',
    supportsNegativePrompt: false,
    supportsCfgScale: false,
    supportsImageInput: true,
    supportsCharacters: false,
    supportsFixedLens: true,
    supportsGenerateAudio: true,
    icon: '🌱',
    category: 'text-to-video',
  },

  // ── Seedance 2 (Bytedance, via PiAPI) ─────────────────────
  {
    id: 'seedance-2',
    name: 'Seedance 2',
    description: 'Bytedance Seedance 2 via PiAPI. Up to 15s, image + audio + video reference modes.',
    provider: 'Bytedance',
    quality: 'Premium',
    resolution: '1080p',
    minDuration: 4,
    maxDuration: 15,
    defaultDuration: 8,
    durationSteps: [4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
    audioSupported: true,
    aspectRatios: ['9:16', '16:9', '1:1', '4:3', '3:4', '21:9'],
    paramModel: 'seedance-2',
    apiEndpoint: 'piapi',
    supportsNegativePrompt: false,
    supportsCfgScale: false,
    supportsImageInput: true,
    supportsCharacters: false,
    supportsGenerateAudio: true,
    icon: '🌿',
    category: 'text-to-video',
  },
  {
    id: 'seedance-2-fast',
    name: 'Seedance 2 Fast',
    description: 'Faster/cheaper Seedance 2 variant via PiAPI ($0.08/sec). Same modes and aspect ratios.',
    provider: 'Bytedance',
    quality: 'High',
    resolution: '1080p',
    minDuration: 4,
    maxDuration: 15,
    defaultDuration: 8,
    durationSteps: [4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
    audioSupported: true,
    aspectRatios: ['9:16', '16:9', '1:1', '4:3', '3:4', '21:9'],
    paramModel: 'seedance-2-fast',
    apiEndpoint: 'piapi',
    supportsNegativePrompt: false,
    supportsCfgScale: false,
    supportsImageInput: true,
    supportsCharacters: false,
    supportsGenerateAudio: true,
    icon: '🌿',
    category: 'text-to-video',
  },
];

export class KieAiClient {
  private apiKey: string;
  private baseUrl: string;

  constructor(apiKey?: string) {
    this.apiKey = apiKey || '';
    this.baseUrl = 'https://api.kie.ai/api/v1';
  }

  // Set API key dynamically (for user-provided keys)
  setApiKey(apiKey: string) {
    this.apiKey = apiKey;
  }

  private async makeRequest<T>(url: string, options: RequestInit = {}): Promise<T> {
    if (!this.apiKey) {
      throw new Error('Kie.ai API key not configured. Please add your API key in Settings.');
    }

    const headers = {
      'Authorization': `Bearer ${this.apiKey}`,
      'Content-Type': 'application/json',
      ...options.headers,
    };

    console.log(`[Kie.ai] Making request to ${this.baseUrl}${url}`);

    const response = await fetch(`${this.baseUrl}${url}`, {
      ...options,
      headers,
    });

    const data = await response.json();

    console.log(`[Kie.ai] Response:`, { status: response.status, code: data.code, msg: data.msg });

    if (!response.ok || data.code !== 200) {
      const errorMsg = data.msg || `API error: ${response.status}`;

      if (response.status === 401 || data.code === 401) {
        throw new Error('Invalid API key. Please check your KIE_AI_API_KEY.');
      }
      if (response.status === 402 || data.code === 402) {
        throw new Error('Insufficient balance. Please top up your Kie.ai account.');
      }
      if (response.status === 429 || data.code === 429) {
        throw new Error('Rate limit exceeded. Please try again later.');
      }

      throw new Error(errorMsg);
    }

    return data;
  }

  async createVideoGeneration(request: VideoGenerationRequest): Promise<VideoGenerationResponse> {
    console.log('[Kie.ai] Creating video task:', {
      model: request.model,
      hasImageUrls: !!request.input.image_urls,
      hasCharacterId: !!request.input.character_id,
      promptLength: request.input.prompt?.length,
    });

    // Route to correct endpoint based on model
    const model = VIDEO_MODELS.find(m => m.paramModel === request.model || m.id === request.model);
    const endpoint = model?.apiEndpoint || 'market';

    if (endpoint === 'veo') {
      return this.createVeoGeneration(request);
    }
    if (endpoint === 'runway') {
      return this.createRunwayGeneration(request);
    }
    if (endpoint === 'aleph') {
      return this.createAlephGeneration(request);
    }

    return this.makeRequest<VideoGenerationResponse>('/jobs/createTask', {
      method: 'POST',
      body: JSON.stringify(request),
    });
  }

  // Veo 3.1 uses a separate endpoint structure
  private async createVeoGeneration(request: VideoGenerationRequest): Promise<VideoGenerationResponse> {
    const { prompt, aspect_ratio, imageUrls, image_urls, generationType, seeds, enableTranslation, watermark } = request.input;
    const body: Record<string, unknown> = {
      prompt,
      model: request.model, // 'veo3' or 'veo3_fast'
      aspect_ratio: aspect_ratio || '16:9',
      enableTranslation: enableTranslation ?? true,
    };
    if (imageUrls?.length || image_urls?.length) {
      body.imageUrls = imageUrls || image_urls;
      body.generationType = generationType || 'FIRST_AND_LAST_FRAMES_2_VIDEO';
    }
    if (seeds) body.seeds = seeds;
    if (watermark) body.watermark = watermark;
    if (request.callBackUrl) body.callBackUrl = request.callBackUrl;

    return this.makeRequest<VideoGenerationResponse>('/veo/generate', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  // Runway Gen 4 uses a separate endpoint structure
  private async createRunwayGeneration(request: VideoGenerationRequest): Promise<VideoGenerationResponse> {
    const { prompt, duration, quality, aspectRatio, aspect_ratio, imageUrl, image_urls, waterMark } = request.input;
    const body: Record<string, unknown> = {
      prompt,
      duration: Number(duration) || 5,
      quality: quality || '720p',
      aspectRatio: aspectRatio || aspect_ratio || '16:9',
      waterMark: waterMark ?? '',
    };
    if (imageUrl) body.imageUrl = imageUrl;
    else if (image_urls?.length) body.imageUrl = image_urls[0];
    if (request.callBackUrl) body.callBackUrl = request.callBackUrl;

    return this.makeRequest<VideoGenerationResponse>('/runway/generate', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  // Runway Aleph uses its own endpoint
  private async createAlephGeneration(request: VideoGenerationRequest): Promise<VideoGenerationResponse> {
    const { prompt, imageUrl, image_urls, aspectRatio, aspect_ratio, waterMark } = request.input;
    const videoUrl = imageUrl || (image_urls?.length ? image_urls[0] : undefined);
    if (!videoUrl) throw new Error('Runway Aleph requires a videoUrl input');

    const body: Record<string, unknown> = {
      prompt,
      videoUrl,
      aspectRatio: aspectRatio || aspect_ratio || '16:9',
      waterMark: waterMark ?? '',
    };
    if (request.callBackUrl) body.callBackUrl = request.callBackUrl;

    return this.makeRequest<VideoGenerationResponse>('/aleph/generate', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  async createImageToVideo(imageUrl: string, prompt: string, duration: number = 5, aspectRatio: string = '9:16'): Promise<{ taskId: string }> {
    const request: VideoGenerationRequest = {
      model: 'kling-2.6/image-to-video',
      input: {
        prompt,
        image_urls: [imageUrl],
        duration: String(duration),
        aspect_ratio: aspectRatio as '16:9' | '9:16' | '1:1',
        negative_prompt: 'blur, distort, low quality, artifacts, shaky camera',
        cfg_scale: 0.5,
        sound: false,
      },
    };

    const response = await this.createVideoGeneration(request);
    return { taskId: response.data.taskId };
  }

  async getVideoStatus(taskId: string, apiEndpoint?: ApiEndpoint): Promise<VideoStatusResponse> {
    // Each endpoint type has a different URL and response format.
    // We normalize everything into our VideoStatusResponse shape.

    if (apiEndpoint === 'veo') {
      // Veo: /veo/record-info — uses successFlag (0=generating, 1=success, 2=failed, 3=gen failed)
      // Video URL in data.response.resultUrls[0]
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const raw = await this.makeRequest<any>(`/veo/record-info?taskId=${taskId}`, { method: 'GET' });
      const d = raw.data || {};
      const successFlag = d.successFlag ?? 0;
      const state: 'waiting' | 'success' | 'fail' =
        successFlag === 1 ? 'success' : (successFlag >= 2 ? 'fail' : 'waiting');
      // Build resultJson from the response object so downstream extraction works
      const resultJson = d.response ? JSON.stringify(d.response) : undefined;
      return {
        code: raw.code, msg: raw.msg,
        data: {
          taskId, model: '', state,
          param: d.paramJson || '',
          resultJson,
          failMsg: d.errorMessage || undefined,
          createTime: d.createTime ? new Date(d.createTime).getTime() : Date.now(),
        },
      };
    }

    if (apiEndpoint === 'runway') {
      // Runway Gen 4: /runway/record-detail — uses data.state (success/fail/waiting)
      // Video URL in data.videoInfo.videoUrl
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const raw = await this.makeRequest<any>(`/runway/record-detail?taskId=${taskId}`, { method: 'GET' });
      const d = raw.data || {};
      const videoUrl = d.videoInfo?.videoUrl;
      const resultJson = videoUrl ? JSON.stringify({ resultObject: { videoUrl } }) : undefined;
      return {
        code: raw.code, msg: raw.msg,
        data: {
          taskId, model: '', state: d.state || 'waiting',
          param: d.generateParam ? JSON.stringify(d.generateParam) : '',
          resultJson: d.state === 'success' ? resultJson : undefined,
          failMsg: d.failMsg || undefined,
          createTime: d.generateTime ? new Date(d.generateTime).getTime() : Date.now(),
        },
      };
    }

    if (apiEndpoint === 'aleph') {
      // Aleph: /aleph/record-info — uses successFlag (0/1/2/3)
      // Video URL in data.response.resultVideoUrl
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const raw = await this.makeRequest<any>(`/aleph/record-info?taskId=${taskId}`, { method: 'GET' });
      const d = raw.data || {};
      const successFlag = d.successFlag ?? 0;
      const state: 'waiting' | 'success' | 'fail' =
        successFlag === 1 ? 'success' : (successFlag >= 2 ? 'fail' : 'waiting');
      const videoUrl = d.response?.resultVideoUrl;
      const resultJson = videoUrl
        ? JSON.stringify({ resultObject: { videoUrl } })
        : (d.response ? JSON.stringify(d.response) : undefined);
      return {
        code: raw.code, msg: raw.msg,
        data: {
          taskId, model: '', state,
          param: d.paramJson || '',
          resultJson,
          failMsg: d.errorMessage || undefined,
          createTime: d.createTime ? new Date(d.createTime).getTime() : Date.now(),
        },
      };
    }

    // Market models (Kling, Hailuo, Seedance, Grok): /jobs/recordInfo
    // Uses data.state (waiting/success/fail), data.resultJson
    return this.makeRequest<VideoStatusResponse>(`/jobs/recordInfo?taskId=${taskId}`, { method: 'GET' });
  }


  async waitForCompletion(
    taskId: string,
    maxWaitTime: number = 600000,
    pollInterval: number = 5000,
    onProgress?: (status: VideoStatusResponse) => void,
    apiEndpoint?: ApiEndpoint,
  ): Promise<VideoStatusResponse> {
    const startTime = Date.now();

    while (Date.now() - startTime < maxWaitTime) {
      const status = await this.getVideoStatus(taskId, apiEndpoint);

      if (onProgress) {
        onProgress(status);
      }

      if (status.data.state === 'success' || status.data.state === 'fail') {
        return status;
      }

      await new Promise((resolve) => setTimeout(resolve, pollInterval));
    }

    throw new Error(`Video generation timed out after ${maxWaitTime / 1000}s`);
  }

  buildRequest(params: {
    modelId: string;
    prompt: string;
    aspectRatio: string;
    duration: number;
    quality?: 'standard' | 'high' | '720p' | '1080p';
    removeWatermark?: boolean;
    callbackUrl?: string;
    imageUrls?: string[];
    characterId?: string;
    // New model-specific params
    mode?: 'std' | 'pro';
    sound?: boolean;
    resolution?: string;
    promptOptimizer?: boolean;
    fixedLens?: boolean;
    generateAudio?: boolean;
    startImageUrl?: string;
    endImageUrl?: string;
  }): VideoGenerationRequest {
    const model = this.getModelById(params.modelId);
    if (!model) {
      throw new Error(`Unknown model: ${params.modelId}`);
    }

    const duration = Math.max(model.minDuration, Math.min(model.maxDuration, params.duration));

    let aspectRatio: string;
    if (model.aspectRatios.includes('portrait') || model.aspectRatios.includes('landscape')) {
      aspectRatio = params.aspectRatio === '9:16' ? 'portrait' : 'landscape';
    } else {
      aspectRatio = params.aspectRatio;
    }

    const input: VideoGenerationInput = {
      prompt: params.prompt,
      aspect_ratio: aspectRatio,
      remove_watermark: params.removeWatermark ?? true,
    };

    // ── Veo 3.1 models ────────────────────────────────────
    if (model.apiEndpoint === 'veo') {
      if (params.imageUrls?.length) {
        input.imageUrls = params.imageUrls;
        input.generationType = params.imageUrls.length >= 2
          ? 'FIRST_AND_LAST_FRAMES_2_VIDEO'
          : 'REFERENCE_2_VIDEO';
      }
      input.enableTranslation = true;
    }

    // ── Kling 3.0 ─────────────────────────────────────────
    else if (model.id.startsWith('kling-3')) {
      input.duration = String(duration);
      input.mode = params.mode || (model.id.includes('pro') ? 'pro' : 'std');
      input.sound = params.sound ?? true;
      input.multi_shots = false;
      if (params.imageUrls?.length) {
        input.image_urls = params.imageUrls;
      }
      if (params.startImageUrl) {
        input.start_image_url = params.startImageUrl;
      }
      if (params.endImageUrl) {
        input.end_image_url = params.endImageUrl;
      }
    }

    // ── Kling 2.6 ─────────────────────────────────────────
    else if (model.id.startsWith('kling')) {
      input.duration = String(duration);
      if (model.supportsNegativePrompt) {
        input.negative_prompt = 'blur, distort, low quality, artifacts, shaky camera, watermark, text overlay';
        input.cfg_scale = 0.5;
      }
      if (params.imageUrls?.length) {
        input.image_urls = params.imageUrls;
      }
    }

    // ── Runway Gen 4 ──────────────────────────────────────
    else if (model.apiEndpoint === 'runway') {
      input.duration = String(duration);
      input.quality = params.resolution || params.quality || '720p';
      input.aspectRatio = aspectRatio;
      input.waterMark = '';
      if (params.imageUrls?.length) {
        input.imageUrl = params.imageUrls[0];
      }
    }

    // ── Runway Aleph (video-to-video) ─────────────────────
    else if (model.apiEndpoint === 'aleph') {
      input.aspectRatio = aspectRatio;
      input.waterMark = '';
    }

    // ── Grok Imagine ──────────────────────────────────────
    else if (model.id === 'grok-imagine') {
      input.duration = String(duration);
      input.resolution = params.resolution || '480p';
      input.mode = 'normal' as 'std';
    }

    // ── Hailuo ────────────────────────────────────────────
    else if (model.id.startsWith('hailuo')) {
      input.prompt_optimizer = params.promptOptimizer ?? true;
    }

    // ── Seedance ──────────────────────────────────────────
    else if (model.id.startsWith('seedance')) {
      input.duration = String(duration);
      input.resolution = params.resolution || '720p';
      input.fixed_lens = params.fixedLens ?? false;
      input.generate_audio = params.generateAudio ?? false;
      if (params.imageUrls?.length) {
        input.input_urls = params.imageUrls;
      }
    }

    // Add character ID if provided
    if (params.characterId) {
      input.character_id = params.characterId;
    }
    if (params.characterId && model.supportsCharacters) {
      input.character_id_list = [params.characterId];
    }

    return {
      model: model.paramModel,
      input,
      callBackUrl: params.callbackUrl,
    };
  }

  getModelById(id: string): VideoModel | undefined {
    return VIDEO_MODELS.find((model) => model.id === id);
  }

  getAllModels(): VideoModel[] {
    return VIDEO_MODELS;
  }

  getModelsWithImageSupport(): VideoModel[] {
    return VIDEO_MODELS.filter((m) => m.supportsImageInput);
  }

  isConfigured(): boolean {
    return !!this.apiKey && this.apiKey.length > 10;
  }
}

export const kieAiClient = new KieAiClient();

export function extractVideoUrls(resultJson: string | undefined): string[] {
  if (!resultJson) return [];

  try {
    const result = JSON.parse(resultJson);
    if (result.resultUrls && Array.isArray(result.resultUrls)) {
      return result.resultUrls;
    }
  } catch {
    console.warn('Failed to parse resultJson');
  }

  return [];
}
