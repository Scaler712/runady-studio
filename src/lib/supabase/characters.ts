/**
 * Characters library CRUD helpers.
 *
 * Backed by the `characters` Supabase table (see
 * supabase/migrations/20260101000000_runady_baseline.sql). All queries are
 * workspace-scoped and rely on RLS for authorization.
 */

import type { SupabaseClient } from '@supabase/supabase-js';

export interface CharacterIdentityCard {
  age?: number;
  gender?: string;
  ethnicity?: string;
  skin_tone_hex?: string;
  hair?: { length?: string; color?: string; style?: string };
  eyes?: { shape?: string; color?: string };
  face?: { cheekbones?: string; jawline?: string; nose?: string; lips?: string };
  distinguishing_marks?: string[];
  signature_accessory?: string;
}

export interface CharacterOutfit {
  name: string;
  description: string;
  keywords?: string[];
}

export interface Character {
  id: string;
  workspace_id: string;
  created_by?: string | null;
  name: string;
  niche?: string | null;
  vibe?: string | null;
  identity_card: CharacterIdentityCard;
  prompt_seed: string;
  realism_keywords: string[];
  outfit_variations: CharacterOutfit[];
  reference_images: string[];
  created_at: string;
  updated_at: string;
}

export type CharacterInsert = Omit<
  Character,
  'id' | 'created_at' | 'updated_at' | 'created_by'
> & {
  created_by?: string | null;
};

export type CharacterUpdate = Partial<Omit<Character, 'id' | 'workspace_id' | 'created_at'>>;

/** Fetch a single character by id — workspace-scoped via RLS */
export async function getCharacter(
  supabase: SupabaseClient,
  id: string,
): Promise<Character | null> {
  const { data, error } = await supabase
    .from('characters')
    .select('*')
    .eq('id', id)
    .maybeSingle();
  if (error) {
    console.error('[getCharacter]', error);
    return null;
  }
  return (data as Character | null) ?? null;
}

/** List all characters in the current workspace (latest first) */
export async function listCharacters(
  supabase: SupabaseClient,
  workspaceId: string,
  limit = 100,
): Promise<Character[]> {
  const { data, error } = await supabase
    .from('characters')
    .select('*')
    .eq('workspace_id', workspaceId)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) {
    // If the table doesn't exist yet (migration not applied), return empty list
    if (error.code === '42P01') return [];
    console.error('[listCharacters]', error);
    return [];
  }
  return (data as Character[]) ?? [];
}

/** Create a new character */
export async function createCharacter(
  supabase: SupabaseClient,
  insert: CharacterInsert,
): Promise<Character | null> {
  const { data, error } = await supabase
    .from('characters')
    .insert(insert)
    .select('*')
    .single();
  if (error) {
    console.error('[createCharacter]', error);
    throw error;
  }
  return data as Character;
}

/** Update an existing character */
export async function updateCharacter(
  supabase: SupabaseClient,
  id: string,
  updates: CharacterUpdate,
): Promise<Character | null> {
  const { data, error } = await supabase
    .from('characters')
    .update(updates)
    .eq('id', id)
    .select('*')
    .single();
  if (error) {
    console.error('[updateCharacter]', error);
    throw error;
  }
  return data as Character;
}

/** Delete a character */
export async function deleteCharacter(
  supabase: SupabaseClient,
  id: string,
): Promise<boolean> {
  const { error } = await supabase.from('characters').delete().eq('id', id);
  if (error) {
    console.error('[deleteCharacter]', error);
    return false;
  }
  return true;
}
