import { NextResponse } from 'next/server';
import OpenAI from 'openai';
import { protectedApi } from '@/lib/api-utils';
import { AuthenticatedRequest } from '@/lib/api-auth';
import { getWorkspaceApiKeys, requireApiKey } from '@/lib/api-keys';

export const maxDuration = 120;

// ---------------------------------------------------------------------------
// Supadata API — transcript extraction for Instagram, TikTok, YouTube
// Free tier: 100 requests/month. Docs: https://docs.supadata.ai
// ---------------------------------------------------------------------------

async function fetchSupadataTranscript(
  url: string,
  openaiApiKey?: string,
): Promise<{ text: string; lang: string } | null> {
  const apiKey = process.env.SUPADATA_API_KEY;
  if (!apiKey) return null;

  try {
    const params = new URLSearchParams({
      url,
      text: 'true',
      lang: 'en', // Prefer English transcript when available
    });

    const res = await fetch(
      `https://api.supadata.ai/v1/transcript?${params.toString()}`,
      {
        headers: { 'x-api-key': apiKey },
      },
    );

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      console.log(
        `[Content Reference] Supadata returned ${res.status}: ${err?.error || 'unknown'}`,
      );
      return null;
    }

    const data = await res.json();
    let text =
      typeof data.content === 'string'
        ? data.content.replace(/\n/g, ' ').replace(/\s+/g, ' ').trim()
        : '';

    if (!text) return null;

    const detectedLang = data.lang || 'en';

    // If transcript came back in a non-English language, translate it
    if (detectedLang !== 'en' && openaiApiKey) {
      console.log(
        `[Content Reference] Supadata: transcript is in ${detectedLang}, translating to English...`,
      );
      const translated = await translateToEnglish(text, detectedLang, openaiApiKey);
      if (translated) {
        text = translated;
      }
    }

    console.log(
      `[Content Reference] Supadata: extracted ${text.split(/\s+/).length} words (${detectedLang})`,
    );
    return { text, lang: detectedLang };
  } catch (err) {
    console.warn('[Content Reference] Supadata API failed:', err);
    return null;
  }
}

/**
 * Translate text to English using OpenAI GPT-4o-mini.
 * Used when Supadata returns a transcript in a non-English language.
 */
async function translateToEnglish(
  text: string,
  sourceLang: string,
  openaiApiKey: string,
): Promise<string | null> {
  try {
    const openai = new OpenAI({ apiKey: openaiApiKey });
    const completion = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      max_tokens: 4096,
      messages: [
        {
          role: 'system',
          content: `Translate the following ${sourceLang} text to English. Output only the translated text, nothing else.`,
        },
        { role: 'user', content: text.slice(0, 8000) },
      ],
    });
    const translated = completion.choices[0]?.message?.content?.trim();
    if (translated) {
      console.log(`[Content Reference] Translated ${sourceLang} → English (${translated.split(/\s+/).length} words)`);
      return translated;
    }
  } catch (err) {
    console.warn('[Content Reference] Translation failed:', err);
  }
  return null;
}

interface ContentReferenceRequest {
  url: string;
  extractKeyFrames?: boolean;
  summarize?: boolean;
}

async function handlePost(request: AuthenticatedRequest) {
  try {
    const body: ContentReferenceRequest = await request.json();

    if (!body.url) {
      return NextResponse.json({ error: 'url is required' }, { status: 400 });
    }

    // Get user's OpenAI key (optional — transcription/translation/summarization degrade gracefully without it)
    const userKeys = await getWorkspaceApiKeys(request.workspaceId);
    const openaiResult = requireApiKey(userKeys, 'openai', 'OpenAI');
    const openaiApiKey = openaiResult.valid ? openaiResult.key : undefined;

    const platform = detectPlatform(body.url);

    let result: {
      transcript: string;
      title: string;
      description: string;
      metadata: Record<string, unknown>;
      summary?: string;
    };

    switch (platform) {
      case 'youtube':
        result = await handleYouTube(body.url, openaiApiKey);
        break;
      case 'tiktok':
        result = await handleTikTok(body.url, openaiApiKey);
        break;
      case 'instagram':
        result = await handleInstagram(body.url, openaiApiKey);
        break;
      default:
        result = await handleWebPage(body.url);
    }

    if (body.summarize && (result.transcript || result.description)) {
      const textToSummarize = result.transcript || result.description;
      result.summary = await summarizeText(textToSummarize, openaiApiKey);
    }

    return NextResponse.json(result);
  } catch (error) {
    console.error('[Content Reference] Error:', error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : 'Failed to extract content',
      },
      { status: 500 },
    );
  }
}

// ---------------------------------------------------------------------------
// Platform detection
// ---------------------------------------------------------------------------

