'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  Plus,
  Users,
  Loader2,
  BookOpen,
  ArrowLeft,
  RefreshCw,
  Download,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useWorkspace } from '@/context/workspace-context';
import { CharacterLibraryGrid } from '@/components/character-library-grid';
import { CharacterExportModal } from '@/components/character-export-modal';
import { CharacterBibleViewer } from '@/components/character-bible-viewer';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  getInfluencers,
  deleteCharacter,
  updateCharacter,
  type Influencer,
  type InfluencerCharacter,
  type InfluencerCharacterImage,
  type InfluencerCharacterWithImages,
} from '@/lib/supabase/influencers';
import { getSupabaseClient } from '@/lib/supabase/client';

export default function CharacterLibraryPage() {
  const { user } = useAuth();
  const { workspaceId } = useWorkspace();
  const [influencers, setInfluencers] = useState<Influencer[]>([]);
  const [characters, setCharacters] = useState<InfluencerCharacterWithImages[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedCharacter, setSelectedCharacter] =
    useState<InfluencerCharacterWithImages | null>(null);
  const [showExportModal, setShowExportModal] = useState(false);
  const [showBibleModal, setShowBibleModal] = useState(false);
  const [exportCharacter, setExportCharacter] = useState<InfluencerCharacterWithImages | null>(
    null
  );

  const loadData = useCallback(async () => {
    if (!user || !workspaceId) return;
    setIsLoading(true);

    try {
      // Load influencers
      const influencersData = await getInfluencers(workspaceId);
      setInfluencers(influencersData);

      // Load all characters with images
      const supabase = getSupabaseClient();
      const influencerIds = influencersData.map((inf) => inf.id);

      if (influencerIds.length > 0) {
        const { data: charactersData, error: charactersError } = await supabase
          .from('influencer_characters')
          .select('*')
          .in('influencer_id', influencerIds)
          .order('created_at', { ascending: false });

        if (charactersError) {
          console.error('Error fetching characters:', charactersError);
          setCharacters([]);
        } else if (charactersData && charactersData.length > 0) {
          // Batch load all images for all characters in a single query
          const characterIds = (charactersData as InfluencerCharacter[]).map((c) => c.id);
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
          const charactersWithImages: InfluencerCharacterWithImages[] = (charactersData as InfluencerCharacter[]).map(
            (character) => ({
              ...character,
              images: imagesByCharacter.get(character.id) || [],
            })
          );

          setCharacters(charactersWithImages);
        } else {
          setCharacters([]);
        }
      } else {
        setCharacters([]);
      }
    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setIsLoading(false);
    }
  }, [user, workspaceId]);

  useEffect(() => {
    if (user) {
      loadData();
    }
  }, [user, loadData]);

  const handleDelete = async (ids: string[]) => {
    for (const id of ids) {
      await deleteCharacter(id);
    }
    setCharacters(characters.filter((c) => !ids.includes(c.id)));
  };

  const handleArchive = async (ids: string[]) => {
    for (const id of ids) {
      await updateCharacter(id, { is_active: false });
    }
    setCharacters(
      characters.map((c) => (ids.includes(c.id) ? { ...c, is_active: false } : c))
    );
  };

  const handleCharacterClick = (character: InfluencerCharacterWithImages) => {
    setSelectedCharacter(character);
    setShowBibleModal(true);
  };

  const handleExportClick = (character: InfluencerCharacterWithImages) => {
    setExportCharacter(character);
    setShowExportModal(true);
  };

  const handleBibleEdit = async (bible: string) => {
    if (!selectedCharacter) return;

    await updateCharacter(selectedCharacter.id, { character_bible: bible });
    setCharacters(
      characters.map((c) =>
        c.id === selectedCharacter.id ? { ...c, character_bible: bible } : c
      )
    );
    setSelectedCharacter({ ...selectedCharacter, character_bible: bible });
  };

  // Stats
  const totalCharacters = characters.length;
  const activeCharacters = characters.filter((c) => c.is_active).length;
  const withBibles = characters.filter((c) => c.character_bible).length;
  const totalImages = characters.reduce((acc, c) => acc + (c.images?.length || 0), 0);

  const exportInfluencer = exportCharacter
    ? influencers.find((inf) => inf.id === exportCharacter.influencer_id)
    : undefined;

  return (
    <div className="max-w-6xl mx-auto px-6 py-12">
      {/* Header */}
      <div className="flex items-center justify-between mb-10">
        <div className="flex items-center gap-4">
          <Link
            href="/influencers"
            className="p-2 text-[#374151] hover:text-[#171717] hover:bg-[#F3F4F6] rounded-xl transition-all"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div>
            <h1 className="text-3xl font-semibold text-[#171717] tracking-tight">
              Character Library
            </h1>
            <p className="text-[#374151] mt-2">
              Manage all your AI influencer characters in one place
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={loadData}
            className="px-4 py-2.5 text-[#374151] hover:text-[#171717] hover:bg-[#F3F4F6] rounded-xl transition-all flex items-center gap-2"
          >
            <RefreshCw className="h-4 w-4" />
            Refresh
          </button>
          <Link
            href="/influencers/characters/new"
            className="px-5 py-3 bg-[#171717] hover:bg-[#2a2a2a] text-white text-sm font-medium rounded-xl transition-all flex items-center gap-2"
          >
            <Plus className="h-4 w-4" />
            New Character
          </Link>
        </div>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-4 gap-4 mb-10">
        <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-5" style={{ boxShadow: 'var(--shadow-card)' }}>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#F3F4F6] flex items-center justify-center">
              <Users className="h-5 w-5 text-[#374151]" />
            </div>
            <div>
              <p className="text-2xl font-semibold text-[#171717]">{totalCharacters}</p>
              <p className="text-sm text-[#374151]">Total Characters</p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-5" style={{ boxShadow: 'var(--shadow-card)' }}>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-green-100 flex items-center justify-center">
              <Users className="h-5 w-5 text-green-600" />
            </div>
            <div>
              <p className="text-2xl font-semibold text-[#171717]">{activeCharacters}</p>
              <p className="text-sm text-[#374151]">Active</p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-5" style={{ boxShadow: 'var(--shadow-card)' }}>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-100 flex items-center justify-center">
              <BookOpen className="h-5 w-5 text-blue-600" />
            </div>
            <div>
              <p className="text-2xl font-semibold text-[#171717]">{withBibles}</p>
              <p className="text-sm text-[#374151]">With Bibles</p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-5" style={{ boxShadow: 'var(--shadow-card)' }}>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-100 flex items-center justify-center">
              <Download className="h-5 w-5 text-amber-600" />
            </div>
            <div>
              <p className="text-2xl font-semibold text-[#171717]">{totalImages}</p>
              <p className="text-sm text-[#374151]">Total Images</p>
            </div>
          </div>
        </div>
      </div>

      {/* Loading State */}
      {isLoading && (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-[#9CA3AF]" />
        </div>
      )}

      {/* Character Grid */}
      {!isLoading && (
        <CharacterLibraryGrid
          characters={characters}
          influencers={influencers}
          onDelete={handleDelete}
          onArchive={handleArchive}
          onCharacterClick={handleCharacterClick}
        />
      )}

      {/* Bible Viewer Modal */}
      <Dialog open={showBibleModal} onOpenChange={(open) => !open && setShowBibleModal(false)}>
        <DialogContent className="bg-white sm:max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-lg font-semibold text-[#171717] flex items-center justify-between">
              <span>{selectedCharacter?.name}</span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    if (selectedCharacter) {
                      handleExportClick(selectedCharacter);
                    }
                  }}
                  className="p-2 text-[#374151] hover:text-[#171717] hover:bg-[#F3F4F6] rounded-lg transition-all"
                  title="Export"
                >
                  <Download className="h-4 w-4" />
                </button>
              </div>
            </DialogTitle>
          </DialogHeader>

          {selectedCharacter && (
            <div className="mt-4">
              <CharacterBibleViewer
                bible={selectedCharacter.character_bible || ''}
                characterName={selectedCharacter.name}
                onEdit={handleBibleEdit}
              />

              {/* Character Quick Info */}
              {!selectedCharacter.character_bible && (
                <div className="mt-6 p-4 bg-amber-50 rounded-xl">
                  <p className="text-sm text-amber-700">
                    This character doesn&apos;t have a bible yet. Generate one from the character
                    editor.
                  </p>
                  <Link
                    href={`/influencers/characters/${selectedCharacter.id}`}
                    className="mt-3 inline-flex items-center gap-2 px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white text-sm font-medium rounded-lg transition-all"
                  >
                    <BookOpen className="h-4 w-4" />
                    Generate Bible
                  </Link>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Export Modal */}
      {exportCharacter && (
        <CharacterExportModal
          isOpen={showExportModal}
          onClose={() => {
            setShowExportModal(false);
            setExportCharacter(null);
          }}
          character={exportCharacter}
          influencer={exportInfluencer}
        />
      )}
    </div>
  );
}
