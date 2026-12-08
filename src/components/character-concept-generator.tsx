'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Loader2,
  User,
  Sparkles,
  Target,
  FileText,
  Save,
  RefreshCw,
  ChevronDown,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { CharacterConceptCard } from './character-concept-card';
import { CharacterDetailEditor } from './character-detail-editor';
import {
  getInfluencers,
  createInfluencer,
  createCharacter,
  type Influencer,
} from '@/lib/supabase/influencers';
import type {
  CharacterConcept,
  CharacterBible,
  AvatarResearchSummary,
} from '@/types/character-concept';

const STEPS = [
  { id: 1, label: 'Define Niche', icon: Target },
  { id: 2, label: 'Generate Concepts', icon: Sparkles },
  { id: 3, label: 'Select & Refine', icon: User },
  { id: 4, label: 'Expand Details', icon: FileText },
  { id: 5, label: 'Character Bible', icon: FileText },
  { id: 6, label: 'Save Character', icon: Save },
];

const NICHES = [
  'Personal Finance',
  'Fitness & Health',
  'Business & Entrepreneurship',
  'Self Improvement',
  'Dating & Relationships',
  'Mental Health',
  'Productivity',
  'Spirituality',
  'Career Development',
  'Other',
];

interface CharacterConceptGeneratorProps {
  preselectedInfluencerId?: string;
}

