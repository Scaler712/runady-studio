import type { ToolContext } from './types';

/** Base URL for internal API calls */
function getAppUrl(): string {
  return process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
}

/** Make an authenticated internal API call to the Next.js app */
export async function callApi(
  ctx: ToolContext,
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    body?: unknown;
    timeout?: number;
  } = {}
): Promise<unknown> {
  const { method = 'POST', body, timeout = 120_000 } = options;
  const url = `${getAppUrl()}${path}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);

  try {
    const res = await fetch(url, {
      method,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ctx.token}`,
        'x-workspace-id': ctx.workspaceId,
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.error || `API error ${res.status}`);
    }
    return data;
  } finally {
    clearTimeout(timer);
  }
}

/** Poll an API endpoint until a condition is met */
export async function pollStatus(
  ctx: ToolContext,
  path: string,
  {
    interval = 3000,
    maxAttempts = 60,
    isDone = (d: Record<string, unknown>) => d.status === 'completed' || d.status === 'failed',
  }: {
    interval?: number;
    maxAttempts?: number;
    isDone?: (data: Record<string, unknown>) => boolean;
  } = {}
): Promise<unknown> {
  for (let i = 0; i < maxAttempts; i++) {
    const data = (await callApi(ctx, path, { method: 'GET' })) as Record<string, unknown>;
    if (isDone(data)) return data;
    await new Promise((r) => setTimeout(r, interval));
  }
  throw new Error('Polling timed out');
}
