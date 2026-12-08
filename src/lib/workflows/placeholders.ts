// Workflow placeholders → automations.
// A placeholder marks a node config field as a named input. When a workflow is
// run as an "automation" (from the /automations page or via MCP), supplied
// input values are written into the matching node config paths before
// execution. Pure, dependency-free helpers — safe to import on client + server.

import type { Node } from '@xyflow/react';
import type { WorkflowNodeData } from './types';

export type PlaceholderType = 'text' | 'image' | 'video' | 'audio';

export interface WorkflowPlaceholder {
  /** snake_case input key, unique within the workflow, e.g. "product_name" */
  key: string;
  /** Human-facing label shown on the automation run form */
  label: string;
  /** Node whose config field this input fills */
  nodeId: string;
  /** Dot-path into the node's config object, e.g. "content" or "settings.voice_ids" */
  path: string;
  /** Expected value kind — drives the input control on the run form */
  type: PlaceholderType;
  /** Optional fallback used when no value is supplied */
  defaultValue?: string;
}

/** Normalize an arbitrary string into a valid snake_case placeholder key. */
export function toPlaceholderKey(raw: string): string {
  return (
    raw
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 60) || 'input'
  );
}

/** Read a value at a dot-path from a config object. */
export function getConfigValue(config: Record<string, unknown>, path: string): unknown {
  return path.split('.').reduce<unknown>((acc, key) => {
    if (acc && typeof acc === 'object' && key in (acc as Record<string, unknown>)) {
      return (acc as Record<string, unknown>)[key];
    }
    return undefined;
  }, config);
}

/** Immutably set a value at a dot-path within a config object. */
export function setConfigValue(
  config: Record<string, unknown>,
  path: string,
  value: unknown,
): Record<string, unknown> {
  const keys = path.split('.');
  const root: Record<string, unknown> = { ...config };
  let cursor = root;
  for (let i = 0; i < keys.length - 1; i++) {
    const key = keys[i];
    const existing = cursor[key];
    const next: Record<string, unknown> =
      existing && typeof existing === 'object' && !Array.isArray(existing)
        ? { ...(existing as Record<string, unknown>) }
        : {};
    cursor[key] = next;
    cursor = next;
  }
  cursor[keys[keys.length - 1]] = value;
  return root;
}

/**
 * Apply automation input values onto a workflow's nodes. For each placeholder
 * with a supplied (or default) value, the value is written into the target
 * node's config path. Returns a new nodes array — inputs are never mutated.
 */
export function applyPlaceholderInputs(
  nodes: Node<WorkflowNodeData>[],
  placeholders: WorkflowPlaceholder[],
  inputs: Record<string, string>,
): Node<WorkflowNodeData>[] {
  if (!placeholders.length) return nodes;

  // Group resolved values per node so multiple inputs on one node compose.
  const byNode = new Map<string, { path: string; value: string }[]>();
  for (const ph of placeholders) {
    const raw = inputs[ph.key];
    const value = raw !== undefined && raw !== '' ? raw : ph.defaultValue;
    if (value === undefined || value === '') continue;
    const list = byNode.get(ph.nodeId) ?? [];
    list.push({ path: ph.path, value });
    byNode.set(ph.nodeId, list);
  }
  if (byNode.size === 0) return nodes;

  return nodes.map((node) => {
    const edits = byNode.get(node.id);
    if (!edits) return node;
    let config = { ...(node.data.config as unknown as Record<string, unknown>) };
    for (const { path, value } of edits) {
      config = setConfigValue(config, path, value);
    }
    return { ...node, data: { ...node.data, config: config as unknown as WorkflowNodeData['config'] } };
  });
}

/** Returns the placeholder keys that have neither a supplied value nor a default. */
export function missingRequiredInputs(
  placeholders: WorkflowPlaceholder[],
  inputs: Record<string, string>,
): string[] {
  return placeholders
    .filter((ph) => {
      const v = inputs[ph.key];
      const hasValue = v !== undefined && v !== '';
      const hasDefault = ph.defaultValue !== undefined && ph.defaultValue !== '';
      return !hasValue && !hasDefault;
    })
    .map((ph) => ph.key);
}

// Config fields worth exposing as inputs, per node type. Drives the suggested
// fields in the "Workflow Inputs" dialog. Falls back to common text fields.
export const PLACEHOLDER_FIELD_SUGGESTIONS: Record<
  string,
  { path: string; label: string; type: PlaceholderType }[]
> = {
  text_note: [{ path: 'content', label: 'Text content', type: 'text' }],
  llm: [
    { path: 'userPrompt', label: 'Prompt', type: 'text' },
    { path: 'systemPrompt', label: 'System prompt', type: 'text' },
  ],
  image_generation: [{ path: 'prompt', label: 'Image prompt', type: 'text' }],
  video_generation: [{ path: 'prompt', label: 'Video prompt', type: 'text' }],
  audio_generation: [{ path: 'text', label: 'Voiceover text', type: 'text' }],
  script_generator: [
    { path: 'productDescription', label: 'Product description', type: 'text' },
    { path: 'targetAudience', label: 'Target audience', type: 'text' },
  ],
  content_reference: [{ path: 'url', label: 'Source URL', type: 'text' }],
  media: [{ path: 'src', label: 'Media URL', type: 'image' }],
};

const COMMON_TEXT_FIELDS = ['prompt', 'userPrompt', 'content', 'text', 'url', 'description'];

/** Best-effort: list candidate string fields on a node config for the inputs picker. */
export function candidateFieldsForNode(
  type: string,
  config: Record<string, unknown>,
): { path: string; label: string; type: PlaceholderType }[] {
  const suggested = PLACEHOLDER_FIELD_SUGGESTIONS[type];
  if (suggested) return suggested.filter((f) => typeof getConfigValue(config, f.path) === 'string' || getConfigValue(config, f.path) === undefined);
  // Fallback: any top-level string field matching common names
  return COMMON_TEXT_FIELDS.filter((f) => typeof config[f] === 'string').map((f) => ({
    path: f,
    label: f.charAt(0).toUpperCase() + f.slice(1),
    type: 'text' as PlaceholderType,
  }));
}
