import { getSupabaseClient } from './client';
import type {
  CharacterVoice,
  CharacterVoiceInsert,
  CharacterVoiceUpdate,
  VoiceAudioGeneration,
  VoiceAudioGenerationInsert,
  VoiceAudioGenerationUpdate,
  CharacterVoiceWithGenerations,
  CreateVoiceInput,
  UpdateVoiceInput,
  GenerateAudioInput,
  VoiceProvider,
  VoiceStatus,
} from './voice-types';

// Re-export types for convenience
export * from './voice-types';

// ============================================
// Extended Types for Backward Compatibility
// ============================================

export interface CharacterVoiceWithCharacter extends CharacterVoice {
  character?: {
    id: string;
    name: string;
    influencer_id: string;
  };
}

// ============================================
// Voice CRUD Operations
// ============================================

/**
 * Get all voices, optionally filtered by character
 */
export async function getVoices(
  workspaceId: string,
  options?: {
    characterId?: string;
    provider?: VoiceProvider;
    status?: VoiceStatus;
    isActive?: boolean;
    limit?: number;
    offset?: number;
  }
): Promise<CharacterVoice[]> {
  const supabase = getSupabaseClient();

  let query = supabase
    .from('character_voices')
    .select('*')
    .eq('workspace_id', workspaceId)
    .order('created_at', { ascending: false });

  if (options?.characterId) {
    query = query.eq('character_id', options.characterId);
  }

  if (options?.provider) {
    query = query.eq('provider', options.provider);
  }

  if (options?.status) {
    query = query.eq('status', options.status);
  }

  if (options?.isActive !== undefined) {
    query = query.eq('is_active', options.isActive);
  }

  if (options?.limit) {
    query = query.limit(options.limit);
  }

  if (options?.offset) {
    query = query.range(options.offset, options.offset + (options.limit || 10) - 1);
  }

  const { data, error } = await query;

  if (error) {
    console.error('Error fetching voices:', error);
    return [];
  }

  return data || [];
}

/**
 * Get a single voice by ID
 */
export async function getVoice(id: string): Promise<CharacterVoice | null> {
  const supabase = getSupabaseClient();

  const { data, error } = await supabase
    .from('character_voices')
    .select('*')
    .eq('id', id)
    .single();

  if (error) {
    console.error('Error fetching voice:', error);
    return null;
  }

  return data;
}

/**
 * Get a single voice with character info
 */
export async function getVoiceWithCharacter(
  id: string
): Promise<CharacterVoiceWithCharacter | null> {
  const supabase = getSupabaseClient();

  const { data: voice, error } = await supabase
    .from('character_voices')
    .select('*')
    .eq('id', id)
    .single();

  if (error) {
    console.error('Error fetching voice:', error);
    return null;
  }

  if (!voice) return null;

  // Fetch character info
  const { data: character } = await supabase
    .from('influencer_characters')
    .select('id, name, influencer_id')
    .eq('id', voice.character_id)
    .single();

  return {
    ...voice,
    character: character || undefined,
  };
}

/**
 * Get a voice with its audio generations
 */
export async function getVoiceWithGenerations(
  id: string
): Promise<CharacterVoiceWithGenerations | null> {
  const supabase = getSupabaseClient();

  const { data: voice, error: voiceError } = await supabase
    .from('character_voices')
    .select('*')
    .eq('id', id)
    .single();

  if (voiceError) {
    console.error('Error fetching voice:', voiceError);
    return null;
  }

  const { data: generations, error: generationsError } = await supabase
    .from('voice_audio_generations')
    .select('*')
    .eq('voice_id', id)
    .order('created_at', { ascending: false });

  if (generationsError) {
    console.error('Error fetching voice generations:', generationsError);
    return { ...voice, generations: [] };
  }

  return { ...voice, generations: generations || [] };
}

/**
 * Get the active voice for a character
 */
