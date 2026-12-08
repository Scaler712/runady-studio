import { getSupabaseClient } from './client';
import type {
  Influencer,
  InfluencerInsert,
  InfluencerUpdate,
  InfluencerCharacter,
  InfluencerCharacterInsert,
  InfluencerCharacterUpdate,
  InfluencerCharacterImage,
  InfluencerCharacterImageInsert,
  InfluencerCharacterImageUpdate,
  AvatarResearch,
  AvatarResearchInsert,
  AvatarResearchUpdate,
  NicheValidation,
  NicheValidationInsert,
  NicheValidationUpdate,
  InfluencerWithCharacters,
  InfluencerCharacterWithImages,
  InfluencerFull,
} from './influencer-types';

// Re-export types for convenience
export * from './influencer-types';


// Helper to generate a unique ID
export function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

// ============================================
// Influencer CRUD Operations
// ============================================

export async function createInfluencer(data: InfluencerInsert): Promise<Influencer | null> {
  const supabase = getSupabaseClient();

  const { data: influencer, error } = await supabase
    .from('influencers')
    .insert(data)
    .select()
    .single();

  if (error) {
    console.error('Error creating influencer:', error);
    return null;
  }

  return influencer;
}

export async function getInfluencers(
  workspaceId: string,
  options?: {
    status?: string;
    nicheCategory?: string;
    limit?: number;
    offset?: number;
  }
): Promise<Influencer[]> {
  const supabase = getSupabaseClient();

  let query = supabase
    .from('influencers')
    .select('*')
    .eq('workspace_id', workspaceId)
    .order('created_at', { ascending: false });

  if (options?.status) {
    query = query.eq('status', options.status);
  }

  if (options?.nicheCategory) {
    query = query.eq('niche_category', options.nicheCategory);
  }

  if (options?.limit) {
    query = query.limit(options.limit);
  }

  if (options?.offset) {
    query = query.range(options.offset, options.offset + (options.limit || 10) - 1);
  }

  const { data, error } = await query;

  if (error) {
    console.error('Error fetching influencers:', error);
    return [];
  }

  return data || [];
}

export async function getInfluencer(id: string): Promise<Influencer | null> {
  const supabase = getSupabaseClient();

  const { data, error } = await supabase
    .from('influencers')
    .select('*')
    .eq('id', id)
    .single();

  if (error) {
    console.error('Error fetching influencer:', error);
    return null;
  }

  return data;
}

export async function getInfluencerWithCharacters(id: string): Promise<InfluencerWithCharacters | null> {
  const supabase = getSupabaseClient();

  const { data: influencer, error: influencerError } = await supabase
    .from('influencers')
    .select('*')
    .eq('id', id)
    .single();

  if (influencerError) {
    console.error('Error fetching influencer:', influencerError);
    return null;
  }

  const { data: characters, error: charactersError } = await supabase
    .from('influencer_characters')
    .select('*')
    .eq('influencer_id', id)
    .order('created_at', { ascending: false });

  if (charactersError) {
    console.error('Error fetching characters:', charactersError);
    return { ...influencer, characters: [] };
  }

  return { ...influencer, characters: characters || [] };
}

export async function getInfluencerFull(id: string): Promise<InfluencerFull | null> {
  const supabase = getSupabaseClient();

  // Get influencer
  const { data: influencer, error: influencerError } = await supabase
    .from('influencers')
    .select('*')
    .eq('id', id)
    .single();

  if (influencerError) {
    console.error('Error fetching influencer:', influencerError);
    return null;
  }

  // Get characters with images
  const { data: characters, error: charactersError } = await supabase
    .from('influencer_characters')
    .select('*')
    .eq('influencer_id', id)
    .order('created_at', { ascending: false });

  const charactersWithImages: InfluencerCharacterWithImages[] = [];

  if (!charactersError && characters && characters.length > 0) {
    // Batch load all images for all characters in a single query
    const typedCharacters = characters as InfluencerCharacter[];
    const characterIds = typedCharacters.map((c) => c.id);
    const { data: allImages } = await supabase
      .from('influencer_character_images')
      .select('*')
      .in('character_id', characterIds)
      .order('created_at', { ascending: false });

    // Group images by character_id
    const imagesByCharacter = new Map<string, InfluencerCharacterImage[]>();
    for (const image of (allImages || []) as InfluencerCharacterImage[]) {
      const existing = imagesByCharacter.get(image.character_id) || [];
      existing.push(image);
      imagesByCharacter.set(image.character_id, existing);
    }

    // Map characters with their images
    for (const character of typedCharacters) {
      charactersWithImages.push({
        ...character,
        images: imagesByCharacter.get(character.id) || [],
      });
    }
  }

  // Get research + validations in parallel (independent queries)
  const [{ data: research }, { data: validations }] = await Promise.all([
    supabase
      .from('avatar_research')
      .select('*')
      .eq('influencer_id', id)
      .order('created_at', { ascending: false }),
    supabase
      .from('niche_validations')
      .select('*')
      .eq('influencer_id', id)
      .order('created_at', { ascending: false }),
  ]);

  return {
    ...influencer,
    characters: charactersWithImages,
    research: research || [],
    validations: validations || [],
  };
}

