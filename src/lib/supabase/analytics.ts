import { getSupabaseClient } from './client';
import type { Generation } from './types';

export interface AnalyticsData {
  totalGenerations: number;
  totalVideos: number;
  totalImages: number;
  creditsUsed: number;
  creditsRemaining: number;
  generationsByDay: { date: string; count: number; type: 'video' | 'image' }[];
  generationsByModel: { model: string; count: number }[];
  generationsByStatus: { status: string; count: number }[];
  topCampaigns: { id: string; name: string; count: number }[];
  recentActivity: { date: string; action: string; details: string }[];
}

export async function getAnalytics(workspaceId: string, days: number = 30): Promise<AnalyticsData> {
  const supabase = getSupabaseClient();
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - days);

  // Get all generations for the period
  const { data: generations } = await supabase
    .from('generations')
    .select('*')
    .eq('workspace_id', workspaceId)
    .gte('created_at', startDate.toISOString())
    .order('created_at', { ascending: false });

  // Get profile for credits - look up via workspace
  const { data: profile } = await supabase
    .from('profiles')
    .select('credits')
    .eq('workspace_id', workspaceId)
    .single();

  const gens: Generation[] = generations || [];

  // Calculate stats
  const totalGenerations = gens.length;
  const totalVideos = gens.filter(g => g.type === 'video').length;
  const totalImages = gens.filter(g => g.type === 'image').length;
  const creditsUsed = gens.reduce((sum, g) => sum + (g.credits_used || 0), 0);
  const creditsRemaining = profile?.credits || 0;

  // Group by day
  const byDay: Record<string, { video: number; image: number }> = {};
  gens.forEach(g => {
    const date = (g.created_at || '').split('T')[0];
    if (!byDay[date]) byDay[date] = { video: 0, image: 0 };
    if (g.type === 'video' || g.type === 'image') byDay[date][g.type]++;
  });

  const generationsByDay: AnalyticsData['generationsByDay'] = [];
  Object.entries(byDay).forEach(([date, counts]) => {
    if (counts.video > 0) generationsByDay.push({ date, count: counts.video, type: 'video' });
    if (counts.image > 0) generationsByDay.push({ date, count: counts.image, type: 'image' });
  });

  // Group by model
  const byModel: Record<string, number> = {};
  gens.forEach(g => {
    byModel[g.model] = (byModel[g.model] || 0) + 1;
  });
  const generationsByModel = Object.entries(byModel)
    .map(([model, count]) => ({ model, count }))
    .sort((a, b) => b.count - a.count);

  // Group by status
  const byStatus: Record<string, number> = {};
  gens.forEach(g => {
    const status = g.status || 'unknown';
    byStatus[status] = (byStatus[status] || 0) + 1;
  });
  const generationsByStatus = Object.entries(byStatus)
    .map(([status, count]) => ({ status, count }));

  // Get top campaigns
  const { data: campaigns } = await supabase
    .from('campaigns')
    .select('id, name, generation_count')
    .eq('workspace_id', workspaceId)
    .order('generation_count', { ascending: false })
    .limit(5);

  const topCampaigns = (campaigns || []).map((c: { id: string; name: string; generation_count?: number }) => ({
    id: c.id,
    name: c.name,
    count: c.generation_count || 0,
  }));

  // Recent activity
  const recentActivity = gens.slice(0, 10).map(g => ({
    date: g.created_at || '',
    action: g.status === 'completed' ? 'Generated' : g.status === 'failed' ? 'Failed' : 'Processing',
    details: `${g.type === 'video' ? 'Video' : 'Image'} using ${g.model}`,
  }));

  return {
    totalGenerations,
    totalVideos,
    totalImages,
    creditsUsed,
    creditsRemaining,
    generationsByDay,
    generationsByModel,
    generationsByStatus,
    topCampaigns,
    recentActivity,
  };
}

export async function getCreditHistory(workspaceId: string, limit: number = 50) {
  const supabase = getSupabaseClient();

  const { data } = await supabase
    .from('generations')
    .select('id, type, model, credits_used, created_at, status')
    .eq('workspace_id', workspaceId)
    .gt('credits_used', 0)
    .order('created_at', { ascending: false })
    .limit(limit);

  return data || [];
}
