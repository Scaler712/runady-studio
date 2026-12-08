import { getSupabaseClient } from './client';
import type { Generation, GenerationInsert } from './types';

export async function createGeneration(data: GenerationInsert): Promise<Generation | null> {
  const supabase = getSupabaseClient();
  
  // Set expiry to 14 days from now
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + 14);
  
  const { data: generation, error } = await supabase
    .from('generations')
    .insert({
      ...data,
      expires_at: expiresAt.toISOString(),
    })
    .select()
    .single();

  if (error) {
    console.error('Error creating generation:', error);
    return null;
  }

  return generation;
}

export async function updateGeneration(
  id: string,
  data: Partial<Generation>
): Promise<Generation | null> {
  const supabase = getSupabaseClient();
  
  const { data: generation, error } = await supabase
    .from('generations')
    .update(data)
    .eq('id', id)
    .select()
    .single();

  if (error) {
    console.error('Error updating generation:', error);
    return null;
  }

  return generation;
}

export async function getGenerations(
  workspaceId: string,
  options?: {
    limit?: number;
    offset?: number;
    type?: 'video' | 'image';
    status?: string;
  }
): Promise<Generation[]> {
  const supabase = getSupabaseClient();

  let query = supabase
    .from('generations')
    .select('*')
    .eq('workspace_id', workspaceId)
    .gt('expires_at', new Date().toISOString())
    .order('created_at', { ascending: false });

  if (options?.type) {
    query = query.eq('type', options.type);
  }
  
  if (options?.status) {
    query = query.eq('status', options.status);
  }

  if (options?.limit) {
    query = query.limit(options.limit);
  }

  if (options?.offset) {
    query = query.range(options.offset, options.offset + (options.limit || 10) - 1);
  }

  const { data, error } = await query;

  if (error) {
    console.error('Error fetching generations:', error);
    return [];
  }

  return data || [];
}

export async function getGeneration(id: string): Promise<Generation | null> {
  const supabase = getSupabaseClient();
  
  const { data, error } = await supabase
    .from('generations')
    .select('*')
    .eq('id', id)
    .single();

  if (error) {
    console.error('Error fetching generation:', error);
    return null;
  }

  return data;
}

export async function deleteGeneration(id: string): Promise<boolean> {
  const supabase = getSupabaseClient();

  // Use .select() to confirm the row was actually deleted (RLS can silently block)
  const { data, error } = await supabase
    .from('generations')
    .delete()
    .eq('id', id)
    .select('id');

  if (error) {
    console.error('Error deleting generation:', error);
    return false;
  }

  if (!data || data.length === 0) {
    console.warn('Delete returned no rows — RLS may have blocked it. Trying with user_id match...');
    // Get current user and retry with explicit user_id
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      const { data: retryData, error: retryError } = await supabase
        .from('generations')
        .delete()
        .eq('id', id)
        .eq('user_id', user.id)
        .select('id');

      if (retryError) {
        console.error('Retry delete error:', retryError);
        return false;
      }
      console.log('Retry delete result:', retryData);
      return (retryData && retryData.length > 0);
    }
    return false;
  }

  return true;
}

// Get generation stats for user
export async function getGenerationStats(workspaceId: string): Promise<{
  total: number;
  thisMonth: number;
  creditsUsed: number;
}> {
  const supabase = getSupabaseClient();

  const startOfMonth = new Date();
  startOfMonth.setDate(1);
  startOfMonth.setHours(0, 0, 0, 0);

  const { data: all } = await supabase
    .from('generations')
    .select('id, credits_used, created_at')
    .eq('workspace_id', workspaceId);

  const total = all?.length || 0;
  const thisMonth = all?.filter((g: { created_at: string }) => new Date(g.created_at) >= startOfMonth).length || 0;
  const creditsUsed = all?.reduce((sum: number, g: { credits_used: number | null }) => sum + (g.credits_used || 0), 0) || 0;

  return { total, thisMonth, creditsUsed };
}
