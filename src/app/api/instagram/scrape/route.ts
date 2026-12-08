import { NextResponse } from "next/server";
import { protectedApi, validateBody, ApiError } from "@/lib/api-utils";
import { AuthenticatedRequest } from "@/lib/api-auth";
import { z } from "zod";
import { checkFeatureAccess } from "@/lib/feature-gate";
import { getUserApiKeysFromDB, requireApiKey } from "@/lib/api-keys";

export const maxDuration = 180; // Apify scrape + fetching base64 thumbnails can take a while

const scrapeSchema = z.object({
  profiles: z.array(z.string().min(1)).min(1).max(10),
  limit: z.number().min(1).max(100).optional().default(50),
  forceRefresh: z.boolean().optional().default(false),
  contentFilter: z.enum(['all', 'video', 'image']).optional().default('all'),
});

/** Shared type for scraped Instagram items. */
interface ScrapedItem {
  url: string;
  thumbnail: string;
  profileUsername: string;
  caption: string;
  shortCode: string;
  type: string;
  videoViewCount: number;
  likesCount: number;
  videoDuration: number;
  videoUrl?: string;
}

// Apify Instagram Scraper actor
const APIFY_ACTOR_ID = "apify~instagram-scraper";

/**
 * Extract username from an Instagram profile input.
 * Accepts: "username", "@username", or full URL.
 */
