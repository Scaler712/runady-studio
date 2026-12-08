"use client";

import { useState, useEffect, useCallback } from "react";
import {
  Sparkles,
  Loader2,
  Image as ImageIcon,
  ChevronDown,
  ChevronUp,
  Settings2,
  RefreshCw,
  AlertCircle,
  Camera,
  Lightbulb,
  User,
  MapPin,
  Eye,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  createCharacterImage,
  updateCharacterImage,
} from "@/lib/supabase/influencers";
import type {
  InfluencerCharacter,
  InfluencerCharacterImage,
  CharacterImageType,
  CharacterImageMetadata,
} from "@/lib/supabase/influencer-types";

interface CharacterImageGeneratorProps {
  character: InfluencerCharacter;
  existingImages?: InfluencerCharacterImage[];
  onImageGenerated: (image: InfluencerCharacterImage) => void;
  onImageSaved?: (image: InfluencerCharacterImage) => void;
  onImageUpdated?: (image: InfluencerCharacterImage) => void;
}

const ASPECT_RATIOS = [
  { value: "9:16", label: "9:16 (Portrait)", description: "Best for TikTok/Reels" },
  { value: "1:1", label: "1:1 (Square)", description: "Best for Instagram" },
  { value: "4:5", label: "4:5 (Instagram)", description: "Instagram Feed" },
  { value: "16:9", label: "16:9 (Landscape)", description: "YouTube thumbnails" },
  { value: "3:4", label: "3:4 (Portrait)", description: "Classic portrait" },
  { value: "2:3", label: "2:3 (Portrait)", description: "Tall portrait" },
];

const BATCH_SIZES = [
  { value: 1, label: "Single Image" },
  { value: 4, label: "4 Variations" },
  { value: 6, label: "6 Variations" },
];

const IMAGE_TYPE_OPTIONS: { value: CharacterImageType; label: string; description: string }[] = [
  { value: "portrait", label: "Portrait", description: "Standard headshot/profile image" },
  { value: "setting", label: "Setting", description: "Character in their environment" },
  { value: "expression", label: "Expression", description: "Close-up with specific emotion" },
  { value: "variation", label: "Variation", description: "Different angle or style" },
];

// Shot types
const SHOT_TYPES = [
  { value: "extreme close-up on face", label: "Extreme Close-up" },
  { value: "close-up headshot", label: "Close-up Headshot" },
  { value: "medium close-up, chest up", label: "Medium Close-up" },
  { value: "medium shot, waist up", label: "Medium Shot" },
  { value: "medium-full shot, thighs up", label: "Medium-Full" },
  { value: "full body shot", label: "Full Body" },
  { value: "selfie-style close-up", label: "Selfie Style" },
  { value: "mirror selfie", label: "Mirror Selfie" },
];

// Camera angles
const CAMERA_ANGLES = [
  { value: "eye-level, straight on", label: "Eye Level" },
  { value: "slightly high angle, looking down", label: "High Angle" },
  { value: "slightly low angle, looking up", label: "Low Angle" },
  { value: "three-quarter angle", label: "Three-Quarter" },
  { value: "profile angle, side view", label: "Profile" },
  { value: "top-down selfie angle", label: "Top-Down" },
];

// Focal lengths
const FOCAL_LENGTHS = [
  { value: "smartphone camera, 35mm equivalent, f/1.8", label: "Smartphone (35mm)" },
  { value: "50mm portrait lens, f/2.0, shallow DOF", label: "Standard (50mm)" },
  { value: "85mm portrait lens, f/1.4, creamy bokeh", label: "Portrait (85mm)" },
  { value: "35mm wide angle lens", label: "Wide (35mm)" },
  { value: "24mm wide angle, slight distortion", label: "Ultra Wide (24mm)" },
];

