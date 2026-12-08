import { getSupabaseClient } from './client';
import type {
  InfluencerScript,
  InfluencerScriptInsert,
  InfluencerScriptUpdate,
  ScriptVariation,
  ScriptVariationInsert,
  ScriptGenerationLog,
  ScriptGenerationLogInsert,
  ScriptWithRelations,
  ScriptStats,
  ScriptFilters,
  ScriptValidationScores,
  CreateScriptInput,
  UpdateScriptInput,
  CreateVariationInput,
  LogGenerationInput,
  ScriptType,
  ScriptStatus,
} from './script-types';
import { calculateWordCount, calculateDuration } from './script-types';

// Re-export types for convenience
export * from './script-types';

// ============================================
// Extended Types
// ============================================

export interface ScriptWithInfluencerAndCharacter extends InfluencerScript {
  influencer?: {
    id: string;
    name: string;
    niche: string;
  };
  character?: {
    id: string;
    name: string;
    influencer_id: string;
  };
}

// ============================================
// Script CRUD Operations
// ============================================

/**
 * Create a new script
 */
export async function createScript(input: CreateScriptInput): Promise<InfluencerScript | null> {
  const supabase = getSupabaseClient();

  // Calculate full script for word count calculation (db generates full_script column automatically)
  const fullText = `${input.hook}\n\n${input.body}${input.close ? `\n\n${input.close}` : ''}`;

  // Calculate word count and duration if not provided
  const wordCount = input.word_count ?? calculateWordCount(fullText);
  const duration = input.estimated_duration_seconds ?? calculateDuration(wordCount);

  // Note: full_script is a generated column in the database, don't insert it
  // Note: topic doesn't exist in the influencer_scripts table
  const insertData: InfluencerScriptInsert = {
    user_id: input.user_id,
    workspace_id: input.workspace_id,
    influencer_id: input.influencer_id || null,
    character_id: input.character_id || null,
    title: input.title,
    script_type: input.script_type,
    hook: input.hook,
    body: input.body,
    close: input.close || null,
    niche: input.niche || null,
    life_force_appeals: input.life_force_appeals || [],
    target_emotion: input.target_emotion || null,
    reframe_used: input.reframe_used || null,
    mental_movies: input.mental_movies || null,
    cta_type: input.cta_type || null,
    cta_text: input.cta_text || null,
    offer_id: input.offer_id || null,
    word_count: wordCount,
    estimated_duration_seconds: duration,
    status: input.status || 'draft',
  };

  // Check user auth
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    throw new Error('Not authenticated - please sign in to save scripts');
  }

  // Ensure user_id matches the authenticated user
  if (insertData.user_id !== user.id) {
    console.warn('User ID mismatch:', { providedId: insertData.user_id, authUserId: user.id });
    insertData.user_id = user.id; // Use authenticated user's ID
  }

  const { data, error } = await supabase
    .from('influencer_scripts')
    .insert(insertData)
    .select()
    .single();

  if (error) {
    console.error('Error creating script:', JSON.stringify({
      message: error.message,
      code: error.code,
      details: error.details,
      hint: error.hint,
    }, null, 2));
    throw new Error(`Failed to create script: ${error.message || 'Unknown database error'}`);
  }

  return data;
}

/**
 * Get a single script by ID
 */
export async function getScript(id: string): Promise<InfluencerScript | null> {
  const supabase = getSupabaseClient();

  const { data, error } = await supabase
    .from('influencer_scripts')
    .select('*')
    .eq('id', id)
    .single();

  if (error) {
    console.error('Error fetching script:', error);
    return null;
  }

  return data;
}

/**
 * Get a script with influencer and character relations
 */
