import type { Node, Edge } from '@xyflow/react';
import type { WorkflowNodeData, WorkflowNodeType } from './types';

const VARIABLE_REGEX = /\{\{([^}]+)\}\}/g;

/**
 * Extract all template variable references from a string.
 * e.g. "Generate from {{media_1.output.url}}" → ["media_1.output.url"]
 */
export function extractVariables(template: string): string[] {
  const matches: string[] = [];
  let match: RegExpExecArray | null;
  while ((match = VARIABLE_REGEX.exec(template)) !== null) {
    matches.push(match[1].trim());
  }
  return matches;
}

/**
 * Resolve all {{nodeId.output.field}} references in a template string
 * using the provided node outputs map.
 */
export function resolveTemplate(
  template: string,
  nodeOutputs: Record<string, Record<string, unknown>>,
): string {
  return template.replace(VARIABLE_REGEX, (_match, variable: string) => {
    const parts = variable.trim().split('.');
    if (parts.length < 3) return _match; // invalid format

    const nodeId = parts[0];
    // parts[1] is always "output"
    const field = parts.slice(2).join('.');

    const output = nodeOutputs[nodeId];
    if (!output) return _match;

    const value = getNestedValue(output, field);
    return value !== undefined ? String(value) : _match;
  });
}

function getNestedValue(obj: Record<string, unknown>, path: string): unknown {
  const parts = path.split('.');
  let current: unknown = obj;
  for (const part of parts) {
    if (current === null || current === undefined || typeof current !== 'object') return undefined;
    current = (current as Record<string, unknown>)[part];
  }
  return current;
}

// ---------------------------------------------------------------------------
// Output schema per node type (what fields each node type produces)
// ---------------------------------------------------------------------------

