import { createClient } from '@/lib/supabase/client';

// Types
export interface WinningPattern {
  id: string;
  name: string;
  category: string;
  pattern_type: string;
  description: string;
  formula: string | null;
  when_to_use: string | null;
  visual_direction: string | null;
  example_hooks: string[];
  example_visuals: string[];
  example_copy: string[];
  industries: string[];
  price_points: string[];
  audience_temps: string[];
  created_at: string;
}

export interface HookTemplate {
  id: string;
  hook_type: string;
  name: string;
  formula: string;
  why_it_works: string | null;
  variation_levers: Record<string, unknown>;
  examples: string[];
  energy_level: number | null;
  best_for: string[];
  created_at: string;
}

export interface VisualStyle {
  id: string;
  style_name: string;
  display_name: string;
  when_to_use: string | null;
  visual_signature: Record<string, unknown>;
  prompt_template: string | null;
  example_prompts: string[];
  industries: string[];
  preview_image_url: string | null;
  created_at: string;
}

export interface CharacterPreset {
  id: string;
  name: string;
  gender: string | null;
  age_range: string | null;
  face_shape: Record<string, unknown>;
  eyes: Record<string, unknown>;
  nose: Record<string, unknown>;
  mouth_lips: Record<string, unknown>;
  skin: Record<string, unknown>;
  hair: Record<string, unknown>;
  age_build: Record<string, unknown>;
  distinctive_features: string[];
  overall_impression: string[];
  full_character_prompt: string | null;
  style_keywords: string[];
  best_for: string[];
  preview_image_url: string | null;
  created_at: string;
}

export interface SettingPreset {
  id: string;
  name: string;
  display_name: string;
  description: string;
  category: string | null;
  lighting_suggestion: string | null;
  best_for: string[];
  created_at: string;
}

export interface LightingPreset {
  id: string;
  name: string;
  display_name: string;
  description: string;
  color_temperature: string | null;
  mood: string | null;
  best_for: string[];
  created_at: string;
}

export interface UserWinningAd {
  id: string;
  user_id: string;
  workspace_id?: string | null;
  generation_id: string | null;
  hook_used: string | null;
  angle_used: string | null;
  visual_style: string | null;
  spend: number | null;
  impressions: number | null;
  clicks: number | null;
  conversions: number | null;
  revenue: number | null;
  cpa: number | null;
  roas: number | null;
  is_winner: boolean;
  winner_threshold: number;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface AdIteration {
  id: string;
  user_id: string;
  workspace_id?: string | null;
  parent_ad_id: string;
  iteration_type: 'hook' | 'visual' | 'format' | 'angle';
  generation_id: string | null;
  performance_vs_parent: number | null;
  created_at: string;
}

// Winning Patterns
export async function getWinningPatterns(filters?: {
  pattern_type?: string;
  industries?: string[];
  category?: string;
}): Promise<WinningPattern[]> {
  const supabase = createClient();
  let query = supabase.from('winning_patterns').select('*');

  if (filters?.pattern_type) {
    query = query.eq('pattern_type', filters.pattern_type);
  }
  if (filters?.industries && filters.industries.length > 0) {
    query = query.overlaps('industries', filters.industries);
  }
  if (filters?.category) {
    query = query.eq('category', filters.category);
  }

  const { data, error } = await query.order('created_at', { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function getWinningPatternByType(patternType: string): Promise<WinningPattern | null> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from('winning_patterns')
    .select('*')
    .eq('pattern_type', patternType)
    .single();

  if (error && error.code !== 'PGRST116') throw error;
  return data;
}

// Hook Templates
export async function getHookTemplates(filters?: {
  hook_type?: string;
  best_for?: string[];
}): Promise<HookTemplate[]> {
  const supabase = createClient();
  let query = supabase.from('hook_templates').select('*');

  if (filters?.hook_type) {
    query = query.eq('hook_type', filters.hook_type);
  }
  if (filters?.best_for && filters.best_for.length > 0) {
    query = query.overlaps('best_for', filters.best_for);
  }

  const { data, error } = await query.order('energy_level', { ascending: true });
  if (error) throw error;
  return data || [];
}

export async function getHookTemplateByType(hookType: string): Promise<HookTemplate | null> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from('hook_templates')
    .select('*')
    .eq('hook_type', hookType)
    .single();

  if (error && error.code !== 'PGRST116') throw error;
  return data;
}

// Visual Styles
export async function getVisualStyles(filters?: {
  industries?: string[];
}): Promise<VisualStyle[]> {
  const supabase = createClient();
  let query = supabase.from('visual_styles').select('*');

  if (filters?.industries && filters.industries.length > 0) {
    query = query.overlaps('industries', filters.industries);
  }

  const { data, error } = await query.order('display_name', { ascending: true });
  if (error) throw error;
  return data || [];
}

export async function getVisualStyleByName(styleName: string): Promise<VisualStyle | null> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from('visual_styles')
    .select('*')
    .eq('style_name', styleName)
    .single();

  if (error && error.code !== 'PGRST116') throw error;
  return data;
}

// Character Presets
export async function getCharacterPresets(filters?: {
  gender?: string;
  best_for?: string[];
}): Promise<CharacterPreset[]> {
  const supabase = createClient();
  let query = supabase.from('character_presets').select('*');

  if (filters?.gender) {
    query = query.eq('gender', filters.gender);
  }
  if (filters?.best_for && filters.best_for.length > 0) {
    query = query.overlaps('best_for', filters.best_for);
  }

  const { data, error } = await query.order('name', { ascending: true });
  if (error) throw error;
  return data || [];
}

export async function getCharacterPresetById(id: string): Promise<CharacterPreset | null> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from('character_presets')
    .select('*')
    .eq('id', id)
    .single();