function extractUsername(input: string): string {
  const trimmed = input.trim().replace(/^@/, "");

  if (trimmed.startsWith("http")) {
    // Extract username from URL like https://www.instagram.com/username/ or /username
    const match = trimmed.match(/instagram\.com\/([^/?#]+)/);
    return match ? match[1].toLowerCase() : trimmed.toLowerCase();
  }

  return trimmed.toLowerCase();
}

/**
 * Returns a direct URL for Apify.
 * If the input is already a reel/post URL, pass it through as-is.
 * Otherwise treat it as a profile username and build a profile URL.
 */
function normalizeProfileUrl(input: string): string {
  const trimmed = input.trim();
  // Detect reel or post URLs — pass through directly
  if (trimmed.match(/instagram\.com\/(reel|p)\//i)) {
    return trimmed;
  }
  const username = extractUsername(trimmed);
  return `https://www.instagram.com/${username}/`;
}

async function handler(request: AuthenticatedRequest) {
  // Feature gate: researchScrapers (Pro+)
  const access = await checkFeatureAccess(request.supabase, request.workspaceId, 'researchScrapers');
  if (!access.allowed) {
    return NextResponse.json({ error: access.upgradeMessage }, { status: 403 });
  }

  const body = await validateBody(request, scrapeSchema);
  const { profiles, limit, forceRefresh, contentFilter } = body;

  // BYOK: Get Apify key
  const userKeys = await getUserApiKeysFromDB(request.userId);
  const apifyResult = requireApiKey(userKeys, 'apify', 'Apify');
  if (!apifyResult.valid) {
    return NextResponse.json({ error: apifyResult.error }, { status: 400 });
  }
  const apifyKey = apifyResult.key;

  const supabase = request.supabase;
  const usernames = profiles.map(extractUsername);

  /** Apply content filter to a list of scraped items. */
  const applyFilter = (items: ScrapedItem[]): ScrapedItem[] => {
    if (contentFilter === 'all') return items;
    if (contentFilter === 'video') return items.filter((i) => i.type.toLowerCase() === 'video');
    if (contentFilter === 'image') return items.filter((i) => i.type.toLowerCase() !== 'video');
    return items;
  };

  // ── Check cache first (unless forceRefresh) ──
  if (!forceRefresh) {
    const cachedImages: ScrapedItem[] = [];
    const uncachedUsernames: string[] = [];
    const uncachedProfiles: string[] = [];

    for (let i = 0; i < usernames.length; i++) {
      const { data } = await supabase
        .from('ig_scrape_cache')
        .select('images')
        .eq('profile_username', usernames[i])
        .gt('expires_at', new Date().toISOString())
        .single();

      if (data?.images && Array.isArray(data.images) && data.images.length > 0) {
        console.log(`[Instagram Scrape] Cache hit for @${usernames[i]}: ${data.images.length} images`);
        cachedImages.push(...(data.images as ScrapedItem[]));
      } else {
        uncachedUsernames.push(usernames[i]);
        uncachedProfiles.push(profiles[i]);
      }
    }

    // All profiles were cached — return immediately
    if (uncachedProfiles.length === 0) {
      const filtered = applyFilter(cachedImages);
      console.log(`[Instagram Scrape] All ${profiles.length} profiles served from cache (${filtered.length} items after filter)`);
      return NextResponse.json({ images: filtered, cached: true });
    }

    // Some cached, some need scraping — continue with uncached only
    if (cachedImages.length > 0) {
      console.log(`[Instagram Scrape] ${cachedImages.length} images from cache, scraping ${uncachedProfiles.length} remaining profiles`);
      const freshImages = await scrapeAndConvert(uncachedProfiles, limit, apifyKey);

      // Cache the freshly scraped profiles (cache ALL items, filter at response time)
      await cacheImages(supabase, uncachedUsernames, freshImages);

      const filtered = applyFilter([...cachedImages, ...freshImages]);
      return NextResponse.json({ images: filtered, cached: false });
    }
  }

  // ── No cache / forceRefresh — scrape all profiles ──
  const images = await scrapeAndConvert(profiles, limit, apifyKey);

  // Cache results for each profile (cache ALL, filter at response time)
  await cacheImages(supabase, usernames, images);

  const filtered = applyFilter(images);
  return NextResponse.json({ images: filtered, cached: false });
}

/**
 * Scrape Instagram profiles via Apify and convert images to base64 thumbnails.
 * Returns enriched items with reel metadata (shortCode, viewCount, duration).
 */
async function scrapeAndConvert(
  profiles: string[],
  limit: number,
  apifyKey: string
): Promise<ScrapedItem[]> {

  const directUrls = profiles.map(normalizeProfileUrl);

  const input = {
    directUrls,
    resultsLimit: limit,
    resultsType: "posts",
    searchType: "user",
  };

  console.log(
    `[Instagram Scrape] Scraping ${profiles.length} profiles, limit=${limit}`
  );

  const apiUrl = `https://api.apify.com/v2/acts/${APIFY_ACTOR_ID}/run-sync-get-dataset-items?token=${apifyKey}&timeout=180`;

  const response = await fetch(apiUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error(`[Instagram Scrape] Apify error ${response.status}:`, errorText);

    if (errorText.includes("usage hard limit exceeded") || errorText.includes("usage limit")) {
      throw new ApiError("Apify monthly credits exhausted.", 429);
    }
    if (response.status === 401) {
      throw new ApiError("Invalid Apify API key.", 401);
    }
    throw new ApiError(`Apify error: ${response.status}`, 500);
  }

  const result = await response.json();

  if (!Array.isArray(result)) {
    console.log("[Instagram Scrape] No results returned");
    return [];
  }

  console.log(`[Instagram Scrape] Got ${result.length} raw items`);

  // Extract data from posts with reel-specific metadata
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const rawItems = result
    .filter((item: any) => item.displayUrl || item.imageUrl || item.url)
    .map((item: any) => ({
      url: item.displayUrl || item.imageUrl || item.url,
      profileUsername: item.ownerUsername || item.owner?.username || "",
      caption: (item.caption || "").slice(0, 200),
      shortCode: item.shortCode || "",
      type: item.type || "Image",
      videoViewCount: item.videoViewCount || item.videoPlayCount || 0,
      likesCount: item.likesCount || 0,
      videoDuration: item.videoDuration || 0,
      videoUrl: item.videoUrl || item.video_url || undefined,
    }));

  console.log(`[Instagram Scrape] Extracted ${rawItems.length} items, converting to base64 thumbnails...`);

  // Fetch each image server-side and convert to base64 data URIs.
  // Instagram CDN blocks cross-origin requests from browsers.
  const images: ScrapedItem[] = [];

  const BATCH_SIZE = 10;
  for (let i = 0; i < rawItems.length; i += BATCH_SIZE) {
    const batch = rawItems.slice(i, i + BATCH_SIZE);
    const results = await Promise.allSettled(
      batch.map(async (img) => {
        // Always return the item — thumbnail is optional
        const item: ScrapedItem = {
          url: img.url,
          thumbnail: "",
          profileUsername: img.profileUsername,
          caption: img.caption,
          shortCode: img.shortCode,
          type: img.type,
          videoViewCount: img.videoViewCount,
          likesCount: img.likesCount,
          videoDuration: img.videoDuration,
          videoUrl: img.videoUrl,
        };

        try {
          const imgRes = await fetch(img.url, {
            headers: {
              "User-Agent":
                "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
              Accept: "image/*,*/*;q=0.8",
              Referer: "https://www.instagram.com/",
            },
          });
          if (imgRes.ok) {
            const contentType = imgRes.headers.get("content-type") || "image/jpeg";
            if (!contentType.includes("text/html")) {
              const buffer = await imgRes.arrayBuffer();
              const base64 = Buffer.from(buffer).toString("base64");
              item.thumbnail = `data:${contentType};base64,${base64}`;
            }
          }
        } catch {
          // Thumbnail fetch failed — item still returned with URL only
        }

        return item;
      })
    );

    for (const r of results) {
      if (r.status === "fulfilled") {
        images.push(r.value);
      }
    }
  }

  console.log(`[Instagram Scrape] Successfully fetched ${images.length}/${rawItems.length} items`);
  return images;
}

/**
 * Cache scraped images per profile in ig_scrape_cache (14-day TTL).
 */
async function cacheImages(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: any,
  usernames: string[],
  images: ScrapedItem[]
) {
  // Group images by profile username
  const byProfile = new Map<string, typeof images>();
  for (const img of images) {
    const key = (img.profileUsername || '').toLowerCase();
    if (!byProfile.has(key)) byProfile.set(key, []);
    byProfile.get(key)!.push(img);
  }

  // Also ensure all requested usernames get a cache entry (even if 0 images)
  for (const username of usernames) {
    const profileImages = byProfile.get(username) || [];

    try {
      await supabase
        .from('ig_scrape_cache')
        .upsert(
          {
            profile_username: username,
            images: profileImages,
            image_count: profileImages.length,
            scraped_at: new Date().toISOString(),
            expires_at: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString(),
          },
          { onConflict: 'user_id,profile_username' }
        );
    } catch (err) {
      console.warn(`[Instagram Scrape] Failed to cache @${username}:`, err);
    }
  }
}

export const POST = protectedApi(handler, "default");
