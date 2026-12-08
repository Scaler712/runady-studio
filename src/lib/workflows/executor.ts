import type { Node, Edge } from '@xyflow/react';
import type {
  WorkflowNodeData,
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
  UpscalerNodeConfig,
  SmartAdsGeneratorNodeConfig,
  CloneVideoNodeConfig,
  RemakeVideoNodeConfig,
  InfluencerSwapNodeConfig,
  InfluencerSwapImage,
  ContentReferenceNodeConfig,
  YouTubeScraperNodeConfig,
  TikTokScraperNodeConfig,
  InstagramScraperNodeConfig,
  WebScraperNodeConfig,
  TextNoteNodeConfig,
  InfluencerNodeConfig,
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
  NodeExecutionState,
  NodeRetryConfig,
  WorkflowExecution,
} from './types';
import { resolveTemplate } from './template-engine';
import { LIPSYNC_MODEL_INPUT_TYPE } from './constants';
import { extractVideoFrames } from '@/lib/video-frames';
// Color grading uses server-side FFmpeg via /api/color-grade

// Gate verbose logging behind development mode
const DEBUG = process.env.NODE_ENV === 'development';

// ---------------------------------------------------------------------------
// Execution types
// ---------------------------------------------------------------------------

export type ExecutionCallback = (
  nodeId: string,
  status: NodeExecutionState['status'],
  output?: Record<string, unknown>,
  error?: string,
) => void;

export interface ExecutionContext {
  workflowName?: string;
  userId?: string;
  workspaceId?: string;
  panelId?: string; // Optional: Only execute nodes within this panel
  campaignId?: string; // Optional: Campaign context for campaign-linked workflows
}

/** Save a generation output to the library (fire-and-forget) */
async function saveToLibrary(type: 'image' | 'video', model: string, prompt: string, outputUrl: string) {
  try {
    console.log(`[Workflow] Saving ${type} to library: ${outputUrl.substring(0, 80)}...`);
    const res = await fetch('/api/workflows/save-to-library', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type, model, prompt, outputUrl }),
    });
    if (!res.ok) {
      const err = await res.text();
      console.warn(`[Workflow] Save to library failed (${res.status}):`, err);
    } else {
      console.log(`[Workflow] Saved ${type} to library successfully`);
    }
  } catch (e) {
    console.warn('[Workflow] Failed to save to library:', e);
  }
}

// ---------------------------------------------------------------------------
// Helper: classify transient vs permanent errors for retry logic
// ---------------------------------------------------------------------------

function isTransientError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
  // Transient: timeouts, rate limits, 5xx server errors, network failures
  const transientPatterns = [
    'timeout', 'timed out', 'econnreset', 'econnrefused', 'enotfound',
    'network', 'fetch failed', 'abort', 'socket hang up',
    '429', 'rate limit', 'too many requests',
    '500', '502', '503', '504', 'internal server error',
    'bad gateway', 'service unavailable', 'gateway timeout',
    'temporarily', 'try again', 'overloaded',
  ];
  return transientPatterns.some((p) => msg.includes(p));
}

// ---------------------------------------------------------------------------
// Helper: get nested value from output object by dot path
// ---------------------------------------------------------------------------

function getNestedOutput(obj: Record<string, unknown>, path: string): unknown {
  const parts = path.split('.');
  let current: unknown = obj;
  for (const part of parts) {
    if (current === null || current === undefined || typeof current !== 'object') return undefined;
    current = (current as Record<string, unknown>)[part];
  }
  return current;
}

// ---------------------------------------------------------------------------
// Helper: get direct downstream node IDs from a given node
// ---------------------------------------------------------------------------

function getDirectDownstream(nodeId: string, edges: { source: string; target: string }[]): string[] {
  return edges.filter((e) => e.source === nodeId).map((e) => e.target);
}

// ---------------------------------------------------------------------------
// Helper: fetch with timeout (prevents hanging requests)
// ---------------------------------------------------------------------------

async function fetchWithTimeout(
  url: string,
  options: RequestInit = {},
  timeoutMs: number = 30_000
): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  // If an external signal is provided, link it to our controller
  if (options.signal) {
    if (options.signal.aborted) {
      clearTimeout(timeoutId);
      throw new DOMException('Aborted', 'AbortError');
    }
    options.signal.addEventListener('abort', () => controller.abort(), { once: true });
  }

  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
    });
    return response;
  } finally {
    clearTimeout(timeoutId);
  }
}

// ---------------------------------------------------------------------------
// Helper: sleep that respects AbortSignal (stops polling immediately on cancel)
// ---------------------------------------------------------------------------

export function abortableSleep(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) return Promise.reject(new DOMException('Aborted', 'AbortError'));
  return new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener('abort', () => {
      clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    }, { once: true });
  });
}

// ---------------------------------------------------------------------------
// Helper: poll WaveSpeed status endpoint until completed/failed
// ---------------------------------------------------------------------------

async function pollWavespeedStatus(
  taskId: string,
  maxWait = 120_000,
  pollInterval = 3_000,
  signal?: AbortSignal,
): Promise<string> {
  const start = Date.now();
  while (Date.now() - start < maxWait) {
    // If the workflow was cancelled, stop polling immediately
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
    await abortableSleep(pollInterval, signal);
    try {
      const res = await fetch(`/api/wavespeed/status?taskId=${taskId}`);
      if (!res.ok) {
        console.warn(`[Workflow] WaveSpeed poll error: ${res.status}`);
        continue; // transient error, keep polling
      }
      const data = await res.json();
      if (data.status === 'completed' && data.imageUrl) return data.imageUrl;
      if (data.status === 'failed') {
        throw new Error(data.error || 'WaveSpeed generation failed');
      }
    } catch (err) {
      // Re-throw user cancellation and permanent errors
      if (err instanceof DOMException && err.name === 'AbortError') throw err;
      if (err instanceof Error && err.message.includes('failed')) throw err;
      console.warn(`[Workflow] WaveSpeed poll transient error:`, err);
      // transient fetch error — continue polling
    }
  }
  throw new Error(`WaveSpeed: timed out after ${Math.round(maxWait / 1000)}s for task ${taskId}`);
}

async function pollKieStatus(
  taskId: string,
  maxWait = 180_000,
  pollInterval = 4_000,
  signal?: AbortSignal,
): Promise<string> {
  const start = Date.now();
  while (Date.now() - start < maxWait) {
    // If the workflow was cancelled, stop polling immediately
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
    await abortableSleep(pollInterval, signal);
    try {
      const res = await fetch(`/api/image-status?taskId=${taskId}`);
      if (!res.ok) {
        console.warn(`[Workflow] Kie poll error: ${res.status}`);
        continue;
      }
      const data = await res.json();
      if (data.status === 'completed' && data.imageUrl) return data.imageUrl;
      if (data.status === 'failed') {
        throw new Error(data.failMsg || 'Kie image generation failed');
      }
    } catch (err) {
      // Re-throw user cancellation and permanent errors
      if (err instanceof DOMException && err.name === 'AbortError') throw err;
      if (err instanceof Error && err.message.includes('failed')) throw err;
      console.warn(`[Workflow] Kie poll transient error:`, err);
      // transient fetch error — continue polling
    }
  }
  throw new Error(`Kie: timed out after ${Math.round(maxWait / 1000)}s for task ${taskId}`);
}

/**
 * Poll /api/video-status for any backend (fal, piapi, kie).
 * Runs CLIENT-SIDE so it doesn't hit Vercel function timeout.
 * The taskId is prefixed ('fal:', 'piapi:', or plain for kie) —
 * /api/video-status routes to the right backend based on prefix.
 */
async function pollVideoStatus(
  taskId: string,
  maxWait = 900_000,
  pollInterval = 5_000,
): Promise<string> {
  const start = Date.now();
  while (Date.now() - start < maxWait) {
    await new Promise((r) => setTimeout(r, pollInterval));

    // Fetch status — network/parse errors are treated as transient and retried.
    // The server may return status:'fail' with either 2xx or non-2xx status codes,
    // so we try to read the body even when res.ok is false.
    let data: { status?: string; error?: string; videoUrl?: string; videoUrls?: string[]; progress?: number } | null = null;
    let resOk = false;
    let resStatus = 0;
    try {
      const res = await fetch(`/api/video-status?taskId=${encodeURIComponent(taskId)}`);
      resOk = res.ok;
      resStatus = res.status;
      try { data = await res.json(); } catch { /* body may be empty */ }
    } catch (err) {
      console.warn(`[Workflow] Video poll transient network error:`, err);
      continue;
    }

    // Server reported failure — propagate the real error message. This MUST run
    // outside a try/catch so the throw is not swallowed. (Previously the catch
    // only re-threw if message contained "failed", silently burning the whole
    // 10-min budget on content-filter rejections.)
    if (data?.status === 'fail') {
      throw new Error(data.error || 'Video generation failed');
    }

    if (!resOk) {
      console.warn(`[Workflow] Video poll error: ${resStatus}`);
      continue;
    }

    if (data?.status === 'success' && (data.videoUrl || data.videoUrls?.[0])) {
      return data.videoUrl || data.videoUrls![0];
    }

    DEBUG && console.log(`[Workflow] Video poll ${taskId.slice(0, 30)}...: status=${data?.status}, progress=${data?.progress}`);
  }
  throw new Error(`Video generation timed out after ${Math.round(maxWait / 1000)}s`);
}

// ---------------------------------------------------------------------------
// Topological sort
// ---------------------------------------------------------------------------

function topologicalSort(
  nodes: Node<WorkflowNodeData>[],
  edges: Edge[],
): string[] {
  const inDegree = new Map<string, number>();
  const adj = new Map<string, string[]>();

  for (const node of nodes) {
    inDegree.set(node.id, 0);
    adj.set(node.id, []);
  }

  for (const edge of edges) {
    const targets = adj.get(edge.source) || [];
    targets.push(edge.target);
    adj.set(edge.source, targets);
    inDegree.set(edge.target, (inDegree.get(edge.target) || 0) + 1);
  }

  const queue: string[] = [];
  for (const [id, degree] of inDegree) {
    if (degree === 0) queue.push(id);
  }

  const sorted: string[] = [];
  while (queue.length > 0) {
    const current = queue.shift()!;
    sorted.push(current);
    for (const neighbor of adj.get(current) || []) {
      const newDegree = (inDegree.get(neighbor) || 1) - 1;
      inDegree.set(neighbor, newDegree);
      if (newDegree === 0) queue.push(neighbor);
    }
  }

  return sorted;
}

// ---------------------------------------------------------------------------
// Level-based grouping for parallel execution
// Groups nodes by their "level" (distance from root nodes)
// Nodes at the same level can execute in parallel
// ---------------------------------------------------------------------------

function groupNodesByLevel(
  nodes: Node<WorkflowNodeData>[],
  edges: Edge[],
): string[][] {
  const inDegree = new Map<string, number>();
  const adj = new Map<string, string[]>();
  const reverseAdj = new Map<string, string[]>(); // For finding dependencies

  for (const node of nodes) {
    inDegree.set(node.id, 0);
    adj.set(node.id, []);
    reverseAdj.set(node.id, []);
  }

  for (const edge of edges) {
    const targets = adj.get(edge.source) || [];
    targets.push(edge.target);
    adj.set(edge.source, targets);

    const sources = reverseAdj.get(edge.target) || [];
    sources.push(edge.source);
    reverseAdj.set(edge.target, sources);

    inDegree.set(edge.target, (inDegree.get(edge.target) || 0) + 1);
  }

  const levels: string[][] = [];
  const remainingInDegree = new Map(inDegree);

  // Start with nodes that have no dependencies (level 0)
  let currentLevel: string[] = [];
  for (const [id, degree] of remainingInDegree) {
    if (degree === 0) currentLevel.push(id);
  }

  while (currentLevel.length > 0) {
    levels.push(currentLevel);

    const nextLevel: string[] = [];
    for (const nodeId of currentLevel) {
      for (const neighbor of adj.get(nodeId) || []) {
        const newDegree = (remainingInDegree.get(neighbor) || 1) - 1;
        remainingInDegree.set(neighbor, newDegree);
        if (newDegree === 0) {
          nextLevel.push(neighbor);
        }
      }
    }

    currentLevel = nextLevel;
  }

  return levels;
}

// ---------------------------------------------------------------------------
// Polling helper for async generation tasks
// ---------------------------------------------------------------------------

async function pollForImageCompletion(
  taskId: string,
  nodeId: string,
  onUpdate: ExecutionCallback,
  maxWaitMs: number = 300_000, // 5 minutes
  intervalMs: number = 4_000,  // 4 seconds
  signal?: AbortSignal,
): Promise<{ url: string }> {
  onUpdate(nodeId, 'polling');
  const start = Date.now();

  while (Date.now() - start < maxWaitMs) {
    const res = await fetch(`/api/image-status?taskId=${taskId}`, { signal });
    if (!res.ok) {
      throw new Error(`Image status check failed: ${res.status}`);
    }

    const data = await res.json();

    if (data.status === 'completed' && data.imageUrl) {
      return { url: data.imageUrl };
    }
    if (data.status === 'failed') {
      throw new Error(data.failMsg || 'Image generation failed');
    }

    // Wait before next poll
    await abortableSleep(intervalMs, signal);
  }

  throw new Error('Image generation timed out after 5 minutes');
}

// ---------------------------------------------------------------------------
// Polling helper for lipsync generation
// ---------------------------------------------------------------------------

async function pollForLipsyncCompletion(
  jobId: string,
  nodeId: string,
  onUpdate: ExecutionCallback,
  maxWaitMs: number = 300_000, // 5 minutes
  intervalMs: number = 4_000,  // 4 seconds
  signal?: AbortSignal,
): Promise<{ url: string }> {
  onUpdate(nodeId, 'polling');
  const start = Date.now();

  while (Date.now() - start < maxWaitMs) {
    const res = await fetch(`/api/lipsync/status?jobId=${jobId}`, { signal });
    if (!res.ok) {
      throw new Error(`Lipsync status check failed: ${res.status}`);
    }

    const data = await res.json();
    DEBUG && console.log(`[Workflow] Lipsync poll ${jobId}: status=${data.status}`);

    if (data.status === 'completed' && data.outputUrl) {
      return { url: data.outputUrl };
    }
    if (data.status === 'failed') {
      throw new Error(data.error || 'Lipsync generation failed');
    }

    // Wait before next poll
    await abortableSleep(intervalMs, signal);
  }

  throw new Error('Lipsync generation timed out after 5 minutes');
}

// ---------------------------------------------------------------------------
// Polling helper for Veed Fabric lipsync (via FAL)
// ---------------------------------------------------------------------------

async function pollForFabricCompletion(
  requestId: string,
  nodeId: string,
  onUpdate: ExecutionCallback,
  maxWaitMs: number = 300_000, // 5 minutes
  intervalMs: number = 4_000,  // 4 seconds
  signal?: AbortSignal,
  statusUrl?: string | null,
  responseUrl?: string | null,
): Promise<{ url: string }> {
  onUpdate(nodeId, 'polling');
  const start = Date.now();

  while (Date.now() - start < maxWaitMs) {
    let pollUrl = `/api/fabric-status?requestId=${requestId}`;
    if (statusUrl) pollUrl += `&statusUrl=${encodeURIComponent(statusUrl)}`;
    if (responseUrl) pollUrl += `&responseUrl=${encodeURIComponent(responseUrl)}`;
    const res = await fetch(pollUrl, { signal });
    if (!res.ok) {
      if (res.status >= 500) {
        console.warn(`[Workflow] Fabric transient error ${res.status}, retrying...`);
        await abortableSleep(intervalMs, signal);
        continue;
      }
      const errBody = await res.text().catch(() => 'no body');
      console.error(`[Workflow] Fabric status check failed: ${res.status}`, errBody);
      let errMsg = `Fabric status check failed: ${res.status}`;
      try { const parsed = JSON.parse(errBody); if (parsed.error) errMsg += ` - ${parsed.error}`; } catch { errMsg += ` - ${errBody}`; }
      throw new Error(errMsg);
    }

    const data = await res.json();
    DEBUG && console.log(`[Workflow] Fabric poll ${requestId}: status=${data.status}`);

    if (data.status === 'completed' && (data.videoUrl || data.url)) {
      return { url: data.videoUrl || data.url };
    }
    if (data.status === 'failed') {
      throw new Error(data.error || 'Veed Fabric lipsync failed');
    }

    // Wait before next poll
    await abortableSleep(intervalMs, signal);
  }

  throw new Error('Veed Fabric lipsync timed out after 5 minutes');
}

// ---------------------------------------------------------------------------
// Polling helper for Video Extend (Veo 3.1 via FAL)
// ---------------------------------------------------------------------------

async function pollForVideoExtendCompletion(
  requestId: string,
  nodeId: string,
  onUpdate: ExecutionCallback,
  maxWaitMs: number = 600_000, // 10 minutes
  intervalMs: number = 5_000,  // 5 seconds
  signal?: AbortSignal,
): Promise<{ url: string }> {
  onUpdate(nodeId, 'polling');
  const start = Date.now();

  while (Date.now() - start < maxWaitMs) {
    const res = await fetch(`/api/video-extend/status?requestId=${requestId}`, { signal });
    if (!res.ok) {
      throw new Error(`Video Extend status check failed: ${res.status}`);
    }

    const data = await res.json();
    DEBUG && console.log(`[Workflow] Video Extend poll ${requestId}: status=${data.status}`);

    if (data.status === 'completed' && data.url) {
      return { url: data.url };
    }
    if (data.status === 'failed') {
      throw new Error(data.error || 'Video Extend generation failed');
    }

    await abortableSleep(intervalMs, signal);
  }

  throw new Error('Video Extend generation timed out after 10 minutes');
}

// NOTE: OmniHuman v1.5 uses synchronous FAL endpoint (fal.run) — no polling needed.
// The queue namespace (fal-ai/bytedance) returns infinite 504s on status checks.
// The submit route (/api/omnihuman-lipsync) blocks until result is ready and returns the video URL directly.

// ---------------------------------------------------------------------------
// Polling helper for PixVerse Lipsync (via FAL)
// ---------------------------------------------------------------------------

async function pollForPixVerseLipsyncCompletion(
  requestId: string,
  nodeId: string,
  onUpdate: ExecutionCallback,
  maxWaitMs: number = 600_000, // 10 minutes
  intervalMs: number = 4_000,  // 4 seconds
  signal?: AbortSignal,
  statusUrl?: string | null,
  responseUrl?: string | null,
): Promise<{ url: string }> {
  onUpdate(nodeId, 'polling');
  const start = Date.now();

  while (Date.now() - start < maxWaitMs) {
    let pollUrl = `/api/pixverse-lipsync/status?requestId=${requestId}`;
    if (statusUrl) pollUrl += `&statusUrl=${encodeURIComponent(statusUrl)}`;
    if (responseUrl) pollUrl += `&responseUrl=${encodeURIComponent(responseUrl)}`;
    const res = await fetch(pollUrl, { signal });
    if (!res.ok) {
      if (res.status >= 500) {
        console.warn(`[Workflow] PixVerse Lipsync transient error ${res.status}, retrying...`);
        await abortableSleep(intervalMs, signal);
        continue;
      }
      const errBody = await res.text().catch(() => 'no body');
      console.error(`[Workflow] PixVerse Lipsync status check failed: ${res.status}`, errBody);
      let errMsg = `PixVerse Lipsync status check failed: ${res.status}`;
      try { const parsed = JSON.parse(errBody); if (parsed.error) errMsg += ` - ${parsed.error}`; } catch { errMsg += ` - ${errBody}`; }
      throw new Error(errMsg);
    }

    const data = await res.json();
    DEBUG && console.log(`[Workflow] PixVerse Lipsync poll ${requestId}: status=${data.status}`);

    if (data.status === 'completed' && data.url) {
      return { url: data.url };
    }
    if (data.status === 'failed') {
      throw new Error(data.error || 'PixVerse Lipsync generation failed');
    }

    // Wait before next poll
    await abortableSleep(intervalMs, signal);
  }

  throw new Error('PixVerse Lipsync generation timed out after 10 minutes');
}

// ---------------------------------------------------------------------------
// Polling helper for Sync Lipsync v2 (via FAL)
// ---------------------------------------------------------------------------

async function pollForSyncLipsyncCompletion(
  requestId: string,
  nodeId: string,
  onUpdate: ExecutionCallback,
  maxWaitMs: number = 300_000, // 5 minutes
  intervalMs: number = 4_000,  // 4 seconds
  signal?: AbortSignal,
  statusUrl?: string | null,
  responseUrl?: string | null,
): Promise<{ url: string }> {
  onUpdate(nodeId, 'polling');
  const start = Date.now();

  while (Date.now() - start < maxWaitMs) {
    let pollUrl = `/api/sync-lipsync/status?requestId=${requestId}`;
    if (statusUrl) pollUrl += `&statusUrl=${encodeURIComponent(statusUrl)}`;
    if (responseUrl) pollUrl += `&responseUrl=${encodeURIComponent(responseUrl)}`;
    const res = await fetch(pollUrl, { signal });
    if (!res.ok) {
      if (res.status >= 500) {
        console.warn(`[Workflow] Sync Lipsync transient error ${res.status}, retrying...`);
        await abortableSleep(intervalMs, signal);
        continue;
      }
      const errBody = await res.text().catch(() => 'no body');
      console.error(`[Workflow] Sync Lipsync status check failed: ${res.status}`, errBody);
      let errMsg = `Sync Lipsync status check failed: ${res.status}`;
      try { const parsed = JSON.parse(errBody); if (parsed.error) errMsg += ` - ${parsed.error}`; } catch { errMsg += ` - ${errBody}`; }
      throw new Error(errMsg);
    }

    const data = await res.json();
    DEBUG && console.log(`[Workflow] Sync Lipsync poll ${requestId}: status=${data.status}`);

    if (data.status === 'completed' && data.url) {
      return { url: data.url };
    }
    if (data.status === 'failed') {
      throw new Error(data.error || 'Sync Lipsync generation failed');
    }

    // Wait before next poll
    await abortableSleep(intervalMs, signal);
  }

  throw new Error('Sync Lipsync generation timed out after 5 minutes');
}

// ---------------------------------------------------------------------------
// Polling helper for Face Swap (via FAL)
// ---------------------------------------------------------------------------

async function pollForFaceSwapCompletion(
  requestId: string,
  targetType: 'image' | 'video',
  nodeId: string,
  onUpdate: ExecutionCallback,
  maxWaitMs: number = 300_000, // 5 minutes
  intervalMs: number = 4_000,  // 4 seconds
  signal?: AbortSignal,
): Promise<{ url: string }> {
  onUpdate(nodeId, 'polling');
  const start = Date.now();

  while (Date.now() - start < maxWaitMs) {
    const res = await fetch(`/api/face-swap/status?requestId=${requestId}&targetType=${targetType}`, { signal });
    if (!res.ok) {
      throw new Error(`Face swap status check failed: ${res.status}`);
    }

    const data = await res.json();
    DEBUG && console.log(`[Workflow] FaceSwap poll ${requestId}: status=${data.status}`);

    if (data.status === 'completed' && data.url) {
      return { url: data.url };
    }
    if (data.status === 'failed') {
      throw new Error(data.error || 'Face swap generation failed');
    }

    // Wait before next poll
    await abortableSleep(intervalMs, signal);
  }

  throw new Error('Face swap timed out after 5 minutes');
}

// ---------------------------------------------------------------------------
// Node executors
// ---------------------------------------------------------------------------

async function executeRunner(_config: RunnerNodeConfig): Promise<Record<string, unknown>> {
  return { triggered: true, timestamp: new Date().toISOString() };
}

async function executeMedia(
  config: MediaNodeConfig,
  upstreamUrls?: string[],
): Promise<Record<string, unknown>> {
  // If no own media items, pass through upstream URLs (e.g. from Identity Swap, Image Gen)
  if (config.mediaItems.length === 0) {
    if (upstreamUrls && upstreamUrls.length > 0) {
      const url = upstreamUrls[0];
      return {
        url,
        urls: upstreamUrls,
        name: 'upstream-media',
        type: url.match(/\.(mp4|mov|webm)/) ? 'video' : 'image',
      };
    }
    throw new Error('No media items configured and no upstream media connected');
  }

  const idx = config.selectionMode === 'random'
    ? Math.floor(Math.random() * config.mediaItems.length)
    : config.currentIndex % config.mediaItems.length;

  const item = config.mediaItems[idx];

  // Items are now uploaded at add-time in the media config panel.
  // item.url should already be an HTTP URL. But handle legacy base64 data URLs too.
  let resolvedUrl = item.url;

  // Pick whichever source is a base64 data URL (item.url OR item.dataUrl)
  const dataUrlSource =
    (resolvedUrl && resolvedUrl.startsWith('data:')) ? resolvedUrl :
    (item.dataUrl && item.dataUrl.startsWith('data:')) ? item.dataUrl :
    null;

  if (resolvedUrl && resolvedUrl.startsWith('http')) {
    DEBUG && console.log(`[Workflow] Media "${item.name}" already has HTTP URL: ${resolvedUrl}`);
  } else if (dataUrlSource) {
    // Upload the base64 data URL to storage, then use the returned HTTP URL
    console.warn(`[Workflow] Media "${item.name}" has base64 data URL, uploading to storage...`);
    try {
      const match = dataUrlSource.match(/^data:([^;]+);base64,(.+)$/);
      if (!match) throw new Error('Invalid data URL format');

      const mimeType = match[1];
      const base64Data = match[2];
      const byteString = atob(base64Data);
      const bytes = new Uint8Array(byteString.length);
      for (let i = 0; i < byteString.length; i++) {
        bytes[i] = byteString.charCodeAt(i);
      }
      const blob = new Blob([bytes], { type: mimeType });

      const formData = new FormData();
      formData.append('file', blob, item.name);
      formData.append('fileName', item.name);

      const uploadRes = await fetch('/api/workflows/upload', {
        method: 'POST',
        body: formData,
      });

      if (uploadRes.ok) {
        const uploadData = await uploadRes.json();
        resolvedUrl = uploadData.url;
        console.log(`[Workflow] Media "${item.name}" uploaded to: ${resolvedUrl}`);
      } else {
        const errData = await uploadRes.json().catch(() => ({ error: 'Upload failed' }));
        throw new Error(
          `Failed to upload media "${item.name}" (${uploadRes.status}): ${errData.error || 'Unknown error'}. ` +
          `Check Supabase storage config.`
        );
      }
    } catch (err) {
      if (err instanceof Error && err.message.startsWith('Failed to upload media')) {
        throw err;
      }
      console.error('[Workflow] Media upload error:', err);
      throw new Error(
        `Failed to upload media "${item.name}". ${err instanceof Error ? err.message : 'Network error'}`
      );
    }
  } else if (!resolvedUrl) {
    throw new Error(
      `Media "${item.name}" has no URL. Please re-add the file in the Media node config.`
    );
  }

  return {
    url: resolvedUrl,
    name: item.name,
    type: item.type,
    thumbnailUrl: item.thumbnailUrl || item.url || undefined,
  };
}

