#!/usr/bin/env node
/**
 * Knowledge ingestion pipeline.
 *
 * Reads markdown guides from knowledge-inbox/*.md, uses Claude Opus 4.6 to
 * parse each into a Runady Skill (TypeScript module), and writes to
 * src/lib/workflows/skills/<slug>-generated.ts.
 *
 * Usage:
 *   # Dry-run (show what would change without writing):
 *   npx tsx scripts/ingest-knowledge.ts --dry-run
 *
 *   # Actually write:
 *   npx tsx scripts/ingest-knowledge.ts
 *
 *   # Ingest a single file:
 *   npx tsx scripts/ingest-knowledge.ts knowledge-inbox/seedance-guide.md
 *
 * Requires ANTHROPIC_API_KEY in env.
 */

/* eslint-disable @typescript-eslint/no-require-imports */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import Anthropic from '@anthropic-ai/sdk';

const INBOX_DIR = path.resolve(__dirname, '..', 'knowledge-inbox');
const SKILLS_DIR = path.resolve(__dirname, '..', 'src/lib/workflows/skills');
const MANIFEST_PATH = path.join(SKILLS_DIR, '.ingest-manifest.json');
const CONFLICTS_PATH = path.resolve(__dirname, '..', 'knowledge-conflicts.md');

const MODEL = 'claude-opus-4-6';
const MODEL_FALLBACK = 'claude-sonnet-4-6';

interface ManifestEntry {
  source: string;
  sourceHash: string;
  compiledAt: string;
  skillId: string;
  model: string;
}
type Manifest = Record<string, ManifestEntry>;

const EXTRACTOR_PROMPT = `You are converting a creative-guide markdown document into a Runady Skill.

A Skill is a TypeScript module that looks like this:

\`\`\`typescript
import type { Skill } from './types';

export const mySkill: Skill = {
  frontmatter: {
    id: 'skill-slug-here',
    name: 'Human-Readable Name',
    description: 'One-line description (shown in dropdowns)',
    version: '1.0.0',
    author: 'Original author name (if mentioned in guide)',
    source_url: 'URL if mentioned',
    last_updated: '2026-04-15',
    applies_to: {
      models: ['model-id', ...],
      content_types: ['ad' | 'ugc' | 'influencer' | 'cinematic' | 'multi_shot' | 'product' | 'lifestyle' | 'testimonial' | 'any'],
      stages: ['prompt_construction' | 'content_strategy' | 'post_production' | 'multi_stage'],
    },
    tags: ['video', 'seedance', ...],
  },
  systemPrompt: \`
<The FULL markdown body rewritten as a first-person system prompt that instructs
Claude/GPT how to produce output following this guide's rules. Must be dense,
cover all the rules/anchors/dictionaries/syntax the guide teaches, and end with
clear output rules.>
\`,
};
\`\`\`

Your task:
1. Read the input guide.
2. Extract a Skill matching the structure above.
3. The systemPrompt MUST capture all the guide's rules, dictionaries, templates,
   and anti-patterns — a model using this prompt should be able to produce output
   identical in quality to someone who memorized the guide.
4. Infer applies_to.models from context (e.g. a Seedance guide applies to
   seedance-2 models; a Kling guide applies to kling-*).
5. Infer content_types and stages from context.
6. The id must be URL-safe slug form.

Output ONLY valid JSON with this shape:

{
  "frontmatter": {
    "id": "...",
    "name": "...",
    "description": "...",
    "version": "1.0.0",
    "author": "...",
    "source_url": "...",
    "last_updated": "2026-04-15",
    "applies_to": { "models": [...], "content_types": [...], "stages": [...] },
    "tags": [...]
  },
  "systemPrompt": "<full system prompt body as a string>"
}

No prose. No markdown fences. Just the JSON.`;

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const singleFile = args.find((a) => !a.startsWith('--'));

  if (!fs.existsSync(INBOX_DIR)) {
    fs.mkdirSync(INBOX_DIR, { recursive: true });
    console.log(`Created ${INBOX_DIR} — drop .md guides here and rerun.`);
    return;
  }

  const files = singleFile
    ? [path.resolve(singleFile)]
    : fs
        .readdirSync(INBOX_DIR)
        .filter((f) => f.endsWith('.md'))
        .map((f) => path.join(INBOX_DIR, f));

  if (files.length === 0) {
    console.log('No guides found in knowledge-inbox/. Drop .md files there and rerun.');
    return;
  }

  console.log(`Found ${files.length} guide(s) to ingest${dryRun ? ' (dry-run)' : ''}...`);

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error('ANTHROPIC_API_KEY required');

  const client = new Anthropic({ apiKey });
  const manifest: Manifest = readManifest();
  const conflicts: string[] = [];

  for (const filepath of files) {
    const relPath = path.relative(path.resolve(__dirname, '..'), filepath);
    const content = fs.readFileSync(filepath, 'utf8');
    const hash = crypto.createHash('sha256').update(content).digest('hex').slice(0, 16);

    if (manifest[relPath] && manifest[relPath].sourceHash === hash) {
      console.log(`  ⊙ ${path.basename(filepath)} — unchanged, skipping`);
      continue;
    }

    process.stdout.write(`  → ${path.basename(filepath)} ... `);
    try {
      const parsed = await extractSkill(client, content);

      // Write TypeScript file
      const slug = parsed.frontmatter.id;
      const tsPath = path.join(SKILLS_DIR, `${slug}-generated.ts`);

      const ts = buildSkillModule(slug, parsed);

      // Detect conflicts with hand-written skills
      const handPath = path.join(SKILLS_DIR, `${slug}.ts`);
      if (fs.existsSync(handPath)) {
        conflicts.push(
          `- **${slug}**: hand-written \`${path.relative(process.cwd(), handPath)}\` — generated version at ${path.relative(process.cwd(), tsPath)} will be loaded separately (id suffixed automatically). Resolve if intentional duplicate.`,
        );
        parsed.frontmatter.id = `${slug}-generated`;
      }

      if (dryRun) {
        console.log(`OK (dry-run — would write ${tsPath})`);
      } else {
        fs.writeFileSync(tsPath, ts, 'utf8');
        manifest[relPath] = {
          source: relPath,
          sourceHash: hash,
          compiledAt: new Date().toISOString(),
          skillId: parsed.frontmatter.id,
          model: MODEL,
        };
        console.log(`OK → ${path.relative(process.cwd(), tsPath)}`);
      }
    } catch (err) {
      console.log(`FAILED: ${err instanceof Error ? err.message : err}`);
    }
  }

  if (!dryRun) {
    writeManifest(manifest);
    if (conflicts.length > 0) {
      const body =
        `# Knowledge ingestion conflicts\n\nGenerated at ${new Date().toISOString()}.\n\n` +
        conflicts.join('\n') +
        '\n';
      fs.writeFileSync(CONFLICTS_PATH, body, 'utf8');
      console.log(`\n⚠  Conflicts written to ${path.relative(process.cwd(), CONFLICTS_PATH)}`);
    }
    console.log(`\n✔  Done. Register generated skills by importing them in src/lib/workflows/skills/index.ts`);
  }
}

