import { getSupabaseClient } from './client';
import type { ABTest, ABTestVariant, Generation } from './types';

export async function getABTests(userId: string): Promise<ABTest[]> {
  const supabase = getSupabaseClient();

  const { data, error } = await supabase
    .from('ab_tests')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error fetching A/B tests:', error);
    return [];
  }

  return data || [];
}

export async function getABTest(id: string): Promise<ABTest | null> {
  const supabase = getSupabaseClient();

  const { data, error } = await supabase
    .from('ab_tests')
    .select('*')
    .eq('id', id)
    .single();

  if (error) {
    console.error('Error fetching A/B test:', error);
    return null;
  }

  return data;
}

export async function getABTestWithVariants(id: string): Promise<{
  test: ABTest;
  variants: (ABTestVariant & { generation?: Generation })[];
} | null> {
  const supabase = getSupabaseClient();

  const { data: test, error: testError } = await supabase
    .from('ab_tests')
    .select('*')
    .eq('id', id)
    .single();

  if (testError || !test) {
    console.error('Error fetching A/B test:', testError);
    return null;
  }

  const { data: variants, error: variantsError } = await supabase
    .from('ab_test_variants')
    .select(`
      *,
      generations:generation_id (*)
    `)
    .eq('ab_test_id', id)
    .order('created_at', { ascending: true });

  if (variantsError) {
    console.error('Error fetching variants:', variantsError);
    return { test, variants: [] };
  }

  return {
    test,
    variants: (variants || []).map((v: ABTestVariant & { generations?: Generation }) => ({
      ...v,
      generation: v.generations as unknown as Generation,
    })),
  };
}

export async function createABTest(
  userId: string,
  name: string,
  description?: string
): Promise<ABTest | null> {
  const supabase = getSupabaseClient();

  const { data, error } = await supabase
    .from('ab_tests')
    .insert({
      user_id: userId,
      name,
      description,
      status: 'draft',
    })
    .select()
    .single();

  if (error) {
    console.error('Error creating A/B test:', error);
    return null;
  }

  return data;
}

export async function updateABTest(
  id: string,
  updates: Partial<ABTest>
): Promise<ABTest | null> {
  const supabase = getSupabaseClient();

  const { data, error } = await supabase
    .from('ab_tests')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single();

  if (error) {
    console.error('Error updating A/B test:', error);
    return null;
  }

  return data;
}

export async function deleteABTest(id: string): Promise<boolean> {
  const supabase = getSupabaseClient();

  // Delete variants first
  await supabase.from('ab_test_variants').delete().eq('ab_test_id', id);

  const { error } = await supabase
    .from('ab_tests')
    .delete()
    .eq('id', id);

  if (error) {
    console.error('Error deleting A/B test:', error);
    return false;
  }

  return true;
}

export async function addVariant(
  abTestId: string,
  generationId: string,
  name: string
): Promise<ABTestVariant | null> {
  const supabase = getSupabaseClient();

  const { data, error } = await supabase
    .from('ab_test_variants')
    .insert({
      ab_test_id: abTestId,
      generation_id: generationId,
      name,
    })
    .select()
    .single();

  if (error) {
    console.error('Error adding variant:', error);
    return null;
  }

  return data;
}

export async function updateVariant(
  id: string,
  updates: Partial<ABTestVariant>
): Promise<ABTestVariant | null> {
  const supabase = getSupabaseClient();

  const { data, error } = await supabase
    .from('ab_test_variants')
    .update(updates)
    .eq('id', id)
    .select()
    .single();

  if (error) {
    console.error('Error updating variant:', error);
    return null;
  }

  return data;
}

export async function removeVariant(id: string): Promise<boolean> {
  const supabase = getSupabaseClient();

  const { error } = await supabase
    .from('ab_test_variants')
    .delete()
    .eq('id', id);

  if (error) {
    console.error('Error removing variant:', error);
    return false;
  }

  return true;
}

export async function updateVariantMetrics(
  id: string,
  metrics: { impressions?: number; clicks?: number; conversions?: number }
): Promise<boolean> {
  const supabase = getSupabaseClient();

  const { data: current } = await supabase
    .from('ab_test_variants')
    .select('impressions, clicks, conversions')
    .eq('id', id)
    .single();

  if (!current) return false;

  const { error } = await supabase
    .from('ab_test_variants')
    .update({
      impressions: (current.impressions || 0) + (metrics.impressions || 0),
      clicks: (current.clicks || 0) + (metrics.clicks || 0),
      conversions: (current.conversions || 0) + (metrics.conversions || 0),
    })
    .eq('id', id);

  if (error) {
    console.error('Error updating metrics:', error);
    return false;
  }

  return true;
}

export async function declareWinner(testId: string, variantId: string): Promise<boolean> {
  const supabase = getSupabaseClient();

  const { error } = await supabase
    .from('ab_tests')
    .update({
      status: 'completed',
      winner_id: variantId,
      updated_at: new Date().toISOString(),
    })
    .eq('id', testId);

  if (error) {
    console.error('Error declaring winner:', error);
    return false;
  }

  return true;
}

export function calculateCTR(clicks: number, impressions: number): number {
  if (impressions === 0) return 0;
  return (clicks / impressions) * 100;
}

export function calculateConversionRate(conversions: number, clicks: number): number {
  if (clicks === 0) return 0;
  return (conversions / clicks) * 100;
}