async function executeLLM(
  config: LLMNodeConfig,
  resolvedPrompt: string,
  upstreamContext?: string,
  imageUrls?: string[],
): Promise<Record<string, unknown>> {
  // Combine system prompt with upstream context so the LLM has access to all connected data
  let systemPrompt = config.systemPrompt || '';
  if (upstreamContext) {
    systemPrompt += `\n\n--- Connected Node Data ---\n${upstreamContext}\n--- End Connected Node Data ---`;
  }

  const response = await fetch('/api/workflows/llm', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      prompt: resolvedPrompt,
      systemPrompt,
      model: config.model,
      provider: config.provider,
      imageUrls: imageUrls?.length ? imageUrls : undefined,
      skillId: config.skillId,
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`LLM API error: ${response.status} - ${errText}`);
  }

  const data = await response.json();
  return { text: data.text || '' };
}

/**
 * Runs the Image Deconstruction API and returns the reconstruction prompt as text.
 * Resolves `imageUrl` from the node's own config or from an upstream image slot
 * before calling the endpoint.
 */
async function executeImageDeconstruction(
  config: ImageDeconstructionNodeConfig,
  upstreamImageUrl?: string,
): Promise<Record<string, unknown>> {
  // Priority: upstream (if imageFromInput) → uploaded dataUrl → stored remote URL
  let imageUrl: string | undefined;
  let imageBase64: string | undefined;

  if (config.imageFromInput && upstreamImageUrl) {
    imageUrl = upstreamImageUrl;
  } else if (config.imageDataUrl) {
    imageBase64 = config.imageDataUrl;
  } else if (config.imageUrl) {
    imageUrl = config.imageUrl;
  } else if (upstreamImageUrl) {
    // Fallback — use upstream even if the toggle wasn't flipped
    imageUrl = upstreamImageUrl;
  }

  if (!imageUrl && !imageBase64) {
    throw new Error('Image Deconstruction: no image provided. Upload one or connect an image input.');
  }

  const response = await fetch('/api/workflows/image-deconstruction', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      imageUrl,
      imageBase64,
      provider: config.provider,
      format: config.format,
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Image Deconstruction error: ${response.status} - ${errText}`);
  }

  const data = await response.json();
  return { text: data.text || '', provider: data.provider, model: data.model };
}

async function executeImageGeneration(
  config: ImageGenerationNodeConfig,
  resolvedPrompt: string,
  nodeId: string,
  onUpdate: ExecutionCallback,
  signal?: AbortSignal,
): Promise<Record<string, unknown>> {
  onUpdate(nodeId, 'polling'); // Show polling status while processing

  // Apply rule engines: realism tier + camera profile + iPhone trick
  let augmentedPrompt = resolvedPrompt;
  if (typeof config.realismTier === 'number' && config.realismTier > 0) {
    const { applyRealism } = await import('@/lib/rules/realism');
    augmentedPrompt = applyRealism(augmentedPrompt, config.realismTier, !!config.iphoneTrick);
  } else if (config.iphoneTrick) {
    const { IPHONE_TRICK_PREFIX } = await import('@/lib/rules/realism');
    augmentedPrompt = `${IPHONE_TRICK_PREFIX} ${augmentedPrompt}`;
  }
  if (config.cameraProfile && config.cameraProfile !== 'none') {
    const { applyCamera } = await import('@/lib/rules/cameras');
    augmentedPrompt = applyCamera(augmentedPrompt, config.cameraProfile as Parameters<typeof applyCamera>[1]);
  }

  const body: Record<string, unknown> = {
    prompt: augmentedPrompt,
    aspect_ratio: config.aspectRatio,
    resolution: config.resolution,
    output_format: config.outputFormat,
    quality: config.quality,
  };

  // Collect all reference image URLs (only real HTTP URLs, not base64)
  const imageInputUrls: string[] = [];
  const allRefs = [...(config.imageUrls || [])];
  if (config.referenceImageUrl) allRefs.push(config.referenceImageUrl);
  for (const url of allRefs) {
    if (url && url.startsWith('http')) {
      imageInputUrls.push(url);
    }
  }
  if (imageInputUrls.length > 0) {
    body.image_input = imageInputUrls;
    body.reference_image = imageInputUrls[0];
    console.log(`[Workflow Image] Passing ${imageInputUrls.length} reference image(s):`, imageInputUrls);
  } else {
    console.warn(`[Workflow Image] No reference images collected (config.imageUrls=${JSON.stringify(config.imageUrls)})`);
  }

  // Route to WaveSpeed for Z-Image Turbo, or fal.ai for Nano Banana 2
  const isWaveSpeed = config.model === 'z-image-turbo';

  if (isWaveSpeed) {
    // WaveSpeed expects slightly different field names
    body.reference_image = imageInputUrls[0] || undefined;

    const response = await fetch('/api/wavespeed/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Image generation error: ${response.status} - ${errText}`);
    }

    const data = await response.json();

    if (data.taskId && data.provider === 'wavespeed') {
      DEBUG && console.log(`[Workflow] WaveSpeed image submitted, polling taskId=${data.taskId}`);
      const resultUrl = await pollWavespeedStatus(data.taskId, undefined, undefined, signal);
      return { url: resultUrl };
    }

    const resultUrl = data.url || data.imageUrl;
    if (!resultUrl) throw new Error('No image URL returned from WaveSpeed API');
    return { url: resultUrl };
  }

  // Nano Banana 2: submit to /api/workflows/image (fal.ai direct)
  body.model = config.model || 'nano-banana-2';
  body.num_images = config.numImages || 1;

  const response = await fetch('/api/workflows/image', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Image generation error: ${response.status} - ${errText}`);
  }

  const data = await response.json();

  // fal.ai returns direct URL (no polling needed)
  const resultUrl = data.url || data.imageUrl;
  if (!resultUrl) throw new Error('No image URL returned from image generation API');
  DEBUG && console.log(`[Workflow] Nano Banana 2 complete: ${resultUrl.substring(0, 80)}`);
  return { url: resultUrl };
}

async function executeVideoGeneration(
  config: VideoGenerationNodeConfig,
  resolvedPrompt: string,
  nodeId: string,
  onUpdate: ExecutionCallback,
  imageUrl?: string,
): Promise<Record<string, unknown>> {
  onUpdate(nodeId, 'polling'); // Show polling status while processing

  // Merge image URL from upstream connection or config
  const finalImageUrl = imageUrl || config.imageUrl || config.imageUrls?.[0];
  // Merge upstream image with config references (dedup) so R2V gets all references,
  // not just the single source_media image.
  const finalImageUrls = Array.from(new Set([
    ...(imageUrl ? [imageUrl] : []),
    ...(config.imageUrls || []),
  ]));

  // Send all config fields — the API route handles backend routing (fal.ai vs Kie.ai)
  const response = await fetch('/api/workflows/video', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      prompt: resolvedPrompt,
      model: config.model,
      duration: config.duration,
      aspectRatio: config.aspectRatio,
      sourceType: config.sourceType,
      generateAudio: config.generateAudio,
      // Image inputs
      imageUrl: finalImageUrl,
      imageUrls: finalImageUrls.length > 0 ? finalImageUrls : undefined,
      // Provider-specific options
      mode: config.mode,
      sound: config.sound,
      promptOptimizer: config.promptOptimizer,
      fixedLens: config.fixedLens,
      resolution: config.resolution,
      // Start/end frame images (Kling 3.0, Seedance I2V)
      startImageUrl: config.startImageUrl,
      endImageUrl: config.endImageUrl,
      // Reference arrays (Seedance R2V)
      videoUrls: config.videoUrls?.length ? config.videoUrls : undefined,
      audioUrls: config.audioUrls?.length ? config.audioUrls : undefined,
      // Extended fields (previously dead — now wired through)
      negativePrompt: config.negativePrompt,
      voiceIds: config.voiceControl && config.voiceIds?.length ? config.voiceIds : undefined,
      // Kling 3.0 Custom Multi-Shot
      shots: config.shots?.length ? config.shots : undefined,
      shotType: config.shotType,
      // Kling 3.0 Element Reference (facial/subject binding)
      elements: config.elements?.length ? config.elements : undefined,
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Video generation error: ${response.status} - ${errText}`);
  }

  const data = await response.json();

  // If the API returned a taskId (async submit), poll client-side for completion.
  // This avoids Vercel function timeouts for long-running generations (Kling 5-10 min).
  if (data.taskId && !data.url) {
    onUpdate(nodeId, 'polling');
    const videoUrl = await pollVideoStatus(data.taskId, 900_000, 5_000);
    return { url: videoUrl, model: data.model || '' };
  }

  if (!data.url) {
    throw new Error('No video URL returned from video generation API');
  }

  return {
    url: data.url,
    model: data.model,
  };
}

async function executeAudioGeneration(
  config: AudioGenerationNodeConfig,
  resolvedText: string,
): Promise<Record<string, unknown>> {
  const requestBody: Record<string, unknown> = {
    text: resolvedText,
    voice: config.voiceId || 'rachel',
    provider: config.provider || 'elevenlabs',
  };

  // Provider-specific params
  if (config.provider === 'chatterbox') {
    requestBody.audioUrl = config.audioUrl;
    requestBody.temperature = config.temperature ?? 0.7;
    requestBody.cfg = config.cfg ?? 0.6;
    requestBody.exaggeration = config.exaggeration ?? 0.25;
  } else {
    // ElevenLabs / MiniMax
    requestBody.stability = config.stability;
    requestBody.similarityBoost = config.similarityBoost;
  }

  const response = await fetch('/api/text-to-speech', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(requestBody),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Audio generation error: ${response.status} - ${errText}`);
  }

  const blob = await response.blob();

  // Upload audio blob to storage to get an HTTP URL (required for lipsync)
  const formData = new FormData();
  const fileName = `audio-${Date.now()}.mp3`;
  formData.append('file', blob, fileName);
  formData.append('fileName', fileName);

  const uploadRes = await fetch('/api/workflows/upload', {
    method: 'POST',
    body: formData,
  });

  if (!uploadRes.ok) {
    const errData = await uploadRes.json().catch(() => ({ error: 'Upload failed' }));
    throw new Error(`Failed to upload generated audio: ${errData.error || 'Unknown error'}`);
  }

  const uploadData = await uploadRes.json();
  DEBUG && console.log(`[Workflow] Audio uploaded: ${uploadData.url}`);

  return { url: uploadData.url, duration: 0, type: 'audio' };
}

async function executeLipsync(
  config: LipsyncNodeConfig,
  upstreamOutputs: Record<string, Record<string, unknown>>,
  edges: Edge[],
  nodeId: string,
  onUpdate: ExecutionCallback,
  signal?: AbortSignal,
): Promise<Record<string, unknown>> {
  // Find upstream audio and image/video URLs based on handle connections
  let audioUrl = '';
  let imageUrl = '';

  const incomingEdges = edges.filter((e) => e.target === nodeId);

  // First, try to find connections by handle ID (image, audio, video)
  for (const edge of incomingEdges) {
    const sourceOutput = upstreamOutputs[edge.source];
    if (!sourceOutput?.url) continue;

    const url = sourceOutput.url as string;
    const handleId = edge.targetHandle;

    if (handleId === 'audio') {
      audioUrl = url;
    } else if (handleId === 'image' || handleId === 'video') {
      imageUrl = url;
    }
  }

  // Fallback: if no handle-based connections, use type heuristics
  if (!audioUrl || !imageUrl) {
    for (const output of Object.values(upstreamOutputs)) {
      if (output.url && typeof output.url === 'string') {
        const url = output.url as string;
        if (!audioUrl && (output.type === 'audio' || url.includes('audio') || url.includes('.mp3') || url.includes('.wav'))) {
          audioUrl = url;
        } else if (!imageUrl && (output.type === 'video' || output.type === 'image' || url.includes('video') || url.includes('.mp4') || url.includes('.png') || url.includes('.jpg'))) {
          imageUrl = url;
        } else if (!imageUrl) {
          // Default to treating it as image/video if no type hint
          imageUrl = url;
        }
      }
    }
  }

  if (!audioUrl || !imageUrl) {
    throw new Error('Lipsync requires both audio (connected to Audio handle) and image/video (connected to Image handle) inputs');
  }

  // Validate input type matches model requirements
  if (LIPSYNC_MODEL_INPUT_TYPE[config.model] === 'video') {
    const isLikelyImage = /\.(jpg|jpeg|png|gif|webp|bmp|svg)(\?|$)/i.test(imageUrl);
    if (isLikelyImage) {
      throw new Error(
        `"${config.model}" requires video input, but received an image. ` +
        `Switch to OmniHuman v1.5 or Fabric 1.0 for image input, or add a Video Generation node upstream.`
      );
    }
  }

  DEBUG && console.log(`[Workflow] Lipsync model=${config.model}, audio: ${audioUrl}, image: ${imageUrl}`);

  // Route to correct API based on model selection
  if (config.model === 'omnihuman-1.5') {
    // Use ByteDance OmniHuman v1.5 via FAL (image + audio input)
    // Uses synchronous endpoint — the API call blocks until result is ready (no polling needed)
    DEBUG && console.log(`[Workflow] Using OmniHuman v1.5 for lipsync (synchronous)`);
    onUpdate(nodeId, 'running');

    const response = await fetch('/api/omnihuman-lipsync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        imageUrl: imageUrl,
        audioUrl,
        resolution: config.resolution || '1080p',
        turboMode: config.turboMode || false,
      }),
      signal,
    });

    if (!response.ok) {
      const errText = await response.text();
      let errMsg = `OmniHuman error: ${response.status}`;
      try { const parsed = JSON.parse(errText); if (parsed.error) errMsg += ` - ${parsed.error}`; } catch { errMsg += ` - ${errText}`; }
      throw new Error(errMsg);
    }

    const data = await response.json();

    if (data.status !== 'completed' || !data.url) {
      throw new Error('OmniHuman completed but returned no video URL');
    }

    DEBUG && console.log(`[Workflow] OmniHuman completed (sync): ${data.url.substring(0, 80)}...`);

    return {
      url: data.url,
      status: 'completed',
    };
  } else if (config.model === 'pixverse') {
    // Use PixVerse Lipsync via FAL (video input only)
    DEBUG && console.log(`[Workflow] Using PixVerse Lipsync for lipsync`);

    const response = await fetch('/api/pixverse-lipsync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        videoUrl: imageUrl,
        audioUrl,
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`PixVerse Lipsync error: ${response.status} - ${errText}`);
    }

    const data = await response.json();
    const requestId = data.requestId;
    const falStatusUrl = data.statusUrl || null;
    const falResponseUrl = data.responseUrl || null;

    if (!requestId) {
      throw new Error('No requestId returned from PixVerse Lipsync API');
    }

    DEBUG && console.log(`[Workflow] PixVerse Lipsync queued: ${requestId}`, { falStatusUrl, falResponseUrl });

    const result = await pollForPixVerseLipsyncCompletion(requestId, nodeId, onUpdate, undefined, undefined, signal, falStatusUrl, falResponseUrl);

    return {
      url: result.url,
      requestId,
      status: 'completed',
    };
  } else if (config.model === 'sync-lipsync-2' || config.model === 'sync-lipsync-2-pro') {
    // Use Sync Lipsync v2 via FAL
    const falModel = config.model === 'sync-lipsync-2-pro' ? 'lipsync-2-pro' : 'lipsync-2';
    DEBUG && console.log(`[Workflow] Using Sync Lipsync v2 (${falModel}) for lipsync`);

    const response = await fetch('/api/sync-lipsync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        videoUrl: imageUrl,
        audioUrl,
        model: falModel,
        syncMode: config.syncMode || 'cut_off',
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Sync Lipsync error: ${response.status} - ${errText}`);
    }

    const data = await response.json();
    const requestId = data.requestId;
    const falStatusUrl = data.statusUrl || null;
    const falResponseUrl = data.responseUrl || null;

    if (!requestId) {
      throw new Error('No requestId returned from Sync Lipsync API');
    }

    DEBUG && console.log(`[Workflow] Sync Lipsync queued: ${requestId}`, { falStatusUrl, falResponseUrl });

    const result = await pollForSyncLipsyncCompletion(requestId, nodeId, onUpdate, undefined, undefined, signal, falStatusUrl, falResponseUrl);

    return {
      url: result.url,
      requestId,
      status: 'completed',
    };
  } else if (config.model === 'fabric-1.0') {
    // Use Veed Fabric API via FAL
    DEBUG && console.log(`[Workflow] Using Veed Fabric API for lipsync`);

    const response = await fetch('/api/generate-fabric', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        imageUrl,
        audioUrl,
        resolution: config.resolution || '720p',
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Veed Fabric error: ${response.status} - ${errText}`);
    }

    const data = await response.json();
    const requestId = data.requestId;
    const falStatusUrl = data.statusUrl || null;
    const falResponseUrl = data.responseUrl || null;

    if (!requestId) {
      throw new Error('No requestId returned from Veed Fabric API');
    }

    DEBUG && console.log(`[Workflow] Fabric queued: ${requestId}`, { falStatusUrl, falResponseUrl });

    // Poll until the Fabric video is ready
    const result = await pollForFabricCompletion(requestId, nodeId, onUpdate, undefined, undefined, signal, falStatusUrl, falResponseUrl);

    return {
      url: result.url,
      requestId,
      status: 'completed',
    };
  } else {
    // Use lipsync.dev API (default)
    DEBUG && console.log(`[Workflow] Using lipsync.dev API for lipsync`);

    const response = await fetch('/api/lipsync/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        audioUrl,
        videoUrl: imageUrl,
        resolution: config.resolution || '720p',
        fps: 30,
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Lipsync error: ${response.status} - ${errText}`);
    }

    const data = await response.json();
    const jobId = data.jobId || data.job_id;

    if (!jobId) {
      throw new Error('No jobId returned from lipsync API');
    }

    // Poll until the lipsync video is ready
    const result = await pollForLipsyncCompletion(jobId, nodeId, onUpdate, undefined, undefined, signal);

    return {
      url: result.url,
      jobId,
      status: 'completed',
    };
  }
}

// ---------------------------------------------------------------------------
// Video Extend executor (Veo 3.1 via FAL)
// ---------------------------------------------------------------------------

async function executeVideoExtend(
  config: VideoExtendNodeConfig,
  upstreamOutputs: Record<string, Record<string, unknown>>,
  edges: Edge[],
  nodeId: string,
  onUpdate: ExecutionCallback,
  signal?: AbortSignal,
): Promise<Record<string, unknown>> {
  // Find upstream video URL and optional text prompt
  let videoUrl = '';
  let promptOverride = '';

  const incomingEdges = edges.filter((e) => e.target === nodeId);
  for (const edge of incomingEdges) {
    const sourceOutput = upstreamOutputs[edge.source];
    if (!sourceOutput) continue;

    const handleId = edge.targetHandle;

    if (handleId === 'video' && sourceOutput.url && typeof sourceOutput.url === 'string') {
      videoUrl = sourceOutput.url as string;
    } else if (handleId === 'text_prompt') {
      // Text prompt from upstream node
      const text = (sourceOutput.text || sourceOutput.script || sourceOutput.content || sourceOutput.url || '') as string;
      if (text) promptOverride = text;
    }
  }

  // Fallback: type heuristics
  if (!videoUrl) {
    for (const output of Object.values(upstreamOutputs)) {
      if (output.url && typeof output.url === 'string') {
        const url = output.url as string;
        if (output.type === 'video' || url.includes('video') || url.includes('.mp4')) {
          videoUrl = url;
          break;
        }
      }
    }
  }

  if (!videoUrl) {
    throw new Error('Video Extend requires a video input (connect a Video Gen or Media node)');
  }

  const prompt = promptOverride || config.prompt || 'Continue the scene naturally, maintaining the same style and motion.';
  const method = config.method || 'veo-extend';

  DEBUG && console.log(`[Workflow] Video Extend (${method}): video=${videoUrl.substring(0, 50)}..., prompt="${prompt.substring(0, 80)}..."`);

  // ── Method 1: Veo 3.1 native extend (original behavior) ──
  if (method === 'veo-extend') {
    const response = await fetch('/api/video-extend', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        videoUrl,
        prompt,
        duration: config.duration || '7s',
        resolution: config.resolution || '720p',
        aspectRatio: config.aspectRatio || 'auto',
        generateAudio: config.generateAudio ?? true,
        negativePrompt: config.negativePrompt || undefined,
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Video Extend error: ${response.status} - ${errText}`);
    }

    const data = await response.json();
    const requestId = data.requestId;

    if (!requestId) {
      throw new Error('No requestId returned from Video Extend API');
    }

    const result = await pollForVideoExtendCompletion(requestId, nodeId, onUpdate, undefined, undefined, signal);

    return {
      url: result.url,
      requestId,
      status: 'completed',
    };
  }

  // ── Methods 2 & 3: Seedance R2V / I2V (extract last frame → generate continuation) ──
  onUpdate(nodeId, 'running');

  // Step 1: Extract last frame (and optionally audio) from the source video
  const extractResponse = await fetch('/api/extract-frame', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      videoUrl,
      extractAudio: method === 'seedance-r2v' && (config.carryAudio ?? true),
    }),
  });

  if (!extractResponse.ok) {
    const errText = await extractResponse.text();
    throw new Error(`Frame extraction error: ${extractResponse.status} - ${errText}`);
  }

  const extractData = await extractResponse.json();
  const frameUrl = extractData.frameUrl as string;
  const audioUrl = extractData.audioUrl as string | undefined;

  DEBUG && console.log(`[Workflow] Video Extend: extracted frame=${frameUrl?.substring(0, 50)}..., audio=${audioUrl ? 'yes' : 'no'}`);

  // Step 2: Generate continuation video via the standard video generation API
  // The API route handles fal.ai routing for Seedance models
  onUpdate(nodeId, 'polling');

  const isFast = config.seedanceModel === 'seedance-2-fast' || !config.seedanceModel;

  if (method === 'seedance-r2v') {
    // R2V: pass last frame as image_urls + optional audio as audio_urls
    const r2vModel = isFast ? 'seedance-2-ref-fast' : 'seedance-2-ref';
    // Build prompt with @Image1 reference for visual continuity
    let r2vPrompt = prompt;
    if (!r2vPrompt.includes('@Image')) {
      r2vPrompt = `Continue from the scene shown in @Image1. ${r2vPrompt}`;
    }
    if (audioUrl && !r2vPrompt.includes('@Audio')) {
      r2vPrompt = `${r2vPrompt} Maintain the same voice tone and style as @Audio1.`;
    }

    const response = await fetch('/api/workflows/video', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt: r2vPrompt,
        model: r2vModel,
        duration: parseDurationToNumber(config.duration || '7s'),
        aspectRatio: config.aspectRatio || '9:16',
        sourceType: 'text_to_video',
        generateAudio: config.generateAudio ?? true,
        imageUrls: [frameUrl],
        audioUrls: audioUrl ? [audioUrl] : undefined,
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Seedance R2V error: ${response.status} - ${errText}`);
    }

    const data = await response.json();

    // If async (taskId returned), poll for completion
    if (data.taskId && !data.url) {
      onUpdate(nodeId, 'polling');
      const resultUrl = await pollVideoStatus(data.taskId, 900_000, 5_000);
      return { url: resultUrl, model: r2vModel, status: 'completed' };
    }

    return { url: data.url, model: data.model || r2vModel, status: 'completed' };
  }

  // ── Method 3: Seedance I2V (last frame as start_frame) ──
  const i2vModel = isFast ? 'seedance-2-i2v-fast' : 'seedance-2-i2v';

  const response = await fetch('/api/workflows/video', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      prompt,
      model: i2vModel,
      duration: parseDurationToNumber(config.duration || '7s'),
      aspectRatio: config.aspectRatio || '9:16',
      sourceType: 'image_to_video',
      generateAudio: config.generateAudio ?? true,
      startImageUrl: frameUrl,
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Seedance I2V error: ${response.status} - ${errText}`);
  }

  const data = await response.json();

  // If async (taskId returned), poll for completion
  if (data.taskId && !data.url) {
    onUpdate(nodeId, 'polling');
    const resultUrl = await pollVideoStatus(data.taskId, 900_000, 5_000);
    return { url: resultUrl, model: i2vModel, status: 'completed' };
  }

  return { url: data.url, model: data.model || i2vModel, status: 'completed' };
}

/** Parse duration strings like '5s', '7s', '10s' to numeric seconds */
function parseDurationToNumber(dur: string): number {
  return parseInt(dur.replace('s', ''), 10) || 7;
}

// ---------------------------------------------------------------------------
// Face Swap executor
// ---------------------------------------------------------------------------

async function executeFaceSwap(
  config: FaceSwapNodeConfig,
  upstreamOutputs: Record<string, Record<string, unknown>>,
  edges: Edge[],
  nodeId: string,
  onUpdate: ExecutionCallback,
  signal?: AbortSignal,
): Promise<Record<string, unknown>> {
  // Find upstream target (image/video to swap face ONTO) and source face URLs
  let targetUrl = '';
  let sourceFaceUrl = config.sourceFaceUrl || '';

  // Find connections by handle ID (target, face)
  const incomingEdges = edges.filter((e) => e.target === nodeId);
  for (const edge of incomingEdges) {
    const sourceOutput = upstreamOutputs[edge.source];
    if (!sourceOutput?.url) continue;

    const url = sourceOutput.url as string;
    const handleId = edge.targetHandle;

    if (handleId === 'target') {
      targetUrl = url;
    } else if (handleId === 'face') {
      if (config.sourceType === 'upstream') {
        sourceFaceUrl = url;
      }
    }
  }

  // Fallback: if no handle-based connections, try to infer from types
  if (!targetUrl || (!sourceFaceUrl && config.sourceType === 'upstream')) {
    for (const output of Object.values(upstreamOutputs)) {
      if (output.url && typeof output.url === 'string') {
        const url = output.url as string;
        // Skip audio files
        if (url.includes('.mp3') || url.includes('.wav') || url.includes('audio')) {
          continue;
        }
        // If we need target and this looks like a video/image
        if (!targetUrl) {
          targetUrl = url;
        } else if (!sourceFaceUrl && config.sourceType === 'upstream') {
          // Use the second one as face source
          sourceFaceUrl = url;
        }
      }
    }
  }

  if (!targetUrl) {
    throw new Error('Face Swap requires a target image/video (connected to Target handle)');
  }

  if (!sourceFaceUrl) {
    throw new Error('Face Swap requires a source face image (connected to Face handle or uploaded URL)');
  }

  DEBUG && console.log(`[Workflow] FaceSwap: targetType=${config.targetType}, target=${targetUrl.substring(0, 50)}, face=${sourceFaceUrl.substring(0, 50)}`);

  const response = await fetch('/api/face-swap', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      sourceFaceUrl,
      targetUrl,
      targetType: config.targetType,
      enhanceFace: config.enhanceFace,
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Face swap error: ${response.status} - ${errText}`);
  }

  const data = await response.json();
  const requestId = data.requestId;

  if (!requestId) {
    throw new Error('No requestId returned from face swap API');
  }

  // Poll until the face swap is ready
  const result = await pollForFaceSwapCompletion(requestId, config.targetType, nodeId, onUpdate, undefined, undefined, signal);

  return {
    url: result.url,
    requestId,
    status: 'completed',
    type: config.targetType,
  };
}

