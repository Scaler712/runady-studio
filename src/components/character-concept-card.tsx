'use client';

import { User, MapPin, Palette, Camera, Sparkles, ChevronRight, Check } from 'lucide-react';
import type { CharacterConcept } from '@/types/character-concept';

interface CharacterConceptCardProps {
  concept: CharacterConcept;
  isSelected?: boolean;
  onSelect?: () => void;
  onRefine?: () => void;
  showActions?: boolean;
  compact?: boolean;
}

export function CharacterConceptCard({
  concept,
  isSelected = false,
  onSelect,
  onRefine,
  showActions = true,
  compact = false,
}: CharacterConceptCardProps) {
  if (compact) {
    return (
      <div
        className={`bg-white rounded-xl border p-4 transition-all cursor-pointer ${
          isSelected
            ? 'border-[#1A1A1A] ring-2 ring-[#1A1A1A]/10'
            : 'border-[#EBEBEB] hover:border-[#DCDCDC] hover:shadow-sm'
        }`}
        onClick={onSelect}
      >
        <div className="flex items-start justify-between">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <h3 className="font-semibold text-[#1A1A1A] truncate">{concept.name}</h3>
              {isSelected && (
                <div className="w-5 h-5 rounded-full bg-[#1A1A1A] flex items-center justify-center flex-shrink-0">
                  <Check className="h-3 w-3 text-white" />
                </div>
              )}
            </div>
            <p className="text-sm text-[#6B6B6B] line-clamp-2">{concept.tagline}</p>
          </div>
        </div>
        <div className="flex items-center gap-3 mt-3 text-xs text-[#ABABAB]">
          <span className="flex items-center gap-1">
            <User className="h-3 w-3" />
            {concept.demographics.age}, {concept.demographics.gender}
          </span>
          <span className="flex items-center gap-1">
            <MapPin className="h-3 w-3" />
            {concept.demographics.location}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`bg-white rounded-2xl border overflow-hidden transition-all ${
        isSelected
          ? 'border-[#1A1A1A] ring-2 ring-[#1A1A1A]/10'
          : 'border-[#EBEBEB] hover:shadow-md'
      }`}
    >
      {/* Character Visual Placeholder */}
      <div className="h-32 bg-gradient-to-br from-[#F8F8F7] to-[#EBEBEB] relative">
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="w-20 h-20 rounded-full bg-white/80 backdrop-blur-sm flex items-center justify-center">
            <User className="h-10 w-10 text-[#ABABAB]" />
          </div>
        </div>
        {isSelected && (
          <div className="absolute top-3 right-3 w-7 h-7 rounded-full bg-[#1A1A1A] flex items-center justify-center">
            <Check className="h-4 w-4 text-white" />
          </div>
        )}
      </div>

      {/* Content */}
      <div className="p-5">
        {/* Header */}
        <div className="mb-4">
          <h3 className="font-semibold text-lg text-[#1A1A1A] mb-1">{concept.name}</h3>
          <p className="text-sm text-[#6B6B6B] leading-relaxed">{concept.tagline}</p>
        </div>

        {/* Demographics */}
        <div className="flex flex-wrap gap-2 mb-4">
          <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#F8F8F7] text-[#6B6B6B] text-xs rounded-lg">
            <User className="h-3 w-3" />
            {concept.demographics.age}, {concept.demographics.gender}
          </span>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#F8F8F7] text-[#6B6B6B] text-xs rounded-lg">
            <MapPin className="h-3 w-3" />
            {concept.demographics.location}
          </span>
        </div>

        {/* Style Preview */}
        <div className="mb-4">
          <div className="flex items-center gap-1.5 text-xs font-medium text-[#ABABAB] mb-2">
            <Palette className="h-3 w-3" />
            AESTHETIC
          </div>
          <p className="text-sm text-[#1A1A1A]">{concept.style.aesthetic}</p>
          <div className="flex gap-1 mt-2">
            {concept.style.colors.slice(0, 4).map((color, i) => (
              <span
                key={i}
                className="px-2 py-0.5 bg-[#F8F8F7] text-[#6B6B6B] text-xs rounded capitalize"
              >
                {color}
              </span>
            ))}
          </div>
        </div>

        {/* Energy/Vibe */}
        <div className="mb-4">
          <div className="flex items-center gap-1.5 text-xs font-medium text-[#ABABAB] mb-2">
            <Sparkles className="h-3 w-3" />
            ENERGY
          </div>
          <p className="text-sm text-[#1A1A1A]">{concept.energyPresence.vibe}</p>
        </div>

        {/* Primary Setting */}
        <div className="mb-4">
          <div className="flex items-center gap-1.5 text-xs font-medium text-[#ABABAB] mb-2">
            <Camera className="h-3 w-3" />
            PRIMARY SETTING
          </div>
          <p className="text-sm text-[#1A1A1A]">{concept.settings.primary}</p>
        </div>

        {/* Unique Angle */}
        <div className="p-3 bg-[#1A1A1A]/5 rounded-xl mb-4">
          <p className="text-xs font-medium text-[#6B6B6B] mb-1">UNIQUE ANGLE</p>
          <p className="text-sm text-[#1A1A1A]">{concept.uniqueAngle}</p>
        </div>

        {/* Why It Works */}
        <div className="p-3 bg-[#F8F8F7] rounded-xl">
          <p className="text-xs font-medium text-[#ABABAB] mb-1">WHY IT WORKS</p>
          <p className="text-sm text-[#6B6B6B]">{concept.whyItWorks}</p>
        </div>

        {/* Actions */}
        {showActions && (
          <div className="flex gap-2 mt-5">
            <button
              onClick={onSelect}
              className={`flex-1 px-4 py-2.5 rounded-xl text-sm font-medium transition-all flex items-center justify-center gap-2 ${
                isSelected
                  ? 'bg-[#1A1A1A] text-white'
                  : 'bg-[#1A1A1A] text-white hover:bg-[#333]'
              }`}
            >
              {isSelected ? (
                <>
                  <Check className="h-4 w-4" />
                  Selected
                </>
              ) : (
                'Select'
              )}
            </button>
            {onRefine && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onRefine();
                }}
                className="px-4 py-2.5 border border-[#EBEBEB] hover:bg-[#F8F8F7] rounded-xl text-sm font-medium text-[#6B6B6B] transition-all flex items-center gap-1"
              >
                Expand
                <ChevronRight className="h-4 w-4" />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
