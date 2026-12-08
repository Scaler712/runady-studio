/**
 * Skills System — types.
 *
 * A Skill is a named creative expert (a Claude system prompt) that users can
 * apply to an LLM node OR trigger via the ✨ Enhance button on a prompt field.
 *
 * Skills are defined as TypeScript modules under src/lib/workflows/skills/*.ts
 * so they work on both server (full system prompt) and client (metadata only).
 */

export type SkillStage =
  | 'prompt_construction'
  | 'content_strategy'
  | 'post_production'
  | 'multi_stage';

export type SkillMatchContentType =
  | 'ad'
  | 'ugc'
  | 'influencer'
  | 'cinematic'
  | 'multi_shot'
  | 'product'
  | 'lifestyle'
  | 'testimonial'
  | 'any';

export interface SkillFrontmatter {
  /** stable URL-safe id, e.g. "seedance-2-director" */
  id: string;
  /** human-readable name, e.g. "Seedance 2.0 Director" */
  name: string;
  /** one-liner shown in dropdowns */
  description: string;
  /** semantic version — bump when system prompt meaningfully changes */
  version: string;
  /** skill author */
  author?: string;
  /** source guide URL */
  source_url?: string;
  /** ISO date of last meaningful update */
  last_updated?: string;
  /** which models/content/stages this skill applies to */
  applies_to?: {
    models?: string[];
    content_types?: SkillMatchContentType[];
    stages?: SkillStage[];
  };
  /** tags for search */
  tags?: string[];
  /** show in pickers (default true; set false to hide legacy skills) */
  visible?: boolean;
}

export interface Skill {
  frontmatter: SkillFrontmatter;
  /** The system prompt the LLM receives when this skill is active */
  systemPrompt: string;
}

export interface SkillListEntry {
  id: string;
  name: string;
  description: string;
  tags: string[];
  applies_to: SkillFrontmatter['applies_to'];
  version: string;
  author?: string;
}