// ---------------------------------------------------------------------------
// Upscaler executor
// ---------------------------------------------------------------------------

async function executeUpscaler(
  config: UpscalerNodeConfig,
  upstreamOutputs: Record<string, Record<string, unknown>>,
  edges: Edge[],
  nodeId: string,
  signal?: AbortSignal,
): Promise<Record<string, unknown>> {
  // Find upstream image URL
  let imageUrl = '';

  const incomingEdges = edges.filter((e) => e.target === nodeId);
  for (const edge of incomingEdges) {
    const sourceOutput = upstreamOutputs[edge.source];
    if (sourceOutput?.url && typeof sourceOutput.url === 'string') {
      const url = sourceOutput.url as string;
      // Only accept HTTP URLs for images (skip audio files)
      if (url.startsWith('http') && !url.includes('.mp3') && !url.includes('.wav') && !url.includes('audio')) {
        imageUrl = url;
        break;
      }
    }
  }

  if (!imageUrl) {
    throw new Error('Upscaler requires an image input from a connected node');
  }

  // Route to WaveSpeed Ultimate or FAL ESRGAN based on engine selection
  if (config.engine === 'wavespeed-ultimate') {
    DEBUG && console.log(`[Workflow] Upscaler: WaveSpeed Ultimate, target=${config.targetResolution || '4k'}, image=${imageUrl}`);

    const response = await fetch('/api/wavespeed/upscale', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        imageUrl,
        targetResolution: config.targetResolution || '4k',
        outputFormat: config.outputFormat || 'png',
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`WaveSpeed upscale error: ${response.status} - ${errText}`);
    }

    const data = await response.json();

    // WaveSpeed now returns { taskId, provider: "wavespeed" } for async polling
    if (data.taskId && data.provider === 'wavespeed') {
      DEBUG && console.log(`[Workflow] WaveSpeed upscale submitted, polling taskId=${data.taskId}`);
      const resultUrl = await pollWavespeedStatus(data.taskId, undefined, undefined, signal);
      return { url: resultUrl, type: 'image' };
    }

    return {
      url: data.url,
      type: 'image',
    };
  }

  // Default: FAL ESRGAN
  DEBUG && console.log(`[Workflow] Upscaler: FAL ESRGAN, scale=${config.scale}x, model=${config.model}, image=${imageUrl}`);

  const response = await fetch('/api/upscale', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      imageUrl,
      scale: config.scale,
      model: config.model,
      denoise: config.denoise,
      faceEnhance: config.faceEnhance,
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Upscale error: ${response.status} - ${errText}`);
  }

  const data = await response.json();

  return {
    url: data.url,
    width: data.width,
    height: data.height,
    type: 'image',
  };
}

// ---------------------------------------------------------------------------
// UGC Generator executor (compound: TTS → Lipsync → optional Upscale)
// ---------------------------------------------------------------------------

async function executeUgcGenerator(
  config: UgcGeneratorNodeConfig,
  upstreamOutputs: Record<string, Record<string, unknown>>,
  edges: Edge[],
  nodeId: string,
  onUpdate: ExecutionCallback,
  signal?: AbortSignal,
): Promise<Record<string, unknown>> {
  // 1. Resolve actor image — from upstream or config
  let actorImageUrl = config.actorImageUrl;
  const incomingEdges = edges.filter((e) => e.target === nodeId);
  for (const edge of incomingEdges) {
    const sourceOutput = upstreamOutputs[edge.source];
    if (!sourceOutput?.url) continue;
    const handleId = edge.targetHandle;
    if (handleId === 'image_input' && typeof sourceOutput.url === 'string') {
      actorImageUrl = sourceOutput.url;
    }
  }
  if (!actorImageUrl) {
    throw new Error('UGC Generator requires an actor image — set one in config or connect an image upstream');
  }

  // 2. Resolve script — from upstream or config
  let script = config.script;
  if (config.scriptFromInput) {
    for (const edge of incomingEdges) {
      const sourceOutput = upstreamOutputs[edge.source];
      const handleId = edge.targetHandle;
      if (handleId === 'script_input' && sourceOutput?.text && typeof sourceOutput.text === 'string') {
        script = sourceOutput.text;
        break;
      }
    }
    // Fallback: check any upstream for text
    if (!script) {
      for (const edge of incomingEdges) {
        const sourceOutput = upstreamOutputs[edge.source];
        if (sourceOutput?.text && typeof sourceOutput.text === 'string') {
          script = sourceOutput.text;
          break;
        }
      }
    }
  }
  if (!script?.trim()) {
    throw new Error('UGC Generator requires a script — write one in config or connect a text node upstream');
  }

  // 3. Generate TTS audio
  DEBUG && console.log(`[Workflow] UGC Generator: TTS with ${config.ttsProvider}, voice=${config.voiceName}`);
  onUpdate(nodeId, 'running', { step: 'Generating audio...' });

  const audioConfig: AudioGenerationNodeConfig = {
    provider: config.ttsProvider,
    voiceId: config.voiceId,
    voiceName: config.voiceName,
    textSource: 'template',
    textTemplate: script,
    stability: config.stability ?? 0.5,
    similarityBoost: config.similarityBoost ?? 0.75,
    textFromInput: false,
    // Chatterbox-specific
    audioUrl: config.audioUrl,
    audioFileName: config.audioFileName,
    cfg: config.cfg,
    temperature: config.ttsTemperature,
    exaggeration: config.exaggeration,
  };
  const audioResult = await executeAudioGeneration(audioConfig, script);
  const audioUrl = audioResult.url as string;
  if (!audioUrl) throw new Error('TTS failed — no audio URL returned');
  DEBUG && console.log(`[Workflow] UGC Generator: Audio ready: ${audioUrl.substring(0, 80)}...`);

  // 4. Run Lipsync
  onUpdate(nodeId, 'running', { step: 'Running lipsync...' });
  const lipsyncConfig: LipsyncNodeConfig = {
    model: config.lipsyncModel,
    resolution: config.lipsyncResolution,
    syncMode: config.syncMode,
    turboMode: config.turboMode,
  };
  // Build fake upstream outputs for the lipsync executor
  const lipsyncUpstream: Record<string, Record<string, unknown>> = {
    '__ugc_audio': { url: audioUrl, type: 'audio' },
    '__ugc_image': { url: actorImageUrl, type: 'image' },
  };
  const lipsyncEdges: Edge[] = [
    { id: '__ugc_e1', source: '__ugc_audio', target: nodeId, targetHandle: 'audio' } as Edge,
    { id: '__ugc_e2', source: '__ugc_image', target: nodeId, targetHandle: 'video' } as Edge,
  ];
  const lipsyncResult = await executeLipsync(lipsyncConfig, lipsyncUpstream, lipsyncEdges, nodeId, onUpdate, signal);
  const lipsyncUrl = lipsyncResult.url as string;
  if (!lipsyncUrl) throw new Error('Lipsync failed — no video URL returned');
  DEBUG && console.log(`[Workflow] UGC Generator: Lipsync ready: ${lipsyncUrl.substring(0, 80)}...`);

  // 5. Optional Upscale
  let finalUrl = lipsyncUrl;
  let upscaledUrl: string | undefined;
  if (config.enableUpscale) {
    onUpdate(nodeId, 'running', { step: 'Upscaling video...' });
    DEBUG && console.log(`[Workflow] UGC Generator: Upscaling with ${config.upscaleEngine}`);

    if (config.upscaleEngine === 'wavespeed-ultimate') {
      const upRes = await fetch('/api/wavespeed/upscale', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageUrl: lipsyncUrl,
          targetResolution: config.upscaleTarget || '4k',
          outputFormat: 'png',
        }),
      });
      if (!upRes.ok) {
        const errText = await upRes.text();
        throw new Error(`Upscale error: ${upRes.status} - ${errText}`);
      }
      const upData = await upRes.json();
      if (upData.taskId && upData.provider === 'wavespeed') {
        finalUrl = await pollWavespeedStatus(upData.taskId, undefined, undefined, signal);
      } else {
        finalUrl = upData.url;
      }
    } else {
      const upRes = await fetch('/api/upscale', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageUrl: lipsyncUrl,
          scale: 4,
          model: 'real-esrgan',
          denoise: 0.5,
          faceEnhance: true,
        }),
      });
      if (!upRes.ok) {
        const errText = await upRes.text();
        throw new Error(`Upscale error: ${upRes.status} - ${errText}`);
      }
      const upData = await upRes.json();
      finalUrl = upData.url;
    }
    upscaledUrl = finalUrl;
    DEBUG && console.log(`[Workflow] UGC Generator: Upscale complete: ${finalUrl.substring(0, 80)}...`);
  }

  return {
    url: finalUrl,
    audioUrl,
    lipsyncUrl,
    upscaledUrl,
    type: 'video',
    status: 'completed',
  };
}

// ---------------------------------------------------------------------------
// Smart Ads Generator executor
// ---------------------------------------------------------------------------

async function pollForSmartAdsImageCompletion(
  taskId: string,
  maxWaitMs: number = 300_000,  // 5 minutes total
  intervalMs: number = 4_000,   // 4 seconds between polls
  maxRetries: number = 75,      // max 75 retries
  signal?: AbortSignal,
): Promise<{ url: string }> {
  const start = Date.now();
  let retries = 0;

  while (Date.now() - start < maxWaitMs && retries < maxRetries) {
    retries++;
    try {
      const res = await fetchWithTimeout(
        `/api/image-status?taskId=${taskId}`,
        { signal },
        10_000  // 10 second timeout per request
      );

      if (!res.ok) {
        throw new Error(`Image status check failed: ${res.status}`);
      }

      const data = await res.json();

      if (data.status === 'completed' && data.imageUrl) {
        return { url: data.imageUrl };
      }
      if (data.status === 'failed') {
        throw new Error(data.failMsg || 'Image generation failed');
      }
    } catch (err) {
      // If the external signal aborted, re-throw immediately (user cancelled)
      if (signal?.aborted) throw err;
      // If fetch timed out internally, continue polling (don't throw)
      if (err instanceof Error && err.name === 'AbortError') {
        console.warn(`[Workflow] Poll timeout for task ${taskId}, retrying...`);
      } else {
        throw err;
      }
    }

    await abortableSleep(intervalMs, signal);
  }

  throw new Error(`Image generation timed out after ${retries} retries / ${Math.round((Date.now() - start) / 1000)}s`);
}

async function executeSmartAdsGenerator(
  config: SmartAdsGeneratorNodeConfig,
  nodeId: string,
  onUpdate: ExecutionCallback,
  context: ExecutionContext,
  signal?: AbortSignal,
): Promise<Record<string, unknown>> {
  const creatives: Array<{
    headline: string;
    primaryText: string;  // Changed from subheadline to match API response
    cta: string;
    angle: string;
    style: string;
    imageUrl?: string;
  }> = [];
  const urls: string[] = [];
  const exportedIds: string[] = [];

  // Validate required fields - use defaults if not provided
  const industry = config.industry || 'other';
  const targetAudience = config.targetAudience || 'General audience';

  // Step 1: Analyze URL if in URL mode and no cache
  let productInfo = {
    productSummary: config.analysisCache?.productSummary || config.productDescription || '',
    keyBenefits: config.analysisCache?.keyBenefits || [],
    targetAudience: targetAudience,
    brandVoice: config.brandVoice || '',
    industry: industry,
  };

  if (config.sourceMode === 'url' && !config.analysisCache?.productSummary && config.productUrl) {
    DEBUG && console.log(`[Workflow] Smart Ads: Analyzing URL ${config.productUrl}`);
    onUpdate(nodeId, 'running', { step: 'Analyzing product URL...' });

    const analyzeRes = await fetch('/api/generate-smart-ad', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'analyze',
        url: config.productUrl,
        industry: industry,
      }),
    });

    if (!analyzeRes.ok) {
      const errData = await analyzeRes.json().catch(() => ({}));
      throw new Error(errData.error || `URL analysis failed: ${analyzeRes.status}`);
    }

    const analyzeData = await analyzeRes.json();
    productInfo = {
      productSummary: analyzeData.productSummary || '',
      keyBenefits: analyzeData.keyBenefits || [],
      targetAudience: analyzeData.targetAudienceInsights || targetAudience,
      brandVoice: analyzeData.brandVoice || config.brandVoice || '',
      industry: industry,
    };
  }

  // Step 2: Generate creatives using the Smart Ads API
  DEBUG && console.log(`[Workflow] Smart Ads: Generating ${config.variationCount} creatives`);
  onUpdate(nodeId, 'running', { step: `Generating ${config.variationCount} creative variations...` });

  const generateRes = await fetch('/api/generate-smart-ad', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      action: 'generate-creatives',
      productDescription: productInfo.productSummary,
      industry: productInfo.industry,
      targetAudience: productInfo.targetAudience,
      brandVoice: productInfo.brandVoice,
      angleIds: config.angleIds,
      styleIds: config.styleIds,
      variationCount: config.variationCount,
      analysisContext: config.analysisCache ? {
        productSummary: config.analysisCache.productSummary,
        keyBenefits: config.analysisCache.keyBenefits,
      } : undefined,
    }),
  });

  if (!generateRes.ok) {
    const errData = await generateRes.json().catch(() => ({}));
    throw new Error(errData.error || `Creative generation failed: ${generateRes.status}`);
  }

  const generateData = await generateRes.json();
  let rawCreatives = generateData.creatives || [];

  if (rawCreatives.length === 0) {
    throw new Error('No creatives were generated');
  }

  // If using custom text, override the AI-generated text
  if (config.useCustomText && (config.customHeadlines?.length || 0) > 0) {
    DEBUG && console.log(`[Workflow] Smart Ads: Using custom text for ${config.customHeadlines?.length} creatives`);
    rawCreatives = rawCreatives.map((creative: { id: string; angle: string; style: string; headline: string; primaryText: string; cta: string; visualDescription: string }, idx: number) => ({
      ...creative,
      headline: config.customHeadlines?.[idx] || creative.headline,
      primaryText: config.customSubheadlines?.[idx] || creative.primaryText,
      cta: config.customCtas?.[idx] || creative.cta,
    }));
  }

  // If using custom style, add it to the visual description
  if (config.useCustomStyle && config.customStyleDescription) {
    DEBUG && console.log(`[Workflow] Smart Ads: Adding custom style: ${config.customStyleDescription.substring(0, 50)}...`);
    rawCreatives = rawCreatives.map((creative: { id: string; angle: string; style: string; headline: string; primaryText: string; cta: string; visualDescription: string }) => ({
      ...creative,
      visualDescription: `${creative.visualDescription}. Custom style requirements: ${config.customStyleDescription}`,
    }));
  }

  // Step 3: Generate images for each creative
  DEBUG && console.log(`[Workflow] Smart Ads: Generating ${rawCreatives.length} images`);

  // Calculate aspect ratio dimensions
  const aspectMap: Record<string, { width: number; height: number }> = {
    '1:1': { width: 1024, height: 1024 },
    '4:5': { width: 1024, height: 1280 },
    '9:16': { width: 1024, height: 1820 },
    '16:9': { width: 1820, height: 1024 },
  };
  const dimensions = aspectMap[config.aspectRatio] || aspectMap['1:1'];
  const resolution = config.resolution === '2K' ? 2048 : 1024;
  const scale = resolution / 1024;

  // Generate images in parallel batches
  // The API expects the full creative object with: id, headline, primaryText, cta, visualDescription, angle, style
  const imagePromises = rawCreatives.map(async (creative: {
    id: string;
    headline: string;
    primaryText: string;
    cta: string;
    angle: string;
    style: string;
    visualDescription: string;
  }, idx: number) => {
    onUpdate(nodeId, 'running', { step: `Generating image ${idx + 1}/${rawCreatives.length}...` });

    const imageRes = await fetchWithTimeout('/api/generate-smart-ad', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'generate-images',
        creatives: [{
          id: creative.id || String(idx + 1),
          headline: creative.headline,
          primaryText: creative.primaryText,
          cta: creative.cta,
          visualDescription: creative.visualDescription,
          angle: creative.angle,
          style: creative.style,
        }],
        aspectRatio: config.aspectRatio,
        resolution: config.resolution || '2K',
        referenceImages: config.referenceImageUrls || [],
        productContext: productInfo.productSummary,
      }),
    }, 60_000); // 60 second timeout for image generation request

    if (!imageRes.ok) {
      const errText = await imageRes.text().catch(() => '');
      console.warn(`[Workflow] Smart Ads: Image generation failed for creative ${idx + 1}:`, errText);
      return { ...creative, imageUrl: undefined, taskId: undefined };
    }

    const imageData = await imageRes.json();
    // The API returns taskIds as an array of { creativeId, taskId } objects
    const taskId = imageData.taskIds?.[0]?.taskId;

    if (!taskId) {
      console.warn(`[Workflow] Smart Ads: No taskId for creative ${idx + 1}`, imageData);
      return { ...creative, imageUrl: undefined, taskId: undefined };
    }

    DEBUG && console.log(`[Workflow] Smart Ads: Image task created for creative ${idx + 1}: ${taskId}`);
    return { ...creative, taskId };
  });

  // Use Promise.allSettled to handle individual failures gracefully
  const imageResults = await Promise.allSettled(imagePromises);
  const creativesWithTasks = imageResults.map((result, idx) => {
    if (result.status === 'fulfilled') {
      return result.value;
    } else {
      console.warn(`[Workflow] Smart Ads: Image promise ${idx + 1} rejected:`, result.reason);
      return { ...rawCreatives[idx], imageUrl: undefined, taskId: undefined };
    }
  });

  // Step 4: Poll for all images to complete
  DEBUG && console.log(`[Workflow] Smart Ads: Polling for image completion`);
  onUpdate(nodeId, 'polling', { step: 'Waiting for images to generate...' });

  const pollPromises = creativesWithTasks.map(async (creative: { headline: string; primaryText: string; cta: string; angle: string; style: string; taskId?: string }, idx: number) => {
    if (!creative.taskId) {
      creatives.push({
        headline: creative.headline,
        primaryText: creative.primaryText,
        cta: creative.cta,
        angle: creative.angle,
        style: creative.style,
        imageUrl: undefined,
      });
      return;
    }

    try {
      const result = await pollForSmartAdsImageCompletion(creative.taskId, undefined, undefined, undefined, signal);
      creatives.push({
        headline: creative.headline,
        primaryText: creative.primaryText,
        cta: creative.cta,
        angle: creative.angle,
        style: creative.style,
        imageUrl: result.url,
      });
      urls.push(result.url);
      onUpdate(nodeId, 'polling', { step: `Image ${idx + 1}/${creativesWithTasks.length} complete` });
    } catch (err) {
      console.warn(`[Workflow] Smart Ads: Image polling failed for creative ${idx + 1}:`, err);
      creatives.push({
        headline: creative.headline,
        primaryText: creative.primaryText,
        cta: creative.cta,
        angle: creative.angle,
        style: creative.style,
        imageUrl: undefined,
      });
    }
  });

  await Promise.all(pollPromises);

  // Step 5: Auto-export to library if enabled
  if (config.autoExportToLibrary && urls.length > 0) {
    const campaignInfo = config.campaignId ? ` to campaign ${config.campaignId}` : '';
    DEBUG && console.log(`[Workflow] Smart Ads: Exporting ${urls.length} images to library${campaignInfo}`);
    onUpdate(nodeId, 'running', { step: `Exporting ${urls.length} images to library...` });

    for (let i = 0; i < urls.length; i++) {
      const url = urls[i];
      const fileName = `smart-ad-${Date.now()}-${i + 1}.png`;

      try {
        const exportRes = await fetch('/api/workflows/export', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sourceUrl: url,
            fileName,
            type: 'image',
            tags: ['smart-ads', 'workflow'],
            campaignId: config.campaignId || undefined,
          }),
        });

        if (exportRes.ok) {
          const exportData = await exportRes.json();
          exportedIds.push(exportData.id || exportData.mediaId || '');
        }
      } catch (err) {
        console.warn(`[Workflow] Smart Ads: Export failed for image ${i + 1}:`, err);
      }
    }
  }

  DEBUG && console.log(`[Workflow] Smart Ads: Complete. Generated ${creatives.length} creatives, ${urls.length} images, exported ${exportedIds.length}`);

  return {
    creatives,
    urls,
    count: creatives.length,
    exportedIds,
    url: urls[0] || '', // First URL for simple access
  };
}

// ---------------------------------------------------------------------------
// Polling helper for Clone Video (via FAL Kling Motion Control)
// ---------------------------------------------------------------------------

async function pollForCloneVideoCompletion(
  requestId: string,
  nodeId: string,
  onUpdate: ExecutionCallback,
  maxWaitMs: number = 900_000, // 15 minutes (motion control is slow)
  intervalMs: number = 10_000, // 10 seconds
  signal?: AbortSignal,
): Promise<{ url: string }> {
  onUpdate(nodeId, 'polling');
  const start = Date.now();
  let consecutiveErrors = 0;
  const MAX_CONSECUTIVE_ERRORS = 3;

  while (Date.now() - start < maxWaitMs) {
    try {
      const res = await fetchWithTimeout(
        `/api/clone-video/status?requestId=${requestId}`,
        { signal },
        15_000, // 15 second timeout per request
      );

      if (!res.ok) {
        const errBody = await res.text().catch(() => '');
        consecutiveErrors++;
        console.warn(`[Workflow] CloneVideo poll error (${consecutiveErrors}/${MAX_CONSECUTIVE_ERRORS}): ${res.status} ${errBody}`);
        if (consecutiveErrors >= MAX_CONSECUTIVE_ERRORS) {
          throw new Error(`Clone video status check failed after ${MAX_CONSECUTIVE_ERRORS} retries: ${res.status} ${errBody}`);
        }
        await abortableSleep(intervalMs, signal);
        continue;
      }

      consecutiveErrors = 0; // reset on success
      const data = await res.json();
      DEBUG && console.log(`[Workflow] CloneVideo poll ${requestId}: status=${data.status}`);

      if (data.status === 'completed' && data.url) {
        return { url: data.url };
      }
      if (data.status === 'failed') {
        throw new Error(data.error || 'Clone video generation failed');
      }
    } catch (err) {
      // If the external signal aborted, re-throw immediately (user cancelled)
      if (signal?.aborted) throw err;
      // If it's a final error (not a fetch timeout), re-throw
      if (err instanceof Error && !err.name.includes('AbortError') && err.message.includes('after')) throw err;
      if (err instanceof Error && err.message.includes('Clone video')) throw err;

      consecutiveErrors++;
      console.warn(`[Workflow] CloneVideo poll fetch error (${consecutiveErrors}/${MAX_CONSECUTIVE_ERRORS}):`, err);
      if (consecutiveErrors >= MAX_CONSECUTIVE_ERRORS) throw err;
    }

    // Wait before next poll
    await abortableSleep(intervalMs, signal);
  }

  throw new Error('Clone video generation timed out after 15 minutes');
}

// ---------------------------------------------------------------------------
// Clone Video executor
// ---------------------------------------------------------------------------

async function executeCloneVideo(
  config: CloneVideoNodeConfig,
  upstreamOutputs: Record<string, Record<string, unknown>>,
  edges: Edge[],
  nodeId: string,
  onUpdate: ExecutionCallback,
  signal?: AbortSignal,
): Promise<Record<string, unknown>> {
  // Find upstream inputs via named handles: 'video' -> videoUrl, 'avatar' -> avatarImageUrl
  let videoUrl = config.sourceVideoUrl || '';
  let avatarImageUrl = '';

  const incomingEdges = edges.filter((e) => e.target === nodeId);
  for (const edge of incomingEdges) {
    const sourceOutput = upstreamOutputs[edge.source];
    if (!sourceOutput?.url) continue;

    const url = sourceOutput.url as string;
    const handleId = edge.targetHandle;

    if (handleId === 'video') {
      videoUrl = url;
    } else if (handleId === 'avatar') {
      avatarImageUrl = url;
    }
  }

  // Fallback: if no handle-based connections, infer from types
  if (!videoUrl || !avatarImageUrl) {
    for (const output of Object.values(upstreamOutputs)) {
      if (output.url && typeof output.url === 'string') {
        const url = output.url as string;
        if (!videoUrl && (url.includes('video') || url.includes('.mp4'))) {
          videoUrl = url;
        } else if (!avatarImageUrl && (url.includes('.png') || url.includes('.jpg') || url.includes('.webp') || output.type === 'image')) {
          avatarImageUrl = url;
        }
      }
    }
  }

  // Fallback to built-in config sources (avatar images, scraped/uploaded videos)
  if (!avatarImageUrl && config.avatarImages?.length > 0) {
    avatarImageUrl = config.avatarImages[0];
  }

  if (!videoUrl) {
    // Check scraped videos for selected one
    const selectedScraped = config.scrapedVideos?.find((v) => v.selected);
    if (selectedScraped?.videoUrl) {
      videoUrl = selectedScraped.videoUrl;
    }
    // Check uploaded videos for selected one
    if (!videoUrl) {
      const selectedUploaded = config.uploadedVideos?.find((v) => v.selected);
      if (selectedUploaded?.videoUrl) {
        videoUrl = selectedUploaded.videoUrl;
      }
    }
  }

  if (!videoUrl) {
    throw new Error('Clone Video requires a reference video (connected to Video handle, configured URL, or scraped/uploaded video)');
  }
  if (!avatarImageUrl) {
    throw new Error('Clone Video requires an avatar image (connected to Avatar handle or configured in node)');
  }

  DEBUG && console.log(`[Workflow] CloneVideo: orientation=${config.characterOrientation}, video=${videoUrl.substring(0, 50)}, avatar=${avatarImageUrl.substring(0, 50)}`);

  const response = await fetch('/api/clone-video', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      imageUrl: avatarImageUrl,
      videoUrl,
      prompt: config.prompt || undefined,
      characterOrientation: config.characterOrientation,
      keepOriginalSound: config.keepOriginalSound,
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Clone video error: ${response.status} - ${errText}`);
  }

  const data = await response.json();
  const requestId = data.requestId;

  if (!requestId) {
    throw new Error('No requestId returned from clone video API');
  }

  // Poll until complete
  const result = await pollForCloneVideoCompletion(requestId, nodeId, onUpdate, undefined, undefined, signal);

  return {
    url: result.url,
    requestId,
    status: 'completed',
    type: 'video',
  };
}