export async function getActiveVoice(
  characterId: string
): Promise<CharacterVoice | null> {
  const supabase = getSupabaseClient();

  const { data, error } = await supabase
    .from('character_voices')
    .select('*')
    .eq('character_id', characterId)
    .eq('is_active', true)
    .single();

  if (error) {
    if (error.code === 'PGRST116') {
      // No active voice found
      return null;
    }
    console.error('Error fetching active voice:', error);
    return null;
  }

  return data;
}

/**
 * Create a new voice
 */
export async function createVoice(input: CreateVoiceInput): Promise<CharacterVoice | null> {
  const supabase = getSupabaseClient();

  const insertData: CharacterVoiceInsert = {
    character_id: input.character_id,
    user_id: input.user_id,
    workspace_id: input.workspace_id,
    provider: input.provider,
    provider_voice_id: input.provider_voice_id || null,
    name: input.name,
    voice_description: input.voice_description || null,
    creation_method: input.creation_method || 'design',
    settings: input.settings || {},
    metadata: input.metadata || {},
    voice_design_prompt: input.voice_design_prompt || null,
    sample_audio_url: input.sample_audio_url || null,
    sample_duration_seconds: input.sample_duration_seconds || null,
    is_active: input.is_active ?? false,
    status: 'active',
  };

  const { data, error } = await supabase
    .from('character_voices')
    .insert(insertData)
    .select()
    .single();

  if (error) {
    console.error('Error creating voice:', error);
    return null;
  }

  return data;
}

/**
 * Update an existing voice
 */
export async function updateVoice(
  id: string,
  input: UpdateVoiceInput
): Promise<CharacterVoice | null> {
  const supabase = getSupabaseClient();

  const updateData: CharacterVoiceUpdate = {
    ...input,
    updated_at: new Date().toISOString(),
  };

  const { data, error } = await supabase
    .from('character_voices')
    .update(updateData)
    .eq('id', id)
    .select()
    .single();

  if (error) {
    console.error('Error updating voice:', error);
    return null;
  }

  return data;
}

/**
 * Delete a voice
 */
export async function deleteVoice(id: string): Promise<boolean> {
  const supabase = getSupabaseClient();

  const { error } = await supabase
    .from('character_voices')
    .delete()
    .eq('id', id);

  if (error) {
    console.error('Error deleting voice:', error);
    return false;
  }

  return true;
}

/**
 * Set a voice as the active voice for its character
 * This will automatically unset any existing active voice (via database trigger)
 */
export async function setActiveVoice(
  characterId: string,
  voiceId: string
): Promise<boolean> {
  const supabase = getSupabaseClient();

  // First, set all voices for this character to inactive
  const { error: deactivateError } = await supabase
    .from('character_voices')
    .update({ is_active: false })
    .eq('character_id', characterId);

  if (deactivateError) {
    console.error('Error deactivating voices:', deactivateError);
    return false;
  }

  // Then set the specified voice as active
  const { error: activateError } = await supabase
    .from('character_voices')
    .update({ is_active: true, updated_at: new Date().toISOString() })
    .eq('id', voiceId);

  if (activateError) {
    console.error('Error activating voice:', activateError);
    return false;
  }

  return true;
}

// ============================================
// Audio Generation CRUD Operations
// ============================================

/**
 * Get audio generations, optionally filtered by voice
 */
export async function getAudioGenerations(
  voiceId: string,
  options?: {
    status?: string;
    limit?: number;
  }
): Promise<VoiceAudioGeneration[]> {
  const supabase = getSupabaseClient();

  let query = supabase
    .from('voice_audio_generations')
    .select('*')
    .eq('voice_id', voiceId)
    .order('created_at', { ascending: false });

  if (options?.status) {
    query = query.eq('status', options.status);
  }

  if (options?.limit) {
    query = query.limit(options.limit);
  }

  const { data, error } = await query;

  if (error) {
    console.error('Error fetching audio generations:', error);
    return [];
  }

  return data || [];
}

/**
 * Get a single audio generation by ID
 */
