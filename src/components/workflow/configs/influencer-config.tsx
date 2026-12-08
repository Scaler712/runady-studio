'use client';

import { useState, useEffect } from 'react';
import { useWorkflowStore } from '@/lib/workflows/store';
import type { InfluencerNodeConfig } from '@/lib/workflows/types';
import { ASPECT_RATIOS, IMAGE_RESOLUTIONS } from '@/lib/workflows/constants';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { VariablePicker } from '../variable-picker';
import { Check, User } from 'lucide-react';

interface Character {
  id: string;
  name: string;
  description?: string;
  prompt_details?: string;
  image_url?: string;
}

export function InfluencerConfig({ nodeId }: { nodeId: string }) {
  const nodes = useWorkflowStore((s) => s.nodes);
  const updateNodeConfig = useWorkflowStore((s) => s.updateNodeConfig);
  const node = nodes.find((n) => n.id === nodeId);
  const [characters, setCharacters] = useState<Character[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Fetch characters from API
    async function fetchCharacters() {
      try {
        const res = await fetch('/api/characters');
        if (res.ok) {
          const data = await res.json();
          // Transform API response to match our interface
          const chars = (data.characters || []).map((c: Record<string, unknown>) => ({
            id: c.id,
            name: c.name,
            description: c.description,
            prompt_details: c.prompt_details,
            // Get primary image URL from images array
            image_url: Array.isArray(c.images)
              ? (c.images.find((img: Record<string, unknown>) => img.is_primary) || c.images[0])?.image_url
              : undefined,
          }));
          setCharacters(chars);
        }
      } catch (err) {
        console.error('Failed to fetch characters:', err);
      } finally {
        setLoading(false);
      }
    }
    fetchCharacters();
  }, []);

  if (!node) return null;

  const config = node.data.config as InfluencerNodeConfig;

  const update = (changes: Partial<InfluencerNodeConfig>) => {
    updateNodeConfig(nodeId, changes);
  };

  const selectCharacter = (char: Character) => {
    update({
      characterId: char.id,
      characterName: char.name,
    });
  };

  const selectedChar = characters.find((c) => c.id === config.characterId);

  return (
    <div className="space-y-6">
      {/* Mode Selection */}
      <div className="space-y-2">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Mode</span>
        <Select
          value={config.mode || 'selector'}
          onValueChange={(v) => update({ mode: v as 'selector' | 'generate' })}
        >
          <SelectTrigger className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px] hover:shadow-sm transition-all duration-150">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="bg-[#1e1e1e] border-[#333] rounded-xl shadow-xl">
            <SelectItem value="selector">
              <span className="flex items-center gap-2">
                Selector Only
                <span className="text-xs text-[#ABABAB]">— Pass character data downstream</span>
              </span>
            </SelectItem>
            <SelectItem value="generate">
              <span className="flex items-center gap-2">
                Generate Image
                <span className="text-xs text-[#ABABAB]">— Create image with character</span>
              </span>
            </SelectItem>
          </SelectContent>
        </Select>
        <p className="text-[11px] text-[#CDCDCD]">
          {config.mode === 'generate'
            ? 'Generate an image using the selected character\'s appearance'
            : 'Output character details for use in downstream Image Generation nodes'
          }
        </p>
      </div>

      <div className="h-px bg-[#2a2a2a]" />

      {/* Character Selection */}
      <div className="space-y-2">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Character</span>
        {loading ? (
          <div className="text-sm text-[#ABABAB] py-4 text-center">Loading characters...</div>
        ) : characters.length === 0 ? (
          <div className="text-sm text-[#ABABAB] py-4 text-center border border-dashed border-[#333] rounded-xl">
            No characters found. Create one in the Characters section.
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2 max-h-[240px] overflow-y-auto">
            {characters.map((char) => (
              <button
                key={char.id}
                onClick={() => selectCharacter(char)}
                className={`relative flex flex-col items-center p-2 rounded-xl border transition-all text-left ${
                  config.characterId === char.id
                    ? 'border-purple-500 bg-purple-50'
                    : 'border-[#333] hover:border-[#ABABAB] hover:bg-[#222]'
                }`}
              >
                {config.characterId === char.id && (
                  <div className="absolute top-1 right-1 w-4 h-4 bg-purple-500 rounded-full flex items-center justify-center">
                    <Check className="w-2.5 h-2.5 text-white" />
                  </div>
                )}
                {char.image_url ? (
                  <img
                    src={char.image_url}
                    alt={char.name}
                    loading="lazy"
                    className="w-12 h-12 rounded-full object-cover mb-1"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-full bg-[#2a2a2a] flex items-center justify-center mb-1">
                    <User className="w-6 h-6 text-[#ABABAB]" />
                  </div>
                )}
                <span className="text-xs font-medium text-[#e0e0e0] truncate w-full text-center">
                  {char.name}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Selected Character Preview */}
      {selectedChar && (
        <div className="rounded-xl border border-[#333] bg-[#222] px-4 py-3 space-y-2">
          <div className="flex items-center gap-2">
            {selectedChar.image_url ? (
              <img
                src={selectedChar.image_url}
                alt={selectedChar.name}
                loading="lazy"
                className="w-10 h-10 rounded-full object-cover"
              />
            ) : (
              <div className="w-10 h-10 rounded-full bg-[#E5E5E3] flex items-center justify-center">
                <User className="w-5 h-5 text-[#ABABAB]" />
              </div>
            )}
            <div>
              <p className="text-sm font-medium text-[#e0e0e0]">{selectedChar.name}</p>
              {selectedChar.description && (
                <p className="text-xs text-[#ABABAB] line-clamp-1">{selectedChar.description}</p>
              )}
            </div>
          </div>

          {/* Include Prompt Details Toggle */}
          <div className="flex items-center justify-between pt-2 border-t border-[#333]">
            <div className="space-y-0.5">
              <Label className="text-xs text-[#e0e0e0]">Include Prompt Details</Label>
              <p className="text-[10px] text-[#ABABAB]">Pass appearance details downstream</p>
            </div>
            <Switch
              checked={config.includePromptDetails ?? true}
              onCheckedChange={(v) => update({ includePromptDetails: v })}
            />
          </div>
        </div>
      )}

      {/* Generate Mode Options */}
      {config.mode === 'generate' && (
        <>
          <div className="h-px bg-[#2a2a2a]" />

          <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Generation Settings</span>

          {/* Prompt From Input */}
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label className="text-[13px] text-[#e0e0e0]">Prompt From Input</Label>
              <p className="text-[11px] text-[#CDCDCD]">Use prompt from connected node</p>
            </div>
            <Switch
              checked={config.promptFromInput ?? false}
              onCheckedChange={(v) => update({ promptFromInput: v })}
            />
          </div>

          {!config.promptFromInput && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-[13px] text-[#e0e0e0]">Additional Prompt</Label>
                <VariablePicker nodeId={nodeId} onInsert={(v) => update({ prompt: (config.prompt || '') + v })} />
              </div>
              <Textarea
                value={config.prompt || ''}
                onChange={(e) => update({ prompt: e.target.value })}
                placeholder="Additional scene details, pose, expression..."
                className="bg-[#222] border-[#333] text-[#e0e0e0] min-h-[80px] text-[13px] rounded-xl focus:ring-1 focus:ring-[#D4D4D4] focus:border-[#444] transition-shadow"
                rows={3}
              />
              <p className="text-[11px] text-[#CDCDCD]">
                Combined with character&apos;s appearance details
              </p>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label className="text-[13px] text-[#e0e0e0]">Aspect Ratio</Label>
              <Select
                value={config.aspectRatio || '9:16'}
                onValueChange={(v) => update({ aspectRatio: v as '9:16' | '16:9' | '1:1' })}
              >
                <SelectTrigger className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px] hover:shadow-sm transition-all duration-150">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-[#1e1e1e] border-[#333] rounded-xl shadow-xl">
                  {ASPECT_RATIOS.map((ar) => (
                    <SelectItem key={ar.value} value={ar.value}>
                      {ar.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label className="text-[13px] text-[#e0e0e0]">Resolution</Label>
              <Select
                value={config.resolution || '2K'}
                onValueChange={(v) => update({ resolution: v })}
              >
                <SelectTrigger className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px] hover:shadow-sm transition-all duration-150">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-[#1e1e1e] border-[#333] rounded-xl shadow-xl">
                  {IMAGE_RESOLUTIONS.map((res) => (
                    <SelectItem key={res.value} value={res.value}>
                      {res.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </>
      )}

      {/* Selector Mode Info */}
      {config.mode !== 'generate' && selectedChar && (
        <div className="rounded-xl border border-[#333] bg-[#222] px-4 py-3">
          <p className="text-xs text-[#e0e0e0]">
            <strong>Output:</strong> Character ID, name, and prompt details will be available
            for downstream nodes via{' '}
            <code className="bg-[#2a2a2a] px-1 rounded text-[#666666]">{'{{influencer.output.promptDetails}}'}</code>
          </p>
        </div>
      )}
    </div>
  );
}