// ---------------------------------------------------------------------------
// Remake Video executor
// ---------------------------------------------------------------------------

async function executeRemakeVideo(
  config: RemakeVideoNodeConfig,
  upstreamOutputs: Record<string, Record<string, unknown>>,
  edges: Edge[],
  nodeId: string,
  onUpdate: ExecutionCallback,
): Promise<Record<string, unknown>> {
  // Find upstream video URL
  let videoUrl = config.sourceVideoUrl || '';

  if (config.videoFromInput || !videoUrl) {
    const incomingEdges = edges.filter((e) => e.target === nodeId);
    for (const edge of incomingEdges) {
      const sourceOutput = upstreamOutputs[edge.source];
      if (sourceOutput?.url && typeof sourceOutput.url === 'string') {
        videoUrl = sourceOutput.url as string;
        break;
      }
    }
  }

  if (!videoUrl) {
    throw new Error('Remake Video requires a source video URL');
  }

  DEBUG && console.log(`[Workflow] RemakeVideo: model=${config.model}, video=${videoUrl.substring(0, 50)}`);

  // Step 1: Extract frames client-side (GPT-4o only accepts images)
  onUpdate(nodeId, 'running', { step: 'Extracting video frames...' });
  const frames = await extractVideoFrames(videoUrl);

  // Step 2: Analyze video frames and extract a remake prompt
  onUpdate(nodeId, 'running', { step: 'Analyzing video structure...' });

  const analyzeRes = await fetch('/api/remake-video', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      videoUrl,
      frames,
      avatarDescription: config.avatarDescription || undefined,
    }),
  });

  if (!analyzeRes.ok) {
    const errText = await analyzeRes.text();
    throw new Error(`Remake analysis error: ${analyzeRes.status} - ${errText}`);
  }

  const analyzeData = await analyzeRes.json();
  const remakePrompt = analyzeData.remakePrompt;

  if (!remakePrompt) {
    throw new Error('Failed to generate remake prompt from video analysis');
  }

  DEBUG && console.log(`[Workflow] RemakeVideo: remake prompt generated (${remakePrompt.length} chars)`);

  // Step 2: Generate video using the extracted prompt
  onUpdate(nodeId, 'running', { step: 'Generating remake video...' });

  const videoRes = await fetch('/api/workflows/video', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      prompt: remakePrompt,
      model: config.model,
      duration: config.duration,
      aspectRatio: config.aspectRatio,
      sourceType: 'text_to_video',
    }),
  });

  if (!videoRes.ok) {
    const errText = await videoRes.text();
    throw new Error(`Remake video generation error: ${videoRes.status} - ${errText}`);
  }

  const videoData = await videoRes.json();

  return {
    url: videoData.url || videoData.videoUrl || videoData.output_url,
    taskId: videoData.taskId || videoData.task_id || videoData.id || videoData.jobId,
    prompt: remakePrompt,
    analysis: analyzeData.analysis,
    type: 'video',
  };
}

// ---------------------------------------------------------------------------
// Influencer executor (selector mode passes character data, generate mode
// creates an image using the character's prompt details)
// ---------------------------------------------------------------------------

async function executeInfluencer(
  config: InfluencerNodeConfig,
  nodeId: string,
  onUpdate: ExecutionCallback,
  resolvedPrompt: string,
  signal?: AbortSignal,
): Promise<Record<string, unknown>> {
  if (!config.characterId && !config.characterName) {
    throw new Error('No character selected. Choose an AI influencer in the config panel.');
  }

  // In "selector" mode, just pass character metadata downstream
  if (config.mode === 'selector') {
    // Try to fetch character details from API
    let imageUrl = '';
    let promptDetails = '';

    try {
      const res = await fetch(`/api/characters?id=${encodeURIComponent(config.characterId)}`);
      if (res.ok) {
        const data = await res.json();
        const character = data.character || data;
        imageUrl = character.imageUrl || character.image_url || '';
        promptDetails = character.prompt || character.characterPrompt || '';
      }
    } catch {
      console.warn(`[Workflow] Could not fetch character ${config.characterId}`);
    }

    return {
      characterId: config.characterId,
      name: config.characterName,
      promptDetails: config.includePromptDetails ? promptDetails : '',
      url: imageUrl,
      imageUrl,
      text: config.includePromptDetails ? promptDetails : config.characterName,
    };
  }

  // In "generate" mode, create an image using the character's appearance prompt
  onUpdate(nodeId, 'running', { step: 'Generating AI influencer image...' });

  const prompt = resolvedPrompt || config.prompt || '';
  if (!prompt.trim()) {
    throw new Error('Influencer Generate: prompt is required. Add a prompt or connect an upstream text node.');
  }

  // Use Kie Nano Banana 2 for image generation (same as image_generation node)
  const body: Record<string, unknown> = {
    prompt,
    model: 'nano-banana-2',
    aspect_ratio: config.aspectRatio || '9:16',
    resolution: config.resolution || '2K',
    output_format: 'png',
  };

  const genRes = await fetch('/api/generate-image', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!genRes.ok) {
    const errData = await genRes.json().catch(() => ({}));
    throw new Error((errData as { error?: string }).error || `Image generation failed: ${genRes.status}`);
  }

  const genData = await genRes.json();

  // Poll for completion (same pattern as image_generation)
  let imageUrl = genData.url || genData.imageUrl || '';

  if (genData.taskId && !imageUrl) {
    onUpdate(nodeId, 'polling', { step: 'Waiting for image generation...' });
    imageUrl = await pollKieStatus(genData.taskId, undefined, undefined, signal) || '';
  }

  if (!imageUrl) {
    throw new Error('Influencer image generation failed: no image URL returned');
  }

  return {
    characterId: config.characterId,
    name: config.characterName,
    promptDetails: prompt,
    url: imageUrl,
    imageUrl,
    text: prompt,
    type: 'image',
  };
}

// ---------------------------------------------------------------------------
// Influencer Swap executor
// ---------------------------------------------------------------------------

async function executeInfluencerSwap(
  config: InfluencerSwapNodeConfig,
  nodeId: string,
  onUpdate: ExecutionCallback,
  signal?: AbortSignal,
): Promise<Record<string, unknown>> {
  const urls: string[] = [];

  // ── Validate inputs ──
  const avatarUrls = config.manualReferenceImages || [];
  if (avatarUrls.length === 0) {
    throw new Error('No reference avatar images. Upload your AI influencer images in "Manual Reference Images".');
  }

  // ── Auto-mode: scrape, random-select, then proceed ──
  let selectedIgImages: InfluencerSwapImage[];

  if (config.autoMode) {
    const profiles = config.profiles || [];
    if (profiles.length === 0) {
      throw new Error('Auto Mode: no Instagram profiles configured. Add profiles in Step 2.');
    }

    // Step 0a: Auto-scrape from configured profiles
    onUpdate(nodeId, 'running', { step: `Auto-scraping ${profiles.length} IG profile(s)...` });
    const scrapeRes = await fetchWithTimeout('/api/instagram/scrape', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ profiles, limit: 50 }),
      signal,
    }, 120_000); // 2 min timeout for scrape
    if (!scrapeRes.ok) {
      const errData = await scrapeRes.json().catch(() => ({}));
      throw new Error((errData as { error?: string }).error || `Auto-scrape failed: ${scrapeRes.status}`);
    }
    const scrapeData = await scrapeRes.json();
    const allImages: InfluencerSwapImage[] = (scrapeData.images || []).map(
      (img: { url: string; thumbnail?: string; profileUsername?: string; caption?: string }) => ({
        url: img.url,
        thumbnail: img.thumbnail,
        selected: false,
        profileUsername: img.profileUsername,
        caption: img.caption,
      }),
    );

    if (allImages.length === 0) {
      throw new Error('Auto Mode: no images found from scraped profiles.');
    }

    // Step 0b: Random-select N images, excluding previously used source URLs
    const previouslyUsed = new Set(config.previouslyUsedUrls || []);
    let available = allImages.filter((img) => !previouslyUsed.has(img.url));

    // If all images have been used, reset the history and use the full pool
    if (available.length === 0) {
      DEBUG && console.log(`[Workflow] InfluencerSwap auto-mode: all ${allImages.length} images used, cycling pool`);
      available = allImages;
    }

    const count = Math.min(config.autoSelectCount || 1, available.length);
    const shuffled = [...available].sort(() => Math.random() - 0.5);
    selectedIgImages = shuffled.slice(0, count).map((img) => ({ ...img, selected: true }));

    DEBUG && console.log(`[Workflow] InfluencerSwap auto-mode: scraped ${allImages.length}, available ${available.length}, selected ${selectedIgImages.length}`);
  } else {
    selectedIgImages = (config.scrapedImages || []).filter((img) => img.selected);
    if (selectedIgImages.length === 0) {
      throw new Error('No Instagram images selected. Scrape an IG profile and select images to replicate.');
    }
  }

  // ── Step 1: Analyze IG images to extract pose/scene/style ──
  const alreadyAnalyzed = selectedIgImages.filter((img) => img.analysis?.generatedPrompt);
  const needsAnalysis = selectedIgImages.filter((img) => !img.analysis?.generatedPrompt);

  let analyses: Array<{ url: string; analysis: NonNullable<InfluencerSwapImage['analysis']> }> =
    alreadyAnalyzed.map((img) => ({ url: img.url, analysis: img.analysis! }));

  if (needsAnalysis.length > 0) {
    onUpdate(nodeId, 'running', { step: `Analyzing ${needsAnalysis.length} IG image(s) with AI Vision...` });

    const analyzeRes = await fetchWithTimeout('/api/instagram/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageUrls: needsAnalysis.map((img) => img.url), mode: 'identity-swap' }),
      signal,
    }, 90_000); // 90s timeout for GPT-4o Vision analysis

    if (!analyzeRes.ok) {
      const errData = await analyzeRes.json().catch(() => ({}));
      throw new Error(errData.error || `Image analysis failed: ${analyzeRes.status}`);
    }

    const analyzeData = await analyzeRes.json();
    analyses = [...analyses, ...(analyzeData.analyses || [])];
    DEBUG && console.log(`[Workflow] InfluencerSwap: analysis complete, ${analyses.length} total analyses`);
  }

  // ── Step 2: Generate new images — pose image as @1, avatar images as @2+ ──
  // This matches the identity-swap prompt structure where:
  //   @1 = original IG image (pose/scene reference)
  //   @2+ = avatar/character reference images
  const total = analyses.length;
  for (let i = 0; i < total; i++) {
    const { url: igImageUrl, analysis } = analyses[i];

    onUpdate(nodeId, 'running', { step: `Generating image ${i + 1}/${total}...` });

    // Re-upload Instagram CDN URLs to owned storage (CDN URLs may be blocked by AI models)
    let poseUrl = igImageUrl;
    const needsReupload = poseUrl.startsWith('data:') ||
      poseUrl.includes('cdninstagram.com') ||
      poseUrl.includes('fbcdn.net') ||
      poseUrl.includes('instagram.com');

    if (needsReupload) {
      try {
        onUpdate(nodeId, 'running', { step: `Image ${i + 1}/${total}: re-uploading pose...` });
        const proxyUrl = poseUrl.startsWith('data:') ? poseUrl : `/api/image-proxy?url=${encodeURIComponent(poseUrl)}`;
        const blob = await fetch(proxyUrl).then(r => r.blob());
        const file = new File([blob], `pose-${Date.now()}.jpg`, { type: blob.type || 'image/jpeg' });
        const fd = new FormData();
        fd.append('file', file);
        fd.append('fileName', file.name);
        const upRes = await fetch('/api/workflows/upload', { method: 'POST', body: fd });
        const upData = await upRes.json();
        if (upRes.ok && upData.url) {
          DEBUG && console.log(`[Workflow] InfluencerSwap: re-uploaded pose: ${upData.url.slice(0, 80)}...`);
          poseUrl = upData.url;
        }
      } catch (err) {
        console.warn('[Workflow] InfluencerSwap: failed to re-upload pose, using original:', err);
      }
    }

    const isWaveSpeed = config.generationModel === 'z-image-turbo';
    const MAX_RETRIES = 2;
    let imageGenerated = false;

    for (let attempt = 0; attempt <= MAX_RETRIES && !imageGenerated; attempt++) {
      try {
        if (attempt > 0) {
          onUpdate(nodeId, 'running', { step: `Image ${i + 1}/${total} retrying (attempt ${attempt + 1})...` });
          await new Promise((r) => setTimeout(r, 2000));
        }

        if (isWaveSpeed) {
          // WaveSpeed Z-Image Turbo — only supports a single reference image URL
          const body: Record<string, unknown> = {
            prompt: analysis.generatedPrompt,
            aspect_ratio: config.aspectRatio,
            resolution: config.resolution,
            output_format: config.outputFormat,
            reference_image: avatarUrls[0],
          };

          const genRes = await fetchWithTimeout('/api/wavespeed/generate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
            signal,
          }, 30_000);

          if (!genRes.ok) {
            const errData = await genRes.json().catch(() => ({}));
            throw new Error(errData.error || `WaveSpeed ${genRes.status}`);
          }

          const genData = await genRes.json();
          if (genData.taskId && genData.provider === 'wavespeed') {
            onUpdate(nodeId, 'running', { step: `Image ${i + 1}/${total} queued, waiting for WaveSpeed...` });
            const imageUrl = await pollWavespeedStatus(genData.taskId, undefined, undefined, signal);
            if (imageUrl) {
              urls.push(imageUrl);
              imageGenerated = true;
            }
          }
        } else {
          // Kie Nano Banana 2 — pose as @1, avatar images as @2+ (up to 14 total)
          const imageInput = [poseUrl, ...avatarUrls].slice(0, 14);
          DEBUG && console.log(`[Workflow] InfluencerSwap: image_input @1=${poseUrl.slice(0, 60)}, @2+=${avatarUrls.length} avatar(s)`);

          const body: Record<string, unknown> = {
            prompt: analysis.generatedPrompt,
            model: 'nano-banana-2',
            aspect_ratio: config.aspectRatio,
            resolution: config.resolution,
            output_format: config.outputFormat,
            image_input: imageInput,
          };

          const genRes = await fetchWithTimeout('/api/generate-image', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
            signal,
          }, 30_000);

          if (!genRes.ok) {
            const errData = await genRes.json().catch(() => ({}));
            throw new Error(errData.error || `Kie ${genRes.status}`);
          }

          const genData = await genRes.json();
          if (genData.taskId) {
            onUpdate(nodeId, 'running', { step: `Image ${i + 1}/${total} queued, waiting for Kie...` });
            const imageUrl = await pollKieStatus(genData.taskId, undefined, undefined, signal);
            if (imageUrl) {
              urls.push(imageUrl);
              imageGenerated = true;
            }
          } else {
            console.error(`[Workflow] InfluencerSwap: Kie returned no taskId`, genData);
            throw new Error('Image generation API returned no task ID');
          }
        }
      } catch (err) {
        const errMsg = err instanceof Error ? err.message : String(err);
        console.error(`[Workflow] InfluencerSwap image ${i + 1} attempt ${attempt + 1} failed:`, errMsg);

        if (attempt >= MAX_RETRIES) {
          onUpdate(nodeId, 'running', { step: `Image ${i + 1}/${total} failed after retry. Continuing...` });
        }
      }
    }
  }

  if (urls.length === 0) {
    throw new Error('No images were successfully generated');
  }

  // ── Step 3: Auto-export to media library if enabled ──
  const exportedIds: string[] = [];
  if (config.autoExportToLibrary) {
    onUpdate(nodeId, 'running', { step: `Exporting ${urls.length} image(s) to media library...` });
    for (const url of urls) {
      try {
        const exportRes = await fetchWithTimeout('/api/workflows/export', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sourceUrl: url,
            type: 'image',
            fileName: `influencer-swap-${Date.now()}.${config.outputFormat || 'png'}`,
          }),
          signal,
        }, 30_000);
        if (exportRes.ok) {
          const exportData = await exportRes.json();
          const id = exportData.mediaItem?.id || exportData.mediaId;
          if (id) exportedIds.push(id);
        }
      } catch (err) {
        console.error('[Workflow] InfluencerSwap export error:', err);
      }
    }
  }

  // Collect IG captions from the selected images for downstream nodes (e.g. LLM caption generation)
  const captions = selectedIgImages
    .map((img) => img.caption)
    .filter((c): c is string => Boolean(c));

  return {
    urls,
    imageCount: urls.length,
    analyses: analyses.map((a) => a.analysis),
    exportedIds,
    // Explicit flag so downstream Export node knows to skip re-exporting
    _autoExportedToLibrary: config.autoExportToLibrary && exportedIds.length > 0,
    url: urls[0],
    captions,
    text: captions.length > 0 ? captions.join('\n\n---\n\n') : '',
    // Track which source IG images were used so the store can update config for dedup
    _usedSourceUrls: selectedIgImages.map((img) => img.url),
  };
}

// ---------------------------------------------------------------------------
// Filename template resolver
// ---------------------------------------------------------------------------

function resolveFileName(
  template: string,
  context: { date: string; index: number; workflowName: string },
): string {
  return template
    .replace(/\{\{date\}\}/g, context.date)
    .replace(/\{\{index\}\}/g, String(context.index))
    .replace(/\{\{workflow_name\}\}/g, context.workflowName);
}

// ---------------------------------------------------------------------------
// Export executor
// ---------------------------------------------------------------------------

async function executeExport(
  config: ExportNodeConfig,
  upstreamOutputs: Record<string, Record<string, unknown>>,
  context: { workflowName: string; iteration: number; userId: string },
  edges: Edge[],
  nodeId: string,
): Promise<Record<string, unknown>> {
  // Collect only HTTP(S) URLs from DIRECTLY connected upstream nodes
  // This ensures we export the immediate upstream output (e.g., generated image)
  // rather than earlier nodes in the chain (e.g., original media input)
  const urls: string[] = [];
  const directUpstreamEdges = edges.filter((e) => e.target === nodeId);
  for (const edge of directUpstreamEdges) {
    const output = upstreamOutputs[edge.source];
    if (output?.url && typeof output.url === 'string' && output.url.startsWith('http')) {
      urls.push(output.url);
    }
  }

  if (urls.length === 0) {
    throw new Error('No downloadable URLs found. Ensure upstream nodes produced HTTP URLs.');
  }

  const dateStr = new Date().toISOString().split('T')[0];
  const fileName = resolveFileName(config.fileNameTemplate || 'workflow-{{date}}-{{index}}', {
    date: dateStr,
    index: context.iteration,
    workflowName: context.workflowName,
  });

  const primaryUrl = urls[0];
  const extension = config.format || primaryUrl.split('.').pop() || 'png';
  const fullFileName = `${fileName}.${extension}`;

  if (config.destination === 'download') {
    // Use server-side proxy to avoid CORS issues with external CDN URLs
    const downloadUrl = `/api/workflows/download?url=${encodeURIComponent(primaryUrl)}&filename=${encodeURIComponent(fullFileName)}`;

    // Defer download to next tick to avoid blocking React state updates
    // This prevents UI freeze after workflow completion
    setTimeout(() => {
      const a = document.createElement('a');
      a.href = downloadUrl;
      a.download = fullFileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }, 100);

    return {
      url: primaryUrl,
      urls,
      exported: true,
      fileName: fullFileName,
      destination: 'download',
    };
  }

  if (config.destination === 'library') {
    // Check if upstream node already auto-exported these images to the library
    // (e.g. Influencer Swap with autoExportToLibrary = true)
    const upstreamAlreadyExported = directUpstreamEdges.some((edge) => {
      const output = upstreamOutputs[edge.source];
      return output?._autoExportedToLibrary === true;
    });

    if (upstreamAlreadyExported) {
      DEBUG && console.log('[Workflow] Export: upstream already exported to library, skipping duplicate');
      return {
        url: primaryUrl,
        urls,
        exported: true,
        fileName: fullFileName,
        destination: 'library',
        skippedDuplicate: true,
      };
    }

    const mediaType = ['mp4', 'webm', 'gif'].includes(extension) ? 'video' : 'image';

    const res = await fetch('/api/workflows/export', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sourceUrl: primaryUrl,
        fileName: fullFileName,
        type: mediaType,
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Failed to save to media library: ${errText}`);
    }

    const data = await res.json();
    return {
      url: data.url || primaryUrl,
      urls,
      exported: true,
      fileName: fullFileName,
      destination: 'library',
    };
  }

  // Fallback — just return the URLs
  return { url: primaryUrl, urls, exported: true };
}

// ---------------------------------------------------------------------------
// Content Reference executor
// ---------------------------------------------------------------------------

async function executeContentReference(
  config: ContentReferenceNodeConfig,
  nodeId: string,
  onUpdate: ExecutionCallback,
): Promise<Record<string, unknown>> {
  if (!config.url) {
    throw new Error('No URL configured');
  }

  onUpdate(nodeId, 'running', { step: 'Extracting content...' });

  const response = await fetch('/api/workflows/content-reference', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      url: config.url,
      extractKeyFrames: config.extractKeyFrames,
      summarize: config.summarize,
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Content reference error: ${response.status} - ${errText}`);
  }

  const data = await response.json();
  const metadata = data.metadata || {};
  const transcriptionError = typeof metadata.transcriptionError === 'string' ? metadata.transcriptionError : '';

  // If transcription failed, surface the error loudly: the `text` output
  // explicitly says transcript is unavailable (with reason) rather than
  // silently substituting the caption — the caption stays in `description`
  // and `caption` for nodes that want to opt in.
  let text = data.transcript || '';
  if (!text && transcriptionError) {
    text = `[Transcript unavailable — ${transcriptionError}]${data.description ? `\n\nCaption (not the spoken transcript):\n${data.description}` : ''}`;
  } else if (!text) {
    text = data.description || '';
  }

  return {
    transcript: data.transcript || '',
    title: data.title || '',
    description: data.description || '',
    caption: data.caption || data.description || '',
    source_url: config.url,
    text,
    summary: data.summary || '',
    metadata,
    transcriptionError,
  };
}

// ---------------------------------------------------------------------------
// Scraper executors — thin wrappers around content-reference API
// ---------------------------------------------------------------------------

