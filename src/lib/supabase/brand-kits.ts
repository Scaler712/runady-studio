import { getSupabaseClient } from './client';
import type { BrandKit, BrandKitInsert } from './types';

export async function getBrandKits(workspaceId: string): Promise<BrandKit[]> {
  const supabase = getSupabaseClient();

  const { data, error } = await supabase
    .from('brand_kits')
    .select('*')
    .eq('workspace_id', workspaceId)
    .order('is_default', { ascending: false })
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error fetching brand kits:', error);
    return [];
  }

  return data || [];
}

export async function getBrandKit(id: string): Promise<BrandKit | null> {
  const supabase = getSupabaseClient();

  const { data, error } = await supabase
    .from('brand_kits')
    .select('*')
    .eq('id', id)
    .single();

  if (error) {
    console.error('Error fetching brand kit:', error);
    return null;
  }

  return data;
}

export async function getDefaultBrandKit(workspaceId: string): Promise<BrandKit | null> {
  const supabase = getSupabaseClient();

  const { data, error } = await supabase
    .from('brand_kits')
    .select('*')
    .eq('workspace_id', workspaceId)
    .eq('is_default', true)
    .single();

  if (error && error.code !== 'PGRST116') {
    console.error('Error fetching default brand kit:', error);
  }

  return data || null;
}

export async function createBrandKit(data: BrandKitInsert): Promise<BrandKit | null> {
  const supabase = getSupabaseClient();

  // If this is the first brand kit or marked as default, unset other defaults
  if (data.is_default && data.workspace_id) {
    await supabase
      .from('brand_kits')
      .update({ is_default: false })
      .eq('workspace_id', data.workspace_id);
  }

  const { data: created, error } = await supabase
    .from('brand_kits')
    .insert(data)
    .select()
    .single();

  if (error) {
    console.error('Error creating brand kit:', error);
    return null;
  }

  return created;
}

export async function updateBrandKit(
  id: string,
  updates: Partial<BrandKit>
): Promise<BrandKit | null> {
  const supabase = getSupabaseClient();

  // If setting as default, unset other defaults first
  if (updates.is_default) {
    const { data: current } = await supabase
      .from('brand_kits')
      .select('workspace_id')
      .eq('id', id)
      .single();

    if (current?.workspace_id) {
      await supabase
        .from('brand_kits')
        .update({ is_default: false })
        .eq('workspace_id', current.workspace_id);
    }
  }

  const { data, error } = await supabase
    .from('brand_kits')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single();

  if (error) {
    console.error('Error updating brand kit:', error);
    return null;
  }

  return data;
}

export async function deleteBrandKit(id: string): Promise<boolean> {
  const supabase = getSupabaseClient();

  const { error } = await supabase
    .from('brand_kits')
    .delete()
    .eq('id', id);

  if (error) {
    console.error('Error deleting brand kit:', error);
    return false;
  }

  return true;
}

export const DEFAULT_FONTS = [
  'Inter',
  'Roboto',
  'Open Sans',
  'Lato',
  'Montserrat',
  'Poppins',
  'Playfair Display',
  'Merriweather',
  'Source Sans Pro',
  'Raleway',
];

export const DEFAULT_COLORS = [
  '#1A1A1A',
  '#3B82F6',
  '#8B5CF6',
  '#EC4899',
  '#EF4444',
  '#F97316',
  '#F59E0B',
  '#22C55E',
  '#14B8A6',
  '#6366F1',
];