const NODE_OUTPUT_SCHEMA: Record<WorkflowNodeType, { field: string; label: string }[]> = {
  runner: [{ field: 'triggered', label: 'Triggered' }],
  media: [
    { field: 'url', label: 'File URL' },
    { field: 'name', label: 'File Name' },
    { field: 'type', label: 'Media Type' },
  ],
  llm: [{ field: 'text', label: 'Generated Text' }],
  image_generation: [
    { field: 'url', label: 'Image URL' },
    { field: 'taskId', label: 'Task ID' },
  ],
  video_generation: [
    { field: 'url', label: 'Video URL' },
    { field: 'taskId', label: 'Task ID' },
  ],
  audio_generation: [
    { field: 'url', label: 'Audio URL' },
    { field: 'duration', label: 'Duration' },
  ],
  lipsync: [
    { field: 'url', label: 'Video URL' },
    { field: 'jobId', label: 'Job ID' },
  ],
  export: [{ field: 'url', label: 'Export URL' }],
  script_generator: [
    { field: 'hooks', label: 'Hooks Array' },
    { field: 'text', label: 'Combined Hooks Text' },
  ],
  influencer: [
    { field: 'characterId', label: 'Character ID' },
    { field: 'name', label: 'Character Name' },
    { field: 'promptDetails', label: 'Prompt Details' },
    { field: 'url', label: 'Image URL' },
  ],
  panel: [
    { field: 'text', label: 'Merged Text' },
    { field: 'transcript', label: 'Merged Transcript' },
    { field: 'source_count', label: 'Source Count' },
  ],
  face_swap: [
    { field: 'url', label: 'Video/Image URL' },
    { field: 'taskId', label: 'Task ID' },
  ],
  upscaler: [
    { field: 'url', label: 'Upscaled Image URL' },
    { field: 'width', label: 'Width' },
    { field: 'height', label: 'Height' },
  ],
  smart_ads_generator: [
    { field: 'creatives', label: 'Creatives Array' },
    { field: 'urls', label: 'Image URLs Array' },
    { field: 'count', label: 'Creative Count' },
    { field: 'exportedIds', label: 'Exported Media IDs' },
    { field: 'url', label: 'First Image URL' },
  ],
  video_clone: [
    { field: 'url', label: 'Cloned Video URL' },
    { field: 'requestId', label: 'Request ID' },
  ],
  video_remake: [
    { field: 'url', label: 'Remade Video URL' },
    { field: 'taskId', label: 'Task ID' },
    { field: 'prompt', label: 'Extracted Prompt' },
    { field: 'analysis', label: 'Video Analysis' },
  ],
  influencer_swap: [
    { field: 'urls', label: 'Generated Image URLs' },
    { field: 'url', label: 'First Image URL' },
    { field: 'analyses', label: 'Image Analyses' },
    { field: 'captions', label: 'Source IG Captions' },
    { field: 'text', label: 'Combined Captions Text' },
  ],
  content_reference: [
    { field: 'transcript', label: 'Transcript / Page Text' },
    { field: 'title', label: 'Title' },
    { field: 'description', label: 'Description' },
    { field: 'source_url', label: 'Source URL' },
    { field: 'text', label: 'Text (alias for transcript)' },
    { field: 'summary', label: 'Summary' },
  ],
  youtube_scraper: [
    { field: 'transcript', label: 'Transcript' },
    { field: 'title', label: 'Video Title' },
    { field: 'description', label: 'Description' },
    { field: 'channel', label: 'Channel Name' },
    { field: 'thumbnail_url', label: 'Thumbnail URL' },
    { field: 'source_url', label: 'Source URL' },
    { field: 'text', label: 'Text (alias)' },
    { field: 'summary', label: 'Summary' },
  ],
  tiktok_scraper: [
    { field: 'transcript', label: 'Transcript' },
    { field: 'title', label: 'Title' },
    { field: 'description', label: 'Description' },
    { field: 'source_url', label: 'Source URL' },
    { field: 'text', label: 'Text (alias)' },
    { field: 'summary', label: 'Summary' },
  ],
  instagram_scraper: [
    { field: 'transcript', label: 'Transcript' },
    { field: 'title', label: 'Caption' },
    { field: 'description', label: 'Description' },
    { field: 'source_url', label: 'Source URL' },
    { field: 'text', label: 'Text (alias)' },
    { field: 'summary', label: 'Summary' },
  ],
  web_scraper: [
    { field: 'transcript', label: 'Page Text' },
    { field: 'title', label: 'Page Title' },
    { field: 'description', label: 'Meta Description' },
    { field: 'source_url', label: 'Source URL' },
    { field: 'text', label: 'Text (alias)' },
    { field: 'summary', label: 'Summary' },
  ],
  text_note: [
    { field: 'text', label: 'Text Content' },
  ],
  chat: [
    { field: 'text', label: 'Last Response' },
  ],
  file: [
    { field: 'text', label: 'Extracted Text' },
  ],
  loop: [
    { field: 'results', label: 'All Results Array' },
    { field: 'count', label: 'Total Iterations' },
    { field: 'current', label: 'Current Item' },
    { field: 'index', label: 'Current Index' },
  ],
  agent: [
    { field: 'text', label: 'Summary Text' },
    { field: 'url', label: 'First Asset URL' },
    { field: 'urls', label: 'All Asset URLs' },
    { field: 'imageUrls', label: 'Image URLs' },
    { field: 'videoUrls', label: 'Video URLs' },
    { field: 'audioUrls', label: 'Audio URLs' },
    { field: 'iterationCount', label: 'Iterations Used' },
    { field: 'toolHistory', label: 'Tool Call History' },
  ],
  video_extend: [
    { field: 'url', label: 'Extended Video URL' },
  ],
  mirage: [
    { field: 'url', label: 'Video URL' },
    { field: 'videoId', label: 'Video ID' },
    { field: 'operationId', label: 'Operation ID' },
  ],
  text_splitter: [
    { field: 'text', label: 'All prompts (joined)' },
    { field: 'output_1', label: 'Prompt 1' },
    { field: 'output_2', label: 'Prompt 2' },
    { field: 'output_3', label: 'Prompt 3' },
    { field: 'output_4', label: 'Prompt 4' },
    { field: 'output_5', label: 'Prompt 5' },
    { field: 'splitCount', label: 'Split count' },
  ],
  conditional: [
    { field: 'result', label: 'Condition Result (true/false)' },
    { field: 'branch', label: 'Branch Taken' },
  ],
  delay: [
    { field: 'waited', label: 'Time Waited' },
  ],
  webhook: [
    { field: 'status', label: 'HTTP Status' },
    { field: 'body', label: 'Response Body' },
  ],
  approval_gate: [
    { field: 'approved', label: 'Approved (true/false)' },
    { field: 'approvedAt', label: 'Approval Timestamp' },
  ],
  ugc_generator: [
    { field: 'url', label: 'Video URL' },
    { field: 'audioUrl', label: 'Audio URL' },
    { field: 'lipsyncUrl', label: 'Lipsync Video URL' },
    { field: 'upscaledUrl', label: 'Upscaled Video URL' },
  ],
  assembly: [
    { field: 'url', label: 'Merged Video URL' },
  ],
  audio_video_merge: [
    { field: 'url', label: 'Merged Video URL' },
  ],
  popup_injector: [
    { field: 'url', label: 'Video with Popup URL' },
  ],
  overlay_video: [
    { field: 'url', label: 'Composited Video URL' },
  ],
  bg_removal: [
    { field: 'url', label: 'Background-removed URL' },
  ],
  music_generation: [
    { field: 'url', label: 'Music URL' },
  ],
  voice_isolate: [
    { field: 'url', label: 'Isolated Audio URL' },
  ],
  voice_clone: [
    { field: 'voiceId', label: 'Cloned Voice ID' },
    { field: 'provider', label: 'Provider' },
    { field: 'name', label: 'Voice Name' },
  ],
  color_grade: [
    { field: 'url', label: 'Graded Video URL' },
    { field: 'preset', label: 'Preset Used' },
  ],
  image_deconstruction: [
    { field: 'text', label: 'Reconstruction Prompt' },
    { field: 'provider', label: 'Vision Provider' },
    { field: 'model', label: 'Model' },
  ],
};

/**
 * Get all available template variables for a given node,
 * based on what upstream nodes produce.
 */
export function getAvailableVariables(
  nodeId: string,
  nodes: Node<WorkflowNodeData>[],
  edges: Edge[],
): Array<{ variable: string; label: string; nodeLabel: string; nodeType: WorkflowNodeType }> {
  const upstream = getUpstreamNodeIds(nodeId, edges);
  const variables: Array<{
    variable: string;
    label: string;
    nodeLabel: string;
    nodeType: WorkflowNodeType;
  }> = [];

  for (const upId of upstream) {
    const node = nodes.find((n) => n.id === upId);
    if (!node) continue;

    const schema = NODE_OUTPUT_SCHEMA[node.data.type] || [];
    for (const { field, label } of schema) {
      variables.push({
        variable: `{{${upId}.output.${field}}}`,
        label,
        nodeLabel: node.data.label,
        nodeType: node.data.type,
      });
    }
  }

  return variables;
}

function getUpstreamNodeIds(nodeId: string, edges: Edge[]): string[] {
  const visited = new Set<string>();
  const queue = [nodeId];

  while (queue.length > 0) {
    const current = queue.shift()!;
    for (const edge of edges) {
      if (edge.target === current && !visited.has(edge.source)) {
        visited.add(edge.source);
        queue.push(edge.source);
      }
    }
  }

  return Array.from(visited);
}
