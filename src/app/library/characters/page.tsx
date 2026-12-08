'use client';

/**
 * /library/characters — AI Influencer / Character Library
 *
 * List, create, view characters. These back the Influencer node + Router's
 * character-aware plans.
 */

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import NextImage from 'next/image';
import { Plus, Loader2, UserRound, Sparkles, ArrowLeft } from 'lucide-react';
import { toast } from 'sonner';
import { cn, canOptimizeImage } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { CharacterBuilder } from './character-builder';
import type { Character } from '@/lib/supabase/characters';

export default function CharactersLibraryPage() {
  const [characters, setCharacters] = useState<Character[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showBuilder, setShowBuilder] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/library/characters');
      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: `${res.status}` }));
        throw new Error(err.error || `Load failed (${res.status})`);
      }
      const data = await res.json();
      setCharacters(data.characters || []);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Load failed');
      setCharacters([]);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreated = useCallback(
    (c: Character) => {
      setShowBuilder(false);
      setCharacters((prev) => (prev ? [c, ...prev] : [c]));
      toast.success(`Character "${c.name}" saved`);
    },
    [],
  );

  return (
    <div className="min-h-screen bg-[#0f0f0f] text-white">
      <div className="max-w-6xl mx-auto px-6 py-8">
        <div className="flex items-center justify-between mb-6">
          <div>
            <Link
              href="/library"
              className="inline-flex items-center gap-1 text-[12px] text-[#888] hover:text-white mb-2"
            >
              <ArrowLeft className="h-3 w-3" /> Library
            </Link>
            <h1 className="text-2xl font-semibold flex items-center gap-2">
              <UserRound className="h-5 w-5 text-[#C15F3C]" />
              AI Characters
            </h1>
            <p className="text-[13px] text-[#888] mt-1">
              Reusable AI personas your workflows can reference for consistency across generations.
            </p>
          </div>
          <Button
            onClick={() => setShowBuilder(true)}
            className="bg-gradient-to-br from-[#C15F3C] to-[#A8512F] text-white hover:brightness-110"
          >
            <Plus className="h-4 w-4 mr-1.5" /> New character
          </Button>
        </div>

        {error && (
          <div className="mb-4 px-3 py-2 bg-red-950/30 border border-red-800/40 rounded-lg text-[12px] text-red-300">
            {error}
          </div>
        )}

        {characters === null ? (
          <div className="flex items-center justify-center py-16 text-[#666] gap-2">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading…
          </div>
        ) : characters.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#333] bg-[#161618] p-12 text-center">
            <Sparkles className="h-8 w-8 text-[#666] mx-auto mb-3" />
            <p className="text-[14px] text-[#ccc] font-medium mb-1">No characters yet</p>
            <p className="text-[12px] text-[#777] max-w-md mx-auto">
              Create your first AI persona. Once saved, the Router can auto-pick it when your brief mentions the character&apos;s name.
            </p>
            <Button
              onClick={() => setShowBuilder(true)}
              variant="outline"
              className="mt-4 border-[#444] bg-[#1e1e1e] text-[#e0e0e0] hover:bg-[#2a2a2a]"
            >
              <Plus className="h-4 w-4 mr-1.5" /> Build your first character
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {characters.map((c) => (
              <CharacterCard
                key={c.id}
                character={c}
                onDeleted={() =>
                  setCharacters((prev) => (prev ? prev.filter((x) => x.id !== c.id) : prev))
                }
              />
            ))}
          </div>
        )}
      </div>

      {showBuilder && (
        <CharacterBuilder
          onClose={() => setShowBuilder(false)}
          onCreated={handleCreated}
        />
      )}
    </div>
  );
}

// ────────────────────────────────────────────────────────────────────────────

function CharacterCard({
  character,
  onDeleted,
}: {
  character: Character;
  onDeleted: () => void;
}) {
  const [deleting, setDeleting] = useState(false);
  const handleDelete = async () => {
    if (!confirm(`Delete "${character.name}"? This can't be undone.`)) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/library/characters/${character.id}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error(`Delete failed (${res.status})`);
      toast.success(`Deleted "${character.name}"`);
      onDeleted();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Delete failed');
    } finally {
      setDeleting(false);
    }
  };

  const firstImage = character.reference_images?.[0];

  return (
    <div
      className={cn(
        'rounded-xl overflow-hidden border border-white/[0.08] bg-[#161618]',
        'hover:border-white/[0.15] transition-colors',
      )}
    >
      <div className="aspect-[3/4] bg-[#0a0a0a] relative">
        {firstImage ? (
          canOptimizeImage(firstImage) ? (
            <NextImage
              src={firstImage}
              alt={character.name}
              fill
              sizes="(max-width: 768px) 50vw, 25vw"
              quality={60}
              className="object-cover"
            />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={firstImage}
              alt={character.name}
              className="w-full h-full object-cover"
            />
          )
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <UserRound className="h-10 w-10 text-[#333]" />
          </div>
        )}
      </div>
      <div className="p-3">
        <p className="text-[13px] font-semibold text-white truncate">{character.name}</p>
        <p className="text-[11px] text-[#888] mt-0.5 truncate">
          {character.niche || 'No niche'} · {character.vibe || 'No vibe'}
        </p>
        <p className="text-[10px] text-[#666] mt-2 line-clamp-2">{character.prompt_seed}</p>
        <div className="flex justify-end mt-3">
          <button
            onClick={handleDelete}
            disabled={deleting}
            className="text-[10px] text-[#666] hover:text-red-400 transition-colors disabled:opacity-40"
          >
            {deleting ? 'Deleting…' : 'Delete'}
          </button>
        </div>
      </div>
    </div>
  );
}
