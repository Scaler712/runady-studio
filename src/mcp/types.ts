import type { SupabaseClient } from '@supabase/supabase-js';

/** Authenticated context passed to every MCP tool handler */
export interface ToolContext {
  userId: string;
  workspaceId: string;
  supabase: SupabaseClient;
  /** The raw Supabase JWT token for forwarding to internal API calls */
  token: string;
}

/** Standard tool result shape — index signature required by MCP SDK */
export type ToolResult = {
  [key: string]: unknown;
  content: Array<{ type: 'text'; text: string }>;
  isError?: boolean;
};

/** Helper to create a successful text result */
export function ok(data: unknown): ToolResult {
  return {
    content: [{ type: 'text', text: typeof data === 'string' ? data : JSON.stringify(data, null, 2) }],
  };
}

/** Helper to create an error result */
export function err(message: string): ToolResult {
  return {
    content: [{ type: 'text', text: JSON.stringify({ error: message }) }],
    isError: true,
  };
}
