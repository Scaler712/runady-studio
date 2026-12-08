'use client';

import { useState } from 'react';
import Image from 'next/image';
import {
  MoreVertical,
  Trash2,
  Copy,
  Edit,
  Star,
  StarOff,
  User,
  Check,
  Mic,
} from 'lucide-react';
import { MiniAudioPlayer } from './audio-player';
import { cn } from '@/lib/utils';

// Voice types
export type VoiceProvider = 'elevenlabs' | 'minimax' | 'custom';

export interface Voice {
  id: string;
  user_id: string;
  character_id: string | null;
  name: string;
  provider: VoiceProvider;
  provider_voice_id: string | null;
  sample_url: string | null;
  settings: VoiceSettings;
  is_primary: boolean;
  created_at: string;
  updated_at: string;
}

export interface VoiceSettings {
  // ElevenLabs settings
  stability?: number;
  similarity_boost?: number;
  style?: number;
  use_speaker_boost?: boolean;
  // MiniMax settings
  speed?: number;
  pitch?: number;
  volume?: number;
}

export interface VoiceWithCharacter extends Voice {
  character?: {
    id: string;
    name: string;
    image_url?: string;
  };
}

interface VoiceCardProps {
  voice: VoiceWithCharacter;
  onEdit?: () => void;
  onDuplicate?: () => void;
  onDelete?: () => void;
  onSetPrimary?: () => void;
  isSelected?: boolean;
  onSelect?: () => void;
}

const PROVIDER_LABELS: Record<VoiceProvider, string> = {
  elevenlabs: 'ElevenLabs',
  minimax: 'MiniMax',
  custom: 'Custom',
};

const PROVIDER_COLORS: Record<VoiceProvider, { bg: string; text: string }> = {
  elevenlabs: { bg: 'bg-[#F3F4F6]', text: 'text-[#374151]' },
  minimax: { bg: 'bg-blue-100', text: 'text-blue-700' },
  custom: { bg: 'bg-[#F3F4F6]', text: 'text-[#374151]' },
};

