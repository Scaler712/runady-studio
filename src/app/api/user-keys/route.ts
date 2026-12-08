import { NextResponse } from "next/server";
import { z } from "zod";
import { protectedApi } from '@/lib/api-utils';
import type { AuthenticatedRequest } from '@/lib/api-utils';
import { ALL_KEY_FIELDS } from '@/lib/provider-registry';

const saveKeysSchema = z.object({
  openai: z.string().nullable().optional(),
  anthropic: z.string().nullable().optional(),
  elevenlabs: z.string().nullable().optional(),
  minimax: z.string().nullable().optional(),
  resemble: z.string().nullable().optional(),
  fal: z.string().nullable().optional(),
  kie: z.string().nullable().optional(),
  wavespeed: z.string().nullable().optional(),
  replicate: z.string().nullable().optional(),
  creatomate: z.string().nullable().optional(),
  apify: z.string().nullable().optional(),
  lipsync: z.string().nullable().optional(),
  mirage: z.string().nullable().optional(),
  piapi: z.string().nullable().optional(),
});

const ALL_COLUMNS = ALL_KEY_FIELDS.map((f) => `${f}_key`);

// GET - Retrieve user's API keys (masked)
export const GET = protectedApi(async (request: AuthenticatedRequest) => {
  try {
    const supabase = request.supabase;
    const workspaceId = request.workspaceId;

    const { data, error } = await supabase
      .from("user_api_keys")
      .select(ALL_COLUMNS.join(", "))
      .eq("workspace_id", workspaceId)
      .single();

    if (error && error.code !== "PGRST116") {
      console.error("Error fetching API keys:", error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // Build masked keys and hasKeys objects dynamically
    const maskedKeys: Record<string, string | null> = {};
    const hasKeys: Record<string, boolean> = {};
    const row = data as Record<string, string | null> | null;

    for (const field of ALL_KEY_FIELDS) {
      const col = `${field}_key`;
      const val = row?.[col];
      maskedKeys[field] = val ? `...${val.slice(-4)}` : null;
      hasKeys[field] = !!val;
    }

    return NextResponse.json({ maskedKeys, hasKeys });
  } catch (error) {
    console.error("Error fetching API keys:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
});

// POST - Save user's API keys
export const POST = protectedApi(async (request: AuthenticatedRequest) => {
  try {
    const supabase = request.supabase;
    const userId = request.userId;
    const workspaceId = request.workspaceId;

    let body;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
    }

    const parsed = saveKeysSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid input', details: parsed.error.flatten() }, { status: 400 });
    }

    // Check if record exists
    const { data: existing, error: selectError } = await supabase
      .from("user_api_keys")
      .select("user_id")
      .eq("workspace_id", workspaceId)
      .single();

    if (selectError && selectError.code !== "PGRST116") {
      console.error("Error checking existing keys:", selectError);
      return NextResponse.json({ error: selectError.message }, { status: 500 });
    }

    const updateData: Record<string, string | null> = {
      updated_at: new Date().toISOString(),
    };

    // Only update keys that were provided (not undefined)
    for (const field of ALL_KEY_FIELDS) {
      const value = parsed.data[field as keyof typeof parsed.data];
      if (value !== undefined) {
        updateData[`${field}_key`] = value || null;
      }
    }

    let error;
    if (existing) {
      const result = await supabase
        .from("user_api_keys")
        .update(updateData)
        .eq("workspace_id", workspaceId);
      error = result.error;
    } else {
      const result = await supabase
        .from("user_api_keys")
        .insert({
          user_id: userId,
          workspace_id: workspaceId,
          ...updateData,
        });
      error = result.error;
    }

    if (error) {
      console.error("Database error saving API keys:", error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error saving API keys:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
});

// DELETE - Remove a specific API key
export const DELETE = protectedApi(async (request: AuthenticatedRequest) => {
  try {
    const supabase = request.supabase;
    const workspaceId = request.workspaceId;

    const { searchParams } = new URL(request.url);
    const keyType = searchParams.get("key");

    if (!keyType || !ALL_KEY_FIELDS.includes(keyType)) {
      return NextResponse.json({ error: "Invalid key type" }, { status: 400 });
    }

    const columnName = `${keyType}_key`;
    const { error } = await supabase
      .from("user_api_keys")
      .update({ [columnName]: null, updated_at: new Date().toISOString() })
      .eq("workspace_id", workspaceId);

    if (error) {
      console.error("Error deleting API key:", error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting API key:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
});