async function executeYouTubeScraper(
  config: YouTubeScraperNodeConfig,
  nodeId: string,
  onUpdate: ExecutionCallback,
): Promise<Record<string, unknown>> {
  if (!config.url) throw new Error('No YouTube URL configured');
  onUpdate(nodeId, 'running', { step: 'Extracting YouTube content...' });

  const response = await fetch('/api/workflows/content-reference', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      url: config.url,
      extractKeyFrames: config.extractKeyFrames,
      summarize: config.summarize,
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`YouTube scraper error: ${response.status} - ${errText}`);
  }

  const data = await response.json();
  return {
    transcript: data.transcript || '',
    title: data.title || '',
    description: data.description || '',
    source_url: config.url,
    text: data.transcript || data.description || '',
    summary: data.summary || '',
    metadata: data.metadata || {},
    channel: data.metadata?.author || '',
    thumbnail_url: data.metadata?.thumbnailUrl || '',
  };
}

async function executeTikTokScraper(
  config: TikTokScraperNodeConfig,
  nodeId: string,
  onUpdate: ExecutionCallback,
): Promise<Record<string, unknown>> {
  if (!config.url) throw new Error('No TikTok URL configured');
  onUpdate(nodeId, 'running', { step: 'Extracting TikTok content...' });

  const response = await fetch('/api/workflows/content-reference', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      url: config.url,
      summarize: config.summarize,
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`TikTok scraper error: ${response.status} - ${errText}`);
  }

  const data = await response.json();
  return {
    transcript: data.transcript || '',
    title: data.title || '',
    description: data.description || '',
    source_url: config.url,
    text: data.transcript || data.description || '',
    summary: data.summary || '',
    metadata: data.metadata || {},
  };
}

async function executeInstagramScraper(
  config: InstagramScraperNodeConfig,
  nodeId: string,
  onUpdate: ExecutionCallback,
): Promise<Record<string, unknown>> {
  if (!config.url) throw new Error('No Instagram URL configured');
  onUpdate(nodeId, 'running', { step: 'Extracting Instagram content...' });

  const response = await fetch('/api/workflows/content-reference', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      url: config.url,
      summarize: config.summarize,
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Instagram scraper error: ${response.status} - ${errText}`);
  }

  const data = await response.json();
  return {
    transcript: data.transcript || '',
    title: data.title || '',
    description: data.description || '',
    source_url: config.url,
    text: data.transcript || data.description || '',
    summary: data.summary || '',
    metadata: data.metadata || {},
  };
}

async function executeWebScraper(
  config: WebScraperNodeConfig,
  nodeId: string,
  onUpdate: ExecutionCallback,
): Promise<Record<string, unknown>> {
  if (!config.url) throw new Error('No URL configured');
  onUpdate(nodeId, 'running', { step: 'Scraping web page...' });

  const response = await fetch('/api/workflows/content-reference', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      url: config.url,
      summarize: config.summarize,
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Web scraper error: ${response.status} - ${errText}`);
  }

  const data = await response.json();
  return {
    transcript: data.transcript || '',
    title: data.title || '',
    description: data.description || '',
    source_url: config.url,
    text: data.transcript || data.description || '',
    summary: data.summary || '',
    metadata: data.metadata || {},
  };
}

