'use client';

import { useState, useCallback, useEffect } from 'react';
import {
  RotateCcw,
  Play,
  Loader2,
  Volume2,
  Gauge,
  Fingerprint,
  Sparkles,
  FastForward,
  Music2,
} from 'lucide-react';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { AudioPlayer } from './audio-player';
import type { VoiceProvider, VoiceSettings } from './voice-card';
import { cn } from '@/lib/utils';

interface VoiceSettingsEditorProps {
  provider: VoiceProvider;
  settings: VoiceSettings;
  onChange: (settings: VoiceSettings) => void;
  voiceId?: string; // Provider voice ID for preview generation
  onPreview?: (text: string) => Promise<string>; // Returns audio URL
  className?: string;
}

// Default settings by provider
const DEFAULT_SETTINGS: Record<VoiceProvider, VoiceSettings> = {
  elevenlabs: {
    stability: 0.5,
    similarity_boost: 0.75,
    style: 0,
    use_speaker_boost: true,
  },
  minimax: {
    speed: 1.0,
    pitch: 1.0,
    volume: 1.0,
  },
  custom: {},
};

// Preset configurations
const ELEVENLABS_PRESETS = [
  {
    id: 'natural',
    name: 'Natural',
    description: 'Balanced and natural sounding',
    settings: { stability: 0.5, similarity_boost: 0.75, style: 0 },
  },
  {
    id: 'expressive',
    name: 'Expressive',
    description: 'More emotional variation',
    settings: { stability: 0.3, similarity_boost: 0.6, style: 0.5 },
  },
  {
    id: 'consistent',
    name: 'Consistent',
    description: 'Stable and predictable',
    settings: { stability: 0.8, similarity_boost: 0.9, style: 0 },
  },
  {
    id: 'dramatic',
    name: 'Dramatic',
    description: 'Maximum expressiveness',
    settings: { stability: 0.2, similarity_boost: 0.5, style: 0.8 },
  },
];

const MINIMAX_PRESETS = [
  {
    id: 'normal',
    name: 'Normal',
    description: 'Standard pace and pitch',
    settings: { speed: 1.0, pitch: 1.0, volume: 1.0 },
  },
  {
    id: 'slow',
    name: 'Slow & Clear',
    description: 'Slower for clarity',
    settings: { speed: 0.8, pitch: 1.0, volume: 1.0 },
  },
  {
    id: 'fast',
    name: 'Fast & Energetic',
    description: 'Quicker delivery',
    settings: { speed: 1.3, pitch: 1.1, volume: 1.0 },
  },
  {
    id: 'deep',
    name: 'Deep',
    description: 'Lower pitch',
    settings: { speed: 0.95, pitch: 0.85, volume: 1.0 },
  },
];

