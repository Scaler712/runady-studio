/**
 * Shared fal.ai API client for queue-based model execution.
 * Handles: submit → poll → result for any fal.ai model.
 * Used by video generation, image generation, and future fal models.
 */

const FAL_QUEUE_URL = 'https://queue.fal.run';
const FAL_RUN_URL = 'https://fal.run';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface FalQueueResponse {
  request_id: string;
  response_url: string;
  status_url: string;
  cancel_url: string;
}

export interface FalStatusResponse {
  status: 'IN_QUEUE' | 'IN_PROGRESS' | 'COMPLETED' | 'FAILED';
  response_url?: string;
  logs?: Array<{ message: string; timestamp?: string }>;
}

export interface FalSubmitOptions {
  /** fal.ai model endpoint, e.g. 'fal-ai/veo3' */
  endpoint: string;
  /** Input payload for the model */
  input: Record<string, unknown>;
  /** fal.ai API key */
  apiKey: string;
  /** Optional webhook URL */
  webhookUrl?: string;
}

export interface FalPollOptions {
  endpoint: string;
  requestId: string;
  apiKey: string;
  /** Poll interval in ms (default: 5000) */
  pollInterval?: number;
  /** Max wait time in ms (default: 600000 = 10 min) */
  maxWait?: number;
  /** Optional callback for status updates */
  onStatus?: (status: string, logs?: Array<{ message: string }>) => void;
}

// ---------------------------------------------------------------------------
// Core Functions
// ---------------------------------------------------------------------------

/**
 * Submit a job to fal.ai's queue.
 */
