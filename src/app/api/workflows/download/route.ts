import { NextResponse } from 'next/server';
import { protectedApi, ApiError } from '@/lib/api-utils';
import { AuthenticatedRequest } from '@/lib/api-auth';

// Large video downloads from CDN can take 30–90s.
export const maxDuration = 120;

// Allowed domains for download proxy (prevent SSRF)
const ALLOWED_DOMAINS = [
  'fal.media',
  'v3.fal.media',
  'storage.googleapis.com',
  'tempfile.aiquickdraw.com',
  'kie.ai',
  'api.kie.ai',
  'wavespeed.ai',
  'api.wavespeed.ai',
  'supabase.co',
];

function isAllowedDomain(url: string): boolean {
  try {
    const hostname = new URL(url).hostname;
    return ALLOWED_DOMAINS.some((d) => hostname === d || hostname.endsWith(`.${d}`));
  } catch {
    return false;
  }
}

/**
 * Proxy download endpoint — fetches a file server-side and returns it
 * with Content-Disposition: attachment headers so the browser downloads it.
 * This avoids CORS issues when the source is an external CDN (e.g. Kie.ai).
 */
async function handleGet(request: AuthenticatedRequest) {
  const { searchParams } = new URL(request.url);
  const url = searchParams.get('url');
  const rawFilename = searchParams.get('filename') || 'download';
  // Sanitize filename to prevent header injection
  const filename = rawFilename.replace(/["\n\r]/g, '_');

  if (!url) {
    throw new ApiError('url parameter is required', 400);
  }

  // Validate the URL is a proper HTTP(S) URL
  try {
    const parsedUrl = new URL(url);
    if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
      throw new ApiError('Only HTTP/HTTPS URLs are supported', 400);
    }
  } catch (e) {
    if (e instanceof ApiError) throw e;
    throw new ApiError('Invalid URL', 400);
  }

  // SSRF protection: only allow known CDN domains
  if (!isAllowedDomain(url)) {
    throw new ApiError('Domain not allowed for download proxy', 403);
  }

  const response = await fetch(url);
  if (!response.ok) {
    throw new ApiError(`Failed to fetch file: ${response.status}`, 502);
  }

  const contentType = response.headers.get('content-type') || 'application/octet-stream';
  const buffer = Buffer.from(await response.arrayBuffer());

  return new NextResponse(buffer, {
    status: 200,
    headers: {
      'Content-Type': contentType,
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Content-Length': String(buffer.length),
    },
  });
}

export const GET = protectedApi(handleGet as any, 'default');