export async function updateInfluencer(
  id: string,
  data: InfluencerUpdate
): Promise<Influencer | null> {
  const supabase = getSupabaseClient();

  const { data: influencer, error } = await supabase
    .from('influencers')
    .update(data)
    .eq('id', id)
    .select()
    .single();

  if (error) {
    console.error('Error updating influencer:', error);
    return null;
  }

  return influencer;
}

export async function deleteInfluencer(id: string): Promise<boolean> {
  const supabase = getSupabaseClient();

  const { error } = await supabase
    .from('influencers')
    .delete()
    .eq('id', id);

  if (error) {
    console.error('Error deleting influencer:', error);
    return false;
  }

  return true;
}

// ============================================
// Character CRUD Operations
// ============================================

export async function createCharacter(data: InfluencerCharacterInsert): Promise<InfluencerCharacter | null> {
  const supabase = getSupabaseClient();

  const { data: character, error } = await supabase
    .from('influencer_characters')
    .insert(data)
    .select()
    .single();

  if (error) {
    console.error('Error creating character:', error);
    return null;
  }

  return character;
}

export async function getCharacters(
  influencerId: string,
  options?: {
    isActive?: boolean;
    limit?: number;
  }
): Promise<InfluencerCharacter[]> {
  const supabase = getSupabaseClient();

  let query = supabase
    .from('influencer_characters')
    .select('*')
    .eq('influencer_id', influencerId)
    .order('created_at', { ascending: false });

  if (options?.isActive !== undefined) {
    query = query.eq('is_active', options.isActive);
  }

  if (options?.limit) {
    query = query.limit(options.limit);
  }

  const { data, error } = await query;

  if (error) {
    console.error('Error fetching characters:', error);
    return [];
  }

  return data || [];
}

export async function getCharacter(id: string): Promise<InfluencerCharacter | null> {
  const supabase = getSupabaseClient();

  const { data, error } = await supabase
    .from('influencer_characters')
    .select('*')
    .eq('id', id)
    .single();

  if (error) {
    console.error('Error fetching character:', error);
    return null;
  }

  return data;
}

export async function getCharacterWithImages(id: string): Promise<InfluencerCharacterWithImages | null> {
  const supabase = getSupabaseClient();

  const { data: character, error: characterError } = await supabase
    .from('influencer_characters')
    .select('*')
    .eq('id', id)
    .single();

  if (characterError) {
    console.error('Error fetching character:', characterError);
    return null;
  }

  const { data: images, error: imagesError } = await supabase
    .from('influencer_character_images')
    .select('*')
    .eq('character_id', id)
    .order('created_at', { ascending: false });

  if (imagesError) {
    console.error('Error fetching character images:', imagesError);
    return { ...character, images: [] };
  }

  return { ...character, images: images || [] };
}

export async function updateCharacter(
  id: string,
  data: InfluencerCharacterUpdate
): Promise<InfluencerCharacter | null> {
  const supabase = getSupabaseClient();

  const { data: character, error } = await supabase
    .from('influencer_characters')
    .update(data)
    .eq('id', id)
    .select()
    .single();

  if (error) {
    console.error('Error updating character:', error);
    return null;
  }

  return character;
}

export async function deleteCharacter(id: string): Promise<boolean> {
  const supabase = getSupabaseClient();

  const { error } = await supabase
    .from('influencer_characters')
    .delete()
    .eq('id', id);

  if (error) {
    console.error('Error deleting character:', error);
    return false;
  }

  return true;
}

