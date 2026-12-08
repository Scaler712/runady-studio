import { z } from 'zod';
import { promises as fs } from 'fs';
import path from 'path';
import type { ToolContext, ToolResult } from '../../types';
import { ok, err } from '../../types';

// Serves the same guide the in-canvas agent uses (skill.md plus a node
// catalog generated from code) so MCP clients can build Runady workflows.

const SKILL_ROOT = path.join(process.cwd(), 'src/lib/agent-chat/skills');

interface SkillDoc {
  slug: string;
  title: string;
  content: string;
}

let cachedDocs: SkillDoc[] | null = null;

async function loadDocs(): Promise<SkillDoc[]> {
  if (cachedDocs) return cachedDocs;
  const docs: SkillDoc[] = [];
  const skill = await fs.readFile(path.join(SKILL_ROOT, 'skill.md'), 'utf8');
  docs.push({ slug: 'runady-producer', title: 'Runady Producer Guide (agent operating process)', content: skill });
  const { renderNodeCatalog } = await import('../../../lib/agent-chat/system-prompt');
  docs.push({ slug: 'node-catalog', title: 'Node Catalog (node types and input handles)', content: renderNodeCatalog() });
  cachedDocs = docs;
  return docs;
}

export const searchSkillsSchema = z.object({
  query: z
    .string()
    .optional()
    .describe(
      'Keywords to search for, e.g. "wiring edges", "video prompting", "character consistency", "save template". Omit to list all available skills.',
    ),
});

export const searchSkillsDescription =
  'Search the Runady skills library: agent-facing docs on how to build workflows (process, node types and input handles, character consistency). Call this BEFORE create_workflow if you are unsure about node shapes, edge handles, or model configs. Free — no credits charged.';

export async function searchSkillsHandler(
  args: z.infer<typeof searchSkillsSchema>,
  _ctx: ToolContext,
): Promise<ToolResult> {
  try {
    const docs = await loadDocs();
    const q = args.query?.trim().toLowerCase();

    if (!q) {
      return ok({
        skills: docs.map((d) => ({ slug: d.slug, title: d.title, chars: d.content.length })),
        note: 'Call search_skills with a query (or a slug) to get full skill content.',
      });
    }

    const terms = q.split(/\s+/).filter(Boolean);
    const scored = docs
      .map((d) => {
        const title = d.title.toLowerCase();
        const slug = d.slug.toLowerCase();
        const body = d.content.toLowerCase();
        let score = 0;
        for (const t of terms) {
          if (slug === t || slug.includes(t)) score += 6;
          if (title.includes(t)) score += 4;
          // Heading hits weigh more than body hits
          const headingHits = (d.content.match(new RegExp(`^#{1,3}.*${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}.*$`, 'gim')) || []).length;
          score += Math.min(headingHits, 3) * 2;
          const bodyHits = body.split(t).length - 1;
          score += Math.min(bodyHits, 5);
        }
        return { d, score };
      })
      .filter((r) => r.score > 0)
      .sort((a, b) => b.score - a.score);

    if (scored.length === 0) {
      return ok({
        matches: [],
        available: docs.map((d) => ({ slug: d.slug, title: d.title })),
        note: `No skill matched "${args.query}". Proceed with your built-in knowledge, or fetch one of the available skills by slug.`,
      });
    }

    // Return up to 2 full documents; list the rest as pointers
    const full = scored.slice(0, 2).map((r) => ({ slug: r.d.slug, title: r.d.title, content: r.d.content }));
    const more = scored.slice(2).map((r) => ({ slug: r.d.slug, title: r.d.title }));
    return ok({ matches: full, more });
  } catch (e) {
    return err(e instanceof Error ? e.message : 'Failed to search skills');
  }
}
