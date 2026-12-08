import { getSupabaseClient } from './client';

export interface CampaignBrief {
  id: string;
  campaign_id: string;
  
  // Business Context
  business_name: string | null;
  business_type: 'product' | 'service';
  business_description: string | null;
  target_audience: string | null;
  unique_value_proposition: string | null;
  
  // Brand Guidelines
  brand_colors: string[];
  brand_fonts: string[];
  tone_of_voice: string;
  
  // Visual References
  reference_images: string[];
  style_notes: string | null;
  
  // Product specific
  product_images: string[];
  product_name: string | null;
  product_description: string | null;
  
  // Service specific
  service_name: string | null;
  service_description: string | null;
  
  // Text Elements
  headlines: string[];
  subheadlines: string[];
  ctas: string[];
  callouts: string[];
  
  // Pricing/Offers
  price_points: string[];
  offers: string[];
  
  created_at: string;
  updated_at: string;
}

export interface CampaignBriefInsert {
  campaign_id: string;
  business_name?: string;
  business_type?: 'product' | 'service';
  business_description?: string;
  target_audience?: string;
  unique_value_proposition?: string;
  brand_colors?: string[];
  brand_fonts?: string[];
  tone_of_voice?: string;
  reference_images?: string[];
  style_notes?: string;
  product_images?: string[];
  product_name?: string;
  product_description?: string;
  service_name?: string;
  service_description?: string;
  headlines?: string[];
  subheadlines?: string[];
  ctas?: string[];
  callouts?: string[];
  price_points?: string[];
  offers?: string[];
}

export type CampaignBriefUpdate = Partial<Omit<CampaignBriefInsert, 'campaign_id'>>;

export async function getCampaignBrief(campaignId: string): Promise<CampaignBrief | null> {
  const supabase = getSupabaseClient();
  
  const { data, error } = await supabase
    .from('campaign_briefs')
    .select('*')
    .eq('campaign_id', campaignId)
    .single();
  
  if (error) {
    if (error.code === 'PGRST116') {
      return null; // No brief exists yet
    }
    console.error('Error fetching campaign brief:', error);
    return null;
  }
  
  return data;
}

export async function createCampaignBrief(data: CampaignBriefInsert): Promise<CampaignBrief | null> {
  const supabase = getSupabaseClient();
  
  const { data: brief, error } = await supabase
    .from('campaign_briefs')
    .insert({
      campaign_id: data.campaign_id,
      business_name: data.business_name || null,
      business_type: data.business_type || 'service',
      business_description: data.business_description || null,
      target_audience: data.target_audience || null,
      unique_value_proposition: data.unique_value_proposition || null,
      brand_colors: data.brand_colors || [],
      brand_fonts: data.brand_fonts || [],
      tone_of_voice: data.tone_of_voice || 'professional',
      reference_images: data.reference_images || [],
      style_notes: data.style_notes || null,
      product_images: data.product_images || [],
      product_name: data.product_name || null,
      product_description: data.product_description || null,
      service_name: data.service_name || null,
      service_description: data.service_description || null,
      headlines: data.headlines || [],
      subheadlines: data.subheadlines || [],
      ctas: data.ctas || [],
      callouts: data.callouts || [],
      price_points: data.price_points || [],
      offers: data.offers || [],
    })
    .select()
    .single();
  
  if (error) {
    console.error('Error creating campaign brief:', error);
    return null;
  }
  
  return brief;
}

export async function updateCampaignBrief(
  campaignId: string,
  data: CampaignBriefUpdate
): Promise<CampaignBrief | null> {
  const supabase = getSupabaseClient();
  
  const { data: brief, error } = await supabase
    .from('campaign_briefs')
    .update(data)
    .eq('campaign_id', campaignId)
    .select()
    .single();
  
  if (error) {
    console.error('Error updating campaign brief:', error);
    return null;
  }
  
  return brief;
}

export async function upsertCampaignBrief(data: CampaignBriefInsert): Promise<CampaignBrief | null> {
  const existing = await getCampaignBrief(data.campaign_id);
  
  if (existing) {
    const { campaign_id, ...updateData } = data;
    return updateCampaignBrief(campaign_id, updateData);
  } else {
    return createCampaignBrief(data);
  }
}

export async function deleteCampaignBrief(campaignId: string): Promise<boolean> {
  const supabase = getSupabaseClient();
  
  const { error } = await supabase
    .from('campaign_briefs')
    .delete()
    .eq('campaign_id', campaignId);
  
  if (error) {
    console.error('Error deleting campaign brief:', error);
    return false;
  }
  
  return true;
}

// Helper to generate variation matrix
export interface VariationMatrix {
  combinations: Array<{
    headline: string;
    subheadline: string;
    cta: string;
    callout: string;
  }>;
  total: number;
}

export function generateVariationMatrix(
  headlines: string[],
  subheadlines: string[],
  ctas: string[],
  callouts: string[],
  maxCombinations: number = 50
): VariationMatrix {
  const combinations: VariationMatrix['combinations'] = [];
  
  // Use defaults if arrays are empty
  const h = headlines.length > 0 ? headlines : [''];
  const s = subheadlines.length > 0 ? subheadlines : [''];
  const c = ctas.length > 0 ? ctas : [''];
  const ca = callouts.length > 0 ? callouts : [''];
  
  for (const headline of h) {
    for (const subheadline of s) {
      for (const cta of c) {
        for (const callout of ca) {
          if (combinations.length >= maxCombinations) break;
          combinations.push({ headline, subheadline, cta, callout });
        }
        if (combinations.length >= maxCombinations) break;
      }
      if (combinations.length >= maxCombinations) break;
    }
    if (combinations.length >= maxCombinations) break;
  }
  
  return {
    combinations,
    total: h.length * s.length * c.length * ca.length,
  };
}
