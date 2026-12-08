// Nano Banana 2 API Client for Character Generation
// Uses same Kie.ai API key as video generation

const KIE_API_BASE = 'https://api.kie.ai/api/v1';

export interface NanoBananaRequest {
  prompt: string;
  imageInput?: string[];
  aspectRatio?: '1:1' | '2:3' | '3:2' | '3:4' | '4:3' | '4:5' | '5:4' | '9:16' | '16:9' | '21:9' | 'auto';
  resolution?: '1K' | '2K' | '4K';
  outputFormat?: 'png' | 'jpg';
  callbackUrl?: string;
}

export interface NanoBananaResponse {
  code: number;
  msg: string;
  data: {
    taskId: string;
  };
}

export interface TaskStatusResponse {
  code: number;
  msg: string;
  data: {
    taskId: string;
    model: string;
    state: 'waiting' | 'success' | 'fail';
    param: string;
    resultJson: string | null;
    failCode: string | null;
    failMsg: string | null;
    costTime: number | null;
    completeTime: number | null;
    createTime: number;
  };
}

export interface CharacterResult {
  resultUrls: string[];
}

class NanoBananaClient {
  private apiKey: string;

  constructor(apiKey?: string) {
    this.apiKey = apiKey || '';
  }

  isConfigured(): boolean {
    return !!this.apiKey;
  }

  async createCharacterImage(request: NanoBananaRequest): Promise<NanoBananaResponse> {
    if (!this.apiKey) {
      throw new Error('KIE_AI_API_KEY is not configured');
    }

    const response = await fetch(`${KIE_API_BASE}/jobs/createTask`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'nano-banana-2',
        input: {
          prompt: request.prompt,
          image_input: request.imageInput || [],
          aspect_ratio: request.aspectRatio || '1:1',
          resolution: request.resolution || '2K',
          output_format: request.outputFormat || 'png',
        },
        ...(request.callbackUrl && { callBackUrl: request.callbackUrl }),
      }),
    });

    const data = await response.json();

    if (data.code !== 200) {
      throw new Error(data.msg || 'Failed to create character image');
    }

    return data;
  }

  async getTaskStatus(taskId: string): Promise<TaskStatusResponse> {
    if (!this.apiKey) {
      throw new Error('KIE_AI_API_KEY is not configured');
    }

    const response = await fetch(`${KIE_API_BASE}/jobs/recordInfo?taskId=${taskId}`, {
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
      },
    });

    const data = await response.json();

    if (data.code !== 200) {
      throw new Error(data.msg || 'Failed to get task status');
    }

    return data;
  }

  parseResultUrls(resultJson: string | null): string[] {
    if (!resultJson) return [];
    try {
      const result: CharacterResult = JSON.parse(resultJson);
      return result.resultUrls || [];
    } catch {
      return [];
    }
  }
}

export const nanoBananaClient = new NanoBananaClient();
