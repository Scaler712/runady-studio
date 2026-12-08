import { createClient } from "@supabase/supabase-js";
import { NextRequest } from "next/server";

export interface UserApiKeys {
  openai?: string;
  anthropic?: string;
  elevenlabs?: string;
  minimax?: string;
  resemble?: string;
  fal?: string;
  kie?: string;
  wavespeed?: string;
  replicate?: string;
  creatomate?: string;
  apify?: string;
  lipsync?: string;
  mirage?: string;
  piapi?: string;
}

// Get user ID from request (via auth token)
export async function getUserIdFromRequest(request: NextRequest): Promise<string | null> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !supabaseServiceKey) {
    return null;
  }

  const authHeader = request.headers.get("authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    return null;
  }

  const token = authHeader.substring(7);
  const supabase = createClient(supabaseUrl, supabaseServiceKey);

  const { data: { user }, error } = await supabase.auth.getUser(token);
  if (error || !user) {
    return null;
  }

  return user.id;
}

// All DB column names for API keys
const KEY_COLUMNS = [
  "openai_key", "anthropic_key", "elevenlabs_key", "minimax_key",
  "resemble_key", "fal_key", "kie_key", "wavespeed_key",
  "replicate_key", "creatomate_key", "apify_key", "lipsync_key", "mirage_key",
  "piapi_key",
] as const;

// Get user's API keys from database
export async function getUserApiKeysFromDB(userId: string): Promise<UserApiKeys | null> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !supabaseServiceKey) {
    return null;
  }

  const supabase = createClient(supabaseUrl, supabaseServiceKey);

  const { data, error } = await supabase
    .from("user_api_keys")
    .select(KEY_COLUMNS.join(", "))
    .eq("user_id", userId)
    .single();

  if (error || !data) {
    return null;
  }

  return rowToKeys(data as unknown as Record<string, string | null>);
}

// Get API keys by workspace ID
export async function getWorkspaceApiKeys(workspaceId: string): Promise<UserApiKeys | null> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !supabaseServiceKey) {
    return null;
  }

  const supabase = createClient(supabaseUrl, supabaseServiceKey);

  const { data, error } = await supabase
    .from("user_api_keys")
    .select(KEY_COLUMNS.join(", "))
    .eq("workspace_id", workspaceId)
    .single();

  if (error || !data) {
    return null;
  }

  return rowToKeys(data as unknown as Record<string, string | null>);
}

function rowToKeys(row: Record<string, string | null>): UserApiKeys {
  return {
    openai: row.openai_key || undefined,
    anthropic: row.anthropic_key || undefined,
    elevenlabs: row.elevenlabs_key || undefined,
    minimax: row.minimax_key || undefined,
    resemble: row.resemble_key || undefined,
    fal: row.fal_key || undefined,
    kie: row.kie_key || undefined,
    wavespeed: row.wavespeed_key || undefined,
    replicate: row.replicate_key || undefined,
    creatomate: row.creatomate_key || undefined,
    apify: row.apify_key || undefined,
    lipsync: row.lipsync_key || undefined,
    mirage: row.mirage_key || undefined,
    piapi: row.piapi_key || undefined,
  };
}

// Combined helper: Get user's API keys from request
export async function getApiKeysFromRequest(request: NextRequest): Promise<{
  userId: string | null;
  keys: UserApiKeys | null;
}> {
  const userId = await getUserIdFromRequest(request);
  if (!userId) {
    return { userId: null, keys: null };
  }

  const keys = await getUserApiKeysFromDB(userId);
  return { userId, keys };
}

/**
 * Require an API key from user-provided keys only (BYOK model).
 * No environment variable fallback for AI providers.
 */
export function requireApiKey(
  keys: UserApiKeys | null,
  keyName: keyof UserApiKeys,
  serviceName: string
): { valid: true; key: string } | { valid: false; error: string } {
  if (keys && keys[keyName]) {
    return { valid: true, key: keys[keyName]! };
  }

  return {
    valid: false,
    error: `Please add your ${serviceName} API key in Settings → Connections.`,
  };
}

/**
 * Get a specific API key for a user (BYOK — no env fallback).
 */
export async function getUserApiKey(
  userId: string,
  keyName: keyof UserApiKeys,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  _supabaseClient?: any
): Promise<string | null> {
  const keys = await getUserApiKeysFromDB(userId);
  return keys?.[keyName] ?? null;
}

/**
 * Anthropic key for server features (in-canvas agent, Router planner).
 * Uses ANTHROPIC_API_KEY from the server env when set, otherwise the
 * Anthropic key saved in the workspace's Settings > API Keys.
 */
export async function getServerAnthropicKey(workspaceId?: string | null): Promise<string | null> {
  if (process.env.ANTHROPIC_API_KEY) return process.env.ANTHROPIC_API_KEY;
  if (!workspaceId) return null;
  const keys = await getWorkspaceApiKeys(workspaceId);
  return keys?.anthropic ?? null;
}
