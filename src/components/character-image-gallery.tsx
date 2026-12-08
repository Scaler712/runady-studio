"use client";

import { useState } from "react";
import {
  Download,
  Trash2,
  Star,
  StarOff,
  Copy,
  Check,
  ZoomIn,
  X,
  MoreVertical,
  Eye,
  Image as ImageIcon,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type {
  InfluencerCharacterImage,
  CharacterImageType,
} from "@/lib/supabase/influencer-types";

interface CharacterImageGalleryProps {
  images: InfluencerCharacterImage[];
  onSetPrimary: (imageId: string) => Promise<void>;
  onDelete: (imageId: string) => Promise<void>;
  onCopyPrompt: (prompt: string) => void;
  isLoading?: boolean;
}

const IMAGE_TYPE_LABELS: Record<CharacterImageType, string> = {
  portrait: "Portrait",
  setting: "Setting",
  expression: "Expression",
  variation: "Variation",
};

const IMAGE_TYPE_COLORS: Record<CharacterImageType, string> = {
  portrait: "bg-blue-100 text-blue-700",
  setting: "bg-green-100 text-green-700",
  expression: "bg-gray-100 text-gray-800",
  variation: "bg-amber-100 text-amber-700",
};

export function CharacterImageGallery({
  images,
  onSetPrimary,
  onDelete,
  onCopyPrompt,
  isLoading,
}: CharacterImageGalleryProps) {
  const [previewImage, setPreviewImage] = useState<InfluencerCharacterImage | null>(null);
  const [copiedPromptId, setCopiedPromptId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [settingPrimaryId, setSettingPrimaryId] = useState<string | null>(null);
  const [filter, setFilter] = useState<CharacterImageType | "all">("all");

  // Filter out pending/processing images (those without a valid image_url)
  const completedImages = images.filter(
    (img) =>
      img.image_url &&
      img.image_url.length > 0 &&
      img.metadata?.generation_status !== "pending" &&
      img.metadata?.generation_status !== "processing"
  );

  const filteredImages = filter === "all"
    ? completedImages
    : completedImages.filter((img) => img.image_type === filter);

  const handleCopyPrompt = async (image: InfluencerCharacterImage) => {
    if (!image.prompt) return;
    await navigator.clipboard.writeText(image.prompt);
    setCopiedPromptId(image.id);
    onCopyPrompt(image.prompt);
    setTimeout(() => setCopiedPromptId(null), 2000);
  };

  const handleSetPrimary = async (imageId: string) => {
    setSettingPrimaryId(imageId);
    await onSetPrimary(imageId);
    setSettingPrimaryId(null);
  };

  const handleDelete = async (imageId: string) => {
    setDeletingId(imageId);
    await onDelete(imageId);
    setDeletingId(null);
  };

  const handleDownload = async (image: InfluencerCharacterImage) => {
    const { proxyDownload } = await import('@/lib/proxy-fetch');
    await proxyDownload(image.image_url, `character-${image.image_type}-${image.id.slice(0, 8)}.png`);
  };

  // Group images by type for stats (only completed images)
  const imageStats = completedImages.reduce((acc, img) => {
    acc[img.image_type] = (acc[img.image_type] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  const primaryImage = completedImages.find((img) => img.is_primary);

  if (isLoading) {
    return (
      <Card>
        <CardContent className="py-12 flex items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-gray-400" />
        </CardContent>
      </Card>
    );
  }

  if (completedImages.length === 0) {
    return (
      <Card>
        <CardContent className="py-12 text-center">
          <ImageIcon className="h-12 w-12 mx-auto text-gray-300 mb-3" />
          <p className="text-gray-500 mb-1">No images yet</p>
          <p className="text-sm text-gray-400">
            Generate your first character image above
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <Card>
        <CardHeader className="py-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base flex items-center gap-2">
              <ImageIcon className="h-4 w-4" />
              Image Gallery
              <span className="text-xs font-normal text-gray-500">
                ({completedImages.length} images)
              </span>
            </CardTitle>
            {primaryImage && (
              <div className="flex items-center gap-1.5 text-xs text-amber-600">
                <Star className="h-3 w-3 fill-amber-500" />
                Primary Set
              </div>
            )}
          </div>
        </CardHeader>
        <CardContent className="pt-0">
          {/* Filter Tabs */}
          <div className="flex items-center gap-2 mb-4 pb-3 border-b overflow-x-auto">
            <button
              onClick={() => setFilter("all")}
              className={`text-xs px-3 py-1.5 rounded-full whitespace-nowrap transition-colors ${
                filter === "all"
                  ? "bg-[#1A1A1A] text-white"
                  : "bg-gray-100 text-gray-600 hover:bg-gray-200"
              }`}
            >
              All ({completedImages.length})
            </button>
            {(["portrait", "setting", "expression", "variation"] as CharacterImageType[]).map(
              (type) =>
                imageStats[type] ? (
                  <button
                    key={type}
                    onClick={() => setFilter(type)}
                    className={`text-xs px-3 py-1.5 rounded-full whitespace-nowrap transition-colors ${
                      filter === type
                        ? "bg-[#1A1A1A] text-white"
                        : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                    }`}
                  >
                    {IMAGE_TYPE_LABELS[type]} ({imageStats[type]})
                  </button>
                ) : null
            )}
          </div>

          {/* Image Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {filteredImages.map((image) => (
              <div
                key={image.id}
                className={`relative group rounded-xl overflow-hidden border-2 ${
                  image.is_primary ? "border-amber-400" : "border-transparent"
                } hover:border-gray-300 transition-all`}
              >
                {/* Image */}
                <div
                  className="aspect-square bg-gray-100 cursor-pointer"
                  onClick={() => setPreviewImage(image)}
                >
                  <img
                    src={image.thumbnail_url || image.image_url}
                    alt={`Character ${image.image_type}`}
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                </div>

                {/* Primary Badge */}
                {image.is_primary && (
                  <div className="absolute top-2 left-2">
                    <div className="flex items-center gap-1 px-2 py-0.5 bg-amber-500 text-white text-[10px] font-medium rounded-full">
                      <Star className="h-2.5 w-2.5 fill-white" />
                      Primary
                    </div>
                  </div>
                )}

                {/* Type Badge */}
                <div className="absolute top-2 right-2">
                  <span
                    className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
                      IMAGE_TYPE_COLORS[image.image_type]
                    }`}
                  >
                    {IMAGE_TYPE_LABELS[image.image_type]}
                  </span>
                </div>

                {/* Hover Overlay */}
                <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    className="h-8 w-8 p-0"
                    onClick={() => setPreviewImage(image)}
                  >
                    <ZoomIn className="h-4 w-4" />
                  </Button>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="secondary" size="sm" className="h-8 w-8 p-0">
                        <MoreVertical className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem
                        onClick={() => handleSetPrimary(image.id)}
                        disabled={image.is_primary || settingPrimaryId === image.id}
                      >
                        {settingPrimaryId === image.id ? (
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        ) : image.is_primary ? (
                          <StarOff className="h-4 w-4 mr-2" />
                        ) : (
                          <Star className="h-4 w-4 mr-2" />
                        )}
                        {image.is_primary ? "Current Primary" : "Set as Primary"}
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => handleDownload(image)}>
                        <Download className="h-4 w-4 mr-2" />
                        Download
                      </DropdownMenuItem>
                      {image.prompt && (
                        <DropdownMenuItem onClick={() => handleCopyPrompt(image)}>
                          {copiedPromptId === image.id ? (
                            <>
                              <Check className="h-4 w-4 mr-2" />
                              Copied!
                            </>
                          ) : (
                            <>
                              <Copy className="h-4 w-4 mr-2" />
                              Copy Prompt
                            </>
                          )}
                        </DropdownMenuItem>
                      )}
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        onClick={() => handleDelete(image.id)}
                        className="text-red-600 focus:text-red-600"
                        disabled={deletingId === image.id}
                      >
                        {deletingId === image.id ? (
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        ) : (
                          <Trash2 className="h-4 w-4 mr-2" />
                        )}
                        Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>

                {/* Quick Actions Row (visible on hover) */}
                <div className="absolute bottom-0 left-0 right-0 p-2 bg-gradient-to-t from-black/80 to-transparent opacity-0 group-hover:opacity-100 transition-opacity">
                  <p className="text-[10px] text-white/80 line-clamp-1">
                    {image.prompt ? image.prompt.slice(0, 50) + "..." : "No prompt saved"}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Lightbox Preview Modal */}
      {previewImage && (
        <div
          className="fixed inset-0 bg-black/95 z-50 flex items-center justify-center p-4"
          onClick={() => setPreviewImage(null)}
        >
          {/* Close Button */}
          <button
            onClick={() => setPreviewImage(null)}
            className="absolute top-4 right-4 p-2 text-white/80 hover:text-white transition-colors"
          >
            <X className="h-6 w-6" />
          </button>

          {/* Image */}
          <div
            className="max-w-4xl max-h-[85vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={previewImage.image_url}
              alt={`Character ${previewImage.image_type}`}
              loading="lazy"
              className="max-w-full max-h-[70vh] object-contain rounded-lg"
            />

            {/* Info Panel */}
            <div className="mt-4 text-white">
              <div className="flex items-center gap-3 mb-2">
                <span
                  className={`text-xs px-2 py-1 rounded-full ${
                    IMAGE_TYPE_COLORS[previewImage.image_type]
                  }`}
                >
                  {IMAGE_TYPE_LABELS[previewImage.image_type]}
                </span>
                {previewImage.is_primary && (
                  <span className="flex items-center gap-1 text-amber-400 text-xs">
                    <Star className="h-3 w-3 fill-amber-400" />
                    Primary Image
                  </span>
                )}
                <span className="text-xs text-gray-400">
                  {new Date(previewImage.created_at).toLocaleDateString()}
                </span>
              </div>

              {previewImage.prompt && (
                <div className="mt-3 p-3 bg-white/10 rounded-lg">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs text-gray-400">Prompt</span>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleCopyPrompt(previewImage)}
                      className="h-6 px-2 text-xs text-white/70 hover:text-white"
                    >
                      {copiedPromptId === previewImage.id ? (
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
                  <p className="text-sm text-gray-200">{previewImage.prompt}</p>
                </div>
              )}

              {/* Actions */}
              <div className="flex items-center justify-center gap-3 mt-4">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => handleDownload(previewImage)}
                >
                  <Download className="h-4 w-4 mr-2" />
                  Download
                </Button>
                {!previewImage.is_primary && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleSetPrimary(previewImage.id)}
                    disabled={settingPrimaryId === previewImage.id}
                    className="bg-transparent border-white/20 text-white hover:bg-white/10"
                  >
                    {settingPrimaryId === previewImage.id ? (
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    ) : (
                      <Star className="h-4 w-4 mr-2" />
                    )}
                    Set as Primary
                  </Button>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleDelete(previewImage.id)}
                  disabled={deletingId === previewImage.id}
                  className="bg-transparent border-red-500/30 text-red-400 hover:bg-red-500/10 hover:text-red-300"
                >
                  {deletingId === previewImage.id ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <Trash2 className="h-4 w-4 mr-2" />
                  )}
                  Delete
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
