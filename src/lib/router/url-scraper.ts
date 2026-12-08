/**
 * Router pre-plan URL scraper (Phase 3).
 *
 * Extracts any URL from the brief, fetches the page, trims to ~10k chars,
 * and asks Claude Haiku 4.5 to produce structured brand research. Caches
 * by URL hash in `brand_research_cache` (30-day TTL) so repeats cost ~$0.
 *
 * Haiku 4.5 is plenty smart for structured extraction from HTML — no reason
 * to burn Sonnet/Opus tokens here. All failures are swallowed so the Router
 * still plans even if the scrape dies.
 */

import crypto from 'crypto';
import type Anthropic from '@anthropic-ai/sdk';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { BrandResearchForRouter } from './system-prompt';

const URL_REGEX = /https?:\/\/[^\s<>"')]+/gi;
const FETCH_TIMEOUT_MS = 8_000;
const EXTRACT_TIMEOUT_MS = 30_000;
const MAX_HTML_CHARS = 10_000;
const HAIKU_MODEL = 'claude-haiku-4-5';

export function extractUrls(brief: string): string[] {
  const matches = brief.match(URL_REGEX) ?? [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of matches) {
    const clean = raw.replace(/[),.;!?]+$/g, '');
    try {
      const u = new URL(clean);
      if ((u.protocol === 'http:' || u.protocol === 'https:') && !seen.has(u.toString())) {
        seen.add(u.toString());
        out.push(u.toString());
      }
    } catch {
      // malformed url — skip
    }
  }
  return out;
}

function normalizeUrl(raw: string): string {
  try {
    const u = new URL(raw);
    u.hash = '';
    for (const k of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'fbclid', 'gclid', 'mc_cid', 'mc_eid', 'ref']) {
      u.searchParams.delete(k);
    }
    u.hostname = u.hostname.toLowerCase();
    let s = u.toString();
    if (s.endsWith('/')) s = s.slice(0, -1);
    return s;
  } catch {
    return raw;
  }
}

export function hashUrl(url: string): string {
  return crypto.createHash('sha256').update(normalizeUrl(url)).digest('hex').slice(0, 32);
}

