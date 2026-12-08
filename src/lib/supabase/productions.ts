import { getSupabaseClient } from './client';
import type {
  InfluencerProduction,
  InfluencerProductionInsert,
  InfluencerProductionUpdate,
  ProductionQueue,
  ProductionQueueInsert,
  ProductionExport,
  ProductionExportInsert,
  ProductionExportUpdate,
  ProductionBatch,
  ProductionBatchInsert,
  ProductionBatchUpdate,
  BatchProductionInsert,
  ProductionWithRelations,
  ProductionQueueWithProduction,
  BatchWithProductions,
  CreateProductionInput,
  UpdateProductionInput,
  CreateExportInput,
  CreateBatchInput,
  UpdateBatchInput,
  AddToQueueInput,
  ProductionFilters,
  ExportFilters,
  BatchFilters,
  ProductionStats,
  ProductionStatus,
  ExportStatus,
  VideoProvider,
  AspectRatio,
} from './production-types';

// Re-export types for convenience
export * from './production-types';

// ============================================
// Production CRUD Operations
// ============================================

/**
 * Create a new production
 */
export async function createProduction(
  input: CreateProductionInput
): Promise<InfluencerProduction | null> {
  const supabase = getSupabaseClient();

  const insertData: InfluencerProductionInsert = {
    user_id: input.user_id,
    influencer_id: input.influencer_id || null,
    character_id: input.character_id || null,
    script_id: input.script_id || null,
    voice_id: input.voice_id || null,
    title: input.title,
    video_provider: input.video_provider || null,
    aspect_ratio: input.aspect_ratio || '9:16',
    resolution: input.resolution || '1080p',
    fps: input.fps || 30,
    has_captions: input.has_captions ?? false,
    caption_style: input.caption_style || null,
    has_music: input.has_music ?? false,
    music_track: input.music_track || null,
    music_volume: input.music_volume ?? 0.3,
    generation_config: input.generation_config || {},
    status: 'draft',
  };

  const { data, error } = await supabase
    .from('influencer_productions')
    .insert(insertData)
    .select()
    .single();

  if (error) {
    console.error('Error creating production:', error);
    return null;
  }

  return data;
}

/**
 * Get a single production by ID
 */
export async function getProduction(id: string): Promise<InfluencerProduction | null> {
  const supabase = getSupabaseClient();

  const { data, error } = await supabase
    .from('influencer_productions')
    .select('*')
    .eq('id', id)
    .single();

  if (error) {
    console.error('Error fetching production:', error);
    return null;
  }

  return data;
}

/**
 * Get a production with all related entities
 */
export async function getProductionWithRelations(
  id: string
): Promise<ProductionWithRelations | null> {
  const supabase = getSupabaseClient();

  // Get production
  const { data: production, error: productionError } = await supabase
    .from('influencer_productions')
    .select('*')
    .eq('id', id)
    .single();

  if (productionError) {
    console.error('Error fetching production:', productionError);
    return null;
  }

  if (!production) return null;

  // Fetch all relations in parallel — they're all independent
  const [influencerResult, characterResult, voiceResult, scriptResult, exportsResult] = await Promise.all([
    production.influencer_id
      ? supabase.from('influencers').select('id, name, niche').eq('id', production.influencer_id).single()
      : Promise.resolve({ data: null }),
    production.character_id
      ? supabase.from('influencer_characters').select('id, name, influencer_id').eq('id', production.character_id).single()
      : Promise.resolve({ data: null }),
    production.voice_id
      ? supabase.from('character_voices').select('id, name, provider').eq('id', production.voice_id).single()
      : Promise.resolve({ data: null }),
    production.script_id
      ? supabase.from('influencer_scripts').select('id, title, script_type, full_script').eq('id', production.script_id).single()
      : Promise.resolve({ data: null }),
    supabase.from('production_exports').select('*').eq('production_id', id).order('created_at', { ascending: false }),
  ]);

  const influencer = influencerResult.data as { id: string; name: string; niche: string } | undefined ?? undefined;
  const character = characterResult.data as { id: string; name: string; influencer_id: string } | undefined ?? undefined;
  const voice = voiceResult.data as { id: string; name: string; provider: string } | undefined ?? undefined;
  const script = scriptResult.data as { id: string; title: string; script_type: string; full_script: string } | undefined ?? undefined;
  const exports = exportsResult.data;

  return {
    ...production,
    influencer,
    character,
    voice,
    script,
    exports: exports || [],
  };
}

