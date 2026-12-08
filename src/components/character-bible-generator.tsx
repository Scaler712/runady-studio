'use client';

import { useState } from 'react';
import {
  Loader2,
  Sparkles,
  BookOpen,
  Save,
  RefreshCw,
  User,
  Palette,
  MapPin,
  Zap,
  Award,
  MessageSquare,
  Image,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import type {
  InfluencerCharacter,
  CharacterDemographics,
  CharacterPhysicalAppearance,
  CharacterStyle,
  CharacterSettings,
  CharacterEnergyPresence,
} from '@/lib/supabase/influencer-types';

interface CharacterBibleGeneratorProps {
  character: InfluencerCharacter;
  onSave: (bible: string) => Promise<void>;
  onSaveCharacterData: (data: Partial<InfluencerCharacter>) => Promise<void>;
}

interface BibleSection {
  id: string;
  title: string;
  icon: React.ReactNode;
  content: string;
  isExpanded: boolean;
}

export function CharacterBibleGenerator({
  character,
  onSave,
  onSaveCharacterData,
}: CharacterBibleGeneratorProps) {
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [generatedBible, setGeneratedBible] = useState<string>(character.character_bible || '');
  const [sections, setSections] = useState<BibleSection[]>([]);
  const [activeTab, setActiveTab] = useState<'generate' | 'edit'>('generate');

  // Form state for manual editing
  const [demographics, setDemographics] = useState<CharacterDemographics>(
    character.demographics || {}
  );
  const [physicalAppearance, setPhysicalAppearance] = useState<CharacterPhysicalAppearance>(
    character.physical_appearance || {}
  );
  const [style, setStyle] = useState<CharacterStyle>(character.style || {});
  const [settings, setSettings] = useState<CharacterSettings>(character.settings || {});
  const [energyPresence, setEnergyPresence] = useState<CharacterEnergyPresence>(
    character.energy_presence || {}
  );
  const [authoritySignals, setAuthoritySignals] = useState<string[]>(
    character.authority_signals || []
  );
  const [uniqueAngle, setUniqueAngle] = useState<string>(character.unique_angle || '');
  const [concept, setConcept] = useState<string>(character.concept || '');

  const generateBible = async () => {
    setIsGenerating(true);
    try {
      const response = await fetch('/api/generate-character-bible', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          characterId: character.id,
          name: character.name,
          concept,
          demographics,
          physicalAppearance,
          style,
          settings,
          energyPresence,
          authoritySignals,
          uniqueAngle,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to generate character bible');
      }

      const data = await response.json();
      setGeneratedBible(data.bible);
      parseBibleIntoSections(data.bible);
    } catch (error) {
      console.error('Error generating bible:', error);
    } finally {
      setIsGenerating(false);
    }
  };

  const parseBibleIntoSections = (bible: string) => {
    const sectionRegex = /## ([^\n]+)\n([\s\S]*?)(?=## |$)/g;
    const parsedSections: BibleSection[] = [];
    let match;

    const iconMap: Record<string, React.ReactNode> = {
      'Core Concept': <Sparkles className="h-4 w-4" />,
      Demographics: <User className="h-4 w-4" />,
      'Physical Appearance': <User className="h-4 w-4" />,
      Style: <Palette className="h-4 w-4" />,
      Settings: <MapPin className="h-4 w-4" />,
      'Energy & Presence': <Zap className="h-4 w-4" />,
      'Authority Signals': <Award className="h-4 w-4" />,
      'Unique Angle': <Sparkles className="h-4 w-4" />,
      'Voice Notes': <MessageSquare className="h-4 w-4" />,
      'Working Prompts': <Image className="h-4 w-4" />,
      'Base Images': <Image className="h-4 w-4" />,
    };

    while ((match = sectionRegex.exec(bible)) !== null) {
      const title = match[1].trim();
      parsedSections.push({
        id: title.toLowerCase().replace(/\s+/g, '-'),
        title,
        icon: iconMap[title] || <BookOpen className="h-4 w-4" />,
        content: match[2].trim(),
        isExpanded: true,
      });
    }

    setSections(parsedSections);
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      // Save the character bible
      await onSave(generatedBible);

      // Save the structured data
      await onSaveCharacterData({
        concept,
        demographics,
        physical_appearance: physicalAppearance,
        style,
        settings,
        energy_presence: energyPresence,
        authority_signals: authoritySignals,
        unique_angle: uniqueAngle,
        character_bible: generatedBible,
      });
    } catch (error) {
      console.error('Error saving bible:', error);
    } finally {
      setIsSaving(false);
    }
  };

  const toggleSection = (sectionId: string) => {
    setSections(
      sections.map((s) => (s.id === sectionId ? { ...s, isExpanded: !s.isExpanded } : s))
    );
  };

  const addToArray = (setter: React.Dispatch<React.SetStateAction<string[]>>, value: string) => {
    if (value.trim()) {
      setter((prev) => [...prev, value.trim()]);
    }
  };

  const removeFromArray = (
    setter: React.Dispatch<React.SetStateAction<string[]>>,
    index: number
  ) => {
    setter((prev) => prev.filter((_, i) => i !== index));
  };

  return (
    <div className="bg-white rounded-2xl border border-[#EBEBEB] overflow-hidden">
      {/* Header */}
      <div className="p-6 border-b border-[#EBEBEB]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gray-100 flex items-center justify-center">
              <BookOpen className="h-5 w-5 text-gray-700" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-[#1A1A1A]">Character Bible</h2>
              <p className="text-sm text-[#6B6B6B]">
                Define every detail of {character.name}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={generateBible}
              disabled={isGenerating}
              className="px-4 py-2 bg-[#1A1A1A] hover:bg-[#333] text-white text-sm font-medium rounded-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
            >
              {isGenerating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="h-4 w-4" />
              )}
              {isGenerating ? 'Generating...' : 'Generate Bible'}
            </button>
            <button
              onClick={handleSave}
              disabled={isSaving || !generatedBible}
              className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white text-sm font-medium rounded-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
            >
              {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {isSaving ? 'Saving...' : 'Save Bible'}
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-4 mt-6">
          <button
            onClick={() => setActiveTab('generate')}
            className={`px-4 py-2 text-sm font-medium rounded-lg transition-all ${
              activeTab === 'generate'
                ? 'bg-[#1A1A1A] text-white'
                : 'text-[#6B6B6B] hover:text-[#1A1A1A] hover:bg-[#F8F8F7]'
            }`}
          >
            Edit Details
          </button>
          <button
            onClick={() => setActiveTab('edit')}
            className={`px-4 py-2 text-sm font-medium rounded-lg transition-all ${
              activeTab === 'edit'
                ? 'bg-[#1A1A1A] text-white'
                : 'text-[#6B6B6B] hover:text-[#1A1A1A] hover:bg-[#F8F8F7]'
            }`}
          >
            View Bible
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="p-6">
        {activeTab === 'generate' ? (
          <div className="space-y-8">
            {/* Core Concept */}
            <div>
              <label className="block text-sm font-medium text-[#1A1A1A] mb-2">
                <Sparkles className="h-4 w-4 inline mr-2" />
                Core Concept
              </label>
              <textarea
                value={concept}
                onChange={(e) => setConcept(e.target.value)}
                placeholder="2-3 sentence description of this character..."
                className="w-full px-4 py-3 bg-[#F8F8F7] border border-[#EBEBEB] rounded-xl text-[#1A1A1A] text-sm placeholder:text-[#ABABAB] focus:outline-none focus:border-[#1A1A1A] transition-all resize-none"
                rows={3}
              />
            </div>

            {/* Demographics */}
            <div>
              <h3 className="text-sm font-medium text-[#1A1A1A] mb-4 flex items-center gap-2">
                <User className="h-4 w-4" />
                Demographics
              </h3>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-[#6B6B6B] mb-1">Age</label>
                  <input
                    type="text"
                    value={demographics.age || ''}
                    onChange={(e) => setDemographics({ ...demographics, age: e.target.value })}
                    placeholder="e.g., 28"
                    className="w-full px-4 py-2.5 bg-[#F8F8F7] border border-[#EBEBEB] rounded-xl text-[#1A1A1A] text-sm placeholder:text-[#ABABAB] focus:outline-none focus:border-[#1A1A1A] transition-all"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#6B6B6B] mb-1">Gender</label>
                  <input
                    type="text"
                    value={demographics.gender || ''}
                    onChange={(e) => setDemographics({ ...demographics, gender: e.target.value })}
                    placeholder="e.g., Female"
                    className="w-full px-4 py-2.5 bg-[#F8F8F7] border border-[#EBEBEB] rounded-xl text-[#1A1A1A] text-sm placeholder:text-[#ABABAB] focus:outline-none focus:border-[#1A1A1A] transition-all"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#6B6B6B] mb-1">Ethnicity</label>
                  <input
                    type="text"
                    value={demographics.ethnicity || ''}
                    onChange={(e) =>
                      setDemographics({ ...demographics, ethnicity: e.target.value })
                    }
                    placeholder="e.g., East Asian"
                    className="w-full px-4 py-2.5 bg-[#F8F8F7] border border-[#EBEBEB] rounded-xl text-[#1A1A1A] text-sm placeholder:text-[#ABABAB] focus:outline-none focus:border-[#1A1A1A] transition-all"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#6B6B6B] mb-1">Location/Background</label>
                  <input
                    type="text"
                    value={demographics.location || ''}
                    onChange={(e) => setDemographics({ ...demographics, location: e.target.value })}
                    placeholder="e.g., Los Angeles, California"
                    className="w-full px-4 py-2.5 bg-[#F8F8F7] border border-[#EBEBEB] rounded-xl text-[#1A1A1A] text-sm placeholder:text-[#ABABAB] focus:outline-none focus:border-[#1A1A1A] transition-all"
                  />
                </div>
              </div>
            </div>

            {/* Physical Appearance */}
            <div>
              <h3 className="text-sm font-medium text-[#1A1A1A] mb-4 flex items-center gap-2">
                <User className="h-4 w-4" />
                Physical Appearance
              </h3>
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2">
                  <label className="block text-xs text-[#6B6B6B] mb-1">Face</label>
                  <textarea
                    value={physicalAppearance.face || ''}
                    onChange={(e) =>
                      setPhysicalAppearance({ ...physicalAppearance, face: e.target.value })
                    }
                    placeholder="Detailed face description..."
                    className="w-full px-4 py-2.5 bg-[#F8F8F7] border border-[#EBEBEB] rounded-xl text-[#1A1A1A] text-sm placeholder:text-[#ABABAB] focus:outline-none focus:border-[#1A1A1A] transition-all resize-none"
                    rows={2}
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#6B6B6B] mb-1">Hair</label>
                  <input
                    type="text"
                    value={physicalAppearance.hair || ''}
                    onChange={(e) =>
                      setPhysicalAppearance({ ...physicalAppearance, hair: e.target.value })
                    }
                    placeholder="Color, style, length..."
                    className="w-full px-4 py-2.5 bg-[#F8F8F7] border border-[#EBEBEB] rounded-xl text-[#1A1A1A] text-sm placeholder:text-[#ABABAB] focus:outline-none focus:border-[#1A1A1A] transition-all"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#6B6B6B] mb-1">Build</label>
                  <input
                    type="text"
                    value={physicalAppearance.build || ''}
                    onChange={(e) =>
                      setPhysicalAppearance({ ...physicalAppearance, build: e.target.value })
                    }
                    placeholder="Body type..."
                    className="w-full px-4 py-2.5 bg-[#F8F8F7] border border-[#EBEBEB] rounded-xl text-[#1A1A1A] text-sm placeholder:text-[#ABABAB] focus:outline-none focus:border-[#1A1A1A] transition-all"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#6B6B6B] mb-1">Skin Tone</label>
                  <input
                    type="text"
                    value={physicalAppearance.skin_tone || ''}
                    onChange={(e) =>
                      setPhysicalAppearance({ ...physicalAppearance, skin_tone: e.target.value })
                    }
                    placeholder="e.g., Warm olive"
                    className="w-full px-4 py-2.5 bg-[#F8F8F7] border border-[#EBEBEB] rounded-xl text-[#1A1A1A] text-sm placeholder:text-[#ABABAB] focus:outline-none focus:border-[#1A1A1A] transition-all"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#6B6B6B] mb-1">Eye Color</label>
                  <input
                    type="text"
                    value={physicalAppearance.eye_color || ''}
                    onChange={(e) =>
                      setPhysicalAppearance({ ...physicalAppearance, eye_color: e.target.value })
                    }
                    placeholder="e.g., Dark brown"
                    className="w-full px-4 py-2.5 bg-[#F8F8F7] border border-[#EBEBEB] rounded-xl text-[#1A1A1A] text-sm placeholder:text-[#ABABAB] focus:outline-none focus:border-[#1A1A1A] transition-all"
                  />
                </div>
              </div>
            </div>

            {/* Style */}
            <div>
              <h3 className="text-sm font-medium text-[#1A1A1A] mb-4 flex items-center gap-2">
                <Palette className="h-4 w-4" />
                Style
              </h3>
              <div className="space-y-4">
                <div>
                  <label className="block text-xs text-[#6B6B6B] mb-1">Overall Aesthetic</label>
                  <input
                    type="text"
                    value={style.aesthetic || ''}
                    onChange={(e) => setStyle({ ...style, aesthetic: e.target.value })}
                    placeholder="e.g., Clean minimalist with pops of color"
                    className="w-full px-4 py-2.5 bg-[#F8F8F7] border border-[#EBEBEB] rounded-xl text-[#1A1A1A] text-sm placeholder:text-[#ABABAB] focus:outline-none focus:border-[#1A1A1A] transition-all"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#6B6B6B] mb-2">Typical Clothing</label>
                  <div className="flex flex-wrap gap-2 mb-2">
                    {(style.clothing || []).map((item, i) => (
                      <span
                        key={i}
                        className="px-3 py-1.5 bg-gray-50 text-gray-800 text-xs rounded-lg flex items-center gap-2"
                      >
                        {item}
                        <button
                          onClick={() =>
                            setStyle({
                              ...style,
                              clothing: (style.clothing || []).filter((_, idx) => idx !== i),
                            })
                          }
                          className="hover:text-gray-900"
                        >
                          &times;
                        </button>
                      </span>
                    ))}
                  </div>
                  <input
                    type="text"
                    placeholder="Add clothing item and press Enter..."
                    className="w-full px-4 py-2.5 bg-[#F8F8F7] border border-[#EBEBEB] rounded-xl text-[#1A1A1A] text-sm placeholder:text-[#ABABAB] focus:outline-none focus:border-[#1A1A1A] transition-all"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        const input = e.target as HTMLInputElement;
                        if (input.value.trim()) {
                          setStyle({
                            ...style,
                            clothing: [...(style.clothing || []), input.value.trim()],
                          });
                          input.value = '';
                        }
                      }
                    }}
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#6B6B6B] mb-2">Color Palette</label>
                  <div className="flex flex-wrap gap-2 mb-2">
                    {(style.colors || []).map((color, i) => (
                      <span
                        key={i}
                        className="px-3 py-1.5 bg-blue-50 text-blue-700 text-xs rounded-lg flex items-center gap-2"
                      >
                        {color}
                        <button
                          onClick={() =>
                            setStyle({
                              ...style,
                              colors: (style.colors || []).filter((_, idx) => idx !== i),
                            })
                          }
                          className="hover:text-blue-900"
                        >
                          &times;
                        </button>
                      </span>
                    ))}
                  </div>
                  <input
                    type="text"
                    placeholder="Add color and press Enter..."
                    className="w-full px-4 py-2.5 bg-[#F8F8F7] border border-[#EBEBEB] rounded-xl text-[#1A1A1A] text-sm placeholder:text-[#ABABAB] focus:outline-none focus:border-[#1A1A1A] transition-all"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        const input = e.target as HTMLInputElement;
                        if (input.value.trim()) {
                          setStyle({
                            ...style,
                            colors: [...(style.colors || []), input.value.trim()],
                          });
                          input.value = '';
                        }
                      }
                    }}
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#6B6B6B] mb-2">Accessories</label>
                  <div className="flex flex-wrap gap-2 mb-2">
                    {(style.accessories || []).map((acc, i) => (
                      <span
                        key={i}
                        className="px-3 py-1.5 bg-amber-50 text-amber-700 text-xs rounded-lg flex items-center gap-2"
                      >
                        {acc}
                        <button
                          onClick={() =>
                            setStyle({
                              ...style,
                              accessories: (style.accessories || []).filter((_, idx) => idx !== i),
                            })
                          }
                          className="hover:text-amber-900"
                        >
                          &times;
                        </button>
                      </span>
                    ))}
                  </div>
                  <input
                    type="text"
                    placeholder="Add accessory and press Enter..."
                    className="w-full px-4 py-2.5 bg-[#F8F8F7] border border-[#EBEBEB] rounded-xl text-[#1A1A1A] text-sm placeholder:text-[#ABABAB] focus:outline-none focus:border-[#1A1A1A] transition-all"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        const input = e.target as HTMLInputElement;
                        if (input.value.trim()) {
                          setStyle({
                            ...style,
                            accessories: [...(style.accessories || []), input.value.trim()],
                          });
                          input.value = '';
                        }
                      }
                    }}
                  />
                </div>
              </div>
            </div>

            {/* Settings */}
            <div>
              <h3 className="text-sm font-medium text-[#1A1A1A] mb-4 flex items-center gap-2">
                <MapPin className="h-4 w-4" />
                Settings
              </h3>
              <div className="space-y-4">
                <div>
                  <label className="block text-xs text-[#6B6B6B] mb-1">Primary Setting</label>
                  <input
                    type="text"
                    value={settings.primary_setting || ''}
                    onChange={(e) => setSettings({ ...settings, primary_setting: e.target.value })}
                    placeholder="e.g., Modern home office with plants"
                    className="w-full px-4 py-2.5 bg-[#F8F8F7] border border-[#EBEBEB] rounded-xl text-[#1A1A1A] text-sm placeholder:text-[#ABABAB] focus:outline-none focus:border-[#1A1A1A] transition-all"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#6B6B6B] mb-1">Lighting Style</label>
                  <input
                    type="text"
                    value={settings.lighting || ''}
                    onChange={(e) => setSettings({ ...settings, lighting: e.target.value })}
                    placeholder="e.g., Natural, warm, golden hour"
                    className="w-full px-4 py-2.5 bg-[#F8F8F7] border border-[#EBEBEB] rounded-xl text-[#1A1A1A] text-sm placeholder:text-[#ABABAB] focus:outline-none focus:border-[#1A1A1A] transition-all"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#6B6B6B] mb-2">Secondary Settings</label>
                  <div className="flex flex-wrap gap-2 mb-2">
                    {(settings.secondary_settings || []).map((setting, i) => (
                      <span
                        key={i}
                        className="px-3 py-1.5 bg-green-50 text-green-700 text-xs rounded-lg flex items-center gap-2"
                      >
                        {setting}
                        <button
                          onClick={() =>
                            setSettings({
                              ...settings,
                              secondary_settings: (settings.secondary_settings || []).filter(
                                (_, idx) => idx !== i
                              ),
                            })
                          }
                          className="hover:text-green-900"
                        >
                          &times;
                        </button>
                      </span>
                    ))}
                  </div>
                  <input
                    type="text"
                    placeholder="Add setting and press Enter..."
                    className="w-full px-4 py-2.5 bg-[#F8F8F7] border border-[#EBEBEB] rounded-xl text-[#1A1A1A] text-sm placeholder:text-[#ABABAB] focus:outline-none focus:border-[#1A1A1A] transition-all"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        const input = e.target as HTMLInputElement;
                        if (input.value.trim()) {
                          setSettings({
                            ...settings,
                            secondary_settings: [
                              ...(settings.secondary_settings || []),
                              input.value.trim(),
                            ],
                          });
                          input.value = '';
                        }
                      }
                    }}
                  />
                </div>
              </div>
            </div>

            {/* Energy & Presence */}
            <div>
              <h3 className="text-sm font-medium text-[#1A1A1A] mb-4 flex items-center gap-2">
                <Zap className="h-4 w-4" />
                Energy & Presence
              </h3>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-[#6B6B6B] mb-1">Default Expression</label>
                  <input
                    type="text"
                    value={energyPresence.expression || ''}
                    onChange={(e) =>
                      setEnergyPresence({ ...energyPresence, expression: e.target.value })
                    }
                    placeholder="e.g., Warm, genuine smile"
                    className="w-full px-4 py-2.5 bg-[#F8F8F7] border border-[#EBEBEB] rounded-xl text-[#1A1A1A] text-sm placeholder:text-[#ABABAB] focus:outline-none focus:border-[#1A1A1A] transition-all"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#6B6B6B] mb-1">Overall Vibe</label>
                  <input
                    type="text"
                    value={energyPresence.vibe || ''}
                    onChange={(e) =>
                      setEnergyPresence({ ...energyPresence, vibe: e.target.value })
                    }
                    placeholder="e.g., Confident yet approachable"
                    className="w-full px-4 py-2.5 bg-[#F8F8F7] border border-[#EBEBEB] rounded-xl text-[#1A1A1A] text-sm placeholder:text-[#ABABAB] focus:outline-none focus:border-[#1A1A1A] transition-all"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs text-[#6B6B6B] mb-1">
                    How They Make People Feel
                  </label>
                  <input
                    type="text"
                    value={energyPresence.feeling || ''}
                    onChange={(e) =>
                      setEnergyPresence({ ...energyPresence, feeling: e.target.value })
                    }
                    placeholder="e.g., Inspired, motivated, understood"
                    className="w-full px-4 py-2.5 bg-[#F8F8F7] border border-[#EBEBEB] rounded-xl text-[#1A1A1A] text-sm placeholder:text-[#ABABAB] focus:outline-none focus:border-[#1A1A1A] transition-all"
                  />
                </div>
              </div>
            </div>

            {/* Authority Signals */}
            <div>
              <h3 className="text-sm font-medium text-[#1A1A1A] mb-4 flex items-center gap-2">
                <Award className="h-4 w-4" />
                Authority Signals
              </h3>
              <div className="flex flex-wrap gap-2 mb-2">
                {authoritySignals.map((signal, i) => (
                  <span
                    key={i}
                    className="px-3 py-1.5 bg-indigo-50 text-indigo-700 text-xs rounded-lg flex items-center gap-2"
                  >
                    {signal}
                    <button
                      onClick={() => removeFromArray(setAuthoritySignals, i)}
                      className="hover:text-indigo-900"
                    >
                      &times;
                    </button>
                  </span>
                ))}
              </div>
              <input
                type="text"
                placeholder="Add authority signal and press Enter..."
                className="w-full px-4 py-2.5 bg-[#F8F8F7] border border-[#EBEBEB] rounded-xl text-[#1A1A1A] text-sm placeholder:text-[#ABABAB] focus:outline-none focus:border-[#1A1A1A] transition-all"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    const input = e.target as HTMLInputElement;
                    addToArray(setAuthoritySignals, input.value);
                    input.value = '';
                  }
                }}
              />
              <p className="text-xs text-[#ABABAB] mt-2">
                What makes this character credible in their niche?
              </p>
            </div>

            {/* Unique Angle */}
            <div>
              <h3 className="text-sm font-medium text-[#1A1A1A] mb-4 flex items-center gap-2">
                <Sparkles className="h-4 w-4" />
                Unique Angle
              </h3>
              <textarea
                value={uniqueAngle}
                onChange={(e) => setUniqueAngle(e.target.value)}
                placeholder="What differentiates this character from others in the niche?"
                className="w-full px-4 py-3 bg-[#F8F8F7] border border-[#EBEBEB] rounded-xl text-[#1A1A1A] text-sm placeholder:text-[#ABABAB] focus:outline-none focus:border-[#1A1A1A] transition-all resize-none"
                rows={3}
              />
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {generatedBible ? (
              sections.length > 0 ? (
                sections.map((section) => (
                  <div
                    key={section.id}
                    className="border border-[#EBEBEB] rounded-xl overflow-hidden"
                  >
                    <button
                      onClick={() => toggleSection(section.id)}
                      className="w-full flex items-center justify-between p-4 text-left hover:bg-[#F8F8F7] transition-all"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-gray-100 flex items-center justify-center text-gray-700">
                          {section.icon}
                        </div>
                        <span className="font-medium text-[#1A1A1A]">{section.title}</span>
                      </div>
                      {section.isExpanded ? (
                        <ChevronUp className="h-4 w-4 text-[#ABABAB]" />
                      ) : (
                        <ChevronDown className="h-4 w-4 text-[#ABABAB]" />
                      )}
                    </button>
                    {section.isExpanded && (
                      <div className="px-4 pb-4 text-sm text-[#6B6B6B] whitespace-pre-wrap">
                        {section.content}
                      </div>
                    )}
                  </div>
                ))
              ) : (
                <div className="prose prose-sm max-w-none">
                  <pre className="whitespace-pre-wrap text-sm text-[#6B6B6B] bg-[#F8F8F7] p-4 rounded-xl">
                    {generatedBible}
                  </pre>
                </div>
              )
            ) : (
              <div className="text-center py-12">
                <div className="w-16 h-16 rounded-2xl bg-[#F8F8F7] flex items-center justify-center mx-auto mb-4">
                  <BookOpen className="h-8 w-8 text-[#ABABAB]" />
                </div>
                <h3 className="text-lg font-semibold text-[#1A1A1A] mb-2">No Bible Generated</h3>
                <p className="text-sm text-[#6B6B6B] mb-6">
                  Fill in the character details and click &quot;Generate Bible&quot; to create a
                  comprehensive character document.
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
