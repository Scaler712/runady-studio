import type { Metadata } from 'next';
import {
  JSON_TEMPLATES,
  TEMPLATE_FOLDERS,
  type JsonTemplateMeta,
} from '@/lib/workflows/json-templates';
import { TemplatesClient } from './templates-client';

export const metadata: Metadata = {
  title: 'Templates',
  description:
    'Ready-to-use AI video workflow templates — UGC ads, talking heads, product reveals, and more. Clone any template into your own workflow.',
};

// Server component: strips the heavy `json` payload so only card metadata
// reaches the client bundle. The full JSON loads lazily on "Use Template".
export default function TemplatesPage() {
  const templates: JsonTemplateMeta[] = JSON_TEMPLATES.map(({ json: _json, ...meta }) => meta);
  return <TemplatesClient templates={templates} folders={TEMPLATE_FOLDERS} />;
}