/**
 * Get all productions for a user with optional filters
 */
export async function getUserProductions(
  workspaceId: string,
  filters?: ProductionFilters
): Promise<InfluencerProduction[]> {
  const supabase = getSupabaseClient();

  let query = supabase
    .from('influencer_productions')
    .select('*')
    .eq('workspace_id', workspaceId)
    .order('created_at', { ascending: false });

  if (filters?.status) {
    query = query.eq('status', filters.status);
  }

  if (filters?.influencerId) {
    query = query.eq('influencer_id', filters.influencerId);
  }

  if (filters?.characterId) {
    query = query.eq('character_id', filters.characterId);
  }

  if (filters?.videoProvider) {
    query = query.eq('video_provider', filters.videoProvider);
  }

  if (filters?.aspectRatio) {
    query = query.eq('aspect_ratio', filters.aspectRatio);
  }

  if (filters?.hasAudio) {
    query = query.not('audio_url', 'is', null);
  }

  if (filters?.hasVideo) {
    query = query.not('video_url', 'is', null);
  }

  if (filters?.isCompleted) {
    query = query.eq('status', 'completed');
  }

  if (filters?.limit) {
    query = query.limit(filters.limit);
  }

  if (filters?.offset) {
    query = query.range(filters.offset, filters.offset + (filters.limit || 10) - 1);
  }

  const { data, error } = await query;

  if (error) {
    console.error('Error fetching user productions:', error);
    return [];
  }

  return data || [];
}

/**
 * Update an existing production
 */
export async function updateProduction(
  id: string,
  input: UpdateProductionInput
): Promise<InfluencerProduction | null> {
  const supabase = getSupabaseClient();

  const updateData: InfluencerProductionUpdate = {
    ...input,
    updated_at: new Date().toISOString(),
  };

  const { data, error } = await supabase
    .from('influencer_productions')
    .update(updateData)
    .eq('id', id)
    .select()
    .single();

  if (error) {
    console.error('Error updating production:', error);
    return null;
  }

  return data;
}

/**
 * Update production status with optional metadata
 */
export async function updateProductionStatus(
  id: string,
  status: ProductionStatus,
  metadata?: {
    error_message?: string;
    audio_url?: string;
    audio_duration_seconds?: number;
    video_url?: string;
    video_duration_seconds?: number;
    video_job_id?: string;
    final_video_url?: string;
    final_video_size_bytes?: number;
    audio_credits_used?: number;
    video_credits_used?: number;
  }
): Promise<InfluencerProduction | null> {
  const supabase = getSupabaseClient();

  const updateData: InfluencerProductionUpdate = {
    status,
    updated_at: new Date().toISOString(),
    ...metadata,
  };

  // Set timestamps based on status
  if (status === 'queued') {
    updateData.queued_at = new Date().toISOString();
  } else if (status === 'generating_audio') {
    updateData.started_at = new Date().toISOString();
  } else if (status === 'completed') {
    updateData.completed_at = new Date().toISOString();
  } else if (status === 'generating_video' && metadata?.audio_url) {
    updateData.audio_generated_at = new Date().toISOString();
  } else if (status === 'post_processing' && metadata?.video_url) {
    updateData.video_generated_at = new Date().toISOString();
  }

  const { data, error } = await supabase
    .from('influencer_productions')
    .update(updateData)
    .eq('id', id)
    .select()
    .single();

  if (error) {
    console.error('Error updating production status:', error);
    return null;
  }

  return data;
}

/**
 * Delete a production
 */
export async function deleteProduction(id: string, workspaceId: string): Promise<boolean> {
  const supabase = getSupabaseClient();

  const { error } = await supabase.from('influencer_productions').delete().eq('id', id).eq('workspace_id', workspaceId);

  if (error) {
    console.error('Error deleting production:', error);
    return false;
  }

  return true;
}

/**
 * Increment retry count for a failed production
 */
