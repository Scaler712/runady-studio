"use client";

import { useState, useEffect } from "react";
import {
  Wand2,
  Copy,
  Check,
  Sparkles,
  Camera,
  Lightbulb,
  User,
  MapPin,
  RefreshCw,
  Eye,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type {
  InfluencerCharacter,
  CharacterImageType,
} from "@/lib/supabase/influencer-types";

// Structured prompt template
export interface StructuredImagePrompt {
  subject: {
    description: string;
    demographics: string;
    hair: string;
    build: string;
    skin: string;
    face: string;
    clothing: string;
    accessories: string;
    other_details: string;
  };
  pose: {
    description: string;
    type: string;
    orientation: string;
    skeletal_lock?: string;
  };
  environment: {
    setting: string;
    elements: string[];
    background: string;
  };
  camera: {
    shot_type: string;
    angle: string;
    focal_length: string;
    depth_of_field: string;
    framing: string;
  };
  lighting: {
    type: string;
    direction: string;
    quality: string;
    shadows: string;
    highlights?: string;
  };
  mood_and_expression: {
    emotion: string;
    facial_features: string;
    atmosphere: string;
  };
  style_and_realism: {
    style: string;
    fidelity: string;
    skin_texture: string;
  };
  colors_and_tone: {
    palette: string;
    contrast: string;
    saturation: string;
  };
  quality_and_technical: {
    resolution: string;
    sharpness: string;
    noise: string;
  };
  aspect_ratio: string;
  negative_prompt: string[];
}

// Legacy template for backwards compatibility
export interface ImagePromptTemplate {
  basePrompt: string;
  styleModifiers: string[];
  cameraSettings: string;
  lightingSettings: string;
  realismEnhancements: string[];
  structuredPrompt?: StructuredImagePrompt;
}

interface PromptBuilderProps {
  character: InfluencerCharacter;
  imageType: CharacterImageType;
  onPromptGenerated: (prompt: string, template: ImagePromptTemplate) => void;
  initialPrompt?: string;
}

// Shot types by image type
const SHOT_TYPES: Record<CharacterImageType, { value: string; label: string }[]> = {
  portrait: [
    { value: "close-up headshot", label: "Close-up Headshot" },
    { value: "medium close-up, chest up", label: "Medium Close-up" },
    { value: "medium shot, waist up", label: "Medium Shot" },
    { value: "selfie-style close-up", label: "Selfie Style" },
  ],
  setting: [
    { value: "full body environmental portrait", label: "Full Body" },
    { value: "three-quarter shot in environment", label: "Three-Quarter" },
    { value: "medium-full shot, knees up", label: "Medium-Full" },
    { value: "wide environmental shot", label: "Wide Shot" },
  ],
  expression: [
    { value: "extreme close-up on face", label: "Extreme Close-up" },
    { value: "close-up capturing emotion", label: "Emotional Close-up" },
    { value: "tight portrait, face and shoulders", label: "Tight Portrait" },
  ],
  variation: [
    { value: "candid lifestyle shot", label: "Candid Lifestyle" },
    { value: "dynamic angle portrait", label: "Dynamic Angle" },
    { value: "over-shoulder perspective", label: "Over Shoulder" },
    { value: "profile view portrait", label: "Profile View" },
  ],
};

// Camera angles
const CAMERA_ANGLES = [
  { value: "eye-level, straight on", label: "Eye Level" },
  { value: "slightly high angle, looking down", label: "High Angle" },
  { value: "slightly low angle, looking up", label: "Low Angle" },
  { value: "three-quarter angle", label: "Three-Quarter" },
  { value: "profile angle, side view", label: "Profile" },
];

// Focal lengths
const FOCAL_LENGTHS = [
  { value: "35mm smartphone equivalent, f/1.8", label: "Smartphone (35mm)" },
  { value: "50mm portrait lens, f/2.0", label: "Standard (50mm)" },
  { value: "85mm portrait lens, f/1.4", label: "Portrait (85mm)" },
  { value: "35mm wide angle", label: "Wide (35mm)" },
];

// Lighting presets - expanded
const LIGHTING_PRESETS = [
  { id: "natural_window", label: "Window Light", type: "Soft natural indoor daylight", direction: "Side window light", quality: "Diffused, soft shadows", shadows: "Gentle, natural falloff" },
  { id: "golden_hour", label: "Golden Hour", type: "Warm golden hour sunlight", direction: "Low angle front-side", quality: "Soft, warm glow", shadows: "Long, soft shadows with warm tones" },
  { id: "overcast", label: "Overcast", type: "Overcast natural daylight", direction: "Even diffused", quality: "Soft and even, no harsh shadows", shadows: "Minimal, soft ambient" },
  { id: "ring_light", label: "Ring Light", type: "Ring light artificial", direction: "Direct frontal", quality: "Even face lighting, catchlights in eyes", shadows: "Minimal, halo effect" },
  { id: "ambient_indoor", label: "Ambient Indoor", type: "Ambient indoor lighting", direction: "Overhead and sides", quality: "Warm color temperature, soft", shadows: "Natural indoor shadows" },
  { id: "harsh_sun", label: "Harsh Sun", type: "Direct harsh sunlight", direction: "Overhead high-noon", quality: "High contrast, specular highlights", shadows: "Hard, defined shadows" },
  { id: "backlit", label: "Backlit", type: "Natural backlight", direction: "Behind subject", quality: "Rim lighting, lens flare possible", shadows: "Face in soft shadow, rim highlight" },
  { id: "cinematic", label: "Cinematic", type: "Cinematic soft lighting", direction: "45-degree key light", quality: "Soft diffused, professional", shadows: "Sculpted, flattering shadows" },
];

// Mood/expression presets
const MOOD_PRESETS = [
  { id: "confident", emotion: "Confident, self-assured", facial: "Direct eye contact, subtle smile, relaxed brow", atmosphere: "Empowering, strong presence" },
  { id: "relaxed", emotion: "Relaxed, at ease", facial: "Soft gaze, natural smile, calm expression", atmosphere: "Comfortable, approachable, warm" },
  { id: "playful", emotion: "Playful, flirty", facial: "Slight smirk, bright eyes, tilted head", atmosphere: "Fun, lighthearted, engaging" },
  { id: "thoughtful", emotion: "Thoughtful, contemplative", facial: "Soft focused gaze, slight lip purse, introspective", atmosphere: "Calm, reflective, intimate" },
  { id: "energetic", emotion: "Energetic, vibrant", facial: "Wide smile, bright eyes, animated expression", atmosphere: "Dynamic, exciting, lively" },
  { id: "serene", emotion: "Serene, peaceful", facial: "Closed or half-closed eyes, gentle smile, relaxed", atmosphere: "Tranquil, meditative, calming" },
  { id: "sultry", emotion: "Sultry, alluring", facial: "Half-lidded eyes, parted lips, intense gaze", atmosphere: "Intimate, sensual, captivating" },
  { id: "candid", emotion: "Natural, candid", facial: "Caught mid-moment, authentic expression", atmosphere: "Real, unposed, spontaneous" },
];

// Skin texture/realism options
const SKIN_REALISM_OPTIONS = [
  "Real skin with natural pores, subtle imperfections, and authentic texture",
  "Natural skin with subsurface scattering, visible pores, no airbrushing",
  "Photorealistic skin texture with natural shine and subtle blemishes",
  "Raw unretouched skin with natural color variation and texture",
  "Glossy healthy skin with natural glow, visible pores and texture",
];

// Negative prompt presets
const NEGATIVE_PROMPTS = {
  anatomy: ["deformed", "bad anatomy", "extra limbs", "extra fingers", "missing fingers", "distorted face", "mutated hands"],
  quality: ["blurry", "low resolution", "low quality", "jpeg artifacts", "pixelated", "noise"],
  style: ["cartoon", "illustration", "painting", "anime", "3d render", "cgi"],
  skin: ["plastic skin", "airbrushed", "overly smooth skin", "wax figure", "mannequin", "beautification filter"],
  other: ["watermark", "text", "logo", "signature", "border", "frame"],
};

export function PromptBuilder({
  character,
  imageType,
  onPromptGenerated,
  initialPrompt,
}: PromptBuilderProps) {
  // Structured prompt state
  const [shotType, setShotType] = useState(SHOT_TYPES[imageType][0].value);
  const [cameraAngle, setCameraAngle] = useState(CAMERA_ANGLES[0].value);
  const [focalLength, setFocalLength] = useState(FOCAL_LENGTHS[0].value);
  const [depthOfField, setDepthOfField] = useState("shallow, subject sharp, background softly blurred");
  const [selectedLighting, setSelectedLighting] = useState("natural_window");
  const [selectedMood, setSelectedMood] = useState("confident");
  const [skinRealism, setSkinRealism] = useState(SKIN_REALISM_OPTIONS[0]);
  const [environmentSetting, setEnvironmentSetting] = useState("");
  const [environmentElements, setEnvironmentElements] = useState("");
  const [clothingDescription, setClothingDescription] = useState("");
  const [accessoriesDescription, setAccessoriesDescription] = useState("");
  const [poseDescription, setPoseDescription] = useState("");
  const [customAdditions, setCustomAdditions] = useState("");

  // Negative prompts
  const [selectedNegatives, setSelectedNegatives] = useState<string[]>([
    ...NEGATIVE_PROMPTS.anatomy,
    ...NEGATIVE_PROMPTS.quality.slice(0, 3),
    ...NEGATIVE_PROMPTS.skin,
  ]);

  // Generated output
  const [generatedPrompt, setGeneratedPrompt] = useState(initialPrompt || "");
  const [structuredJson, setStructuredJson] = useState<StructuredImagePrompt | null>(null);
  const [copied, setCopied] = useState(false);
  const [viewMode, setViewMode] = useState<"text" | "json">("json");

  // Initialize from character data
  useEffect(() => {
    // Pre-fill from character settings
    if (character.settings?.primary_setting) {
      setEnvironmentSetting(character.settings.primary_setting);
    }
    if (character.style?.clothing?.length) {
      setClothingDescription(character.style.clothing.join(", "));
    }
    if (character.style?.accessories?.length) {
      setAccessoriesDescription(character.style.accessories.join(", "));
    }
  }, [character]);

  // Update shot type when image type changes
  useEffect(() => {
    setShotType(SHOT_TYPES[imageType][0].value);
  }, [imageType]);

  // Build character subject description
  const buildSubjectDescription = () => {
    const parts: string[] = [];

    if (character.concept) {
      parts.push(character.concept);
    }

    // Build demographics string
    const demoItems: string[] = [];
    if (character.demographics?.age) demoItems.push(character.demographics.age);
    if (character.demographics?.ethnicity) demoItems.push(character.demographics.ethnicity);
    if (character.demographics?.gender) demoItems.push(character.demographics.gender);

    // Physical details
    if (character.physical_appearance?.face) {
      parts.push(character.physical_appearance.face);
    }
    if (character.energy_presence?.expression) {
      parts.push(character.energy_presence.expression);
    }
    if (character.energy_presence?.vibe) {
      parts.push(`${character.energy_presence.vibe} vibe`);
    }

    return {
      description: parts.join(", ") || "Young woman",
      demographics: demoItems.join(" ") || "Adult",
      hair: character.physical_appearance?.hair || "Natural hair",
      build: character.physical_appearance?.build || "Average build",
      skin: character.physical_appearance?.skin_tone || "Natural skin tone",
      face: character.physical_appearance?.face || "Natural features",
    };
  };

  // Generate structured prompt
  const generateStructuredPrompt = (): StructuredImagePrompt => {
    const subject = buildSubjectDescription();
    const lighting = LIGHTING_PRESETS.find(l => l.id === selectedLighting)!;
    const mood = MOOD_PRESETS.find(m => m.id === selectedMood)!;

    return {
      subject: {
        description: subject.description,
        demographics: subject.demographics,
        hair: subject.hair,
        build: subject.build,
        skin: subject.skin,
        face: subject.face,
        clothing: clothingDescription || character.style?.clothing?.join(", ") || "Casual attire",
        accessories: accessoriesDescription || character.style?.accessories?.join(", ") || "Minimal accessories",
        other_details: character.physical_appearance?.features?.join(", ") || "",
      },
      pose: {
        description: poseDescription || `Natural ${imageType} pose, relaxed and authentic`,
        type: shotType.includes("selfie") ? "Selfie pose" : "Portrait pose",
        orientation: "Facing camera with slight angle",
        skeletal_lock: "Maintain natural body proportions and posture",
      },
      environment: {
        setting: environmentSetting || character.settings?.primary_setting || "Indoor neutral setting",
        elements: environmentElements ? environmentElements.split(",").map(e => e.trim()) : [],
        background: character.settings?.mood ? `${character.settings.mood} atmosphere` : "Softly blurred background",
      },
      camera: {
        shot_type: shotType,
        angle: cameraAngle,
        focal_length: focalLength,
        depth_of_field: depthOfField,
        framing: `Centered subject, ${shotType}`,
      },
      lighting: {
        type: lighting.type,
        direction: lighting.direction,
        quality: lighting.quality,
        shadows: lighting.shadows,
        highlights: "Natural highlights on skin",
      },
      mood_and_expression: {
        emotion: mood.emotion,
        facial_features: mood.facial,
        atmosphere: mood.atmosphere,
      },
      style_and_realism: {
        style: "Photorealistic, raw photography, lifestyle aesthetic",
        fidelity: "High-fidelity texture rendering, ultra detailed",
        skin_texture: skinRealism,
      },
      colors_and_tone: {
        palette: "Natural colors, skin tones preserved",
        contrast: "Natural contrast with preserved dynamic range",
        saturation: "Natural, slightly warm tones",
      },
      quality_and_technical: {
        resolution: "High resolution, 8K quality",
        sharpness: "Sharp focus on subject, especially eyes and face",
        noise: "Low noise, clean image",
      },
      aspect_ratio: "9:16",
      negative_prompt: selectedNegatives,
    };
  };

  // Convert structured prompt to text prompt
  const structuredToText = (structured: StructuredImagePrompt): string => {
    const parts: string[] = [];

    // Subject
    parts.push(`${structured.camera.shot_type} of ${structured.subject.description}`);
    parts.push(structured.subject.demographics);
    parts.push(`${structured.subject.hair} hair`);
    parts.push(`${structured.subject.build}`);

    // Clothing and accessories
    if (structured.subject.clothing) {
      parts.push(`wearing ${structured.subject.clothing}`);
    }
    if (structured.subject.accessories) {
      parts.push(`with ${structured.subject.accessories}`);
    }

    // Pose and expression
    parts.push(structured.mood_and_expression.emotion);
    parts.push(structured.mood_and_expression.facial_features);

    // Environment
    parts.push(structured.environment.setting);
    if (structured.environment.elements.length > 0) {
      parts.push(structured.environment.elements.join(", "));
    }

    // Lighting
    parts.push(structured.lighting.type);
    parts.push(structured.lighting.quality);

    // Camera
    parts.push(structured.camera.focal_length);
    parts.push(structured.camera.depth_of_field);

    // Style and realism
    parts.push(structured.style_and_realism.style);
    parts.push(structured.style_and_realism.skin_texture);

    // Quality
    parts.push(structured.quality_and_technical.resolution);

    // Custom additions
    if (customAdditions.trim()) {
      parts.push(customAdditions.trim());
    }

    return parts.filter(p => p && p.trim()).join(", ");
  };

  // Generate prompt
  const generatePrompt = () => {
    const structured = generateStructuredPrompt();
    const textPrompt = structuredToText(structured);

    setStructuredJson(structured);
    setGeneratedPrompt(textPrompt);

    // Build template for saving
    const template: ImagePromptTemplate = {
      basePrompt: structured.subject.description,
      styleModifiers: [structured.style_and_realism.style],
      cameraSettings: `${structured.camera.shot_type}, ${structured.camera.focal_length}`,
      lightingSettings: structured.lighting.type,
      realismEnhancements: [structured.style_and_realism.skin_texture],
      structuredPrompt: structured,
    };

    onPromptGenerated(textPrompt, template);
  };

  // Regenerate when settings change
  useEffect(() => {
    if (!initialPrompt) {
      generatePrompt();
    }
  }, [shotType, cameraAngle, focalLength, depthOfField, selectedLighting, selectedMood,
      skinRealism, environmentSetting, environmentElements, clothingDescription,
      accessoriesDescription, poseDescription, customAdditions, selectedNegatives, imageType]);

  const copyPrompt = async () => {
    const content = viewMode === "json" && structuredJson
      ? JSON.stringify(structuredJson, null, 2)
      : generatedPrompt;
    await navigator.clipboard.writeText(content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const toggleNegative = (neg: string) => {
    setSelectedNegatives(prev =>
      prev.includes(neg)
        ? prev.filter(n => n !== neg)
        : [...prev, neg]
    );
  };

  return (
    <div className="space-y-4">
      {/* Subject Details */}
      <Card>
        <CardHeader className="py-2">
          <CardTitle className="text-sm flex items-center gap-2">
            <User className="h-3.5 w-3.5" />
            Subject & Appearance
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-0 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">Clothing</Label>
              <Input
                value={clothingDescription}
                onChange={(e) => setClothingDescription(e.target.value)}
                placeholder="e.g., White linen shirt, blue jeans"
                className="mt-1 text-xs h-8"
              />
            </div>
            <div>
              <Label className="text-xs">Accessories</Label>
              <Input
                value={accessoriesDescription}
                onChange={(e) => setAccessoriesDescription(e.target.value)}
                placeholder="e.g., Gold necklace, Apple Watch"
                className="mt-1 text-xs h-8"
              />
            </div>
          </div>
          <div>
            <Label className="text-xs">Pose Description</Label>
            <Input
              value={poseDescription}
              onChange={(e) => setPoseDescription(e.target.value)}
              placeholder="e.g., Leaning against wall, arms crossed, relaxed stance"
              className="mt-1 text-xs h-8"
            />
          </div>
        </CardContent>
      </Card>

      {/* Camera Settings */}
      <Card>
        <CardHeader className="py-2">
          <CardTitle className="text-sm flex items-center gap-2">
            <Camera className="h-3.5 w-3.5" />
            Camera & Framing
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-0 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">Shot Type</Label>
              <Select value={shotType} onValueChange={setShotType}>
                <SelectTrigger className="mt-1 h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SHOT_TYPES[imageType].map((shot) => (
                    <SelectItem key={shot.value} value={shot.value} className="text-xs">
                      {shot.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Camera Angle</Label>
              <Select value={cameraAngle} onValueChange={setCameraAngle}>
                <SelectTrigger className="mt-1 h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CAMERA_ANGLES.map((angle) => (
                    <SelectItem key={angle.value} value={angle.value} className="text-xs">
                      {angle.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div>
            <Label className="text-xs">Focal Length / Lens</Label>
            <Select value={focalLength} onValueChange={setFocalLength}>
              <SelectTrigger className="mt-1 h-8 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {FOCAL_LENGTHS.map((lens) => (
                  <SelectItem key={lens.value} value={lens.value} className="text-xs">
                    {lens.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Lighting */}
      <Card>
        <CardHeader className="py-2">
          <CardTitle className="text-sm flex items-center gap-2">
            <Lightbulb className="h-3.5 w-3.5" />
            Lighting
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="grid grid-cols-4 gap-2">
            {LIGHTING_PRESETS.map((preset) => (
              <button
                key={preset.id}
                onClick={() => setSelectedLighting(preset.id)}
                className={`text-xs px-2 py-1.5 rounded-lg transition-colors ${
                  selectedLighting === preset.id
                    ? "bg-[#171717] text-white"
                    : "bg-[#FCFCFC] text-[#374151] hover:bg-[#F3F4F6]"
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Mood & Expression */}
      <Card>
        <CardHeader className="py-2">
          <CardTitle className="text-sm flex items-center gap-2">
            <Eye className="h-3.5 w-3.5" />
            Mood & Expression
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="grid grid-cols-4 gap-2">
            {MOOD_PRESETS.map((preset) => (
              <button
                key={preset.id}
                onClick={() => setSelectedMood(preset.id)}
                className={`text-xs px-2 py-1.5 rounded-lg transition-colors capitalize ${
                  selectedMood === preset.id
                    ? "bg-[#171717] text-white"
                    : "bg-[#FCFCFC] text-[#374151] hover:bg-[#F3F4F6]"
                }`}
              >
                {preset.id}
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Environment */}
      <Card>
        <CardHeader className="py-2">
          <CardTitle className="text-sm flex items-center gap-2">
            <MapPin className="h-3.5 w-3.5" />
            Environment
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-0 space-y-3">
          <div>
            <Label className="text-xs">Setting</Label>
            <Input
              value={environmentSetting}
              onChange={(e) => setEnvironmentSetting(e.target.value)}
              placeholder="e.g., Modern home office with large windows"
              className="mt-1 text-xs h-8"
            />
          </div>
          <div>
            <Label className="text-xs">Background Elements (comma-separated)</Label>
            <Input
              value={environmentElements}
              onChange={(e) => setEnvironmentElements(e.target.value)}
              placeholder="e.g., Plants, bookshelf, natural light"
              className="mt-1 text-xs h-8"
            />
          </div>
        </CardContent>
      </Card>

      {/* Skin Realism */}
      <Card>
        <CardHeader className="py-2">
          <CardTitle className="text-sm flex items-center gap-2">
            <Sparkles className="h-3.5 w-3.5" />
            Skin & Realism
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          <Select value={skinRealism} onValueChange={setSkinRealism}>
            <SelectTrigger className="h-8 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SKIN_REALISM_OPTIONS.map((option) => (
                <SelectItem key={option} value={option} className="text-xs">
                  {option.slice(0, 60)}...
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      {/* Negative Prompts */}
      <Card>
        <CardHeader className="py-2">
          <CardTitle className="text-sm">Negative Prompts</CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="space-y-2">
            {Object.entries(NEGATIVE_PROMPTS).map(([category, negatives]) => (
              <div key={category}>
                <Label className="text-[10px] text-[#9CA3AF] uppercase">{category}</Label>
                <div className="flex flex-wrap gap-1 mt-1">
                  {negatives.map((neg) => (
                    <button
                      key={neg}
                      onClick={() => toggleNegative(neg)}
                      className={`text-[10px] px-2 py-0.5 rounded transition-colors ${
                        selectedNegatives.includes(neg)
                          ? "bg-red-100 text-red-700 border border-red-200"
                          : "bg-gray-50 text-gray-500 hover:bg-gray-100"
                      }`}
                    >
                      {neg}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Custom Additions */}
      <Card>
        <CardHeader className="py-2">
          <CardTitle className="text-sm">Custom Additions</CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          <Textarea
            value={customAdditions}
            onChange={(e) => setCustomAdditions(e.target.value)}
            placeholder="Add any specific details not covered above..."
            className="min-h-[60px] text-xs"
          />
        </CardContent>
      </Card>

      {/* Generated Output */}
      <Card>
        <CardHeader className="py-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm flex items-center gap-2">
              <Wand2 className="h-3.5 w-3.5" />
              Generated Prompt
            </CardTitle>
            <div className="flex items-center gap-2">
              <div className="flex bg-gray-100 rounded-lg p-0.5">
                <button
                  onClick={() => setViewMode("json")}
                  className={`text-xs px-2 py-1 rounded ${viewMode === "json" ? "bg-white shadow-sm" : ""}`}
                >
                  JSON
                </button>
                <button
                  onClick={() => setViewMode("text")}
                  className={`text-xs px-2 py-1 rounded ${viewMode === "text" ? "bg-white shadow-sm" : ""}`}
                >
                  Text
                </button>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={generatePrompt}
                className="h-6 px-2 text-xs"
              >
                <RefreshCw className="h-3 w-3 mr-1" />
                Regenerate
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={copyPrompt}
                className="h-6 px-2 text-xs"
              >
                {copied ? (
                  <>
                    <Check className="h-3 w-3 mr-1" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3 mr-1" />
                    Copy
                  </>
                )}
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="pt-0">
          {viewMode === "json" && structuredJson ? (
            <pre className="text-[10px] bg-[#FCFCFC] p-3 rounded-lg overflow-auto max-h-[300px] font-mono">
              {JSON.stringify(structuredJson, null, 2)}
            </pre>
          ) : (
            <Textarea
              value={generatedPrompt}
              onChange={(e) => {
                setGeneratedPrompt(e.target.value);
                // Update parent with text change
                const template: ImagePromptTemplate = {
                  basePrompt: e.target.value,
                  styleModifiers: [],
                  cameraSettings: `${shotType}, ${focalLength}`,
                  lightingSettings: LIGHTING_PRESETS.find(l => l.id === selectedLighting)?.type || "",
                  realismEnhancements: [skinRealism],
                  structuredPrompt: structuredJson || undefined,
                };
                onPromptGenerated(e.target.value, template);
              }}
              className="min-h-[150px] text-xs font-mono"
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
