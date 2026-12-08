import { NextRequest, NextResponse } from "next/server";
import { publicApi } from '@/lib/api-utils';
import { isAllowedProxyUrl, isAllowedRedirectUrl } from '@/lib/ssrf-protection';

/**
 * GET /api/image-proxy?url=<encoded-url>
 *
 * Proxies an external image through our server to bypass CORS restrictions.
 * Domain-allowlisted + private IP blocked to prevent SSRF.
 */
export const GET = publicApi(async (request: NextRequest) => {
  const url = request.nextUrl.searchParams.get("url");

  if (!url) {
    return NextResponse.json({ error: "Missing 'url' parameter" }, { status: 400 });
  }

  const decoded = decodeURIComponent(url);

  if (!isAllowedProxyUrl(decoded)) {
    return NextResponse.json({ error: "Domain not allowed" }, { status: 403 });
  }

  const response = await fetch(decoded, {
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      Accept: "image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8",
      Referer: "https://www.instagram.com/",
    },
    signal: AbortSignal.timeout(25000),
  });

  if (!response.ok) {
    return NextResponse.json(
      { error: `Failed to fetch image: ${response.status}` },
      { status: response.status }
    );
  }

  // Verify redirect target is also allowed
  if (!isAllowedRedirectUrl(response.url)) {
    return NextResponse.json({ error: "Redirect to disallowed domain" }, { status: 403 });
  }

  const contentType = response.headers.get("content-type") || "image/jpeg";
  const buffer = await response.arrayBuffer();

  return new NextResponse(buffer, {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Cache-Control": "public, max-age=3600, s-maxage=3600",
      "Access-Control-Allow-Origin": "*",
    },
  });
});
