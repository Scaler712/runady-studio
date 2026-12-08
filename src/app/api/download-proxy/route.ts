import { NextRequest, NextResponse } from 'next/server';
import { isAllowedProxyUrl, isAllowedRedirectUrl } from '@/lib/ssrf-protection';

// Sanitize filename to prevent header injection
function sanitizeFilename(name: string): string {
  return name.replace(/[^\w\s.\-()]/g, '_').slice(0, 255);
}

/**
 * Proxy download for external URLs (Supabase storage, CDNs, etc.)
 * Sets Content-Disposition: attachment to force browser download.
 * Domain-allowlisted + private IP blocked to prevent SSRF.
 */
export async function GET(request: NextRequest) {
  const url = request.nextUrl.searchParams.get('url');
  const filename = request.nextUrl.searchParams.get('filename') || 'download';

  if (!url) {
    return NextResponse.json({ error: 'Missing url parameter' }, { status: 400 });
  }

  const decoded = decodeURIComponent(url);

  if (!isAllowedProxyUrl(decoded)) {
    return NextResponse.json({ error: 'Domain not allowed' }, { status: 403 });
  }

  try {
    const response = await fetch(decoded, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
      },
      redirect: 'follow',
      signal: AbortSignal.timeout(30000),
    });

    if (!response.ok) {
      return NextResponse.json({ error: 'Failed to fetch file' }, { status: response.status });
    }

    // Verify final redirect URL is also allowed
    if (!isAllowedRedirectUrl(response.url)) {
      return NextResponse.json({ error: 'Redirect to disallowed domain' }, { status: 403 });
    }

    const contentType = response.headers.get('content-type') || 'application/octet-stream';
    const buffer = await response.arrayBuffer();

    const safeName = sanitizeFilename(filename);

    return new NextResponse(buffer, {
      headers: {
        'Content-Type': contentType,
        'Content-Disposition': `attachment; filename="${safeName}"`,
        'Content-Length': buffer.byteLength.toString(),
      },
    });
  } catch (err) {
    console.error('[Download Proxy] Error:', err);
    return NextResponse.json({ error: 'Download failed' }, { status: 500 });
  }
}