function detectPlatform(
  url: string,
): 'youtube' | 'tiktok' | 'instagram' | 'web' {
  try {
    const hostname = new URL(url).hostname;
    if (hostname.includes('youtube.com') || hostname.includes('youtu.be'))
      return 'youtube';
    if (hostname.includes('tiktok.com')) return 'tiktok';
    if (hostname.includes('instagram.com')) return 'instagram';
    return 'web';
  } catch {
    return 'web';
  }
}

// ---------------------------------------------------------------------------
// Internal base URL helper
// ---------------------------------------------------------------------------

function getBaseUrl(): string {
  return process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
}

// ---------------------------------------------------------------------------
// YouTube
// ---------------------------------------------------------------------------

async function handleYouTube(url: string, openaiApiKey?: string) {
  let title = '';
  let description = '';
  const metadata: Record<string, unknown> = { platform: 'youtube' };

  // oEmbed for metadata (no API key needed)
  try {
    const oembedRes = await fetch(
      `https://www.youtube.com/oembed?url=${encodeURIComponent(url)}&format=json`,
    );
    if (oembedRes.ok) {
      const oembed = await oembedRes.json();
      title = oembed.title || '';
      metadata.author = oembed.author_name || '';
      metadata.authorUrl = oembed.author_url || '';
      metadata.thumbnailUrl = oembed.thumbnail_url || '';
    }
  } catch {
    // oEmbed failed, continue without metadata
  }

  // Try to extract captions + description from YouTube page
  const youtubeData = await extractYouTubeContent(url, metadata);
  let transcript = youtubeData.transcript;
  if (youtubeData.description) description = youtubeData.description;
  if (youtubeData.title && !title) title = youtubeData.title;

  // Fall back to Whisper transcription if no captions found
  if (!transcript) {
    console.log('[Content Reference] No YouTube captions found, falling back to Whisper...');
    transcript = await transcribeVideoUrl(url, metadata);
  }

  return { transcript, title, description, metadata };
}

// ---------------------------------------------------------------------------
// TikTok
// ---------------------------------------------------------------------------

async function handleTikTok(url: string, openaiApiKey?: string) {
  let title = '';
  let transcript = '';
  const metadata: Record<string, unknown> = { platform: 'tiktok' };

  try {
    const oembedRes = await fetch(
      `https://www.tiktok.com/oembed?url=${encodeURIComponent(url)}`,
    );
    if (oembedRes.ok) {
      const oembed = await oembedRes.json();
      title = oembed.title || '';
      metadata.author = oembed.author_name || '';
      metadata.authorUrl = oembed.author_url || '';
      metadata.thumbnailUrl = oembed.thumbnail_url || '';
    }
  } catch {
    // continue
  }

  // 1. Try Supadata API first — most reliable for TikTok transcripts
  const supadata = await fetchSupadataTranscript(url, openaiApiKey);
  if (supadata) {
    transcript = supadata.text;
    metadata.transcriptionSource = 'supadata';
    metadata.language = supadata.lang;
    metadata.words = transcript.split(/\s+/).length;
  }

  // 2. Fallback: try Whisper via /api/transcribe
  if (!transcript) {
    transcript = await transcribeVideoUrl(url, metadata);
  }

  return { transcript, title, description: '', metadata };
}

// ---------------------------------------------------------------------------
// Instagram
// ---------------------------------------------------------------------------

/** Extract shortcode from Instagram reel/post URL */
function getInstagramShortcode(url: string): string | null {
  const match = url.match(
    /instagram\.com\/(?:[A-Za-z0-9_.]+\/)?(p|reels|reel|stories)\/([A-Za-z0-9-_]+)/,
  );
  return match?.[2] ?? null;
}

interface InstagramMediaInfo {
  videoUrl: string | null;
  caption: string;
  owner: string;
  isVideo: boolean;
  duration: number | null;
  thumbnailUrl: string;
}

/**
 * Dynamically extract the current LSD token from Instagram's main page.
 * Falls back to a hardcoded value if extraction fails.
 */
async function getInstagramLSD(): Promise<string> {
  try {
    const res = await fetch('https://www.instagram.com/', {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      },
    });
    const html = await res.text();
    const match = html.match(/"LSD"\s*,\s*\[\],\s*\{"token"\s*:\s*"([^"]+)"/);
    if (match?.[1]) {
      console.log('[Content Reference] Instagram: extracted fresh LSD token');
      return match[1];
    }
  } catch (err) {
    console.warn('[Content Reference] Instagram LSD extraction failed:', err);
  }
  return 'AVqbxe3J_YA'; // fallback
}

/**
 * Fetch Instagram reel/post data via the internal GraphQL API.
 * Returns the direct video URL, caption, and metadata for public content.
 *
 * NOTE: doc_ids rotate every few weeks. If all fail, capture a new one from
 * Instagram's network requests in browser DevTools (filter "graphql").
 */