export async function setActiveCharacter(
  influencerId: string,
  characterId: string
): Promise<boolean> {
  const supabase = getSupabaseClient();

  // First, set all characters for this influencer to inactive
  const { error: deactivateError } = await supabase
    .from('influencer_characters')
    .update({ is_active: false })
    .eq('influencer_id', influencerId);

  if (deactivateError) {
    console.error('Error deactivating characters:', deactivateError);
    return false;
  }

  // Then set the specified character as active
  const { error: activateError } = await supabase
    .from('influencer_characters')
    .update({ is_active: true })
    .eq('id', characterId);

  if (activateError) {
    console.error('Error activating character:', activateError);
    return false;
  }

  return true;
}

// ============================================
// Character Image CRUD Operations
// ============================================

export async function createCharacterImage(
  data: InfluencerCharacterImageInsert
): Promise<InfluencerCharacterImage | null> {
  const supabase = getSupabaseClient();

  // If this is set as primary, unset other primary images first
  if (data.is_primary) {
    await supabase
      .from('influencer_character_images')
      .update({ is_primary: false })
      .eq('character_id', data.character_id);
  }

  const { data: image, error } = await supabase
    .from('influencer_character_images')
    .insert(data)
    .select()
    .single();

  if (error) {
    console.error('Error creating character image:', error);
    return null;
  }

  return image;
}

export async function getCharacterImages(
  characterId: string,
  options?: {
    imageType?: string;
    isPrimary?: boolean;
    limit?: number;
  }
): Promise<InfluencerCharacterImage[]> {
  const supabase = getSupabaseClient();

  let query = supabase
    .from('influencer_character_images')
    .select('*')
    .eq('character_id', characterId)
    .order('created_at', { ascending: false });

  if (options?.imageType) {
    query = query.eq('image_type', options.imageType);
  }

  if (options?.isPrimary !== undefined) {
    query = query.eq('is_primary', options.isPrimary);
  }

  if (options?.limit) {
    query = query.limit(options.limit);
  }

  const { data, error } = await query;

  if (error) {
    console.error('Error fetching character images:', error);
    return [];
  }

  return data || [];
}

export async function updateCharacterImage(
  id: string,
  data: InfluencerCharacterImageUpdate
): Promise<InfluencerCharacterImage | null> {
  const supabase = getSupabaseClient();

  const { data: image, error } = await supabase
    .from('influencer_character_images')
    .update(data)
    .eq('id', id)
    .select()
    .single();

  if (error) {
    console.error('Error updating character image:', error);
    return null;
  }

  return image;
}

export async function deleteCharacterImage(id: string): Promise<boolean> {
  const supabase = getSupabaseClient();

  const { error } = await supabase
    .from('influencer_character_images')
    .delete()
    .eq('id', id);

  if (error) {
    console.error('Error deleting character image:', error);
    return false;
  }

  return true;
}

export async function setPrimaryCharacterImage(
  characterId: string,
  imageId: string
): Promise<boolean> {
  const supabase = getSupabaseClient();

  // Unset all primary images for this character
  const { error: unsetError } = await supabase
    .from('influencer_character_images')
    .update({ is_primary: false })
    .eq('character_id', characterId);

  if (unsetError) {
    console.error('Error unsetting primary images:', unsetError);
    return false;
  }

  // Set the specified image as primary
  const { error: setError } = await supabase
    .from('influencer_character_images')
    .update({ is_primary: true })
    .eq('id', imageId);

  if (setError) {
    console.error('Error setting primary image:', setError);
    return false;
  }

  return true;
}

// ============================================
// Avatar Research CRUD Operations
// ============================================

export async function createAvatarResearch(data: AvatarResearchInsert): Promise<AvatarResearch | null> {
  const supabase = getSupabaseClient();

  const { data: research, error } = await supabase
    .from('avatar_research')
    .insert(data)
    .select()
    .single();

  if (error) {
    console.error('Error creating avatar research:', error);
    return null;
  }

  return research;
}

export async function getAvatarResearch(id: string): Promise<AvatarResearch | null> {
  const supabase = getSupabaseClient();

  const { data, error } = await supabase
    .from('avatar_research')
    .select('*')
    .eq('id', id)
    .single();

  if (error) {
    console.error('Error fetching avatar research:', error);
    return null;
  }

  return data;
}

export async function getAvatarResearchByInfluencer(influencerId: string): Promise<AvatarResearch[]> {
  const supabase = getSupabaseClient();

  const { data, error } = await supabase
    .from('avatar_research')
    .select('*')
    .eq('influencer_id', influencerId)
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error fetching avatar research:', error);
    return [];
  }

  return data || [];
}