async function fetchAndTrim(url: string): Promise<{ title: string; content: string } | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; RunadyRouterBot/1.0)',
        Accept: 'text/html,application/xhtml+xml,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
      },
      redirect: 'follow',
    });
    if (!res.ok) return null;
    const ct = res.headers.get('content-type') ?? '';
    if (!ct.includes('html') && !ct.includes('text')) return null;

    const html = await res.text();

    const cleaned = html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
      .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
      .replace(/<nav[\s\S]*?<\/nav>/gi, ' ')
      .replace(/<footer[\s\S]*?<\/footer>/gi, ' ')
      .replace(/<header[\s\S]*?<\/header>/gi, ' ')
      .replace(/<!--[\s\S]*?-->/g, ' ');

    const titleMatch = cleaned.match(/<title[^>]*>([^<]+)<\/title>/i);
    const title = titleMatch ? titleMatch[1].trim().slice(0, 200) : '';

    const text = cleaned
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#\d+;/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    return { title, content: text.slice(0, MAX_HTML_CHARS) };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function extractResearchWithHaiku(
  anthropic: Anthropic,
  url: string,
  title: string,
  content: string,
): Promise<BrandResearchForRouter | null> {
  const system = `You are a marketing research assistant. Given a product landing page, extract structured research a UGC scriptwriter can use.

Output JSON ONLY (no markdown, no prose) with this exact shape:
{
  "raw_text": "2-4 sentence plain-language product summary",
  "pain_points": ["…","…"],
  "desires": ["…","…"],
  "objections": ["price","does it work for me?","…"],
  "golden_nuggets": ["verbatim phrase from the page (benefit claim, testimonial snippet, guarantee, ingredient callout)"],
  "language_notes": "how the brand sounds — tone, vocabulary, register"
}

Rules:
- Keep each array 3-8 items.
- golden_nuggets should be copied verbatim from the page whenever possible.
- pain_points = the problem the product claims to solve (inferred from benefit claims).
- objections = buyer hesitations a script should preempt.
- If a field isn't supportable from the page, return an empty array or short string.`;

  const user = `URL: ${url}
Title: ${title || '(no title)'}

PAGE CONTENT (trimmed):
${content}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), EXTRACT_TIMEOUT_MS);
  try {
    const res = await anthropic.messages.create(
      {
        model: HAIKU_MODEL,
        max_tokens: 1200,
        system,
        messages: [{ role: 'user', content: user }],
      },
      { signal: controller.signal },
    );
    const first = res.content[0];
    if (!first || first.type !== 'text') return null;
    const s = first.text.indexOf('{');
    const e = first.text.lastIndexOf('}');
    if (s === -1 || e === -1 || e < s) return null;
    let parsed: unknown;
    try {
      parsed = JSON.parse(first.text.slice(s, e + 1));
    } catch {
      return null;
    }
    if (typeof parsed !== 'object' || parsed === null) return null;
    const p = parsed as Record<string, unknown>;

    const strArr = (v: unknown, max: number, itemCap: number): string[] | undefined => {
      if (!Array.isArray(v)) return undefined;
      const out = v
        .filter((x): x is string | number => typeof x === 'string' || typeof x === 'number')
        .map((x) => String(x).trim().slice(0, itemCap))
        .filter((x) => x.length > 0)
        .slice(0, max);
      return out.length > 0 ? out : undefined;
    };
    const str = (v: unknown, cap: number): string | undefined => {
      if (typeof v !== 'string') return undefined;
      const t = v.trim();
      return t.length > 0 ? t.slice(0, cap) : undefined;
    };

    const research: BrandResearchForRouter = {
      raw_text: str(p.raw_text, 3000),
      pain_points: strArr(p.pain_points, 15, 240),
      desires: strArr(p.desires, 15, 240),
      objections: strArr(p.objections, 15, 240),
      golden_nuggets: strArr(p.golden_nuggets, 15, 300),
      language_notes: str(p.language_notes, 1500),
    };

    // Must have SOMETHING useful, else treat as failure
    const has =
      research.raw_text ||
      (research.pain_points && research.pain_points.length > 0) ||
      (research.desires && research.desires.length > 0) ||
      (research.golden_nuggets && research.golden_nuggets.length > 0);
    return has ? research : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export interface ScrapedResearch {
  research: BrandResearchForRouter;
  sourceUrl: string;
  cached: boolean;
}

export async function getCachedOrScrape(
  serviceSupabase: SupabaseClient,
  anthropic: Anthropic,
  url: string,
): Promise<ScrapedResearch | null> {
  const normalized = normalizeUrl(url);
  const hash = hashUrl(url);

  try {
    const { data } = await serviceSupabase
      .from('brand_research_cache')
      .select('research, expires_at')
      .eq('url_hash', hash)
      .gt('expires_at', new Date().toISOString())
      .maybeSingle();
    if (data?.research && typeof data.research === 'object') {
      return {
        research: data.research as BrandResearchForRouter,
        sourceUrl: normalized,
        cached: true,
      };
    }
  } catch {
    // cache lookup failure — fall through to scrape
  }

  const fetched = await fetchAndTrim(url);
  if (!fetched || !fetched.content || fetched.content.length < 200) return null;

  const research = await extractResearchWithHaiku(anthropic, url, fetched.title, fetched.content);
  if (!research) return null;

  try {
    await serviceSupabase.from('brand_research_cache').upsert({
      url_hash: hash,
      url: normalized,
      research,
      model_used: HAIKU_MODEL,
    });
  } catch {
    // cache write failure is non-fatal — we still return the fresh scrape
  }

  return { research, sourceUrl: normalized, cached: false };
}
