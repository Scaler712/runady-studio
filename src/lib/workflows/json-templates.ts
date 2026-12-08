/**
 * Template library shown on /templates, with full workflow JSON.
 * Users clone these into a new workflow; see template-prepare.ts.
 */

import { FRAMEWORK_TEMPLATES } from './framework-templates';
import { STARTER_TEMPLATES } from './starter-templates';
import { deriveTemplateChain } from './template-prepare';

export type TemplateFolderSlug =
  | 'personal'
  | 'ecommerce'
  | 'saas'
  | 'info'
  | 'local-services'
  | 'affiliates'
  | 'personal-brand'
  | 'ad-frameworks';

export interface JsonTemplate {
  id: string;
  name: string;
  description: string;
  folder: TemplateFolderSlug;
  status: 'available' | 'coming_soon';
  nodeCount: number;
  /** The full JSON string that can be pasted into the workflow editor */
  json: string;
  /** Optional example preview video URL — shown on the template card when the
   *  user hasn't run this template yet. Personal previews (from the user's
   *  own runs) always take precedence. */
  previewUrl?: string;
  /** Short step chain shown on the cover card, e.g. ['Script', 'Voice', 'Lipsync', 'Export'].
   *  Derived from the graph when not set. */
  chain?: string[];
}

/** Card-level template metadata — everything except the heavy `json` payload.
 *  Use this on client surfaces so the full workflow JSON stays out of the
 *  bundle; resolve `json` lazily via getJsonTemplateById. */
export type JsonTemplateMeta = Omit<JsonTemplate, 'json'>;

export interface TemplateFolder {
  slug: TemplateFolderSlug;
  name: string;
  availableCount: number;
  comingSoonCount: number;
}


export const JSON_TEMPLATES: JsonTemplate[] = [
  // Personal, Ecommerce, SaaS starters (fictional example products)
  ...STARTER_TEMPLATES,
  // Ad Frameworks (framework-locked scripting templates)
  ...FRAMEWORK_TEMPLATES,
].map((t) => ({ ...t, chain: t.chain && t.chain.length > 0 ? t.chain : deriveTemplateChain(t.json) }));

const FOLDER_NAMES: { slug: TemplateFolderSlug; name: string }[] = [
  { slug: 'personal', name: 'Personal' },
  { slug: 'ecommerce', name: 'Ecommerce' },
  { slug: 'saas', name: 'SaaS & Apps' },
  { slug: 'ad-frameworks', name: 'Ad Frameworks' },
  { slug: 'info', name: 'Info' },
  { slug: 'local-services', name: 'Local & Services' },
  { slug: 'affiliates', name: 'Affiliates' },
  { slug: 'personal-brand', name: 'Personal Brand' },
];

/** Folder list with counts derived from JSON_TEMPLATES so they never drift. */
export const TEMPLATE_FOLDERS: TemplateFolder[] = FOLDER_NAMES.map(({ slug, name }) => ({
  slug,
  name,
  availableCount: JSON_TEMPLATES.filter((t) => t.folder === slug && t.status === 'available').length,
  comingSoonCount: JSON_TEMPLATES.filter((t) => t.folder === slug && t.status === 'coming_soon').length,
}));

export function getJsonTemplatesByFolder(folder: TemplateFolderSlug): JsonTemplate[] {
  return JSON_TEMPLATES.filter((t) => t.folder === folder);
}

export function getJsonTemplateById(id: string): JsonTemplate | undefined {
  return JSON_TEMPLATES.find((t) => t.id === id);
}