export async function getAudioGeneration(id: string): Promise<VoiceAudioGeneration | null> {
  const supabase = getSupabaseClient();

  const { data, error } = await supabase
    .from('voice_audio_generations')
    .select('*')
    .eq('id', id)
    .single();

  if (error) {
    console.error('Error fetching audio generation:', error);
    return null;
  }

  return data;
}

/**
 * Create a new audio generation record
 */
export async function createAudioGeneration(
  input: GenerateAudioInput
): Promise<VoiceAudioGeneration | null> {
  const supabase = getSupabaseClient();

  const insertData: VoiceAudioGenerationInsert = {
    voice_id: input.voice_id,
    user_id: input.user_id,
    text: input.text,
    script_id: input.script_id || null,
    provider: input.provider,
    status: 'pending',
    character_count: input.text.length,
  };

  const { data, error } = await supabase
    .from('voice_audio_generations')
    .insert(insertData)
    .select()
    .single();

  if (error) {
    console.error('Error creating audio generation:', error);
    return null;
  }

  return data;
}

/**
 * Update an audio generation (e.g., after TTS completes)
 */
export async function updateAudioGeneration(
  id: string,
  input: VoiceAudioGenerationUpdate
): Promise<VoiceAudioGeneration | null> {
  const supabase = getSupabaseClient();

  const { data, error } = await supabase
    .from('voice_audio_generations')
    .update(input)
    .eq('id', id)
    .select()
    .single();

  if (error) {
    console.error('Error updating audio generation:', error);
    return null;
  }

  return data;
}

/**
 * Mark an audio generation as completed
 */
export async function completeAudioGeneration(
  id: string,
  result: {
    audio_url: string;
    duration_seconds?: number;
    provider_response?: Record<string, unknown>;
    cost_cents?: number;
  }
): Promise<VoiceAudioGeneration | null> {
  return updateAudioGeneration(id, {
    status: 'completed',
    audio_url: result.audio_url,
    duration_seconds: result.duration_seconds || null,
    provider_response: result.provider_response || null,
    cost_cents: result.cost_cents || null,
    completed_at: new Date().toISOString(),
  });
}

/**
 * Mark an audio generation as failed
 */
export async function failAudioGeneration(
  id: string,
  errorMessage: string
): Promise<VoiceAudioGeneration | null> {
  return updateAudioGeneration(id, {
    status: 'failed',
    error_message: errorMessage,
    completed_at: new Date().toISOString(),
  });
}

/**
 * Delete an audio generation
 */
export async function deleteAudioGeneration(id: string): Promise<boolean> {
  const supabase = getSupabaseClient();

  const { error } = await supabase
    .from('voice_audio_generations')
    .delete()
    .eq('id', id);

  if (error) {
    console.error('Error deleting audio generation:', error);
    return false;
  }

  return true;
}

// ============================================
// Stats and Aggregations
// ============================================

/**
 * Get voice usage stats for a user
 */
export async function getVoiceStats(workspaceId: string): Promise<{
  total: number;
  byProvider: Record<VoiceProvider, number>;
  active: number;
  totalGenerations: number;
}> {
  const supabase = getSupabaseClient();

  // Get voices
  const { data: voices } = await supabase
    .from('character_voices')
    .select('id, provider, is_active')
    .eq('workspace_id', workspaceId);

  // Get total generations count
  const { count: totalGenerations } = await supabase
    .from('voice_audio_generations')
    .select('*', { count: 'exact', head: true })
    .eq('workspace_id', workspaceId);

  const voicesList = voices || [];

  // Calculate stats
  const byProvider: Record<VoiceProvider, number> = {
    elevenlabs: 0,
    minimax: 0,
    resemble: 0,
    custom: 0,
  };

  let active = 0;
  for (const voice of voicesList) {
    const provider = voice.provider as VoiceProvider;
    if (byProvider[provider] !== undefined) {
      byProvider[provider] = (byProvider[provider] || 0) + 1;
    }
    if (voice.is_active) {
      active++;
    }
  }

  return {
    total: voicesList.length,
    byProvider,
    active,
    totalGenerations: totalGenerations || 0,
  };
}

/**
 * Get recent audio generations for a character
 */
