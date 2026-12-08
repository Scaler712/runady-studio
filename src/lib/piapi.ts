/**
 * PiAPI client — Seedance 2 / Seedance 2 Fast video generation
 * Docs: https://piapi.ai/docs/seedance-api/seedance-2
 *
 * BYOK: every call requires a user-supplied X-API-Key (PiAPI workspace key).
 */

const PIAPI_BASE_URL = 'https://api.piapi.ai/api/v1';

export type SeedanceTaskType = 'seedance-2' | 'seedance-2-fast';
export type SeedanceMode = 'text_to_video' | 'first_last_frames' | 'omni_reference';

export interface SeedanceInput {
  prompt: string;
  mode: SeedanceMode;
  duration?: number;        // 4-15s, default 5
  aspect_ratio?: '21:9' | '16:9' | '4:3' | '1:1' | '3:4' | '9:16' | 'auto';
  image_urls?: string[];    // up to 12; required (1-2) for first_last_frames
  video_urls?: string[];    // omni_reference only; mp4/mov
  audio_urls?: string[];    // omni_reference only; mp3/wav, max 15s each
}

export interface PiapiCreateTaskRequest {
  model: 'seedance';
  task_type: SeedanceTaskType;
  input: SeedanceInput;
  config?: {
    webhook_config?: { endpoint: string; secret?: string };
    service_mode?: 'public' | 'private';
  };
}

export type PiapiTaskStatus = 'Completed' | 'Processing' | 'Pending' | 'Failed' | 'Staged';

export interface PiapiTaskResponse {
  code: number;
  data: {
    task_id: string;
    model: string;
    task_type: string;
    status: PiapiTaskStatus;
    input?: unknown;
    output?: { video?: string };
    meta?: {
      created_at?: string;
      started_at?: string;
      ended_at?: string;
      usage?: { type: string; frozen: number; consume: number };
      is_using_private_pool?: boolean;
    };
    error?: { code: number; message: string };
  };
  message: string;
}

export class PiApiClient {
  constructor(private readonly apiKey: string) {
    if (!apiKey) {
      throw new Error('PiAPI key is required');
    }
  }

  private async request<T>(method: 'GET' | 'POST', path: string, body?: unknown): Promise<T> {
    const res = await fetch(`${PIAPI_BASE_URL}${path}`, {
      method,
      headers: {
        'X-API-Key': this.apiKey,
        'Content-Type': 'application/json',
      },
      body: body ? JSON.stringify(body) : undefined,
    });

    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(`PiAPI ${method} ${path} failed: ${res.status} ${res.statusText} — ${text.slice(0, 500)}`);
    }

    return res.json() as Promise<T>;
  }

  /** Create a Seedance task. Returns the task_id. */
  async createTask(req: PiapiCreateTaskRequest): Promise<PiapiTaskResponse> {
    return this.request<PiapiTaskResponse>('POST', '/task', req);
  }

  /** Fetch current task status. */
  async getTask(taskId: string): Promise<PiapiTaskResponse> {
    return this.request<PiapiTaskResponse>('GET', `/task/${taskId}`);
  }

  /**
   * Poll until the task is Completed or Failed.
   * Default: 5s interval, 600s (10 min) max wait.
   */
  async waitForCompletion(
    taskId: string,
    maxWaitMs = 600_000,
    pollIntervalMs = 5000,
    onProgress?: (status: PiapiTaskStatus) => void,
  ): Promise<PiapiTaskResponse> {
    const start = Date.now();

    while (Date.now() - start < maxWaitMs) {
      const res = await this.getTask(taskId);
      const status = res.data.status;
      onProgress?.(status);

      if (status === 'Completed' || status === 'Failed') {
        return res;
      }

      await new Promise((r) => setTimeout(r, pollIntervalMs));
    }

    throw new Error(`PiAPI Seedance task ${taskId} timed out after ${maxWaitMs / 1000}s`);
  }

  /**
   * Build a Seedance request from common workflow params.
   * Picks the right `mode` automatically based on what's provided:
   *   - 1-2 image_urls and no audio/video → first_last_frames
   *   - any audio_urls or video_urls → omni_reference
   *   - otherwise → text_to_video
   */
  buildSeedanceRequest(params: {
    taskType: SeedanceTaskType;
    prompt: string;
    duration?: number;
    aspectRatio?: string;
    imageUrls?: string[];
    videoUrls?: string[];
    audioUrls?: string[];
  }): PiapiCreateTaskRequest {
    const { taskType, prompt, duration, aspectRatio, imageUrls, videoUrls, audioUrls } = params;

    // Clamp duration to allowed range (4-15)
    const dur = duration ? Math.max(4, Math.min(15, Math.round(duration))) : 5;

    // Decide mode
    let mode: SeedanceMode = 'text_to_video';
    if ((audioUrls?.length ?? 0) > 0 || (videoUrls?.length ?? 0) > 0) {
      mode = 'omni_reference';
    } else if ((imageUrls?.length ?? 0) > 0) {
      mode = 'first_last_frames';
    }

    const input: SeedanceInput = {
      prompt,
      mode,
      duration: dur,
    };

    // aspect_ratio is forbidden in first_last_frames (auto-detected from image)
    if (mode !== 'first_last_frames') {
      const ar = (aspectRatio || '9:16') as SeedanceInput['aspect_ratio'];
      const allowed: SeedanceInput['aspect_ratio'][] = ['21:9', '16:9', '4:3', '1:1', '3:4', '9:16'];
      input.aspect_ratio = allowed.includes(ar) ? ar : '9:16';
    }

    if (imageUrls?.length) {
      // first_last_frames: max 2; omni_reference: up to 12
      input.image_urls = mode === 'first_last_frames' ? imageUrls.slice(0, 2) : imageUrls.slice(0, 12);
    }
    if (mode === 'omni_reference') {
      if (videoUrls?.length) input.video_urls = videoUrls;
      if (audioUrls?.length) input.audio_urls = audioUrls;
    }

    return {
      model: 'seedance',
      task_type: taskType,
      input,
    };
  }

  /** Extract the final video URL from a Completed task response. */
  static extractVideoUrl(res: PiapiTaskResponse): string | null {
    return res.data.output?.video ?? null;
  }
}
