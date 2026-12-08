'use client';

import { useState, useEffect } from 'react';
import {
  Plus,
  Users,
  Sparkles,
  Loader2,
  Bot,
  Target,
  BookOpen,
  AlertTriangle,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useWorkspace } from '@/context/workspace-context';
import { InfluencerDashboard } from '@/components/influencer-dashboard';
import { InfluencerOnboarding } from '@/components/influencer-onboarding';
import {
  type Influencer,
  getInfluencers,
  getCharacters,
  deleteInfluencer,
  updateInfluencer,
  getNicheValidations,
} from '@/lib/supabase/influencers';
import { getVoices } from '@/lib/supabase/voices';
import { getUserScripts } from '@/lib/supabase/scripts';
import {
  PageContainer,
  PageHeader,
  StatGrid,
  StatCard,
  SecondaryButton,
  PrimaryButton,
} from '@/components/ui/influencer-ui';

export default function InfluencersPage() {
  const { user } = useAuth();
  const { workspaceId } = useWorkspace();
  const [influencers, setInfluencers] = useState<Influencer[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [completedSteps, setCompletedSteps] = useState<string[]>([]);
  const [showOnboarding, setShowOnboarding] = useState(true);

  useEffect(() => {
    if (user && workspaceId) {
      loadInfluencers();
    }
  }, [user, workspaceId]);

  const loadInfluencers = async () => {
    if (!user || !workspaceId) return;
    setIsLoading(true);
    setError(null);

    try {
      // Load influencers
      const data = await getInfluencers(workspaceId);
      setInfluencers(data);

      // Determine completed onboarding steps
      const steps: string[] = [];

      // Check niche validations
      const validations = await getNicheValidations(workspaceId, { limit: 1 });
      if (validations.length > 0) {
        steps.push('niche');
      }

      // Check characters (look for actual characters, not just influencers)
      let hasCharacters = false;
      for (const influencer of data) {
        const chars = await getCharacters(influencer.id, { limit: 1 });
        if (chars.length > 0) {
          hasCharacters = true;
          break;
        }
      }
      if (hasCharacters) {
        steps.push('character');
      }

      // Check scripts
      const scripts = await getUserScripts(workspaceId, { limit: 1 });
      if (scripts.length > 0) {
        steps.push('script');
      }

      // Check voices
      const voices = await getVoices(workspaceId, { limit: 1 });
      if (voices.length > 0) {
        steps.push('voice');
      }

      // For production, we'd check productions too
      // For now, if they have all the above, we assume they can produce
      if (steps.includes('character') && steps.includes('script') && steps.includes('voice')) {
        steps.push('produce');
      }

      setCompletedSteps(steps);
    } catch (err) {
      console.error('Error loading data:', err);
      setError('Failed to load influencer data. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    const success = await deleteInfluencer(id);
    if (success) {
      setInfluencers(influencers.filter((i) => i.id !== id));
    }
  };

  const handleStatusToggle = async (id: string, newStatus: 'active' | 'paused') => {
    const updated = await updateInfluencer(id, { status: newStatus });
    if (updated) {
      setInfluencers(influencers.map((i) => (i.id === id ? updated : i)));
    }
  };

  return (
    <PageContainer>
      {/* Header */}
      <PageHeader
        title="AI Influencers"
        description="Create and manage AI-powered influencer personas"
      >
        <SecondaryButton href="/influencers/characters/library" icon={BookOpen}>
          Character Library
        </SecondaryButton>
        <SecondaryButton href="/influencers/niche" icon={Target}>
          Niche Lab
        </SecondaryButton>
        <PrimaryButton href="/influencers/characters/new" icon={Plus}>
          New Influencer
        </PrimaryButton>
      </PageHeader>

      {/* Onboarding - show for new users */}
      {!isLoading && showOnboarding && completedSteps.length < 5 && (
        <InfluencerOnboarding
          completedSteps={completedSteps}
          onDismiss={() => setShowOnboarding(false)}
        />
      )}

      {/* Quick Stats */}
      <StatGrid columns={3}>
        <StatCard
          icon={Bot}
          iconColor="info"
          value={influencers.length}
          label="Total Influencers"
        />
        <StatCard
          icon={Users}
          iconColor="success"
          value={influencers.filter((i) => i.status === 'active').length}
          label="Active"
        />
        <StatCard
          icon={Sparkles}
          iconColor="info"
          value={influencers.filter((i) => i.status === 'draft').length}
          label="In Draft"
        />
      </StatGrid>

      {/* Loading State */}
      {isLoading && (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-[#9CA3AF]" />
        </div>
      )}

      {/* Error State */}
      {!isLoading && error && (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-6 mb-8">
          <div className="flex items-start gap-4">
            <div className="w-10 h-10 rounded-xl bg-red-100 flex items-center justify-center flex-shrink-0">
              <AlertTriangle className="h-5 w-5 text-red-600" />
            </div>
            <div className="flex-1">
              <h3 className="font-medium text-red-900">{error}</h3>
              <p className="text-sm text-red-700 mt-1">
                Check your connection and try again.
              </p>
              <button
                onClick={loadInfluencers}
                className="mt-3 inline-flex items-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-sm font-medium rounded-lg transition-all"
              >
                <RefreshCw className="h-4 w-4" />
                Retry
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Dashboard */}
      {!isLoading && (
        <InfluencerDashboard
          influencers={influencers}
          onDelete={handleDelete}
          onStatusToggle={handleStatusToggle}
        />
      )}
    </PageContainer>
  );
}