export async function getScriptWithRelations(id: string): Promise<ScriptWithRelations | null> {
  const supabase = getSupabaseClient();

  // Get script
  const { data: script, error: scriptError } = await supabase
    .from('influencer_scripts')
    .select('*')
    .eq('id', id)
    .single();

  if (scriptError) {
    console.error('Error fetching script:', scriptError);
    return null;
  }

  if (!script) return null;

  // Get variations
  const { data: variations } = await supabase
    .from('script_variations')
    .select('*')
    .eq('script_id', id)
    .order('created_at', { ascending: false });

  // Get influencer if linked
  let influencer: { id: string; name: string; niche: string } | undefined;
  if (script.influencer_id) {
    const { data: influencerData } = await supabase
      .from('influencers')
      .select('id, name, niche')
      .eq('id', script.influencer_id)
      .single();
    influencer = influencerData || undefined;
  }

  // Get character if linked
  let character: { id: string; name: string; influencer_id: string } | undefined;
  if (script.character_id) {
    const { data: characterData } = await supabase
      .from('influencer_characters')
      .select('id, name, influencer_id')
      .eq('id', script.character_id)
      .single();
    character = characterData || undefined;
  }

  return {
    ...script,
    influencer,
    character,
    variations: variations || [],
  };
}

/**
 * Get all scripts for a user with optional filters
 */
export async function getUserScripts(
  workspaceId: string,
  filters?: ScriptFilters
): Promise<InfluencerScript[]> {
  const supabase = getSupabaseClient();

  let query = supabase
    .from('influencer_scripts')
    .select('*')
    .eq('workspace_id', workspaceId)
    .order('created_at', { ascending: false });

  if (filters?.scriptType) {
    query = query.eq('script_type', filters.scriptType);
  }

  if (filters?.status) {
    query = query.eq('status', filters.status);
  }

  if (filters?.influencerId) {
    query = query.eq('influencer_id', filters.influencerId);
  }

  if (filters?.characterId) {
    query = query.eq('character_id', filters.characterId);
  }

  if (filters?.niche) {
    query = query.eq('niche', filters.niche);
  }

  if (filters?.minOverallScore !== undefined) {
    query = query.gte('overall_score', filters.minOverallScore);
  }

  if (filters?.limit) {
    query = query.limit(filters.limit);
  }

  if (filters?.offset) {
    query = query.range(filters.offset, filters.offset + (filters.limit || 10) - 1);
  }

  const { data, error } = await query;

  if (error) {
    console.error('Error fetching user scripts:', error);
    return [];
  }

  return data || [];
}

/**
 * Get all scripts for a specific influencer
 */
export async function getInfluencerScripts(
  influencerId: string,
  filters?: Omit<ScriptFilters, 'influencerId'>
): Promise<InfluencerScript[]> {
  const supabase = getSupabaseClient();

  let query = supabase
    .from('influencer_scripts')
    .select('*')
    .eq('influencer_id', influencerId)
    .order('created_at', { ascending: false });

  if (filters?.scriptType) {
    query = query.eq('script_type', filters.scriptType);
  }

  if (filters?.status) {
    query = query.eq('status', filters.status);
  }

  if (filters?.characterId) {
    query = query.eq('character_id', filters.characterId);
  }

  if (filters?.niche) {
    query = query.eq('niche', filters.niche);
  }

  if (filters?.minOverallScore !== undefined) {
    query = query.gte('overall_score', filters.minOverallScore);
  }

  if (filters?.limit) {
    query = query.limit(filters.limit);
  }

  if (filters?.offset) {
    query = query.range(filters.offset, filters.offset + (filters.limit || 10) - 1);
  }

  const { data, error } = await query;

  if (error) {
    console.error('Error fetching influencer scripts:', error);
    return [];
  }

  return data || [];
}

/**
 * Update an existing script
 */
export async function updateScript(
  id: string,
  input: UpdateScriptInput
): Promise<InfluencerScript | null> {
  const supabase = getSupabaseClient();

  // Recalculate word count and duration if content changed
  let wordCount = input.word_count;
  let duration = input.estimated_duration_seconds;

  if (input.hook !== undefined || input.body !== undefined || input.close !== undefined) {
    // Need to fetch current values to calculate
    const { data: current } = await supabase
      .from('influencer_scripts')
      .select('hook, body, close')
      .eq('id', id)
      .single();

    if (current) {
      const hook = input.hook ?? current.hook;
      const body = input.body ?? current.body;
      const close = input.close ?? current.close;
      const fullText = `${hook} ${body} ${close || ''}`;
      wordCount = wordCount ?? calculateWordCount(fullText);
      duration = duration ?? calculateDuration(wordCount);
    }
  }

  const updateData: InfluencerScriptUpdate = {
    ...input,
    word_count: wordCount,
    estimated_duration_seconds: duration,
    updated_at: new Date().toISOString(),
  };

  const { data, error } = await supabase
    .from('influencer_scripts')
    .update(updateData)
    .eq('id', id)
    .select()
    .single();

  if (error) {
    console.error('Error updating script:', error);
    return null;
  }

  return data;
}

