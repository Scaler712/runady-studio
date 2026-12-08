import { NextResponse } from "next/server";
import { protectedApi, validateBody, ApiError } from "@/lib/api-utils";
import { AuthenticatedRequest } from "@/lib/api-auth";
import { getUserApiKeysFromDB, requireApiKey } from "@/lib/api-keys";
import { wavespeedSubmit, wavespeedSizeFromAspectRatio } from "@/lib/wavespeed-client";
import { z } from "zod";

const wavespeedGenerateSchema = z.object({
  prompt: z.string().min(1).max(20000),
  aspect_ratio: z.enum(["9:16", "16:9", "1:1"]).optional().default("9:16"),
  resolution: z.enum(["1K", "2K", "4K"]).optional().default("2K"),
  output_format: z.enum(["png", "jpg", "webp"]).optional().default("png"),
  reference_image: z.string().url().optional(),
});

async function handler(request: AuthenticatedRequest) {
  const body = await validateBody(request, wavespeedGenerateSchema);
  const { prompt, aspect_ratio, resolution, output_format, reference_image } = body;

  // Get user's WaveSpeed API key from BYOK, with env fallback
  const userKeys = await getUserApiKeysFromDB(request.userId);
  const wavespeedResult = requireApiKey(userKeys, "wavespeed", "WaveSpeed");

  if (!wavespeedResult.valid) {
    throw new ApiError(wavespeedResult.error, 400);
  }

  // Convert aspect ratio + resolution to WaveSpeed's "width*height" format
  const size = wavespeedSizeFromAspectRatio(aspect_ratio, resolution);

  // Build WaveSpeed input
  const input: Record<string, unknown> = {
    prompt,
    size,
    seed: -1,
    output_format,
  };

  // Add reference image if provided
  if (reference_image) {
    input.image = reference_image;
  }

  console.log(`[WaveSpeed Generate] Submitting Z-Image Turbo: size=${size}, format=${output_format}`);

  // Submit job and return taskId immediately (no server-side blocking)
  const submitResult = await wavespeedSubmit(
    "wavespeed-ai/z-image/turbo",
    input,
    wavespeedResult.key
  );

  console.log(`[WaveSpeed Generate] Submitted: taskId=${submitResult.id}`);

  // Client polls /api/wavespeed/status for completion
  return NextResponse.json({
    taskId: submitResult.id,
    provider: "wavespeed",
  });
}

export const POST = protectedApi(handler, "imageGeneration", "image");