// Lighting presets
const LIGHTING_PRESETS = [
  { id: "natural_window", label: "Window Light", prompt: "soft natural indoor daylight from side window, diffused soft shadows, gentle natural falloff" },
  { id: "golden_hour", label: "Golden Hour", prompt: "warm golden hour sunlight, low angle front-side lighting, soft warm glow, long soft shadows with warm tones" },
  { id: "overcast", label: "Overcast", prompt: "overcast natural daylight, even diffused lighting, soft and even with no harsh shadows" },
  { id: "ring_light", label: "Ring Light", prompt: "ring light artificial lighting, direct frontal, even face lighting with catchlights in eyes, minimal shadows" },
  { id: "ambient_indoor", label: "Ambient Indoor", prompt: "ambient indoor lighting from overhead and sides, warm color temperature, natural indoor shadows" },
  { id: "harsh_sun", label: "Harsh Sun", prompt: "direct harsh sunlight, overhead high-noon direction, high contrast with specular highlights and hard defined shadows" },
  { id: "backlit", label: "Backlit", prompt: "natural backlight from behind subject, rim lighting effect, possible lens flare, face in soft shadow with rim highlight" },
  { id: "cinematic", label: "Cinematic", prompt: "cinematic soft lighting, 45-degree key light, soft diffused professional quality, sculpted flattering shadows" },
];

// Mood presets
const MOOD_PRESETS = [
  { id: "confident", label: "Confident", prompt: "confident self-assured expression, direct eye contact, subtle smile, relaxed brow, empowering strong presence" },
  { id: "relaxed", label: "Relaxed", prompt: "relaxed at ease expression, soft gaze, natural smile, calm expression, comfortable approachable warm atmosphere" },
  { id: "playful", label: "Playful", prompt: "playful flirty expression, slight smirk, bright eyes, tilted head, fun lighthearted engaging atmosphere" },
  { id: "thoughtful", label: "Thoughtful", prompt: "thoughtful contemplative expression, soft focused gaze, introspective, calm reflective intimate atmosphere" },
  { id: "energetic", label: "Energetic", prompt: "energetic vibrant expression, wide smile, bright eyes, animated expression, dynamic exciting lively atmosphere" },
  { id: "serene", label: "Serene", prompt: "serene peaceful expression, closed or half-closed eyes, gentle smile, relaxed, tranquil meditative calming atmosphere" },
  { id: "sultry", label: "Sultry", prompt: "sultry alluring expression, half-lidded eyes, slightly parted lips, intense gaze, intimate sensual captivating atmosphere" },
  { id: "candid", label: "Candid", prompt: "natural candid expression, caught mid-moment, authentic unposed spontaneous feel" },
];

// Skin/realism presets
const REALISM_PRESETS = [
  { id: "ultra_real", label: "Ultra Realistic", prompt: "ultra photorealistic, real skin with natural pores and subtle imperfections, subsurface scattering, visible skin texture, no airbrushing, no beautification, authentic raw photography" },
  { id: "natural", label: "Natural", prompt: "photorealistic, natural skin texture with visible pores, subtle blemishes, authentic texture, no plastic skin, no smoothing" },
  { id: "glossy", label: "Glossy Skin", prompt: "photorealistic, glossy healthy skin with natural glow and sheen, visible pores, natural highlights, slightly dewy" },
  { id: "raw", label: "Raw Unedited", prompt: "raw unretouched photography, natural skin with color variation and texture, visible pores, natural imperfections, no filters" },
  { id: "sweaty", label: "Post-Workout", prompt: "photorealistic, skin glistening with light sweat sheen, natural post-workout glow, flushed skin, visible pores, authentic texture" },
];

// Quality presets
const QUALITY_PRESETS = [
  { id: "8k", label: "8K Ultra", prompt: "8K resolution, ultra high definition, extremely detailed, sharp focus on subject especially eyes and face, low noise clean image" },
  { id: "4k", label: "4K High", prompt: "4K resolution, high definition, highly detailed, sharp focus, clean image" },
  { id: "phone", label: "Phone Quality", prompt: "smartphone photo quality, natural slight compression, authentic social media aesthetic" },
];

