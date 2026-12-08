'use client';

import { useState, useEffect } from 'react';
import {
  Plus,
  Search,
  Filter,
  Loader2,
  User,
  Sparkles,
  CheckCircle2,
  Clock,
  AlertTriangle,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useWorkspace } from '@/context/workspace-context';
import { CharacterList } from '@/components/character-list';
import {
  getInfluencers,
  getCharacters,
  deleteCharacter,
  setActiveCharacter,
  type Influencer,
  type InfluencerCharacter,
} from '@/lib/supabase/influencers';
import {
  PageContainer,
  PageHeader,
  PrimaryButton,
  SearchInput,
  FilterToggle,
  EmptyState,
  TipCard,
} from '@/components/ui/influencer-ui';

type FilterStatus = 'all' | 'active' | 'draft';

export default function CharactersHubPage() {
  const { user } = useAuth();
  const { workspaceId } = useWorkspace();
  const [characters, setCharacters] = useState<(InfluencerCharacter & { primary_image_url?: string | null })[]>([]);
  const [influencers, setInfluencers] = useState<Influencer[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState<FilterStatus>('all');
  const [selectedInfluencerId, setSelectedInfluencerId] = useState<string | null>(null);

  useEffect(() => {
    if (user && workspaceId) {
      loadData();
    }
  }, [user, workspaceId]);

  const loadData = async () => {
    if (!user || !workspaceId) return;
    setIsLoading(true);
    setError(null);

    try {
      const influencersData = await getInfluencers(workspaceId);
      setInfluencers(influencersData);

      const allCharacters: (InfluencerCharacter & { primary_image_url?: string | null })[] = [];
      for (const influencer of influencersData) {
        const chars = await getCharacters(influencer.id);
        allCharacters.push(...chars);
      }
      setCharacters(allCharacters);
    } catch (err) {
      console.error('Error loading data:', err);
      setError('Failed to load characters. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    const success = await deleteCharacter(id);
    if (success) {
      setCharacters(characters.filter((c) => c.id !== id));
    }
  };

  const handleSetActive = async (characterId: string) => {
    const character = characters.find((c) => c.id === characterId);
    if (!character) return;

    const success = await setActiveCharacter(character.influencer_id, characterId);
    if (success) {
      setCharacters(
        characters.map((c) => ({
          ...c,
          is_active: c.influencer_id === character.influencer_id ? c.id === characterId : c.is_active,
        }))
      );
    }
  };

  const filteredCharacters = characters.filter((character) => {
    const matchesSearch = character.name.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus =
      filterStatus === 'all' ||
      (filterStatus === 'active' && character.is_active) ||
      (filterStatus === 'draft' && !character.is_active);
    const matchesInfluencer = !selectedInfluencerId || character.influencer_id === selectedInfluencerId;
    return matchesSearch && matchesStatus && matchesInfluencer;
  });

  const statusCounts = {
    all: characters.length,
    active: characters.filter((c) => c.is_active).length,
    draft: characters.filter((c) => !c.is_active).length,
  };

  const filterOptions = [
    { id: 'all', label: `All (${statusCounts.all})` },
    { id: 'active', label: `Active (${statusCounts.active})` },
    { id: 'draft', label: `Draft (${statusCounts.draft})` },
  ];

  return (
    <PageContainer>
      {/* Header */}
      <PageHeader
        title="Characters"
        description="Create and manage AI influencer character concepts"
      >
        <PrimaryButton href="/influencers/characters/new" icon={Plus}>
          Create Character
        </PrimaryButton>
      </PageHeader>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 mb-8">
        <SearchInput
          value={searchQuery}
          onChange={setSearchQuery}
          placeholder="Search characters..."
          icon={Search}
          className="flex-1 max-w-md w-full"
        />

        {/* Influencer Filter */}
        {influencers.length > 1 && (
          <select
            value={selectedInfluencerId || ''}
            onChange={(e) => setSelectedInfluencerId(e.target.value || null)}
            className="px-4 py-3 bg-white border border-[rgba(34,42,53,0.06)] rounded-xl text-sm text-[#171717] focus:outline-none focus:border-[#171717] transition-all"
          >
            <option value="">All Influencers</option>
            {influencers.map((inf) => (
              <option key={inf.id} value={inf.id}>
                {inf.name}
              </option>
            ))}
          </select>
        )}

        {/* Status Filter */}
        <FilterToggle
          options={filterOptions}
          value={filterStatus}
          onChange={(value) => setFilterStatus(value as FilterStatus)}
        />
      </div>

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
                onClick={loadData}
                className="mt-3 inline-flex items-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-sm font-medium rounded-lg transition-all"
              >
                <RefreshCw className="h-4 w-4" />
                Retry
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Empty State */}
      {!isLoading && filteredCharacters.length === 0 && (
        <EmptyState
          icon={User}
          title={
            searchQuery || filterStatus !== 'all' || selectedInfluencerId
              ? 'No matching characters'
              : 'No characters yet'
          }
          description={
            searchQuery || filterStatus !== 'all' || selectedInfluencerId
              ? 'Try adjusting your search or filters'
              : 'Create your first character concept to start generating consistent AI influencer content.'
          }
          actionLabel={
            !searchQuery && filterStatus === 'all' && !selectedInfluencerId
              ? 'Create Character'
              : undefined
          }
          actionHref="/influencers/characters/new"
        />
      )}

      {/* Characters Grid */}
      {!isLoading && filteredCharacters.length > 0 && (
        <CharacterList
          characters={filteredCharacters}
          onDelete={handleDelete}
          onSetActive={handleSetActive}
        />
      )}

      {/* Tips Section */}
      {!isLoading && characters.length > 0 && (
        <div className="mt-12">
          <TipCard icon={Sparkles} title="Character Tips" variant="neutral">
            <ul className="space-y-2">
              <li>
                <strong>Authority Signals:</strong> Include credentials, experience markers, or lifestyle proof
                to build credibility with your audience.
              </li>
              <li>
                <strong>Authentic Settings:</strong> Choose settings that feel real and relatable, not
                overly polished or studio-perfect.
              </li>
              <li>
                <strong>Age Positioning:</strong> Your character should be slightly older than your target
                audience to establish natural authority.
              </li>
              <li>
                <strong>Consistent Energy:</strong> Match your character's vibe to your niche - calm for
                wellness, energetic for fitness, professional for business.
              </li>
            </ul>
          </TipCard>
        </div>
      )}
    </PageContainer>
  );
}