async function fetchInstagramGraphQL(
  shortcode: string,
): Promise<InstagramMediaInfo | null> {
  // Try multiple doc_ids — Instagram rotates these periodically.
  // Also try the v1 media info endpoint which uses a different data path.
  const attempts: {
    docId: string;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    extractMedia: (json: any) => any;
  }[] = [
    // Reels-specific doc_id (2025-2026)
    {
      docId: '25981206651899035',
      extractMedia: (json) => json?.data?.xdt_shortcode_media,
    },
    // xdt_shortcode_media (standard)
    {
      docId: '10015901848480474',
      extractMedia: (json) => json?.data?.xdt_shortcode_media,
    },
    // xdt_api__v1__media__shortcode__web_info (yt-dlp style)
    {
      docId: '8845758582119845',
      extractMedia: (json) =>
        json?.data?.xdt_api__v1__media__shortcode__web_info?.items?.[0],
    },
  ];

  // Fetch a fresh LSD token before making GraphQL requests
  const lsdToken = await getInstagramLSD();

  for (const { docId, extractMedia } of attempts) {
    try {
      // POST with form-encoded body (not query params) — mirrors real browser behavior
      const body = new URLSearchParams();
      body.set('variables', JSON.stringify({ shortcode }));
      body.set('doc_id', docId);
      body.set('lsd', lsdToken);

      const res = await fetch('https://www.instagram.com/api/graphql', {
        method: 'POST',
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
          'Content-Type': 'application/x-www-form-urlencoded',
          'X-IG-App-ID': '936619743392459',
          'X-FB-LSD': lsdToken,
          'X-ASBD-ID': '129477',
          'Sec-Fetch-Site': 'same-origin',
          Origin: 'https://www.instagram.com',
          Referer: 'https://www.instagram.com/',
        },
        body: body.toString(),
      });

      if (!res.ok) {
        console.log(
          `[Content Reference] Instagram GraphQL doc_id ${docId} returned ${res.status}`,
        );
        continue;
      }

      const json = await res.json();
      const media = extractMedia(json);

      if (media) {
        return {
          videoUrl: media.video_url ?? null,
          caption:
            media.edge_media_to_caption?.edges?.[0]?.node?.text ??
            media.caption?.text ??
            '',
          owner: media.owner?.username ?? media.user?.username ?? '',
          isVideo: media.is_video ?? media.media_type === 2,
          duration: media.video_duration ?? null,
          thumbnailUrl:
            media.display_url ??
            media.image_versions2?.candidates?.[0]?.url ??
            '',
        };
      }
    } catch (err) {
      console.warn(
        `[Content Reference] Instagram GraphQL doc_id ${docId} failed:`,
        err,
      );
    }
  }

  return null;
}

/**
 * Fallback: try Instagram's ?__a=1&__d=dis JSON endpoint.
 * This sometimes returns media data for public posts without auth.
 */
async function fetchInstagramJsonApi(
  shortcode: string,
): Promise<InstagramMediaInfo | null> {
  for (const pathType of ['reel', 'p']) {
    try {
      const res = await fetch(
        `https://www.instagram.com/${pathType}/${shortcode}/?__a=1&__d=dis`,
        {
          headers: {
            'User-Agent':
              'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
            Accept: 'application/json',
            'X-IG-App-ID': '936619743392459',
          },
          redirect: 'manual',
        },
      );

      if (res.status === 302 || res.status === 301) {
        console.log(
          `[Content Reference] Instagram ?__a=1 (${pathType}) redirected to login`,
        );
        continue;
      }

      if (!res.ok) continue;

      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('json')) continue;

      const json = await res.json();
      const media =
        json?.graphql?.shortcode_media ??
        json?.items?.[0] ??
        null;

      if (media) {
        return {
          videoUrl: media.video_url ?? null,
          caption:
            media.edge_media_to_caption?.edges?.[0]?.node?.text ??
            media.caption?.text ??
            '',
          owner: media.owner?.username ?? media.user?.username ?? '',
          isVideo: media.is_video ?? media.media_type === 2,
          duration: media.video_duration ?? null,
          thumbnailUrl:
            media.display_url ??
            media.image_versions2?.candidates?.[0]?.url ??
            '',
        };
      }
    } catch {
      // This endpoint is unreliable, silently continue
    }
  }

  return null;
}

/**
 * Helper: populate local variables from an InstagramMediaInfo result.
 * Returns the video URL to transcribe (if any).
 */
function applyInstagramMediaInfo(
  info: InstagramMediaInfo,
  metadata: Record<string, unknown>,
): { title: string; description: string; videoUrl: string | null } {
  return {
    title: info.caption ? info.caption.slice(0, 100) : '',
    description: info.caption || '',
    videoUrl: info.isVideo ? (info.videoUrl ?? null) : null,
  };
}