async function executeAgent(
  config: AgentNodeConfig,
  goal: string,
  upstreamContext?: string,
  upstreamImageUrls?: string[],
  signal?: AbortSignal,
): Promise<Record<string, unknown>> {
  const response = await fetch('/api/workflows/agent', {
    method: 'POST',
    signal,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      goal,
      mode: config.mode || 'script_writer',
      provider: config.provider,
      model: config.model,
      temperature: config.temperature,
      maxTokens: config.maxTokens,
      maxIterations: config.maxIterations,
      upstreamContext: upstreamContext || undefined,
      upstreamImageUrls: upstreamImageUrls?.length ? upstreamImageUrls : undefined,
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Agent API error: ${response.status} - ${errText}`);
  }

  const data = await response.json();
  return {
    text: data.text || '',
    url: data.url || null,
    urls: data.urls || [],
    imageUrls: data.imageUrls || [],
    videoUrls: data.videoUrls || [],
    audioUrls: data.audioUrls || [],
    iterationCount: data.iterationCount || 0,
    toolHistory: data.toolHistory || [],
  };
}

// ---------------------------------------------------------------------------
// Mirage AI — polling & execution
// ---------------------------------------------------------------------------

async function pollMirageVideoStatus(
  videoId: string,
  onUpdate: ExecutionCallback,
  nodeId: string,
  signal?: AbortSignal,
): Promise<string> {
  const MAX_POLLS = 100; // 5min at 3s interval
  for (let i = 0; i < MAX_POLLS; i++) {
    if (signal?.aborted) throw new Error('Cancelled');
    await new Promise((r) => setTimeout(r, 3000));

    const res = await fetch(`/api/workflows/mirage?videoId=${videoId}`);
    if (!res.ok) throw new Error(`Mirage poll error: ${res.status}`);
    const data = await res.json();

    const status = (data.status || '').toLowerCase();
    DEBUG && console.log(`[Workflow] Mirage poll ${videoId}: status=${status}, progress=${data.progress || 0}, downloadUrl=${data.downloadUrl ? 'yes' : 'no'}`);
    onUpdate(nodeId, 'polling', { progress: data.progress || 0, step: `Processing... ${data.progress || 0}%` });

    if (status === 'completed' || status === 'done' || status === 'ready' || status === 'complete') {
      const downloadUrl = data.downloadUrl || '';
      if (!downloadUrl) {
        throw new Error('Mirage video completed but no download URL available');
      }
      return downloadUrl;
    }
    if (status === 'failed' || status === 'error') {
      throw new Error(`Mirage video processing failed: ${data.error || 'unknown error'}`);
    }
  }
  throw new Error('Mirage video processing timed out (5 min)');
}

async function pollMirageOperationStatus(
  operationId: string,
  mode: string,
  onUpdate: ExecutionCallback,
  nodeId: string,
  signal?: AbortSignal,
): Promise<string> {
  const MAX_POLLS = 100; // 5min at 3s interval
  for (let i = 0; i < MAX_POLLS; i++) {
    if (signal?.aborted) throw new Error('Cancelled');
    await new Promise((r) => setTimeout(r, 3000));

    const res = await fetch(`/api/workflows/mirage?operationId=${operationId}&mode=${mode}`);
    if (!res.ok) throw new Error(`Mirage operation poll error: ${res.status}`);
    const data = await res.json();

    const status = (data.status || '').toLowerCase();
    onUpdate(nodeId, 'polling', { progress: data.progress || 0, step: `Processing... ${data.progress || 0}%` });

    if (status === 'completed' || status === 'done' || status === 'ready') {
      const url = data.url || '';
      if (!url) {
        throw new Error(`Mirage ${mode} completed but no download URL available`);
      }
      return url;
    }
    if (status === 'failed' || status === 'error') {
      throw new Error(`Mirage ${mode} processing failed`);
    }
  }
  throw new Error(`Mirage ${mode} processing timed out (5 min)`);
}

async function executeMirage(
  config: MirageNodeConfig,
  nodeOutputs: Record<string, Record<string, unknown>>,
  edges: Edge[],
  nodeId: string,
  onUpdate: ExecutionCallback,
  signal?: AbortSignal,
): Promise<Record<string, unknown>> {
  switch (config.mode) {
    case 'captions': {
      if (!config.templateId) throw new Error('Mirage Captions: no template selected');
      // Get upstream video URL
      const videoUrl = findUpstreamOutput(nodeId, edges, nodeOutputs, 'url');
      if (!videoUrl) throw new Error('Mirage Captions: no video URL from upstream');

      onUpdate(nodeId, 'running', { step: 'Uploading video & creating caption task...' });

      const res = await fetch('/api/workflows/mirage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'captions',
          videoUrl,
          templateId: config.templateId,
        }),
      });
      if (!res.ok) {
        const err = await res.text();
        throw new Error(`Mirage captions error: ${err}`);
      }
      const data = await res.json();

      // Poll for completion
      const downloadUrl = await pollMirageVideoStatus(data.videoId, onUpdate, nodeId, signal);
      return { url: downloadUrl, type: 'video', videoId: data.videoId };
    }

    case 'video': {
      // Get upstream image + audio URLs
      const upEdges = edges.filter((e) => e.target === nodeId);
      let imageUrl: string | undefined;
      let audioUrl: string | undefined;

      for (const e of upEdges) {
        const upOut = nodeOutputs[e.source];
        if (!upOut) continue;
        const url = (upOut.url as string) || '';
        const type = (upOut.type as string) || '';
        if (type === 'audio' || url.match(/\.(mp3|wav|ogg|m4a|aac)(\?|$)/i)) {
          audioUrl = url;
        } else if (type === 'image' || url.match(/\.(jpg|jpeg|png|webp)(\?|$)/i)) {
          imageUrl = url;
        } else if (!imageUrl && url) {
          imageUrl = url; // fallback: first URL as image
        }
      }

      if (!imageUrl) throw new Error('Mirage Video: no image URL from upstream');
      if (!audioUrl) throw new Error('Mirage Video: no audio URL from upstream');

      onUpdate(nodeId, 'running', { step: 'Creating talking-head video...' });

      const res = await fetch('/api/workflows/mirage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'video', imageUrl, audioUrl }),
      });
      if (!res.ok) {
        const err = await res.text();
        throw new Error(`Mirage video error: ${err}`);
      }
      const data = await res.json();

      const downloadUrl = await pollMirageVideoStatus(data.videoId, onUpdate, nodeId, signal);
      return { url: downloadUrl, type: 'video', videoId: data.videoId };
    }

    case 'creator': {
      if (!config.creatorName) throw new Error('Mirage Creator: no creator selected');
      // Get upstream script text
      const script = findUpstreamOutput(nodeId, edges, nodeOutputs, 'text');
      if (!script) throw new Error('Mirage Creator: no script from upstream');

      onUpdate(nodeId, 'running', { step: 'Submitting AI Creator job...' });

      const res = await fetch('/api/workflows/mirage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'creator',
          script,
          creatorName: config.creatorName,
          resolution: config.resolution,
        }),
      });
      if (!res.ok) {
        const err = await res.text();
        throw new Error(`Mirage creator error: ${err}`);
      }
      const data = await res.json();

      const url = await pollMirageOperationStatus(data.operationId, 'creator', onUpdate, nodeId, signal);
      return { url, type: 'video', operationId: data.operationId };
    }

    case 'ads': {
      if (!config.creatorName) throw new Error('Mirage Ads: no creator selected');
      const script = findUpstreamOutput(nodeId, edges, nodeOutputs, 'text');
      if (!script) throw new Error('Mirage Ads: no script from upstream');

      // Collect media URLs from upstream
      const mediaUrls: string[] = [];
      const upEdges = edges.filter((e) => e.target === nodeId);
      for (const e of upEdges) {
        const upOut = nodeOutputs[e.source];
        if (!upOut) continue;
        const url = upOut.url as string;
        if (url && url !== script) mediaUrls.push(url);
        if (Array.isArray(upOut.urls)) {
          for (const u of upOut.urls as string[]) { if (u) mediaUrls.push(u); }
        }
      }

      onUpdate(nodeId, 'running', { step: 'Submitting AI Ads job...' });

      const res = await fetch('/api/workflows/mirage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'ads',
          script,
          creatorName: config.creatorName,
          mediaUrls,
          resolution: config.resolution,
        }),
      });
      if (!res.ok) {
        const err = await res.text();
        throw new Error(`Mirage ads error: ${err}`);
      }
      const data = await res.json();

      const url = await pollMirageOperationStatus(data.operationId, 'ads', onUpdate, nodeId, signal);
      return { url, type: 'video', operationId: data.operationId };
    }

    default:
      throw new Error(`Mirage: unknown mode "${config.mode}"`);
  }
}

// ---------------------------------------------------------------------------
// Main executor
// ---------------------------------------------------------------------------

export async function executeWorkflow(
  nodes: Node<WorkflowNodeData>[],
  edges: Edge[],
  onUpdate: ExecutionCallback,
  context?: ExecutionContext,
  signal?: AbortSignal,
): Promise<WorkflowExecution> {
  const executionId = `exec-${Date.now()}`;
  const nodeStates: Record<string, NodeExecutionState> = {};
  const nodeOutputs: Record<string, Record<string, unknown>> = {};

  // Filter nodes by panel if panelId is provided
  let nodesToExecute = nodes;
  let edgesToUse = edges;

  if (context?.panelId) {
    // Only execute nodes within the specified panel (nodes with parentId === panelId)
    // Also include the panel node itself if needed
    nodesToExecute = nodes.filter(
      (n) => n.parentId === context.panelId || n.id === context.panelId
    );
    // Filter edges to only include those connecting nodes within the panel
    const nodeIdsInPanel = new Set(nodesToExecute.map((n) => n.id));
    edgesToUse = edges.filter(
      (e) => nodeIdsInPanel.has(e.source) && nodeIdsInPanel.has(e.target)
    );
    DEBUG && console.log(`[Workflow] Panel execution: ${nodesToExecute.length} nodes in panel ${context.panelId}`);
  }

  for (const node of nodesToExecute) {
    nodeStates[node.id] = { nodeId: node.id, status: 'pending' };
  }

  // Group nodes by level for parallel execution
  const levels = groupNodesByLevel(nodesToExecute, edgesToUse);
  DEBUG && console.log(`[Workflow] Executing ${nodesToExecute.length} nodes in ${levels.length} levels:`, levels);

  const execution: WorkflowExecution = {
    id: executionId,
    workflowId: '',
    userId: context?.userId || '',
    status: 'running',
    nodeStates,
    iteration: 1,
    startedAt: new Date().toISOString(),
  };

  // Helper to execute a single node
  const executeNode = async (nodeId: string): Promise<void> => {
    const node = nodesToExecute.find((n) => n.id === nodeId);
    if (!node) return;

    // Panel nodes — aggregate child outputs instead of skipping
    if (node.data.type === 'panel') {
      const panelChildren = nodes.filter((n) => n.parentId === nodeId);
      const segments: string[] = [];
      for (const child of panelChildren) {
        const childOut = nodeOutputs[child.id];
        if (!childOut) continue;
        const childText = (childOut.transcript as string) || (childOut.text as string) || (childOut.script as string) || '';
        if (!childText.trim()) continue;
        const childTitle = (childOut.title as string) || child.data.label || 'Source';
        const childLabel = child.data.label || child.data.type;
        segments.push(`=== ${childLabel}: ${childTitle} ===\n${childText}`);
      }
      const mergedText = segments.join('\n\n');
      const panelOutput = {
        text: mergedText,
        transcript: mergedText,
        source_count: panelChildren.length,
      };
      nodeOutputs[nodeId] = panelOutput;
      nodeStates[nodeId] = {
        nodeId,
        status: 'completed',
        output: panelOutput,
        completedAt: new Date().toISOString(),
      };
      onUpdate(nodeId, 'completed', panelOutput);
      return;
    }

    nodeStates[nodeId] = {
      nodeId,
      status: 'running',
      startedAt: new Date().toISOString(),
    };
    onUpdate(nodeId, 'running');

    let output: Record<string, unknown>;

    switch (node.data.type) {
      case 'runner':
        output = await executeRunner(node.data.config as RunnerNodeConfig);
        break;

      case 'media': {
        // Collect upstream image/video URLs for pass-through
        const mediaUpUrls: string[] = [];
        const mediaUpEdges = edges.filter((e) => e.target === nodeId);
        for (const e of mediaUpEdges) {
          const upOut = nodeOutputs[e.source];
          if (!upOut) continue;
          const u = (upOut.url as string) || (upOut.imageUrl as string);
          if (u && u.startsWith('http')) mediaUpUrls.push(u);
          if (Array.isArray(upOut.urls)) {
            for (const item of upOut.urls as string[]) {
              if (item && typeof item === 'string' && item.startsWith('http')) mediaUpUrls.push(item);
            }
          }
        }
        output = await executeMedia(node.data.config as MediaNodeConfig, mediaUpUrls.length > 0 ? mediaUpUrls : undefined);
        break;
      }

      case 'llm': {
        const llmConfig = node.data.config as LLMNodeConfig;
        let prompt = llmConfig.userPrompt;
        if (llmConfig.promptFromInput) {
          const upstreamText = findUpstreamOutput(nodeId, edges, nodeOutputs, 'text');
          prompt = upstreamText || prompt;
        }
        const resolvedPrompt = resolveTemplate(prompt, nodeOutputs);
        // Always gather upstream context (transcripts, text, titles, etc.)
        const llmUpstreamCtx = gatherUpstreamContext(nodeId, edges, nodeOutputs, nodes);
        // Collect upstream image URLs for vision mode
        let llmImageUrls: string[] | undefined;
        if (llmConfig.imageFromInput) {
          const urls: string[] = [];
          const upEdges = edges.filter((e) => e.target === nodeId);
          for (const e of upEdges) {
            const upOut = nodeOutputs[e.source];
            if (upOut) {
              const u = (upOut.url as string) || (upOut.imageUrl as string);
              if (u) urls.push(u);
              if (Array.isArray(upOut.urls)) {
                for (const item of upOut.urls as string[]) { if (item) urls.push(item); }
              }
            }
          }
          if (urls.length > 0) llmImageUrls = urls.slice(0, 4);
        }
        output = await executeLLM(llmConfig, resolvedPrompt, llmUpstreamCtx || undefined, llmImageUrls);
        break;
      }

      case 'image_deconstruction': {
        const deconConfig = node.data.config as ImageDeconstructionNodeConfig;
        // Find upstream image from the dedicated image_input slot OR any image-producing node
        let upstreamImg = findAllUpstreamBySlot(nodeId, edges, nodeOutputs, 'image_input')[0];
        if (!upstreamImg) {
          const upEdges = edges.filter((e) => e.target === nodeId);
          for (const e of upEdges) {
            const upOut = nodeOutputs[e.source];
            if (upOut) {
              const u = (upOut.url as string) || (upOut.imageUrl as string);
              if (u) { upstreamImg = u; break; }
              if (Array.isArray(upOut.urls) && upOut.urls[0]) { upstreamImg = upOut.urls[0] as string; break; }
            }
          }
        }
        output = await executeImageDeconstruction(deconConfig, upstreamImg);
        break;
      }

      case 'image_generation': {
        const imgConfig = node.data.config as ImageGenerationNodeConfig;
        let prompt = imgConfig.prompt;
        if (imgConfig.promptFromInput) {
          const upstreamText = findUpstreamOutput(nodeId, edges, nodeOutputs, 'text');
          prompt = upstreamText || prompt;
        }
        const resolvedPrompt = resolveTemplate(prompt, nodeOutputs);
        let resolvedImageUrls = (imgConfig.imageUrls || []).map(
          (url) => resolveTemplate(url, nodeOutputs),
        ).filter(Boolean);
        // Collect reference images from the dedicated reference_image slot
        const slotRefUrls = findAllUpstreamBySlot(nodeId, edges, nodeOutputs, 'reference_image');
        console.log(`[Workflow] Image Gen "${nodeId}" (flow): slotRefUrls=`, slotRefUrls, `imageFromInput=${imgConfig.imageFromInput}`);
        if (slotRefUrls.length > 0) {
          const validSlotUrls = slotRefUrls.filter((u) => u.startsWith('http'));
          if (validSlotUrls.length > 0) {
            resolvedImageUrls = [...resolvedImageUrls, ...validSlotUrls];
          }
        }
        // Fallback: auto-detect upstream image URL from ANY connected node (legacy)
        if (resolvedImageUrls.length === 0) {
          const upstreamUrl = findUpstreamOutput(nodeId, edges, nodeOutputs, 'url');
          if (upstreamUrl && !upstreamUrl.startsWith('http')) {
            console.warn(`[Workflow] Image Gen "${nodeId}": Upstream URL is NOT HTTP — ref image skipped`);
          }
          if (upstreamUrl && upstreamUrl.startsWith('http')) {
            resolvedImageUrls = [upstreamUrl];
          }
        }
        console.log(`[Workflow] Image Gen "${nodeId}" (flow): Final imageUrls=`, resolvedImageUrls);
        output = await executeImageGeneration(
          { ...imgConfig, prompt: resolvedPrompt, imageUrls: resolvedImageUrls },
          resolvedPrompt,
          nodeId,
          onUpdate,
          signal,
        );
        // Save to library
        if (output?.url) saveToLibrary('image', imgConfig.model || 'nano-banana-2', resolvedPrompt, output.url as string);
        break;
      }

      case 'video_generation': {
        const vidConfig = node.data.config as VideoGenerationNodeConfig;
        let vidPrompt = vidConfig.prompt;
        if (vidConfig.promptFromInput) {
          const upstreamText = findUpstreamOutput(nodeId, edges, nodeOutputs, 'text');
          vidPrompt = upstreamText || vidPrompt;
        }
        const resolvedPrompt = resolveTemplate(vidPrompt, nodeOutputs);

        // Slot-typed Seedance Omni references: each channel maps to its own Fal array.
        // Order is preserved → @Image1 = first connected reference_image edge, etc.
        const slotImageRefs = findAllUpstreamBySlot(nodeId, edges, nodeOutputs, 'reference_image');
        const slotAudioRefs = findAllUpstreamBySlot(nodeId, edges, nodeOutputs, 'reference_audio');
        const slotVideoRefs = findAllUpstreamBySlot(nodeId, edges, nodeOutputs, 'reference_video');

        // Untyped/legacy upstream collection: any non-text edge whose targetHandle
        // is NOT one of the typed slots becomes an image ref (preserves prior
        // behavior for source_media drops, raw body drops, etc.).
        const TYPED_HANDLES = new Set([
          'text_prompt', 'text_input',
          'reference_image', 'reference_audio', 'reference_video',
          'element_image', 'start_frame', 'end_frame',
        ]);
        const videoInbound = edges.filter((e) => e.target === nodeId);
        const upstreamLegacyImageUrls: string[] = [];
        for (const edge of videoInbound) {
          if (edge.targetHandle && TYPED_HANDLES.has(edge.targetHandle)) continue;
          const out = nodeOutputs[edge.source];
          if (!out) continue;
          const candidate =
            (edge.sourceHandle && edge.sourceHandle !== 'circle-handle' ? out[edge.sourceHandle] : undefined) ||
            out.url ||
            out.imageUrl;
          if (typeof candidate === 'string' && candidate.startsWith('http') && !upstreamLegacyImageUrls.includes(candidate)) {
            upstreamLegacyImageUrls.push(candidate);
          }
        }

        const vidImageUrl = slotImageRefs[0] || upstreamLegacyImageUrls[0];
        // Resolve start/end frame from named slots (auto-connect)
        const startFrameUrl = findUpstreamBySlot(nodeId, edges, nodeOutputs, 'start_frame') || vidConfig.startImageUrl;
        const endFrameUrl = findUpstreamBySlot(nodeId, edges, nodeOutputs, 'end_frame') || vidConfig.endImageUrl;
        // Resolve Kling 3.0 Element Reference image from upstream `element_image` slot
        // (used for facial/subject binding — @Element1). Fall back to config-authored URLs.
        const elementImageUrls = findAllUpstreamBySlot(nodeId, edges, nodeOutputs, 'element_image');
        const resolvedElements = (vidConfig.elements?.length || elementImageUrls.length)
          ? [{
              imageUrls: elementImageUrls.length ? elementImageUrls : (vidConfig.elements?.[0]?.imageUrls || []),
              label: vidConfig.elements?.[0]?.label || 'Element1',
            }]
          : undefined;

        // Merge ref channels: typed slot edges first (deterministic @-token order),
        // then legacy untyped images, then config-authored. Dedup keeps slot order.
        const mergedImageUrls = Array.from(new Set([
          ...slotImageRefs,
          ...upstreamLegacyImageUrls,
          ...(vidConfig.imageUrls || []),
        ]));
        const mergedAudioUrls = Array.from(new Set([
          ...slotAudioRefs,
          ...(vidConfig.audioUrls || []),
        ]));
        const mergedVideoUrls = Array.from(new Set([
          ...slotVideoRefs,
          ...(vidConfig.videoUrls || []),
        ]));

        const vidConfigWithFrames = {
          ...vidConfig,
          ...(mergedImageUrls.length ? { imageUrls: mergedImageUrls } : {}),
          ...(mergedAudioUrls.length ? { audioUrls: mergedAudioUrls } : {}),
          ...(mergedVideoUrls.length ? { videoUrls: mergedVideoUrls } : {}),
          ...(startFrameUrl ? { startImageUrl: startFrameUrl } : {}),
          ...(endFrameUrl ? { endImageUrl: endFrameUrl } : {}),
          ...(resolvedElements && resolvedElements[0].imageUrls.length ? { elements: resolvedElements } : {}),
        };
        output = await executeVideoGeneration(vidConfigWithFrames, resolvedPrompt, node.id, onUpdate, vidImageUrl);
        // Save to library
        if (output?.url) saveToLibrary('video', vidConfig.model || 'kling-pro', resolvedPrompt, output.url as string);
        break;
      }

      case 'audio_generation': {
        const audioConfig = node.data.config as AudioGenerationNodeConfig;
        let text = audioConfig.textTemplate;
        if (audioConfig.textFromInput) {
          const upstreamText = findUpstreamOutput(nodeId, edges, nodeOutputs, 'text');
          text = upstreamText || text;
        }
        const resolvedText = resolveTemplate(text, nodeOutputs);
        output = await executeAudioGeneration(audioConfig, resolvedText);
        break;
      }

      case 'lipsync':
        output = await executeLipsync(
          node.data.config as LipsyncNodeConfig,
          nodeOutputs,
          edges,
          nodeId,
          onUpdate,
          signal,
        );
        break;

      case 'face_swap':
        output = await executeFaceSwap(
          node.data.config as FaceSwapNodeConfig,
          nodeOutputs,
          edges,
          nodeId,
          onUpdate,
          signal,
        );
        break;

      case 'video_extend':
        output = await executeVideoExtend(
          node.data.config as VideoExtendNodeConfig,
          nodeOutputs,
          edges,
          nodeId,
          onUpdate,
          signal,
        );
        break;

      case 'mirage':
        output = await executeMirage(
          node.data.config as MirageNodeConfig,
          nodeOutputs,
          edges,
          nodeId,
          onUpdate,
          signal,
        );
        break;

      case 'text_splitter': {
        const tsConfig = node.data.config as TextSplitterNodeConfig;
        const tsUpstreamText = findUpstreamOutput(nodeId, edges, nodeOutputs, 'text');
        const tsContext = gatherUpstreamContext(nodeId, edges, nodeOutputs, nodes);
        const tsInputText = tsUpstreamText || tsContext || '';
        output = await executeTextSplitter(tsConfig, tsInputText);
        break;
      }

      case 'export':
        output = await executeExport(
          node.data.config as ExportNodeConfig,
          nodeOutputs,
          {
            workflowName: context?.workflowName || 'Workflow',
            iteration: execution.iteration,
            userId: context?.userId || '',
          },
          edges,
          nodeId,
        );
        break;

      case 'upscaler':
        output = await executeUpscaler(
          node.data.config as UpscalerNodeConfig,
          nodeOutputs,
          edges,
          nodeId,
          signal,
        );
        break;

      case 'smart_ads_generator':
        output = await executeSmartAdsGenerator(
          node.data.config as SmartAdsGeneratorNodeConfig,
          nodeId,
          onUpdate,
          context || {},
          signal,
        );
        break;

      case 'video_clone':
        output = await executeCloneVideo(
          node.data.config as CloneVideoNodeConfig,
          nodeOutputs,
          edges,
          nodeId,
          onUpdate,
          signal,
        );
        break;

      case 'video_remake':
        output = await executeRemakeVideo(
          node.data.config as RemakeVideoNodeConfig,
          nodeOutputs,
          edges,
          nodeId,
          onUpdate,
        );
        break;

      case 'influencer_swap':
        output = await executeInfluencerSwap(
          node.data.config as InfluencerSwapNodeConfig,
          nodeId,
          onUpdate,
          signal,
        );
        break;

      case 'influencer': {
        const infConfig = node.data.config as InfluencerNodeConfig;
        let infPrompt = infConfig.prompt;
        if (infConfig.promptFromInput) {
          const upstreamText = findUpstreamOutput(nodeId, edges, nodeOutputs, 'text');
          infPrompt = upstreamText || infPrompt;
        }
        const resolvedInfPrompt = resolveTemplate(infPrompt, nodeOutputs);
        output = await executeInfluencer(infConfig, nodeId, onUpdate, resolvedInfPrompt, signal);
        break;
      }

      case 'content_reference':
        output = await executeContentReference(
          node.data.config as ContentReferenceNodeConfig,
          nodeId,
          onUpdate,
        );
        break;

      case 'youtube_scraper':
        output = await executeYouTubeScraper(
          node.data.config as YouTubeScraperNodeConfig,
          nodeId,
          onUpdate,
        );
        break;

      case 'tiktok_scraper':
        output = await executeTikTokScraper(
          node.data.config as TikTokScraperNodeConfig,
          nodeId,
          onUpdate,
        );
        break;

      case 'instagram_scraper':
        output = await executeInstagramScraper(
          node.data.config as InstagramScraperNodeConfig,
          nodeId,
          onUpdate,
        );
        break;

      case 'web_scraper':
        output = await executeWebScraper(
          node.data.config as WebScraperNodeConfig,
          nodeId,
          onUpdate,
        );
        break;

      case 'text_note': {
        // Text Note is a data source — content IS output
        const tnConfig = node.data.config as TextNoteNodeConfig;
        output = { text: tnConfig.content || '' };
        break;
      }

      case 'file': {
        // File node is a data source — extracted text IS output
        const fileConfig = node.data.config as import('./types').FileNodeConfig;
        output = { text: fileConfig.extractedText || '' };
        break;
      }

      case 'script_generator': {
        const sgConfig = node.data.config as ScriptGeneratorNodeConfig;
        let productDesc = sgConfig.productDescription;
        if (sgConfig.textFromInput) {
          const upstreamText = findUpstreamOutput(nodeId, edges, nodeOutputs, 'text');
          productDesc = upstreamText || productDesc;
        }
        if (!productDesc.trim()) throw new Error('Script Generator: product description is required');

        const hookTypes = sgConfig.hookTypes.length > 0 ? sgConfig.hookTypes : ['benefit'];
        const hooksPerType = sgConfig.hooksPerType || 3;
        const sgPrompt = `You are a direct-response advertising copywriter. Generate ${hooksPerType} unique hooks for EACH of the following hook types: ${hookTypes.join(', ')}.

Product/Service: ${productDesc}
Target Audience: ${sgConfig.targetAudience || 'general consumers'}

For each hook type, generate exactly ${hooksPerType} hooks. Each hook should be 1-2 sentences, punchy, and designed to stop scrolling on social media.

Respond in JSON format:
{
  "hooks": ["all hooks flat list"],
  "hooksGrouped": { "pain": ["hook1", "hook2"], "benefit": ["hook1", "hook2"] }
}`;
        const sgRes = await fetchWithTimeout('/api/workflows/llm', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            provider: 'openai',
            model: 'gpt-4o-mini',
            systemPrompt: 'You are a world-class direct-response copywriter. Always respond with valid JSON.',
            prompt: sgPrompt,
            temperature: 0.8,
            maxTokens: 2000,
          }),
        }, 60_000);
        if (!sgRes.ok) throw new Error(`Script Generator LLM error: ${sgRes.status}`);
        const sgData = await sgRes.json();
        const sgText = sgData.text || sgData.content || '';
        // Try to parse JSON from response
        let hooks: string[] = [];
        let hooksGrouped: Record<string, string[]> = {};
        try {
          const jsonMatch = sgText.match(/\{[\s\S]*\}/);
          if (jsonMatch) {
            const parsed = JSON.parse(jsonMatch[0]);
            hooks = parsed.hooks || [];
            hooksGrouped = parsed.hooksGrouped || {};
          }
        } catch {
          // Fallback: split by lines
          hooks = sgText.split('\n').filter((l: string) => l.trim().length > 10);
        }
        output = {
          text: sgText,
          hooks,
          hooksGrouped,
          hookCount: hooks.length,
          script: hooks.join('\n\n'),
        };
        break;
      }

      case 'chat':
        // Chat node is interactive — no batch execution
        output = { skipped: true, reason: 'Chat is interactive only — not executed during automated runs' };
        onUpdate(nodeId, 'skipped', output, 'Chat is interactive only — not executed during automated runs');
        break;

      case 'loop': {
        const loopConfig = node.data.config as LoopNodeConfig;
        let items: unknown[];

        if (loopConfig.mode === 'array') {
          // Resolve array from upstream output using sourceField
          const parts = loopConfig.sourceField.split('.');
          const sourceNodeId = parts[0];
          const fieldPath = parts.slice(2).join('.'); // skip "output"
          const sourceOutput = nodeOutputs[sourceNodeId];
          const rawValue = sourceOutput ? getNestedOutput(sourceOutput, fieldPath) : undefined;
          items = Array.isArray(rawValue) ? rawValue : (rawValue ? [rawValue] : []);
        } else {
          // Count mode — generate index array
          items = Array.from({ length: loopConfig.iterations }, (_, i) => i);
        }

        // Execute downstream nodes for each iteration
        const loopDownstream = getDirectDownstream(nodeId, edgesToUse);
        const allResults: unknown[] = [];

        // IMPORTANT: Force sequential iteration (concurrency = 1).
        // When maxConcurrent > 1, multiple iterations run inside Promise.all
        // and all write to nodeOutputs[nodeId] (the loop node's output).
        // Downstream nodes (executeNode) read from nodeOutputs[nodeId] to get
        // the current item/index, so concurrent writes cause a race condition:
        // iteration N+1 can overwrite nodeOutputs[nodeId] before iteration N's
        // downstream nodes have finished reading it, corrupting their input.
        // The same issue affects nodeOutputs[downId] — concurrent iterations
        // sharing downstream node IDs overwrite each other's results.
        // Until per-iteration output isolation is implemented, sequential
        // execution is the only safe approach.
        const concurrency = 1;

        for (let batchStart = 0; batchStart < items.length; batchStart += concurrency) {
          const batch = items.slice(batchStart, batchStart + concurrency);
          await Promise.all(
            batch.map(async (item, batchIdx) => {
              const idx = batchStart + batchIdx;
              // Set loop output for this iteration (downstream can reference via template)
              nodeOutputs[nodeId] = {
                current: item,
                index: idx,
                iteration: idx + 1,
                total: items.length,
                count: items.length,
                results: allResults,
              };

              onUpdate(nodeId, 'running', { index: idx, total: items.length, current: item });

              // Execute each downstream node in sequence for this iteration
              for (const downId of loopDownstream) {
                // Skip nodes that aren't in our execution set
                if (!nodesToExecute.find((n) => n.id === downId)) continue;
                try {
                  await executeNode(downId);
                } catch (err) {
                  console.error(`[Workflow] Loop iteration ${idx} failed on "${downId}":`, err);
                }
              }

              // Collect outputs from downstream
              const iterResult: Record<string, unknown> = {};
              for (const downId of loopDownstream) {
                if (nodeOutputs[downId]) iterResult[downId] = nodeOutputs[downId];
              }
              allResults.push(iterResult);
            })
          );
        }

        output = {
          results: allResults,
          count: items.length,
          current: items[items.length - 1],
          index: items.length - 1,
        };

        // Mark downstream nodes as handled by loop (to skip in normal level execution)
        for (const downId of loopDownstream) {
          loopHandledNodes.add(downId);
        }
        break;
      }

      case 'agent': {
        const agentConfig = node.data.config as AgentNodeConfig;
        let goal = agentConfig.goal || '';
        if (agentConfig.goalFromInput) {
          const upstreamText = findUpstreamOutput(nodeId, edgesToUse, nodeOutputs, 'text');
          if (upstreamText) goal = upstreamText;
        }
        // Gather upstream context
        const upEdges = edgesToUse.filter((e) => e.target === nodeId);
        const ctxParts: string[] = [];
        const imgUrls: string[] = [];
        for (const e of upEdges) {
          const upOut = nodeOutputs[e.source];
          if (!upOut) continue;
          if (upOut.text) ctxParts.push(String(upOut.text));
          if (upOut.transcript) ctxParts.push(String(upOut.transcript));
          const u = (upOut.url as string) || (upOut.imageUrl as string);
          if (u) imgUrls.push(u);
          if (Array.isArray(upOut.urls)) {
            for (const item of upOut.urls as string[]) { if (item) imgUrls.push(item); }
          }
        }
        output = await executeAgent(
          agentConfig,
          goal,
          ctxParts.length > 0 ? ctxParts.join('\n\n') : undefined,
          imgUrls.length > 0 ? imgUrls : undefined,
          signal,
        );
        break;
      }

      case 'conditional': {
        const condConfig = node.data.config as ConditionalNodeConfig;
        // Get upstream output
        const condUpEdges = edges.filter((e) => e.target === nodeId);
        let upstreamData: Record<string, unknown> = {};
        for (const e of condUpEdges) {
          const upOut = nodeOutputs[e.source];
          if (upOut) upstreamData = { ...upstreamData, ...upOut };
        }

        let passed = false;
        if (condConfig.mode === 'expression') {
          // Simple expression evaluation against upstream data
          try {
            const fn = new Function('output', `return Boolean(${condConfig.expression})`);
            passed = fn(upstreamData);
          } catch (err) {
            console.warn('[conditional] Expression eval error:', err);
            passed = false;
          }
        } else {
          const fieldValue = String(upstreamData[condConfig.field] ?? '');
          const cmp = condConfig.compareValue;
          switch (condConfig.mode) {
            case 'contains': passed = fieldValue.includes(cmp); break;
            case 'equals': passed = fieldValue === cmp; break;
            case 'greater_than': passed = Number(fieldValue) > Number(cmp); break;
            case 'less_than': passed = Number(fieldValue) < Number(cmp); break;
          }
        }
        output = { passed, ...upstreamData };
        break;
      }

      case 'delay': {
        const delayConfig = node.data.config as DelayNodeConfig;
        const multiplier = delayConfig.unit === 'hours' ? 3600 : delayConfig.unit === 'minutes' ? 60 : 1;
        const ms = delayConfig.duration * multiplier * 1000;
        onUpdate(nodeId, 'running', { message: `Waiting ${delayConfig.duration} ${delayConfig.unit}...` });
        await abortableSleep(ms, signal);
        // Pass through upstream data
        const delayUpEdges = edges.filter((e) => e.target === nodeId);
        let delayPassthrough: Record<string, unknown> = {};
        for (const e of delayUpEdges) {
          const upOut = nodeOutputs[e.source];
          if (upOut) delayPassthrough = { ...delayPassthrough, ...upOut };
        }
        output = { delayed: true, duration: delayConfig.duration, unit: delayConfig.unit, ...delayPassthrough };
        break;
      }

      case 'webhook': {
        const whConfig = node.data.config as WebhookNodeConfig;
        if (!whConfig.url) throw new Error('Webhook: URL is required');

        // Resolve template variables from upstream
        const whUpEdges = edges.filter((e) => e.target === nodeId);
        let whUpstream: Record<string, unknown> = {};
        for (const e of whUpEdges) {
          const upOut = nodeOutputs[e.source];
          if (upOut) whUpstream = { ...whUpstream, ...upOut };
        }
        const resolvedBody = resolveTemplate(whConfig.bodyTemplate, nodeOutputs);

        const whHeaders: Record<string, string> = {
          'Content-Type': 'application/json',
          ...whConfig.headers,
        };
        const whRes = await fetchWithTimeout(whConfig.url, {
          method: whConfig.method,
          headers: whHeaders,
          ...(whConfig.method !== 'GET' && { body: resolvedBody }),
        }, whConfig.timeout * 1000);

        let whResponseData: unknown;
        const whContentType = whRes.headers.get('content-type') || '';
        if (whContentType.includes('json')) {
          whResponseData = await whRes.json();
        } else {
          whResponseData = await whRes.text();
        }

        output = {
          status: whRes.status,
          ok: whRes.ok,
          response: whResponseData,
        };
        break;
      }

      case 'approval_gate': {
        const agConfig = node.data.config as ApprovalGateNodeConfig;
        // Pass through upstream data and flag as pending approval
        const agUpEdges = edges.filter((e) => e.target === nodeId);
        let agUpstream: Record<string, unknown> = {};
        for (const e of agUpEdges) {
          const upOut = nodeOutputs[e.source];
          if (upOut) agUpstream = { ...agUpstream, ...upOut };
        }
        // In client execution, we auto-approve with a confirmation dialog
        // In server execution, this would create a DB record and pause
        const approved = typeof window !== 'undefined'
          ? window.confirm(`Approval Required:\n\n${agConfig.message}\n\nClick OK to approve, Cancel to reject.`)
          : true; // Server-side auto-approves for now

        if (!approved) {
          throw new Error('Approval rejected by user');
        }

        output = {
          approved: true,
          approvedAt: new Date().toISOString(),
          message: agConfig.message,
          ...agUpstream,
        };
        break;
      }

      case 'ugc_generator':
        output = await executeUgcGenerator(
          node.data.config as UgcGeneratorNodeConfig,
          nodeOutputs,
          edges,
          nodeId,
          onUpdate,
          signal,
        );
        break;

      case 'assembly':
        output = await executeAssembly(
          node.data.config as AssemblyNodeConfig,
          nodeOutputs,
          edges,
          nodeId,
          onUpdate,
        );
        break;

      case 'audio_video_merge':
        output = await executeAudioVideoMerge(
          node.data.config as AudioVideoMergeNodeConfig,
          nodeOutputs,
          edges,
          nodeId,
          onUpdate,
        );
        break;

      case 'popup_injector':
        output = await executePopupInjector(
          node.data.config as PopupInjectorNodeConfig,
          nodeOutputs,
          edges,
          nodeId,
          onUpdate,
        );
        break;

      case 'overlay_video':
        output = await executeOverlayVideo(
          node.data.config as OverlayVideoNodeConfig,
          nodeOutputs,
          edges,
          nodeId,
          onUpdate,
        );
        break;

      case 'bg_removal':
        output = await executeBgRemoval(
          node.data.config as BgRemovalNodeConfig,
          nodeOutputs,
          edges,
          nodeId,
          onUpdate,
        );
        break;

      case 'music_generation':
        output = await executeMusicGeneration(
          node.data.config as MusicGenerationNodeConfig,
          nodeOutputs,
          edges,
          nodeId,
          onUpdate,
        );
        break;

      case 'voice_isolate':
        output = await executeVoiceIsolate(
          node.data.config as VoiceIsolateNodeConfig,
          nodeOutputs,
          edges,
          nodeId,
          onUpdate,
        );
        break;

      case 'voice_clone':
        output = await executeVoiceClone(
          node.data.config as VoiceCloneNodeConfig,
          nodeOutputs,
          edges,
          nodeId,
          onUpdate,
        );
        break;

      case 'color_grade':
        output = await executeColorGrade(
          node.data.config as ColorGradeNodeConfig,
          nodeOutputs,
          edges,
          nodeId,
          onUpdate,
        );
        break;

      default:
        output = {};
    }

    nodeOutputs[nodeId] = output;
    nodeStates[nodeId] = {
      nodeId,
      status: 'completed',
      startedAt: nodeStates[nodeId].startedAt,
      completedAt: new Date().toISOString(),
      output,
    };
    onUpdate(nodeId, 'completed', output);
  };

  // Track failed node IDs so downstream nodes can be skipped
  const failedNodeIds = new Set<string>();

  // Track nodes handled by loop iterations (skip in normal level execution)
  const loopHandledNodes = new Set<string>();

  // Find the Runner node config for global retry settings (if any)
  const runnerNode = nodesToExecute.find((n) => n.data.type === 'runner');
  const runnerConfig = runnerNode?.data.config as RunnerNodeConfig | undefined;
  const globalRetryEnabled = runnerConfig?.retryOnFailure ?? false;
  const globalMaxRetries = runnerConfig?.maxRetries ?? 2;
  const globalBaseBackoffMs = 1000;

  // Resolve per-node retry settings, falling back to Runner global config
  const getRetrySettings = (nodeId: string): { enabled: boolean; maxRetries: number; baseBackoffMs: number } => {
    const node = nodesToExecute.find((n) => n.id === nodeId);
    const perNode = node?.data.retryConfig as NodeRetryConfig | undefined;
    if (perNode?.enabled) {
      return { enabled: true, maxRetries: perNode.maxRetries, baseBackoffMs: perNode.baseBackoffMs };
    }
    return { enabled: globalRetryEnabled, maxRetries: globalMaxRetries, baseBackoffMs: globalBaseBackoffMs };
  };

  // Helper: get names of upstream nodes that failed (empty array = none failed)
  const getFailedUpstreamNodes = (nodeId: string): string[] => {
    return edgesToUse
      .filter((e) => e.target === nodeId && failedNodeIds.has(e.source))
      .map((e) => {
        const n = nodesToExecute.find((n) => n.id === e.source);
        return n?.data.label || e.source;
      });
  };

  // Execute levels in order, but nodes within each level in parallel
  for (const level of levels) {
    DEBUG && console.log(`[Workflow] Starting level with ${level.length} nodes:`, level);

    // Use Promise.allSettled so sibling nodes continue if one fails
    const results = await Promise.allSettled(
      level.map(async (nodeId) => {
        // Skip nodes already executed by a loop iterator
        if (loopHandledNodes.has(nodeId)) {
          return;
        }

        // Skip nodes whose upstream dependencies failed
        const failedUpstream = getFailedUpstreamNodes(nodeId);
        if (failedUpstream.length > 0) {
          const node = nodesToExecute.find((n) => n.id === nodeId);
          const failedNames = failedUpstream.map((n) => `'${n}'`).join(', ');
          const errorMsg = `Skipped: ${failedNames} failed`;
          DEBUG && console.log(`[Workflow] Skipping "${node?.data.label || nodeId}" — ${errorMsg}`);
          nodeStates[nodeId] = {
            nodeId,
            status: 'skipped',
            completedAt: new Date().toISOString(),
            error: errorMsg,
          };
          onUpdate(nodeId, 'skipped', undefined, errorMsg);
          failedNodeIds.add(nodeId); // Propagate skip downstream
          return;
        }

        // Resolve retry settings for this specific node
        const retryCfg = getRetrySettings(nodeId);

        // Retry wrapper with exponential backoff
        let lastError: Error | undefined;
        const attempts = retryCfg.enabled ? retryCfg.maxRetries + 1 : 1;

        for (let attempt = 1; attempt <= attempts; attempt++) {
          try {
            await executeNode(nodeId);
            return; // Success — exit retry loop
          } catch (err) {
            lastError = err instanceof Error ? err : new Error(String(err));

            // Don't retry on permanent errors or if retries disabled
            if (!retryCfg.enabled || attempt >= attempts || !isTransientError(err)) {
              break;
            }

            // Retry with exponential backoff using per-node base
            const delayMs = Math.pow(2, attempt - 1) * retryCfg.baseBackoffMs;
            DEBUG && console.log(`[Workflow] Retrying "${nodeId}" (attempt ${attempt + 1}/${attempts}) after ${delayMs}ms`);
            nodeStates[nodeId] = {
              ...nodeStates[nodeId],
              nodeId,
              status: 'retrying',
              retryCount: attempt,
            };
            onUpdate(nodeId, 'retrying');
            await new Promise((r) => setTimeout(r, delayMs));
          }
        }

        // All retries exhausted — mark as failed
        const errorMsg = lastError?.message || 'Unknown error';
        const node = nodesToExecute.find((n) => n.id === nodeId);
        nodeStates[nodeId] = {
          nodeId,
          status: 'failed',
          startedAt: nodeStates[nodeId]?.startedAt,
          completedAt: new Date().toISOString(),
          error: errorMsg,
          retryCount: retryCfg.enabled ? retryCfg.maxRetries : undefined,
        };
        onUpdate(nodeId, 'failed', undefined, errorMsg);
        failedNodeIds.add(nodeId);
        console.error(`[Workflow] Node "${node?.data.label || nodeId}" failed: ${errorMsg}`);
      })
    );

    // Log any rejected promises (shouldn't happen with our error handling, but be safe)
    for (const r of results) {
      if (r.status === 'rejected') {
        console.error('[Workflow] Unexpected rejection in level execution:', r.reason);
      }
    }
  }

  // Determine final status: failed if ANY node failed, completed otherwise
  const allNodeStatuses = Object.values(nodeStates);
  const hasFailedNodes = allNodeStatuses.some((s) => s.status === 'failed');
  const hasSkippedNodes = allNodeStatuses.some((s) => s.status === 'skipped');

  if (hasFailedNodes) {
    const failedCount = allNodeStatuses.filter((s) => s.status === 'failed').length;
    const completedCount = allNodeStatuses.filter((s) => s.status === 'completed').length;
    execution.status = 'failed';
    execution.error = `${failedCount} node(s) failed, ${completedCount} completed${hasSkippedNodes ? `, ${allNodeStatuses.filter((s) => s.status === 'skipped').length} skipped` : ''}`;
  } else {
    execution.status = 'completed';
  }
  execution.completedAt = new Date().toISOString();
  return execution;
}

// ---------------------------------------------------------------------------
// Text Splitter executor
// ---------------------------------------------------------------------------

async function executeTextSplitter(
  config: TextSplitterNodeConfig,
  inputText: string,
): Promise<Record<string, unknown>> {
  if (!inputText.trim()) {
    throw new Error('Text Splitter: No input text received. Connect an LLM, Text Note, or other text source.');
  }

  const splitCount = Math.min(5, Math.max(1, config.splitCount));

  const systemPrompt = [
    `You are a text splitting assistant. Your job is to split the provided text into exactly ${splitCount} separate segments.`,
    config.instruction ? `Creative direction: ${config.instruction}` : '',
    '',
    'Rules:',
    `- Output EXACTLY ${splitCount} segments, no more, no less.`,
    '- Each segment should be a complete, self-contained prompt or scene description.',
    '- Maintain the original creative intent and style.',
    '- Return a JSON array of strings, nothing else.',
    '',
    `Example output for ${splitCount} segments:`,
    `["Segment 1 text here", "Segment 2 text here"${splitCount > 2 ? ', "Segment 3 text here"' : ''}${splitCount > 3 ? ', ...' : ''}]`,
  ].filter(Boolean).join('\n');

  const res = await fetch('/api/workflows/llm', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      prompt: inputText,
      systemPrompt,
      model: config.model,
      provider: config.provider,
    }),
  });

  if (!res.ok) {
    const errBody = await res.text();
    throw new Error(`Text Splitter LLM call failed (${res.status}): ${errBody}`);
  }

  const data = await res.json() as { text?: string };
  const rawText = data.text || '';

  // Parse JSON array from response
  let segments: string[] = [];
  try {
    // Try to extract JSON array from possibly markdown-wrapped response
    const jsonMatch = rawText.match(/\[[\s\S]*\]/);
    if (jsonMatch) {
      segments = JSON.parse(jsonMatch[0]) as string[];
    }
  } catch {
    // Fallback: split by double newline
    segments = rawText.split(/\n\n+/).filter((s: string) => s.trim());
  }

  // Pad or trim to exactly splitCount
  while (segments.length < splitCount) {
    segments.push('');
  }
  segments = segments.slice(0, splitCount);

  // Build output with named slots
  const output: Record<string, unknown> = {
    text: segments.join('\n\n---\n\n'),
    splitCount,
  };
  for (let i = 0; i < splitCount; i++) {
    output[`output_${i + 1}`] = segments[i];
  }

  return output;
}

// ---------------------------------------------------------------------------
// Helper: find upstream node output by field
// ---------------------------------------------------------------------------

function findUpstreamOutput(
  nodeId: string,
  edges: Edge[],
  nodeOutputs: Record<string, Record<string, unknown>>,
  field: string,
): string | undefined {
  const upstreamEdges = edges.filter((e) => e.target === nodeId);
  for (const edge of upstreamEdges) {
    const output = nodeOutputs[edge.source];
    if (!output) continue;
    // If edge comes from a named output handle (not default 'circle-handle'),
    // route the specific slot's data instead of doing field-name matching
    const sourceHandle = edge.sourceHandle;
    if (sourceHandle && sourceHandle !== 'circle-handle' && output[sourceHandle] !== undefined) {
      return String(output[sourceHandle]);
    }
    if (output[field] !== undefined) {
      return String(output[field]);
    }
  }
  return undefined;
}

/**
 * Find upstream output connected to a SPECIFIC target handle (slot).
 * Used for named input slots like start_frame, end_frame, etc.
 */
function findUpstreamBySlot(
  nodeId: string,
  edges: Edge[],
  nodeOutputs: Record<string, Record<string, unknown>>,
  targetSlotId: string,
  field: string = 'url',
): string | undefined {
  const slotEdges = edges.filter((e) => e.target === nodeId && e.targetHandle === targetSlotId);
  for (const edge of slotEdges) {
    const output = nodeOutputs[edge.source];
    if (!output) continue;
    if (output[field] !== undefined) return String(output[field]);
    // Also check sourceHandle-specific output
    const sh = edge.sourceHandle;
    if (sh && sh !== 'circle-handle' && output[sh] !== undefined) return String(output[sh]);
  }
  return undefined;
}

/**
 * Find ALL upstream outputs connected to a specific target handle (slot).
 * Used for slots with multiple: true (e.g. reference_image).
 */
function findAllUpstreamBySlot(
  nodeId: string,
  edges: Edge[],
  nodeOutputs: Record<string, Record<string, unknown>>,
  targetSlotId: string,
  field: string = 'url',
): string[] {
  const slotEdges = edges.filter((e) => e.target === nodeId && e.targetHandle === targetSlotId);
  const results: string[] = [];
  for (const edge of slotEdges) {
    const output = nodeOutputs[edge.source];
    if (!output) continue;
    if (output[field] !== undefined) {
      results.push(String(output[field]));
      continue;
    }
    // Also check sourceHandle-specific output
    const sh = edge.sourceHandle;
    if (sh && sh !== 'circle-handle' && output[sh] !== undefined) {
      results.push(String(output[sh]));
    }
  }
  return results;
}

/**
 * Gather all upstream context for LLM nodes — collects transcripts, text, titles,
 * summaries, scripts, etc. from all connected upstream nodes' outputs.
 * This allows LLM nodes to automatically use data from Content Reference, Text Note, etc.
 */
function gatherUpstreamContext(
  nodeId: string,
  edges: Edge[],
  nodeOutputs: Record<string, Record<string, unknown>>,
  nodes: Node<WorkflowNodeData>[],
): string {
  const upstreamEdges = edges.filter((e) => e.target === nodeId);
  const contextParts: string[] = [];

  for (const edge of upstreamEdges) {
    const output = nodeOutputs[edge.source];
    const sourceNode = nodes.find((n) => n.id === edge.source);
    const label = sourceNode?.data.label || edge.source;

    if (output) {
      // If edge comes from a named output handle, only include that slot's data
      const sourceHandle = edge.sourceHandle;
      if (sourceHandle && sourceHandle !== 'circle-handle' && output[sourceHandle] !== undefined) {
        contextParts.push(`[${label} — ${sourceHandle}]: ${String(output[sourceHandle])}`);
        continue;
      }

      const parts: string[] = [];
      if (typeof output.title === 'string' && output.title) parts.push(`Title: ${output.title}`);
      if (typeof output.transcript === 'string' && output.transcript) parts.push(`Transcript: ${output.transcript}`);
      if (typeof output.text === 'string' && output.text && output.text !== output.transcript) parts.push(`Text: ${output.text}`);
      if (typeof output.summary === 'string' && output.summary) parts.push(`Summary: ${output.summary}`);
      if (typeof output.script === 'string' && output.script) parts.push(`Script: ${output.script}`);
      if (typeof output.description === 'string' && output.description) parts.push(`Description: ${output.description}`);
      if (typeof output.prompt === 'string' && output.prompt) parts.push(`Generated Prompt: ${output.prompt}`);

      if (parts.length > 0) {
        contextParts.push(`[${label}]:\n${parts.join('\n')}`);
      }
    } else if (sourceNode) {
      // Fallback: use config data if no execution output
      const nd = sourceNode.data as WorkflowNodeData;
      if (nd.type === 'text_note') {
        const tnCfg = nd.config as { content?: string };
        if (tnCfg.content) contextParts.push(`[${label}]: ${tnCfg.content}`);
      } else if (nd.type === 'content_reference') {
        const crCfg = nd.config as { url?: string };
        if (crCfg.url) contextParts.push(`[${label} URL]: ${crCfg.url}`);
      } else if (nd.type === 'file') {
        const fileCfg = nd.config as { extractedText?: string; fileName?: string };
        if (fileCfg.extractedText) contextParts.push(`[${label} — ${fileCfg.fileName || 'file'}]: ${fileCfg.extractedText}`);
      }
    }
  }

  return contextParts.join('\n\n');
}

// ---------------------------------------------------------------------------
// Single-node executor (for per-node Play button)
// ---------------------------------------------------------------------------

export async function executeSingleNode(
  nodeId: string,
  nodes: Node<WorkflowNodeData>[],
  edges: Edge[],
  existingOutputs: Record<string, Record<string, unknown>>,
  onUpdate: ExecutionCallback,
  context?: ExecutionContext,
  signal?: AbortSignal,
): Promise<Record<string, unknown>> {
  const node = nodes.find((n) => n.id === nodeId);
  if (!node) throw new Error(`Node ${nodeId} not found`);

  // Use existing outputs from prior executions as upstream data
  const nodeOutputs = { ...existingOutputs };

  // Auto-execute upstream source nodes (media, runner, text_note, etc.) that
  // haven't been run yet. This ensures nodes like Clone Video can find their
  // connected inputs even when the user clicks Play on Clone Video directly
  // without running the upstream Media node first.
  const LIGHTWEIGHT_TYPES = new Set(['media', 'runner', 'text_note', 'file', 'content_reference']);
  const autoExecEdges = edges.filter((e) => e.target === nodeId);
  for (const edge of autoExecEdges) {
    if (nodeOutputs[edge.source]) continue; // already has output
    const sourceNode = nodes.find((n) => n.id === edge.source);
    if (!sourceNode) continue;
    if (!LIGHTWEIGHT_TYPES.has(sourceNode.data.type)) continue;
    try {
      DEBUG && console.log(`[Workflow] Auto-executing upstream ${sourceNode.data.type} node "${edge.source}" for ${nodeId}`);
      const srcOutput = await executeSingleNode(
        edge.source, nodes, edges, nodeOutputs, onUpdate, context, signal,
      );
      nodeOutputs[edge.source] = srcOutput;
      // Notify store so the upstream node shows as completed in UI
      onUpdate(edge.source, 'completed', srcOutput);
    } catch (err) {
      console.warn(`[Workflow] Auto-execute upstream ${edge.source} (${sourceNode.data.type}) failed:`, err);
    }
  }

  let output: Record<string, unknown>;

  switch (node.data.type) {
    case 'runner':
      output = await executeRunner(node.data.config as RunnerNodeConfig);
      break;

    case 'media': {
      const sMediaUpUrls: string[] = [];
      const sMediaUpEdges = edges.filter((e) => e.target === nodeId);
      for (const e of sMediaUpEdges) {
        const upOut = nodeOutputs[e.source];
        if (!upOut) continue;
        const u = (upOut.url as string) || (upOut.imageUrl as string);
        if (u && u.startsWith('http')) sMediaUpUrls.push(u);
        if (Array.isArray(upOut.urls)) {
          for (const item of upOut.urls as string[]) {
            if (item && typeof item === 'string' && item.startsWith('http')) sMediaUpUrls.push(item);
          }
        }
      }
      output = await executeMedia(node.data.config as MediaNodeConfig, sMediaUpUrls.length > 0 ? sMediaUpUrls : undefined);
      break;
    }

    case 'llm': {
      const llmConfig = node.data.config as LLMNodeConfig;
      let prompt = llmConfig.userPrompt;
      if (llmConfig.promptFromInput) {
        const upstreamText = findUpstreamOutput(nodeId, edges, nodeOutputs, 'text');
        prompt = upstreamText || prompt;
      }
      const resolvedPrompt = resolveTemplate(prompt, nodeOutputs);
      // Always gather upstream context (transcripts, text, titles, etc.)
      const singleLlmCtx = gatherUpstreamContext(nodeId, edges, nodeOutputs, nodes);
      // Collect upstream image URLs for vision mode
      let singleLlmImageUrls: string[] | undefined;
      if (llmConfig.imageFromInput) {
        const urls: string[] = [];
        const upEdges = edges.filter((e) => e.target === nodeId);
        for (const e of upEdges) {
          const upOut = nodeOutputs[e.source];
          if (upOut) {
            const u = (upOut.url as string) || (upOut.imageUrl as string);
            if (u) urls.push(u);
            if (Array.isArray(upOut.urls)) {
              for (const item of upOut.urls as string[]) { if (item) urls.push(item); }
            }
          }
        }
        if (urls.length > 0) singleLlmImageUrls = urls.slice(0, 4);
      }
      output = await executeLLM(llmConfig, resolvedPrompt, singleLlmCtx || undefined, singleLlmImageUrls);
      break;
    }

    case 'image_deconstruction': {
      const deconConfig = node.data.config as ImageDeconstructionNodeConfig;
      let upstreamImg = findAllUpstreamBySlot(nodeId, edges, nodeOutputs, 'image_input')[0];
      if (!upstreamImg) {
        const upEdges = edges.filter((e) => e.target === nodeId);
        for (const e of upEdges) {
          const upOut = nodeOutputs[e.source];
          if (upOut) {
            const u = (upOut.url as string) || (upOut.imageUrl as string);
            if (u) { upstreamImg = u; break; }
            if (Array.isArray(upOut.urls) && upOut.urls[0]) { upstreamImg = upOut.urls[0] as string; break; }
          }
        }
      }
      output = await executeImageDeconstruction(deconConfig, upstreamImg);
      break;
    }

    case 'image_generation': {
      const imgConfig = node.data.config as ImageGenerationNodeConfig;
      let prompt = imgConfig.prompt;
      if (imgConfig.promptFromInput) {
        const upstreamText = findUpstreamOutput(nodeId, edges, nodeOutputs, 'text');
        prompt = upstreamText || prompt;
      }
      const resolvedPrompt = resolveTemplate(prompt, nodeOutputs);
      let resolvedImageUrls = (imgConfig.imageUrls || []).map(
        (url) => resolveTemplate(url, nodeOutputs),
      ).filter(Boolean);
      // Collect reference images from the dedicated reference_image slot
      const slotRefUrls = findAllUpstreamBySlot(nodeId, edges, nodeOutputs, 'reference_image');
      console.log(`[Workflow] Image Gen "${nodeId}" (single): slotRefUrls=`, slotRefUrls);
      if (slotRefUrls.length > 0) {
        const validSlotUrls = slotRefUrls.filter((u) => u.startsWith('http'));
        if (validSlotUrls.length > 0) {
          resolvedImageUrls = [...resolvedImageUrls, ...validSlotUrls];
        }
      }
      // Fallback: auto-detect upstream image URL from ANY connected node (legacy)
      if (resolvedImageUrls.length === 0) {
        const upstreamUrl = findUpstreamOutput(nodeId, edges, nodeOutputs, 'url');
        if (upstreamUrl && upstreamUrl.startsWith('http')) {
          resolvedImageUrls = [upstreamUrl];
        }
      }
      console.log(`[Workflow] Image Gen "${nodeId}" (single): Final imageUrls=`, resolvedImageUrls);
      output = await executeImageGeneration(
        { ...imgConfig, prompt: resolvedPrompt, imageUrls: resolvedImageUrls },
        resolvedPrompt,
        nodeId,
        onUpdate,
        signal,
      );
      if (output?.url) saveToLibrary('image', imgConfig.model || 'nano-banana-2', resolvedPrompt, output.url as string);
      break;
    }

    case 'video_generation': {
      const vidConfig2 = node.data.config as VideoGenerationNodeConfig;
      let vidPrompt2 = vidConfig2.prompt;
      if (vidConfig2.promptFromInput) {
        const upstreamText = findUpstreamOutput(nodeId, edges, nodeOutputs, 'text');
        vidPrompt2 = upstreamText || vidPrompt2;
      }
      const resolvedPrompt2 = resolveTemplate(vidPrompt2, nodeOutputs);
      // Slot-typed Seedance Omni references (parallel to flow path)
      const slotImageRefs2 = findAllUpstreamBySlot(nodeId, edges, nodeOutputs, 'reference_image');
      const slotAudioRefs2 = findAllUpstreamBySlot(nodeId, edges, nodeOutputs, 'reference_audio');
      const slotVideoRefs2 = findAllUpstreamBySlot(nodeId, edges, nodeOutputs, 'reference_video');
      const vidUpUrl = findUpstreamOutput(nodeId, edges, nodeOutputs, 'url');
      const vidImgUrl = slotImageRefs2[0] || ((vidUpUrl && vidUpUrl.startsWith('http')) ? vidUpUrl : undefined);
      const startFrame2 = findUpstreamBySlot(nodeId, edges, nodeOutputs, 'start_frame') || vidConfig2.startImageUrl;
      const endFrame2 = findUpstreamBySlot(nodeId, edges, nodeOutputs, 'end_frame') || vidConfig2.endImageUrl;
      // Kling 3.0 Element Reference — resolve @Element1 images from upstream element_image slot
      const elementImageUrls2 = findAllUpstreamBySlot(nodeId, edges, nodeOutputs, 'element_image');
      const resolvedElements2 = (vidConfig2.elements?.length || elementImageUrls2.length)
        ? [{
            imageUrls: elementImageUrls2.length ? elementImageUrls2 : (vidConfig2.elements?.[0]?.imageUrls || []),
            label: vidConfig2.elements?.[0]?.label || 'Element1',
          }]
        : undefined;
      const mergedImageUrls2 = Array.from(new Set([
        ...slotImageRefs2,
        ...(vidConfig2.imageUrls || []),
      ]));
      const mergedAudioUrls2 = Array.from(new Set([
        ...slotAudioRefs2,
        ...(vidConfig2.audioUrls || []),
      ]));
      const mergedVideoUrls2 = Array.from(new Set([
        ...slotVideoRefs2,
        ...(vidConfig2.videoUrls || []),
      ]));
      const vidConfigWithFrames2 = {
        ...vidConfig2,
        ...(mergedImageUrls2.length ? { imageUrls: mergedImageUrls2 } : {}),
        ...(mergedAudioUrls2.length ? { audioUrls: mergedAudioUrls2 } : {}),
        ...(mergedVideoUrls2.length ? { videoUrls: mergedVideoUrls2 } : {}),
        ...(startFrame2 ? { startImageUrl: startFrame2 } : {}),
        ...(endFrame2 ? { endImageUrl: endFrame2 } : {}),
        ...(resolvedElements2 && resolvedElements2[0].imageUrls.length ? { elements: resolvedElements2 } : {}),
      };
      output = await executeVideoGeneration(vidConfigWithFrames2, resolvedPrompt2, nodeId, onUpdate, vidImgUrl);
      if (output?.url) saveToLibrary('video', vidConfig2.model || 'kling-pro', resolvedPrompt2, output.url as string);
      break;
    }

    case 'audio_generation': {
      const audioConfig = node.data.config as AudioGenerationNodeConfig;
      let text = audioConfig.textTemplate;
      if (audioConfig.textFromInput) {
        const upstreamText = findUpstreamOutput(nodeId, edges, nodeOutputs, 'text');
        text = upstreamText || text;
      }
      const resolvedText = resolveTemplate(text, nodeOutputs);
      output = await executeAudioGeneration(audioConfig, resolvedText);
      break;
    }

    case 'lipsync':
      output = await executeLipsync(
        node.data.config as LipsyncNodeConfig,
        nodeOutputs,
        edges,
        nodeId,
        onUpdate,
        signal,
      );
      break;

    case 'face_swap':
      output = await executeFaceSwap(
        node.data.config as FaceSwapNodeConfig,
        nodeOutputs,
        edges,
        nodeId,
        onUpdate,
        signal,
      );
      break;

    case 'video_extend':
      output = await executeVideoExtend(
        node.data.config as VideoExtendNodeConfig,
        nodeOutputs,
        edges,
        nodeId,
        onUpdate,
        signal,
      );
      break;

    case 'mirage':
      output = await executeMirage(
        node.data.config as MirageNodeConfig,
        nodeOutputs,
        edges,
        nodeId,
        onUpdate,
        signal,
      );
      break;

    case 'text_splitter': {
      const tsConfig = node.data.config as TextSplitterNodeConfig;
      const tsUpstreamText = findUpstreamOutput(nodeId, edges, nodeOutputs, 'text');
      const tsContext = gatherUpstreamContext(nodeId, edges, nodeOutputs, nodes);
      const tsInputText = tsUpstreamText || tsContext || '';
      output = await executeTextSplitter(tsConfig, tsInputText);
      break;
    }

    case 'export':
      output = await executeExport(
        node.data.config as ExportNodeConfig,
        nodeOutputs,
        {
          workflowName: context?.workflowName || 'Workflow',
          iteration: 1,
          userId: context?.userId || '',
        },
        edges,
        nodeId,
      );
      break;

    case 'upscaler':
      output = await executeUpscaler(
        node.data.config as UpscalerNodeConfig,
        nodeOutputs,
        edges,
        nodeId,
        signal,
      );
      break;

    case 'smart_ads_generator':
      output = await executeSmartAdsGenerator(
        node.data.config as SmartAdsGeneratorNodeConfig,
        nodeId,
        onUpdate,
        context || {},
        signal,
      );
      break;

    case 'video_clone':
      output = await executeCloneVideo(
        node.data.config as CloneVideoNodeConfig,
        nodeOutputs,
        edges,
        nodeId,
        onUpdate,
        signal,
      );
      break;

    case 'video_remake':
      output = await executeRemakeVideo(
        node.data.config as RemakeVideoNodeConfig,
        nodeOutputs,
        edges,
        nodeId,
        onUpdate,
      );
      break;

    case 'influencer_swap':
      output = await executeInfluencerSwap(
        node.data.config as InfluencerSwapNodeConfig,
        nodeId,
        onUpdate,
        signal,
      );
      break;

    case 'influencer': {
      const infConfig = node.data.config as InfluencerNodeConfig;
      let infPrompt = infConfig.prompt;
      if (infConfig.promptFromInput) {
        const upstreamText = findUpstreamOutput(nodeId, edges, nodeOutputs, 'text');
        infPrompt = upstreamText || infPrompt;
      }
      const resolvedInfPrompt = resolveTemplate(infPrompt, nodeOutputs);
      output = await executeInfluencer(infConfig, nodeId, onUpdate, resolvedInfPrompt, signal);
      break;
    }

    case 'content_reference':
      output = await executeContentReference(
        node.data.config as ContentReferenceNodeConfig,
        nodeId,
        onUpdate,
      );
      break;

    case 'youtube_scraper':
      output = await executeYouTubeScraper(
        node.data.config as YouTubeScraperNodeConfig,
        nodeId,
        onUpdate,
      );
      break;

    case 'tiktok_scraper':
      output = await executeTikTokScraper(
        node.data.config as TikTokScraperNodeConfig,
        nodeId,
        onUpdate,
      );
      break;

    case 'instagram_scraper':
      output = await executeInstagramScraper(
        node.data.config as InstagramScraperNodeConfig,
        nodeId,
        onUpdate,
      );
      break;

    case 'web_scraper':
      output = await executeWebScraper(
        node.data.config as WebScraperNodeConfig,
        nodeId,
        onUpdate,
      );
      break;

    case 'panel': {
      // Panel aggregation — merge all child node outputs into one text
      const panelChildren = nodes.filter((n) => n.parentId === nodeId);
      const segments: string[] = [];
      for (const child of panelChildren) {
        const childOut = nodeOutputs[child.id];
        if (!childOut) continue;
        const childText = (childOut.transcript as string) || (childOut.text as string) || (childOut.script as string) || '';
        if (!childText.trim()) continue;
        const childTitle = (childOut.title as string) || child.data.label || 'Source';
        const childLabel = child.data.label || child.data.type;
        segments.push(`=== ${childLabel}: ${childTitle} ===\n${childText}`);
      }
      const mergedText = segments.join('\n\n');
      output = {
        text: mergedText,
        transcript: mergedText,
        source_count: panelChildren.length,
      };
      break;
    }

    case 'text_note': {
      // Text Note is a data source — content IS output
      const tnConfig = node.data.config as TextNoteNodeConfig;
      output = { text: tnConfig.content || '' };
      break;
    }

    case 'file': {
      // File node is a data source — extracted text IS output
      const fileConfig = node.data.config as import('./types').FileNodeConfig;
      output = { text: fileConfig.extractedText || '' };
      break;
    }

    case 'script_generator': {
      const sgConfig = node.data.config as ScriptGeneratorNodeConfig;
      let productDesc = sgConfig.productDescription;
      if (sgConfig.textFromInput) {
        const upstreamText = findUpstreamOutput(nodeId, edges, nodeOutputs, 'text');
        productDesc = upstreamText || productDesc;
      }
      if (!productDesc.trim()) throw new Error('Script Generator: product description is required');
      const hookTypes = sgConfig.hookTypes.length > 0 ? sgConfig.hookTypes : ['benefit'];
      const hooksPerType = sgConfig.hooksPerType || 3;
      const sgPrompt = `You are a direct-response advertising copywriter. Generate ${hooksPerType} unique hooks for EACH of the following hook types: ${hookTypes.join(', ')}.\n\nProduct/Service: ${productDesc}\nTarget Audience: ${sgConfig.targetAudience || 'general consumers'}\n\nRespond in JSON format:\n{"hooks": ["all hooks flat list"], "hooksGrouped": { "pain": ["hook1", "hook2"], "benefit": ["hook1", "hook2"] }}`;
      const sgRes = await fetchWithTimeout('/api/workflows/llm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider: 'openai', model: 'gpt-4o-mini', systemPrompt: 'You are a world-class direct-response copywriter. Always respond with valid JSON.', prompt: sgPrompt, temperature: 0.8, maxTokens: 2000 }),
      }, 60_000);
      if (!sgRes.ok) throw new Error(`Script Generator LLM error: ${sgRes.status}`);
      const sgData = await sgRes.json();
      const sgText = sgData.text || sgData.content || '';
      let hooks: string[] = [];
      let hooksGrouped: Record<string, string[]> = {};
      try {
        const jsonMatch = sgText.match(/\{[\s\S]*\}/);
        if (jsonMatch) { const parsed = JSON.parse(jsonMatch[0]); hooks = parsed.hooks || []; hooksGrouped = parsed.hooksGrouped || {}; }
      } catch { hooks = sgText.split('\n').filter((l: string) => l.trim().length > 10); }
      output = { text: sgText, hooks, hooksGrouped, hookCount: hooks.length, script: hooks.join('\n\n') };
      break;
    }

    case 'chat':
      // Chat node is interactive — no batch execution
      output = { skipped: true, reason: 'Chat is interactive only — not executed during automated runs' };
      onUpdate(node.id, 'skipped', output, 'Chat is interactive only — not executed during automated runs');
      break;

    case 'loop':
      // Loop node — standalone execution is a no-op (handled in workflow execution)
      output = { skipped: true, reason: 'Loop runs within workflow context only' };
      break;

    case 'agent': {
      const agentConfig = node.data.config as AgentNodeConfig;
      let goal = agentConfig.goal || '';
      if (agentConfig.goalFromInput) {
        const upstreamText = findUpstreamOutput(node.id, edges, nodeOutputs, 'text');
        if (upstreamText) goal = upstreamText;
      }
      const upEdges = edges.filter((e) => e.target === node.id);
      const ctxParts: string[] = [];
      const imgUrls: string[] = [];
      for (const e of upEdges) {
        const upOut = nodeOutputs[e.source];
        if (!upOut) continue;
        if (upOut.text) ctxParts.push(String(upOut.text));
        if (upOut.transcript) ctxParts.push(String(upOut.transcript));
        const u = (upOut.url as string) || (upOut.imageUrl as string);
        if (u) imgUrls.push(u);
        if (Array.isArray(upOut.urls)) {
          for (const item of upOut.urls as string[]) { if (item) imgUrls.push(item); }
        }
      }
      output = await executeAgent(
        agentConfig,
        goal,
        ctxParts.length > 0 ? ctxParts.join('\n\n') : undefined,
        imgUrls.length > 0 ? imgUrls : undefined,
        signal,
      );
      break;
    }

    case 'conditional': {
      const condConfig = node.data.config as ConditionalNodeConfig;
      const condUpEdges = edges.filter((e) => e.target === node.id);
      let upstreamData: Record<string, unknown> = {};
      for (const e of condUpEdges) {
        const upOut = nodeOutputs[e.source];
        if (upOut) upstreamData = { ...upstreamData, ...upOut };
      }
      let passed = false;
      if (condConfig.mode === 'expression') {
        try {
          const fn = new Function('output', `return Boolean(${condConfig.expression})`);
          passed = fn(upstreamData);
        } catch { passed = false; }
      } else {
        const fieldValue = String(upstreamData[condConfig.field] ?? '');
        const cmp = condConfig.compareValue;
        switch (condConfig.mode) {
          case 'contains': passed = fieldValue.includes(cmp); break;
          case 'equals': passed = fieldValue === cmp; break;
          case 'greater_than': passed = Number(fieldValue) > Number(cmp); break;
          case 'less_than': passed = Number(fieldValue) < Number(cmp); break;
        }
      }
      output = { passed, ...upstreamData };
      break;
    }

    case 'delay': {
      const delayConfig = node.data.config as DelayNodeConfig;
      const multiplier = delayConfig.unit === 'hours' ? 3600 : delayConfig.unit === 'minutes' ? 60 : 1;
      const ms = delayConfig.duration * multiplier * 1000;
      await abortableSleep(ms, signal);
      const delayUpEdges = edges.filter((e) => e.target === node.id);
      let delayPassthrough: Record<string, unknown> = {};
      for (const e of delayUpEdges) {
        const upOut = nodeOutputs[e.source];
        if (upOut) delayPassthrough = { ...delayPassthrough, ...upOut };
      }
      output = { delayed: true, duration: delayConfig.duration, unit: delayConfig.unit, ...delayPassthrough };
      break;
    }

    case 'webhook': {
      const whConfig = node.data.config as WebhookNodeConfig;
      if (!whConfig.url) throw new Error('Webhook: URL is required');
      const resolvedBody = resolveTemplate(whConfig.bodyTemplate, nodeOutputs);
      const whHeaders: Record<string, string> = { 'Content-Type': 'application/json', ...whConfig.headers };
      const whRes = await fetchWithTimeout(whConfig.url, {
        method: whConfig.method,
        headers: whHeaders,
        ...(whConfig.method !== 'GET' && { body: resolvedBody }),
      }, whConfig.timeout * 1000);
      let whResponseData: unknown;
      const whContentType = whRes.headers.get('content-type') || '';
      if (whContentType.includes('json')) { whResponseData = await whRes.json(); }
      else { whResponseData = await whRes.text(); }
      output = { status: whRes.status, ok: whRes.ok, response: whResponseData };
      break;
    }

    case 'approval_gate': {
      // Server-side: auto-approve for scheduled runs (no human in the loop)
      const agUpEdges = edges.filter((e) => e.target === node.id);
      let agUpstream: Record<string, unknown> = {};
      for (const e of agUpEdges) {
        const upOut = nodeOutputs[e.source];
        if (upOut) agUpstream = { ...agUpstream, ...upOut };
      }
      output = { approved: true, approvedAt: new Date().toISOString(), autoApproved: true, ...agUpstream };
      break;
    }

    case 'ugc_generator':
      output = await executeUgcGenerator(
        node.data.config as UgcGeneratorNodeConfig,
        nodeOutputs,
        edges,
        node.id,
        onUpdate,
        signal,
      );
      break;

    case 'assembly':
      output = await executeAssembly(
        node.data.config as AssemblyNodeConfig,
        nodeOutputs,
        edges,
        node.id,
        onUpdate,
      );
      break;

    case 'audio_video_merge':
      output = await executeAudioVideoMerge(
        node.data.config as AudioVideoMergeNodeConfig,
        nodeOutputs,
        edges,
        node.id,
        onUpdate,
      );
      break;

    case 'popup_injector':
      output = await executePopupInjector(
        node.data.config as PopupInjectorNodeConfig,
        nodeOutputs,
        edges,
        node.id,
        onUpdate,
      );
      break;

    case 'overlay_video':
      output = await executeOverlayVideo(
        node.data.config as OverlayVideoNodeConfig,
        nodeOutputs,
        edges,
        node.id,
        onUpdate,
      );
      break;

    case 'bg_removal':
      output = await executeBgRemoval(
        node.data.config as BgRemovalNodeConfig,
        nodeOutputs,
        edges,
        node.id,
        onUpdate,
      );
      break;

    case 'music_generation':
      output = await executeMusicGeneration(
        node.data.config as MusicGenerationNodeConfig,
        nodeOutputs,
        edges,
        node.id,
        onUpdate,
      );
      break;

    case 'voice_isolate':
      output = await executeVoiceIsolate(
        node.data.config as VoiceIsolateNodeConfig,
        nodeOutputs,
        edges,
        node.id,
        onUpdate,
      );
      break;

    case 'voice_clone':
      output = await executeVoiceClone(
        node.data.config as VoiceCloneNodeConfig,
        nodeOutputs,
        edges,
        node.id,
        onUpdate,
      );
      break;

    case 'color_grade':
      output = await executeColorGrade(
        node.data.config as ColorGradeNodeConfig,
        nodeOutputs,
        edges,
        node.id,
        onUpdate,
      );
      break;

    default:
      output = {};
  }

  return output;
}

// ---------------------------------------------------------------------------
// Assembly — merge multiple videos via fal.ai ffmpeg-api
// ---------------------------------------------------------------------------

async function executeAssembly(
  config: AssemblyNodeConfig,
  upstreamOutputs: Record<string, Record<string, unknown>>,
  edges: Edge[],
  nodeId: string,
  onUpdate: ExecutionCallback,
): Promise<Record<string, unknown>> {
  onUpdate(nodeId, 'running', { step: 'Collecting video URLs...' });

  // Collect video URLs from upstream nodes (in edge order)
  const incomingEdges = edges.filter((e) => e.target === nodeId);
  const videoUrls: string[] = [];

  for (const edge of incomingEdges) {
    const sourceOutput = upstreamOutputs[edge.source];
    if (sourceOutput?.url && typeof sourceOutput.url === 'string') {
      videoUrls.push(sourceOutput.url as string);
    }
  }

  // Also add any manually configured URLs
  if (config.manualVideoUrls?.length > 0) {
    for (const url of config.manualVideoUrls) {
      if (url.trim()) videoUrls.push(url.trim());
    }
  }

  if (videoUrls.length < 2) {
    throw new Error(`Assembly requires at least 2 videos. Got ${videoUrls.length}. Connect more video sources.`);
  }

  DEBUG && console.log(`[Workflow] Assembly: merging ${videoUrls.length} videos, resolution=${config.resolution}`);
  onUpdate(nodeId, 'running', { step: `Merging ${videoUrls.length} videos...` });

  // Build request body
  const body: Record<string, unknown> = {
    video_urls: videoUrls,
  };

  if (config.resolution && config.resolution !== 'custom') {
    body.resolution = config.resolution;
  } else if (config.resolution === 'custom' && config.customWidth && config.customHeight) {
    body.resolution = { width: config.customWidth, height: config.customHeight };
  }

  if (config.targetFps) {
    body.target_fps = config.targetFps;
  }

  // Call fal.ai merge-videos API via our proxy
  const response = await fetch('/api/fal-run', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'fal-ai/ffmpeg-api/merge-videos',
      input: body,
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Assembly merge failed: ${response.status} - ${errText}`);
  }

  const data = await response.json();
  const mergedUrl = data.video?.url || data.url;

  if (!mergedUrl) {
    throw new Error('Assembly merge completed but no video URL returned');
  }

  return {
    url: mergedUrl,
    videoCount: videoUrls.length,
    status: 'completed',
  };
}