/**
 * Delete a script
 */
export async function deleteScript(id: string): Promise<boolean> {
  const supabase = getSupabaseClient();

  const { error } = await supabase.from('influencer_scripts').delete().eq('id', id);

  if (error) {
    console.error('Error deleting script:', error);
    return false;
  }

  return true;
}

/**
 * Validate a script by setting scores
 */
export async function validateScript(
  id: string,
  scores: ScriptValidationScores,
  notes?: Record<string, unknown>
): Promise<InfluencerScript | null> {
  const supabase = getSupabaseClient();

  const updateData: InfluencerScriptUpdate = {
    hook_score: scores.hook_score ?? null,
    mental_movie_score: scores.mental_movie_score ?? null,
    reframe_score: scores.reframe_score ?? null,
    emotion_score: scores.emotion_score ?? null,
    voice_match_score: scores.voice_match_score ?? null,
    validation_notes: notes || null,
    updated_at: new Date().toISOString(),
  };

  const { data, error } = await supabase
    .from('influencer_scripts')
    .update(updateData)
    .eq('id', id)
    .select()
    .single();

  if (error) {
    console.error('Error validating script:', error);
    return null;
  }

  return data;
}

/**
 * Increment the times_used counter for a script
 */
export async function incrementTimesUsed(scriptId: string): Promise<boolean> {
  const supabase = getSupabaseClient();

  // First get current value
  const { data: current, error: fetchError } = await supabase
    .from('influencer_scripts')
    .select('times_used')
    .eq('id', scriptId)
    .single();

  if (fetchError) {
    console.error('Error fetching script:', fetchError);
    return false;
  }

  const newCount = (current?.times_used || 0) + 1;

  const { error: updateError } = await supabase
    .from('influencer_scripts')
    .update({
      times_used: newCount,
      status: 'used', // Mark as used once it's been used
      updated_at: new Date().toISOString(),
    })
    .eq('id', scriptId);

  if (updateError) {
    console.error('Error incrementing times_used:', updateError);
    return false;
  }

  return true;
}

// ============================================
// Script Variation CRUD Operations
// ============================================

/**
 * Create a new script variation
 */
export async function createVariation(input: CreateVariationInput): Promise<ScriptVariation | null> {
  const supabase = getSupabaseClient();

  const insertData: ScriptVariationInsert = {
    script_id: input.script_id,
    variation_type: input.variation_type,
    content: input.content,
    is_original: input.is_original ?? false,
  };

  const { data, error } = await supabase
    .from('script_variations')
    .insert(insertData)
    .select()
    .single();

  if (error) {
    console.error('Error creating variation:', error);
    return null;
  }

  return data;
}

/**
 * Get all variations for a script
 */
export async function getVariations(scriptId: string): Promise<ScriptVariation[]> {
  const supabase = getSupabaseClient();

  const { data, error } = await supabase
    .from('script_variations')
    .select('*')
    .eq('script_id', scriptId)
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error fetching variations:', error);
    return [];
  }

  return data || [];
}

/**
 * Get a single variation by ID
 */
export async function getVariation(id: string): Promise<ScriptVariation | null> {
  const supabase = getSupabaseClient();

  const { data, error } = await supabase
    .from('script_variations')
    .select('*')
    .eq('id', id)
    .single();

  if (error) {
    console.error('Error fetching variation:', error);
    return null;
  }

  return data;
}

/**
 * Update a variation
 */
export async function updateVariation(
  id: string,
  input: Partial<ScriptVariationInsert>
): Promise<ScriptVariation | null> {
  const supabase = getSupabaseClient();

  const { data, error } = await supabase
    .from('script_variations')
    .update(input)
    .eq('id', id)
    .select()
    .single();

  if (error) {
    console.error('Error updating variation:', error);
    return null;
  }

  return data;
}

