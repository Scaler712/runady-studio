'use client';

import { useState } from 'react';
import {
  User,
  MapPin,
  Palette,
  Camera,
  Sparkles,
  Shield,
  FileText,
  Edit2,
  Save,
  X,
  Plus,
  Trash2,
} from 'lucide-react';
import type { CharacterConcept, CharacterBible } from '@/types/character-concept';

interface CharacterDetailEditorProps {
  concept: CharacterConcept;
  bible: CharacterBible | null;
  onUpdate: (concept: CharacterConcept, bible: CharacterBible | null) => void;
  readOnly?: boolean;
}

export function CharacterDetailEditor({
  concept,
  bible,
  onUpdate,
  readOnly = false,
}: CharacterDetailEditorProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [editedConcept, setEditedConcept] = useState(concept);
  const [editedBible, setEditedBible] = useState(bible);
  const [activeTab, setActiveTab] = useState<'overview' | 'appearance' | 'style' | 'settings' | 'bible'>('overview');

  const handleSave = () => {
    onUpdate(editedConcept, editedBible);
    setIsEditing(false);
  };

  const handleCancel = () => {
    setEditedConcept(concept);
    setEditedBible(bible);
    setIsEditing(false);
  };

  const updateConcept = (updates: Partial<CharacterConcept>) => {
    setEditedConcept((prev) => ({ ...prev, ...updates }));
  };

  const updateDemographics = (key: keyof typeof concept.demographics, value: string | number) => {
    setEditedConcept((prev) => ({
      ...prev,
      demographics: { ...prev.demographics, [key]: value },
    }));
  };

  const updatePhysicalAppearance = (key: keyof typeof concept.physicalAppearance, value: string | string[]) => {
    setEditedConcept((prev) => ({
      ...prev,
      physicalAppearance: { ...prev.physicalAppearance, [key]: value },
    }));
  };

  const updateStyle = (key: keyof typeof concept.style, value: string | string[]) => {
    setEditedConcept((prev) => ({
      ...prev,
      style: { ...prev.style, [key]: value },
    }));
  };

  const updateSettings = (key: keyof typeof concept.settings, value: string | string[]) => {
    setEditedConcept((prev) => ({
      ...prev,
      settings: { ...prev.settings, [key]: value },
    }));
  };

  const updateEnergyPresence = (key: keyof typeof concept.energyPresence, value: string) => {
    setEditedConcept((prev) => ({
      ...prev,
      energyPresence: { ...prev.energyPresence, [key]: value },
    }));
  };

  const addArrayItem = (
    section: 'distinguishingFeatures' | 'colors' | 'accessories' | 'secondary' | 'authoritySignals',
    value: string
  ) => {
    if (!value.trim()) return;

    setEditedConcept((prev) => {
      if (section === 'distinguishingFeatures') {
        return {
          ...prev,
          physicalAppearance: {
            ...prev.physicalAppearance,
            distinguishingFeatures: [...prev.physicalAppearance.distinguishingFeatures, value],
          },
        };
      }
      if (section === 'colors' || section === 'accessories') {
        return {
          ...prev,
          style: {
            ...prev.style,
            [section]: [...prev.style[section], value],
          },
        };
      }
      if (section === 'secondary') {
        return {
          ...prev,
          settings: {
            ...prev.settings,
            secondary: [...prev.settings.secondary, value],
          },
        };
      }
      if (section === 'authoritySignals') {
        return {
          ...prev,
          authoritySignals: [...prev.authoritySignals, value],
        };
      }
      return prev;
    });
  };

  const removeArrayItem = (
    section: 'distinguishingFeatures' | 'colors' | 'accessories' | 'secondary' | 'authoritySignals',
    index: number
  ) => {
    setEditedConcept((prev) => {
      if (section === 'distinguishingFeatures') {
        return {
          ...prev,
          physicalAppearance: {
            ...prev.physicalAppearance,
            distinguishingFeatures: prev.physicalAppearance.distinguishingFeatures.filter((_, i) => i !== index),
          },
        };
      }
      if (section === 'colors' || section === 'accessories') {
        return {
          ...prev,
          style: {
            ...prev.style,
            [section]: prev.style[section].filter((_, i) => i !== index),
          },
        };
      }
      if (section === 'secondary') {
        return {
          ...prev,
          settings: {
            ...prev.settings,
            secondary: prev.settings.secondary.filter((_, i) => i !== index),
          },
        };
      }
      if (section === 'authoritySignals') {
        return {
          ...prev,
          authoritySignals: prev.authoritySignals.filter((_, i) => i !== index),
        };
      }
      return prev;
    });
  };

  const displayConcept = isEditing ? editedConcept : concept;
  const displayBible = isEditing ? editedBible : bible;

  return (
    <div className="bg-white rounded-2xl border border-[#EBEBEB] overflow-hidden">
      {/* Header */}
      <div className="p-5 border-b border-[#EBEBEB]">
        <div className="flex items-start justify-between">
          <div>
            {isEditing ? (
              <input
                type="text"
                value={editedConcept.name}
                onChange={(e) => updateConcept({ name: e.target.value })}
                className="text-xl font-semibold text-[#1A1A1A] bg-[#F8F8F7] border border-[#EBEBEB] rounded-lg px-3 py-1 focus:outline-none focus:border-[#1A1A1A]"
              />
            ) : (
              <h2 className="text-xl font-semibold text-[#1A1A1A]">{displayConcept.name}</h2>
            )}
            {isEditing ? (
              <textarea
                value={editedConcept.tagline}
                onChange={(e) => updateConcept({ tagline: e.target.value })}
                rows={2}
                className="mt-2 w-full text-sm text-[#6B6B6B] bg-[#F8F8F7] border border-[#EBEBEB] rounded-lg px-3 py-2 focus:outline-none focus:border-[#1A1A1A] resize-none"
              />
            ) : (
              <p className="text-sm text-[#6B6B6B] mt-1">{displayConcept.tagline}</p>
            )}
          </div>
          {!readOnly && (
            <div className="flex gap-2">
              {isEditing ? (
                <>
                  <button
                    onClick={handleCancel}
                    className="p-2 text-[#6B6B6B] hover:text-[#1A1A1A] hover:bg-[#F8F8F7] rounded-lg transition-all"
                  >
                    <X className="h-5 w-5" />
                  </button>
                  <button
                    onClick={handleSave}
                    className="px-4 py-2 bg-[#1A1A1A] hover:bg-[#333] text-white text-sm font-medium rounded-lg transition-all flex items-center gap-2"
                  >
                    <Save className="h-4 w-4" />
                    Save
                  </button>
                </>
              ) : (
                <button
                  onClick={() => setIsEditing(true)}
                  className="px-4 py-2 border border-[#EBEBEB] hover:bg-[#F8F8F7] rounded-lg text-sm font-medium text-[#6B6B6B] transition-all flex items-center gap-2"
                >
                  <Edit2 className="h-4 w-4" />
                  Edit
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-[#EBEBEB] overflow-x-auto">
        {[
          { id: 'overview', label: 'Overview', icon: User },
          { id: 'appearance', label: 'Appearance', icon: User },
          { id: 'style', label: 'Style', icon: Palette },
          { id: 'settings', label: 'Settings', icon: Camera },
          { id: 'bible', label: 'Character Bible', icon: FileText },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as typeof activeTab)}
            className={`px-5 py-3 text-sm font-medium whitespace-nowrap transition-all flex items-center gap-2 ${
              activeTab === tab.id
                ? 'text-[#1A1A1A] border-b-2 border-[#1A1A1A] -mb-[1px]'
                : 'text-[#6B6B6B] hover:text-[#1A1A1A]'
            }`}
          >
            <tab.icon className="h-4 w-4" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div className="p-6">
        {/* Overview Tab */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            {/* Demographics */}
            <div>
              <h3 className="text-sm font-medium text-[#ABABAB] uppercase tracking-wide mb-3 flex items-center gap-2">
                <User className="h-4 w-4" />
                Demographics
              </h3>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs text-[#6B6B6B] mb-1">Age</label>
                  {isEditing ? (
                    <input
                      type="number"
                      value={editedConcept.demographics.age}
                      onChange={(e) => updateDemographics('age', parseInt(e.target.value))}
                      className="w-full px-3 py-2 bg-[#F8F8F7] border border-[#EBEBEB] rounded-lg text-sm focus:outline-none focus:border-[#1A1A1A]"
                    />
                  ) : (
                    <p className="text-[#1A1A1A] font-medium">{displayConcept.demographics.age}</p>
                  )}
                </div>
                <div>
                  <label className="block text-xs text-[#6B6B6B] mb-1">Gender</label>
                  {isEditing ? (
                    <input
                      type="text"
                      value={editedConcept.demographics.gender}
                      onChange={(e) => updateDemographics('gender', e.target.value)}
                      className="w-full px-3 py-2 bg-[#F8F8F7] border border-[#EBEBEB] rounded-lg text-sm focus:outline-none focus:border-[#1A1A1A]"
                    />
                  ) : (
                    <p className="text-[#1A1A1A] font-medium">{displayConcept.demographics.gender}</p>
                  )}
                </div>
                <div>
                  <label className="block text-xs text-[#6B6B6B] mb-1">Ethnicity</label>
                  {isEditing ? (
                    <input
                      type="text"
                      value={editedConcept.demographics.ethnicity}
                      onChange={(e) => updateDemographics('ethnicity', e.target.value)}
                      className="w-full px-3 py-2 bg-[#F8F8F7] border border-[#EBEBEB] rounded-lg text-sm focus:outline-none focus:border-[#1A1A1A]"
                    />
                  ) : (
                    <p className="text-[#1A1A1A] font-medium">{displayConcept.demographics.ethnicity}</p>
                  )}
                </div>
                <div>
                  <label className="block text-xs text-[#6B6B6B] mb-1">Location</label>
                  {isEditing ? (
                    <input
                      type="text"
                      value={editedConcept.demographics.location}
                      onChange={(e) => updateDemographics('location', e.target.value)}
                      className="w-full px-3 py-2 bg-[#F8F8F7] border border-[#EBEBEB] rounded-lg text-sm focus:outline-none focus:border-[#1A1A1A]"
                    />
                  ) : (
                    <p className="text-[#1A1A1A] font-medium">{displayConcept.demographics.location}</p>
                  )}
                </div>
              </div>
            </div>

            {/* Energy & Presence */}
            <div>
              <h3 className="text-sm font-medium text-[#ABABAB] uppercase tracking-wide mb-3 flex items-center gap-2">
                <Sparkles className="h-4 w-4" />
                Energy & Presence
              </h3>
              <div className="space-y-4">
                <div>
                  <label className="block text-xs text-[#6B6B6B] mb-1">Expression</label>
                  {isEditing ? (
                    <input
                      type="text"
                      value={editedConcept.energyPresence.expression}
                      onChange={(e) => updateEnergyPresence('expression', e.target.value)}
                      className="w-full px-3 py-2 bg-[#F8F8F7] border border-[#EBEBEB] rounded-lg text-sm focus:outline-none focus:border-[#1A1A1A]"
                    />
                  ) : (
                    <p className="text-[#1A1A1A]">{displayConcept.energyPresence.expression}</p>
                  )}
                </div>
                <div>
                  <label className="block text-xs text-[#6B6B6B] mb-1">Vibe</label>
                  {isEditing ? (
                    <textarea
                      value={editedConcept.energyPresence.vibe}
                      onChange={(e) => updateEnergyPresence('vibe', e.target.value)}
                      rows={2}
                      className="w-full px-3 py-2 bg-[#F8F8F7] border border-[#EBEBEB] rounded-lg text-sm focus:outline-none focus:border-[#1A1A1A] resize-none"
                    />
                  ) : (
                    <p className="text-[#1A1A1A]">{displayConcept.energyPresence.vibe}</p>
                  )}
                </div>
                <div>
                  <label className="block text-xs text-[#6B6B6B] mb-1">How They Make People Feel</label>
                  {isEditing ? (
                    <textarea
                      value={editedConcept.energyPresence.howTheyMakePeopleFeel}
                      onChange={(e) => updateEnergyPresence('howTheyMakePeopleFeel', e.target.value)}
                      rows={2}
                      className="w-full px-3 py-2 bg-[#F8F8F7] border border-[#EBEBEB] rounded-lg text-sm focus:outline-none focus:border-[#1A1A1A] resize-none"
                    />
                  ) : (
                    <p className="text-[#1A1A1A]">{displayConcept.energyPresence.howTheyMakePeopleFeel}</p>
                  )}
                </div>
              </div>
            </div>

            {/* Authority Signals */}
            <div>
              <h3 className="text-sm font-medium text-[#ABABAB] uppercase tracking-wide mb-3 flex items-center gap-2">
                <Shield className="h-4 w-4" />
                Authority Signals
              </h3>
              <div className="space-y-2">
                {displayConcept.authoritySignals.map((signal, i) => (
                  <div key={i} className="flex items-center gap-2">
                    {isEditing ? (
                      <>
                        <input
                          type="text"
                          value={signal}
                          onChange={(e) => {
                            const updated = [...editedConcept.authoritySignals];
                            updated[i] = e.target.value;
                            updateConcept({ authoritySignals: updated });
                          }}
                          className="flex-1 px-3 py-2 bg-[#F8F8F7] border border-[#EBEBEB] rounded-lg text-sm focus:outline-none focus:border-[#1A1A1A]"
                        />
                        <button
                          onClick={() => removeArrayItem('authoritySignals', i)}
                          className="p-2 text-[#ABABAB] hover:text-red-500"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </>
                    ) : (
                      <div className="px-3 py-2 bg-[#F8F8F7] rounded-lg text-sm text-[#1A1A1A] w-full">
                        {signal}
                      </div>
                    )}
                  </div>
                ))}
                {isEditing && (
                  <AddItemButton
                    onAdd={(value) => addArrayItem('authoritySignals', value)}
                    placeholder="Add authority signal..."
                  />
                )}
              </div>
            </div>

            {/* Unique Angle */}
            <div>
              <h3 className="text-sm font-medium text-[#ABABAB] uppercase tracking-wide mb-3">
                Unique Angle
              </h3>
              {isEditing ? (
                <textarea
                  value={editedConcept.uniqueAngle}
                  onChange={(e) => updateConcept({ uniqueAngle: e.target.value })}
                  rows={3}
                  className="w-full px-3 py-2 bg-[#F8F8F7] border border-[#EBEBEB] rounded-lg text-sm focus:outline-none focus:border-[#1A1A1A] resize-none"
                />
              ) : (
                <p className="p-3 bg-gray-50 rounded-xl text-gray-900">{displayConcept.uniqueAngle}</p>
              )}
            </div>

            {/* Why It Works */}
            <div>
              <h3 className="text-sm font-medium text-[#ABABAB] uppercase tracking-wide mb-3">
                Why It Works
              </h3>
              {isEditing ? (
                <textarea
                  value={editedConcept.whyItWorks}
                  onChange={(e) => updateConcept({ whyItWorks: e.target.value })}
                  rows={3}
                  className="w-full px-3 py-2 bg-[#F8F8F7] border border-[#EBEBEB] rounded-lg text-sm focus:outline-none focus:border-[#1A1A1A] resize-none"
                />
              ) : (
                <p className="p-3 bg-[#F8F8F7] rounded-xl text-[#6B6B6B]">{displayConcept.whyItWorks}</p>
              )}
            </div>
          </div>
        )}

        {/* Appearance Tab */}
        {activeTab === 'appearance' && (
          <div className="space-y-6">
            <div>
              <label className="block text-xs text-[#6B6B6B] mb-1">Face</label>
              {isEditing ? (
                <textarea
                  value={editedConcept.physicalAppearance.face}
                  onChange={(e) => updatePhysicalAppearance('face', e.target.value)}
                  rows={2}
                  className="w-full px-3 py-2 bg-[#F8F8F7] border border-[#EBEBEB] rounded-lg text-sm focus:outline-none focus:border-[#1A1A1A] resize-none"
                />
              ) : (
                <p className="text-[#1A1A1A]">{displayConcept.physicalAppearance.face}</p>
              )}
            </div>
            <div>
              <label className="block text-xs text-[#6B6B6B] mb-1">Hair</label>
              {isEditing ? (
                <input
                  type="text"
                  value={editedConcept.physicalAppearance.hair}
                  onChange={(e) => updatePhysicalAppearance('hair', e.target.value)}
                  className="w-full px-3 py-2 bg-[#F8F8F7] border border-[#EBEBEB] rounded-lg text-sm focus:outline-none focus:border-[#1A1A1A]"
                />
              ) : (
                <p className="text-[#1A1A1A]">{displayConcept.physicalAppearance.hair}</p>
              )}
            </div>
            <div>
              <label className="block text-xs text-[#6B6B6B] mb-1">Build</label>
              {isEditing ? (
                <input
                  type="text"
                  value={editedConcept.physicalAppearance.build}
                  onChange={(e) => updatePhysicalAppearance('build', e.target.value)}
                  className="w-full px-3 py-2 bg-[#F8F8F7] border border-[#EBEBEB] rounded-lg text-sm focus:outline-none focus:border-[#1A1A1A]"
                />
              ) : (
                <p className="text-[#1A1A1A]">{displayConcept.physicalAppearance.build}</p>
              )}
            </div>
            <div>
              <label className="block text-xs text-[#6B6B6B] mb-2">Distinguishing Features</label>
              <div className="space-y-2">
                {displayConcept.physicalAppearance.distinguishingFeatures.map((feature, i) => (
                  <div key={i} className="flex items-center gap-2">
                    {isEditing ? (
                      <>
                        <input
                          type="text"
                          value={feature}
                          onChange={(e) => {
                            const updated = [...editedConcept.physicalAppearance.distinguishingFeatures];
                            updated[i] = e.target.value;
                            updatePhysicalAppearance('distinguishingFeatures', updated);
                          }}
                          className="flex-1 px-3 py-2 bg-[#F8F8F7] border border-[#EBEBEB] rounded-lg text-sm focus:outline-none focus:border-[#1A1A1A]"
                        />
                        <button
                          onClick={() => removeArrayItem('distinguishingFeatures', i)}
                          className="p-2 text-[#ABABAB] hover:text-red-500"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </>
                    ) : (
                      <span className="px-3 py-1.5 bg-[#F8F8F7] rounded-lg text-sm text-[#1A1A1A]">
                        {feature}
                      </span>
                    )}
                  </div>
                ))}
                {isEditing && (
                  <AddItemButton
                    onAdd={(value) => addArrayItem('distinguishingFeatures', value)}
                    placeholder="Add feature..."
                  />
                )}
              </div>
            </div>
          </div>
        )}

        {/* Style Tab */}
        {activeTab === 'style' && (
          <div className="space-y-6">
            <div>
              <label className="block text-xs text-[#6B6B6B] mb-1">Clothing Style</label>
              {isEditing ? (
                <textarea
                  value={editedConcept.style.clothing}
                  onChange={(e) => updateStyle('clothing', e.target.value)}
                  rows={2}
                  className="w-full px-3 py-2 bg-[#F8F8F7] border border-[#EBEBEB] rounded-lg text-sm focus:outline-none focus:border-[#1A1A1A] resize-none"
                />
              ) : (
                <p className="text-[#1A1A1A]">{displayConcept.style.clothing}</p>
              )}
            </div>
            <div>
              <label className="block text-xs text-[#6B6B6B] mb-1">Aesthetic</label>
              {isEditing ? (
                <input
                  type="text"
                  value={editedConcept.style.aesthetic}
                  onChange={(e) => updateStyle('aesthetic', e.target.value)}
                  className="w-full px-3 py-2 bg-[#F8F8F7] border border-[#EBEBEB] rounded-lg text-sm focus:outline-none focus:border-[#1A1A1A]"
                />
              ) : (
                <p className="text-[#1A1A1A]">{displayConcept.style.aesthetic}</p>
              )}
            </div>
            <div>
              <label className="block text-xs text-[#6B6B6B] mb-2">Color Palette</label>
              <div className="flex flex-wrap gap-2">
                {displayConcept.style.colors.map((color, i) => (
                  <div key={i} className="flex items-center gap-1">
                    {isEditing ? (
                      <>
                        <input
                          type="text"
                          value={color}
                          onChange={(e) => {
                            const updated = [...editedConcept.style.colors];
                            updated[i] = e.target.value;
                            updateStyle('colors', updated);
                          }}
                          className="w-28 px-3 py-1.5 bg-[#F8F8F7] border border-[#EBEBEB] rounded-lg text-sm focus:outline-none focus:border-[#1A1A1A]"
                        />
                        <button
                          onClick={() => removeArrayItem('colors', i)}
                          className="p-1 text-[#ABABAB] hover:text-red-500"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </>
                    ) : (
                      <span className="px-3 py-1.5 bg-[#F8F8F7] rounded-lg text-sm text-[#1A1A1A] capitalize">
                        {color}
                      </span>
                    )}
                  </div>
                ))}
                {isEditing && (
                  <AddItemButton
                    onAdd={(value) => addArrayItem('colors', value)}
                    placeholder="Add color..."
                    inline
                  />
                )}
              </div>
            </div>
            <div>
              <label className="block text-xs text-[#6B6B6B] mb-2">Accessories</label>
              <div className="space-y-2">
                {displayConcept.style.accessories.map((accessory, i) => (
                  <div key={i} className="flex items-center gap-2">
                    {isEditing ? (
                      <>
                        <input
                          type="text"
                          value={accessory}
                          onChange={(e) => {
                            const updated = [...editedConcept.style.accessories];
                            updated[i] = e.target.value;
                            updateStyle('accessories', updated);
                          }}
                          className="flex-1 px-3 py-2 bg-[#F8F8F7] border border-[#EBEBEB] rounded-lg text-sm focus:outline-none focus:border-[#1A1A1A]"
                        />
                        <button
                          onClick={() => removeArrayItem('accessories', i)}
                          className="p-2 text-[#ABABAB] hover:text-red-500"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </>
                    ) : (
                      <span className="px-3 py-1.5 bg-[#F8F8F7] rounded-lg text-sm text-[#1A1A1A]">
                        {accessory}
                      </span>
                    )}
                  </div>
                ))}
                {isEditing && (
                  <AddItemButton
                    onAdd={(value) => addArrayItem('accessories', value)}
                    placeholder="Add accessory..."
                  />
                )}
              </div>
            </div>
          </div>
        )}

        {/* Settings Tab */}
        {activeTab === 'settings' && (
          <div className="space-y-6">
            <div>
              <label className="block text-xs text-[#6B6B6B] mb-1">Primary Setting</label>
              {isEditing ? (
                <textarea
                  value={editedConcept.settings.primary}
                  onChange={(e) => updateSettings('primary', e.target.value)}
                  rows={2}
                  className="w-full px-3 py-2 bg-[#F8F8F7] border border-[#EBEBEB] rounded-lg text-sm focus:outline-none focus:border-[#1A1A1A] resize-none"
                />
              ) : (
                <p className="text-[#1A1A1A]">{displayConcept.settings.primary}</p>
              )}
            </div>
            <div>
              <label className="block text-xs text-[#6B6B6B] mb-1">Lighting</label>
              {isEditing ? (
                <input
                  type="text"
                  value={editedConcept.settings.lighting}
                  onChange={(e) => updateSettings('lighting', e.target.value)}
                  className="w-full px-3 py-2 bg-[#F8F8F7] border border-[#EBEBEB] rounded-lg text-sm focus:outline-none focus:border-[#1A1A1A]"
                />
              ) : (
                <p className="text-[#1A1A1A]">{displayConcept.settings.lighting}</p>
              )}
            </div>
            <div>
              <label className="block text-xs text-[#6B6B6B] mb-2">Secondary Settings</label>
              <div className="space-y-2">
                {displayConcept.settings.secondary.map((setting, i) => (
                  <div key={i} className="flex items-center gap-2">
                    {isEditing ? (
                      <>
                        <input
                          type="text"
                          value={setting}
                          onChange={(e) => {
                            const updated = [...editedConcept.settings.secondary];
                            updated[i] = e.target.value;
                            updateSettings('secondary', updated);
                          }}
                          className="flex-1 px-3 py-2 bg-[#F8F8F7] border border-[#EBEBEB] rounded-lg text-sm focus:outline-none focus:border-[#1A1A1A]"
                        />
                        <button
                          onClick={() => removeArrayItem('secondary', i)}
                          className="p-2 text-[#ABABAB] hover:text-red-500"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </>
                    ) : (
                      <div className="px-3 py-2 bg-[#F8F8F7] rounded-lg text-sm text-[#1A1A1A] w-full">
                        {setting}
                      </div>
                    )}
                  </div>
                ))}
                {isEditing && (
                  <AddItemButton
                    onAdd={(value) => addArrayItem('secondary', value)}
                    placeholder="Add secondary setting..."
                  />
                )}
              </div>
            </div>
          </div>
        )}

        {/* Character Bible Tab */}
        {activeTab === 'bible' && (
          <div className="space-y-6">
            {displayBible ? (
              <>
                {/* Visual Prompt */}
                <div>
                  <h3 className="text-sm font-medium text-[#ABABAB] uppercase tracking-wide mb-3">
                    Visual Prompt (for AI Generation)
                  </h3>
                  <div className="p-4 bg-[#F8F8F7] rounded-xl">
                    <p className="text-sm text-[#1A1A1A] whitespace-pre-wrap font-mono">
                      {displayBible.visualPrompt}
                    </p>
                  </div>
                </div>

                {/* Content Guidelines */}
                <div>
                  <h3 className="text-sm font-medium text-[#ABABAB] uppercase tracking-wide mb-3">
                    Content Guidelines
                  </h3>
                  <div className="space-y-4">
                    <div>
                      <label className="block text-xs text-[#6B6B6B] mb-2">Topics to Cover</label>
                      <div className="flex flex-wrap gap-2">
                        {displayBible.contentGuidelines.topics.map((topic, i) => (
                          <span key={i} className="px-3 py-1.5 bg-green-100 text-green-700 text-sm rounded-lg">
                            {topic}
                          </span>
                        ))}
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs text-[#6B6B6B] mb-1">Tone</label>
                      <p className="text-[#1A1A1A]">{displayBible.contentGuidelines.tone}</p>
                    </div>
                    <div>
                      <label className="block text-xs text-[#6B6B6B] mb-2">Vocabulary</label>
                      <div className="flex flex-wrap gap-2">
                        {displayBible.contentGuidelines.vocabulary.map((word, i) => (
                          <span key={i} className="px-2 py-1 bg-[#F8F8F7] text-[#6B6B6B] text-xs rounded">
                            {word}
                          </span>
                        ))}
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs text-[#6B6B6B] mb-2">Topics to Avoid</label>
                      <div className="flex flex-wrap gap-2">
                        {displayBible.contentGuidelines.avoidTopics.map((topic, i) => (
                          <span key={i} className="px-3 py-1.5 bg-red-100 text-red-700 text-sm rounded-lg">
                            {topic}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Brand Voice */}
                <div>
                  <h3 className="text-sm font-medium text-[#ABABAB] uppercase tracking-wide mb-3">
                    Brand Voice
                  </h3>
                  <div className="space-y-4">
                    <div>
                      <label className="block text-xs text-[#6B6B6B] mb-1">Personality</label>
                      <p className="text-[#1A1A1A]">{displayBible.brandVoice.personality}</p>
                    </div>
                    <div>
                      <label className="block text-xs text-[#6B6B6B] mb-1">Speaking Style</label>
                      <p className="text-[#1A1A1A]">{displayBible.brandVoice.speakingStyle}</p>
                    </div>
                    <div>
                      <label className="block text-xs text-[#6B6B6B] mb-2">Catchphrases</label>
                      <div className="space-y-2">
                        {displayBible.brandVoice.catchphrases.map((phrase, i) => (
                          <p key={i} className="text-[#1A1A1A] italic">"{phrase}"</p>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Setting Descriptions */}
                <div>
                  <h3 className="text-sm font-medium text-[#ABABAB] uppercase tracking-wide mb-3">
                    Setting Descriptions (for Video Generation)
                  </h3>
                  <div className="space-y-4">
                    <div>
                      <label className="block text-xs text-[#6B6B6B] mb-1">Primary Setting</label>
                      <p className="text-[#1A1A1A]">{displayBible.settingDescriptions.primary}</p>
                    </div>
                    <div>
                      <label className="block text-xs text-[#6B6B6B] mb-2">Variations</label>
                      <div className="space-y-2">
                        {displayBible.settingDescriptions.variations.map((variation, i) => (
                          <p key={i} className="text-[#6B6B6B] pl-4 border-l-2 border-[#EBEBEB]">
                            {variation}
                          </p>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <div className="text-center py-12">
                <FileText className="h-12 w-12 text-[#ABABAB] mx-auto mb-4" />
                <p className="text-[#6B6B6B]">No character bible generated yet.</p>
                <p className="text-sm text-[#ABABAB] mt-1">
                  Expand the concept to generate a full character bible.
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// Helper component for adding items to arrays
function AddItemButton({
  onAdd,
  placeholder,
  inline = false,
}: {
  onAdd: (value: string) => void;
  placeholder: string;
  inline?: boolean;
}) {
  const [value, setValue] = useState('');
  const [isAdding, setIsAdding] = useState(false);

  const handleAdd = () => {
    if (value.trim()) {
      onAdd(value.trim());
      setValue('');
      setIsAdding(false);
    }
  };

  if (!isAdding) {
    return (
      <button
        onClick={() => setIsAdding(true)}
        className={`flex items-center gap-1 text-sm text-[#6B6B6B] hover:text-[#1A1A1A] ${
          inline ? 'px-3 py-1.5 bg-[#F8F8F7] rounded-lg' : ''
        }`}
      >
        <Plus className="h-4 w-4" />
        Add
      </button>
    );
  }

  return (
    <div className={`flex items-center gap-2 ${inline ? '' : 'w-full'}`}>
      <input
        type="text"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
        placeholder={placeholder}
        className={`px-3 py-2 bg-[#F8F8F7] border border-[#EBEBEB] rounded-lg text-sm focus:outline-none focus:border-[#1A1A1A] ${
          inline ? 'w-32' : 'flex-1'
        }`}
        autoFocus
      />
      <button
        onClick={handleAdd}
        className="p-2 text-green-600 hover:bg-green-50 rounded-lg"
      >
        <Plus className="h-4 w-4" />
      </button>
      <button
        onClick={() => {
          setIsAdding(false);
          setValue('');
        }}
        className="p-2 text-[#ABABAB] hover:text-[#1A1A1A]"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