export function VoiceCard({
  voice,
  onEdit,
  onDuplicate,
  onDelete,
  onSetPrimary,
  isSelected = false,
  onSelect,
}: VoiceCardProps) {
  const [showMenu, setShowMenu] = useState(false);

  const handleMenuAction = (action: () => void | undefined) => {
    setShowMenu(false);
    action?.();
  };

  const providerColor = PROVIDER_COLORS[voice.provider];

  return (
    <div
      className={cn(
        'group bg-white rounded-2xl border overflow-hidden transition-all',
        isSelected
          ? 'border-[#171717] shadow-md'
          : 'border-[rgba(34,42,53,0.06)] hover:shadow-md'
      )}
    >
      {/* Header */}
      <div className="p-4 border-b border-[rgba(34,42,53,0.06)]">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            {/* Checkbox for selection */}
            {onSelect && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onSelect();
                }}
                className={cn(
                  'w-5 h-5 rounded border-2 flex items-center justify-center flex-shrink-0 transition-all',
                  isSelected
                    ? 'border-[#171717] bg-[#171717] text-white'
                    : 'border-[#DCDCDC] hover:border-[#171717]'
                )}
              >
                {isSelected && <Check className="h-3 w-3" />}
              </button>
            )}

            {/* Voice icon */}
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#374151] to-[#374151] flex items-center justify-center flex-shrink-0">
              <Mic className="h-5 w-5 text-white" />
            </div>

            {/* Voice info */}
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="font-semibold text-[#171717] truncate">
                  {voice.name}
                </h3>
                {voice.is_primary && (
                  <span className="px-2 py-0.5 bg-amber-100 text-amber-700 text-xs rounded-lg flex items-center gap-1">
                    <Star className="h-3 w-3 fill-current" />
                    Primary
                  </span>
                )}
              </div>
              <span
                className={cn(
                  'inline-block px-2 py-0.5 text-xs rounded-lg mt-1',
                  providerColor.bg,
                  providerColor.text
                )}
              >
                {PROVIDER_LABELS[voice.provider]}
              </span>
            </div>
          </div>

          {/* Menu */}
          <div className="relative">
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
                <div
                  className="fixed inset-0 z-10"
                  onClick={() => setShowMenu(false)}
                />
                <div className="absolute right-0 top-10 z-20 w-44 bg-white rounded-xl shadow-lg border border-[rgba(34,42,53,0.06)] py-1.5">
                  {onEdit && (
                    <button
                      onClick={() => handleMenuAction(onEdit)}
                      className="w-full px-4 py-2.5 text-left text-sm text-[#374151] hover:text-[#171717] hover:bg-[#F3F4F6] flex items-center gap-2 transition-all"
                    >
                      <Edit className="h-4 w-4" />
                      Edit Settings
                    </button>
                  )}
                  {onSetPrimary && (
                    <button
                      onClick={() => handleMenuAction(onSetPrimary)}
                      className="w-full px-4 py-2.5 text-left text-sm text-[#374151] hover:text-[#171717] hover:bg-[#F3F4F6] flex items-center gap-2 transition-all"
                    >
                      {voice.is_primary ? (
                        <>
                          <StarOff className="h-4 w-4" />
                          Remove Primary
                        </>
                      ) : (
                        <>
                          <Star className="h-4 w-4" />
                          Set as Primary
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

      {/* Content */}
      <div className="p-4 space-y-4">
        {/* Character association */}
        {voice.character && (
          <div className="flex items-center gap-2 p-2 bg-[#F3F4F6] rounded-lg">
            <div className="w-6 h-6 rounded-full bg-gradient-to-br from-[#374151] to-[#374151] flex items-center justify-center overflow-hidden flex-shrink-0">
              {voice.character.image_url ? (
                <Image
                  src={voice.character.image_url}
                  alt={voice.character.name}
                  width={24}
                  height={24}
                  className="w-full h-full object-cover"
                />
              ) : (
                <User className="h-3 w-3 text-white" />
              )}
            </div>
            <span className="text-sm text-[#374151] truncate">
              {voice.character.name}
            </span>
          </div>
        )}

        {/* Sample player */}
        {voice.sample_url && (
          <div className="flex items-center gap-3 p-3 bg-[#F3F4F6] rounded-xl">
            <MiniAudioPlayer src={voice.sample_url} />
            <span className="text-sm text-[#374151]">Preview sample</span>
          </div>
        )}

        {/* Settings preview */}
        <div className="flex flex-wrap gap-2">
          {voice.settings.stability !== undefined && (
            <span className="text-xs px-2 py-1 bg-[#F3F4F6] text-[#374151] rounded-lg">
              Stability: {Math.round(voice.settings.stability * 100)}%
            </span>
          )}
          {voice.settings.similarity_boost !== undefined && (
            <span className="text-xs px-2 py-1 bg-[#F3F4F6] text-[#374151] rounded-lg">
              Similarity: {Math.round(voice.settings.similarity_boost * 100)}%
            </span>
          )}
          {voice.settings.speed !== undefined && (
            <span className="text-xs px-2 py-1 bg-[#F3F4F6] text-[#374151] rounded-lg">
              Speed: {voice.settings.speed}x
            </span>
          )}
        </div>

        {/* Timestamp */}
        <p className="text-xs text-[#9CA3AF]">
          Created {new Date(voice.created_at).toLocaleDateString()}
        </p>
      </div>
    </div>
  );
}

// Compact voice card for selection lists
interface VoiceCardCompactProps {
  voice: VoiceWithCharacter;
  isSelected?: boolean;
  onClick?: () => void;
}

export function VoiceCardCompact({
  voice,
  isSelected = false,
  onClick,
}: VoiceCardCompactProps) {
  const providerColor = PROVIDER_COLORS[voice.provider];

  return (
    <button
      onClick={onClick}
      className={cn(
        'w-full p-3 rounded-xl border-2 text-left transition-all flex items-center gap-3',
        isSelected
          ? 'border-[#171717] bg-[#F3F4F6]'
          : 'border-[rgba(34,42,53,0.06)] bg-white hover:border-[#DCDCDC]'
      )}
    >
      {/* Voice icon */}
      <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#374151] to-[#374151] flex items-center justify-center flex-shrink-0">
        <Mic className="h-4 w-4 text-white" />
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="font-medium text-[#171717] truncate">
            {voice.name}
          </span>
          {voice.is_primary && (
            <Star className="h-3 w-3 text-amber-500 fill-current flex-shrink-0" />
          )}
        </div>
        <span
          className={cn(
            'inline-block px-1.5 py-0.5 text-[10px] rounded mt-0.5',
            providerColor.bg,
            providerColor.text
          )}
        >
          {PROVIDER_LABELS[voice.provider]}
        </span>
      </div>

      {/* Sample play button */}
      {voice.sample_url && (
        <MiniAudioPlayer src={voice.sample_url} className="flex-shrink-0" />
      )}

      {/* Selection indicator */}
      {isSelected && (
        <div className="w-5 h-5 bg-[#171717] rounded-full flex items-center justify-center flex-shrink-0">
          <Check className="h-3 w-3 text-white" />
        </div>
      )}
    </button>
  );
}