/**
 * Delete a variation
 */
export async function deleteVariation(id: string): Promise<boolean> {
  const supabase = getSupabaseClient();

  const { error } = await supabase.from('script_variations').delete().eq('id', id);

  if (error) {
    console.error('Error deleting variation:', error);
    return false;
  }

  return true;
}

/**
 * Increment the times_used counter for a variation
 */
export async function incrementVariationTimesUsed(variationId: string): Promise<boolean> {
  const supabase = getSupabaseClient();

  // First get current value
  const { data: current, error: fetchError } = await supabase
    .from('script_variations')
    .select('times_used')
    .eq('id', variationId)
    .single();

  if (fetchError) {
    console.error('Error fetching variation:', fetchError);
    return false;
  }

  const { error: updateError } = await supabase
    .from('script_variations')
    .update({ times_used: (current?.times_used || 0) + 1 })
    .eq('id', variationId);

  if (updateError) {
    console.error('Error incrementing variation times_used:', updateError);
    return false;
  }

  return true;
}

// ============================================
// Generation Logging
// ============================================

/**
 * Log a script generation event
 */
export async function logGeneration(input: LogGenerationInput): Promise<ScriptGenerationLog | null> {
  const supabase = getSupabaseClient();

  const insertData: ScriptGenerationLogInsert = {
    user_id: input.user_id,
    influencer_id: input.influencer_id || null,
    script_type: input.script_type,
    topic: input.topic,
    additional_context: input.additional_context || null,
    scripts_generated: input.scripts_generated,
    generation_time_ms: input.generation_time_ms || null,
  };

  const { data, error } = await supabase
    .from('script_generation_logs')
    .insert(insertData)
    .select()
    .single();

  if (error) {
    console.error('Error logging generation:', error);
    return null;
  }

  return data;
}

/**
 * Get generation logs for a user
 */
export async function getGenerationLogs(
  workspaceId: string,
  options?: { limit?: number; offset?: number }
): Promise<ScriptGenerationLog[]> {
  const supabase = getSupabaseClient();

  let query = supabase
    .from('script_generation_logs')
    .select('*')
    .eq('workspace_id', workspaceId)
    .order('created_at', { ascending: false });

  if (options?.limit) {
    query = query.limit(options.limit);
  }

  if (options?.offset) {
    query = query.range(options.offset, options.offset + (options.limit || 10) - 1);
  }

  const { data, error } = await query;

  if (error) {
    console.error('Error fetching generation logs:', error);
    return [];
  }

  return data || [];
}

// ============================================
// Stats and Aggregations
// ============================================

/**
 * Get script statistics for a user
 */
export async function getScriptStats(workspaceId: string): Promise<ScriptStats> {
  const supabase = getSupabaseClient();

  // Get all scripts for aggregation
  const { data: scripts } = await supabase
    .from('influencer_scripts')
    .select(
      'id, script_type, status, overall_score, hook_score, emotion_score, times_used'
    )
    .eq('workspace_id', workspaceId);

  const scriptsList = scripts || [];

  // Initialize counts
  const byType: Record<ScriptType, number> = {
    affirmation_vision: 0,
    problem_solution: 0,
    quiet_truth: 0,
    pattern_interrupt: 0,
    story_based: 0,
    soft_bridge: 0,
    testimonial_bridge: 0,
    direct_ask: 0,
  };

  const byStatus: Record<ScriptStatus, number> = {
    draft: 0,
    approved: 0,
    used: 0,
    archived: 0,
  };

  let totalOverallScore = 0;
  let overallScoreCount = 0;
  let totalHookScore = 0;
  let hookScoreCount = 0;
  let totalEmotionScore = 0;
  let emotionScoreCount = 0;
  let totalUsed = 0;

  for (const script of scriptsList) {
    // Count by type
    const scriptType = script.script_type as ScriptType;
    if (byType[scriptType] !== undefined) {
      byType[scriptType] = (byType[scriptType] || 0) + 1;
    }

    // Count by status
    const status = script.status as ScriptStatus;
    if (byStatus[status] !== undefined) {
      byStatus[status] = (byStatus[status] || 0) + 1;
    }

    // Sum scores
    if (script.overall_score !== null) {
      totalOverallScore += script.overall_score;
      overallScoreCount++;
    }
    if (script.hook_score !== null) {
      totalHookScore += script.hook_score;
      hookScoreCount++;
    }
    if (script.emotion_score !== null) {
      totalEmotionScore += script.emotion_score;
      emotionScoreCount++;
    }

    // Sum usage
    totalUsed += script.times_used || 0;
  }

  return {
    total: scriptsList.length,
    byType,
    byStatus,
    avgOverallScore: overallScoreCount > 0 ? totalOverallScore / overallScoreCount : null,
    avgHookScore: hookScoreCount > 0 ? totalHookScore / hookScoreCount : null,
    avgEmotionScore: emotionScoreCount > 0 ? totalEmotionScore / emotionScoreCount : null,
    totalUsed,
  };
}

