/**
 * Skills registry — single source of truth for all skills.
 *
 * To add a new skill:
 * 1. Create src/lib/workflows/skills/<slug>.ts exporting `{ frontmatter, systemPrompt }`
 * 2. Import it here and add to ALL_SKILLS.
 */

import type { Skill, SkillListEntry, SkillFrontmatter } from './types';
import { seedance2Director } from './seedance-2-director';
import { seedanceOmniDirector } from './seedance-omni-director';
import { adScriptArchitect } from './ad-script-architect';

// Registered skills — order here determines display order in pickers AND
// resolution order in suggestSkillForModel(). The Omni director MUST appear
// before seedance2Director so seedance-2-ref* models match Omni first.
const ALL_SKILLS: Skill[] = [
  adScriptArchitect,
  seedanceOmniDirector,
  seedance2Director,
];

// Validate on module init — warn (don't crash) on malformed skills so a single
// bad generated skill can't break the whole registry. Bad skills are skipped.
(function validateAll() {
  const seen = new Set<string>();
  const problems: string[] = [];
  for (let i = ALL_SKILLS.length - 1; i >= 0; i--) {
    const s = ALL_SKILLS[i];
    const fm = s?.frontmatter;
    if (!fm?.id) {
      problems.push(`skill[${i}] missing id — dropping`);
      ALL_SKILLS.splice(i, 1);
      continue;
    }
    if (seen.has(fm.id)) {
      problems.push(`duplicate id "${fm.id}" — dropping later instance`);
      ALL_SKILLS.splice(i, 1);
      continue;
    }
    if (!fm.name) {
      problems.push(`"${fm.id}" missing name — dropping`);
      ALL_SKILLS.splice(i, 1);
      continue;
    }
    if (!s.systemPrompt || s.systemPrompt.length < 100) {
      problems.push(`"${fm.id}" system prompt too short (< 100 chars) — dropping`);
      ALL_SKILLS.splice(i, 1);
      continue;
    }
    seen.add(fm.id);
  }
  if (problems.length > 0) {
    // Use console.warn — server logs capture, client sees in devtools.
    // Don't throw: one bad skill shouldn't kill the app.
    console.warn('[skills] validation issues:', problems);
  }
})();

/** All skills — full objects with system prompts. Server-side only use. */
export function getAllSkills(): Skill[] {
  return ALL_SKILLS;
}

/** Fetch a skill by id. */
export function getSkillById(id: string): Skill | undefined {
  return ALL_SKILLS.find((s) => s.frontmatter.id === id);
}

/** Lightweight list for UI dropdowns (no system prompt body). Client-safe. */
export function listSkills(): SkillListEntry[] {
  return ALL_SKILLS
    .filter((s) => s.frontmatter.visible !== false)
    .map((s) => ({
      id: s.frontmatter.id,
      name: s.frontmatter.name,
      description: s.frontmatter.description,
      tags: s.frontmatter.tags ?? [],
      applies_to: s.frontmatter.applies_to,
      version: s.frontmatter.version,
      author: s.frontmatter.author,
    }));
}

/**
 * Find the best skill for a given model + content hints.
 * Priority: exact model match → content-type match → tag match.
 */
export function suggestSkillForModel(
  model: string | undefined,
  contentHints: string[] = [],
): Skill | undefined {
  if (!model) return undefined;
  const modelLower = model.toLowerCase();

  const exact = ALL_SKILLS.find((s) =>
    s.frontmatter.applies_to?.models?.some((m) => modelLower.includes(m.toLowerCase())),
  );
  if (exact) return exact;

  const lowerHints = contentHints.map((h) => h.toLowerCase());
  const byContent = ALL_SKILLS.find((s) => {
    const types = s.frontmatter.applies_to?.content_types ?? [];
    return types.some((t) => lowerHints.some((h) => h.includes(t)));
  });
  if (byContent) return byContent;

  const byTag = ALL_SKILLS.find((s) =>
    (s.frontmatter.tags ?? []).some((t) =>
      lowerHints.some((h) => h.includes(t.toLowerCase())),
    ),
  );
  return byTag;
}

// Re-export types for convenience
export type { Skill, SkillListEntry, SkillFrontmatter } from './types';