interface ParsedSkill {
  frontmatter: {
    id: string;
    name: string;
    description: string;
    version: string;
    author?: string;
    source_url?: string;
    last_updated?: string;
    applies_to?: {
      models?: string[];
      content_types?: string[];
      stages?: string[];
    };
    tags?: string[];
  };
  systemPrompt: string;
}

async function extractSkill(client: Anthropic, content: string): Promise<ParsedSkill> {
  async function call(model: string): Promise<string> {
    const res = await client.messages.create({
      model,
      max_tokens: 16_000,
      system: EXTRACTOR_PROMPT,
      messages: [{ role: 'user', content: `Convert this guide to a Skill:\n\n${content}` }],
    });
    const first = res.content[0];
    if (!first || first.type !== 'text') throw new Error('No text output');
    return first.text;
  }

  let raw: string;
  try {
    raw = await call(MODEL);
  } catch {
    raw = await call(MODEL_FALLBACK);
  }

  const jsonText = stripFences(raw);
  const parsed = JSON.parse(jsonText) as ParsedSkill;
  if (!parsed.frontmatter?.id) throw new Error('Missing frontmatter.id');
  if (!parsed.systemPrompt || parsed.systemPrompt.length < 100) {
    throw new Error('systemPrompt too short');
  }
  return parsed;
}

function stripFences(text: string): string {
  const t = text.trim();
  const m = t.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/);
  return m ? m[1].trim() : t;
}

function buildSkillModule(slug: string, parsed: ParsedSkill): string {
  const fm = parsed.frontmatter;
  const escaped = parsed.systemPrompt.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\${/g, '\\${');
  const varName =
    slug.replace(/-(.)/g, (_: string, c: string) => c.toUpperCase()).replace(/-/g, '') + 'Generated';
  const fmJson = JSON.stringify(fm, null, 2).replace(/\n/g, '\n  ');

  return `// @generated by scripts/ingest-knowledge.ts
// Source: ${fm.source_url ?? '(see knowledge-inbox)'}
// Regenerate by running: npx tsx scripts/ingest-knowledge.ts

import type { Skill } from './types';

export const ${varName}: Skill = {
  frontmatter: ${fmJson},
  systemPrompt: \`${escaped}\`,
};
`;
}

function readManifest(): Manifest {
  if (!fs.existsSync(MANIFEST_PATH)) return {};
  try {
    return JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8')) as Manifest;
  } catch {
    return {};
  }
}

function writeManifest(m: Manifest): void {
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(m, null, 2), 'utf8');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
