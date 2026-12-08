'use client';

import { useState, useEffect, use } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  Loader2,
  User,
  MoreVertical,
  Star,
  Trash2,
  Image as ImageIcon,
  Download,
  Copy,
  Check,
  AlertCircle,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { CharacterDetailEditor } from '@/components/character-detail-editor';
import {
  getCharacterWithImages,
  getInfluencer,
  updateCharacter,
  deleteCharacter,
  setActiveCharacter,
  type InfluencerCharacterWithImages,
  type Influencer,
} from '@/lib/supabase/influencers';
import type { CharacterConcept, CharacterBible } from '@/types/character-concept';

interface CharacterDetailPageProps {
  params: Promise<{ id: string }>;
}

export default function CharacterDetailPage({ params }: CharacterDetailPageProps) {
  const { id } = use(params);
  const router = useRouter();
  const { user } = useAuth();
  const [character, setCharacter] = useState<InfluencerCharacterWithImages | null>(null);
  const [influencer, setInfluencer] = useState<Influencer | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (user && id) {
      loadCharacter();
    }
  }, [user, id]);

  const loadCharacter = async () => {
    setIsLoading(true);
    try {
      const characterData = await getCharacterWithImages(id);
      if (characterData) {
        setCharacter(characterData);
        const influencerData = await getInfluencer(characterData.influencer_id);
        setInfluencer(influencerData);
      }
    } catch (error) {
      console.error('Error loading character:', error);
    } finally {
      setIsLoading(false);
    }
  };

  // Convert database character to CharacterConcept format
  const toCharacterConcept = (char: InfluencerCharacterWithImages): CharacterConcept => {
    return {
      id: char.id,
      name: char.name,
      tagline: char.concept || '',
      demographics: {
        age: parseInt(char.demographics?.age || '30'),
        gender: char.demographics?.gender || '',
        ethnicity: char.demographics?.ethnicity || '',
        location: char.demographics?.location || '',
      },
      physicalAppearance: {
        face: char.physical_appearance?.face || '',
        hair: char.physical_appearance?.hair || '',
        build: char.physical_appearance?.build || '',
        distinguishingFeatures: char.physical_appearance?.features || [],
      },
      style: {
        clothing: (char.style?.clothing || []).join(', '),
        colors: char.style?.colors || [],
        accessories: char.style?.accessories || [],
        aesthetic: char.style?.aesthetic || '',
      },
      settings: {
        primary: char.settings?.primary_setting || '',
        secondary: char.settings?.secondary_settings || [],
        lighting: char.settings?.lighting || '',
      },
      energyPresence: {
        expression: char.energy_presence?.expression || '',
        vibe: char.energy_presence?.vibe || '',
        howTheyMakePeopleFeel: char.energy_presence?.feeling || '',
      },
      authoritySignals: char.authority_signals || [],
      uniqueAngle: char.unique_angle || '',
      whyItWorks: '',
    };
  };

  // Parse character bible from JSON string
  const getCharacterBible = (char: InfluencerCharacterWithImages): CharacterBible | null => {
    if (!char.character_bible) return null;
    try {
      return typeof char.character_bible === 'string'
        ? JSON.parse(char.character_bible)
        : char.character_bible;
    } catch {
      return null;
    }
  };

  const handleUpdate = async (concept: CharacterConcept, bible: CharacterBible | null) => {
    if (!character) return;

    setIsSaving(true);
    try {
      const updated = await updateCharacter(character.id, {
        name: concept.name,
        concept: concept.tagline,
        demographics: {
          age: String(concept.demographics.age),
          gender: concept.demographics.gender,
          ethnicity: concept.demographics.ethnicity,
          location: concept.demographics.location,
        },
        physical_appearance: {
          face: concept.physicalAppearance.face,
          hair: concept.physicalAppearance.hair,
          build: concept.physicalAppearance.build,
          features: concept.physicalAppearance.distinguishingFeatures,
        },
        style: {
          clothing: [concept.style.clothing],
          colors: concept.style.colors,
          accessories: concept.style.accessories,
          aesthetic: concept.style.aesthetic,
        },
        settings: {
          primary_setting: concept.settings.primary,
          secondary_settings: concept.settings.secondary,
          lighting: concept.settings.lighting,
        },
        energy_presence: {
          expression: concept.energyPresence.expression,
          vibe: concept.energyPresence.vibe,
          feeling: concept.energyPresence.howTheyMakePeopleFeel,
        },
        authority_signals: concept.authoritySignals,
        unique_angle: concept.uniqueAngle,
        character_bible: bible ? JSON.stringify(bible) : null,
      });

      if (updated) {
        setCharacter({
          ...character,
          ...updated,
          images: character.images,
        });
      }
    } catch (error) {
      console.error('Error updating character:', error);
      alert('Failed to update character');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!character || !confirm('Are you sure you want to delete this character? This cannot be undone.')) {
      return;
    }

    const success = await deleteCharacter(character.id);
    if (success) {
      router.push('/influencers/characters');
    } else {
      alert('Failed to delete character');
    }
  };

  const handleSetActive = async () => {
    if (!character) return;

    const success = await setActiveCharacter(character.influencer_id, character.id);
    if (success) {
      setCharacter({ ...character, is_active: true });
      setShowMenu(false);
    }
  };

  const handleCopyVisualPrompt = () => {
    const bible = character ? getCharacterBible(character) : null;
    if (bible?.visualPrompt) {
      navigator.clipboard.writeText(bible.visualPrompt);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleExportBible = () => {
    const bible = character ? getCharacterBible(character) : null;
    if (!bible) return;

    const concept = toCharacterConcept(character!);
    let markdown = `# Character Bible: ${concept.name}\n\n`;
    markdown += `**Tagline:** ${concept.tagline}\n\n`;

    markdown += `## Demographics\n`;
    markdown += `- Age: ${concept.demographics.age}\n`;
    markdown += `- Gender: ${concept.demographics.gender}\n`;
    markdown += `- Ethnicity: ${concept.demographics.ethnicity}\n`;
    markdown += `- Location: ${concept.demographics.location}\n\n`;

    markdown += `## Physical Appearance\n`;
    markdown += `- Face: ${concept.physicalAppearance.face}\n`;
    markdown += `- Hair: ${concept.physicalAppearance.hair}\n`;
    markdown += `- Build: ${concept.physicalAppearance.build}\n`;
    markdown += `- Features: ${concept.physicalAppearance.distinguishingFeatures.join(', ')}\n\n`;

    markdown += `## Style\n`;
    markdown += `- Clothing: ${concept.style.clothing}\n`;
    markdown += `- Colors: ${concept.style.colors.join(', ')}\n`;
    markdown += `- Accessories: ${concept.style.accessories.join(', ')}\n`;
    markdown += `- Aesthetic: ${concept.style.aesthetic}\n\n`;

    markdown += `## Settings\n`;
    markdown += `- Primary: ${concept.settings.primary}\n`;
    markdown += `- Secondary: ${concept.settings.secondary.join(', ')}\n`;
    markdown += `- Lighting: ${concept.settings.lighting}\n\n`;

    markdown += `## Energy & Presence\n`;
    markdown += `- Expression: ${concept.energyPresence.expression}\n`;
    markdown += `- Vibe: ${concept.energyPresence.vibe}\n`;
    markdown += `- How they make people feel: ${concept.energyPresence.howTheyMakePeopleFeel}\n\n`;

    markdown += `## Authority Signals\n`;
    concept.authoritySignals.forEach((signal) => {
      markdown += `- ${signal}\n`;
    });
    markdown += '\n';

    markdown += `## Unique Angle\n${concept.uniqueAngle}\n\n`;

    if (bible.visualPrompt) {
      markdown += `## Visual Prompt (for AI Generation)\n\`\`\`\n${bible.visualPrompt}\n\`\`\`\n\n`;
    }

    if (bible.contentGuidelines) {
      markdown += `## Content Guidelines\n`;
      markdown += `### Topics\n${bible.contentGuidelines.topics.map((t) => `- ${t}`).join('\n')}\n\n`;
      markdown += `### Tone\n${bible.contentGuidelines.tone}\n\n`;
      markdown += `### Vocabulary\n${bible.contentGuidelines.vocabulary.join(', ')}\n\n`;
      markdown += `### Topics to Avoid\n${bible.contentGuidelines.avoidTopics.map((t) => `- ${t}`).join('\n')}\n\n`;
    }

    if (bible.brandVoice) {
      markdown += `## Brand Voice\n`;
      markdown += `### Personality\n${bible.brandVoice.personality}\n\n`;
      markdown += `### Speaking Style\n${bible.brandVoice.speakingStyle}\n\n`;
      markdown += `### Catchphrases\n${bible.brandVoice.catchphrases.map((p) => `- "${p}"`).join('\n')}\n\n`;
    }

    const blob = new Blob([markdown], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `character-bible-${concept.name.toLowerCase().replace(/\s+/g, '-')}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#F3F4F6] flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-[#9CA3AF]" />
      </div>
    );
  }

  if (!character) {
    return (
      <div className="min-h-screen bg-[#F3F4F6] flex items-center justify-center">
        <div className="text-center">
          <AlertCircle className="h-12 w-12 text-[#9CA3AF] mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-[#171717] mb-2">Character not found</h2>
          <p className="text-[#374151] mb-4">This character may have been deleted.</p>
          <Link
            href="/influencers/characters"
            className="text-[#374151] hover:text-[#374151] font-medium"
          >
            Back to Characters
          </Link>
        </div>
      </div>
    );
  }

  const concept = toCharacterConcept(character);
  const bible = getCharacterBible(character);
  const primaryImage = character.images?.find((img) => img.is_primary) || character.images?.[0];

  return (
    <div className="min-h-screen bg-[#F3F4F6]">
      {/* Header */}
      <div className="sticky top-0 z-20 bg-white border-b border-[rgba(34,42,53,0.06)]">
        <div className="max-w-5xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <button
                onClick={() => router.push('/influencers/characters')}
                className="p-2 text-[#374151] hover:text-[#171717] hover:bg-[#F3F4F6] rounded-lg transition-all"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
              <div className="flex items-center gap-3">
                {primaryImage ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={primaryImage.image_url}
                    alt={character.name}
                    loading="lazy"
                    className="w-10 h-10 rounded-full object-cover"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-full bg-[#F3F4F6] flex items-center justify-center">
                    <User className="h-5 w-5 text-[#374151]" />
                  </div>
                )}
                <div>
                  <div className="flex items-center gap-2">
                    <h1 className="text-lg font-semibold text-[#171717]">{character.name}</h1>
                    {character.is_active && (
                      <span className="px-2 py-0.5 bg-green-100 text-green-700 text-xs font-medium rounded flex items-center gap-1">
                        <Star className="h-3 w-3" />
                        Active
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-[#374151]">
                    {influencer?.name} - {influencer?.niche}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {isSaving && (
                <span className="text-sm text-[#9CA3AF] flex items-center gap-1">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  Saving...
                </span>
              )}

              {bible?.visualPrompt && (
                <button
                  onClick={handleCopyVisualPrompt}
                  className="px-4 py-2 text-[#374151] hover:text-[#171717] hover:bg-[#F3F4F6] rounded-xl transition-all flex items-center gap-2"
                >
                  {copied ? (
                    <>
                      <Check className="h-4 w-4 text-green-600" />
                      Copied!
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" />
                      Copy Prompt
                    </>
                  )}
                </button>
              )}

              {bible && (
                <button
                  onClick={handleExportBible}
                  className="px-4 py-2 text-[#374151] hover:text-[#171717] hover:bg-[#F3F4F6] rounded-xl transition-all flex items-center gap-2"
                >
                  <Download className="h-4 w-4" />
                  Export
                </button>
              )}

              {/* More Menu */}
              <div className="relative">
                <button
                  onClick={() => setShowMenu(!showMenu)}
                  className="p-2 text-[#374151] hover:text-[#171717] hover:bg-[#F3F4F6] rounded-lg transition-all"
                >
                  <MoreVertical className="h-5 w-5" />
                </button>

                {showMenu && (
                  <>
                    <div className="fixed inset-0 z-10" onClick={() => setShowMenu(false)} />
                    <div className="absolute right-0 top-full mt-1 w-48 bg-white rounded-xl shadow-lg border border-[rgba(34,42,53,0.06)] py-1 z-20">
                      <Link
                        href={`/influencers/characters/${id}/images`}
                        onClick={() => setShowMenu(false)}
                        className="w-full flex items-center gap-2 px-4 py-2 text-sm text-[#374151] hover:bg-[#F3F4F6] hover:text-[#171717]"
                      >
                        <ImageIcon className="h-4 w-4" />
                        Generate Images
                      </Link>
                      {!character.is_active && (
                        <button
                          onClick={handleSetActive}
                          className="w-full flex items-center gap-2 px-4 py-2 text-sm text-[#374151] hover:bg-[#F3F4F6] hover:text-[#171717]"
                        >
                          <Star className="h-4 w-4" />
                          Set as Active
                        </button>
                      )}
                      <hr className="my-1 border-[rgba(34,42,53,0.06)]" />
                      <button
                        onClick={handleDelete}
                        className="w-full flex items-center gap-2 px-4 py-2 text-sm text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="h-4 w-4" />
                        Delete Character
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-4xl mx-auto px-6 py-8">
        {/* Character Images */}
        {character.images && character.images.length > 0 && (
          <div className="mb-8">
            <h2 className="text-sm font-medium text-[#9CA3AF] uppercase tracking-wide mb-4">
              Character Images
            </h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {character.images.map((image) => (
                <div
                  key={image.id}
                  className={`relative aspect-square rounded-xl overflow-hidden border-2 ${
                    image.is_primary ? 'border-[#171717]' : 'border-transparent'
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={image.image_url}
                    alt={`${character.name} - ${image.image_type}`}
                    loading="lazy"
                    className="w-full h-full object-cover"
                  />
                  {image.is_primary && (
                    <div className="absolute top-2 left-2 px-2 py-1 bg-[#F9FAFB]0 text-white text-xs font-medium rounded">
                      Primary
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Character Details Editor */}
        <CharacterDetailEditor
          concept={concept}
          bible={bible}
          onUpdate={handleUpdate}
        />
      </div>
    </div>
  );
}
