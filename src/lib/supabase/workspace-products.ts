import { getSupabaseClient } from './client';
import type { Tables, TablesInsert, TablesUpdate } from './types';

export type WorkspaceProduct = Tables<'workspace_products'>;
export type WorkspaceProductInsert = TablesInsert<'workspace_products'>;
export type WorkspaceProductUpdate = TablesUpdate<'workspace_products'>;

export async function getWorkspaceProducts(workspaceId: string): Promise<WorkspaceProduct[]> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('workspace_products')
    .select('*')
    .eq('workspace_id', workspaceId)
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error fetching workspace products:', error);
    return [];
  }
  return data || [];
}

export async function createWorkspaceProduct(
  data: Omit<WorkspaceProductInsert, 'id' | 'created_at' | 'updated_at'>
): Promise<WorkspaceProduct | null> {
  const supabase = getSupabaseClient();
  const { data: product, error } = await supabase
    .from('workspace_products')
    .insert(data)
    .select()
    .single();

  if (error) {
    console.error('Error creating workspace product:', error);
    return null;
  }
  return product;
}

export async function updateWorkspaceProduct(
  id: string,
  updates: WorkspaceProductUpdate
): Promise<WorkspaceProduct | null> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('workspace_products')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single();

  if (error) {
    console.error('Error updating workspace product:', error);
    return null;
  }
  return data;
}

export async function deleteWorkspaceProduct(id: string): Promise<boolean> {
  const supabase = getSupabaseClient();
  const { error } = await supabase
    .from('workspace_products')
    .delete()
    .eq('id', id);

  if (error) {
    console.error('Error deleting workspace product:', error);
    return false;
  }
  return true;
}
