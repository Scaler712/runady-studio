import type { SupabaseClient } from '@supabase/supabase-js';
import { getSupabaseClient } from './client';

function resolveClient(supabase?: SupabaseClient): SupabaseClient {
  return supabase ?? getSupabaseClient();
}

// ============================================
// Types
// ============================================

export interface ScriptBatch {
  id: string;
  user_id: string;
  workspace_id: string;
  campaign_id: string;
  status: 'pending' | 'generating' | 'validating' | 'completed' | 'failed';
  total_requested: number;
  total_generated: number;
  total_passed: number;
  total_failed_validation: number;
  total_regenerated: number;
  max_regeneration_attempts: number;
  diversity_config: Record<string, unknown>;
  error_message: string | null;
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ScriptBatchInsert {
  user_id: string;
  workspace_id?: string;
  campaign_id: string;
  total_requested: number;
  max_regeneration_attempts?: number;
  diversity_config?: Record<string, unknown>;
}

// ============================================
// Script Batch CRUD Operations
// ============================================

/**
 * Create a new script batch
 */
export async function createScriptBatch(
  input: ScriptBatchInsert,
  supabaseClient?: SupabaseClient
): Promise<ScriptBatch | null> {
  const supabase = resolveClient(supabaseClient);

  const { data, error } = await supabase
    .from('script_batches')
    .insert({
      user_id: input.user_id,
      campaign_id: input.campaign_id,
      status: 'pending',
      total_requested: input.total_requested,
      total_generated: 0,
      total_passed: 0,
      total_failed_validation: 0,
      total_regenerated: 0,
      max_regeneration_attempts: input.max_regeneration_attempts ?? 3,
      diversity_config: input.diversity_config ?? {},
      error_message: null,
      started_at: null,
      completed_at: null,
    })
    .select()
    .single();

  if (error) {
    console.error('Error creating script batch:', error);
    return null;
  }

  return data;
}

/**
 * Get a single script batch by ID
 */
export async function getScriptBatch(id: string, supabaseClient?: SupabaseClient): Promise<ScriptBatch | null> {
  const supabase = resolveClient(supabaseClient);

  const { data, error } = await supabase
    .from('script_batches')
    .select('*')
    .eq('id', id)
    .single();

  if (error) {
    console.error('Error fetching script batch:', error);
    return null;
  }

  return data;
}

/**
 * Get a script batch with its associated scripts
 */
export async function getScriptBatchWithScripts(
  id: string,
  supabaseClient?: SupabaseClient
): Promise<(ScriptBatch & { scripts: any[] }) | null> {
  const supabase = resolveClient(supabaseClient);

  // Fetch the batch
  const { data: batch, error: batchError } = await supabase
    .from('script_batches')
    .select('*')
    .eq('id', id)
    .single();

  if (batchError) {
    console.error('Error fetching script batch:', batchError);
    return null;
  }

  if (!batch) return null;

  // Fetch scripts associated with this batch
  const { data: scripts, error: scriptsError } = await supabase
    .from('influencer_scripts')
    .select('*')
    .eq('script_batch_id', id)
    .order('created_at', { ascending: false });

  if (scriptsError) {
    console.error('Error fetching batch scripts:', scriptsError);
    return { ...batch, scripts: [] };
  }

  return { ...batch, scripts: scripts || [] };
}

/**
 * Get all script batches for a campaign, ordered by most recent first
 */
export async function getCampaignScriptBatches(
  campaignId: string,
  supabaseClient?: SupabaseClient
): Promise<ScriptBatch[]> {
  const supabase = resolveClient(supabaseClient);

  const { data, error } = await supabase
    .from('script_batches')
    .select('*')
    .eq('campaign_id', campaignId)
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error fetching campaign script batches:', error);
    return [];
  }

  return data || [];
}

/**
 * Update a script batch (always sets updated_at)
 */
export async function updateScriptBatch(
  id: string,
  updates: Partial<ScriptBatch>,
  supabaseClient?: SupabaseClient
): Promise<ScriptBatch | null> {
  const supabase = resolveClient(supabaseClient);

  const { data, error } = await supabase
    .from('script_batches')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single();

  if (error) {
    console.error('Error updating script batch:', error);
    return null;
  }

  return data;
}

/**
 * Increment a counter field on a script batch by a given amount (default 1).
 * Fetches the current value first, then updates with current + amount.
 */
export async function incrementBatchCounter(
  id: string,
  field:
    | 'total_generated'
    | 'total_passed'
    | 'total_failed_validation'
    | 'total_regenerated',
  amount: number = 1,
  supabaseClient?: SupabaseClient
): Promise<void> {
  const supabase = resolveClient(supabaseClient);

  // Fetch current value
  const { data: current, error: fetchError } = await supabase
    .from('script_batches')
    .select(field)
    .eq('id', id)
    .single();

  if (fetchError) {
    console.error(`Error fetching script batch for increment (${field}):`, fetchError);
    return;
  }

  const currentValue = (current as Record<string, number>)?.[field] || 0;

  const { error: updateError } = await supabase
    .from('script_batches')
    .update({
      [field]: currentValue + amount,
      updated_at: new Date().toISOString(),
    })
    .eq('id', id);

  if (updateError) {
    console.error(`Error incrementing script batch counter (${field}):`, updateError);
  }
}
