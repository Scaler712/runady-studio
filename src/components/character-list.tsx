'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  User,
  MoreVertical,
  Edit2,
  Trash2,
  Image as ImageIcon,
  CheckCircle2,
  Clock,
  Archive,
  Star,
} from 'lucide-react';
import type { InfluencerCharacter } from '@/lib/supabase/influencer-types';

interface CharacterListProps {
  characters: (InfluencerCharacter & { primary_image_url?: string | null })[];
  onDelete?: (id: string) => void;
  onSetActive?: (id: string) => void;
}

const STATUS_CONFIG = {
  draft: {
    icon: Clock,
    label: 'Draft',
    bg: 'bg-gray-100',
    text: 'text-gray-600',
  },
  active: {
    icon: CheckCircle2,
    label: 'Active',
    bg: 'bg-green-100',
    text: 'text-green-700',
  },
  archived: {
    icon: Archive,
    label: 'Archived',
    bg: 'bg-amber-100',
    text: 'text-amber-700',
  },
};

export function CharacterList({ characters, onDelete, onSetActive }: CharacterListProps) {
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  if (characters.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-[#EBEBEB] p-16 text-center">
        <div className="w-16 h-16 bg-[#F8F8F7] rounded-2xl flex items-center justify-center mx-auto mb-5">
          <User className="h-7 w-7 text-[#ABABAB]" />
        </div>
        <h3 className="text-lg font-semibold text-[#1A1A1A] mb-2">No characters yet</h3>
        <p className="text-sm text-[#6B6B6B] mb-6 max-w-md mx-auto">
          Create your first character to start generating consistent AI influencer content.
        </p>
        <Link
          href="/influencers/characters/new"
          className="px-5 py-3 bg-[#1A1A1A] hover:bg-[#333] text-white text-sm font-medium rounded-xl transition-all inline-flex items-center gap-2"
        >
          Create Character
        </Link>
      </div>
    );
  }

  return (
    <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
      {characters.map((character) => {
        // Determine status based on is_active or a status field if available
        const status = character.is_active ? 'active' : 'draft';
        const statusConfig = STATUS_CONFIG[status];
        const StatusIcon = statusConfig.icon;

        return (
          <div
            key={character.id}
            className="bg-white rounded-2xl border border-[#EBEBEB] overflow-hidden hover:shadow-md transition-all group"
          >
            {/* Character Image */}
            <div className="h-40 bg-gradient-to-br from-gray-100 to-gray-200 relative">
              {character.primary_image_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={character.primary_image_url}
                  alt={character.name}
                  loading="lazy"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="w-20 h-20 rounded-full bg-white/50 backdrop-blur-sm flex items-center justify-center">
                    <User className="h-10 w-10 text-gray-600" />
                  </div>
                </div>
              )}

              {/* Active badge */}
              {character.is_active && (
                <div className="absolute top-3 left-3 px-2 py-1 bg-green-500 text-white text-xs font-medium rounded-lg flex items-center gap-1">
                  <Star className="h-3 w-3" />
                  Active
                </div>
              )}

              {/* Menu */}
              <div className="absolute top-3 right-3">
                <button
                  onClick={() => setOpenMenuId(openMenuId === character.id ? null : character.id)}
                  className="w-8 h-8 bg-white/80 backdrop-blur-sm rounded-lg flex items-center justify-center text-[#6B6B6B] hover:text-[#1A1A1A] hover:bg-white transition-all"
                >
                  <MoreVertical className="h-4 w-4" />
                </button>

                {openMenuId === character.id && (
                  <>
                    <div
                      className="fixed inset-0 z-10"
                      onClick={() => setOpenMenuId(null)}
                    />
                    <div className="absolute right-0 top-full mt-1 w-48 bg-white rounded-xl shadow-lg border border-[#EBEBEB] py-1 z-20">
                      <Link
                        href={`/influencers/characters/${character.id}`}
                        className="flex items-center gap-2 px-4 py-2 text-sm text-[#6B6B6B] hover:bg-[#F8F8F7] hover:text-[#1A1A1A]"
                      >
                        <Edit2 className="h-4 w-4" />
                        Edit Character
                      </Link>
                      <Link
                        href={`/influencers/characters/${character.id}/images`}
                        onClick={() => setOpenMenuId(null)}
                        className="flex items-center gap-2 px-4 py-2 text-sm text-[#6B6B6B] hover:bg-[#F8F8F7] hover:text-[#1A1A1A]"
                      >
                        <ImageIcon className="h-4 w-4" />
                        Generate Images
                      </Link>
                      {!character.is_active && onSetActive && (
                        <button
                          onClick={() => {
                            setOpenMenuId(null);
                            onSetActive(character.id);
                          }}
                          className="w-full flex items-center gap-2 px-4 py-2 text-sm text-[#6B6B6B] hover:bg-[#F8F8F7] hover:text-[#1A1A1A]"
                        >
                          <Star className="h-4 w-4" />
                          Set as Active
                        </button>
                      )}
                      <hr className="my-1 border-[#EBEBEB]" />
                      {onDelete && (
                        <button
                          onClick={() => {
                            setOpenMenuId(null);
                            if (confirm('Are you sure you want to delete this character?')) {
                              onDelete(character.id);
                            }
                          }}
                          className="w-full flex items-center gap-2 px-4 py-2 text-sm text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="h-4 w-4" />
                          Delete
                        </button>
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Content */}
            <div className="p-5">
              <div className="flex items-start justify-between mb-2">
                <Link
                  href={`/influencers/characters/${character.id}`}
                  className="flex-1"
                >
                  <h3 className="font-semibold text-lg text-[#1A1A1A] group-hover:text-gray-700 transition-colors">
                    {character.name}
                  </h3>
                </Link>
                <span className={`flex items-center gap-1 px-2 py-1 text-xs font-medium rounded-lg ${statusConfig.bg} ${statusConfig.text}`}>
                  <StatusIcon className="h-3 w-3" />
                  {statusConfig.label}
                </span>
              </div>

              {character.concept && (
                <p className="text-sm text-[#6B6B6B] line-clamp-2 mb-3">
                  {character.concept}
                </p>
              )}

              {/* Demographics Summary */}
              {character.demographics && (
                <div className="flex flex-wrap gap-2 mb-3">
                  {character.demographics.age && (
                    <span className="px-2 py-1 bg-[#F8F8F7] text-[#6B6B6B] text-xs rounded">
                      {character.demographics.age}
                    </span>
                  )}
                  {character.demographics.gender && (
                    <span className="px-2 py-1 bg-[#F8F8F7] text-[#6B6B6B] text-xs rounded">
                      {character.demographics.gender}
                    </span>
                  )}
                  {character.demographics.location && (
                    <span className="px-2 py-1 bg-[#F8F8F7] text-[#6B6B6B] text-xs rounded">
                      {character.demographics.location}
                    </span>
                  )}
                </div>
              )}

              {/* Quick Stats */}
              <div className="flex items-center justify-between text-xs text-[#ABABAB] pt-3 border-t border-[#EBEBEB]">
                <span>
                  Created {new Date(character.created_at).toLocaleDateString()}
                </span>
                {character.character_bible && (
                  <span className="text-gray-700">Bible Complete</span>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
