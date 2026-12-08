'use client';

import { useState } from 'react';
import Image from 'next/image';
import {
  User,
  MoreVertical,
  Trash2,
  Copy,
  Download,
  Eye,
  Star,
  StarOff,
  ChevronDown,
  ChevronUp,
  ImageIcon,
  BookOpen,
  Check,
  Palette,
  MapPin,
} from 'lucide-react';
import type {
  InfluencerCharacterWithImages,
  Influencer,
} from '@/lib/supabase/influencer-types';

interface CharacterCardFullProps {
  character: InfluencerCharacterWithImages;
  influencer?: Influencer;
  isSelected?: boolean;
  onSelect?: () => void;
  onClick?: () => void;
  onDelete?: () => void;
  onDuplicate?: () => void;
  onExport?: () => void;
  onSetActive?: () => void;
  viewMode?: 'grid' | 'list';
}

export function CharacterCardFull({
  character,
  influencer,
  isSelected = false,
  onSelect,
  onClick,
  onDelete,
  onDuplicate,
  onExport,
  onSetActive,
  viewMode = 'grid',
}: CharacterCardFullProps) {
  const [showMenu, setShowMenu] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);

  const primaryImage = character.images?.find((img) => img.is_primary) || character.images?.[0];
  const imageCount = character.images?.length || 0;
  const hasBible = !!character.character_bible;

  const handleMenuAction = (action: () => void | undefined) => {
    setShowMenu(false);
    action?.();
  };

  // List view layout
  if (viewMode === 'list') {
    return (
      <div
        className={`bg-white rounded-xl border transition-all ${
          isSelected ? 'border-[#171717] shadow-md' : 'border-[rgba(34,42,53,0.06)] hover:shadow-sm'
        }`}
      >
        <div className="flex items-center p-4 gap-4">
          {/* Checkbox */}
          {onSelect && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onSelect();
              }}
              className={`w-5 h-5 rounded border-2 flex items-center justify-center flex-shrink-0 transition-all ${
                isSelected
                  ? 'border-[#171717] bg-[#171717] text-white'
                  : 'border-[#DCDCDC] hover:border-[#171717]'
              }`}
            >
              {isSelected && <Check className="h-3 w-3" />}
            </button>
          )}

          {/* Image */}
          <div
            className="w-16 h-16 rounded-xl bg-gradient-to-br from-[#374151] to-[#374151] flex items-center justify-center flex-shrink-0 overflow-hidden cursor-pointer"
            onClick={onClick}
          >
            {primaryImage ? (
              <Image
                src={primaryImage.image_url}
                alt={character.name}
                width={64}
                height={64}
                className="w-full h-full object-cover"
              />
            ) : (
              <User className="h-8 w-8 text-white/50" />
            )}
          </div>

          {/* Info */}
          <div className="flex-1 min-w-0 cursor-pointer" onClick={onClick}>
            <div className="flex items-center gap-2 mb-1">
              <h3 className="font-semibold text-[#171717] truncate">{character.name}</h3>
              {character.is_active && (
                <span className="px-2 py-0.5 bg-green-100 text-green-700 text-xs rounded-lg flex-shrink-0">
                  Active
                </span>
              )}
            </div>
            {influencer && (
              <p className="text-sm text-[#374151] truncate">{influencer.name}</p>
            )}
            {character.concept && (
              <p className="text-xs text-[#9CA3AF] truncate mt-1">{character.concept}</p>
            )}
          </div>

          {/* Stats */}
          <div className="flex items-center gap-4 flex-shrink-0">
            <div className="flex items-center gap-1.5 text-sm text-[#374151]">
              <ImageIcon className="h-4 w-4" />
              <span>{imageCount}</span>
            </div>
            {hasBible && (
              <div className="flex items-center gap-1.5 text-sm text-[#374151]">
                <BookOpen className="h-4 w-4" />
              </div>
            )}
          </div>

          {/* Menu */}
          <div className="relative flex-shrink-0">
            <button
              onClick={(e) => {
                e.stopPropagation();
                setShowMenu(!showMenu);
              }}
              className="p-2 text-[#9CA3AF] hover:text-[#374151] hover:bg-[#F3F4F6] rounded-lg transition-all"
            >
              <MoreVertical className="h-4 w-4" />
            </button>

            {showMenu && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setShowMenu(false)} />
                <div className="absolute right-0 top-10 z-20 w-44 bg-white rounded-xl shadow-lg border border-[rgba(34,42,53,0.06)] py-1.5">
                  {onClick && (
                    <button
                      onClick={() => handleMenuAction(onClick)}
                      className="w-full px-4 py-2.5 text-left text-sm text-[#374151] hover:text-[#171717] hover:bg-[#F3F4F6] flex items-center gap-2 transition-all"
                    >
                      <Eye className="h-4 w-4" />
                      View Details
                    </button>
                  )}
                  {onSetActive && (
                    <button
                      onClick={() => handleMenuAction(onSetActive)}
                      className="w-full px-4 py-2.5 text-left text-sm text-[#374151] hover:text-[#171717] hover:bg-[#F3F4F6] flex items-center gap-2 transition-all"
                    >
                      {character.is_active ? (
                        <>
                          <StarOff className="h-4 w-4" />
                          Set Inactive
                        </>
                      ) : (
                        <>
                          <Star className="h-4 w-4" />
                          Set Active
                        </>
                      )}
                    </button>
                  )}
                  {onDuplicate && (
                    <button
                      onClick={() => handleMenuAction(onDuplicate)}
                      className="w-full px-4 py-2.5 text-left text-sm text-[#374151] hover:text-[#171717] hover:bg-[#F3F4F6] flex items-center gap-2 transition-all"
                    >
                      <Copy className="h-4 w-4" />
                      Duplicate
                    </button>
                  )}
                  {onExport && (
                    <button
                      onClick={() => handleMenuAction(onExport)}
                      className="w-full px-4 py-2.5 text-left text-sm text-[#374151] hover:text-[#171717] hover:bg-[#F3F4F6] flex items-center gap-2 transition-all"
                    >
                      <Download className="h-4 w-4" />
                      Export
                    </button>
                  )}
                  {onDelete && (
                    <button
                      onClick={() => handleMenuAction(onDelete)}
                      className="w-full px-4 py-2.5 text-left text-sm text-red-500 hover:bg-red-50 flex items-center gap-2 transition-all"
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
      </div>
    );
  }

  // Grid view layout
  return (
    <div
      className={`group bg-white rounded-2xl border overflow-hidden transition-all ${
        isSelected ? 'border-[#171717] shadow-md' : 'border-[rgba(34,42,53,0.06)] hover:shadow-md'
      }`}
    >
      {/* Image Header */}
      <div className="relative h-48 bg-gradient-to-br from-[#374151] to-[#374151]">
        {primaryImage ? (
          <Image
            src={primaryImage.image_url}
            alt={character.name}
            fill
            className="object-cover"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <User className="h-16 w-16 text-white/30" />
          </div>
        )}

        {/* Overlay */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />

        {/* Top badges */}
        <div className="absolute top-3 left-3 right-3 flex items-center justify-between">
          {/* Checkbox */}
          {onSelect && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onSelect();
              }}
              className={`w-6 h-6 rounded-lg flex items-center justify-center transition-all ${
                isSelected
                  ? 'bg-[#171717] text-white'
                  : 'bg-white/80 backdrop-blur-sm text-[#374151] opacity-0 group-hover:opacity-100'
              }`}
            >
              {isSelected && <Check className="h-4 w-4" />}
            </button>
          )}

          {/* Status Badge */}
          <div className="flex items-center gap-2">
            {character.is_active && (
              <span className="px-2.5 py-1 bg-green-500 text-white text-xs font-medium rounded-lg">
                Active
              </span>
            )}
          </div>
        </div>

        {/* Bottom stats */}
        <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-1 bg-black/50 backdrop-blur-sm text-white text-xs rounded-lg flex items-center gap-1">
              <ImageIcon className="h-3 w-3" />
              {imageCount}
            </span>
            {hasBible && (
              <span className="px-2.5 py-1 bg-[#F9FAFB]0/80 backdrop-blur-sm text-white text-xs rounded-lg flex items-center gap-1">
                <BookOpen className="h-3 w-3" />
                Bible
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="p-5">
        {/* Header */}
        <div className="flex items-start justify-between mb-3">
          <div className="flex-1 min-w-0 cursor-pointer" onClick={onClick}>
            <h3 className="font-semibold text-[#171717] truncate hover:text-[#374151] transition-colors">
              {character.name}
            </h3>
            {influencer && (
              <p className="text-sm text-[#374151] truncate">{influencer.name}</p>
            )}
          </div>

          {/* Menu */}
          <div className="relative ml-2">
            <button
              onClick={(e) => {
                e.stopPropagation();
                setShowMenu(!showMenu);
              }}
              className="p-2 text-[#9CA3AF] hover:text-[#374151] hover:bg-[#F3F4F6] rounded-lg transition-all"
            >
              <MoreVertical className="h-4 w-4" />
            </button>

            {showMenu && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setShowMenu(false)} />
                <div className="absolute right-0 top-10 z-20 w-44 bg-white rounded-xl shadow-lg border border-[rgba(34,42,53,0.06)] py-1.5">
                  {onClick && (
                    <button
                      onClick={() => handleMenuAction(onClick)}
                      className="w-full px-4 py-2.5 text-left text-sm text-[#374151] hover:text-[#171717] hover:bg-[#F3F4F6] flex items-center gap-2 transition-all"
                    >
                      <Eye className="h-4 w-4" />
                      View Details
                    </button>
                  )}
                  {onSetActive && (
                    <button
                      onClick={() => handleMenuAction(onSetActive)}
                      className="w-full px-4 py-2.5 text-left text-sm text-[#374151] hover:text-[#171717] hover:bg-[#F3F4F6] flex items-center gap-2 transition-all"
                    >
                      {character.is_active ? (
                        <>
                          <StarOff className="h-4 w-4" />
                          Set Inactive
                        </>
                      ) : (
                        <>
                          <Star className="h-4 w-4" />
                          Set Active
                        </>
                      )}
                    </button>
                  )}
                  {onDuplicate && (
                    <button
                      onClick={() => handleMenuAction(onDuplicate)}
                      className="w-full px-4 py-2.5 text-left text-sm text-[#374151] hover:text-[#171717] hover:bg-[#F3F4F6] flex items-center gap-2 transition-all"
                    >
                      <Copy className="h-4 w-4" />
                      Duplicate
                    </button>
                  )}
                  {onExport && (
                    <button
                      onClick={() => handleMenuAction(onExport)}
                      className="w-full px-4 py-2.5 text-left text-sm text-[#374151] hover:text-[#171717] hover:bg-[#F3F4F6] flex items-center gap-2 transition-all"
                    >
                      <Download className="h-4 w-4" />
                      Export
                    </button>
                  )}
                  {onDelete && (
                    <button
                      onClick={() => handleMenuAction(onDelete)}
                      className="w-full px-4 py-2.5 text-left text-sm text-red-500 hover:bg-red-50 flex items-center gap-2 transition-all"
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

        {/* Concept */}
        {character.concept && (
          <p className="text-sm text-[#374151] line-clamp-2 mb-4">{character.concept}</p>
        )}

        {/* Quick Info Tags */}
        <div className="flex flex-wrap gap-2 mb-4">
          {character.style?.aesthetic && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#F9FAFB] text-[#374151] text-xs rounded-lg">
              <Palette className="h-3 w-3" />
              {character.style.aesthetic.split(' ').slice(0, 2).join(' ')}
            </span>
          )}
          {character.settings?.primary_setting && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-blue-50 text-blue-700 text-xs rounded-lg">
              <MapPin className="h-3 w-3" />
              {character.settings.primary_setting.split(' ').slice(0, 2).join(' ')}
            </span>
          )}
        </div>

        {/* Expandable Preview */}
        <button
          onClick={() => setIsExpanded(!isExpanded)}
          className="w-full flex items-center justify-between py-2 text-sm text-[#374151] hover:text-[#171717] transition-all"
        >
          <span>{isExpanded ? 'Hide Details' : 'Show Details'}</span>
          {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>

        {isExpanded && (
          <div className="pt-3 space-y-3 border-t border-[rgba(34,42,53,0.06)]">
            {/* Demographics */}
            {character.demographics && (
              <div>
                <p className="text-xs font-medium text-[#171717] mb-1">Demographics</p>
                <p className="text-xs text-[#374151]">
                  {[
                    character.demographics.age,
                    character.demographics.gender,
                    character.demographics.ethnicity,
                  ]
                    .filter(Boolean)
                    .join(' / ') || 'Not specified'}
                </p>
              </div>
            )}

            {/* Physical Appearance */}
            {character.physical_appearance?.hair && (
              <div>
                <p className="text-xs font-medium text-[#171717] mb-1">Appearance</p>
                <p className="text-xs text-[#374151] line-clamp-2">
                  {character.physical_appearance.hair}
                </p>
              </div>
            )}

            {/* Style */}
            {character.style?.clothing && character.style.clothing.length > 0 && (
              <div>
                <p className="text-xs font-medium text-[#171717] mb-1">Style</p>
                <div className="flex flex-wrap gap-1">
                  {character.style.clothing.slice(0, 3).map((item, i) => (
                    <span
                      key={i}
                      className="px-2 py-0.5 bg-[#F3F4F6] text-[#374151] text-[10px] rounded"
                    >
                      {item}
                    </span>
                  ))}
                  {character.style.clothing.length > 3 && (
                    <span className="px-2 py-0.5 text-[#9CA3AF] text-[10px]">
                      +{character.style.clothing.length - 3}
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Footer */}
        <p className="text-xs text-[#9CA3AF] pt-3 mt-3 border-t border-[rgba(34,42,53,0.06)]">
          Updated {new Date(character.updated_at).toLocaleDateString()}
        </p>
      </div>
    </div>
  );
}
