/**
 * Router context — gathers everything the Router LLM needs to plan:
 * node catalog, skill list, user's character library, brand research.
 *
 * Runs server-side per request. Keep it fast (<200ms) — this is on every
 * Router call's critical path.
 */

import { NODE_CATALOG } from '@/lib/workflows/constants';
import { listSkills } from '@/lib/workflows/skills';
import type { RouterContext, BrandResearchForRouter } from './system-prompt';
import type { SupabaseClient } from '@supabase/supabase-js';

export async function gatherRouterContext(
  supabase?: SupabaseClient,
  workspaceId?: string,
): Promise<RouterContext> {
  const ctx: RouterContext = {
    catalog: NODE_CATALOG,
    skills: listSkills(),
  };

  if (!supabase || !workspaceId) return ctx;

  // Characters — gracefully handle missing table (pre-Phase-6)
  try {
    const { data, error } = await supabase
      .from('characters')
      .select('id, name, niche, prompt_seed')
      .eq('workspace_id', workspaceId)
      .limit(50);
    if (!error && data) {
      ctx.characters = data.map((c: { id: string; name: string; niche?: string; prompt_seed?: string }) => ({
        id: c.id,
        name: c.name,
        niche: c.niche,
        descriptor: c.prompt_seed?.slice(0, 200),
      }));
    }
  } catch {
    // Table doesn't exist yet — silently skip
  }

  // Brand Research — JSONB column on teams. Graceful on pre-migration DBs.
  try {
    const { data, error } = await supabase
      .from('teams')
      .select('brand_research')
      .eq('id', workspaceId)
      .single();
    if (!error && data?.brand_research && typeof data.brand_research === 'object') {
      const br = data.brand_research as BrandResearchForRouter;
      // Only attach if there's actual content (skip empty {})
      const hasContent =
        (br.raw_text && br.raw_text.trim().length > 0) ||
        (br.pain_points && br.pain_points.length > 0) ||
        (br.desires && br.desires.length > 0) ||
        (br.objections && br.objections.length > 0) ||
        (br.golden_nuggets && br.golden_nuggets.length > 0) ||
        (br.language_notes && br.language_notes.trim().length > 0) ||
        (br.voice_samples && br.voice_samples.length > 0);
      if (hasContent) ctx.brandResearch = br;
    }
  } catch {
    // Column doesn't exist yet — silently skip
  }

  return ctx;
}