/**
 * Get top performing scripts for a user
 */
export async function getTopScripts(
  workspaceId: string,
  limit: number = 10
): Promise<InfluencerScript[]> {
  const supabase = getSupabaseClient();

  const { data, error } = await supabase
    .from('influencer_scripts')
    .select('*')
    .eq('workspace_id', workspaceId)
    .not('overall_score', 'is', null)
    .order('overall_score', { ascending: false })
    .limit(limit);

  if (error) {
    console.error('Error fetching top scripts:', error);
    return [];
  }

  return data || [];
}

/**
 * Get recently used scripts
 */
export async function getRecentlyUsedScripts(
  workspaceId: string,
  limit: number = 10
): Promise<InfluencerScript[]> {
  const supabase = getSupabaseClient();

  const { data, error } = await supabase
    .from('influencer_scripts')
    .select('*')
    .eq('workspace_id', workspaceId)
    .gt('times_used', 0)
    .order('updated_at', { ascending: false })
    .limit(limit);

  if (error) {
    console.error('Error fetching recently used scripts:', error);
    return [];
  }

  return data || [];
}

/**
 * Get scripts with their influencer and character info
 */
export async function getScriptsWithRelations(
  workspaceId: string,
  filters?: ScriptFilters
): Promise<ScriptWithInfluencerAndCharacter[]> {
  const supabase = getSupabaseClient();

  let query = supabase
    .from('influencer_scripts')
    .select('*')
    .eq('workspace_id', workspaceId)
    .order('created_at', { ascending: false });

  if (filters?.scriptType) {
    query = query.eq('script_type', filters.scriptType);
  }

  if (filters?.status) {
    query = query.eq('status', filters.status);
  }

  if (filters?.influencerId) {
    query = query.eq('influencer_id', filters.influencerId);
  }

  if (filters?.limit) {
    query = query.limit(filters.limit);
  }

  const { data: scripts, error } = await query;

  if (error) {
    console.error('Error fetching scripts:', error);
    return [];
  }

  if (!scripts || scripts.length === 0) return [];

  // Get unique influencer and character IDs
  const influencerIds = [
    ...new Set(scripts.map((s: InfluencerScript) => s.influencer_id).filter(Boolean)),
  ] as string[];
  const characterIds = [
    ...new Set(scripts.map((s: InfluencerScript) => s.character_id).filter(Boolean)),
  ] as string[];

  // Fetch influencers
  let influencerMap = new Map<string, { id: string; name: string; niche: string }>();
  if (influencerIds.length > 0) {
    const { data: influencers } = await supabase
      .from('influencers')
      .select('id, name, niche')
      .in('id', influencerIds);
    influencerMap = new Map(
      influencers?.map((i: { id: string; name: string; niche: string }) => [i.id, i]) || []
    );
  }

  // Fetch characters
  let characterMap = new Map<string, { id: string; name: string; influencer_id: string }>();
  if (characterIds.length > 0) {
    const { data: characters } = await supabase
      .from('influencer_characters')
      .select('id, name, influencer_id')
      .in('id', characterIds);
    characterMap = new Map(
      characters?.map((c: { id: string; name: string; influencer_id: string }) => [c.id, c]) || []
    );
  }

  // Combine data
  return scripts.map((script: InfluencerScript) => ({
    ...script,
    influencer: script.influencer_id ? influencerMap.get(script.influencer_id) : undefined,
    character: script.character_id ? characterMap.get(script.character_id) : undefined,
  }));
}

