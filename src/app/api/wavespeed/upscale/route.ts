import { NextResponse } from "next/server";
import { protectedApi, validateBody, ApiError } from "@/lib/api-utils";
import { AuthenticatedRequest } from "@/lib/api-auth";
import { getUserApiKeysFromDB, requireApiKey } from "@/lib/api-keys";
import { wavespeedSubmit } from "@/lib/wavespeed-client";
import { z } from "zod";

const wavespeedUpscaleSchema = z.object({
  imageUrl: z.string().url(),
  targetResolution: z.enum(["2k", "4k", "8k"]).default("4k"),
  outputFormat: z.enum(["jpeg", "png", "webp"]).default("png"),
});

async function handler(request: AuthenticatedRequest) {
  const body = await validateBody(request, wavespeedUpscaleSchema);
  const { imageUrl, targetResolution, outputFormat } = body;

  // Get user's WaveSpeed API key from BYOK, with env fallback
  const userKeys = await getUserApiKeysFromDB(request.userId);
  const wavespeedResult = requireApiKey(userKeys, "wavespeed", "WaveSpeed");

  if (!wavespeedResult.valid) {
    throw new ApiError(wavespeedResult.error, 400);
  }

  console.log(`[WaveSpeed Upscale] Submitting Ultimate Upscaler: target=${targetResolution}, format=${outputFormat}`);

  // Submit job and return taskId immediately (no server-side blocking)
  const submitResult = await wavespeedSubmit(
    "wavespeed-ai/ultimate-image-upscaler",
    {
      image: imageUrl,
      target_resolution: targetResolution,
      output_format: outputFormat,
    },
    wavespeedResult.key
  );

  console.log(`[WaveSpeed Upscale] Submitted: taskId=${submitResult.id}`);

  // Client polls /api/wavespeed/status for completion
  return NextResponse.json({
    taskId: submitResult.id,
    provider: "wavespeed",
  });
}

export const POST = protectedApi(handler, "default");