export async function falQueueSubmit(opts: FalSubmitOptions): Promise<FalQueueResponse> {
  const { endpoint, input, apiKey, webhookUrl } = opts;

  const body: Record<string, unknown> = { ...input };
  if (webhookUrl) {
    body.webhook_url = webhookUrl;
  }

  console.log(`[fal.ai] Submitting to ${endpoint}`);

  const response = await fetch(`${FAL_QUEUE_URL}/${endpoint}`, {
    method: 'POST',
    headers: {
      'Authorization': `Key ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const errText = await response.text();
    console.error(`[fal.ai] Submit error ${response.status}:`, errText);
    throw new Error(`fal.ai submit failed (${response.status}): ${errText}`);
  }

  const data = await response.json();
  console.log(`[fal.ai] Queue submitted: requestId=${data.request_id}`);
  return data as FalQueueResponse;
}

/**
 * Check the status of a queued job.
 * Uses the status_url returned by the submit response when available,
 * otherwise constructs the URL from the endpoint and request ID.
 */
export async function falQueueStatus(
  endpointOrStatusUrl: string,
  requestId: string,
  apiKey: string,
): Promise<FalStatusResponse> {
  // If a full URL was passed (starts with http), use it directly
  const url = endpointOrStatusUrl.startsWith('http')
    ? endpointOrStatusUrl
    : `${FAL_QUEUE_URL}/${endpointOrStatusUrl}/requests/${requestId}/status`;

  const response = await fetch(url, {
    method: 'GET',
    headers: { 'Authorization': `Key ${apiKey}` },
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`fal.ai status check failed (${response.status}): ${errText}`);
  }

  return response.json() as Promise<FalStatusResponse>;
}

/**
 * Fetch the completed result of a queued job.
 * Uses the response_url returned by the submit response when available.
 */
export async function falQueueResult<T = Record<string, unknown>>(
  endpointOrResponseUrl: string,
  requestId: string,
  apiKey: string,
): Promise<T> {
  // If a full URL was passed (starts with http), use it directly
  const url = endpointOrResponseUrl.startsWith('http')
    ? endpointOrResponseUrl
    : `${FAL_QUEUE_URL}/${endpointOrResponseUrl}/requests/${requestId}`;

  const response = await fetch(url, {
    method: 'GET',
    headers: { 'Authorization': `Key ${apiKey}` },
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`fal.ai result fetch failed (${response.status}): ${errText}`);
  }

  return response.json() as Promise<T>;
}

/**
 * Submit and poll until completion. Returns the final result.
 * This is the primary function for most use cases.
 */
export async function falRunAndWait<T = Record<string, unknown>>(
  opts: FalSubmitOptions & {
    pollInterval?: number;
    maxWait?: number;
    onStatus?: (status: string, logs?: Array<{ message: string }>) => void;
  },
): Promise<T> {
  const {
    endpoint,
    input,
    apiKey,
    pollInterval = 5000,
    maxWait = 600000,
    onStatus,
  } = opts;

  // Submit
  const queue = await falQueueSubmit({ endpoint, input, apiKey });
  const { request_id, status_url, response_url } = queue;

  console.log(`[fal.ai] Queue response: requestId=${request_id}, status_url=${status_url}, response_url=${response_url}`);

  // Poll — use status_url from submit response (avoids 405 issues with constructed URLs)
  const statusTarget = status_url || endpoint;
  const responseTarget = response_url || endpoint;

  const startTime = Date.now();
  let lastStatus = '';

  while (Date.now() - startTime < maxWait) {
    await sleep(pollInterval);

    const status = await falQueueStatus(statusTarget, request_id, apiKey);

    if (status.status !== lastStatus) {
      console.log(`[fal.ai] ${endpoint} [${request_id}]: ${status.status}`);
      lastStatus = status.status;
      onStatus?.(status.status, status.logs);
    }

    if (status.status === 'COMPLETED') {
      return falQueueResult<T>(responseTarget, request_id, apiKey);
    }

    if (status.status === 'FAILED') {
      throw new Error(`fal.ai job failed (${endpoint}, ${request_id})`);
    }
  }

  throw new Error(`fal.ai job timed out after ${maxWait / 1000}s (${endpoint}, ${request_id})`);
}

/**
 * Synchronous run (for models that support it, like upscale).
 * Uses fal.run instead of queue.
 */
export async function falRunSync<T = Record<string, unknown>>(
  endpoint: string,
  input: Record<string, unknown>,
  apiKey: string,
): Promise<T> {
  const response = await fetch(`${FAL_RUN_URL}/${endpoint}`, {
    method: 'POST',
    headers: {
      'Authorization': `Key ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(input),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`fal.ai sync run failed (${response.status}): ${errText}`);
  }

  return response.json() as Promise<T>;
}

// ---------------------------------------------------------------------------
// Model Registry — maps our model IDs to fal.ai endpoints
// ---------------------------------------------------------------------------

export interface FalModelDef {
  id: string;
  label: string;
  falEndpoint: string;
  type: 'text_to_video' | 'image_to_video' | 'reference_to_video' | 'text_to_image';
  durations: number[];
  defaultDuration: number;
  aspectRatios: string[];
  defaultAspectRatio: string;
  /** How aspect ratio is formatted in the fal.ai input */
  aspectRatioFormat: 'ratio' | 'orientation';
  /** How duration is formatted in the fal.ai input */
  durationFormat: 'seconds_string' | 'seconds_number' | 'string_with_s';
  /** Additional default input params */
  defaultParams?: Record<string, unknown>;
  /** Field to extract video URL from response */
  videoUrlPath: string;
  /** Seedance 2.0 I2V flag — maps startImageUrl→image_url, endImageUrl→end_image_url */
  usesStartEndFrame?: boolean;
  /** Whether this model supports reference arrays (image_urls, video_urls, audio_urls) */
  supportsReferences?: boolean;
  /** Kling 3.0 Custom Multi-Shot — accepts multi_prompt[] + shot_type */
  supportsMultiShot?: boolean;
  /** Kling 3.0 Element Reference — accepts elements[] for facial binding */
  supportsElements?: boolean;
  /** Whether this model accepts a top-level negative_prompt field */
  supportsNegativePrompt?: boolean;
  /** Whether this model accepts a top-level voice_id field (not Kling 3.0 — that's prompt-level) */
  supportsVoiceId?: boolean;
  /** Seedance R2V (Omni) — max @Image references the model accepts in image_urls[] */
  maxRefImages?: number;
  /** Seedance R2V (Omni) — max @Video references the model accepts in video_urls[] */
  maxRefVideos?: number;
  /** Seedance R2V (Omni) — max @Audio references the model accepts in audio_urls[] (total ≤15s) */
  maxRefAudio?: number;
  /** Seedance R2V (Omni) — model clones a voice from @Audio1..N reference clips */
  supportsVoiceClone?: boolean;
  /** Seedance R2V (Omni) — prompt uses @Image1..N / @Video1..N / @Audio1..N tokens */
  supportsTokenizedRefs?: boolean;
}

export const FAL_VIDEO_MODELS: FalModelDef[] = [
  // --- Veo 3 ---
  {
    id: 'veo-3',
    label: 'Veo 3',
    falEndpoint: 'fal-ai/veo3',
    type: 'text_to_video',
    durations: [4, 6, 8],
    defaultDuration: 8,
    aspectRatios: ['9:16', '16:9'],
    defaultAspectRatio: '16:9',
    aspectRatioFormat: 'ratio',
    durationFormat: 'string_with_s',
    defaultParams: { generate_audio: true, resolution: '720p' },
    videoUrlPath: 'video.url',
  },
  {
    id: 'veo-3-fast',
    label: 'Veo 3 Fast',
    falEndpoint: 'fal-ai/veo3/fast',
    type: 'text_to_video',
    durations: [4, 6, 8],
    defaultDuration: 8,
    aspectRatios: ['9:16', '16:9'],
    defaultAspectRatio: '16:9',
    aspectRatioFormat: 'ratio',
    durationFormat: 'string_with_s',
    defaultParams: { generate_audio: true, resolution: '720p' },
    videoUrlPath: 'video.url',
  },
  {
    id: 'veo-3-i2v',
    label: 'Veo 3 Image-to-Video',
    falEndpoint: 'fal-ai/veo3/image-to-video',
    type: 'image_to_video',
    durations: [4, 6, 8],
    defaultDuration: 8,
    aspectRatios: ['9:16', '16:9'],
    defaultAspectRatio: '16:9',
    aspectRatioFormat: 'ratio',
    durationFormat: 'string_with_s',
    defaultParams: { generate_audio: true, resolution: '720p' },
    videoUrlPath: 'video.url',
  },
  {
    id: 'veo-3.1',
    label: 'Veo 3.1',
    falEndpoint: 'fal-ai/veo3.1/image-to-video',
    type: 'image_to_video',
    durations: [4, 6, 8],
    defaultDuration: 8,
    aspectRatios: ['9:16', '16:9'],
    defaultAspectRatio: '16:9',
    aspectRatioFormat: 'ratio',
    durationFormat: 'string_with_s',
    defaultParams: { generate_audio: true, resolution: '1080p' },
    videoUrlPath: 'video.url',
  },
  {
    id: 'veo-3.1-ref',
    label: 'Veo 3.1 Reference-to-Video',
    falEndpoint: 'fal-ai/veo3.1/reference-to-video',
    type: 'reference_to_video',
    durations: [8],
    defaultDuration: 8,
    aspectRatios: ['16:9', '9:16'],
    defaultAspectRatio: '9:16',
    aspectRatioFormat: 'ratio',
    durationFormat: 'string_with_s',
    defaultParams: { generate_audio: true, resolution: '1080p' },
    videoUrlPath: 'video.url',
    supportsReferences: true,
    maxRefImages: 3,
  },

  // --- Kling ---
  {
    id: 'kling-pro',
    label: 'Kling v3 Pro',
    falEndpoint: 'fal-ai/kling-video/v3/pro/text-to-video',
    type: 'text_to_video',
    durations: [5, 10, 15],
    defaultDuration: 5,
    aspectRatios: ['9:16', '16:9', '1:1'],
    defaultAspectRatio: '9:16',
    aspectRatioFormat: 'ratio',
    durationFormat: 'seconds_number',
    defaultParams: { generate_audio: true },
    videoUrlPath: 'video.url',
    supportsMultiShot: true,
    supportsElements: true,
    supportsNegativePrompt: true,
  },
  {
    id: 'kling-standard',
    label: 'Kling v3 Standard',
    falEndpoint: 'fal-ai/kling-video/v3/standard/text-to-video',
    type: 'text_to_video',
    durations: [5, 10, 15],
    defaultDuration: 5,
    aspectRatios: ['9:16', '16:9', '1:1'],
    defaultAspectRatio: '9:16',
    aspectRatioFormat: 'ratio',
    durationFormat: 'seconds_number',
    defaultParams: { generate_audio: true },
    videoUrlPath: 'video.url',
    supportsMultiShot: true,
    supportsElements: true,
    supportsNegativePrompt: true,
  },
  // --- Seedance 2.0 (Bytedance) ---
  {
    id: 'seedance-2',
    label: 'Seedance 2 Text-to-Video',
    falEndpoint: 'bytedance/seedance-2.0/text-to-video',
    type: 'text_to_video',
    durations: [4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
    defaultDuration: 5,
    aspectRatios: ['21:9', '16:9', '4:3', '1:1', '3:4', '9:16'],
    defaultAspectRatio: '16:9',
    aspectRatioFormat: 'ratio',
    durationFormat: 'seconds_string',
    defaultParams: { generate_audio: true, resolution: '720p' },
    videoUrlPath: 'video.url',
  },
  {
    id: 'seedance-2-fast',
    label: 'Seedance 2 Fast Text-to-Video',
    falEndpoint: 'bytedance/seedance-2.0/fast/text-to-video',
    type: 'text_to_video',
    durations: [4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
    defaultDuration: 5,
    aspectRatios: ['21:9', '16:9', '4:3', '1:1', '3:4', '9:16'],
    defaultAspectRatio: '16:9',
    aspectRatioFormat: 'ratio',
    durationFormat: 'seconds_string',
    defaultParams: { generate_audio: true, resolution: '720p' },
    videoUrlPath: 'video.url',
  },
  {
    id: 'seedance-2-i2v',
    label: 'Seedance 2 Image-to-Video',
    falEndpoint: 'bytedance/seedance-2.0/image-to-video',
    type: 'image_to_video',
    durations: [5, 10],
    defaultDuration: 5,
    aspectRatios: ['16:9', '9:16', '1:1'],
    defaultAspectRatio: '16:9',
    aspectRatioFormat: 'ratio',
    durationFormat: 'seconds_string',
    defaultParams: { generate_audio: true },
    videoUrlPath: 'video.url',
    usesStartEndFrame: true,
  },
  {
    id: 'seedance-2-i2v-fast',
    label: 'Seedance 2 Fast Image-to-Video',
    falEndpoint: 'bytedance/seedance-2.0/fast/image-to-video',
    type: 'image_to_video',
    durations: [5, 10],
    defaultDuration: 5,
    aspectRatios: ['16:9', '9:16', '1:1'],
    defaultAspectRatio: '16:9',
    aspectRatioFormat: 'ratio',
    durationFormat: 'seconds_string',
    defaultParams: { generate_audio: true },
    videoUrlPath: 'video.url',
    usesStartEndFrame: true,
  },
  {
    id: 'seedance-2-ref',
    label: 'Seedance 2 Reference-to-Video',
    falEndpoint: 'bytedance/seedance-2.0/reference-to-video',
    type: 'reference_to_video',
    durations: [4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
    defaultDuration: 5,
    aspectRatios: ['21:9', '16:9', '4:3', '1:1', '3:4', '9:16'],
    defaultAspectRatio: '16:9',
    aspectRatioFormat: 'ratio',
    durationFormat: 'seconds_string',
    defaultParams: { generate_audio: true, resolution: '720p' },
    videoUrlPath: 'video.url',
    supportsReferences: true,
    maxRefImages: 9,
    maxRefVideos: 3,
    maxRefAudio: 3,
    supportsVoiceClone: true,
    supportsTokenizedRefs: true,
  },
  {
    id: 'seedance-2-ref-fast',
    label: 'Seedance 2 Fast Reference-to-Video',
    falEndpoint: 'bytedance/seedance-2.0/fast/reference-to-video',
    type: 'reference_to_video',
    durations: [4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
    defaultDuration: 5,
    aspectRatios: ['21:9', '16:9', '4:3', '1:1', '3:4', '9:16'],
    defaultAspectRatio: '16:9',
    aspectRatioFormat: 'ratio',
    durationFormat: 'seconds_string',
    defaultParams: { generate_audio: true, resolution: '720p' },
    videoUrlPath: 'video.url',
    supportsReferences: true,
    maxRefImages: 9,
    maxRefVideos: 3,
    maxRefAudio: 3,
    supportsVoiceClone: true,
    supportsTokenizedRefs: true,
  },

  {
    id: 'kling-i2v',
    label: 'Kling O3 Image-to-Video',
    falEndpoint: 'fal-ai/kling-video/o3/standard/image-to-video',
    type: 'image_to_video',
    durations: [5, 10, 15],
    defaultDuration: 5,
    aspectRatios: ['9:16', '16:9', '1:1'],
    defaultAspectRatio: '9:16',
    aspectRatioFormat: 'ratio',
    durationFormat: 'seconds_string',
    defaultParams: { generate_audio: true },
    videoUrlPath: 'video.url',
  },
];

/**
 * Look up a model definition by our internal model ID.
 */
export function getFalVideoModel(modelId: string): FalModelDef | undefined {
  return FAL_VIDEO_MODELS.find((m) => m.id === modelId);
}

/**
 * Build fal.ai input payload from our model config and user params.
 */
export function buildFalVideoInput(
  model: FalModelDef,
  params: {
    prompt: string;
    duration?: number;
    aspectRatio?: string;
    imageUrl?: string;
    generateAudio?: boolean;
    startImageUrl?: string;
    endImageUrl?: string;
    imageUrls?: string[];
    videoUrls?: string[];
    audioUrls?: string[];
    negativePrompt?: string;
    voiceIds?: { id: string; label: string }[];
    shots?: { prompt: string; duration: number }[];
    shotType?: 'customize' | 'intelligent';
    elements?: { imageUrls: string[]; label?: string }[];
  },
): Record<string, unknown> {
  const input: Record<string, unknown> = {
    ...(model.defaultParams || {}),
  };

  // Kling 3.0 Custom Multi-Shot: multi_prompt + shot_type replace prompt + duration.
  // FAL rule: `prompt` and `multi_prompt` are mutually exclusive; `shot_type` required when multi_prompt set.
  const wantsMultiShot = model.supportsMultiShot && params.shots && params.shots.length > 0;
  if (wantsMultiShot) {
    const shots = params.shots!;
    if (shots.length > 6) {
      throw new Error(`Kling multi-shot supports max 6 shots (got ${shots.length}).`);
    }
    const totalDur = shots.reduce((sum, s) => sum + s.duration, 0);
    if (totalDur > 15) {
      throw new Error(`Kling multi-shot total duration must be ≤ 15s (got ${totalDur}s).`);
    }
    for (const [i, s] of shots.entries()) {
      if (s.duration < 3 || s.duration > 15) {
        throw new Error(`Kling multi-shot shot ${i + 1} duration must be 3–15s (got ${s.duration}s).`);
      }
      if (!s.prompt || s.prompt.length > 512) {
        throw new Error(`Kling multi-shot shot ${i + 1} prompt must be 1–512 chars.`);
      }
    }
    input.multi_prompt = shots.map((s) => ({ prompt: s.prompt, duration: s.duration }));
    input.shot_type = params.shotType ?? 'customize';
  } else {
    input.prompt = params.prompt;
  }

  // Override generate_audio if explicitly set by user
  if (params.generateAudio !== undefined) {
    input.generate_audio = params.generateAudio;
  }

  // Duration (single-shot only — multi-shot carries per-shot duration)
  if (!wantsMultiShot) {
    const requested = params.duration || model.defaultDuration;
    // Snap to the nearest duration the model actually accepts. Sending an
    // unsupported value (e.g. 3s to Kling Pro which only accepts 5/10/15)
    // causes FAL to silently fall back / round, creating audio↔video length
    // mismatch and lipsync drift.
    const duration = model.durations.includes(requested)
      ? requested
      : model.durations.reduce((closest, d) =>
          Math.abs(d - requested) < Math.abs(closest - requested) ? d : closest,
        model.durations[0]);
    if (model.durationFormat === 'string_with_s') {
      input.duration = `${duration}s`;
    } else if (model.durationFormat === 'seconds_string') {
      input.duration = String(duration);
    } else {
      input.duration = duration;
    }
  }

  // Aspect ratio
  const ar = params.aspectRatio || model.defaultAspectRatio;
  input.aspect_ratio = ar;

  // Negative prompt (Kling 3.0 + any model that supports it)
  if (model.supportsNegativePrompt && params.negativePrompt && params.negativePrompt.trim()) {
    input.negative_prompt = params.negativePrompt.trim();
  }

  // Voice ID — only for models that accept it as an API param (not Kling 3.0, which is prompt-level)
  if (model.supportsVoiceId && params.voiceIds && params.voiceIds.length > 0) {
    // FAL convention for single voice_id: first id in the array
    input.voice_id = params.voiceIds[0].id;
  }

  // Kling 3.0 Elements — facial/subject binding (max 1 element enforced)
  if (model.supportsElements && params.elements && params.elements.length > 0) {
    const capped = params.elements.slice(0, 1);
    input.elements = capped.map((el) => ({
      frontal_image_url: el.imageUrls[0],
      reference_image_urls: el.imageUrls,
    }));
  }

  // Seedance 2.0 I2V uses image_url/end_image_url (start frame passed as image_url)
  if (model.usesStartEndFrame) {
    const startImg = params.startImageUrl || params.imageUrl;
    if (startImg) input.image_url = startImg;
    if (params.endImageUrl) input.end_image_url = params.endImageUrl;
  } else if (model.type === 'image_to_video' && params.imageUrl) {
    // Standard I2V models (Kling, etc.)
    input.image_url = params.imageUrl;
  }

  // Reference-to-video arrays (Seedance R2V / Omni)
  // Token order: image_urls[i] resolves to @Image{i+1} in the prompt; same for @Video / @Audio.
  // The skill / agent is responsible for authoring tokens; we do NOT mutate the prompt here.
  if (model.supportsReferences) {
    if (params.imageUrls?.length) {
      const cap = model.maxRefImages ?? params.imageUrls.length;
      input.image_urls = params.imageUrls.slice(0, cap);
    }
    if (params.videoUrls?.length) {
      const cap = model.maxRefVideos ?? params.videoUrls.length;
      input.video_urls = params.videoUrls.slice(0, cap);
    }
    if (params.audioUrls?.length) {
      const cap = model.maxRefAudio ?? params.audioUrls.length;
      input.audio_urls = params.audioUrls.slice(0, cap);
    }
  }

  // Start/end frame images (Kling 3.0 — uses start_image_url/end_image_url)
  // Skip for models that handle frames differently (Seedance I2V uses start_frame, R2V uses image_urls)
  if (!model.usesStartEndFrame && !model.supportsReferences) {
    if (params.startImageUrl) input.start_image_url = params.startImageUrl;
    if (params.endImageUrl) input.end_image_url = params.endImageUrl;
  }

  return input;
}

/**
 * Extract video URL from fal.ai response using the model's videoUrlPath.
 */
export function extractVideoUrl(
  result: Record<string, unknown>,
  model: FalModelDef,
): string | undefined {
  const parts = model.videoUrlPath.split('.');
  let current: unknown = result;
  for (const part of parts) {
    if (current && typeof current === 'object' && part in (current as Record<string, unknown>)) {
      current = (current as Record<string, unknown>)[part];
    } else {
      return undefined;
    }
  }
  return typeof current === 'string' ? current : undefined;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