export function VoiceSettingsEditor({
  provider,
  settings,
  onChange,
  voiceId,
  onPreview,
  className,
}: VoiceSettingsEditorProps) {
  const [previewText, setPreviewText] = useState(
    'Hello! This is a preview of how my voice sounds with these settings.'
  );
  const [isGeneratingPreview, setIsGeneratingPreview] = useState(false);
  const [previewAudioUrl, setPreviewAudioUrl] = useState<string | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);

  // Get current settings with defaults
  const currentSettings = {
    ...DEFAULT_SETTINGS[provider],
    ...settings,
  };

  // Update a single setting
  const updateSetting = useCallback(
    (key: keyof VoiceSettings, value: number | boolean) => {
      onChange({
        ...currentSettings,
        [key]: value,
      });
    },
    [currentSettings, onChange]
  );

  // Reset to defaults
  const handleReset = useCallback(() => {
    onChange(DEFAULT_SETTINGS[provider]);
  }, [provider, onChange]);

  // Apply a preset
  const applyPreset = useCallback(
    (presetSettings: Partial<VoiceSettings>) => {
      onChange({
        ...currentSettings,
        ...presetSettings,
      });
    },
    [currentSettings, onChange]
  );

  // Generate preview
  const handlePreview = useCallback(async () => {
    if (!onPreview || !previewText.trim()) return;

    setIsGeneratingPreview(true);
    setPreviewError(null);
    setPreviewAudioUrl(null);

    try {
      const audioUrl = await onPreview(previewText);
      setPreviewAudioUrl(audioUrl);
    } catch (err) {
      console.error('Preview generation failed:', err);
      setPreviewError(
        err instanceof Error ? err.message : 'Failed to generate preview'
      );
    } finally {
      setIsGeneratingPreview(false);
    }
  }, [onPreview, previewText]);

  // Clear preview when settings change
  useEffect(() => {
    setPreviewAudioUrl(null);
  }, [settings]);

  const presets =
    provider === 'elevenlabs' ? ELEVENLABS_PRESETS : MINIMAX_PRESETS;

  return (
    <div className={cn('space-y-6', className)}>
      {/* Presets */}
      <div>
        <h4 className="text-sm font-medium text-[#1A1A1A] mb-3">
          Quick Presets
        </h4>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
          {presets.map((preset) => (
            <button
              key={preset.id}
              onClick={() => applyPreset(preset.settings)}
              className="p-3 text-left bg-[#F8F8F7] hover:bg-[#EBEBEB] rounded-xl transition-all"
            >
              <p className="text-sm font-medium text-[#1A1A1A]">
                {preset.name}
              </p>
              <p className="text-xs text-[#6B6B6B] mt-0.5">
                {preset.description}
              </p>
            </button>
          ))}
        </div>
      </div>

      {/* ElevenLabs Settings */}
      {provider === 'elevenlabs' && (
        <div className="space-y-5">
          {/* Stability */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label className="flex items-center gap-2 text-sm">
                <Gauge className="h-4 w-4 text-[#6B6B6B]" />
                Stability
              </Label>
              <span className="text-sm text-[#6B6B6B]">
                {Math.round((currentSettings.stability ?? 0.5) * 100)}%
              </span>
            </div>
            <Slider
              value={[(currentSettings.stability ?? 0.5) * 100]}
              min={0}
              max={100}
              step={1}
              onValueChange={([value]) =>
                updateSetting('stability', value / 100)
              }
            />
            <p className="text-xs text-[#ABABAB]">
              Higher stability = more consistent but less expressive
            </p>
          </div>

          {/* Similarity Boost */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label className="flex items-center gap-2 text-sm">
                <Fingerprint className="h-4 w-4 text-[#6B6B6B]" />
                Similarity Boost
              </Label>
              <span className="text-sm text-[#6B6B6B]">
                {Math.round((currentSettings.similarity_boost ?? 0.75) * 100)}%
              </span>
            </div>
            <Slider
              value={[(currentSettings.similarity_boost ?? 0.75) * 100]}
              min={0}
              max={100}
              step={1}
              onValueChange={([value]) =>
                updateSetting('similarity_boost', value / 100)
              }
            />
            <p className="text-xs text-[#ABABAB]">
              Higher = closer to original voice, may amplify artifacts
            </p>
          </div>

          {/* Style */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label className="flex items-center gap-2 text-sm">
                <Sparkles className="h-4 w-4 text-[#6B6B6B]" />
                Style Exaggeration
              </Label>
              <span className="text-sm text-[#6B6B6B]">
                {Math.round((currentSettings.style ?? 0) * 100)}%
              </span>
            </div>
            <Slider
              value={[(currentSettings.style ?? 0) * 100]}
              min={0}
              max={100}
              step={1}
              onValueChange={([value]) => updateSetting('style', value / 100)}
            />
            <p className="text-xs text-[#ABABAB]">
              Amplifies the style of the original speaker
            </p>
          </div>

          {/* Speaker Boost */}
          <div className="flex items-center justify-between p-4 bg-[#F8F8F7] rounded-xl">
            <div>
              <Label className="flex items-center gap-2 text-sm font-medium">
                <Volume2 className="h-4 w-4 text-[#6B6B6B]" />
                Speaker Boost
              </Label>
              <p className="text-xs text-[#6B6B6B] mt-1">
                Boosts clarity and reduces artifacts
              </p>
            </div>
            <Switch
              checked={currentSettings.use_speaker_boost ?? true}
              onCheckedChange={(checked) =>
                updateSetting('use_speaker_boost', checked)
              }
            />
          </div>
        </div>
      )}

      {/* MiniMax Settings */}
      {provider === 'minimax' && (
        <div className="space-y-5">
          {/* Speed */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label className="flex items-center gap-2 text-sm">
                <FastForward className="h-4 w-4 text-[#6B6B6B]" />
                Speed
              </Label>
              <span className="text-sm text-[#6B6B6B]">
                {(currentSettings.speed ?? 1.0).toFixed(2)}x
              </span>
            </div>
            <Slider
              value={[(currentSettings.speed ?? 1.0) * 100]}
              min={50}
              max={200}
              step={5}
              onValueChange={([value]) => updateSetting('speed', value / 100)}
            />
            <p className="text-xs text-[#ABABAB]">
              0.5x (slow) to 2x (fast), 1x is normal
            </p>
          </div>

          {/* Pitch */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label className="flex items-center gap-2 text-sm">
                <Music2 className="h-4 w-4 text-[#6B6B6B]" />
                Pitch
              </Label>
              <span className="text-sm text-[#6B6B6B]">
                {(currentSettings.pitch ?? 1.0).toFixed(2)}x
              </span>
            </div>
            <Slider
              value={[(currentSettings.pitch ?? 1.0) * 100]}
              min={50}
              max={150}
              step={5}
              onValueChange={([value]) => updateSetting('pitch', value / 100)}
            />
            <p className="text-xs text-[#ABABAB]">
              Lower = deeper voice, higher = brighter voice
            </p>
          </div>

          {/* Volume */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label className="flex items-center gap-2 text-sm">
                <Volume2 className="h-4 w-4 text-[#6B6B6B]" />
                Volume
              </Label>
              <span className="text-sm text-[#6B6B6B]">
                {Math.round((currentSettings.volume ?? 1.0) * 100)}%
              </span>
            </div>
            <Slider
              value={[(currentSettings.volume ?? 1.0) * 100]}
              min={50}
              max={150}
              step={5}
              onValueChange={([value]) => updateSetting('volume', value / 100)}
            />
            <p className="text-xs text-[#ABABAB]">
              Adjust output volume level
            </p>
          </div>
        </div>
      )}

      {/* Custom provider message */}
      {provider === 'custom' && (
        <div className="p-4 bg-[#F8F8F7] rounded-xl text-center">
          <p className="text-sm text-[#6B6B6B]">
            Custom voices use their own settings. Configure them through the
            provider&apos;s interface.
          </p>
        </div>
      )}

      {/* Preview Section */}
      {onPreview && provider !== 'custom' && (
        <div className="space-y-3 pt-4 border-t border-[#EBEBEB]">
          <h4 className="text-sm font-medium text-[#1A1A1A]">Test Voice</h4>

          <textarea
            value={previewText}
            onChange={(e) => setPreviewText(e.target.value)}
            placeholder="Enter text to preview..."
            rows={2}
            className="w-full px-4 py-3 bg-[#F8F8F7] border border-[#EBEBEB] rounded-xl text-[#1A1A1A] text-sm placeholder:text-[#ABABAB] focus:outline-none focus:border-[#1A1A1A] transition-all resize-none"
          />

          <button
            onClick={handlePreview}
            disabled={isGeneratingPreview || !previewText.trim()}
            className="w-full px-4 py-3 bg-[#1A1A1A] hover:bg-[#333] text-white font-medium rounded-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {isGeneratingPreview ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Generating Preview...
              </>
            ) : (
              <>
                <Play className="h-4 w-4" />
                Generate Preview
              </>
            )}
          </button>

          {previewError && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-600">
              {previewError}
            </div>
          )}

          {previewAudioUrl && (
            <AudioPlayer
              src={previewAudioUrl}
              title="Voice Preview"
              variant="compact"
              showDownload={false}
            />
          )}
        </div>
      )}

      {/* Reset Button */}
      <div className="pt-4 border-t border-[#EBEBEB]">
        <button
          onClick={handleReset}
          className="flex items-center gap-2 text-sm text-[#6B6B6B] hover:text-[#1A1A1A] transition-colors"
        >
          <RotateCcw className="h-4 w-4" />
          Reset to Defaults
        </button>
      </div>
    </div>
  );
}

export default VoiceSettingsEditor;