export async function getRecentCharacterAudio(
  characterId: string,
  limit: number = 10
): Promise<VoiceAudioGeneration[]> {
  const supabase = getSupabaseClient();

  // First get voice IDs for this character
  const { data: voices } = await supabase
    .from('character_voices')
    .select('id')
    .eq('character_id', characterId);

  if (!voices || voices.length === 0) {
    return [];
  }

  const voiceIds = voices.map((v: { id: string }) => v.id);

  const { data, error } = await supabase
    .from('voice_audio_generations')
    .select('*')
    .in('voice_id', voiceIds)
    .eq('status', 'completed')
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) {
    console.error('Error fetching recent character audio:', error);
    return [];
  }

  return data || [];
}

// ============================================
// Backward Compatibility Functions
// ============================================

/**
 * Get voices with character info (for voice studio page)
 */
export async function getVoicesWithCharacters(
  workspaceId: string,
  options?: {
    characterId?: string;
    provider?: VoiceProvider;
    limit?: number;
  }
): Promise<CharacterVoiceWithCharacter[]> {
  const supabase = getSupabaseClient();

  let query = supabase
    .from('character_voices')
    .select('*')
    .eq('workspace_id', workspaceId)
    .order('created_at', { ascending: false });

  if (options?.characterId) {
    query = query.eq('character_id', options.characterId);
  }

  if (options?.provider) {
    query = query.eq('provider', options.provider);
  }

  if (options?.limit) {
    query = query.limit(options.limit);
  }

  const { data: voices, error } = await query;

  if (error) {
    console.error('Error fetching voices:', error);
    return [];
  }

  if (!voices || voices.length === 0) return [];

  // Get unique character IDs
  const characterIds = [...new Set(voices.map((v: CharacterVoice) => v.character_id))];

  // Fetch character info
  const { data: characters } = await supabase
    .from('influencer_characters')
    .select('id, name, influencer_id')
    .in('id', characterIds);

  const characterMap = new Map(
    characters?.map((c: { id: string; name: string; influencer_id: string }) => [c.id, c]) || []
  );

  return voices.map((voice: CharacterVoice) => ({
    ...voice,
    character: characterMap.get(voice.character_id),
  }));
}

/**
 * Get recent audio generations with voice and character names
 */
export async function getRecentAudioGenerations(
  workspaceId: string,
  limit: number = 10
): Promise<(VoiceAudioGeneration & { voice_name?: string; character_name?: string })[]> {
  const supabase = getSupabaseClient();

  const { data: generations, error } = await supabase
    .from('voice_audio_generations')
    .select('*')
    .eq('workspace_id', workspaceId)
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) {
    console.error('Error fetching recent audio generations:', error);
    return [];
  }

  if (!generations || generations.length === 0) return [];

  // Get voice IDs
  const voiceIds = [...new Set(generations.map((g: VoiceAudioGeneration) => g.voice_id))];

  // Fetch voice and character info
  const { data: voices } = await supabase
    .from('character_voices')
    .select('id, name, character_id')
    .in('id', voiceIds);

  if (!voices) return generations;

  const characterIds = [
    ...new Set(voices.map((v: { id: string; name: string; character_id: string }) => v.character_id)),
  ];
  const { data: characters } = await supabase
    .from('influencer_characters')
    .select('id, name')
    .in('id', characterIds);

  type VoiceInfo = { id: string; name: string; character_id: string };
  type CharacterInfo = { id: string; name: string };

  const voiceMap = new Map<string, VoiceInfo>(
    voices.map((v: VoiceInfo) => [v.id, v])
  );
  const characterMap = new Map<string, CharacterInfo>(
    characters?.map((c: CharacterInfo) => [c.id, c]) || []
  );

  return generations.map((gen: VoiceAudioGeneration) => {
    const voice = voiceMap.get(gen.voice_id);
    const character = voice ? characterMap.get(voice.character_id) : undefined;
    return {
      ...gen,
      voice_name: voice?.name,
      character_name: character?.name,
    };
  });
}
