/**
 * Router pre-plan orchestrator (Phase 3).
 *
 * Sits between the HTTP handler and `buildRouterSystemPrompt`. Runs any
 * cheap enrichments that should happen BEFORE the Router LLM plans:
 *
 *   1. URL scraping + Haiku research extraction (cached by URL hash)
 *   2. Image-role classification (character / product / style)
 *
 * Both pass a ~$0.001–$0.008 Haiku call per miss; hits are free. Results go
 * into the Router's context so the system prompt can reference them.
 *
 * Cost killers:
 *   - Skip URL scraping entirely when Brand Kit research exists (user already
 *     gave us the source of truth).
 *   - Skip image classification when no image URL.
 *   - Run URL + image work in parallel.
 */

import Anthropic from '@anthropic-ai/sdk';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { extractUrls, getCachedOrScrape, type ScrapedResearch } from './url-scraper';
import { classifyImageRole, type ImageRole } from './image-role';

export interface PrePlanEnrichment {
  scrapedResearch?: ScrapedResearch;
  imageRole?: ImageRole;
  urlDetected?: string;
  skippedScrape?: 'brand_kit_present' | 'no_url' | 'scrape_failed';
}

interface RunPrePlanArgs {
  brief: string;
  imageUrl?: string;
  hasBrandKitResearch: boolean;
  anthropicApiKey: string;
}

function getServiceSupabase(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false } });
}

export async function runPrePlan(args: RunPrePlanArgs): Promise<PrePlanEnrichment> {
  const { brief, imageUrl, hasBrandKitResearch, anthropicApiKey } = args;
  const out: PrePlanEnrichment = {};

  const anthropic = new Anthropic({ apiKey: anthropicApiKey });
  const serviceSupabase = getServiceSupabase();

  const urls = extractUrls(brief);
  const shouldScrape = urls.length > 0 && !hasBrandKitResearch && !!serviceSupabase;

  const scrapePromise: Promise<ScrapedResearch | null> = (async () => {
    if (!shouldScrape) return null;
    try {
      return await getCachedOrScrape(serviceSupabase!, anthropic, urls[0]);
    } catch {
      return null;
    }
  })();

  const imagePromise: Promise<ImageRole | null> = (async () => {
    if (!imageUrl) return null;
    try {
      return await classifyImageRole(anthropic, imageUrl, brief);
    } catch {
      return null;
    }
  })();

  const [scrape, imageRole] = await Promise.all([scrapePromise, imagePromise]);

  if (urls.length > 0) out.urlDetected = urls[0];
  if (scrape) {
    out.scrapedResearch = scrape;
  } else if (urls.length === 0) {
    out.skippedScrape = 'no_url';
  } else if (hasBrandKitResearch) {
    out.skippedScrape = 'brand_kit_present';
  } else {
    out.skippedScrape = 'scrape_failed';
  }

  if (imageRole) out.imageRole = imageRole;

  return out;
}
