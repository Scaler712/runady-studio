import { NextResponse } from "next/server";
import { protectedApi, validateBody, ApiError } from "@/lib/api-utils";
import { AuthenticatedRequest } from "@/lib/api-auth";
import { getUserApiKeysFromDB, requireApiKey } from "@/lib/api-keys";
import { z } from "zod";

export const maxDuration = 120; // 2 minutes for upscaling

const upscaleSchema = z.object({
  imageUrl: z.string().url(),
  scale: z.union([z.literal(2), z.literal(4)]).default(2),
  model: z.enum(["real-esrgan", "clarity", "creative"]).default("real-esrgan"),
  denoise: z.number().min(0).max(1).default(0),
  faceEnhance: z.boolean().default(false),
});

// Map our model names to FAL ESRGAN model names
const MODEL_MAP: Record<string, string> = {
  "real-esrgan": "RealESRGAN_x4plus",
  "clarity": "RealESRGAN_x4plus", // Same model, just different preset
  "creative": "RealESRGAN_x4plus_anime_6B", // More stylized
};

interface FalUpscaleResponse {
  image: {
    url: string;
    content_type: string;
    file_name?: string;
    file_size?: number;
    width: number;
    height: number;
  };
}

async function handlePost(request: AuthenticatedRequest) {
  const body = await validateBody(request, upscaleSchema);
  const { imageUrl, scale, model, faceEnhance } = body;

  // Get user's FAL API key
  const userKeys = await getUserApiKeysFromDB(request.userId);
  const falResult = requireApiKey(userKeys, "fal", "FAL.ai");

  if (!falResult.valid) {
    throw new ApiError(falResult.error, 400);
  }

  // Map scale to FAL model (2x vs 4x)
  const falModel = scale === 2 ? "RealESRGAN_x2plus" : MODEL_MAP[model] || "RealESRGAN_x4plus";

  // Deduct credits before calling external API
    {
    // Call FAL ESRGAN API (synchronous call via fal.run)
    const response = await fetch("https://fal.run/fal-ai/esrgan", {
      method: "POST",
      headers: {
        Authorization: `Key ${falResult.key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        image_url: imageUrl,
        scale: scale,
        model: falModel,
        face: faceEnhance,
        output_format: "png",
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("FAL upscale error:", errorText);
      throw new ApiError(`FAL API error: ${response.status} - ${errorText}`, response.status);
    }

    const data: FalUpscaleResponse = await response.json();

    return NextResponse.json({
      success: true,
      url: data.image.url,
      width: data.image.width,
      height: data.image.height,
      contentType: data.image.content_type,
    });
  }
}

export const POST = protectedApi(handlePost, "videoGeneration", "video");