async function handleInstagram(url: string, openaiApiKey?: string) {
  const metadata: Record<string, unknown> = { platform: 'instagram' };
  let title = '';
  let description = '';
  let transcript = '';
  let videoUrl: string | null = null;

  const shortcode = getInstagramShortcode(url);

  // Helper: try to transcribe a discovered video URL
  const tryTranscribe = async (source: string): Promise<boolean> => {
    if (!videoUrl) return false;
    console.log(`[Content Reference] Instagram: found video URL via ${source}, transcribing...`);
    try {
      transcript = await transcribeDirectVideoUrl(videoUrl, metadata, openaiApiKey);
      if (transcript) {
        console.log(
          `[Content Reference] Instagram: transcribed ${transcript.split(/\s+/).length} words via ${source}`,
        );
        return true;
      }
    } catch (err) {
      console.warn(`[Content Reference] Instagram ${source} video transcription failed:`, err);
    }
    return false;
  };

  // 0. Try Supadata API first — most reliable for Instagram transcripts
  {
    const supadata = await fetchSupadataTranscript(url, openaiApiKey);
    if (supadata) {
      transcript = supadata.text;
      metadata.transcriptionSource = 'supadata';
      metadata.language = supadata.lang;
      metadata.words = transcript.split(/\s+/).length;
      // Still try to get metadata (title, author, thumbnail) from GraphQL/embed
    }
  }

  if (shortcode) {
    // 1. Try GraphQL API for structured data (metadata + video URL)
    try {
      const graphqlData = await fetchInstagramGraphQL(shortcode);
      if (graphqlData) {
        const info = applyInstagramMediaInfo(graphqlData, metadata);
        if (!title) title = info.title;
        if (!description) description = info.description;
        videoUrl = info.videoUrl;
        metadata.author = graphqlData.owner || '';
        metadata.thumbnailUrl = graphqlData.thumbnailUrl || '';
        metadata.isVideo = graphqlData.isVideo;
        metadata.duration = graphqlData.duration;

        // If Supadata already got the transcript, return with the metadata
        if (transcript) {
          return { transcript, title, description, metadata };
        }

        if (await tryTranscribe('GraphQL')) {
          return { transcript, title, description, metadata };
        }
      }
    } catch (err) {
      console.warn('[Content Reference] Instagram GraphQL failed:', err);
    }

    // If Supadata got the transcript but GraphQL failed, still return
    if (transcript) {
      return { transcript, title, description, metadata };
    }

    // 2. Fallback: ?__a=1&__d=dis JSON API
    if (!transcript) {
      try {
        const jsonData = await fetchInstagramJsonApi(shortcode);
        if (jsonData) {
          const info = applyInstagramMediaInfo(jsonData, metadata);
          if (!title) title = info.title;
          if (!description) description = info.description;
          if (!videoUrl) videoUrl = info.videoUrl;
          if (!metadata.author) metadata.author = jsonData.owner || '';
          if (!metadata.thumbnailUrl) metadata.thumbnailUrl = jsonData.thumbnailUrl || '';
          if (await tryTranscribe('JSON API')) {
            return { transcript, title, description, metadata };
          }
        }
      } catch (err) {
        console.warn('[Content Reference] Instagram JSON API failed:', err);
      }
    }

    // 3. Fallback: embed page for video URL + caption
    if (!transcript) {
      try {
        for (const pathType of ['reel', 'p']) {
          const embedUrl = `https://www.instagram.com/${pathType}/${shortcode}/embed/`;
          const embedRes = await fetch(embedUrl, {
            headers: {
              'User-Agent':
                'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
            },
          });

          if (!embedRes.ok) continue;
          const embedHtml = await embedRes.text();

          // Extract video URL from embed page (multiple patterns)
          if (!videoUrl) {
            const videoPatterns = [
              /"video_url":"([^"]+)"/,
              /"contentUrl":"([^"]+)"/,
              /data-video-url="([^"]+)"/,
              /property="og:video" content="([^"]+)"/,
            ];
            for (const pattern of videoPatterns) {
              const match = embedHtml.match(pattern);
              if (match) {
                videoUrl = match[1]
                  .replace(/\\u0026/g, '&')
                  .replace(/\\\//g, '/');
                break;
              }
            }
          }

          if (videoUrl) {
            if (await tryTranscribe(`${pathType} embed`)) break;
          }

          // Extract caption from embed page
          if (!description) {
            const captionPatterns = [
              /"caption":"((?:[^"\\]|\\.)*)"/,
              /"text":"((?:[^"\\]|\\.)*)"/,
              /<div class="Caption"[^>]*>[\s\S]*?<span[^>]*>([\s\S]*?)<\/span>/,
            ];
            for (const pattern of captionPatterns) {
              const match = embedHtml.match(pattern);
              if (match) {
                description = match[1]
                  .replace(/\\n/g, '\n')
                  .replace(/\\"/g, '"')
                  .replace(/\\\\/g, '\\')
                  .replace(/<[^>]+>/g, '');
                if (!title) title = description.slice(0, 100);
                break;
              }
            }
          }
        }
      } catch (err) {
        console.warn('[Content Reference] Instagram embed scraping failed:', err);
      }
    }
  }

  // 4. Fallback: oEmbed for basic metadata (title, author)
  if (!title && !description) {
    try {
      const oembedRes = await fetch(
        `https://api.instagram.com/oembed?url=${encodeURIComponent(url)}`,
      );
      if (oembedRes.ok) {
        const ct = oembedRes.headers.get('content-type') || '';
        if (ct.includes('json')) {
          const oembed = await oembedRes.json();
          if (!title) title = oembed.title || '';
          if (!metadata.author) metadata.author = oembed.author_name || '';
          if (!metadata.thumbnailUrl)
            metadata.thumbnailUrl = oembed.thumbnail_url || '';
        }
      }
    } catch {
      // oEmbed no longer works reliably for Instagram
    }
  }

  if (transcript) {
    return { transcript, title, description, metadata };
  }

  // Transcript unavailable — do NOT masquerade the caption as the transcript
  // (user needs to know why it failed so they can act). Caption is still
  // available in the `description` field and as a separate `caption` field
  // so downstream nodes can opt in to using it.
  if (!metadata.transcriptionError) {
    metadata.transcriptionError = 'No video URL could be extracted from this Instagram post';
  }
  console.log(
    `[Content Reference] Instagram: transcript unavailable — ${metadata.transcriptionError}`,
  );
  return { transcript: '', title, description, caption: description, metadata };
}

