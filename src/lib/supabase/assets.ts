import { getSupabaseClient } from './client';
import type { Asset, AssetInsert } from './types';

export async function getAssets(userId: string, options?: {
  type?: 'image' | 'video' | 'audio' | 'document';
  tags?: string[];
  search?: string;
  limit?: number;
  offset?: number;
}): Promise<Asset[]> {
  const supabase = getSupabaseClient();

  let query = supabase
    .from('assets')
    .select('*')
    .eq('user_id', userId);

  if (options?.type) {
    query = query.eq('type', options.type);
  }

  if (options?.tags && options.tags.length > 0) {
    query = query.contains('tags', options.tags);
  }

  if (options?.search) {
    query = query.ilike('name', `%${options.search}%`);
  }

  query = query.order('created_at', { ascending: false });

  if (options?.limit) {
    query = query.limit(options.limit);
  }

  if (options?.offset) {
    query = query.range(options.offset, options.offset + (options.limit || 50) - 1);
  }

  const { data, error } = await query;

  if (error) {
    console.error('Error fetching assets:', error);
    return [];
  }

  return data || [];
}

export async function getAsset(id: string): Promise<Asset | null> {
  const supabase = getSupabaseClient();

  const { data, error } = await supabase
    .from('assets')
    .select('*')
    .eq('id', id)
    .single();

  if (error) {
    console.error('Error fetching asset:', error);
    return null;
  }

  return data;
}

export async function createAsset(data: AssetInsert): Promise<Asset | null> {
  const supabase = getSupabaseClient();

  const { data: created, error } = await supabase
    .from('assets')
    .insert(data)
    .select()
    .single();

  if (error) {
    console.error('Error creating asset:', error);
    return null;
  }

  return created;
}

export async function updateAsset(
  id: string,
  updates: Partial<Asset>
): Promise<Asset | null> {
  const supabase = getSupabaseClient();

  const { data, error } = await supabase
    .from('assets')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single();

  if (error) {
    console.error('Error updating asset:', error);
    return null;
  }

  return data;
}

export async function deleteAsset(id: string): Promise<boolean> {
  const supabase = getSupabaseClient();

  // Get asset to delete from storage
  const { data: asset } = await supabase
    .from('assets')
    .select('url')
    .eq('id', id)
    .single();

  if (asset?.url) {
    // Try to delete from storage
    const path = asset.url.split('/').pop();
    if (path) {
      await supabase.storage.from('assets').remove([path]);
    }
  }

  const { error } = await supabase
    .from('assets')
    .delete()
    .eq('id', id);

  if (error) {
    console.error('Error deleting asset:', error);
    return false;
  }

  return true;
}

export async function addTagsToAsset(id: string, tags: string[]): Promise<boolean> {
  const supabase = getSupabaseClient();

  const { data: asset } = await supabase
    .from('assets')
    .select('tags')
    .eq('id', id)
    .single();

  const currentTags = asset?.tags || [];
  const newTags = [...new Set([...currentTags, ...tags])];

  const { error } = await supabase
    .from('assets')
    .update({ tags: newTags })
    .eq('id', id);

  if (error) {
    console.error('Error adding tags:', error);
    return false;
  }

  return true;
}

export async function removeTagFromAsset(id: string, tag: string): Promise<boolean> {
  const supabase = getSupabaseClient();

  const { data: asset } = await supabase
    .from('assets')
    .select('tags')
    .eq('id', id)
    .single();

  const currentTags = asset?.tags || [];
  const newTags = currentTags.filter((t: string) => t !== tag);

  const { error } = await supabase
    .from('assets')
    .update({ tags: newTags })
    .eq('id', id);

  if (error) {
    console.error('Error removing tag:', error);
    return false;
  }

  return true;
}

export async function getAllTags(userId: string): Promise<string[]> {
  const supabase = getSupabaseClient();

  const { data } = await supabase
    .from('assets')
    .select('tags')
    .eq('user_id', userId);

  const allTags = new Set<string>();
  (data || []).forEach((asset: { tags: string[] | null }) => {
    (asset.tags || []).forEach((tag: string) => allTags.add(tag));
  });

  return Array.from(allTags).sort();
}

export function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

export function getAssetTypeFromMime(mimeType: string): 'image' | 'video' | 'audio' | 'document' {
  if (mimeType.startsWith('image/')) return 'image';
  if (mimeType.startsWith('video/')) return 'video';
  if (mimeType.startsWith('audio/')) return 'audio';
  return 'document';
}
