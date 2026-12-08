import { getSupabaseClient } from './client';
import type { Collection, CollectionInsert, Generation } from './types';

export async function getCollections(workspaceId: string): Promise<Collection[]> {
  const supabase = getSupabaseClient();

  const { data, error } = await supabase
    .from('collections')
    .select('*')
    .eq('workspace_id', workspaceId)
    .order('is_favorite', { ascending: false })
    .order('updated_at', { ascending: false });

  if (error) {
    console.error('Error fetching collections:', error);
    return [];
  }

  return data || [];
}

export async function getCollection(id: string): Promise<Collection | null> {
  const supabase = getSupabaseClient();

  const { data, error } = await supabase
    .from('collections')
    .select('*')
    .eq('id', id)
    .single();

  if (error) {
    console.error('Error fetching collection:', error);
    return null;
  }

  return data;
}

export async function getCollectionWithItems(id: string): Promise<{ collection: Collection; items: Generation[] } | null> {
  const supabase = getSupabaseClient();

  const { data: collection, error: collectionError } = await supabase
    .from('collections')
    .select('*')
    .eq('id', id)
    .single();

  if (collectionError || !collection) {
    console.error('Error fetching collection:', collectionError);
    return null;
  }

  const { data: items, error: itemsError } = await supabase
    .from('generations')
    .select('*')
    .eq('collection_id', id)
    .order('created_at', { ascending: false });

  if (itemsError) {
    console.error('Error fetching collection items:', itemsError);
    return { collection, items: [] };
  }

  return { collection, items: items || [] };
}

export async function createCollection(data: CollectionInsert): Promise<Collection | null> {
  const supabase = getSupabaseClient();

  const { data: created, error } = await supabase
    .from('collections')
    .insert(data)
    .select()
    .single();

  if (error) {
    console.error('Error creating collection:', error);
    return null;
  }

  return created;
}

export async function updateCollection(
  id: string,
  updates: Partial<Collection>
): Promise<Collection | null> {
  const supabase = getSupabaseClient();

  const { data, error } = await supabase
    .from('collections')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single();

  if (error) {
    console.error('Error updating collection:', error);
    return null;
  }

  return data;
}

export async function deleteCollection(id: string): Promise<boolean> {
  const supabase = getSupabaseClient();

  // Remove collection_id from generations first
  await supabase
    .from('generations')
    .update({ collection_id: null })
    .eq('collection_id', id);

  const { error } = await supabase
    .from('collections')
    .delete()
    .eq('id', id);

  if (error) {
    console.error('Error deleting collection:', error);
    return false;
  }

  return true;
}

export async function addToCollection(collectionId: string, generationId: string): Promise<boolean> {
  const supabase = getSupabaseClient();

  const { error } = await supabase
    .from('generations')
    .update({ collection_id: collectionId })
    .eq('id', generationId);

  if (error) {
    console.error('Error adding to collection:', error);
    return false;
  }

  return true;
}

export async function removeFromCollection(generationId: string): Promise<boolean> {
  const supabase = getSupabaseClient();

  const { error } = await supabase
    .from('generations')
    .update({ collection_id: null })
    .eq('id', generationId);

  if (error) {
    console.error('Error removing from collection:', error);
    return false;
  }

  return true;
}

export async function toggleFavorite(id: string, isFavorite: boolean): Promise<boolean> {
  const supabase = getSupabaseClient();

  const { error } = await supabase
    .from('collections')
    .update({ is_favorite: isFavorite })
    .eq('id', id);

  if (error) {
    console.error('Error toggling favorite:', error);
    return false;
  }

  return true;
}

export const COLLECTION_COLORS = [
  '#EF4444',
  '#F97316',
  '#F59E0B',
  '#22C55E',
  '#14B8A6',
  '#3B82F6',
  '#6366F1',
  '#8B5CF6',
  '#EC4899',
  '#6B7280',
];
