'use client';

import { useState, useCallback } from 'react';
import Image from 'next/image';
import {
  Sparkles,
  Loader2,
  Copy,
  Check,
  RefreshCw,
  User,
  Mic,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface VoiceDescriptionGeneratorProps {
  characterImage?: string | null;
  characterBio?: string;
  characterName?: string;
  onDescriptionGenerated?: (description: VoiceDescription) => void;
  className?: string;
}

export interface VoiceDescription {
  summary: string;
  age_range: string;
  tone: string;
  pace: string;
  accent: string;
  texture: string;
  energy: string;
  characteristics: string[];
  elevenlabs_prompt: string;
}

// Sample voice descriptions for different archetypes
const VOICE_ARCHETYPES = [
  {
    id: 'warm_mentor',
    label: 'Warm Mentor',
    description: 'Comforting, wise, approachable teacher',
  },
  {
    id: 'energetic_coach',
    label: 'Energetic Coach',
    description: 'High-energy, motivational, dynamic',
  },
  {
    id: 'calm_expert',
    label: 'Calm Expert',
    description: 'Composed, knowledgeable, measured',
  },
  {
    id: 'friendly_guide',
    label: 'Friendly Guide',
    description: 'Relatable, conversational, casual',
  },
  {
    id: 'professional_authority',
    label: 'Professional Authority',
    description: 'Confident, polished, commanding',
  },
  {
    id: 'storyteller',
    label: 'Engaging Storyteller',
    description: 'Expressive, captivating, varied',
  },
];

export function VoiceDescriptionGenerator({
  characterImage,
  characterBio,
  characterName,
  onDescriptionGenerated,
  className,
}: VoiceDescriptionGeneratorProps) {
  const [isGenerating, setIsGenerating] = useState(false);
  const [selectedArchetype, setSelectedArchetype] = useState<string | null>(
    null
  );
  const [customNotes, setCustomNotes] = useState('');
  const [generatedDescription, setGeneratedDescription] =
    useState<VoiceDescription | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const handleGenerate = useCallback(async () => {
    setIsGenerating(true);
    setError(null);

    try {
      const response = await fetch('/api/generate-voice-description', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          characterImage,
          characterBio,
          characterName,
          archetype: selectedArchetype,
          customNotes,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Generation failed');
      }

      const data = await response.json();
      setGeneratedDescription(data);
      onDescriptionGenerated?.(data);
    } catch (err) {
      console.error('Voice description generation failed:', err);
      setError(
        err instanceof Error ? err.message : 'Failed to generate description'
      );
    } finally {
      setIsGenerating(false);
    }
  }, [
    characterImage,
    characterBio,
    characterName,
    selectedArchetype,
    customNotes,
    onDescriptionGenerated,
  ]);

  const handleCopy = useCallback(async (text: string, field: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 2000);
    } catch (err) {
      console.error('Copy failed:', err);
    }
  }, []);

  return (
    <div className={cn('space-y-6', className)}>
      {/* Character Preview */}
      <div className="flex items-center gap-4 p-4 bg-[#F8F8F7] rounded-xl">
        <div className="w-16 h-16 rounded-xl bg-gradient-to-br from-gray-700 to-gray-700 flex items-center justify-center overflow-hidden flex-shrink-0">
          {characterImage ? (
            <Image
              src={characterImage}
              alt={characterName || 'Character'}
              width={64}
              height={64}
              className="w-full h-full object-cover"
            />
          ) : (
            <User className="h-8 w-8 text-white/50" />
          )}
        </div>
        <div className="flex-1 min-w-0">
          <h4 className="font-medium text-[#1A1A1A]">
            {characterName || 'Character'}
          </h4>
          {characterBio && (
            <p className="text-sm text-[#6B6B6B] line-clamp-2 mt-0.5">
              {characterBio}
            </p>
          )}
        </div>
      </div>

      {/* Voice Archetype Selection */}
      <div>
        <h4 className="text-sm font-medium text-[#1A1A1A] mb-3">
          Voice Archetype (Optional)
        </h4>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
          {VOICE_ARCHETYPES.map((archetype) => (
            <button
              key={archetype.id}
              onClick={() =>
                setSelectedArchetype(
                  selectedArchetype === archetype.id ? null : archetype.id
                )
              }
              className={cn(
                'p-3 text-left rounded-xl border-2 transition-all',
                selectedArchetype === archetype.id
                  ? 'border-[#1A1A1A] bg-[#F8F8F7]'
                  : 'border-[#EBEBEB] bg-white hover:border-[#DCDCDC]'
              )}
            >
              <p className="text-sm font-medium text-[#1A1A1A]">
                {archetype.label}
              </p>
              <p className="text-xs text-[#6B6B6B] mt-0.5">
                {archetype.description}
              </p>
            </button>
          ))}
        </div>
      </div>

      {/* Custom Notes */}
      <div>
        <h4 className="text-sm font-medium text-[#1A1A1A] mb-2">
          Additional Notes (Optional)
        </h4>
        <textarea
          value={customNotes}
          onChange={(e) => setCustomNotes(e.target.value)}
          placeholder="Add any specific voice characteristics you want, e.g., 'slight southern accent', 'raspy undertone', 'speaks slowly and deliberately'..."
          rows={3}
          className="w-full px-4 py-3 bg-[#F8F8F7] border border-[#EBEBEB] rounded-xl text-[#1A1A1A] text-sm placeholder:text-[#ABABAB] focus:outline-none focus:border-[#1A1A1A] transition-all resize-none"
        />
      </div>

      {/* Generate Button */}
      <button
        onClick={handleGenerate}
        disabled={isGenerating}
        className="w-full px-6 py-4 bg-[#1A1A1A] hover:bg-[#333] text-white font-medium rounded-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
      >
        {isGenerating ? (
          <>
            <Loader2 className="h-5 w-5 animate-spin" />
            Generating Voice Description...
          </>
        ) : generatedDescription ? (
          <>
            <RefreshCw className="h-5 w-5" />
            Regenerate Description
          </>
        ) : (
          <>
            <Sparkles className="h-5 w-5" />
            Generate Voice Description
          </>
        )}
      </button>

      {/* Error */}
      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-600">
          {error}
        </div>
      )}

      {/* Generated Description */}
      {generatedDescription && (
        <div className="space-y-4 p-5 bg-white rounded-2xl border border-[#EBEBEB]">
          <div className="flex items-center gap-2 pb-3 border-b border-[#EBEBEB]">
            <Mic className="h-5 w-5 text-gray-700" />
            <h3 className="font-semibold text-[#1A1A1A]">
              Generated Voice Description
            </h3>
          </div>

          {/* Summary */}
          <div>
            <p className="text-sm text-[#6B6B6B] mb-2">Summary</p>
            <p className="text-[#1A1A1A]">{generatedDescription.summary}</p>
          </div>

          {/* Voice Attributes Grid */}
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            <div className="p-3 bg-[#F8F8F7] rounded-xl">
              <p className="text-xs text-[#ABABAB] mb-1">Age Range</p>
              <p className="text-sm font-medium text-[#1A1A1A]">
                {generatedDescription.age_range}
              </p>
            </div>
            <div className="p-3 bg-[#F8F8F7] rounded-xl">
              <p className="text-xs text-[#ABABAB] mb-1">Tone</p>
              <p className="text-sm font-medium text-[#1A1A1A]">
                {generatedDescription.tone}
              </p>
            </div>
            <div className="p-3 bg-[#F8F8F7] rounded-xl">
              <p className="text-xs text-[#ABABAB] mb-1">Pace</p>
              <p className="text-sm font-medium text-[#1A1A1A]">
                {generatedDescription.pace}
              </p>
            </div>
            <div className="p-3 bg-[#F8F8F7] rounded-xl">
              <p className="text-xs text-[#ABABAB] mb-1">Accent</p>
              <p className="text-sm font-medium text-[#1A1A1A]">
                {generatedDescription.accent}
              </p>
            </div>
            <div className="p-3 bg-[#F8F8F7] rounded-xl">
              <p className="text-xs text-[#ABABAB] mb-1">Texture</p>
              <p className="text-sm font-medium text-[#1A1A1A]">
                {generatedDescription.texture}
              </p>
            </div>
            <div className="p-3 bg-[#F8F8F7] rounded-xl">
              <p className="text-xs text-[#ABABAB] mb-1">Energy</p>
              <p className="text-sm font-medium text-[#1A1A1A]">
                {generatedDescription.energy}
              </p>
            </div>
          </div>

          {/* Characteristics */}
          <div>
            <p className="text-sm text-[#6B6B6B] mb-2">Characteristics</p>
            <div className="flex flex-wrap gap-2">
              {generatedDescription.characteristics.map((char, i) => (
                <span
                  key={i}
                  className="px-3 py-1.5 bg-gray-50 text-gray-800 text-sm rounded-lg"
                >
                  {char}
                </span>
              ))}
            </div>
          </div>

          {/* ElevenLabs Prompt */}
          <div className="pt-4 border-t border-[#EBEBEB]">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm font-medium text-[#1A1A1A]">
                ElevenLabs Voice Design Prompt
              </p>
              <button
                onClick={() =>
                  handleCopy(generatedDescription.elevenlabs_prompt, 'prompt')
                }
                className="flex items-center gap-1 text-xs text-[#6B6B6B] hover:text-[#1A1A1A] transition-colors"
              >
                {copiedField === 'prompt' ? (
                  <>
                    <Check className="h-3 w-3" />
                    Copied!
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" />
                    Copy
                  </>
                )}
              </button>
            </div>
            <div className="p-4 bg-[#1A1A1A] rounded-xl">
              <p className="text-sm text-white/90 font-mono whitespace-pre-wrap">
                {generatedDescription.elevenlabs_prompt}
              </p>
            </div>
            <p className="text-xs text-[#ABABAB] mt-2">
              Use this prompt with ElevenLabs Voice Design to generate a
              matching voice
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

export default VoiceDescriptionGenerator;
