import { getSupabaseClient } from './client';
import { createClient } from '@supabase/supabase-js';

export interface UserApiKeys {
  openai?: string;
  anthropic?: string;
  elevenlabs?: string;
  minimax?: string;
  fal?: string;
  kie?: string;
}

// Client-side: Save API keys for the current user
export async function saveUserApiKeys(keys: UserApiKeys): Promise<{ success: boolean; error?: string }> {
  const supabase = getSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  
  if (!user) {
    return { success: false, error: 'Not authenticated' };
  }

  // Upsert into user_api_keys table
  const { error } = await supabase
    .from('user_api_keys')
    .upsert({
      user_id: user.id,
      openai_key: keys.openai || null,
      anthropic_key: keys.anthropic || null,
      elevenlabs_key: keys.elevenlabs || null,
      minimax_key: keys.minimax || null,
      fal_key: keys.fal || null,
      kie_key: keys.kie || null,
      updated_at: new Date().toISOString(),
    }, {
      onConflict: 'user_id'
    });

  if (error) {
    console.error('Error saving API keys:', error);
    return { success: false, error: error.message };
  }

  return { success: true };
}

// Client-side: Get API keys for the current user
export async function getUserApiKeys(): Promise<UserApiKeys | null> {
  const supabase = getSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  
  if (!user) {
    return null;
  }

  const { data, error } = await supabase
    .from('user_api_keys')
    .select('openai_key, anthropic_key, elevenlabs_key, minimax_key, fal_key, kie_key')
    .eq('user_id', user.id)
    .single();

  if (error || !data) {
    return null;
  }

  return {
    openai: data.openai_key || undefined,
    anthropic: data.anthropic_key || undefined,
    elevenlabs: data.elevenlabs_key || undefined,
    minimax: data.minimax_key || undefined,
    fal: data.fal_key || undefined,
    kie: data.kie_key || undefined,
  };
}

// Server-side: Get API keys for a user by ID (for use in API routes)
export async function getServerUserApiKeys(userId: string): Promise<UserApiKeys | null> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !supabaseServiceKey) {
    console.error('Missing Supabase credentials');
    return null;
  }

  const supabase = createClient(supabaseUrl, supabaseServiceKey);

  const { data, error } = await supabase
    .from('user_api_keys')
    .select('openai_key, anthropic_key, elevenlabs_key, minimax_key, fal_key, kie_key')
    .eq('user_id', userId)
    .single();

  if (error || !data) {
    return null;
  }

  return {
    openai: data.openai_key || undefined,
    anthropic: data.anthropic_key || undefined,
    elevenlabs: data.elevenlabs_key || undefined,
    minimax: data.minimax_key || undefined,
    fal: data.fal_key || undefined,
    kie: data.kie_key || undefined,
  };
}

// Check if user has required API key
export function hasRequiredKey(keys: UserApiKeys | null, required: keyof UserApiKeys): boolean {
  return !!(keys && keys[required]);
}