export async function getAvatarResearchByUser(
  workspaceId: string,
  options?: {
    status?: string;
    limit?: number;
  }
): Promise<AvatarResearch[]> {
  const supabase = getSupabaseClient();

  let query = supabase
    .from('avatar_research')
    .select('*')
    .eq('workspace_id', workspaceId)
    .order('created_at', { ascending: false });

  if (options?.status) {
    query = query.eq('status', options.status);
  }

  if (options?.limit) {
    query = query.limit(options.limit);
  }

  const { data, error } = await query;

  if (error) {
    console.error('Error fetching avatar research:', error);
    return [];
  }

  return data || [];
}

export async function updateAvatarResearch(
  id: string,
  data: AvatarResearchUpdate
): Promise<AvatarResearch | null> {
  const supabase = getSupabaseClient();

  const { data: research, error } = await supabase
    .from('avatar_research')
    .update(data)
    .eq('id', id)
    .select()
    .single();

  if (error) {
    console.error('Error updating avatar research:', error);
    return null;
  }

  return research;
}

export async function deleteAvatarResearch(id: string): Promise<boolean> {
  const supabase = getSupabaseClient();

  const { error } = await supabase
    .from('avatar_research')
    .delete()
    .eq('id', id);

  if (error) {
    console.error('Error deleting avatar research:', error);
    return false;
  }

  return true;
}

// ============================================
// Niche Validation CRUD Operations
// ============================================

export async function createNicheValidation(data: NicheValidationInsert): Promise<NicheValidation | null> {
  const supabase = getSupabaseClient();

  const { data: validation, error } = await supabase
    .from('niche_validations')
    .insert(data)
    .select()
    .single();

  if (error) {
    console.error('Error creating niche validation:', error);
    return null;
  }

  return validation;
}

export async function getNicheValidation(id: string): Promise<NicheValidation | null> {
  const supabase = getSupabaseClient();

  const { data, error } = await supabase
    .from('niche_validations')
    .select('*')
    .eq('id', id)
    .single();

  if (error) {
    console.error('Error fetching niche validation:', error);
    return null;
  }

  return data;
}

export async function getNicheValidations(
  workspaceId: string,
  options?: {
    status?: string;
    influencerId?: string;
    limit?: number;
  }
): Promise<NicheValidation[]> {
  const supabase = getSupabaseClient();

  let query = supabase
    .from('niche_validations')
    .select('*')
    .eq('workspace_id', workspaceId)
    .order('created_at', { ascending: false });

  if (options?.status) {
    query = query.eq('status', options.status);
  }

  if (options?.influencerId) {
    query = query.eq('influencer_id', options.influencerId);
  }

  if (options?.limit) {
    query = query.limit(options.limit);
  }

  const { data, error } = await query;

  if (error) {
    console.error('Error fetching niche validations:', error);
    return [];
  }

  return data || [];
}

export async function updateNicheValidation(
  id: string,
  data: NicheValidationUpdate
): Promise<NicheValidation | null> {
  const supabase = getSupabaseClient();

  const { data: validation, error } = await supabase
    .from('niche_validations')
    .update(data)
    .eq('id', id)
    .select()
    .single();

  if (error) {
    console.error('Error updating niche validation:', error);
    return null;
  }

  return validation;
}

export async function deleteNicheValidation(id: string): Promise<boolean> {
  const supabase = getSupabaseClient();

  const { error } = await supabase
    .from('niche_validations')
    .delete()
    .eq('id', id);

  if (error) {
    console.error('Error deleting niche validation:', error);
    return false;
  }

  return true;
}

// ============================================
// Stats and Aggregations
// ============================================

export async function getInfluencerStats(workspaceId: string): Promise<{
  total: number;
  active: number;
  draft: number;
  byCategory: Record<string, number>;
}> {
  const supabase = getSupabaseClient();

  const { data } = await supabase
    .from('influencers')
    .select('id, status, niche_category')
    .eq('workspace_id', workspaceId);

  const influencers: Array<{ id: string; status: string; niche_category: string | null }> = data || [];

  const total = influencers.length;
  const active = influencers.filter((i) => i.status === 'active').length;
  const draft = influencers.filter((i) => i.status === 'draft').length;

  const byCategory: Record<string, number> = {};
  for (const influencer of influencers) {
    const category = influencer.niche_category || 'uncategorized';
    byCategory[category] = (byCategory[category] || 0) + 1;
  }

  return { total, active, draft, byCategory };
}

