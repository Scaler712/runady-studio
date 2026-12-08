import { getSupabaseClient } from './client';
import type { UgcActor, UgcActorInsert, UgcActorUpdate } from './actor-types';
import type { StockAvatar } from '@/lib/avatar-library';

export * from './actor-types';

// ============================================
// UGC Actor CRUD Operations
// ============================================

export async function getActors(userId: string): Promise<UgcActor[]> {
  const supabase = getSupabaseClient();

  const { data, error } = await supabase
    .from('ugc_actors')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error fetching actors:', error);
    return [];
  }

  return data || [];
}

export async function createActor(data: UgcActorInsert): Promise<UgcActor | null> {
  const supabase = getSupabaseClient();

  const { data: actor, error } = await supabase
    .from('ugc_actors')
    .insert(data)
    .select()
    .single();

  if (error) {
    console.error('Error creating actor:', error);
    return null;
  }

  return actor;
}

export async function updateActor(
  id: string,
  data: UgcActorUpdate
): Promise<UgcActor | null> {
  const supabase = getSupabaseClient();

  const { data: actor, error } = await supabase
    .from('ugc_actors')
    .update({ ...data, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single();

  if (error) {
    console.error('Error updating actor:', error);
    return null;
  }

  return actor;
}

export async function deleteActor(id: string): Promise<boolean> {
  const supabase = getSupabaseClient();

  const { error } = await supabase
    .from('ugc_actors')
    .delete()
    .eq('id', id);

  if (error) {
    console.error('Error deleting actor:', error);
    return false;
  }

  return true;
}

export async function toggleActorFavorite(
  id: string,
  isFavorite: boolean
): Promise<UgcActor | null> {
  return updateActor(id, { is_favorite: isFavorite });
}

/** Copy a stock avatar into the user's ugc_actors table */
export async function createActorFromStock(
  userId: string,
  avatar: StockAvatar
): Promise<UgcActor | null> {
  const name = `${avatar.gender} ${avatar.ageGroup} — ${avatar.emotion}`;
  return createActor({
    user_id: userId,
    name,
    image_url: avatar.imageUrl || '',
    voice_provider: null,
    voice_id: null,
    voice_name: null,
    voice_sample_url: null,
  });
}