export function CharacterConceptGenerator({
  preselectedInfluencerId,
}: CharacterConceptGeneratorProps) {
  const router = useRouter();
  const { user } = useAuth();
  const [step, setStep] = useState(1);

  // Data loading states
  const [isLoadingData, setIsLoadingData] = useState(true);
  const [influencers, setInfluencers] = useState<Influencer[]>([]);

  // Niche input states
  const [niche, setNiche] = useState('');
  const [customNiche, setCustomNiche] = useState('');
  const [targetAudience, setTargetAudience] = useState('');
  const [painPoints, setPainPoints] = useState('');

  // Selection states
  const [selectedInfluencerId, setSelectedInfluencerId] = useState<string | null>(preselectedInfluencerId || null);
  const [researchSummary, setResearchSummary] = useState<AvatarResearchSummary | null>(null);

  // Generation states
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedConcepts, setGeneratedConcepts] = useState<CharacterConcept[]>([]);
  const [selectedConceptIndex, setSelectedConceptIndex] = useState<number | null>(null);

  // Expansion states
  const [isExpanding, setIsExpanding] = useState(false);
  const [expandedConcept, setExpandedConcept] = useState<CharacterConcept | null>(null);
  const [characterBible, setCharacterBible] = useState<CharacterBible | null>(null);

  // Save states
  const [isSaving, setIsSaving] = useState(false);
  const [characterName, setCharacterName] = useState('');

  // Dropdown states
  const [showInfluencerDropdown, setShowInfluencerDropdown] = useState(false);
  const [showNicheDropdown, setShowNicheDropdown] = useState(false);

  // Load initial data
  useEffect(() => {
    if (user) {
      loadInitialData();
    }
  }, [user]);

  const loadInitialData = async () => {
    if (!user) return;
    setIsLoadingData(true);
    try {
      const influencersData = await getInfluencers(user.id);
      setInfluencers(influencersData);
    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setIsLoadingData(false);
    }
  };

  // Build research summary from manual input
  const buildResearchSummary = (): AvatarResearchSummary => {
    const finalNiche = niche === 'Other' ? customNiche : niche;
    return {
      id: 'manual-input',
      niche: finalNiche,
      demographics: {
        age_range: '',
        gender: '',
        location: '',
        occupation: '',
      },
      corePainPoints: painPoints.split('\n').filter(p => p.trim()),
      coreDesires: [],
      emotionalTriggers: [],
      contentThemes: [],
      toneRecommendations: [],
      idealCustomerAvatar: targetAudience,
    };
  };

  // Generate character concepts
  const handleGenerateConcepts = async () => {
    const summary = buildResearchSummary();
    setResearchSummary(summary);
    setIsGenerating(true);

    try {
      const response = await fetch('/api/generate-character-concepts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          research: summary,
          count: 5,
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to generate concepts');
      }

      const data = await response.json();
      setGeneratedConcepts(data.concepts);
      setStep(3);
    } catch (error) {
      console.error('Generation error:', error);
      alert(error instanceof Error ? error.message : 'Failed to generate concepts');
    } finally {
      setIsGenerating(false);
    }
  };

  // Expand selected concept
  const handleExpandConcept = async () => {
    if (selectedConceptIndex === null || !researchSummary) return;

    const selectedConcept = generatedConcepts[selectedConceptIndex];
    setIsExpanding(true);

    try {
      const response = await fetch('/api/generate-character-concepts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'expand',
          concept: selectedConcept,
          research: researchSummary,
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to expand concept');
      }

      const data = await response.json();
      setExpandedConcept(data.expandedConcept);
      setCharacterBible(data.characterBible);
      setCharacterName(data.expandedConcept.name);
      setStep(5);
    } catch (error) {
      console.error('Expansion error:', error);
      alert(error instanceof Error ? error.message : 'Failed to expand concept');
    } finally {
      setIsExpanding(false);
    }
  };

  // Save character
  const handleSaveCharacter = async () => {
    if (!expandedConcept || !user) return;

    setIsSaving(true);
    try {
      // Auto-create influencer if none selected
      let influencerId = selectedInfluencerId;
      if (!influencerId) {
        const finalNiche = niche === 'Other' ? customNiche : niche;
        const newInfluencer = await createInfluencer({
          user_id: user.id,
          name: characterName || expandedConcept.name,
          niche: finalNiche,
          status: 'draft',
        });
        if (!newInfluencer) {
          throw new Error('Failed to create influencer');
        }
        influencerId = newInfluencer.id;
      }

      const character = await createCharacter({
        influencer_id: influencerId,
        name: characterName || expandedConcept.name,
        concept: expandedConcept.tagline,
        demographics: {
          age: String(expandedConcept.demographics.age),
          gender: expandedConcept.demographics.gender,
          ethnicity: expandedConcept.demographics.ethnicity,
          location: expandedConcept.demographics.location,
        },
        physical_appearance: {
          face: expandedConcept.physicalAppearance.face,
          hair: expandedConcept.physicalAppearance.hair,
          build: expandedConcept.physicalAppearance.build,
          features: expandedConcept.physicalAppearance.distinguishingFeatures,
        },
        style: {
          clothing: [expandedConcept.style.clothing],
          colors: expandedConcept.style.colors,
          accessories: expandedConcept.style.accessories,
          aesthetic: expandedConcept.style.aesthetic,
        },
        settings: {
          primary_setting: expandedConcept.settings.primary,
          secondary_settings: expandedConcept.settings.secondary,
          lighting: expandedConcept.settings.lighting,
        },
        energy_presence: {
          expression: expandedConcept.energyPresence.expression,
          vibe: expandedConcept.energyPresence.vibe,
          feeling: expandedConcept.energyPresence.howTheyMakePeopleFeel,
        },
        authority_signals: expandedConcept.authoritySignals,
        unique_angle: expandedConcept.uniqueAngle,
        character_bible: characterBible ? JSON.stringify(characterBible) : null,
        is_active: false,
      });

      if (character) {
        router.push(`/influencers/characters/${character.id}`);
      } else {
        throw new Error('Failed to save character');
      }
    } catch (error) {
      console.error('Save error:', error);
      alert(error instanceof Error ? error.message : 'Failed to save character');
    } finally {
      setIsSaving(false);
    }
  };

  const handleUpdateConcept = (concept: CharacterConcept, bible: CharacterBible | null) => {
    setExpandedConcept(concept);
    setCharacterBible(bible);
  };

  const canProceed = (): boolean => {
    switch (step) {
      case 1:
        const hasNiche = (niche !== '' && niche !== 'Other') || (niche === 'Other' && customNiche.trim() !== '');
        return hasNiche && targetAudience.trim() !== ''; // Influencer is optional
      case 2:
        return generatedConcepts.length > 0;
      case 3:
        return selectedConceptIndex !== null;
      case 4:
        return expandedConcept !== null;
      case 5:
        return characterBible !== null;
      case 6:
        return characterName.trim() !== '';
      default:
        return false;
    }
  };

  const handleNext = () => {
    if (step === 1 && canProceed()) {
      setStep(2);
    } else if (step === 2) {
      handleGenerateConcepts();
    } else if (step === 3 && canProceed()) {
      setStep(4);
    } else if (step === 4) {
      handleExpandConcept();
    } else if (step === 5 && canProceed()) {
      setStep(6);
    } else if (step === 6) {
      handleSaveCharacter();
    }
  };

  const handleBack = () => {
    if (step > 1) {
      setStep(step - 1);
    }
  };

  const selectedInfluencer = influencers.find((i) => i.id === selectedInfluencerId);

  return (
    <div className="min-h-screen bg-[#F8F8F7]">
      {/* Header */}
      <div className="sticky top-0 z-20 bg-white border-b border-[#EBEBEB]">
        <div className="max-w-5xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <button
                onClick={() => router.push('/influencers/characters')}
                className="p-2 text-[#6B6B6B] hover:text-[#1A1A1A] hover:bg-[#F8F8F7] rounded-lg transition-all"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
              <div>
                <h1 className="text-lg font-semibold text-[#1A1A1A]">Create New Character</h1>
                <p className="text-sm text-[#6B6B6B]">Character Concept Generator</p>
              </div>
            </div>
          </div>
        </div>

        {/* Step Indicator */}
        <div className="max-w-5xl mx-auto px-6 pb-4">
          <div className="flex items-center gap-2 overflow-x-auto pb-2">
            {STEPS.map((s) => {
              const Icon = s.icon;
              const isActive = step === s.id;
              const isCompleted = step > s.id;

              return (
                <div
                  key={s.id}
                  className={`flex items-center gap-2 px-3 py-2 rounded-lg whitespace-nowrap transition-all ${
                    isActive
                      ? 'bg-[#1A1A1A] text-white'
                      : isCompleted
                      ? 'bg-green-100 text-green-700'
                      : 'text-[#ABABAB]'
                  }`}
                >
                  {isCompleted ? (
                    <Check className="h-4 w-4" />
                  ) : (
                    <Icon className="h-4 w-4" />
                  )}
                  <span className="text-sm font-medium">{s.label}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-4xl mx-auto px-6 py-8">
        {/* Loading State */}
        {isLoadingData && (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-8 w-8 animate-spin text-[#ABABAB]" />
          </div>
        )}

        {/* Step 1: Define Niche */}
        {!isLoadingData && step === 1 && (
          <div className="space-y-6">
            <div className="text-center mb-8">
              <h2 className="text-2xl font-bold text-[#1A1A1A]">Define Your Character's Niche</h2>
              <p className="text-[#6B6B6B] mt-2">
                Tell us about the niche and target audience for your AI influencer
              </p>
            </div>

            {/* Influencer Selection */}
            <div className="bg-white rounded-2xl border border-[#EBEBEB] p-6">
              <label className="block text-sm font-medium text-[#1A1A1A] mb-1">
                Link to Existing Influencer
              </label>
              <p className="text-xs text-[#6B6B6B] mb-3">
                Optional - a new influencer will be created automatically if not selected
              </p>
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowInfluencerDropdown(!showInfluencerDropdown)}
                  className="w-full px-4 py-3 bg-[#F8F8F7] border border-[#EBEBEB] rounded-xl text-left flex items-center justify-between transition-all hover:border-[#DCDCDC]"
                >
                  <span className={selectedInfluencer ? 'text-[#1A1A1A]' : 'text-[#ABABAB]'}>
                    {selectedInfluencer ? (
                      <span className="flex items-center gap-2">
                        <User className="h-4 w-4" />
                        {selectedInfluencer.name} - {selectedInfluencer.niche}
                      </span>
                    ) : (
                      'Select an influencer...'
                    )}
                  </span>
                  <ChevronDown className="h-4 w-4 text-[#ABABAB]" />
                </button>

                {showInfluencerDropdown && (
                  <>
                    <div className="fixed inset-0 z-10" onClick={() => setShowInfluencerDropdown(false)} />
                    <div className="absolute left-0 right-0 top-full mt-1 bg-white rounded-xl shadow-lg border border-[#EBEBEB] py-1 z-20 max-h-64 overflow-y-auto">
                      {influencers.length === 0 ? (
                        <div className="px-4 py-3 text-sm text-[#6B6B6B]">
                          No existing influencers. One will be created for you.
                        </div>
                      ) : (
                        influencers.map((influencer) => (
                          <button
                            key={influencer.id}
                            type="button"
                            onClick={() => {
                              setSelectedInfluencerId(influencer.id);
                              setShowInfluencerDropdown(false);
                            }}
                            className={`w-full px-4 py-2.5 text-left transition-all flex items-center gap-2 ${
                              selectedInfluencerId === influencer.id
                                ? 'bg-[#F8F8F7] text-[#1A1A1A]'
                                : 'text-[#6B6B6B] hover:bg-[#F8F8F7]'
                            }`}
                          >
                            <User className="h-4 w-4" />
                            <span>{influencer.name}</span>
                            <span className="text-[#ABABAB]">- {influencer.niche}</span>
                          </button>
                        ))
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Niche Selection */}
            <div className="bg-white rounded-2xl border border-[#EBEBEB] p-6">
              <label className="block text-sm font-medium text-[#1A1A1A] mb-3">
                Niche / Category *
              </label>
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowNicheDropdown(!showNicheDropdown)}
                  className="w-full px-4 py-3 bg-[#F8F8F7] border border-[#EBEBEB] rounded-xl text-left flex items-center justify-between transition-all hover:border-[#DCDCDC]"
                >
                  <span className={niche ? 'text-[#1A1A1A]' : 'text-[#ABABAB]'}>
                    {niche || 'Select a niche...'}
                  </span>
                  <ChevronDown className="h-4 w-4 text-[#ABABAB]" />
                </button>

                {showNicheDropdown && (
                  <>
                    <div className="fixed inset-0 z-10" onClick={() => setShowNicheDropdown(false)} />
                    <div className="absolute left-0 right-0 top-full mt-1 bg-white rounded-xl shadow-lg border border-[#EBEBEB] py-1 z-20 max-h-64 overflow-y-auto">
                      {NICHES.map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => {
                            setNiche(n);
                            setShowNicheDropdown(false);
                          }}
                          className={`w-full px-4 py-2.5 text-left transition-all ${
                            niche === n
                              ? 'bg-[#F8F8F7] text-[#1A1A1A]'
                              : 'text-[#6B6B6B] hover:bg-[#F8F8F7]'
                          }`}
                        >
                          {n}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>

              {niche === 'Other' && (
                <input
                  type="text"
                  value={customNiche}
                  onChange={(e) => setCustomNiche(e.target.value)}
                  placeholder="Enter your niche..."
                  className="w-full mt-3 px-4 py-3 bg-[#F8F8F7] border border-[#EBEBEB] rounded-xl text-[#1A1A1A] placeholder:text-[#ABABAB] focus:outline-none focus:border-[#1A1A1A]"
                />
              )}
            </div>

            {/* Target Audience */}
            <div className="bg-white rounded-2xl border border-[#EBEBEB] p-6">
              <label className="block text-sm font-medium text-[#1A1A1A] mb-3">
                Target Audience *
              </label>
              <textarea
                value={targetAudience}
                onChange={(e) => setTargetAudience(e.target.value)}
                placeholder="Describe your ideal viewer (e.g., 25-35 year old professionals struggling with work-life balance who want to build wealth while maintaining their health)"
                className="w-full px-4 py-3 bg-[#F8F8F7] border border-[#EBEBEB] rounded-xl text-[#1A1A1A] placeholder:text-[#ABABAB] focus:outline-none focus:border-[#1A1A1A] min-h-[100px] resize-none"
              />
            </div>

            {/* Pain Points (Optional) */}
            <div className="bg-white rounded-2xl border border-[#EBEBEB] p-6">
              <label className="block text-sm font-medium text-[#1A1A1A] mb-1">
                Pain Points (Optional)
              </label>
              <p className="text-xs text-[#6B6B6B] mb-3">One per line - what problems does your audience face?</p>
              <textarea
                value={painPoints}
                onChange={(e) => setPainPoints(e.target.value)}
                placeholder="Feeling stuck in their career&#10;Not enough time for self-improvement&#10;Overwhelmed by financial advice"
                className="w-full px-4 py-3 bg-[#F8F8F7] border border-[#EBEBEB] rounded-xl text-[#1A1A1A] placeholder:text-[#ABABAB] focus:outline-none focus:border-[#1A1A1A] min-h-[100px] resize-none"
              />
            </div>
          </div>
        )}

        {/* Step 2: Generating Concepts */}
        {step === 2 && (
          <div className="bg-white rounded-2xl border border-[#EBEBEB] p-12 text-center">
            {isGenerating ? (
              <>
                <div className="w-14 h-14 bg-[#F8F8F7] rounded-xl flex items-center justify-center mx-auto mb-6">
                  <Loader2 className="h-7 w-7 text-[#1A1A1A] animate-spin" />
                </div>
                <h2 className="text-xl font-semibold text-[#1A1A1A] mb-2">Generating Character Concepts</h2>
                <p className="text-[#6B6B6B]">
                  Creating 5 unique character concepts for your niche...
                </p>
                <p className="text-sm text-[#ABABAB] mt-4">This may take 15-30 seconds</p>
              </>
            ) : (
              <>
                <div className="w-14 h-14 bg-[#F8F8F7] rounded-xl flex items-center justify-center mx-auto mb-6">
                  <Sparkles className="h-7 w-7 text-[#1A1A1A]" />
                </div>
                <h2 className="text-xl font-semibold text-[#1A1A1A] mb-2">Ready to Generate</h2>
                <p className="text-[#6B6B6B] max-w-md mx-auto mb-6">
                  We'll create 5 unique character concepts tailored to your niche and target audience.
                </p>
                <button
                  onClick={handleGenerateConcepts}
                  className="px-6 py-3 bg-[#1A1A1A] hover:bg-[#333] text-white text-sm font-medium rounded-xl transition-all inline-flex items-center gap-2"
                >
                  <Sparkles className="h-4 w-4" />
                  Generate 5 Concepts
                </button>
              </>
            )}
          </div>
        )}

        {/* Step 3: Select & Refine Concept */}
        {step === 3 && (
          <div className="space-y-6">
            <div className="text-center mb-8">
              <h2 className="text-2xl font-bold text-[#1A1A1A]">Choose Your Character</h2>
              <p className="text-[#6B6B6B] mt-2">
                Select the concept that best fits your vision. You can refine the details in the next step.
              </p>
            </div>

            <div className="flex items-center justify-between mb-4">
              <span className="text-sm text-[#6B6B6B]">
                {generatedConcepts.length} concepts generated
              </span>
              <button
                onClick={() => {
                  setStep(2);
                  setGeneratedConcepts([]);
                  setSelectedConceptIndex(null);
                }}
                className="text-sm text-[#6B6B6B] hover:text-[#1A1A1A] flex items-center gap-1"
              >
                <RefreshCw className="h-4 w-4" />
                Regenerate All
              </button>
            </div>

            <div className="grid md:grid-cols-2 gap-6">
              {generatedConcepts.map((concept, index) => (
                <CharacterConceptCard
                  key={concept.id}
                  concept={concept}
                  isSelected={selectedConceptIndex === index}
                  onSelect={() => setSelectedConceptIndex(index)}
                  onRefine={() => {
                    setSelectedConceptIndex(index);
                    setStep(4);
                  }}
                  showActions
                />
              ))}
            </div>
          </div>
        )}

        {/* Step 4: Expanding Concept */}
        {step === 4 && (
          <div className="space-y-6">
            {isExpanding ? (
              <div className="bg-white rounded-2xl border border-[#EBEBEB] p-12 text-center">
                <div className="w-14 h-14 bg-[#F8F8F7] rounded-xl flex items-center justify-center mx-auto mb-6">
                  <Loader2 className="h-7 w-7 text-[#1A1A1A] animate-spin" />
                </div>
                <h2 className="text-xl font-semibold text-[#1A1A1A] mb-2">Expanding Character Details</h2>
                <p className="text-[#6B6B6B]">
                  Creating detailed character bible and visual guidelines...
                </p>
              </div>
            ) : selectedConceptIndex !== null ? (
              <>
                <div className="text-center mb-6">
                  <h2 className="text-xl font-semibold text-[#1A1A1A]">Expand Your Character</h2>
                  <p className="text-[#6B6B6B] mt-1">
                    Generate a detailed character bible from your selected concept
                  </p>
                </div>
                <div className="max-w-2xl mx-auto mb-6">
                  <CharacterConceptCard
                    concept={generatedConcepts[selectedConceptIndex]}
                    isSelected
                    showActions={false}
                  />
                </div>
                <div className="text-center">
                  <button
                    onClick={handleExpandConcept}
                    className="px-6 py-3 bg-[#1A1A1A] hover:bg-[#333] text-white text-sm font-medium rounded-xl transition-all inline-flex items-center gap-2"
                  >
                    <FileText className="h-4 w-4" />
                    Generate Character Bible
                  </button>
                </div>
              </>
            ) : null}
          </div>
        )}

        {/* Step 5: Character Bible */}
        {step === 5 && expandedConcept && (
          <div className="space-y-6">
            <div className="text-center mb-8">
              <h2 className="text-2xl font-bold text-[#1A1A1A]">Character Bible Generated</h2>
              <p className="text-[#6B6B6B] mt-2">
                Review and edit your character details before saving.
              </p>
            </div>

            <CharacterDetailEditor
              concept={expandedConcept}
              bible={characterBible}
              onUpdate={handleUpdateConcept}
            />
          </div>
        )}

        {/* Step 6: Save Character */}
        {step === 6 && expandedConcept && (
          <div className="space-y-6">
            <div className="text-center mb-8">
              <h2 className="text-2xl font-bold text-[#1A1A1A]">Save Your Character</h2>
              <p className="text-[#6B6B6B] mt-2">
                Give your character a name and save to start generating content.
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-[#EBEBEB] p-6 max-w-xl mx-auto">
              <label className="block text-sm font-medium text-[#1A1A1A] mb-3">
                Character Name
              </label>
              <input
                type="text"
                value={characterName}
                onChange={(e) => setCharacterName(e.target.value)}
                placeholder={expandedConcept.name}
                className="w-full px-4 py-3 bg-[#F8F8F7] border border-[#EBEBEB] rounded-xl text-[#1A1A1A] placeholder:text-[#ABABAB] focus:outline-none focus:border-[#1A1A1A] transition-all text-lg"
              />

              <div className="mt-6 p-4 bg-[#F8F8F7] rounded-xl">
                <h3 className="font-medium text-[#1A1A1A] mb-2">Summary</h3>
                <div className="space-y-2 text-sm text-[#6B6B6B]">
                  <p>
                    <strong>Influencer:</strong> {selectedInfluencer?.name}
                  </p>
                  <p>
                    <strong>Niche:</strong> {niche === 'Other' ? customNiche : niche}
                  </p>
                  <p>
                    <strong>Tagline:</strong> {expandedConcept.tagline}
                  </p>
                </div>
              </div>

              <button
                onClick={handleSaveCharacter}
                disabled={isSaving || !characterName.trim()}
                className="w-full mt-6 px-6 py-4 bg-[#1A1A1A] hover:bg-[#333] text-white font-medium rounded-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {isSaving ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="h-5 w-5" />
                    Save Character
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Footer Navigation */}
      <div className="sticky bottom-0 bg-white border-t border-[#EBEBEB]">
        <div className="max-w-4xl mx-auto px-6 py-4 flex items-center justify-between">
          <button
            onClick={handleBack}
            disabled={step === 1}
            className="px-4 py-2 text-[#6B6B6B] hover:text-[#1A1A1A] disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </button>

          <div className="text-sm text-[#ABABAB]">
            Step {step} of 6
          </div>

          {step < 6 && step !== 2 && step !== 4 && (
            <button
              onClick={handleNext}
              disabled={!canProceed()}
              className="px-6 py-2.5 bg-[#1A1A1A] hover:bg-[#333] text-white font-medium rounded-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
            >
              Continue
              <ArrowRight className="h-4 w-4" />
            </button>
          )}

          {(step === 2 || step === 4 || step === 6) && (
            <div className="w-24" />
          )}
        </div>
      </div>
    </div>
  );
}
