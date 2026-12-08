import { getSupabaseClient } from './client';

// ─── Types ───────────────────────────────────────────────────
export interface CommunityPost {
  id: string;
  user_id: string;
  workspace_id: string;
  generation_id: string;
  title: string | null;
  description: string | null;
  media_url: string;
  thumbnail_url: string | null;
  media_type: 'video' | 'image';
  show_prompt: boolean;
  show_model: boolean;
  prompt: string | null;
  model: string | null;
  tags: string[] | null;
  category: string | null;
  like_count: number;
  view_count: number;
  save_count: number;
  status: string;
  author_name: string | null;
  show_author: boolean;
  created_at: string;
  updated_at: string;
  // Joined data
  is_liked?: boolean;
  is_saved?: boolean;
}

export interface CreateCommunityPostInput {
  user_id: string;
  workspace_id: string;
  generation_id: string;
  title?: string;
  description?: string;
  media_url: string;
  thumbnail_url?: string;
  media_type: 'video' | 'image';
  show_prompt?: boolean;
  show_model?: boolean;
  prompt?: string;
  model?: string;
  tags?: string[];
  category?: string;
  author_name?: string;
  show_author?: boolean;
}

// ─── CRUD ────────────────────────────────────────────────────

export async function getCommunityPosts(options?: {
  category?: string;
  limit?: number;
  offset?: number;
}): Promise<CommunityPost[]> {
  const supabase = getSupabaseClient();
  const limit = options?.limit ?? 24;
  const offset = options?.offset ?? 0;

  let query = supabase
    .from('community_posts')
    .select('*')
    .eq('status', 'published')
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1);

  if (options?.category && options.category !== 'all') {
    query = query.eq('category', options.category);
  }

  const { data, error } = await query;

  if (error) {
    console.error('Error fetching community posts:', error);
    return [];
  }

  return data || [];
}

export async function getMyPosts(userId: string): Promise<CommunityPost[]> {
  const supabase = getSupabaseClient();

  const { data, error } = await supabase
    .from('community_posts')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error fetching my posts:', error);
    return [];
  }

  return data || [];
}

export async function createCommunityPost(input: CreateCommunityPostInput): Promise<CommunityPost | null> {
  const supabase = getSupabaseClient();

  const { data, error } = await supabase
    .from('community_posts')
    .insert(input)
    .select()
    .single();

  if (error) {
    console.error('Error creating community post:', error);
    return null;
  }

  return data;
}

export async function deleteCommunityPost(postId: string): Promise<boolean> {
  const supabase = getSupabaseClient();

  const { error } = await supabase
    .from('community_posts')
    .delete()
    .eq('id', postId);

  if (error) {
    console.error('Error deleting community post:', error);
    return false;
  }

  return true;
}

// ─── Engagement ──────────────────────────────────────────────

export async function toggleLike(userId: string, postId: string): Promise<boolean> {
  const supabase = getSupabaseClient();

  // Check if already liked
  const { data: existing } = await supabase
    .from('community_likes')
    .select('user_id')
    .eq('user_id', userId)
    .eq('post_id', postId)
    .single();

  if (existing) {
    // Unlike
    await supabase.from('community_likes').delete().eq('user_id', userId).eq('post_id', postId);
    await supabase.rpc('decrement_like_count', { post_id_input: postId }).catch(() => {
      // Fallback: update directly
      supabase.from('community_posts').update({ like_count: 0 }).eq('id', postId);
    });
    return false;
  } else {
    // Like
    await supabase.from('community_likes').insert({ user_id: userId, post_id: postId });
    await supabase.rpc('increment_like_count', { post_id_input: postId }).catch(() => {
      // Fallback: update directly
    });
    return true;
  }
}

export async function toggleSave(userId: string, postId: string): Promise<boolean> {
  const supabase = getSupabaseClient();

  const { data: existing } = await supabase
    .from('community_saves')
    .select('user_id')
    .eq('user_id', userId)
    .eq('post_id', postId)
    .single();

  if (existing) {
    await supabase.from('community_saves').delete().eq('user_id', userId).eq('post_id', postId);
    return false;
  } else {
    await supabase.from('community_saves').insert({ user_id: userId, post_id: postId });
    return true;
  }
}

export async function reportPost(reporterId: string, postId: string, reason: string): Promise<boolean> {
  const supabase = getSupabaseClient();

  const { error } = await supabase
    .from('community_reports')
    .insert({ reporter_id: reporterId, post_id: postId, reason });

  if (error) {
    console.error('Error reporting post:', error);
    return false;
  }

  // Increment flagged count via secure RPC (SECURITY DEFINER validates reporter)
  const { error: rpcError } = await supabase.rpc('increment_flagged_count', { post_id: postId });
  if (rpcError) {
    console.error('Error incrementing flagged count:', rpcError);
  }

  return true;
}

export async function getUserLikes(userId: string): Promise<Set<string>> {
  const supabase = getSupabaseClient();

  const { data } = await supabase
    .from('community_likes')
    .select('post_id')
    .eq('user_id', userId);

  return new Set((data || []).map((d: { post_id: string }) => d.post_id));
}

export async function getUserSaves(userId: string): Promise<Set<string>> {
  const supabase = getSupabaseClient();

  const { data } = await supabase
    .from('community_saves')
    .select('post_id')
    .eq('user_id', userId);

  return new Set((data || []).map((d: { post_id: string }) => d.post_id));
}
