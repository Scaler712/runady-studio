'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import {
  Play,
  ChevronDown,
  ChevronRight,
  Loader2,
  Copy,
  Check,
  Wand2,
  Settings2,
  FileText,
  User,
  MapPin,
  Palette,
  Camera,
  Shirt,
  Zap,
  Brain,
  Sparkles,
  Info,
  ArrowLeft,
  ArrowRight,
} from 'lucide-react';
import {
  CHARACTER_PRESETS,
  LOCATION_PRESETS,
  HAIR_LENGTHS,
  HAIR_STYLES,
  HAIR_COLORS,
  HAIR_TEXTURES,
  EYE_COLORS,
  EYE_SHAPES,
  EYE_DETAILS,
  FACE_SHAPES,
  FACIAL_FEATURES,
  SKIN_TONES,
  SKIN_TEXTURES,
  BODY_BUILDS,
  VOICE_TYPES,
  VOICE_ACCENTS,
  SPEECH_PATTERNS,
  DEMEANORS,
  LIGHTING_TYPES,
  LIGHTING_QUALITIES,
  LIGHTING_DIRECTIONS,
  SHADOW_DETAILS,
  COLOR_PALETTES,
  AMBIENT_SOUNDS,
  SHOT_TYPES,
  CAMERA_ANGLES,
  FRAMINGS,
  DEPTH_OF_FIELD_OPTIONS,
  CAMERA_MOTIONS,
  TOP_TYPES,
  TOP_COLORS,
  TOP_STYLES,
  ACCESSORIES,
  MAKEUP_LEVELS,
  EMOTIONAL_STATES,
  DELIVERY_STYLES,
  ENERGY_LEVELS,
  PACING_OPTIONS,
  buildUgcVideoPrompt,
  type CharacterPreset,
  type LocationPreset,
  type CharacterDetails,
  type LocationDetails,
  type OutfitDetails,
  type PromptConfig,
} from '@/lib/ugc-templates-v2';
import { VIDEO_MODELS, type VideoModel } from '@/lib/kie-ai';
import { BrandModelSelect, providerToBrand } from '@/components/ui/brand-model-select';
import { ScriptGenerator } from '@/components/script-generator';
import { PLATFORM_PRESETS, applyPlatformPreset } from '@/lib/platform-presets';
import { Platform } from '@/types';

// ============================================================================
// Types
// ============================================================================

type Mode = 'quick' | 'template';

interface VideoGeneratorProps {
  initialScript?: string;
  initialPrompt?: string;
  productDescription?: string;
}

// ============================================================================
// Subcomponents
// ============================================================================

function CustomSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (v: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const selected = options.find((o) => o.value === value);

  return (
    <div className="relative" ref={ref}>
      <span className="text-[11px] text-[#9CA3AF] uppercase tracking-wide font-medium">
        {label}
      </span>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="flex items-center gap-1 text-[13px] text-[#171717] font-medium hover:text-black transition-colors"
      >
        {selected?.label ?? value}
        <ChevronDown className="h-3 w-3 text-[#9CA3AF]" />
      </button>
      {open && (
        <div className="absolute bottom-full mb-1 left-0 bg-white border border-[rgba(34,42,53,0.06)] rounded-lg shadow-lg py-1 min-w-[160px] z-50">
          {options.map((opt) => (
            <button
              key={opt.value}
              onClick={() => {
                onChange(opt.value);
                setOpen(false);
              }}
              className={`w-full text-left px-3 py-1.5 text-[13px] hover:bg-[#F3F4F6] transition-colors ${
                opt.value === value ? 'text-[#171717] font-medium' : 'text-[#6B7280]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function SelectDropdown({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (v: string) => void;
}) {
  return (
    <div>
      <label className="text-xs text-[#6B7280] block mb-1.5">{label}</label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full px-3 py-2.5 bg-[#F9FAFB] border border-[rgba(34,42,53,0.06)] rounded-xl text-sm text-[#171717] focus:outline-none focus:border-[#C15F3C] focus:ring-[#C15F3C]/20 transition-all"
      >
        {options.map((opt) => (
          <option key={opt} value={opt}>
            {opt}
          </option>
        ))}
      </select>
    </div>
  );
}

// ============================================================================
// Main Component
// ============================================================================

export function VideoGenerator({
  initialScript,
  initialPrompt,
  productDescription: initialProductDescription,
}: VideoGeneratorProps) {
  const router = useRouter();

  // Wizard step: 1 = Configure, 2 = Script & Prompt
  const [step, setStep] = useState(1);

  // Mode & Model
  const [mode, setMode] = useState<Mode>('quick');
  const [selectedModel, setSelectedModel] = useState<VideoModel>(
    VIDEO_MODELS.find((m) => m.id === 'veo-3-quality') || VIDEO_MODELS[0]
  );

  // Character
  const [selectedCharacterPreset, setSelectedCharacterPreset] = useState<CharacterPreset>(
    CHARACTER_PRESETS[0]
  );
  const [characterDetails, setCharacterDetails] = useState<Partial<CharacterDetails>>({});

  // Location
  const [selectedLocationPreset, setSelectedLocationPreset] = useState<LocationPreset>(
    LOCATION_PRESETS[0]
  );
  const [locationDetails, setLocationDetails] = useState<Partial<LocationDetails>>({});

  // Outfit
  const [outfitDetails, setOutfitDetails] = useState<Partial<OutfitDetails>>({});

  // Cinematography
  const [shotType, setShotType] = useState(SHOT_TYPES[2]);
  const [cameraAngle, setCameraAngle] = useState(CAMERA_ANGLES[0]);
  const [framing, setFraming] = useState(FRAMINGS[0]);
  const [depthOfField, setDepthOfField] = useState(DEPTH_OF_FIELD_OPTIONS[0]);
  const [cameraMotion, setCameraMotion] = useState(CAMERA_MOTIONS[1]);

  // Tone/Delivery
  const [emotionalState, setEmotionalState] = useState(EMOTIONAL_STATES[0]);
  const [deliveryStyle, setDeliveryStyle] = useState(DELIVERY_STYLES[0]);
  const [energy, setEnergy] = useState(ENERGY_LEVELS[1]);
  const [pacing, setPacing] = useState(PACING_OPTIONS[0]);

  // Script & Duration
  const [script, setScript] = useState(initialScript || '');
  const [duration, setDuration] = useState(10);
  const [aspectRatio, setAspectRatio] = useState('9:16');
  const [platform, setPlatform] = useState<Platform>('tiktok');

  // Product (optional)
  const [productDescription, setProductDescription] = useState(initialProductDescription || '');

  // UI State
  const [generatedPrompt, setGeneratedPrompt] = useState(initialPrompt || '');
  const [copied, setCopied] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isEnhancing, setIsEnhancing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Advanced settings collapsed
  const [advancedOpen, setAdvancedOpen] = useState(false);

  // Info tooltip
  const [showInfoTooltip, setShowInfoTooltip] = useState(false);

  // ---- Effects ----

  // Update duration when model changes
  useEffect(() => {
    const newDuration = Math.max(
      selectedModel.minDuration,
      Math.min(selectedModel.maxDuration, duration)
    );
    if (newDuration !== duration) {
      setDuration(newDuration);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedModel]);

  // Update character details when preset changes
  useEffect(() => {
    if (selectedCharacterPreset.id !== 'custom') {
      setCharacterDetails(selectedCharacterPreset.details || {});
      setOutfitDetails(selectedCharacterPreset.suggestedOutfit || {});
    }
  }, [selectedCharacterPreset]);

  // Update location details when preset changes
  useEffect(() => {
    if (selectedLocationPreset.id !== 'custom') {
      setLocationDetails(selectedLocationPreset.details || {});
    }
  }, [selectedLocationPreset]);

  // If initial prompt provided, jump to step 2
  useEffect(() => {
    if (initialPrompt || initialScript) {
      setStep(2);
    }
  }, [initialPrompt, initialScript]);

  // ---- Functions ----

  const handlePlatformChange = (newPlatform: Platform) => {
    setPlatform(newPlatform);
    const preset = applyPlatformPreset(newPlatform);
    setAspectRatio(preset.aspectRatio);
    setDuration(preset.duration);
  };

  const getAvailableDurations = () => {
    const { minDuration, maxDuration } = selectedModel;
    const durations: number[] = [];
    [5, 10, 15, 20, 30].forEach((d) => {
      if (d >= minDuration && d <= maxDuration) {
        durations.push(d);
      }
    });
    if (!durations.includes(minDuration)) durations.unshift(minDuration);
    if (!durations.includes(maxDuration)) durations.push(maxDuration);
    return [...new Set(durations)].sort((a, b) => a - b);
  };

  const generatePrompt = () => {
    const config: PromptConfig = {
      character: selectedCharacterPreset,
      characterDetails,
      location: selectedLocationPreset,
      locationDetails,
      outfitDetails,
      shotType,
      cameraAngle,
      framing,
      depthOfField,
      cameraMotion,
      emotionalState,
      deliveryStyle,
      energy,
      pacing,
      script,
      duration,
      productDescription: productDescription || undefined,
    };
    const prompt = buildUgcVideoPrompt(config);
    setGeneratedPrompt(prompt);
  };

  const enhanceWithClaude = async () => {
    if (!generatedPrompt) {
      generatePrompt();
    }
    setIsEnhancing(true);
    setError(null);
    try {
      const response = await fetch('/api/enhance-prompt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          script,
          characterType: selectedCharacterPreset.name,
          location: selectedLocationPreset.name,
          tone: emotionalState,
          duration,
          currentPrompt: generatedPrompt || undefined,
        }),
      });
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to enhance prompt');
      }
      const data = await response.json();
      setGeneratedPrompt(data.enhancedPrompt);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to enhance prompt');
    } finally {
      setIsEnhancing(false);
    }
  };

  const copyPrompt = () => {
    navigator.clipboard.writeText(generatedPrompt);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleGenerate = async () => {
    if (!generatedPrompt) {
      generatePrompt();
      return;
    }
    setIsGenerating(true);
    setError(null);
    try {
      const response = await fetch('/api/generate-simple-video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: generatedPrompt,
          model: selectedModel.id,
          duration: String(duration),
          aspect_ratio: '9:16',
        }),
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || 'Failed to start generation');
      }
      localStorage.setItem('runady_video_taskId', result.taskId);
      localStorage.setItem('runady_video_prompt', generatedPrompt);
      router.push('/generate/status');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate video');
      setIsGenerating(false);
    }
  };

  // ---- Model & Duration options ----

  const filteredModels = VIDEO_MODELS.filter((m) =>
    ['veo-3-quality', 'veo-3-fast', 'kling-pro'].includes(m.id)
  );

  const modelOptions = filteredModels.map((m) => ({
    value: m.id,
    label: `${m.icon} ${m.name}`,
  }));

  const durationOptions = getAvailableDurations().map((d) => ({
    value: String(d),
    label: `${d}s`,
  }));

  // ========================================================================
  // Render
  // ========================================================================

  return (
    <div className="w-full">
      {/* ===== Single card ===== */}
      <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)]">
        {/* ---- Card header ---- */}
        <div className="flex items-center justify-between px-4 md:px-7 pt-6 pb-2">
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-semibold text-[#171717] tracking-[-0.01em] leading-none">
              Advanced Video
            </h2>
            {/* Info tooltip */}
            <div className="relative flex items-center">
              <button
                onClick={() => setShowInfoTooltip(!showInfoTooltip)}
                onBlur={() => setTimeout(() => setShowInfoTooltip(false), 200)}
                className="flex items-center justify-center w-5 h-5 rounded-full text-[#D1D5DB] hover:text-[#6B7280] hover:bg-[#F3F4F6] transition-colors"
              >
                <Info className="h-3.5 w-3.5" />
              </button>
              {showInfoTooltip && (
                <div className="absolute left-full ml-2 top-1/2 -translate-y-1/2 bg-[#171717] text-white text-xs rounded-lg px-3 py-2 w-56 z-50 shadow-lg">
                  Detailed prompts for authentic UGC content. Configure character, location, and script to generate video.
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Step dots */}
            <div className="flex items-center gap-1.5">
              {[1, 2].map((s) => (
                <div
                  key={s}
                  className={`h-1.5 rounded-full transition-all ${
                    s === step
                      ? 'w-5 bg-[#171717]'
                      : s < step
                        ? 'w-1.5 bg-[#171717]'
                        : 'w-1.5 bg-[#D1D5DB]'
                  }`}
                />
              ))}
            </div>

            {/* Back button on step 2 */}
            {step === 2 && (
              <button
                onClick={() => setStep(1)}
                className="flex items-center gap-1 text-[13px] text-[#6B7280] hover:text-[#171717] transition-colors"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back
              </button>
            )}
          </div>
        </div>

        {/* ---- Card body ---- */}
        <div className="px-4 md:px-7 pb-4">
          {/* ================================================================ */}
          {/* STEP 1: Configure                                                */}
          {/* ================================================================ */}
          {step === 1 && (
            <div className="space-y-5 pt-3">
              {/* Mode toggle pills */}
              <div className="flex gap-2">
                {([
                  { id: 'quick' as Mode, label: 'Quick', icon: Zap },
                  { id: 'template' as Mode, label: 'Template', icon: Wand2 },
                ] as const).map((m) => (
                  <button
                    key={m.id}
                    onClick={() => setMode(m.id)}
                    className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-[13px] font-medium transition-all ${
                      mode === m.id
                        ? 'bg-[#171717] text-white'
                        : 'bg-[#F3F4F6] text-[#6B7280] hover:bg-[#E5E7EB]'
                    }`}
                  >
                    <m.icon className="h-3.5 w-3.5" />
                    {m.label}
                  </button>
                ))}
              </div>

              {/* Character presets */}
              <div>
                <label className="text-[13px] font-medium text-[#6B7280] mb-2 block">
                  <User className="h-3.5 w-3.5 inline mr-1.5 -mt-0.5" />
                  Character
                </label>
                <div className="flex flex-wrap gap-2">
                  {CHARACTER_PRESETS.map((char) => (
                    <button
                      key={char.id}
                      onClick={() => setSelectedCharacterPreset(char)}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[13px] font-medium transition-all ${
                        selectedCharacterPreset.id === char.id
                          ? 'bg-[#171717] text-white'
                          : 'bg-[#F3F4F6] text-[#6B7280] hover:bg-[#E5E7EB]'
                      }`}
                    >
                      <span className="text-sm">{char.icon}</span>
                      {char.name}
                    </button>
                  ))}
                </div>
              </div>

              {/* Location presets */}
              <div>
                <label className="text-[13px] font-medium text-[#6B7280] mb-2 block">
                  <MapPin className="h-3.5 w-3.5 inline mr-1.5 -mt-0.5" />
                  Location
                </label>
                <div className="flex flex-wrap gap-2">
                  {LOCATION_PRESETS.map((loc) => (
                    <button
                      key={loc.id}
                      onClick={() => setSelectedLocationPreset(loc)}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[13px] font-medium transition-all ${
                        selectedLocationPreset.id === loc.id
                          ? 'bg-[#171717] text-white'
                          : 'bg-[#F3F4F6] text-[#6B7280] hover:bg-[#E5E7EB]'
                      }`}
                    >
                      <span className="text-sm">{loc.icon}</span>
                      {loc.name}
                    </button>
                  ))}
                </div>
              </div>

              {/* Advanced Settings (template mode only) */}
              {mode === 'template' && (
                <div className="border border-[rgba(34,42,53,0.06)] rounded-xl overflow-hidden">
                  <button
                    onClick={() => setAdvancedOpen(!advancedOpen)}
                    className="w-full flex items-center justify-between px-4 py-3 text-[13px] font-medium text-[#6B7280] hover:bg-[#F9FAFB] transition-colors"
                  >
                    <span className="flex items-center gap-1.5">
                      <Settings2 className="h-3.5 w-3.5" />
                      Advanced Settings
                    </span>
                    {advancedOpen ? (
                      <ChevronDown className="h-3.5 w-3.5 text-[#9CA3AF]" />
                    ) : (
                      <ChevronRight className="h-3.5 w-3.5 text-[#9CA3AF]" />
                    )}
                  </button>

                  {advancedOpen && (
                    <div className="px-4 pb-4 space-y-5 border-t border-[rgba(34,42,53,0.06)]">
                      {/* Character Details */}
                      <div className="pt-4">
                        <h4 className="text-xs font-semibold text-[#9CA3AF] uppercase tracking-wide mb-3 flex items-center gap-1.5">
                          <User className="h-3 w-3" />
                          Character Details
                        </h4>
                        <div className="grid grid-cols-2 gap-3">
                          <SelectDropdown label="Hair Length" value={characterDetails.hairLength || HAIR_LENGTHS[2]} options={HAIR_LENGTHS} onChange={(v) => setCharacterDetails((prev) => ({ ...prev, hairLength: v }))} />
                          <SelectDropdown label="Hair Style" value={characterDetails.hairStyle || HAIR_STYLES[0]} options={HAIR_STYLES} onChange={(v) => setCharacterDetails((prev) => ({ ...prev, hairStyle: v }))} />
                          <SelectDropdown label="Hair Color" value={characterDetails.hairColor || HAIR_COLORS[1]} options={HAIR_COLORS} onChange={(v) => setCharacterDetails((prev) => ({ ...prev, hairColor: v }))} />
                          <SelectDropdown label="Hair Texture" value={characterDetails.hairTexture || HAIR_TEXTURES[1]} options={HAIR_TEXTURES} onChange={(v) => setCharacterDetails((prev) => ({ ...prev, hairTexture: v }))} />
                          <SelectDropdown label="Eye Color" value={characterDetails.eyeColor || EYE_COLORS[0]} options={EYE_COLORS} onChange={(v) => setCharacterDetails((prev) => ({ ...prev, eyeColor: v }))} />
                          <SelectDropdown label="Eye Shape" value={characterDetails.eyeShape || EYE_SHAPES[0]} options={EYE_SHAPES} onChange={(v) => setCharacterDetails((prev) => ({ ...prev, eyeShape: v }))} />
                          <SelectDropdown label="Eye Details" value={characterDetails.eyeDetails || EYE_DETAILS[0]} options={EYE_DETAILS} onChange={(v) => setCharacterDetails((prev) => ({ ...prev, eyeDetails: v }))} />
                          <SelectDropdown label="Face Shape" value={characterDetails.faceShape || FACE_SHAPES[0]} options={FACE_SHAPES} onChange={(v) => setCharacterDetails((prev) => ({ ...prev, faceShape: v }))} />
                          <SelectDropdown label="Facial Features" value={characterDetails.facialFeatures || FACIAL_FEATURES[0]} options={FACIAL_FEATURES} onChange={(v) => setCharacterDetails((prev) => ({ ...prev, facialFeatures: v }))} />
                          <SelectDropdown label="Skin Tone" value={characterDetails.skinTone || SKIN_TONES[0]} options={SKIN_TONES} onChange={(v) => setCharacterDetails((prev) => ({ ...prev, skinTone: v }))} />
                          <SelectDropdown label="Skin Texture" value={characterDetails.skinTexture || SKIN_TEXTURES[0]} options={SKIN_TEXTURES} onChange={(v) => setCharacterDetails((prev) => ({ ...prev, skinTexture: v }))} />
                          <SelectDropdown label="Body Build" value={characterDetails.build || BODY_BUILDS[0]} options={BODY_BUILDS} onChange={(v) => setCharacterDetails((prev) => ({ ...prev, build: v }))} />
                          <SelectDropdown label="Voice Type" value={characterDetails.voiceType || VOICE_TYPES[0]} options={VOICE_TYPES} onChange={(v) => setCharacterDetails((prev) => ({ ...prev, voiceType: v }))} />
                          <SelectDropdown label="Accent" value={characterDetails.voiceAccent || VOICE_ACCENTS[0]} options={VOICE_ACCENTS} onChange={(v) => setCharacterDetails((prev) => ({ ...prev, voiceAccent: v }))} />
                          <SelectDropdown label="Speech Pattern" value={characterDetails.speechPattern || SPEECH_PATTERNS[0]} options={SPEECH_PATTERNS} onChange={(v) => setCharacterDetails((prev) => ({ ...prev, speechPattern: v }))} />
                          <SelectDropdown label="Demeanor" value={characterDetails.demeanor || DEMEANORS[0]} options={DEMEANORS} onChange={(v) => setCharacterDetails((prev) => ({ ...prev, demeanor: v }))} />
                        </div>
                      </div>

                      {/* Location Details */}
                      <div>
                        <h4 className="text-xs font-semibold text-[#9CA3AF] uppercase tracking-wide mb-3 flex items-center gap-1.5">
                          <Palette className="h-3 w-3" />
                          Location Details
                        </h4>
                        <div className="grid grid-cols-2 gap-3">
                          <SelectDropdown label="Lighting Type" value={locationDetails.lightingType || LIGHTING_TYPES[0]} options={LIGHTING_TYPES} onChange={(v) => setLocationDetails((prev) => ({ ...prev, lightingType: v }))} />
                          <SelectDropdown label="Lighting Quality" value={locationDetails.lightingQuality || LIGHTING_QUALITIES[0]} options={LIGHTING_QUALITIES} onChange={(v) => setLocationDetails((prev) => ({ ...prev, lightingQuality: v }))} />
                          <SelectDropdown label="Lighting Direction" value={locationDetails.lightingDirection || LIGHTING_DIRECTIONS[0]} options={LIGHTING_DIRECTIONS} onChange={(v) => setLocationDetails((prev) => ({ ...prev, lightingDirection: v }))} />
                          <SelectDropdown label="Shadow Details" value={locationDetails.shadowDetails || SHADOW_DETAILS[0]} options={SHADOW_DETAILS} onChange={(v) => setLocationDetails((prev) => ({ ...prev, shadowDetails: v }))} />
                          <SelectDropdown label="Color Palette" value={locationDetails.colorPalette || COLOR_PALETTES[0]} options={COLOR_PALETTES} onChange={(v) => setLocationDetails((prev) => ({ ...prev, colorPalette: v }))} />
                          <SelectDropdown label="Ambient Sound" value={locationDetails.ambientSounds || AMBIENT_SOUNDS[0]} options={AMBIENT_SOUNDS} onChange={(v) => setLocationDetails((prev) => ({ ...prev, ambientSounds: v }))} />
                        </div>
                      </div>

                      {/* Outfit */}
                      <div>
                        <h4 className="text-xs font-semibold text-[#9CA3AF] uppercase tracking-wide mb-3 flex items-center gap-1.5">
                          <Shirt className="h-3 w-3" />
                          Outfit & Styling
                        </h4>
                        <div className="grid grid-cols-2 gap-3">
                          <SelectDropdown label="Top Type" value={outfitDetails.topType || TOP_TYPES[0]} options={TOP_TYPES} onChange={(v) => setOutfitDetails((prev) => ({ ...prev, topType: v }))} />
                          <SelectDropdown label="Top Color" value={outfitDetails.topColor || TOP_COLORS[0]} options={TOP_COLORS} onChange={(v) => setOutfitDetails((prev) => ({ ...prev, topColor: v }))} />
                          <SelectDropdown label="Top Style" value={outfitDetails.topStyle || TOP_STYLES[0]} options={TOP_STYLES} onChange={(v) => setOutfitDetails((prev) => ({ ...prev, topStyle: v }))} />
                          <SelectDropdown label="Accessories" value={outfitDetails.accessoriesDescription || ACCESSORIES[0]} options={ACCESSORIES} onChange={(v) => setOutfitDetails((prev) => ({ ...prev, accessoriesDescription: v }))} />
                          <SelectDropdown label="Makeup Level" value={outfitDetails.makeupLevel || MAKEUP_LEVELS[0]} options={MAKEUP_LEVELS} onChange={(v) => setOutfitDetails((prev) => ({ ...prev, makeupLevel: v }))} />
                        </div>
                      </div>

                      {/* Cinematography */}
                      <div>
                        <h4 className="text-xs font-semibold text-[#9CA3AF] uppercase tracking-wide mb-3 flex items-center gap-1.5">
                          <Camera className="h-3 w-3" />
                          Cinematography
                        </h4>
                        <div className="grid grid-cols-2 gap-3">
                          <SelectDropdown label="Shot Type" value={shotType} options={SHOT_TYPES} onChange={setShotType} />
                          <SelectDropdown label="Camera Angle" value={cameraAngle} options={CAMERA_ANGLES} onChange={setCameraAngle} />
                          <SelectDropdown label="Framing" value={framing} options={FRAMINGS} onChange={setFraming} />
                          <SelectDropdown label="Depth of Field" value={depthOfField} options={DEPTH_OF_FIELD_OPTIONS} onChange={setDepthOfField} />
                          <SelectDropdown label="Camera Motion" value={cameraMotion} options={CAMERA_MOTIONS} onChange={setCameraMotion} />
                        </div>
                      </div>

                      {/* Tone & Delivery */}
                      <div>
                        <h4 className="text-xs font-semibold text-[#9CA3AF] uppercase tracking-wide mb-3 flex items-center gap-1.5">
                          <Sparkles className="h-3 w-3" />
                          Tone & Delivery
                        </h4>
                        <div className="grid grid-cols-2 gap-3">
                          <SelectDropdown label="Emotional State" value={emotionalState} options={EMOTIONAL_STATES} onChange={setEmotionalState} />
                          <SelectDropdown label="Delivery Style" value={deliveryStyle} options={DELIVERY_STYLES} onChange={setDeliveryStyle} />
                          <SelectDropdown label="Energy Level" value={energy} options={ENERGY_LEVELS} onChange={setEnergy} />
                          <SelectDropdown label="Pacing" value={pacing} options={PACING_OPTIONS} onChange={setPacing} />
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ================================================================ */}
          {/* STEP 2: Script & Prompt                                          */}
          {/* ================================================================ */}
          {step === 2 && (
            <div className="space-y-5 pt-3">
              {/* Product description (optional, compact) */}
              <div>
                <label className="text-[13px] font-medium text-[#6B7280] mb-1.5 block">
                  <FileText className="h-3.5 w-3.5 inline mr-1.5 -mt-0.5" />
                  Product Description
                  <span className="text-[#9CA3AF] font-normal ml-1">(optional)</span>
                </label>
                <textarea
                  value={productDescription}
                  onChange={(e) => setProductDescription(e.target.value)}
                  placeholder="Describe the product being featured..."
                  className="w-full px-4 py-3 bg-[#F9FAFB] border border-[rgba(34,42,53,0.06)] rounded-xl text-sm text-[#171717] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#C15F3C] focus:ring-[#C15F3C]/20 transition-all resize-none min-h-[60px]"
                />
              </div>

              {/* Script / Dialogue textarea */}
              <div>
                <label className="text-[13px] font-medium text-[#6B7280] mb-1.5 block">
                  Script / Dialogue
                </label>
                <textarea
                  value={script}
                  onChange={(e) => setScript(e.target.value)}
                  placeholder={`Write each line of dialogue on a new line...\n\nExample:\nOkay so I've been using this for about two weeks now.\nAnd honestly? I was skeptical at first.\nBut let me tell you what happened...\nIt actually works.`}
                  className="w-full px-4 py-3 bg-[#F9FAFB] border border-[rgba(34,42,53,0.06)] rounded-xl text-sm text-[#171717] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#C15F3C] focus:ring-[#C15F3C]/20 transition-all resize-none min-h-[200px] font-mono"
                />
                <p className="text-xs text-[#9CA3AF] mt-1.5">
                  {mode === 'quick'
                    ? 'Each line becomes an action. Default character: young woman in parked car.'
                    : 'Each line becomes an action with natural gestures.'}
                </p>
              </div>

              {/* AI Script Generator */}
              <ScriptGenerator
                onScriptGenerated={(generatedScriptText) => setScript(generatedScriptText)}
                productDescription={productDescription}
              />

              {/* Build Prompt + Enhance row */}
              <div className="flex gap-2">
                <button
                  onClick={generatePrompt}
                  className="flex-1 py-3 bg-[#171717] hover:bg-[#2A2A2A] text-white text-[13px] font-medium rounded-lg transition-all flex items-center justify-center gap-2"
                >
                  <Wand2 className="h-4 w-4" />
                  Build Prompt
                </button>
                <button
                  onClick={enhanceWithClaude}
                  disabled={isEnhancing || !script.trim()}
                  title="Enhance prompt with Claude AI"
                  className="px-4 py-3 bg-[#F3F4F6] border border-[rgba(34,42,53,0.06)] rounded-lg text-[#6B7280] hover:text-[#171717] hover:border-[rgba(34,42,53,0.12)] transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {isEnhancing ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Brain className="h-4 w-4" />
                  )}
                </button>
              </div>

              {/* Generated Prompt display */}
              {generatedPrompt && (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[13px] font-medium text-[#6B7280]">Generated Prompt</span>
                    <button
                      onClick={copyPrompt}
                      className="p-1.5 text-[#9CA3AF] hover:text-[#171717] hover:bg-[#F3F4F6] rounded-lg transition-all"
                    >
                      {copied ? <Check className="h-3.5 w-3.5 text-green-500" /> : <Copy className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                  <div className="bg-[#171717] text-[#E5E5E5] rounded-xl p-4 font-mono text-xs max-h-[240px] overflow-y-auto whitespace-pre-wrap leading-relaxed">
                    {generatedPrompt}
                  </div>
                  <p className="text-xs text-[#9CA3AF] mt-1.5">{generatedPrompt.length} characters</p>
                </div>
              )}

              {/* Platform (includes aspect ratio) */}
              <div className="space-y-3">
                <label className="text-[13px] font-medium text-[#6B7280] mb-1 block">
                  Target Platform
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {(['tiktok', 'instagram', 'youtube', 'facebook', 'linkedin'] as Platform[]).map((p) => {
                    const preset = PLATFORM_PRESETS[p];
                    const isSelected = platform === p;
                    return (
                      <button
                        key={p}
                        onClick={() => handlePlatformChange(p)}
                        className={`px-3.5 py-1.5 rounded-full text-[12px] font-medium transition-all flex items-center gap-1.5 ${
                          isSelected
                            ? 'bg-[#171717] text-white'
                            : 'bg-[#F3F4F6] text-[#6B7280] hover:bg-[#E5E7EB]'
                        }`}
                      >
                        <span>{preset.icon}</span>
                        <span>{preset.name}</span>
                        <span className={`text-[11px] ${isSelected ? 'text-white/60' : 'text-[#9CA3AF]'}`}>{preset.aspectRatio}</span>
                      </button>
                    );
                  })}
                </div>
                {/* Platform tip */}
                {PLATFORM_PRESETS[platform] && (
                  <div className="p-3 bg-[#F9FAFB] rounded-lg">
                    <p className="text-xs text-[#6B7280]">
                      <span className="font-medium">{PLATFORM_PRESETS[platform].name}:</span>{' '}
                      {PLATFORM_PRESETS[platform].tips[0]}
                    </p>
                    <p className="text-xs text-[#9CA3AF] mt-1">
                      Best length: {PLATFORM_PRESETS[platform].bestPractices.idealLength}
                    </p>
                  </div>
                )}
              </div>

              {/* Error display */}
              {error && (
                <div className="p-3 bg-red-50 border border-red-100 rounded-xl">
                  <p className="text-sm text-red-600">{error}</p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* ---- Bottom toolbar ---- */}
        <div className="flex items-center justify-between px-4 md:px-7 py-4 bg-[#F9FAFB]/50 border-t border-[rgba(34,42,53,0.06)] rounded-b-2xl">
          {/* Left side controls */}
          <div className="flex items-center gap-4">
            {step === 1 && (
              <>
                <BrandModelSelect
                  label="Model"
                  value={selectedModel.id}
                  onChange={(v) => {
                    const model = filteredModels.find((m) => m.id === v);
                    if (model) setSelectedModel(model);
                  }}
                  models={filteredModels.map(m => ({
                    id: m.id,
                    label: m.name,
                    brand: providerToBrand(m.provider),
                    detail: `${m.minDuration}–${m.maxDuration}s`,
                  }))}
                  className="w-[200px]"
                />
                <CustomSelect
                  label="Duration"
                  value={String(duration)}
                  options={durationOptions}
                  onChange={(v) => setDuration(Number(v))}
                />
              </>
            )}
            {step === 2 && (
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setStep(1)}
                  className="flex items-center gap-1.5 text-[13px] text-[#6B7280] hover:text-[#171717] transition-colors"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Configure
                </button>
                <div className="w-px h-4 bg-[#EBEBEB]" />
                <div className="text-[13px] text-[#9CA3AF]">
                  {selectedModel.icon} {selectedModel.name} &middot; {duration}s
                </div>
              </div>
            )}
          </div>

          {/* Right side action */}
          <div>
            {step === 1 && (
              <button
                onClick={() => setStep(2)}
                className="w-10 h-10 flex items-center justify-center bg-[#171717] text-white rounded-full hover:bg-[#2A2A2A] transition-all flex-shrink-0"
              >
                <ArrowRight className="h-4 w-4" />
              </button>
            )}
            {step === 2 && (
              <button
                onClick={handleGenerate}
                disabled={isGenerating || !generatedPrompt}
                className="w-10 h-10 flex items-center justify-center bg-[#171717] text-white rounded-full hover:bg-[#2A2A2A] transition-all disabled:opacity-40 disabled:cursor-not-allowed flex-shrink-0"
              >
                {isGenerating ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Play className="h-4 w-4" />
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