// ---------------------------------------------------------------------------
// Audio + Video Merge — combine video track with audio track via fal.ai
// ---------------------------------------------------------------------------

async function executeAudioVideoMerge(
  config: AudioVideoMergeNodeConfig,
  upstreamOutputs: Record<string, Record<string, unknown>>,
  edges: Edge[],
  nodeId: string,
  onUpdate: ExecutionCallback,
): Promise<Record<string, unknown>> {
  onUpdate(nodeId, 'running', { step: 'Resolving video & audio sources...' });

  const incomingEdges = edges.filter((e) => e.target === nodeId);

  // Resolve video URL: try upstream video nodes first, then manual config
  let videoUrl = config.manualVideoUrl || '';
  let audioUrl = config.manualAudioUrl || '';

  for (const edge of incomingEdges) {
    const sourceOutput = upstreamOutputs[edge.source];
    if (!sourceOutput) continue;

    // Check edge sourceHandle to determine slot
    const handle = edge.sourceHandle || '';

    if (sourceOutput.url && typeof sourceOutput.url === 'string') {
      const url = sourceOutput.url as string;
      // Determine if this is an audio or video source
      // Audio nodes typically produce audio URLs; check sourceHandle or content type
      const isAudio =
        handle.includes('audio') ||
        url.match(/\.(mp3|wav|ogg|aac|m4a|flac|webm)(\?|$)/i) ||
        sourceOutput.type === 'audio' ||
        sourceOutput.contentType?.toString().startsWith('audio');

      if (isAudio && !audioUrl) {
        audioUrl = url;
      } else if (!isAudio && !videoUrl) {
        videoUrl = url;
      }
    }
  }

  if (!videoUrl) {
    throw new Error('Audio + Video Merge requires a video source. Connect a video node or set a manual video URL.');
  }
  if (!audioUrl) {
    throw new Error('Audio + Video Merge requires an audio source. Connect an audio node or set a manual audio URL.');
  }

  DEBUG && console.log(`[Workflow] Audio+Video Merge: video=${videoUrl.slice(0, 80)}... audio=${audioUrl.slice(0, 80)}...`);
  onUpdate(nodeId, 'running', { step: 'Merging audio with video...' });

  const body: Record<string, unknown> = {
    video_url: videoUrl,
    audio_url: audioUrl,
  };

  if (config.startOffset && config.startOffset > 0) {
    body.start_offset = config.startOffset;
  }

  const response = await fetch('/api/fal-run', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'fal-ai/ffmpeg-api/merge-audio-video',
      input: body,
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Audio+Video merge failed: ${response.status} - ${errText}`);
  }

  const data = await response.json();
  const mergedUrl = data.video?.url || data.url;

  if (!mergedUrl) {
    throw new Error('Audio+Video merge completed but no video URL returned');
  }

  return {
    url: mergedUrl,
    status: 'completed',
  };
}

// ---------------------------------------------------------------------------
// Popup Injector — overlay an image (with optional SFX) onto a video at a
// trigger window, via server-side FFmpeg (/api/popup-inject).
// ---------------------------------------------------------------------------

async function executePopupInjector(
  config: PopupInjectorNodeConfig,
  upstreamOutputs: Record<string, Record<string, unknown>>,
  edges: Edge[],
  nodeId: string,
  onUpdate: ExecutionCallback,
): Promise<Record<string, unknown>> {
  onUpdate(nodeId, 'running', { step: 'Resolving inputs…' });

  const incomingEdges = edges.filter((e) => e.target === nodeId);

  let videoUrl = config.manualVideoUrl || '';
  let imageUrl = config.manualImageUrl || '';
  let audioUrl = config.manualAudioUrl || '';

  for (const edge of incomingEdges) {
    const sourceOutput = upstreamOutputs[edge.source];
    if (!sourceOutput) continue;
    const url = (sourceOutput.url as string) || '';
    if (!url) continue;

    const handle = (edge.targetHandle as string) || '';
    if (handle === 'video' && !videoUrl) videoUrl = url;
    else if (handle === 'image' && !imageUrl) imageUrl = url;
    else if (handle === 'audio' && !audioUrl) audioUrl = url;
  }

  if (!videoUrl) {
    throw new Error('Popup Injector requires a base video — connect a video source or set Manual Sources › Base Video URL.');
  }
  if (!imageUrl) {
    throw new Error('Popup Injector requires a popup image — connect an image source or set Manual Sources › Popup Image URL.');
  }

  onUpdate(nodeId, 'running', { step: 'Injecting popup via FFmpeg…' });

  const response = await fetch('/api/popup-inject', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      videoUrl,
      imageUrl,
      ...(audioUrl ? { audioUrl } : {}),
      position: config.position,
      size_pct: config.size_pct,
      opacity: config.opacity,
      padding_px: config.padding_px,
      t_start: config.t_start,
      t_end: config.t_end,
      audio_mode: config.audio_mode,
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Popup injection failed: ${response.status} - ${errText}`);
  }

  const data = await response.json();
  if (!data.url) {
    throw new Error('Popup injection completed but no video URL returned');
  }

  return { url: data.url, status: 'completed' };
}