export async function incrementRetryCount(id: string): Promise<InfluencerProduction | null> {
  const supabase = getSupabaseClient();

  // Get current retry count
  const { data: current, error: fetchError } = await supabase
    .from('influencer_productions')
    .select('retry_count')
    .eq('id', id)
    .single();

  if (fetchError) {
    console.error('Error fetching production:', fetchError);
    return null;
  }

  const newCount = (current?.retry_count || 0) + 1;

  const { data, error } = await supabase
    .from('influencer_productions')
    .update({
      retry_count: newCount,
      status: 'queued',
      error_message: null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)
    .select()
    .single();

  if (error) {
    console.error('Error incrementing retry count:', error);
    return null;
  }

  return data;
}

// ============================================
// Queue Operations
// ============================================

/**
 * Add a production to the queue
 */
export async function addToQueue(input: AddToQueueInput): Promise<ProductionQueue | null> {
  const supabase = getSupabaseClient();

  // Get current max position
  const { data: maxPositionData } = await supabase
    .from('production_queue')
    .select('position')
    .eq('workspace_id', input.workspace_id || input.user_id)
    .order('position', { ascending: false })
    .limit(1)
    .single();

  const nextPosition = (maxPositionData?.position || 0) + 1;

  const insertData: ProductionQueueInsert = {
    user_id: input.user_id,
    workspace_id: input.workspace_id || input.user_id,
    production_id: input.production_id,
    priority: input.priority || 0,
    position: nextPosition,
    scheduled_for: input.scheduled_for || null,
  };

  const { data, error } = await supabase
    .from('production_queue')
    .insert(insertData)
    .select()
    .single();

  if (error) {
    console.error('Error adding to queue:', error);
    return null;
  }

  // Update production status to queued
  await updateProductionStatus(input.production_id, 'queued');

  return data;
}

/**
 * Remove a production from the queue
 */
export async function removeFromQueue(productionId: string, workspaceId: string): Promise<boolean> {
  const supabase = getSupabaseClient();

  const { error } = await supabase
    .from('production_queue')
    .delete()
    .eq('production_id', productionId)
    .eq('workspace_id', workspaceId);

  if (error) {
    console.error('Error removing from queue:', error);
    return false;
  }

  return true;
}

/**
 * Get queue position for a production
 */
export async function getQueuePosition(productionId: string): Promise<number | null> {
  const supabase = getSupabaseClient();

  const { data, error } = await supabase
    .from('production_queue')
    .select('position')
    .eq('production_id', productionId)
    .single();

  if (error) {
    if (error.code === 'PGRST116') {
      return null; // Not in queue
    }
    console.error('Error getting queue position:', error);
    return null;
  }

  return data?.position || null;
}

/**
 * Get user's queue with productions
 */
export async function getUserQueue(
  workspaceId: string,
  options?: { limit?: number }
): Promise<ProductionQueueWithProduction[]> {
  const supabase = getSupabaseClient();

  let query = supabase
    .from('production_queue')
    .select('*')
    .eq('workspace_id', workspaceId)
    .order('priority', { ascending: false })
    .order('position', { ascending: true });

  if (options?.limit) {
    query = query.limit(options.limit);
  }

  const { data: queueItems, error } = await query;

  if (error) {
    console.error('Error fetching user queue:', error);
    return [];
  }

  if (!queueItems || queueItems.length === 0) return [];

  // Get production IDs
  const productionIds = queueItems.map((item: ProductionQueue) => item.production_id);

  // Fetch productions
  const { data: productions } = await supabase
    .from('influencer_productions')
    .select('*')
    .in('id', productionIds);

  const productionMap = new Map(
    productions?.map((p: InfluencerProduction) => [p.id, p]) || []
  );

  return queueItems.map((item: ProductionQueue) => ({
    ...item,
    production: productionMap.get(item.production_id),
  }));
}

/**
 * Update queue item priority
 */
export async function updateQueuePriority(
  queueId: string,
  priority: number
): Promise<ProductionQueue | null> {
  const supabase = getSupabaseClient();

  const { data, error } = await supabase
    .from('production_queue')
    .update({ priority })
    .eq('id', queueId)
    .select()
    .single();

  if (error) {
    console.error('Error updating queue priority:', error);
    return null;
  }

  return data;
}

/**
 * Get the next production in queue to process
 */
export async function getNextInQueue(workspaceId: string): Promise<ProductionQueue | null> {
  const supabase = getSupabaseClient();

  const { data, error } = await supabase
    .from('production_queue')
    .select('*')
    .eq('workspace_id', workspaceId)
    .or('scheduled_for.is.null,scheduled_for.lte.' + new Date().toISOString())
    .order('priority', { ascending: false })
    .order('position', { ascending: true })
    .limit(1)
    .single();

  if (error) {
    if (error.code === 'PGRST116') {
      return null; // Empty queue
    }
    console.error('Error getting next in queue:', error);
    return null;
  }

  return data;
}

// ============================================
// Export Operations
// ============================================

/**
 * Create a new export
 */
export async function createExport(input: CreateExportInput): Promise<ProductionExport | null> {
  const supabase = getSupabaseClient();

  const insertData: ProductionExportInsert = {
    production_id: input.production_id,
    user_id: input.user_id,
    platform: input.platform,
    settings: input.settings || {},
    status: 'pending',
  };

  const { data, error } = await supabase
    .from('production_exports')
    .insert(insertData)
    .select()
    .single();

  if (error) {
    console.error('Error creating export:', error);
    return null;
  }

  return data;
}

/**
 * Get exports for a production
 */
export async function getExports(
  productionId: string,
  filters?: ExportFilters
): Promise<ProductionExport[]> {
  const supabase = getSupabaseClient();

  let query = supabase
    .from('production_exports')
    .select('*')
    .eq('production_id', productionId)
    .order('created_at', { ascending: false });

  if (filters?.platform) {
    query = query.eq('platform', filters.platform);
  }

  if (filters?.status) {
    query = query.eq('status', filters.status);
  }

  if (filters?.limit) {
    query = query.limit(filters.limit);
  }

  const { data, error } = await query;

  if (error) {
    console.error('Error fetching exports:', error);
    return [];
  }

  return data || [];
}

/**
 * Get a single export by ID
 */
export async function getExport(id: string): Promise<ProductionExport | null> {
  const supabase = getSupabaseClient();

  const { data, error } = await supabase
    .from('production_exports')
    .select('*')
    .eq('id', id)
    .single();

  if (error) {
    console.error('Error fetching export:', error);
    return null;
  }

  return data;
}

/**
 * Update export status
 */
export async function updateExportStatus(
  id: string,
  status: ExportStatus,
  result?: {
    export_url?: string;
    file_size_bytes?: number;
    error_message?: string;
  }
): Promise<ProductionExport | null> {
  const supabase = getSupabaseClient();

  const updateData: ProductionExportUpdate = {
    status,
    ...result,
  };

  if (status === 'completed' && result?.export_url) {
    updateData.exported_at = new Date().toISOString();
  }

  const { data, error } = await supabase
    .from('production_exports')
    .update(updateData)
    .eq('id', id)
    .select()
    .single();

  if (error) {
    console.error('Error updating export status:', error);
    return null;
  }

  return data;
}

/**
 * Delete an export
 */
export async function deleteExport(id: string): Promise<boolean> {
  const supabase = getSupabaseClient();

  const { error } = await supabase.from('production_exports').delete().eq('id', id);

  if (error) {
    console.error('Error deleting export:', error);
    return false;
  }

  return true;
}

// ============================================
// Batch Operations
// ============================================

/**
 * Create a new batch
 */
export async function createBatch(input: CreateBatchInput): Promise<ProductionBatch | null> {
  const supabase = getSupabaseClient();

  const insertData: ProductionBatchInsert = {
    user_id: input.user_id,
    influencer_id: input.influencer_id || null,
    name: input.name,
    description: input.description || null,
    default_voice_id: input.default_voice_id || null,
    default_character_id: input.default_character_id || null,
    default_aspect_ratio: input.default_aspect_ratio || '9:16',
    default_video_provider: input.default_video_provider || 'veo',
    status: 'draft',
    total_productions: 0,
    completed_productions: 0,
    failed_productions: 0,
  };

  const { data, error } = await supabase
    .from('production_batches')
    .insert(insertData)
    .select()
    .single();

  if (error) {
    console.error('Error creating batch:', error);
    return null;
  }

  return data;
}

/**
 * Get a batch by ID
 */
export async function getBatch(id: string): Promise<ProductionBatch | null> {
  const supabase = getSupabaseClient();

  const { data, error } = await supabase
    .from('production_batches')
    .select('*')
    .eq('id', id)
    .single();

  if (error) {
    console.error('Error fetching batch:', error);
    return null;
  }

  return data;
}

/**
 * Get a batch with its productions
 */
export async function getBatchWithProductions(id: string): Promise<BatchWithProductions | null> {
  const supabase = getSupabaseClient();

  // Get batch
  const { data: batch, error: batchError } = await supabase
    .from('production_batches')
    .select('*')
    .eq('id', id)
    .single();

  if (batchError) {
    console.error('Error fetching batch:', batchError);
    return null;
  }

  // Get batch productions
  const { data: batchProductions } = await supabase
    .from('batch_productions')
    .select('production_id, position')
    .eq('batch_id', id)
    .order('position', { ascending: true });

  if (!batchProductions || batchProductions.length === 0) {
    return { ...batch, productions: [] };
  }

  // Get actual productions
  const productionIds = batchProductions.map(
    (bp: { production_id: string; position: number | null }) => bp.production_id
  );
  const { data: productions } = await supabase
    .from('influencer_productions')
    .select('*')
    .in('id', productionIds);

  // Sort by position
  const productionMap = new Map(
    productions?.map((p: InfluencerProduction) => [p.id, p]) || []
  );
  const sortedProductions = batchProductions
    .map((bp: { production_id: string; position: number | null }) =>
      productionMap.get(bp.production_id)
    )
    .filter(Boolean) as InfluencerProduction[];

  return { ...batch, productions: sortedProductions };
}

/**
 * Get user's batches
 */
export async function getUserBatches(
  workspaceId: string,
  filters?: BatchFilters
): Promise<ProductionBatch[]> {
  const supabase = getSupabaseClient();

  let query = supabase
    .from('production_batches')
    .select('*')
    .eq('workspace_id', workspaceId)
    .order('created_at', { ascending: false });

  if (filters?.status) {
    query = query.eq('status', filters.status);
  }

  if (filters?.influencerId) {
    query = query.eq('influencer_id', filters.influencerId);
  }

  if (filters?.limit) {
    query = query.limit(filters.limit);
  }

  if (filters?.offset) {
    query = query.range(filters.offset, filters.offset + (filters.limit || 10) - 1);
  }

  const { data, error } = await query;

  if (error) {
    console.error('Error fetching user batches:', error);
    return [];
  }

  return data || [];
}

/**
 * Update a batch
 */
export async function updateBatch(
  id: string,
  input: UpdateBatchInput
): Promise<ProductionBatch | null> {
  const supabase = getSupabaseClient();

  const updateData: ProductionBatchUpdate = {
    ...input,
    updated_at: new Date().toISOString(),
  };

  const { data, error } = await supabase
    .from('production_batches')
    .update(updateData)
    .eq('id', id)
    .select()
    .single();

  if (error) {
    console.error('Error updating batch:', error);
    return null;
  }

  return data;
}

/**
 * Add a production to a batch
 */
export async function addToBatch(
  batchId: string,
  productionId: string,
  position?: number
): Promise<boolean> {
  const supabase = getSupabaseClient();

  // Get current max position if not provided
  let finalPosition = position;
  if (finalPosition === undefined) {
    const { data: maxPosData } = await supabase
      .from('batch_productions')
      .select('position')
      .eq('batch_id', batchId)
      .order('position', { ascending: false })
      .limit(1)
      .single();

    finalPosition = (maxPosData?.position || 0) + 1;
  }

  const insertData: BatchProductionInsert = {
    batch_id: batchId,
    production_id: productionId,
    position: finalPosition,
  };

  const { error: insertError } = await supabase.from('batch_productions').insert(insertData);

  if (insertError) {
    console.error('Error adding to batch:', insertError);
    return false;
  }

  // Update batch total_productions count
  const { data: batch } = await supabase
    .from('production_batches')
    .select('total_productions')
    .eq('id', batchId)
    .single();

  await supabase
    .from('production_batches')
    .update({
      total_productions: (batch?.total_productions || 0) + 1,
      updated_at: new Date().toISOString(),
    })
    .eq('id', batchId);

  return true;
}

/**
 * Remove a production from a batch
 */
export async function removeFromBatch(batchId: string, productionId: string): Promise<boolean> {
  const supabase = getSupabaseClient();

  const { error } = await supabase
    .from('batch_productions')
    .delete()
    .eq('batch_id', batchId)
    .eq('production_id', productionId);

  if (error) {
    console.error('Error removing from batch:', error);
    return false;
  }

  // Update batch total_productions count
  const { data: batch } = await supabase
    .from('production_batches')
    .select('total_productions')
    .eq('id', batchId)
    .single();

  await supabase
    .from('production_batches')
    .update({
      total_productions: Math.max((batch?.total_productions || 1) - 1, 0),
      updated_at: new Date().toISOString(),
    })
    .eq('id', batchId);

  return true;
}

/**
 * Start processing a batch
 */
export async function startBatch(id: string): Promise<ProductionBatch | null> {
  const supabase = getSupabaseClient();

  const { data, error } = await supabase
    .from('production_batches')
    .update({
      status: 'processing',
      started_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)
    .select()
    .single();

  if (error) {
    console.error('Error starting batch:', error);
    return null;
  }

  // Queue all productions in the batch
  const { data: batchProductions } = await supabase
    .from('batch_productions')
    .select('production_id')
    .eq('batch_id', id)
    .order('position', { ascending: true });

  if (batchProductions) {
    for (const bp of batchProductions) {
      // Get production user_id and workspace_id
      const { data: production } = await supabase
        .from('influencer_productions')
        .select('user_id, workspace_id')
        .eq('id', bp.production_id)
        .single();

      if (production) {
        await addToQueue({
          user_id: production.user_id,
          workspace_id: production.workspace_id,
          production_id: bp.production_id,
        });
      }
    }
  }

  return data;
}

/**
 * Get all productions in a batch
 */
export async function getBatchProductions(batchId: string): Promise<InfluencerProduction[]> {
  const supabase = getSupabaseClient();

  // Get batch productions
  const { data: batchProductions } = await supabase
    .from('batch_productions')
    .select('production_id, position')
    .eq('batch_id', batchId)
    .order('position', { ascending: true });

  if (!batchProductions || batchProductions.length === 0) {
    return [];
  }

  // Get actual productions
  const productionIds = batchProductions.map(
    (bp: { production_id: string; position: number | null }) => bp.production_id
  );
  const { data: productions, error } = await supabase
    .from('influencer_productions')
    .select('*')
    .in('id', productionIds);

  if (error) {
    console.error('Error fetching batch productions:', error);
    return [];
  }

  // Sort by position
  const productionMap = new Map(
    productions?.map((p: InfluencerProduction) => [p.id, p]) || []
  );
  return batchProductions
    .map((bp: { production_id: string; position: number | null }) =>
      productionMap.get(bp.production_id)
    )
    .filter(Boolean) as InfluencerProduction[];
}

/**
 * Delete a batch
 */
export async function deleteBatch(id: string, workspaceId: string): Promise<boolean> {
  const supabase = getSupabaseClient();

  const { error } = await supabase.from('production_batches').delete().eq('id', id).eq('workspace_id', workspaceId);

  if (error) {
    console.error('Error deleting batch:', error);
    return false;
  }

  return true;
}

/**
 * Update batch stats (called after production completes/fails)
 */
export async function updateBatchStats(
  batchId: string,
  status: 'completed' | 'failed'
): Promise<ProductionBatch | null> {
  const supabase = getSupabaseClient();

  // Get current stats
  const { data: batch, error: fetchError } = await supabase
    .from('production_batches')
    .select('completed_productions, failed_productions, total_productions')
    .eq('id', batchId)
    .single();

  if (fetchError) {
    console.error('Error fetching batch:', fetchError);
    return null;
  }

  const updates: ProductionBatchUpdate = {
    updated_at: new Date().toISOString(),
  };

  if (status === 'completed') {
    updates.completed_productions = (batch?.completed_productions || 0) + 1;
  } else {
    updates.failed_productions = (batch?.failed_productions || 0) + 1;
  }

  // Check if batch is complete
  const totalDone =
    (updates.completed_productions || batch?.completed_productions || 0) +
    (updates.failed_productions || batch?.failed_productions || 0);

  if (totalDone >= (batch?.total_productions || 0)) {
    updates.status = 'completed';
    updates.completed_at = new Date().toISOString();
  }

  const { data, error } = await supabase
    .from('production_batches')
    .update(updates)
    .eq('id', batchId)
    .select()
    .single();

  if (error) {
    console.error('Error updating batch stats:', error);
    return null;
  }

  return data;
}

// ============================================
// Stats and Aggregations
// ============================================

/**
 * Get production statistics for a user
 */
export async function getProductionStats(workspaceId: string): Promise<ProductionStats> {
  const supabase = getSupabaseClient();

  // Get all productions for aggregation
  const { data: productions } = await supabase
    .from('influencer_productions')
    .select(
      'id, status, video_provider, aspect_ratio, total_credits_used, video_duration_seconds, started_at, completed_at'
    )
    .eq('workspace_id', workspaceId);

  const productionsList = productions || [];

  // Initialize counts
  const byStatus: Record<ProductionStatus, number> = {
    draft: 0,
    queued: 0,
    generating_audio: 0,
    generating_video: 0,
    post_processing: 0,
    completed: 0,
    failed: 0,
    cancelled: 0,
  };

  const byProvider: Record<VideoProvider, number> = {
    runway: 0,
    kling: 0,
    pika: 0,
    veo: 0,
  };

  const byAspectRatio: Record<AspectRatio, number> = {
    '9:16': 0,
    '16:9': 0,
    '1:1': 0,
    '4:5': 0,
  };

  let totalCreditsUsed = 0;
  let totalVideoDuration = 0;
  let totalProductionTime = 0;
  let completedWithTime = 0;
  let inProgress = 0;

  for (const production of productionsList) {
    // Count by status
    const status = production.status as ProductionStatus;
    if (byStatus[status] !== undefined) {
      byStatus[status] = (byStatus[status] || 0) + 1;
    }

    // Count by provider
    if (production.video_provider) {
      const provider = production.video_provider as VideoProvider;
      if (byProvider[provider] !== undefined) {
        byProvider[provider] = (byProvider[provider] || 0) + 1;
      }
    }

    // Count by aspect ratio
    const aspectRatio = production.aspect_ratio as AspectRatio;
    if (byAspectRatio[aspectRatio] !== undefined) {
      byAspectRatio[aspectRatio] = (byAspectRatio[aspectRatio] || 0) + 1;
    }

    // Sum credits
    totalCreditsUsed += production.total_credits_used || 0;

    // Sum video duration
    totalVideoDuration += production.video_duration_seconds || 0;

    // Calculate production time for completed productions
    if (
      production.status === 'completed' &&
      production.started_at &&
      production.completed_at
    ) {
      const startTime = new Date(production.started_at).getTime();
      const endTime = new Date(production.completed_at).getTime();
      totalProductionTime += (endTime - startTime) / 1000;
      completedWithTime++;
    }

    // Count in progress
    if (
      ['queued', 'generating_audio', 'generating_video', 'post_processing'].includes(
        production.status
      )
    ) {
      inProgress++;
    }
  }

  return {
    total: productionsList.length,
    byStatus,
    byProvider,
    byAspectRatio,
    completed: byStatus.completed,
    failed: byStatus.failed,
    inProgress,
    totalCreditsUsed,
    avgProductionTimeSeconds:
      completedWithTime > 0 ? totalProductionTime / completedWithTime : null,
    totalVideoDurationSeconds: totalVideoDuration,
  };
}

/**
 * Get recent completed productions
 */
export async function getRecentCompletedProductions(
  workspaceId: string,
  limit: number = 10
): Promise<InfluencerProduction[]> {
  const supabase = getSupabaseClient();

  const { data, error } = await supabase
    .from('influencer_productions')
    .select('*')
    .eq('workspace_id', workspaceId)
    .eq('status', 'completed')
    .order('completed_at', { ascending: false })
    .limit(limit);

  if (error) {
    console.error('Error fetching recent completed productions:', error);
    return [];
  }

  return data || [];
}

/**
 * Get productions in progress
 */
export async function getProductionsInProgress(
  workspaceId: string
): Promise<InfluencerProduction[]> {
  const supabase = getSupabaseClient();

  const { data, error } = await supabase
    .from('influencer_productions')
    .select('*')
    .eq('workspace_id', workspaceId)
    .in('status', ['queued', 'generating_audio', 'generating_video', 'post_processing'])
    .order('queued_at', { ascending: true });

  if (error) {
    console.error('Error fetching productions in progress:', error);
    return [];
  }

  return data || [];
}
