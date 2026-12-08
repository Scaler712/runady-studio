import { NextRequest, NextResponse } from "next/server";
import { isAllowedProxyUrl, isAllowedRedirectUrl } from "@/lib/ssrf-protection";

export const maxDuration = 30;

/**
 * Proxy external images to avoid CORS issues when downloading.
 * Domain-allowlisted + private IP blocked to prevent SSRF.
 * GET /api/proxy-image?url=<encoded-url>
 */
export async function GET(request: NextRequest) {
  const url = request.nextUrl.searchParams.get("url");
  if (!url) {
    return NextResponse.json({ error: "Missing url parameter" }, { status: 400 });
  }

  if (!isAllowedProxyUrl(url)) {
    return NextResponse.json({ error: "Domain not allowed" }, { status: 403 });
  }

  try {
    const response = await fetch(url, {
      headers: { Accept: "image/*,*/*;q=0.8" },
      signal: AbortSignal.timeout(25000),
    });

    if (!response.ok) {
      return NextResponse.json({ error: `Upstream error: ${response.status}` }, { status: 502 });
    }

    // Verify redirect target is also allowed
    if (!isAllowedRedirectUrl(response.url)) {
      return NextResponse.json({ error: "Redirect to disallowed domain" }, { status: 403 });
    }

    const contentType = response.headers.get("content-type") || "image/png";
    const buffer = await response.arrayBuffer();

    return new NextResponse(buffer, {
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": `attachment; filename="identity-swap-${Date.now()}.png"`,
        "Cache-Control": "public, max-age=3600",
      },
    });
  } catch {
    return NextResponse.json({ error: "Failed to fetch image" }, { status: 500 });
  }
}
