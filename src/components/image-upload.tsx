"use client";

import { useCallback, useState } from "react";
import { Upload, X, Image as ImageIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface ImageUploadProps {
  value: string | null;
  onChange: (value: string | null) => void;
  label?: string;
  className?: string;
}

export function ImageUpload({
  value,
  onChange,
  label = "Upload Image",
  className,
}: ImageUploadProps) {
  const [isDragging, setIsDragging] = useState(false);

  const handleFile = useCallback(
    (file: File) => {
      if (!file.type.startsWith("image/")) {
        return;
      }

      const reader = new FileReader();
      reader.onload = (e) => {
        const result = e.target?.result as string;
        onChange(result);
      };
      reader.readAsDataURL(file);
    },
    [onChange]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);

      const file = e.dataTransfer.files[0];
      if (file) {
        handleFile(file);
      }
    },
    [handleFile]
  );

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) {
        handleFile(file);
      }
    },
    [handleFile]
  );

  const handleRemove = useCallback(() => {
    onChange(null);
  }, [onChange]);

  if (value) {
    return (
      <div className={cn("relative group", className)}>
        <div className="relative aspect-video w-full overflow-hidden rounded-lg border border-border bg-muted">
          <img
            src={value}
            alt="Uploaded"
            loading="lazy"
            className="h-full w-full object-cover"
          />
          <button
            onClick={handleRemove}
            className="absolute top-2 right-2 p-1.5 rounded-full bg-black/60 text-white opacity-0 group-hover:opacity-100 transition-opacity hover:bg-black/80"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "relative",
        className
      )}
      onDrop={handleDrop}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
    >
      <label
        className={cn(
          "flex flex-col items-center justify-center w-full aspect-video rounded-lg border-2 border-dashed cursor-pointer transition-colors",
          isDragging
            ? "border-[#C15F3C] bg-[#C15F3C]/5"
            : "border-[rgba(34,42,53,0.07)] hover:border-[#C15F3C]/40 bg-[#FCFCFC]"
        )}
      >
        <div className="flex flex-col items-center justify-center pt-5 pb-6">
          <Upload className="h-10 w-10 mb-3 text-muted-foreground" />
          <p className="mb-2 text-sm text-muted-foreground">
            <span className="font-semibold">Click to upload</span> or drag and
            drop
          </p>
          <p className="text-xs text-muted-foreground/70">
            PNG, JPG or WebP
          </p>
        </div>
        <input
          type="file"
          className="hidden"
          accept="image/png,image/jpeg,image/webp"
          onChange={handleInputChange}
        />
      </label>
    </div>
  );
}

interface MultiImageUploadProps {
  values: string[];
  onChange: (values: string[]) => void;
  maxImages?: number;
  className?: string;
}

export function MultiImageUpload({
  values,
  onChange,
  maxImages = 6,
  className,
}: MultiImageUploadProps) {
  const [isDragging, setIsDragging] = useState(false);

  const handleFile = useCallback(
    (file: File) => {
      if (!file.type.startsWith("image/") || values.length >= maxImages) {
        return;
      }

      const reader = new FileReader();
      reader.onload = (e) => {
        const result = e.target?.result as string;
        onChange([...values, result]);
      };
      reader.readAsDataURL(file);
    },
    [values, onChange, maxImages]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);

      const files = Array.from(e.dataTransfer.files);
      files.slice(0, maxImages - values.length).forEach(handleFile);
    },
    [handleFile, values.length, maxImages]
  );

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = Array.from(e.target.files || []);
      files.slice(0, maxImages - values.length).forEach(handleFile);
    },
    [handleFile, values.length, maxImages]
  );

  const handleRemove = useCallback(
    (index: number) => {
      onChange(values.filter((_, i) => i !== index));
    },
    [values, onChange]
  );

  return (
    <div className={cn("space-y-3", className)}>
      {/* Image grid */}
      {values.length > 0 && (
        <div className="grid grid-cols-3 gap-3">
          {values.map((image, index) => (
            <div key={index} className="relative group aspect-square">
              <div className="relative h-full w-full overflow-hidden rounded-lg border border-border bg-muted">
                <img
                  src={image}
                  alt={`Additional ${index + 1}`}
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
                <button
                  onClick={() => handleRemove(index)}
                  className="absolute top-1 right-1 p-1 rounded-full bg-black/60 text-white opacity-0 group-hover:opacity-100 transition-opacity hover:bg-black/80"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Upload area */}
      {values.length < maxImages && (
        <div
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
        >
          <label
            className={cn(
              "flex items-center justify-center w-full h-24 rounded-lg border-2 border-dashed cursor-pointer transition-colors",
              isDragging
                ? "border-[#C15F3C] bg-[#C15F3C]/5"
                : "border-[rgba(34,42,53,0.07)] hover:border-[#C15F3C]/40 bg-[#FCFCFC]"
            )}
          >
            <div className="flex items-center gap-2 text-[#9CA3AF]">
              <ImageIcon className="h-5 w-5" />
              <span className="text-sm">
                Add more images ({values.length}/{maxImages})
              </span>
            </div>
            <input
              type="file"
              className="hidden"
              accept="image/png,image/jpeg,image/webp"
              multiple
              onChange={handleInputChange}
            />
          </label>
        </div>
      )}
    </div>
  );
}
