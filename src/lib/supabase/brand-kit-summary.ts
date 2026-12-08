import type { SupabaseClient } from '@supabase/supabase-js';

// Compact, agent-facing brand kit summary injected into the canvas agent
// system prompt so generated copy/scripts match the brand. Returns null when
// no brand kit is configured (so the prompt section is simply omitted).

export async function getBrandKitSummary(
  supabase: SupabaseClient,
  workspaceId: string,
): Promise<string | null> {
  try {
    const { data: kits } = await supabase
      .from('brand_kits')
      .select(
        'name, business_name, business_description, target_audience, unique_value_proposition, tone_of_voice, taglines, ctas, brand_names, negative_audience_tones',
      )
      .eq('workspace_id', workspaceId)
      .order('is_default', { ascending: false })
      .limit(1);

    const kit = kits?.[0];
    if (!kit) return null;

    const lines: string[] = [];
    const brand = kit.business_name || kit.name;
    if (brand) lines.push(`- **Brand:** ${brand}`);
    if (kit.business_description) lines.push(`- **What it does:** ${kit.business_description}`);
    if (kit.target_audience) lines.push(`- **Audience:** ${kit.target_audience}`);
    if (kit.unique_value_proposition) lines.push(`- **USP:** ${kit.unique_value_proposition}`);
    if (kit.tone_of_voice) lines.push(`- **Tone of voice:** ${kit.tone_of_voice}`);
    const arr = (v: unknown) => (Array.isArray(v) ? (v as string[]).filter(Boolean) : []);
    const taglines = arr(kit.taglines);
    if (taglines.length) lines.push(`- **Approved taglines:** ${taglines.slice(0, 5).join(' · ')}`);
    const ctas = arr(kit.ctas);
    if (ctas.length) lines.push(`- **Approved CTAs:** ${ctas.slice(0, 5).join(' · ')}`);
    const dos = arr(kit.brand_names);
    if (dos.length) lines.push(`- **Use this vocabulary:** ${dos.slice(0, 8).join(', ')}`);
    const donts = arr(kit.negative_audience_tones);
    if (donts.length) lines.push(`- **Avoid:** ${donts.slice(0, 8).join(', ')}`);

    // Products (brief)
    const { data: products } = await supabase
      .from('workspace_products')
      .select('name, description')
      .eq('workspace_id', workspaceId)
      .limit(5);
    if (products && products.length) {
      lines.push(
        `- **Products:** ${products
          .map((p) => (p.description ? `${p.name} (${p.description})` : p.name))
          .join('; ')}`,
      );
    }

    if (lines.length === 0) return null;
    return lines.join('\n');
  } catch {
    return null;
  }
}

// Compact list of the workspace's reusable operators, injected into the canvas
// agent prompt so it can apply them to LLM nodes. Returns null when none exist.
export async function getOperatorsSummary(
  supabase: SupabaseClient,
  workspaceId: string,
): Promise<string | null> {
  try {
    const { data } = await supabase
      .from('workspace_operators')
      .select('name, description, model, output_format')
      .eq('workspace_id', workspaceId)
      .limit(20);
    if (!data || data.length === 0) return null;
    return data
      .map((o) => `- **${o.name}**${o.description ? ` — ${o.description}` : ''} (${o.model}, ${o.output_format})`)
      .join('\n');
  } catch {
    return null;
  }
}