// ============================================
// Export Functions
// ============================================

/**
 * Export a script to markdown format
 */
export function exportScriptToMarkdown(script: InfluencerScript): string {
  let md = `# ${script.title}\n\n`;
  md += `**Type:** ${script.script_type.replace(/_/g, ' ')}\n`;
  if (script.niche) {
    md += `**Niche:** ${script.niche}\n`;
  }
  md += `**Status:** ${script.status}\n`;
  md += `**Created:** ${new Date(script.created_at).toLocaleDateString()}\n`;
  if (script.word_count) {
    md += `**Word Count:** ${script.word_count}\n`;
  }
  if (script.estimated_duration_seconds) {
    md += `**Est. Duration:** ${Math.ceil(script.estimated_duration_seconds / 60)} min\n`;
  }
  md += '\n';

  md += `## Hook\n\n${script.hook}\n\n`;
  md += `## Body\n\n${script.body}\n\n`;
  if (script.close) {
    md += `## Close\n\n${script.close}\n\n`;
  }

  if (script.life_force_appeals && script.life_force_appeals.length > 0) {
    md += `## Life Force Appeals\n\n`;
    script.life_force_appeals.forEach((appeal) => {
      md += `- ${appeal.replace(/_/g, ' ')}\n`;
    });
    md += '\n';
  }

  if (script.target_emotion) {
    md += `## Target Emotion\n\n${script.target_emotion}\n\n`;
  }

  if (script.reframe_used) {
    md += `## Reframe Used\n\n${script.reframe_used}\n\n`;
  }

  if (script.mental_movies && script.mental_movies.length > 0) {
    md += `## Mental Movies\n\n`;
    script.mental_movies.forEach((movie) => {
      md += `- ${movie}\n`;
    });
    md += '\n';
  }

  if (script.overall_score !== null) {
    md += `## Validation Scores\n\n`;
    if (script.hook_score !== null) md += `- Hook: ${script.hook_score}/10\n`;
    if (script.mental_movie_score !== null) md += `- Mental Movie: ${script.mental_movie_score}/10\n`;
    if (script.reframe_score !== null) md += `- Reframe: ${script.reframe_score}/10\n`;
    if (script.emotion_score !== null) md += `- Emotion: ${script.emotion_score}/10\n`;
    if (script.voice_match_score !== null) md += `- Voice Match: ${script.voice_match_score}/10\n`;
    md += `- **Overall: ${script.overall_score}/10**\n\n`;
  }

  if (script.cta_type || script.cta_text) {
    md += `## Call to Action\n\n`;
    if (script.cta_type) md += `**Type:** ${script.cta_type.replace(/_/g, ' ')}\n`;
    if (script.cta_text) md += `**Text:** ${script.cta_text}\n`;
    md += '\n';
  }

  md += `---\n\n## Full Script\n\n${script.full_script}\n`;

  return md;
}

// ============================================
// Bulk Operations
// ============================================

/**
 * Bulk update script status
 */
export async function bulkUpdateScriptStatus(
  ids: string[],
  status: ScriptStatus
): Promise<boolean> {
  const supabase = getSupabaseClient();

  const { error } = await supabase
    .from('influencer_scripts')
    .update({ status, updated_at: new Date().toISOString() })
    .in('id', ids);

  if (error) {
    console.error('Error bulk updating scripts:', error);
    return false;
  }

  return true;
}

/**
 * Bulk delete scripts
 */
export async function bulkDeleteScripts(ids: string[]): Promise<boolean> {
  const supabase = getSupabaseClient();

  const { error } = await supabase
    .from('influencer_scripts')
    .delete()
    .in('id', ids);

  if (error) {
    console.error('Error bulk deleting scripts:', error);
    return false;
  }

  return true;
}
