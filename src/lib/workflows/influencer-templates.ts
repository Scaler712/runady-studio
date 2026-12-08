import { getSupabaseClient } from '@/lib/supabase/client';
import type { InfluencerSwapImage } from './types';

export interface InfluencerTemplate {
  id: string;
  name: string;
  reference_images: Array<{
    url: string;
    analysis?: InfluencerSwapImage['analysis'];
  }>;
  generation_settings: {
    generationModel: 'z-image-turbo' | 'nano-banana-2';
    aspectRatio: '9:16' | '16:9' | '1:1';
    resolution: '1K' | '2K' | '4K';
    outputFormat: 'png' | 'jpg' | 'webp';
  };
  created_at: string;
  updated_at: string;
}

export async function saveInfluencerTemplate(
  name: string,
  referenceImages: InfluencerTemplate['reference_images'],
  generationSettings: InfluencerTemplate['generation_settings']
): Promise<string> {
  const supabase = getSupabaseClient();

  const { data, error } = await supabase
    .from('influencer_templates')
    .insert({
      name,
      reference_images: referenceImages,
      generation_settings: generationSettings,
    })
    .select('id')
    .single();

  if (error) {
    throw new Error(`Failed to save template: ${error.message}`);
  }

  return data.id;
}

export async function loadInfluencerTemplates(): Promise<InfluencerTemplate[]> {
  const supabase = getSupabaseClient();

  const { data, error } = await supabase
    .from('influencer_templates')
    .select('*')
    .order('updated_at', { ascending: false });

  if (error) {
    throw new Error(`Failed to load templates: ${error.message}`);
  }

  return (data || []) as InfluencerTemplate[];
}

export async function deleteInfluencerTemplate(templateId: string): Promise<void> {
  const supabase = getSupabaseClient();

  const { error } = await supabase
    .from('influencer_templates')
    .delete()
    .eq('id', templateId);

  if (error) {
    throw new Error(`Failed to delete template: ${error.message}`);
  }
}
