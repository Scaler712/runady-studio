"use client";

import { useState, useEffect, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Loader2,
  User,
  Image as ImageIcon,
  AlertCircle,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { CharacterImageGenerator } from "@/components/character-image-generator";
import { CharacterImageGallery } from "@/components/character-image-gallery";
import {
  getCharacterWithImages,
  deleteCharacterImage,
  setPrimaryCharacterImage,
  type InfluencerCharacterWithImages,
  type InfluencerCharacterImage,
} from "@/lib/supabase/influencers";

export default function CharacterImagesPage() {
  const params = useParams();
  const router = useRouter();
  const { user } = useAuth();
  const characterId = params.id as string;

  const [character, setCharacter] = useState<InfluencerCharacterWithImages | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load character with images
  useEffect(() => {
    if (user && characterId) {
      loadCharacter();
    }
  }, [user, characterId]);

  const loadCharacter = async () => {
    setIsLoading(true);
    setError(null);

    try {
      const data = await getCharacterWithImages(characterId);
      if (!data) {
        setError("Character not found");
        return;
      }
      setCharacter(data);
    } catch (err) {
      setError("Failed to load character");
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  // Handle when a pending image is created (saved to DB immediately)
  const handleImageSaved = useCallback(
    (newImage: InfluencerCharacterImage) => {
      // Add to local state immediately
      setCharacter((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          images: [newImage, ...(prev.images || [])],
        };
      });
    },
    []
  );

  // Handle when generation completes and image is updated
  const handleImageUpdated = useCallback(
    (updatedImage: InfluencerCharacterImage) => {
      // Update in local state
      setCharacter((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          images: prev.images?.map((img) =>
            img.id === updatedImage.id ? updatedImage : img
          ),
        };
      });
    },
    []
  );

  // Handle new image generated (legacy callback - still called when generation completes)
  const handleImageGenerated = useCallback(
    (completedImage: InfluencerCharacterImage) => {
      // This is now handled by handleImageUpdated, but keep for compatibility
      console.log("Image generation completed:", completedImage.id);
    },
    []
  );

  // Handle set primary
  const handleSetPrimary = async (imageId: string) => {
    if (!character) return;

    const success = await setPrimaryCharacterImage(character.id, imageId);
    if (success) {
      setCharacter((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          images: prev.images?.map((img) => ({
            ...img,
            is_primary: img.id === imageId,
          })),
        };
      });
    }
  };

  // Handle delete
  const handleDelete = async (imageId: string) => {
    const success = await deleteCharacterImage(imageId);
    if (success) {
      setCharacter((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          images: prev.images?.filter((img) => img.id !== imageId),
        };
      });
    }
  };

  // Handle copy prompt
  const handleCopyPrompt = (prompt: string) => {
    // Toast notification would go here
    console.log("Copied prompt:", prompt);
  };

  if (isLoading) {
    return (
      <div className="max-w-6xl mx-auto px-6 py-12">
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-[#9CA3AF]" />
        </div>
      </div>
    );
  }

  if (error || !character) {
    return (
      <div className="max-w-6xl mx-auto px-6 py-12">
        <div className="text-center py-20">
          <AlertCircle className="h-12 w-12 mx-auto text-red-400 mb-4" />
          <h2 className="text-xl font-semibold text-[#171717] mb-2">
            {error || "Character not found"}
          </h2>
          <p className="text-[#374151] mb-6">
            The character you're looking for doesn't exist or you don't have access to it.
          </p>
          <Button onClick={() => router.push("/influencers")} variant="outline">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Influencers
          </Button>
        </div>
      </div>
    );
  }

  // Get primary image only if it has a valid image URL (not pending)
  const primaryImage = character.images?.find(
    (img) => img.is_primary && img.image_url && img.image_url.length > 0
  );

  return (
    <div className="max-w-6xl mx-auto px-6 py-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-4">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => router.back()}
            className="text-[#374151] hover:text-[#171717]"
          >
            <ArrowLeft className="h-4 w-4 mr-1" />
            Back
          </Button>
          <div className="h-6 w-px bg-[rgba(34,42,53,0.06)]" />
          <div className="flex items-center gap-3">
            {/* Character Avatar */}
            <div className="w-10 h-10 rounded-xl bg-[#F3F4F6] flex items-center justify-center overflow-hidden">
              {primaryImage ? (
                <img
                  src={primaryImage.thumbnail_url || primaryImage.image_url}
                  alt={character.name}
                  loading="lazy"
                  className="w-full h-full object-cover"
                />
              ) : (
                <User className="h-5 w-5 text-[#9CA3AF]" />
              )}
            </div>
            <div>
              <h1 className="text-xl font-semibold text-[#171717]">{character.name}</h1>
              <p className="text-sm text-[#374151]">Character Image Generation</p>
            </div>
          </div>
        </div>

        {/* Stats */}
        <div className="flex items-center gap-4">
          <div className="text-right">
            <p className="text-2xl font-semibold text-[#171717]">
              {character.images?.filter((img) => img.image_url && img.image_url.length > 0).length || 0}
            </p>
            <p className="text-xs text-[#374151]">Images</p>
          </div>
        </div>
      </div>

      {/* Character Concept Summary */}
      {character.concept && (
        <div className="mb-6 p-4 bg-gradient-to-r from-[#F9FAFB] to-[#F3F4F6] rounded-2xl border border-[rgba(34,42,53,0.06)]">
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-lg bg-[#F3F4F6] flex items-center justify-center flex-shrink-0">
              <Sparkles className="h-4 w-4 text-[#374151]" />
            </div>
            <div>
              <p className="text-sm font-medium text-[#171717] mb-1">Character Concept</p>
              <p className="text-sm text-[#374151]">{character.concept}</p>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Grid */}
      <div className="grid lg:grid-cols-2 gap-6">
        {/* Left Column - Generator */}
        <div className="space-y-4">
          <CharacterImageGenerator
            character={character}
            existingImages={character.images || []}
            onImageGenerated={handleImageGenerated}
            onImageSaved={handleImageSaved}
            onImageUpdated={handleImageUpdated}
          />
        </div>

        {/* Right Column - Gallery */}
        <div>
          <CharacterImageGallery
            images={character.images || []}
            onSetPrimary={handleSetPrimary}
            onDelete={handleDelete}
            onCopyPrompt={handleCopyPrompt}
          />
        </div>
      </div>

      {/* Tips Section */}
      <div className="mt-8 p-6 bg-[#F3F4F6] rounded-2xl">
        <h3 className="text-sm font-semibold text-[#171717] mb-4 flex items-center gap-2">
          <ImageIcon className="h-4 w-4" />
          Tips for Realistic AI Influencer Images
        </h3>
        <div className="grid md:grid-cols-3 gap-4">
          <div className="p-4 bg-white rounded-xl">
            <p className="text-xs font-medium text-[#171717] mb-1">Avoid Perfection</p>
            <p className="text-xs text-[#374151]">
              Real photos have imperfections. Add "natural skin texture", "slight lens distortion",
              and avoid overly polished studio looks.
            </p>
          </div>
          <div className="p-4 bg-white rounded-xl">
            <p className="text-xs font-medium text-[#171717] mb-1">iPhone Quality</p>
            <p className="text-xs text-[#374151]">
              "Shot on iPhone 13 Pro" creates more authentic-looking images than professional
              camera specifications.
            </p>
          </div>
          <div className="p-4 bg-white rounded-xl">
            <p className="text-xs font-medium text-[#171717] mb-1">Candid Moments</p>
            <p className="text-xs text-[#374151]">
              Use "candid moment", "authentic feel", and natural expressions instead of perfectly
              posed shots.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