// ---------------------------------------------------------------------------
// Overlay Video — composite an overlay video onto a base video with optional
// chroma key, via server-side FFmpeg (/api/overlay-video).
// ---------------------------------------------------------------------------

async function executeOverlayVideo(
  config: OverlayVideoNodeConfig,
  upstreamOutputs: Record<string, Record<string, unknown>>,
  edges: Edge[],
  nodeId: string,
  onUpdate: ExecutionCallback,
): Promise<Record<string, unknown>> {
  onUpdate(nodeId, 'running', { step: 'Resolving video sources…' });

  const incomingEdges = edges.filter((e) => e.target === nodeId);

  let baseUrl = config.manualBaseUrl || '';
  let overlayUrl = config.manualOverlayUrl || '';
  const unhandled: string[] = [];

  for (const edge of incomingEdges) {
    const sourceOutput = upstreamOutputs[edge.source];
    if (!sourceOutput) continue;
    const url = (sourceOutput.url as string) || '';
    if (!url) continue;

    const handle = (edge.targetHandle as string) || '';
    if (handle === 'base' && !baseUrl) baseUrl = url;
    else if (handle === 'overlay' && !overlayUrl) overlayUrl = url;
    else unhandled.push(url);
  }

  // Fallback for edges that arrived without a targetHandle: fill base first, then overlay.
  for (const url of unhandled) {
    if (!baseUrl) baseUrl = url;
    else if (!overlayUrl) overlayUrl = url;
  }

  // Honour the swap_inputs toggle.
  if (config.swap_inputs) {
    const tmp = baseUrl;
    baseUrl = overlayUrl;
    overlayUrl = tmp;
  }

  if (!baseUrl) {
    throw new Error('Overlay Video requires a base video — connect a video to the Base slot or set Manual Sources › Base Video URL.');
  }
  if (!overlayUrl) {
    throw new Error('Overlay Video requires an overlay video — connect a video to the Overlay slot or set Manual Sources › Overlay Video URL.');
  }

  onUpdate(nodeId, 'running', { step: 'Compositing via FFmpeg…' });

  const response = await fetch('/api/overlay-video', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      baseUrl,
      overlayUrl,
      position: config.position,
      size_pct: config.size_pct,
      opacity: config.opacity,
      padding_px: config.padding_px,
      t_start: config.t_start,
      t_end: config.t_end,
      audio_mode: config.audio_mode,
      chromakey_enabled: config.chromakey_enabled,
      chromakey_color: config.chromakey_color,
      chromakey_similarity: config.chromakey_similarity,
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Overlay video failed: ${response.status} - ${errText}`);
  }

  const data = await response.json();
  if (!data.url) {
    throw new Error('Overlay video completed but no URL returned');
  }

  return { url: data.url, status: 'completed' };
}

// ---------------------------------------------------------------------------
// Music Generation — text prompt → audio via FAL Cassetteai music-generator.
// Falls back through the standard FAL audio response shapes.
// ---------------------------------------------------------------------------

async function executeMusicGeneration(
  config: MusicGenerationNodeConfig,
  upstreamOutputs: Record<string, Record<string, unknown>>,
  edges: Edge[],
  nodeId: string,
  onUpdate: ExecutionCallback,
): Promise<Record<string, unknown>> {
  onUpdate(nodeId, 'running', { step: 'Resolving prompt…' });

  let prompt = config.prompt || '';
  if (config.promptFromInput) {
    const incoming = edges.filter((e) => e.target === nodeId);
    for (const edge of incoming) {
      const sourceOutput = upstreamOutputs[edge.source];
      if (!sourceOutput) continue;
      const text =
        (typeof sourceOutput.text === 'string' && sourceOutput.text) ||
        (typeof sourceOutput.script === 'string' && sourceOutput.script) ||
        (typeof sourceOutput.content === 'string' && sourceOutput.content) ||
        '';
      if (text) {
        prompt = text;
        break;
      }
    }
  }
  if (!prompt.trim()) {
    throw new Error('Music Generation needs a prompt — write one inline or wire a text source and enable "Use prompt from input".');
  }

  const duration = Math.min(300, Math.max(5, config.duration || 30));

  onUpdate(nodeId, 'running', { step: 'Generating music…' });

  const response = await fetch('/api/fal-run', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'cassetteai/music-generator',
      input: { prompt, duration },
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Music generation failed: ${response.status} - ${errText}`);
  }

  const data = await response.json();
  const url =
    data?.audio?.url ||
    data?.audio_file?.url ||
    data?.audio_url ||
    data?.url ||
    null;
  if (!url) {
    throw new Error('Music generation returned no audio URL');
  }

  return { url, type: 'audio', status: 'completed' };
}

// ---------------------------------------------------------------------------
// Background Removal — image (BiRefNet / rembg) or video (Veed bg-removal).
// Auto-detects input type from the URL extension when mode='auto'.
// ---------------------------------------------------------------------------

function detectMediaKind(url: string): 'image' | 'video' | 'unknown' {
  const m = url.match(/\.([a-z0-9]{2,4})(\?|#|$)/i);
  if (!m) return 'unknown';
  const ext = m[1].toLowerCase();
  if (['mp4', 'mov', 'webm', 'avi', 'mkv'].includes(ext)) return 'video';
  if (['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp'].includes(ext)) return 'image';
  return 'unknown';
}

async function executeBgRemoval(
  config: BgRemovalNodeConfig,
  upstreamOutputs: Record<string, Record<string, unknown>>,
  edges: Edge[],
  nodeId: string,
  onUpdate: ExecutionCallback,
): Promise<Record<string, unknown>> {
  onUpdate(nodeId, 'running', { step: 'Resolving input…' });

  const incomingEdges = edges.filter((e) => e.target === nodeId);
  let url = config.manualUrl || '';
  for (const edge of incomingEdges) {
    const sourceOutput = upstreamOutputs[edge.source];
    if (!sourceOutput) continue;
    const candidate = (sourceOutput.url as string) || '';
    if (candidate && !url) {
      url = candidate;
      break;
    }
  }
  if (!url) {
    throw new Error('Background Removal needs an input — connect an image or video, or set Manual Source URL.');
  }

  // Decide which backend to use.
  let kind: 'image' | 'video';
  if (config.mode === 'image' || config.mode === 'video') {
    kind = config.mode;
  } else {
    const detected = detectMediaKind(url);
    if (detected === 'unknown') {
      throw new Error('Background Removal could not detect input type from URL. Set Mode to Image or Video explicitly.');
    }
    kind = detected;
  }

  // FAL endpoints — image: BiRefNet (quality) or imageutils/rembg (fast).
  // Video: veed/bg-removal-fast.
  const falModel =
    kind === 'video'
      ? 'fal-ai/veed/bg-removal-fast'
      : config.imageQuality === 'quality'
        ? 'fal-ai/birefnet/v2'
        : 'fal-ai/imageutils/rembg';

  // Build input. Both FAL families accept the same key name for the source url
  // (image_url for images, video_url for video), so we pick per kind.
  const input: Record<string, unknown> =
    kind === 'video' ? { video_url: url } : { image_url: url };

  onUpdate(nodeId, 'running', { step: `Removing background (${kind})…` });

  const response = await fetch('/api/fal-run', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: falModel, input }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Background removal failed: ${response.status} - ${errText}`);
  }

  const data = await response.json();
  // FAL returns one of these shapes depending on the model.
  const outUrl =
    data?.image?.url ||
    data?.video?.url ||
    data?.images?.[0]?.url ||
    data?.url ||
    null;

  if (!outUrl) {
    throw new Error('Background removal returned no URL');
  }

  return { url: outUrl, type: kind, status: 'completed' };
}

// ---------------------------------------------------------------------------
// Voice Isolate — extract clean voice via fal.ai ElevenLabs audio isolation
// ---------------------------------------------------------------------------

async function executeVoiceIsolate(
  config: VoiceIsolateNodeConfig,
  upstreamOutputs: Record<string, Record<string, unknown>>,
  edges: Edge[],
  nodeId: string,
  onUpdate: ExecutionCallback,
): Promise<Record<string, unknown>> {
  onUpdate(nodeId, 'running', { step: 'Resolving media source...' });

  const incomingEdges = edges.filter((e) => e.target === nodeId);

  // Find a video or audio URL from upstream
  let mediaUrl = config.manualUrl || '';

  for (const edge of incomingEdges) {
    const sourceOutput = upstreamOutputs[edge.source];
    if (sourceOutput?.url && typeof sourceOutput.url === 'string' && !mediaUrl) {
      mediaUrl = sourceOutput.url as string;
    }
  }

  if (!mediaUrl) {
    throw new Error('Voice Isolate requires a video or audio source. Connect a media node or set a manual URL.');
  }

  onUpdate(nodeId, 'running', { step: 'Isolating voice...' });

  // Determine if input is video or audio based on extension
  const isVideo = /\.(mp4|mov|avi|mkv|webm|flv)(\?|$)/i.test(mediaUrl);

  const input: Record<string, unknown> = isVideo
    ? { video_url: mediaUrl }
    : { audio_url: mediaUrl };

  const response = await fetch('/api/fal-run', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'fal-ai/elevenlabs/audio-isolation',
      input,
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Voice isolation failed: ${response.status} - ${errText}`);
  }

  const data = await response.json();
  const audioUrl = data.audio?.url || data.url;

  if (!audioUrl) {
    throw new Error('Voice isolation completed but no audio URL returned');
  }

  return {
    url: audioUrl,
    type: 'audio',
    status: 'completed',
  };
}

// ---------------------------------------------------------------------------
// Voice Clone — clone a voice from audio sample via ElevenLabs/MiniMax
// ---------------------------------------------------------------------------

async function executeVoiceClone(
  config: VoiceCloneNodeConfig,
  upstreamOutputs: Record<string, Record<string, unknown>>,
  edges: Edge[],
  nodeId: string,
  onUpdate: ExecutionCallback,
): Promise<Record<string, unknown>> {
  onUpdate(nodeId, 'running', { step: 'Resolving audio source...' });

  const incomingEdges = edges.filter((e) => e.target === nodeId);

  // Find audio URL from upstream
  let audioUrl = config.manualAudioUrl || '';

  for (const edge of incomingEdges) {
    const sourceOutput = upstreamOutputs[edge.source];
    if (sourceOutput?.url && typeof sourceOutput.url === 'string' && !audioUrl) {
      audioUrl = sourceOutput.url as string;
    }
  }

  if (!audioUrl) {
    throw new Error('Voice Clone requires an audio source. Connect an audio node or set a manual audio URL.');
  }

  if (!config.voiceName.trim()) {
    throw new Error('Voice Clone requires a voice name.');
  }

  onUpdate(nodeId, 'running', { step: `Cloning voice via ${config.provider === 'elevenlabs' ? 'ElevenLabs' : 'MiniMax'}...` });

  const response = await fetch('/api/voices/clone-from-url', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      provider: config.provider,
      name: config.voiceName.trim(),
      audioUrl,
      removeBackgroundNoise: config.removeBackgroundNoise,
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Voice cloning failed: ${response.status} - ${errText}`);
  }

  const data = await response.json();

  return {
    voiceId: data.voiceId,
    provider: data.provider,
    name: data.name || config.voiceName,
    status: 'completed',
  };
}

// ---------------------------------------------------------------------------
// Color Grade executor (FFmpeg filters — server-side)
// ---------------------------------------------------------------------------

async function executeColorGrade(
  config: ColorGradeNodeConfig,
  upstreamOutputs: Record<string, Record<string, unknown>>,
  edges: Edge[],
  nodeId: string,
  onUpdate: ExecutionCallback,
): Promise<Record<string, unknown>> {
  onUpdate(nodeId, 'running');

  // Find upstream video URL
  let videoUrl = '';

  const incomingEdges = edges.filter((e) => e.target === nodeId);
  for (const edge of incomingEdges) {
    const sourceOutput = upstreamOutputs[edge.source];
    if (!sourceOutput) continue;
    if (sourceOutput.url && typeof sourceOutput.url === 'string') {
      const url = sourceOutput.url as string;
      if (sourceOutput.type === 'video' || url.includes('video') || url.includes('.mp4') || !videoUrl) {
        videoUrl = url;
      }
    }
  }

  if (!videoUrl) {
    throw new Error('Color Grade requires a video input. Connect a Video Gen, Lipsync, or Media node.');
  }

  DEBUG && console.log(`[Workflow] Color Grade: video=${videoUrl.substring(0, 50)}..., preset=${config.preset}`);

  // Process via the MCP server process (runs native ffmpeg outside serverless limits)
  const mcpUrl = process.env.NEXT_PUBLIC_MCP_URL || 'http://localhost:3001';
  const response = await fetch(`${mcpUrl}/color-grade`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      videoUrl,
      temperature: config.temperature || 0,
      tint: config.tint || 0,
      saturation: config.saturation || 0,
      exposure: config.exposure || 0,
      contrast: config.contrast || 0,
      highlights: config.highlights || 0,
      shadows: config.shadows || 0,
      fade: config.fade || 0,
      grain: config.grain || 0,
      vignette: config.vignette || 0,
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Color Grade error: ${response.status} - ${errText}`);
  }

  const data = await response.json();

  if (!data.url) {
    throw new Error('No video URL returned from color grade');
  }

  return {
    url: data.url,
    type: 'video',
    preset: config.preset,
    status: 'completed',
  };
}
