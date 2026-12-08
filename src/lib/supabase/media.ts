import { getSupabaseClient } from './client';

export type MediaType = 'video' | 'broll' | 'audio' | 'image';

export interface MediaItem {
  id: string;
  user_id: string;
  workspace_id: string;
  name: string;
  type: MediaType;
  file_url: string;
  thumbnail_url: string | null;
  file_size: number;
  duration: number | null;
  tags: string[];
  created_at: string;
  campaign_id: string | null;
}

export interface MediaInsert {
  name: string;
  workspace_id?: string;
  type: MediaType;
  file_url: string;
  thumbnail_url?: string | null;
  file_size: number;
  duration?: number | null;
  tags?: string[];
}

const BUCKET_NAME = 'Media';

export async function uploadMedia(
  file: File,
  type: MediaType,
  userId: string,
  onProgress?: (progress: number) => void
): Promise<{ url: string; path: string } | null> {
  const supabase = getSupabaseClient();
  
  const ext = file.name.split('.').pop();
  const fileName = `${userId}/${type}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;

  const { data, error } = await supabase.storage
    .from(BUCKET_NAME)
    .upload(fileName, file, {
      cacheControl: '3600',
      upsert: false,
    });

  if (error) {
    console.error('Upload error:', error);
    return null;
  }

  const { data: urlData } = supabase.storage
    .from(BUCKET_NAME)
    .getPublicUrl(data.path);

  return { url: urlData.publicUrl, path: data.path };
}

export async function createMediaItem(
  userId: string,
  data: MediaInsert
): Promise<MediaItem | null> {
  const supabase = getSupabaseClient();

  const { data: item, error } = await supabase
    .from('media')
    .insert({
      user_id: userId,
      ...data,
      tags: data.tags || [],
    })
    .select()
    .single();

  if (error) {
    console.error('Error creating media item:', error);
    return null;
  }

  return item;
}

export async function getMediaItems(
  workspaceId: string,
  options?: {
    type?: MediaType;
    search?: string;
    limit?: number;
    offset?: number;
  }
): Promise<MediaItem[]> {
  const supabase = getSupabaseClient();

  let query = supabase
    .from('media')
    .select('*')
    .eq('workspace_id', workspaceId)
    .order('created_at', { ascending: false });

  if (options?.type) {
    query = query.eq('type', options.type);
  }

  if (options?.search) {
    query = query.ilike('name', `%${options.search}%`);
  }

  if (options?.limit) {
    query = query.limit(options.limit);
  }

  if (options?.offset) {
    query = query.range(options.offset, options.offset + (options.limit || 10) - 1);
  }

  const { data, error } = await query;

  if (error) {
    console.error('Error fetching media:', error);
    return [];
  }

  return data || [];
}

export async function deleteMediaItem(id: string, filePath: string): Promise<boolean> {
  const supabase = getSupabaseClient();

  // Delete file from storage
  const { error: storageError } = await supabase.storage
    .from(BUCKET_NAME)
    .remove([filePath]);

  if (storageError) {
    console.error('Error deleting file:', storageError);
  }

  // Delete database record
  const { data, error } = await supabase
    .from('media')
    .delete()
    .eq('id', id)
    .select('id');

  if (error) {
    console.error('Error deleting media item:', error);
    return false;
  }

  if (!data || data.length === 0) {
    console.warn('Media delete returned no rows — retrying with user_id...');
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      const { error: retryError } = await supabase
        .from('media')
        .delete()
        .eq('id', id)
        .eq('user_id', user.id);
      if (retryError) {
        console.error('Retry media delete error:', retryError);
        return false;
      }
    }
  }

  return true;
}

export async function updateMediaItem(
  id: string,
  data: { name?: string; tags?: string[] }
): Promise<MediaItem | null> {
  const supabase = getSupabaseClient();

  const { data: item, error } = await supabase
    .from('media')
    .update(data)
    .eq('id', id)
    .select()
    .single();

  if (error) {
    console.error('Error updating media item:', error);
    return null;
  }

  return item;
}

export function getMediaTypeLabel(type: MediaType): string {
  const labels: Record<MediaType, string> = {
    video: 'Videos',
    broll: 'B-Roll',
    audio: 'Audio',
    image: 'Images',
  };
  return labels[type];
}

export function getAcceptedTypes(type: MediaType): string {
  const types: Record<MediaType, string> = {
    video: 'video/*',
    broll: 'video/*',
    audio: 'audio/*',
    image: 'image/*',
  };
  return types[type];
}
