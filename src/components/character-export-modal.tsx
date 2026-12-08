'use client';

import { useState } from 'react';
import {
  Download,
  Copy,
  Check,
  FileText,
  FileJson,
  FolderArchive,
  Loader2,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import type {
  InfluencerCharacterWithImages,
  Influencer,
} from '@/lib/supabase/influencer-types';

interface CharacterExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  character: InfluencerCharacterWithImages;
  influencer?: Influencer;
}

type ExportFormat = 'markdown' | 'json' | 'images';

interface ExportOption {
  id: ExportFormat;
  name: string;
  description: string;
  icon: React.ReactNode;
  extension: string;
}

const EXPORT_OPTIONS: ExportOption[] = [
  {
    id: 'markdown',
    name: 'Markdown',
    description: 'Export character bible as .md file',
    icon: <FileText className="h-5 w-5" />,
    extension: '.md',
  },
  {
    id: 'json',
    name: 'JSON',
    description: 'Export all character data as .json',
    icon: <FileJson className="h-5 w-5" />,
    extension: '.json',
  },
  {
    id: 'images',
    name: 'Images ZIP',
    description: 'Download all character images',
    icon: <FolderArchive className="h-5 w-5" />,
    extension: '.zip',
  },
];

export function CharacterExportModal({
  isOpen,
  onClose,
  character,
  influencer,
}: CharacterExportModalProps) {
  const [selectedFormat, setSelectedFormat] = useState<ExportFormat>('markdown');
  const [isExporting, setIsExporting] = useState(false);
  const [copied, setCopied] = useState(false);

  const generateMarkdown = (): string => {
    const lines: string[] = [];

    lines.push(`# CHARACTER BIBLE: ${character.name}`);
    lines.push('');

    if (influencer) {
      lines.push(`**Influencer:** ${influencer.name}`);
      lines.push(`**Niche:** ${influencer.niche}`);
      lines.push('');
    }

    // Core Concept
    if (character.concept) {
      lines.push('## Core Concept');
      lines.push(character.concept);
      lines.push('');
    }

    // Demographics
    if (character.demographics) {
      lines.push('## Demographics');
      if (character.demographics.age) lines.push(`- **Age:** ${character.demographics.age}`);
      if (character.demographics.gender)
        lines.push(`- **Gender:** ${character.demographics.gender}`);
      if (character.demographics.ethnicity)
        lines.push(`- **Ethnicity:** ${character.demographics.ethnicity}`);
      if (character.demographics.location)
        lines.push(`- **Location/Background:** ${character.demographics.location}`);
      lines.push('');
    }

    // Physical Appearance
    if (character.physical_appearance) {
      lines.push('## Physical Appearance');
      if (character.physical_appearance.face)
        lines.push(`- **Face:** ${character.physical_appearance.face}`);
      if (character.physical_appearance.hair)
        lines.push(`- **Hair:** ${character.physical_appearance.hair}`);
      if (character.physical_appearance.build)
        lines.push(`- **Build:** ${character.physical_appearance.build}`);
      if (character.physical_appearance.skin_tone)
        lines.push(`- **Skin Tone:** ${character.physical_appearance.skin_tone}`);
      if (character.physical_appearance.eye_color)
        lines.push(`- **Eye Color:** ${character.physical_appearance.eye_color}`);
      if (character.physical_appearance.features?.length) {
        lines.push(`- **Distinguishing Features:** ${character.physical_appearance.features.join(', ')}`);
      }
      lines.push('');
    }

    // Style
    if (character.style) {
      lines.push('## Style');
      if (character.style.clothing?.length) {
        lines.push(`- **Typical Clothing:** ${character.style.clothing.join(', ')}`);
      }
      if (character.style.colors?.length) {
        lines.push(`- **Colors:** ${character.style.colors.join(', ')}`);
      }
      if (character.style.accessories?.length) {
        lines.push(`- **Accessories:** ${character.style.accessories.join(', ')}`);
      }
      if (character.style.aesthetic) {
        lines.push(`- **Overall Aesthetic:** ${character.style.aesthetic}`);
      }
      lines.push('');
    }

    // Settings
    if (character.settings) {
      lines.push('## Settings');
      if (character.settings.primary_setting) {
        lines.push(`- **Primary Setting:** ${character.settings.primary_setting}`);
      }
      if (character.settings.secondary_settings?.length) {
        lines.push(`- **Secondary Settings:** ${character.settings.secondary_settings.join(', ')}`);
      }
      if (character.settings.lighting) {
        lines.push(`- **Lighting Style:** ${character.settings.lighting}`);
      }
      lines.push('');
    }

    // Energy & Presence
    if (character.energy_presence) {
      lines.push('## Energy & Presence');
      if (character.energy_presence.expression) {
        lines.push(`- **Expression:** ${character.energy_presence.expression}`);
      }
      if (character.energy_presence.vibe) {
        lines.push(`- **Vibe:** ${character.energy_presence.vibe}`);
      }
      if (character.energy_presence.feeling) {
        lines.push(`- **How They Make People Feel:** ${character.energy_presence.feeling}`);
      }
      lines.push('');
    }

    // Authority Signals
    if (character.authority_signals?.length) {
      lines.push('## Authority Signals');
      character.authority_signals.forEach((signal) => {
        lines.push(`- ${signal}`);
      });
      lines.push('');
    }

    // Unique Angle
    if (character.unique_angle) {
      lines.push('## Unique Angle');
      lines.push(character.unique_angle);
      lines.push('');
    }

    // Character Bible (if exists)
    if (character.character_bible) {
      lines.push('## Full Character Bible');
      lines.push(character.character_bible);
      lines.push('');
    }

    // Working Prompts from Images
    const imagesWithPrompts = character.images?.filter((img) => img.prompt) || [];
    if (imagesWithPrompts.length > 0) {
      lines.push('## Working Prompts');
      imagesWithPrompts.forEach((img) => {
        lines.push(`### ${img.image_type.charAt(0).toUpperCase() + img.image_type.slice(1)} Prompt`);
        lines.push('```');
        lines.push(img.prompt || '');
        lines.push('```');
        lines.push('');
      });
    }

    // Base Images
    if (character.images?.length) {
      lines.push('## Base Images');
      character.images.forEach((img) => {
        lines.push(`- [${img.image_type}${img.is_primary ? ' (Primary)' : ''}](${img.image_url})`);
      });
      lines.push('');
    }

    // Metadata
    lines.push('---');
    lines.push(`*Generated: ${new Date().toISOString()}*`);
    lines.push(`*Character ID: ${character.id}*`);

    return lines.join('\n');
  };

  const generateJSON = (): string => {
    const data = {
      character: {
        id: character.id,
        name: character.name,
        influencer_id: character.influencer_id,
        concept: character.concept,
        demographics: character.demographics,
        physical_appearance: character.physical_appearance,
        style: character.style,
        settings: character.settings,
        energy_presence: character.energy_presence,
        authority_signals: character.authority_signals,
        unique_angle: character.unique_angle,
        character_bible: character.character_bible,
        is_active: character.is_active,
        created_at: character.created_at,
        updated_at: character.updated_at,
      },
      influencer: influencer
        ? {
            id: influencer.id,
            name: influencer.name,
            niche: influencer.niche,
            niche_category: influencer.niche_category,
          }
        : null,
      images:
        character.images?.map((img) => ({
          id: img.id,
          url: img.image_url,
          thumbnail_url: img.thumbnail_url,
          image_type: img.image_type,
          is_primary: img.is_primary,
          prompt: img.prompt,
          prompt_template: img.prompt_template,
          metadata: img.metadata,
          created_at: img.created_at,
        })) || [],
      exported_at: new Date().toISOString(),
    };

    return JSON.stringify(data, null, 2);
  };

  const downloadFile = (content: string, filename: string, mimeType: string) => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const downloadImages = async () => {
    if (!character.images?.length) return;

    const { proxyDownload } = await import('@/lib/proxy-fetch');
    for (const img of character.images) {
      try {
        await proxyDownload(
          img.image_url,
          `${character.name.toLowerCase().replace(/\s+/g, '-')}-${img.image_type}-${img.id.slice(0, 8)}.png`
        );
      } catch (error) {
        console.error('Error downloading image:', error);
      }
    }
  };

  const handleExport = async () => {
    setIsExporting(true);

    try {
      const filename = character.name.toLowerCase().replace(/\s+/g, '-');

      switch (selectedFormat) {
        case 'markdown': {
          const markdown = generateMarkdown();
          downloadFile(markdown, `${filename}-character-bible.md`, 'text/markdown');
          break;
        }
        case 'json': {
          const json = generateJSON();
          downloadFile(json, `${filename}-character-data.json`, 'application/json');
          break;
        }
        case 'images': {
          await downloadImages();
          break;
        }
      }
    } catch (error) {
      console.error('Export error:', error);
    } finally {
      setIsExporting(false);
    }
  };

  const handleCopyBible = async () => {
    const markdown = generateMarkdown();
    await navigator.clipboard.writeText(markdown);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const imageCount = character.images?.length || 0;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="bg-white sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold text-[#1A1A1A]">
            Export Character
          </DialogTitle>
          <DialogDescription className="text-sm text-[#6B6B6B]">
            Export {character.name}&apos;s data in your preferred format.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-4">
          {/* Export Options */}
          <div className="space-y-3">
            {EXPORT_OPTIONS.map((option) => {
              const isDisabled = option.id === 'images' && imageCount === 0;

              return (
                <button
                  key={option.id}
                  onClick={() => !isDisabled && setSelectedFormat(option.id)}
                  disabled={isDisabled}
                  className={`w-full flex items-center gap-4 p-4 rounded-xl border-2 transition-all text-left ${
                    selectedFormat === option.id
                      ? 'border-gray-900 bg-gray-50'
                      : isDisabled
                        ? 'border-[#EBEBEB] bg-[#F8F8F7] opacity-50 cursor-not-allowed'
                        : 'border-[#EBEBEB] hover:border-[#DCDCDC]'
                  }`}
                >
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                      selectedFormat === option.id
                        ? 'bg-gray-100 text-gray-700'
                        : 'bg-[#F8F8F7] text-[#6B6B6B]'
                    }`}
                  >
                    {option.icon}
                  </div>
                  <div className="flex-1">
                    <p
                      className={`font-medium ${
                        selectedFormat === option.id ? 'text-gray-800' : 'text-[#1A1A1A]'
                      }`}
                    >
                      {option.name}
                    </p>
                    <p className="text-sm text-[#6B6B6B]">
                      {option.id === 'images'
                        ? `${imageCount} image${imageCount !== 1 ? 's' : ''} available`
                        : option.description}
                    </p>
                  </div>
                  <div
                    className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                      selectedFormat === option.id
                        ? 'border-gray-900 bg-gray-500'
                        : 'border-[#DCDCDC]'
                    }`}
                  >
                    {selectedFormat === option.id && <Check className="h-3 w-3 text-white" />}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Quick Copy */}
          <div className="pt-4 border-t border-[#EBEBEB]">
            <button
              onClick={handleCopyBible}
              className="w-full flex items-center justify-center gap-2 px-4 py-3 text-sm text-[#6B6B6B] hover:text-[#1A1A1A] hover:bg-[#F8F8F7] rounded-xl transition-all"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4 text-green-600" />
                  <span className="text-green-600">Copied to clipboard!</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" />
                  Copy Bible to Clipboard
                </>
              )}
            </button>
          </div>
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-3 pt-4 border-t border-[#EBEBEB]">
          <button
            onClick={onClose}
            className="px-5 py-2.5 text-sm text-[#6B6B6B] hover:text-[#1A1A1A] hover:bg-[#F8F8F7] rounded-xl transition-all"
          >
            Cancel
          </button>
          <button
            onClick={handleExport}
            disabled={isExporting || (selectedFormat === 'images' && imageCount === 0)}
            className="px-5 py-2.5 bg-[#1A1A1A] hover:bg-[#333] text-white text-sm font-medium rounded-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
          >
            {isExporting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            {isExporting ? 'Exporting...' : 'Export'}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