  if (error && error.code !== 'PGRST116') throw error;
  return data;
}

// Setting Presets
export async function getSettingPresets(filters?: {
  category?: string;
  best_for?: string[];
}): Promise<SettingPreset[]> {
  const supabase = createClient();
  let query = supabase.from('setting_presets').select('*');

  if (filters?.category) {
    query = query.eq('category', filters.category);
  }
  if (filters?.best_for && filters.best_for.length > 0) {
    query = query.overlaps('best_for', filters.best_for);
  }

  const { data, error } = await query.order('display_name', { ascending: true });
  if (error) throw error;
  return data || [];
}

// Lighting Presets
export async function getLightingPresets(filters?: {
  best_for?: string[];
}): Promise<LightingPreset[]> {
  const supabase = createClient();
  let query = supabase.from('lighting_presets').select('*');

  if (filters?.best_for && filters.best_for.length > 0) {
    query = query.overlaps('best_for', filters.best_for);
  }

  const { data, error } = await query.order('display_name', { ascending: true });
  if (error) throw error;
  return data || [];
}

// User Winning Ads
export async function getUserWinningAds(workspaceId: string, filters?: {
  is_winner?: boolean;
  angle_used?: string;
  visual_style?: string;
}): Promise<UserWinningAd[]> {
  const supabase = createClient();
  let query = supabase
    .from('user_winning_ads')
    .select('*')
    .eq('workspace_id', workspaceId);

  if (filters?.is_winner !== undefined) {
    query = query.eq('is_winner', filters.is_winner);
  }
  if (filters?.angle_used) {
    query = query.eq('angle_used', filters.angle_used);
  }
  if (filters?.visual_style) {
    query = query.eq('visual_style', filters.visual_style);
  }

  const { data, error } = await query.order('created_at', { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function createUserWinningAd(ad: Omit<UserWinningAd, 'id' | 'created_at' | 'updated_at'>): Promise<UserWinningAd> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from('user_winning_ads')
    .insert(ad)
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function updateUserWinningAd(id: string, updates: Partial<UserWinningAd>): Promise<UserWinningAd> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from('user_winning_ads')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function markAdAsWinner(id: string, metrics: {
  spend?: number;
  impressions?: number;
  clicks?: number;
  conversions?: number;
  revenue?: number;
  cpa?: number;
  roas?: number;
}): Promise<UserWinningAd> {
  return updateUserWinningAd(id, { ...metrics, is_winner: true });
}

// Ad Iterations
export async function getAdIterations(parentAdId: string): Promise<AdIteration[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from('ad_iterations')
    .select('*')
    .eq('parent_ad_id', parentAdId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data || [];
}

export async function createAdIteration(iteration: Omit<AdIteration, 'id' | 'created_at'>): Promise<AdIteration> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from('ad_iterations')
    .insert(iteration)
    .select()
    .single();

  if (error) throw error;
  return data;
}

// Seeding functions
export async function seedWinningPatterns(patterns: Omit<WinningPattern, 'id' | 'created_at'>[]): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase
    .from('winning_patterns')
    .upsert(patterns, { onConflict: 'pattern_type' });

  if (error) throw error;
}

export async function seedHookTemplates(hooks: Omit<HookTemplate, 'id' | 'created_at'>[]): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase
    .from('hook_templates')
    .upsert(hooks, { onConflict: 'hook_type' });

  if (error) throw error;
}

export async function seedVisualStyles(styles: Omit<VisualStyle, 'id' | 'created_at'>[]): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase
    .from('visual_styles')
    .upsert(styles, { onConflict: 'style_name' });

  if (error) throw error;
}

export async function seedCharacterPresets(characters: Omit<CharacterPreset, 'id' | 'created_at'>[]): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase
    .from('character_presets')
    .insert(characters);

  if (error) throw error;
}

export async function seedSettingPresets(settings: Omit<SettingPreset, 'id' | 'created_at'>[]): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase
    .from('setting_presets')
    .upsert(settings, { onConflict: 'name' });

  if (error) throw error;
}

export async function seedLightingPresets(lightings: Omit<LightingPreset, 'id' | 'created_at'>[]): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase
    .from('lighting_presets')
    .upsert(lightings, { onConflict: 'name' });

  if (error) throw error;
}
