import { getSupabaseClient } from '@/lib/supabase/client';

export interface SavedAvatar {
  id: string;
  name: string;
  image_urls: string[];
  created_at: string;
}

export async function saveAvatar(
  name: string,
  imageUrls: string[]
): Promise<string> {
  const supabase = getSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    throw new Error('Not authenticated');
  }

  const { data, error } = await supabase
    .from('saved_avatars')
    .insert({
      user_id: user.id,
      name,
      image_urls: imageUrls,
    })
    .select('id')
    .single();

  if (error) {
    throw new Error(`Failed to save avatar: ${error.message}`);
  }

  return data.id;
}

export async function loadAvatars(): Promise<SavedAvatar[]> {
  const supabase = getSupabaseClient();

  const { data, error } = await supabase
    .from('saved_avatars')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(`Failed to load avatars: ${error.message}`);
  }

  return (data || []) as SavedAvatar[];
}

export async function deleteAvatar(avatarId: string): Promise<void> {
  const supabase = getSupabaseClient();

  const { error } = await supabase
    .from('saved_avatars')
    .delete()
    .eq('id', avatarId);

  if (error) {
    throw new Error(`Failed to delete avatar: ${error.message}`);
  }
}
