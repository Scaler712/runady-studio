/**
 * WaveSpeed AI API Client
 *
 * Reusable client for WaveSpeed API services (Z-Image Turbo, Ultimate Image Upscaler, etc.).
 * Follows the same submit → poll → return pattern as fal-client.ts.
 */

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const WAVESPEED_BASE_URL = "https://api.wavespeed.ai/api/v3";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface WaveSpeedSubmitResponse {
  id: string;
  status: "pending" | "processing" | "completed" | "failed";
}

export interface WaveSpeedPollResponse {
  id: string;
  status: "pending" | "processing" | "completed" | "failed";
  outputs?: string[]; // CDN URLs for completed results
  error?: string;
}

export interface WaveSpeedRunAndWaitOptions {
  /** WaveSpeed model endpoint, e.g. "wavespeed-ai/z-image/turbo" */
  endpoint: string;
  /** Request input payload */
  input: Record<string, unknown>;
  /** WaveSpeed API key (Bearer token) */
  apiKey: string;
  /** Polling interval in ms (default: 3000) */
  pollInterval?: number;
  /** Max wait time in ms (default: 110_000 — under Vercel 120s limit) */
  maxWait?: number;
  /** Optional callback for status updates */
  onStatus?: (status: string) => void;
}

// ---------------------------------------------------------------------------
// Core Functions
// ---------------------------------------------------------------------------

/**
 * Submit a job to a WaveSpeed endpoint.
 */
export async function wavespeedSubmit(
  endpoint: string,
  input: Record<string, unknown>,
  apiKey: string
): Promise<WaveSpeedSubmitResponse> {
  const response = await fetch(`${WAVESPEED_BASE_URL}/${endpoint}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(input),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(
      `WaveSpeed submit error (${response.status}): ${errText}`
    );
  }

  const data = await response.json();

  // WaveSpeed may return the ID nested under data.id or at top level
  const taskId = data.data?.id || data.id;
  if (!taskId) {
    throw new Error(
      `WaveSpeed submit: no task ID in response: ${JSON.stringify(data)}`
    );
  }

  return {
    id: taskId,
    status: data.data?.status || data.status || "pending",
  };
}

/**
 * Poll for the result of a WaveSpeed task.
 */
export async function wavespeedPollResult(
  taskId: string,
  apiKey: string
): Promise<WaveSpeedPollResponse> {
  const response = await fetch(
    `${WAVESPEED_BASE_URL}/predictions/${taskId}/result`,
    {
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
    }
  );

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(
      `WaveSpeed poll error (${response.status}): ${errText}`
    );
  }

  const result = await response.json();

  // Normalize the nested WaveSpeed response structure
  const status =
    result.data?.status || result.status || "processing";
  const outputs =
    result.data?.outputs || result.outputs || undefined;
  const error =
    result.data?.error || result.error || undefined;

  return {
    id: taskId,
    status,
    outputs,
    error,
  };
}

/**
 * Submit a job and poll until completion (or timeout).
 * Returns the final poll response with outputs.
 */
export async function wavespeedRunAndWait(
  opts: WaveSpeedRunAndWaitOptions
): Promise<WaveSpeedPollResponse> {
  const {
    endpoint,
    input,
    apiKey,
    pollInterval = 3000,
    maxWait = 110_000,
    onStatus,
  } = opts;

  // 1. Submit the job
  const submitResult = await wavespeedSubmit(endpoint, input, apiKey);
  const taskId = submitResult.id;

  onStatus?.(`submitted (${taskId})`);

  // 2. Poll until completed, failed, or timeout
  const startTime = Date.now();

  while (Date.now() - startTime < maxWait) {
    await sleep(pollInterval);

    try {
      const pollResult = await wavespeedPollResult(taskId, apiKey);

      onStatus?.(pollResult.status);

      if (pollResult.status === "completed") {
        if (!pollResult.outputs || pollResult.outputs.length === 0) {
          throw new Error(
            "WaveSpeed: task completed but no outputs returned"
          );
        }
        return pollResult;
      }

      if (pollResult.status === "failed") {
        throw new Error(
          `WaveSpeed task failed: ${pollResult.error || "Unknown error"}`
        );
      }

      // Still pending/processing — continue polling
    } catch (err) {
      // If it's our own thrown error, re-throw
      if (
        err instanceof Error &&
        (err.message.startsWith("WaveSpeed task failed") ||
          err.message.startsWith("WaveSpeed: task completed"))
      ) {
        throw err;
      }
      // Network errors during polling are transient — log and retry
      console.warn(`[WaveSpeed] Poll error (will retry):`, err);
    }
  }

  throw new Error(
    `WaveSpeed: timeout after ${Math.round(maxWait / 1000)}s waiting for task ${taskId}`
  );
}

// ---------------------------------------------------------------------------
// Size Mapping Helper
// ---------------------------------------------------------------------------

/**
 * Convert Runady aspect ratio + resolution to WaveSpeed's "width*height" format.
 *
 * WaveSpeed expects size as "width*height" string.
 */
const SIZE_MAP: Record<string, Record<string, string>> = {
  "9:16": {
    "1K": "576*1024",
    "2K": "720*1280",
    "4K": "1440*2560",
  },
  "16:9": {
    "1K": "1024*576",
    "2K": "1280*720",
    "4K": "2560*1440",
  },
  "1:1": {
    "1K": "1024*1024",
    "2K": "1280*1280",
    "4K": "2560*2560",
  },
};

export function wavespeedSizeFromAspectRatio(
  aspectRatio: string,
  resolution: string
): string {
  const sizeForRatio = SIZE_MAP[aspectRatio];
  if (!sizeForRatio) {
    // Fallback to 1:1 2K
    console.warn(
      `[WaveSpeed] Unknown aspect ratio "${aspectRatio}", falling back to 1:1`
    );
    return SIZE_MAP["1:1"]["2K"];
  }

  const size = sizeForRatio[resolution];
  if (!size) {
    // Fallback to 2K for the given ratio
    console.warn(
      `[WaveSpeed] Unknown resolution "${resolution}" for ratio "${aspectRatio}", falling back to 2K`
    );
    return sizeForRatio["2K"];
  }

  return size;
}

// ---------------------------------------------------------------------------
// Utility
// ---------------------------------------------------------------------------

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