// ---------------------------------------------------------------------------
// Web page
// ---------------------------------------------------------------------------

async function handleWebPage(url: string) {
  const metadata: Record<string, unknown> = { platform: 'web' };
  let title = '';
  let description = '';

  const response = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (compatible; Runady/1.0)',
    },
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch page: ${response.status}`);
  }

  const html = await response.text();

  // Extract title
  const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
  title = titleMatch ? titleMatch[1].trim() : '';

  // Extract meta description
  const descMatch = html.match(
    /<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i,
  );
  description = descMatch ? descMatch[1].trim() : '';

  // OG fallbacks
  const ogTitleMatch = html.match(
    /<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i,
  );
  if (ogTitleMatch && !title) title = ogTitleMatch[1].trim();

  const ogDescMatch = html.match(
    /<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)["']/i,
  );
  if (ogDescMatch && !description) description = ogDescMatch[1].trim();

  // Extract body text (strip scripts, styles, nav, footer, tags)
  const textContent = html
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<nav[^>]*>[\s\S]*?<\/nav>/gi, '')
    .replace(/<footer[^>]*>[\s\S]*?<\/footer>/gi, '')
    .replace(/<header[^>]*>[\s\S]*?<\/header>/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 15000);

  metadata.textLength = textContent.length;

  return {
    transcript: textContent,
    title,
    description,
    metadata,
  };
}

// ---------------------------------------------------------------------------
// YouTube: extract content from YouTube page (captions + description + title)
// ---------------------------------------------------------------------------

function extractYouTubeVideoId(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.hostname.includes('youtube.com')) {
      return parsed.searchParams.get('v');
    }
    if (parsed.hostname.includes('youtu.be')) {
      return parsed.pathname.slice(1).split('/')[0] || null;
    }
  } catch {
    // invalid URL
  }
  return null;
}

// ---------------------------------------------------------------------------
// Protobuf helpers for YouTube Innertube get_transcript API
// ---------------------------------------------------------------------------

/** Encodes a number as a protobuf varint (multi-byte for values > 127). */
function encodeVarint(value: number): number[] {
  const bytes: number[] = [];
  let v = value;
  while (v > 0x7f) {
    bytes.push((v & 0x7f) | 0x80);
    v >>>= 7;
  }
  bytes.push(v);
  return bytes;
}

/**
 * Builds the protobuf-encoded `params` for YouTube's get_transcript endpoint.
 *
 * Outer protobuf:
 *   field 1 (string) = videoId
 *   field 2 (string) = base64(innerMessage), URL-encoded
 *   field 3 (varint) = 1
 *   field 5 (string) = "engagement-panel-searchable-transcript-search-panel"
 *   field 6 (varint) = 1
 *   field 7 (varint) = 1
 *   field 8 (varint) = 1
 *
 * Inner protobuf:
 *   field 1 (string) = "asr" (auto-generated) or "" (manual)
 *   field 2 (string) = languageCode (e.g. "en")
 *   field 3 (string) = "" (empty)
 */
function buildTranscriptParams(videoId: string, lang: string = 'en'): string {
  const encoder = new TextEncoder();

  // Inner protobuf: language params
  const innerParts: number[] = [
    0x0a, 0x03, ...encoder.encode('asr'),                          // field 1 = "asr"
    0x12, ...encodeVarint(lang.length), ...encoder.encode(lang),    // field 2 = lang
    0x1a, 0x00,                                                     // field 3 = ""
  ];
  const innerB64 = Buffer.from(innerParts).toString('base64');
  const innerEncoded = encodeURIComponent(innerB64);

  // Outer protobuf
  const panelName = 'engagement-panel-searchable-transcript-search-panel';
  const videoIdBytes = encoder.encode(videoId);
  const innerEncodedBytes = encoder.encode(innerEncoded);
  const panelNameBytes = encoder.encode(panelName);

  const outerParts: number[] = [
    // Field 1 (string): videoId
    0x0a, ...encodeVarint(videoIdBytes.length), ...videoIdBytes,
    // Field 2 (string): base64+urlencoded inner message
    0x12, ...encodeVarint(innerEncodedBytes.length), ...innerEncodedBytes,
    // Field 3 (varint): 1
    0x18, 0x01,
    // Field 5 (string): panel name
    0x2a, ...encodeVarint(panelNameBytes.length), ...panelNameBytes,
    // Field 6 (varint): 1
    0x30, 0x01,
    // Field 7 (varint): 1
    0x38, 0x01,
    // Field 8 (varint): 1
    0x40, 0x01,
  ];

  return Buffer.from(outerParts).toString('base64');
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function extractTranscriptText(json: any): string {
  // WEB response format: actions[0].updateEngagementPanelAction...
  const webSegments =
    json?.actions?.[0]?.updateEngagementPanelAction?.content
      ?.transcriptRenderer?.content?.transcriptSearchPanelRenderer?.body
      ?.transcriptSegmentListRenderer?.initialSegments;

  // ANDROID response format: actions[0].elementsCommand...
  const androidSegments =
    json?.actions?.[0]?.elementsCommand?.transformEntityCommand?.arguments
      ?.transformTranscriptSegmentListArguments?.overwrite?.initialSegments;

  const segments = webSegments || androidSegments || [];
  const texts: string[] = [];

  for (const seg of segments) {
    const renderer = seg?.transcriptSegmentRenderer;
    if (!renderer) continue;

    // Format 1: WEB — snippet.runs[].text
    const webText =
      renderer?.snippet?.runs
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        ?.map((r: any) => r.text)
        ?.join('');
    if (webText) {
      texts.push(webText.trim());
      continue;
    }

    // Format 2: ANDROID (newer) — snippet.elementsAttributedString.content
    const elemText = renderer?.snippet?.elementsAttributedString?.content;
    if (typeof elemText === 'string' && elemText.trim()) {
      texts.push(elemText.trim());
      continue;
    }

    // Format 3: ANDROID (older) — snippet.simpleText
    const simpleText = renderer?.snippet?.simpleText;
    if (typeof simpleText === 'string' && simpleText.trim()) {
      texts.push(simpleText.trim());
      continue;
    }
  }

  return texts.join(' ').replace(/\s+/g, ' ').trim();
}

async function extractYouTubeContent(
  url: string,
  metadata: Record<string, unknown>,
): Promise<{ transcript: string; description: string; title: string }> {
  const empty = { transcript: '', description: '', title: '' };
  const videoId = extractYouTubeVideoId(url);
  if (!videoId) return empty;

  try {
    // 1. Fetch the YouTube page for metadata (description, title, visitorData)
    const pageRes = await fetch(`https://www.youtube.com/watch?v=${videoId}`, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept-Language': 'en-US,en;q=0.9',
      },
    });

    if (!pageRes.ok) return empty;

    const html = await pageRes.text();

    // Extract description (always available)
    let pageDescription = '';
    let pageTitle = '';
    const descMatch = html.match(/"shortDescription":"((?:[^"\\]|\\.)*)"/);
    if (descMatch) {
      pageDescription = descMatch[1]
        .replace(/\\n/g, '\n')
        .replace(/\\"/g, '"')
        .replace(/\\\\/g, '\\');
    }
    const titleMatch = html.match(/"title":"((?:[^"\\]|\\.)*)"/);
    if (titleMatch) {
      pageTitle = titleMatch[1].replace(/\\"/g, '"').replace(/\\\\/g, '\\');
    }

    // Extract visitorData for API auth
    const visitorMatch = html.match(/"visitorData":"([^"]+)"/);
    const visitorData = visitorMatch?.[1] || '';

    // 2. Attempt transcript via Innertube get_transcript API (ANDROID client)
    let transcript = '';
    try {
      const params = buildTranscriptParams(videoId, 'en');
      const ANDROID_VERSION = '19.29.37';

      const transcriptRes = await fetch(
        'https://www.youtube.com/youtubei/v1/get_transcript?prettyPrint=false',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'User-Agent': `com.google.android.youtube/${ANDROID_VERSION} (Linux; U; Android 11) gzip`,
            'Origin': 'https://www.youtube.com',
          },
          body: JSON.stringify({
            context: {
              client: {
                hl: 'en',
                gl: 'US',
                clientName: 'ANDROID',
                clientVersion: ANDROID_VERSION,
                androidSdkVersion: 30,
                ...(visitorData ? { visitorData } : {}),
              },
            },
            params,
          }),
        },
      );

      if (transcriptRes.ok) {
        const transcriptJson = await transcriptRes.json();
        transcript = extractTranscriptText(transcriptJson);
        if (transcript) {
          metadata.captionSource = 'innertube-android';
          metadata.words = transcript.split(/\s+/).length;
          console.log(
            `[Content Reference] Extracted ${metadata.words} words via Innertube get_transcript (ANDROID)`,
          );
        }
      } else {
        console.log(`[Content Reference] Innertube ANDROID returned ${transcriptRes.status}`);
      }
    } catch (err) {
      console.warn('[Content Reference] Innertube ANDROID transcript failed:', err);
    }

    // 3. Fallback: try WEB client if ANDROID didn't work
    if (!transcript) {
      try {
        const params = buildTranscriptParams(videoId, 'en');
        const clientVersion = html.match(/"clientVersion":"([^"]+)"/)?.[1] || '2.20240101.00.00';

        const transcriptRes = await fetch(
          'https://www.youtube.com/youtubei/v1/get_transcript?prettyPrint=false',
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
              'Origin': 'https://www.youtube.com',
              'Referer': `https://www.youtube.com/watch?v=${videoId}`,
            },
            body: JSON.stringify({
              context: {
                client: {
                  hl: 'en',
                  gl: 'US',
                  clientName: 'WEB',
                  clientVersion,
                  ...(visitorData ? { visitorData } : {}),
                },
              },
              params,
            }),
          },
        );

        if (transcriptRes.ok) {
          const transcriptJson = await transcriptRes.json();
          transcript = extractTranscriptText(transcriptJson);
          if (transcript) {
            metadata.captionSource = 'innertube-web';
            metadata.words = transcript.split(/\s+/).length;
            console.log(
              `[Content Reference] Extracted ${metadata.words} words via Innertube get_transcript (WEB)`,
            );
          }
        } else {
          console.log(`[Content Reference] Innertube WEB returned ${transcriptRes.status}`);
        }
      } catch (err) {
        console.warn('[Content Reference] Innertube WEB transcript failed:', err);
      }
    }

    // 4. Fallback: try timedtext caption URL from player response
    if (!transcript) {
      try {
        const startMarker = 'var ytInitialPlayerResponse = ';
        const altMarker = 'ytInitialPlayerResponse = ';
        let jsonStart = html.indexOf(startMarker);
        let markerOffset = startMarker.length;
        if (jsonStart === -1) {
          jsonStart = html.indexOf(altMarker);
          markerOffset = altMarker.length;
        }

        if (jsonStart !== -1) {
          const jsonStartPos = jsonStart + markerOffset;
          let braceCount = 0;
          let jsonEnd = jsonStartPos;
          for (let i = jsonStartPos; i < html.length && i < jsonStartPos + 500000; i++) {
            if (html[i] === '{') braceCount++;
            else if (html[i] === '}') braceCount--;
            if (braceCount === 0 && i > jsonStartPos) {
              jsonEnd = i + 1;
              break;
            }
          }

          const jsonStr = html.slice(jsonStartPos, jsonEnd);
          if (jsonStr) {
            const playerResponse = JSON.parse(jsonStr);
            const captionTracks =
              playerResponse?.captions?.playerCaptionsTracklistRenderer?.captionTracks;

            if (Array.isArray(captionTracks) && captionTracks.length > 0) {
              const englishTrack = captionTracks.find(
                (t: { languageCode?: string }) => t.languageCode === 'en',
              );
              const autoTrack = captionTracks.find(
                (t: { kind?: string }) => t.kind === 'asr',
              );
              const track = englishTrack || autoTrack || captionTracks[0];
              const captionUrl = track?.baseUrl;

              if (captionUrl) {
                const captionRes = await fetch(captionUrl, {
                  headers: {
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                  },
                });

                if (captionRes.ok) {
                  const captionXml = await captionRes.text();
                  const textSegments: string[] = [];
                  const segmentRegex = /<text[^>]*>([\s\S]*?)<\/text>/g;
                  let match;
                  while ((match = segmentRegex.exec(captionXml)) !== null) {
                    const text = match[1]
                      .replace(/&amp;/g, '&')
                      .replace(/&lt;/g, '<')
                      .replace(/&gt;/g, '>')
                      .replace(/&quot;/g, '"')
                      .replace(/&#39;/g, "'")
                      .replace(/\n/g, ' ')
                      .trim();
                    if (text) textSegments.push(text);
                  }
                  transcript = textSegments.join(' ').trim();
                  if (transcript) {
                    metadata.captionSource = track.kind === 'asr' ? 'auto-generated' : 'manual';
                    metadata.captionLanguage = track.languageCode || 'en';
                    metadata.words = transcript.split(/\s+/).length;
                    console.log(
                      `[Content Reference] Extracted ${metadata.words} words from timedtext captions (${metadata.captionSource})`,
                    );
                  }
                }
              }
            }
          }
        }
      } catch (err) {
        console.warn('[Content Reference] Timedtext caption fallback failed:', err);
      }
    }

    return { transcript, description: pageDescription, title: pageTitle };
  } catch (err) {
    console.warn('[Content Reference] YouTube content extraction failed:', err);
    return empty;
  }
}