// Clothing presets/ideas
const CLOTHING_PRESETS = [
  { id: "casual_modern", label: "Casual Modern", prompt: "oversized cream sweater, high-waisted jeans" },
  { id: "athleisure", label: "Athleisure", prompt: "fitted sports bra, high-waisted leggings, sneakers" },
  { id: "elegant_minimal", label: "Elegant Minimal", prompt: "silk blouse, tailored trousers" },
  { id: "summer_casual", label: "Summer Casual", prompt: "flowy sundress, sandals" },
  { id: "cozy_home", label: "Cozy Home", prompt: "oversized hoodie, comfortable shorts" },
  { id: "business_casual", label: "Business Casual", prompt: "blazer over white tee, dark jeans" },
  { id: "beach_vibes", label: "Beach Vibes", prompt: "bikini top, sarong, sun hat" },
  { id: "workout", label: "Workout", prompt: "compression tank top, yoga pants, running shoes" },
];

// Pose presets/ideas
const POSE_PRESETS = [
  { id: "relaxed_sitting", label: "Relaxed Sitting", prompt: "sitting casually on couch, one leg tucked under, leaning on armrest" },
  { id: "standing_confident", label: "Standing Confident", prompt: "standing with weight on one hip, hand on waist, confident posture" },
  { id: "walking_candid", label: "Walking Candid", prompt: "mid-step walking naturally, looking slightly off-camera, candid moment" },
  { id: "leaning_wall", label: "Leaning on Wall", prompt: "leaning against wall with one shoulder, arms crossed casually" },
  { id: "sitting_floor", label: "Sitting on Floor", prompt: "sitting cross-legged on floor, relaxed posture, hands in lap" },
  { id: "holding_phone", label: "Holding Phone", prompt: "holding smartphone, looking at screen, natural selfie pose" },
  { id: "laying_relaxed", label: "Laying Relaxed", prompt: "laying on bed or couch, propped up on elbow, relaxed" },
  { id: "stretching", label: "Stretching", prompt: "mid-stretch with arms above head, relaxed expression" },
];

// Environment/setting presets
const ENVIRONMENT_PRESETS = [
  { id: "modern_apartment", label: "Modern Apartment", prompt: "modern minimalist apartment, natural light from large windows, neutral tones, plants" },
  { id: "coffee_shop", label: "Coffee Shop", prompt: "cozy coffee shop interior, warm ambient lighting, exposed brick, vintage decor" },
  { id: "beach_sunset", label: "Beach Sunset", prompt: "sandy beach at sunset, golden light, ocean waves in background" },
  { id: "urban_street", label: "Urban Street", prompt: "trendy city street, graffiti walls, urban aesthetic, natural daylight" },
  { id: "gym", label: "Gym/Studio", prompt: "modern fitness studio, mirrors, clean equipment, bright lighting" },
  { id: "nature_outdoor", label: "Nature Outdoor", prompt: "lush green park or forest, natural sunlight filtering through trees" },
  { id: "bedroom_cozy", label: "Cozy Bedroom", prompt: "warm bedroom setting, soft bedding, fairy lights, intimate atmosphere" },
  { id: "rooftop", label: "Rooftop", prompt: "urban rooftop at golden hour, city skyline in background" },
  { id: "kitchen", label: "Kitchen", prompt: "bright modern kitchen, marble countertops, natural light, cooking setup" },
  { id: "office", label: "Home Office", prompt: "stylish home office, desk setup, plants, natural light from window" },
];

// Accessory presets
const ACCESSORY_PRESETS = [
  { id: "minimal_gold", label: "Minimal Gold", prompt: "delicate gold necklace, small gold hoop earrings" },
  { id: "sunglasses", label: "Sunglasses", prompt: "trendy sunglasses, minimal jewelry" },
  { id: "apple_watch", label: "Apple Watch", prompt: "Apple Watch, simple bracelet" },
  { id: "statement", label: "Statement Pieces", prompt: "statement earrings, layered necklaces, rings" },
  { id: "sporty", label: "Sporty", prompt: "fitness tracker, hair scrunchie, wireless earbuds" },
  { id: "bohemian", label: "Bohemian", prompt: "layered bracelets, beaded necklace, rings" },
  { id: "none", label: "No Accessories", prompt: "" },
];

