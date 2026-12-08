import { NextResponse } from "next/server";
import { protectedApi, validateBody, ApiError } from "@/lib/api-utils";
import { AuthenticatedRequest } from "@/lib/api-auth";
import { z } from "zod";
import { getUserApiKeysFromDB, requireApiKey } from "@/lib/api-keys";

const schema = z.object({
  url: z.string().url(),
});

/**
 * Extract the main image from an Instagram post/reel URL.
 *
 * Strategy:
 * 1. Try Instagram oEmbed API (free, no auth needed for public posts)
 * 2. Try fetching the page with ?__a=1&__d=dis JSON endpoint
 * 3. Try og:image from HTML as last resort
 */
async function handler(request: AuthenticatedRequest) {
  const { url } = await validateBody(request, schema);

  if (!url.includes("instagram.com/")) {
    throw new ApiError("Not an Instagram URL", 400);
  }

  // Get Apify key for fallback strategy (optional — degrades gracefully without it)
  const userKeys = await getUserApiKeysFromDB(request.userId);
  const apifyResult = requireApiKey(userKeys, 'apify', 'Apify');
  const apifyKey = apifyResult.valid ? apifyResult.key : undefined;

  // Clean URL — remove query params for cleaner oEmbed lookup
  const cleanUrl = url.split("?")[0].replace(/\/$/, "") + "/";

  console.log(`[Instagram Post] Extracting image from: ${cleanUrl}`);

  // Strategy 1: oEmbed API (most reliable for public posts)
  try {
    const oembedRes = await fetch(
      `https://api.instagram.com/oembed/?url=${encodeURIComponent(cleanUrl)}&maxwidth=1080`,
      {
        signal: AbortSignal.timeout(10_000),
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
        },
      }
    );

    if (oembedRes.ok) {
      const data = await oembedRes.json();
      if (data.thumbnail_url) {
        console.log(`[Instagram Post] oEmbed success: ${data.thumbnail_url.slice(0, 80)}...`);
        return NextResponse.json({
          imageUrl: data.thumbnail_url,
          caption: data.title || undefined,
          username: data.author_name || undefined,
        });
      }
    } else {
      console.warn(`[Instagram Post] oEmbed returned ${oembedRes.status}`);
    }
  } catch (err) {
    console.warn("[Instagram Post] oEmbed failed:", err);
  }

  // Strategy 2: Fetch page HTML and extract og:image
  try {
    const pageRes = await fetch(cleanUrl, {
      signal: AbortSignal.timeout(10_000),
      headers: {
        "User-Agent":
          "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)",
        Accept: "text/html",
      },
    });

    if (pageRes.ok) {
      const html = await pageRes.text();

      // Try og:image
      const ogMatch =
        html.match(/<meta\s+property="og:image"\s+content="([^"]+)"/i) ||
        html.match(/content="([^"]+)"\s+property="og:image"/i);

      if (ogMatch?.[1]) {
        const imageUrl = ogMatch[1].replace(/&amp;/g, "&");
        console.log(`[Instagram Post] og:image success: ${imageUrl.slice(0, 80)}...`);
        return NextResponse.json({ imageUrl });
      }

      // Try twitter:image
      const twitterMatch =
        html.match(/<meta\s+(?:name|property)="twitter:image"\s+content="([^"]+)"/i) ||
        html.match(/content="([^"]+)"\s+(?:name|property)="twitter:image"/i);

      if (twitterMatch?.[1]) {
        const imageUrl = twitterMatch[1].replace(/&amp;/g, "&");
        console.log(`[Instagram Post] twitter:image success: ${imageUrl.slice(0, 80)}...`);
        return NextResponse.json({ imageUrl });
      }
    }
  } catch (err) {
    console.warn("[Instagram Post] Page fetch failed:", err);
  }

  // Strategy 3: Use Apify as last resort (costs credits)
  if (apifyKey) {
    try {
      const apifyUrl = `https://api.apify.com/v2/acts/apify~instagram-scraper/run-sync-get-dataset-items?token=${apifyKey}&timeout=60`;
      const apifyRes = await fetch(apifyUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          directUrls: [cleanUrl],
          resultsLimit: 1,
          resultsType: "posts",
        }),
      });

      if (apifyRes.ok) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const items: any[] = await apifyRes.json();
        if (items?.[0]) {
          // Check for restricted/error response
          if (items[0].error === "restricted_page") {
            console.warn(`[Instagram Post] Post is restricted/private`);
            throw new ApiError(
              "This post is restricted or private. Screenshot the image and use Upload instead.",
              400
            );
          }
          const imageUrl = items[0].displayUrl || items[0].imageUrl || items[0].url;
          if (imageUrl && !imageUrl.includes("instagram.com/p/")) {
            console.log(`[Instagram Post] Apify success: ${imageUrl.slice(0, 80)}...`);
            return NextResponse.json({
              imageUrl,
              caption: items[0].caption || undefined,
              username: items[0].ownerUsername || undefined,
            });
          }
        }
      }
    } catch (err) {
      console.warn("[Instagram Post] Apify failed:", err);
    }
  }

  throw new ApiError(
    "Could not extract image from this post. Screenshot the image and use Upload instead.",
    400
  );
}

export const POST = protectedApi(handler, "default");