// ---------------------------------------------------------------------------
// Shared: transcribe video URL via existing Whisper endpoint
// ---------------------------------------------------------------------------

async function transcribeVideoUrl(
  videoUrl: string,
  metadata: Record<string, unknown>,
): Promise<string> {
  try {
    const res = await fetch(`${getBaseUrl()}/api/transcribe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ videoUrl }),
    });

    if (res.ok) {
      const data = await res.json();
      metadata.duration = data.duration;
      metadata.language = data.language;
      metadata.words = data.words;
      return data.text || '';
    }
  } catch (err) {
    console.warn('[Content Reference] Transcription failed:', err);
  }
  return '';
}

// ---------------------------------------------------------------------------
// Shared: transcribe a direct video CDN URL via Whisper (bypasses /api/transcribe)
// Used when we already have the direct .mp4 URL (e.g. from Instagram GraphQL)
// ---------------------------------------------------------------------------

async function transcribeDirectVideoUrl(
  directUrl: string,
  metadata: Record<string, unknown>,
  openaiApiKey?: string,
): Promise<string> {
  if (!openaiApiKey) {
    metadata.transcriptionError = 'OpenAI API key missing — add it in Settings → API Keys';
    return '';
  }

  try {
    // Download the video file
    console.log('[Content Reference] Downloading video for Whisper:', directUrl.slice(0, 80) + '...');
    const videoRes = await fetch(directUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; Runady/1.0)',
      },
    });

    if (!videoRes.ok) {
      const reason = `Video download failed: ${videoRes.status} ${videoRes.statusText || ''}`.trim();
      console.warn(`[Content Reference] ${reason}`);
      metadata.transcriptionError = reason;
      return '';
    }

    const videoBlob = await videoRes.blob();
    const sizeMB = videoBlob.size / 1024 / 1024;
    console.log(`[Content Reference] Downloaded video: ${sizeMB.toFixed(1)}MB`);
    metadata.videoSizeMB = Number(sizeMB.toFixed(1));

    // Whisper has a 25MB file size limit
    if (videoBlob.size > 25 * 1024 * 1024) {
      const reason = `Video too large for Whisper (${sizeMB.toFixed(1)} MB > 25 MB cap)`;
      console.warn(`[Content Reference] ${reason}`);
      metadata.transcriptionError = reason;
      return '';
    }

    // Determine file extension
    const contentType = videoRes.headers.get('content-type') || 'video/mp4';
    const ext = contentType.includes('webm') ? 'webm' : contentType.includes('quicktime') ? 'mov' : 'mp4';

    // Send to Whisper API directly
    const formData = new FormData();
    formData.append(
      'file',
      new File([videoBlob], `video.${ext}`, { type: contentType.split(';')[0] }),
    );
    formData.append('model', 'whisper-1');
    formData.append('response_format', 'verbose_json');

    const whisperRes = await fetch('https://api.openai.com/v1/audio/transcriptions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${openaiApiKey}`,
      },
      body: formData,
    });

    if (!whisperRes.ok) {
      const errBody = await whisperRes.json().catch(() => ({}));
      const errMsg = errBody?.error?.message || `Whisper HTTP ${whisperRes.status}`;
      console.warn('[Content Reference] Whisper error:', errMsg);
      metadata.transcriptionError = `Whisper: ${errMsg}`;
      return '';
    }

    const result = await whisperRes.json();
    metadata.duration = result.duration;
    metadata.language = result.language;
    metadata.words = result.text?.split(/\s+/).length || 0;
    metadata.transcriptionSource = 'whisper';
    delete metadata.transcriptionError;
    return result.text || '';
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    console.warn('[Content Reference] Direct video transcription failed:', reason);
    metadata.transcriptionError = `Download/transcribe failed: ${reason}`;
    return '';
  }
}

// ---------------------------------------------------------------------------
// Optional: summarize directly via OpenAI SDK (avoids server-to-server auth issues)
// ---------------------------------------------------------------------------

async function summarizeText(text: string, openaiApiKey?: string): Promise<string> {
  try {
    if (!openaiApiKey) return '';

    const openai = new OpenAI({ apiKey: openaiApiKey });
    const completion = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      max_tokens: 1024,
      messages: [
        { role: 'system', content: 'You are a content analyst. Provide concise, actionable summaries.' },
        { role: 'user', content: `Summarize the following content in 3-5 bullet points. Focus on key themes, messages, and actionable insights:\n\n${text.slice(0, 8000)}` },
      ],
    });

    return completion.choices[0]?.message?.content || '';
  } catch {
    // Summarization is optional, don't fail the whole node
  }
  return '';
}

export const POST = protectedApi(handlePost as any, 'default');