export function CharacterImageGenerator({
  character,
  existingImages = [],
  onImageGenerated,
  onImageSaved,
  onImageUpdated,
}: CharacterImageGeneratorProps) {
  // Basic settings
  const [imageType, setImageType] = useState<CharacterImageType>("portrait");
  const [aspectRatio, setAspectRatio] = useState("9:16");
  const [batchSize, setBatchSize] = useState(1);

  // Prompt settings
  const [shotType, setShotType] = useState(SHOT_TYPES[3].value);
  const [cameraAngle, setCameraAngle] = useState(CAMERA_ANGLES[0].value);
  const [focalLength, setFocalLength] = useState(FOCAL_LENGTHS[0].value);
  const [selectedLighting, setSelectedLighting] = useState("natural_window");
  const [selectedMood, setSelectedMood] = useState("confident");
  const [selectedRealism, setSelectedRealism] = useState("ultra_real");
  const [selectedQuality, setSelectedQuality] = useState("8k");

  // Custom inputs
  const [clothingDescription, setClothingDescription] = useState("");
  const [accessoriesDescription, setAccessoriesDescription] = useState("");
  const [poseDescription, setPoseDescription] = useState("");
  const [environmentSetting, setEnvironmentSetting] = useState("");
  const [customAdditions, setCustomAdditions] = useState("");

  // Generation state
  const [pendingImages, setPendingImages] = useState<InfluencerCharacterImage[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // UI state
  const [showAdvanced, setShowAdvanced] = useState(false);

  // Initialize from character data
  useEffect(() => {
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

  // Initialize pending images from existing images on mount
  useEffect(() => {
    const pending = existingImages.filter(
      (img) =>
        img.metadata?.generation_status === "pending" ||
        img.metadata?.generation_status === "processing"
    );
    if (pending.length > 0) {
      setPendingImages(pending);
    }
  }, [existingImages]);

  // Poll for generation status
  useEffect(() => {
    if (pendingImages.length === 0) return;

    const interval = setInterval(async () => {
      for (const image of pendingImages) {
        const taskId = image.metadata?.task_id;
        if (!taskId) continue;

        try {
          const response = await fetch(`/api/image-status?taskId=${taskId}`);
          const data = await response.json();

          if ((data.status === "success" || data.status === "completed") && data.imageUrl) {
            const updatedImage = await updateCharacterImage(image.id, {
              image_url: data.imageUrl,
              thumbnail_url: data.imageUrl,
              metadata: {
                ...(image.metadata || {}),
                generation_status: "completed",
              } as CharacterImageMetadata,
            });

            if (updatedImage) {
              setPendingImages((prev) => prev.filter((p) => p.id !== image.id));
              onImageGenerated(updatedImage);
              onImageUpdated?.(updatedImage);
            }
          } else if (data.status === "fail" || data.status === "failed") {
            await updateCharacterImage(image.id, {
              metadata: {
                ...(image.metadata || {}),
                generation_status: "failed",
                error_message: data.error || "Generation failed",
              } as CharacterImageMetadata,
            });
            setPendingImages((prev) => prev.filter((p) => p.id !== image.id));
          }
        } catch (err) {
          console.error("Poll error:", err);
        }
      }
    }, 3000);

    return () => clearInterval(interval);
  }, [pendingImages, onImageGenerated, onImageUpdated]);

  // Build the text prompt from settings
  const buildPrompt = (): string => {
    const parts: string[] = [];

    // Subject description from character
    const subjectParts: string[] = [];

    // Demographics
    if (character.demographics) {
      const { age, ethnicity, gender } = character.demographics;
      const demo = [age, ethnicity, gender].filter(Boolean).join(" ");
      if (demo) subjectParts.push(demo);
    }

    // Physical appearance
    if (character.physical_appearance?.hair) {
      subjectParts.push(`${character.physical_appearance.hair} hair`);
    }
    if (character.physical_appearance?.build) {
      subjectParts.push(character.physical_appearance.build);
    }
    if (character.physical_appearance?.face) {
      subjectParts.push(character.physical_appearance.face);
    }
    if (character.physical_appearance?.features?.length) {
      subjectParts.push(character.physical_appearance.features.join(", "));
    }

    // Shot type and subject
    parts.push(`${shotType} of ${subjectParts.join(", ") || "young woman"}`);

    // Clothing
    const clothing = clothingDescription || character.style?.clothing?.join(", ");
    if (clothing) {
      parts.push(`wearing ${clothing}`);
    }

    // Accessories
    const accessories = accessoriesDescription || character.style?.accessories?.join(", ");
    if (accessories) {
      parts.push(`with ${accessories}`);
    }

    // Pose
    if (poseDescription) {
      parts.push(poseDescription);
    }

    // Mood/expression
    const mood = MOOD_PRESETS.find(m => m.id === selectedMood);
    if (mood) {
      parts.push(mood.prompt);
    }

    // Environment
    const env = environmentSetting || character.settings?.primary_setting;
    if (env) {
      parts.push(env);
    }

    // Camera settings
    parts.push(cameraAngle);
    parts.push(focalLength);

    // Lighting
    const lighting = LIGHTING_PRESETS.find(l => l.id === selectedLighting);
    if (lighting) {
      parts.push(lighting.prompt);
    }

    // Realism
    const realism = REALISM_PRESETS.find(r => r.id === selectedRealism);
    if (realism) {
      parts.push(realism.prompt);
    }

    // Quality
    const quality = QUALITY_PRESETS.find(q => q.id === selectedQuality);
    if (quality) {
      parts.push(quality.prompt);
    }

    // Custom additions
    if (customAdditions.trim()) {
      parts.push(customAdditions.trim());
    }

    return parts.filter(p => p && p.trim()).join(", ");
  };

  // Generate images
  const handleGenerate = async () => {
    setIsGenerating(true);
    setError(null);

    const prompt = buildPrompt();

    // Check prompt length
    if (prompt.length > 2000) {
      setError(`Prompt too long (${prompt.length} chars). Maximum is 2000. Try removing some details.`);
      setIsGenerating(false);
      return;
    }

    const isFirstImage = existingImages.length === 0 && pendingImages.length === 0;

    try {
      for (let i = 0; i < batchSize; i++) {
        const response = await fetch("/api/generate-image", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            prompt,
            aspect_ratio: aspectRatio,
            resolution: "2K",
            output_format: "png",
          }),
        });

        const data = await response.json();

        if (!response.ok || data.error) {
          setError(data.error || `Failed to start (${response.status})`);
          continue;
        }

        const metadata: CharacterImageMetadata = {
          model: "nano-banana-2",
          task_id: data.taskId,
          generation_status: "pending",
          generation_params: {
            aspect_ratio: aspectRatio,
            shot_type: shotType,
            lighting: selectedLighting,
            mood: selectedMood,
            realism: selectedRealism,
          },
        };

        const pendingImage = await createCharacterImage({
          character_id: character.id,
          image_url: "",
          thumbnail_url: null,
          prompt,
          image_type: imageType,
          is_primary: isFirstImage && i === 0,
          metadata,
        });

        if (pendingImage) {
          setPendingImages((prev) => [pendingImage, ...prev]);
          onImageSaved?.(pendingImage);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Generation failed");
    } finally {
      setIsGenerating(false);
    }
  };

  const completedCount = existingImages.filter(
    (img) => img.image_url && img.image_url.length > 0 && img.metadata?.generation_status !== "pending" && img.metadata?.generation_status !== "processing"
  ).length;

  return (
    <div className="space-y-4">
      {/* Main Generator Card */}
      <Card>
        <CardHeader className="py-3">
          <CardTitle className="text-base flex items-center gap-2">
            <ImageIcon className="h-4 w-4" />
            Generate Character Images
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-0 space-y-4">
          {/* Basic Settings Row */}
          <div className="grid grid-cols-3 gap-3">
            <div>
              <Label className="text-xs">Image Type</Label>
              <Select value={imageType} onValueChange={(v) => setImageType(v as CharacterImageType)}>
                <SelectTrigger className="mt-1 h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {IMAGE_TYPE_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label className="text-xs">Aspect Ratio</Label>
              <Select value={aspectRatio} onValueChange={setAspectRatio}>
                <SelectTrigger className="mt-1 h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ASPECT_RATIOS.map((ar) => (
                    <SelectItem key={ar.value} value={ar.value}>
                      {ar.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label className="text-xs">Batch Size</Label>
              <Select value={String(batchSize)} onValueChange={(v) => setBatchSize(Number(v))}>
                <SelectTrigger className="mt-1 h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {BATCH_SIZES.map((bs) => (
                    <SelectItem key={bs.value} value={String(bs.value)}>
                      {bs.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Shot & Camera */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs flex items-center gap-1">
                <Camera className="h-3 w-3" /> Shot Type
              </Label>
              <Select value={shotType} onValueChange={setShotType}>
                <SelectTrigger className="mt-1 h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SHOT_TYPES.map((s) => (
                    <SelectItem key={s.value} value={s.value}>
                      {s.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Camera Angle</Label>
              <Select value={cameraAngle} onValueChange={setCameraAngle}>
                <SelectTrigger className="mt-1 h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CAMERA_ANGLES.map((a) => (
                    <SelectItem key={a.value} value={a.value}>
                      {a.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Lighting */}
          <div>
            <Label className="text-xs flex items-center gap-1 mb-2">
              <Lightbulb className="h-3 w-3" /> Lighting
            </Label>
            <div className="grid grid-cols-4 gap-1.5">
              {LIGHTING_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  onClick={() => setSelectedLighting(preset.id)}
                  className={`text-xs px-2 py-1.5 rounded-lg transition-colors ${
                    selectedLighting === preset.id
                      ? "bg-[#1A1A1A] text-white"
                      : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {/* Mood */}
          <div>
            <Label className="text-xs flex items-center gap-1 mb-2">
              <Eye className="h-3 w-3" /> Mood & Expression
            </Label>
            <div className="grid grid-cols-4 gap-1.5">
              {MOOD_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  onClick={() => setSelectedMood(preset.id)}
                  className={`text-xs px-2 py-1.5 rounded-lg transition-colors capitalize ${
                    selectedMood === preset.id
                      ? "bg-[#1A1A1A] text-white"
                      : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {/* Realism */}
          <div>
            <Label className="text-xs flex items-center gap-1 mb-2">
              <Sparkles className="h-3 w-3" /> Skin & Realism
            </Label>
            <div className="grid grid-cols-5 gap-1.5">
              {REALISM_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  onClick={() => setSelectedRealism(preset.id)}
                  className={`text-xs px-2 py-1.5 rounded-lg transition-colors ${
                    selectedRealism === preset.id
                      ? "bg-[#1A1A1A] text-white"
                      : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {/* Toggle Advanced */}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowAdvanced(!showAdvanced)}
            className="w-full h-8 text-xs text-gray-500"
          >
            {showAdvanced ? (
              <>
                <ChevronUp className="h-3 w-3 mr-1" />
                Hide Advanced Options
              </>
            ) : (
              <>
                <ChevronDown className="h-3 w-3 mr-1" />
                Show Advanced Options (Clothing, Pose, Environment)
              </>
            )}
          </Button>

          {/* Advanced Options */}
          {showAdvanced && (
            <div className="space-y-4 pt-2 border-t">
              {/* Clothing */}
              <div>
                <Label className="text-xs flex items-center gap-1 mb-2">
                  <User className="h-3 w-3" /> Clothing
                </Label>
                <div className="grid grid-cols-4 gap-1.5 mb-2">
                  {CLOTHING_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      onClick={() => setClothingDescription(preset.prompt)}
                      className={`text-xs px-2 py-1.5 rounded-lg transition-colors ${
                        clothingDescription === preset.prompt
                          ? "bg-[#1A1A1A] text-white"
                          : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
                <Input
                  value={clothingDescription}
                  onChange={(e) => setClothingDescription(e.target.value)}
                  placeholder="Custom: e.g., White linen shirt, blue jeans"
                  className="h-8 text-xs"
                />
              </div>

              {/* Accessories */}
              <div>
                <Label className="text-xs mb-2">Accessories</Label>
                <div className="grid grid-cols-4 gap-1.5 mb-2">
                  {ACCESSORY_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      onClick={() => setAccessoriesDescription(preset.prompt)}
                      className={`text-xs px-2 py-1.5 rounded-lg transition-colors ${
                        accessoriesDescription === preset.prompt
                          ? "bg-[#1A1A1A] text-white"
                          : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
                <Input
                  value={accessoriesDescription}
                  onChange={(e) => setAccessoriesDescription(e.target.value)}
                  placeholder="Custom: e.g., Gold necklace, Apple Watch"
                  className="h-8 text-xs"
                />
              </div>

              {/* Pose */}
              <div>
                <Label className="text-xs mb-2">Pose</Label>
                <div className="grid grid-cols-4 gap-1.5 mb-2">
                  {POSE_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      onClick={() => setPoseDescription(preset.prompt)}
                      className={`text-xs px-2 py-1.5 rounded-lg transition-colors ${
                        poseDescription === preset.prompt
                          ? "bg-[#1A1A1A] text-white"
                          : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
                <Input
                  value={poseDescription}
                  onChange={(e) => setPoseDescription(e.target.value)}
                  placeholder="Custom: e.g., Sitting on couch, leaning forward, relaxed"
                  className="h-8 text-xs"
                />
              </div>

              {/* Environment */}
              <div>
                <Label className="text-xs flex items-center gap-1 mb-2">
                  <MapPin className="h-3 w-3" /> Environment / Setting
                </Label>
                <div className="grid grid-cols-5 gap-1.5 mb-2">
                  {ENVIRONMENT_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      onClick={() => setEnvironmentSetting(preset.prompt)}
                      className={`text-xs px-2 py-1.5 rounded-lg transition-colors ${
                        environmentSetting === preset.prompt
                          ? "bg-[#1A1A1A] text-white"
                          : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
                <Input
                  value={environmentSetting}
                  onChange={(e) => setEnvironmentSetting(e.target.value)}
                  placeholder="Custom: e.g., Modern apartment, beach at sunset"
                  className="h-8 text-xs"
                />
              </div>

              {/* Technical Settings */}
              <div className="grid grid-cols-2 gap-3 pt-2 border-t">
                <div>
                  <Label className="text-xs">Lens / Focal Length</Label>
                  <Select value={focalLength} onValueChange={setFocalLength}>
                    <SelectTrigger className="mt-1 h-8 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {FOCAL_LENGTHS.map((l) => (
                        <SelectItem key={l.value} value={l.value} className="text-xs">
                          {l.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label className="text-xs">Quality Preset</Label>
                  <Select value={selectedQuality} onValueChange={setSelectedQuality}>
                    <SelectTrigger className="mt-1 h-8 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {QUALITY_PRESETS.map((q) => (
                        <SelectItem key={q.id} value={q.id} className="text-xs">
                          {q.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Custom Additions */}
              <div>
                <Label className="text-xs">Custom Prompt Additions</Label>
                <Textarea
                  value={customAdditions}
                  onChange={(e) => setCustomAdditions(e.target.value)}
                  placeholder="Any extra details to add to the prompt..."
                  className="mt-1 min-h-[60px] text-xs"
                />
              </div>
            </div>
          )}

          {/* Error Display */}
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg flex items-start gap-2">
              <AlertCircle className="h-4 w-4 text-red-500 mt-0.5 flex-shrink-0" />
              <p className="text-sm text-red-600">{error}</p>
            </div>
          )}

          {/* Generation Progress */}
          {pendingImages.length > 0 && (
            <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg">
              <div className="flex items-center gap-2 mb-1">
                <Loader2 className="h-4 w-4 animate-spin text-blue-500" />
                <span className="text-sm font-medium text-blue-700">
                  Generating {pendingImages.length} image{pendingImages.length > 1 ? "s" : ""}...
                </span>
              </div>
              <p className="text-xs text-blue-600">
                You can switch tabs - progress is saved to database.
              </p>
            </div>
          )}

          {/* Generate Button */}
          <Button
            onClick={handleGenerate}
            disabled={isGenerating}
            className="w-full"
            size="lg"
          >
            {isGenerating ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Starting Generation...
              </>
            ) : pendingImages.length > 0 ? (
              <>
                <RefreshCw className="h-4 w-4 mr-2" />
                Generate {batchSize} More
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4 mr-2" />
                Generate {batchSize > 1 ? `${batchSize} Images` : "Image"}
              </>
            )}
          </Button>

          <p className="text-[10px] text-gray-400 text-center">
            Prompt length: ~{buildPrompt().length}/2000 chars • Powered by Kie.ai
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
