import { NextResponse } from "next/server";
import { protectedApi, validateBody, ApiError } from "@/lib/api-utils";
import { generateImageSchema } from "@/lib/validations";
import { AuthenticatedRequest } from "@/lib/api-auth";
import { getUserApiKeysFromDB, requireApiKey } from "@/lib/api-keys";
import { wavespeedSubmit, wavespeedSizeFromAspectRatio } from "@/lib/wavespeed-client";
import { falRunAndWait } from "@/lib/fal-client";

const KIE_BASE_URL = "https://api.kie.ai/api/v1";

// gpt-image-2 (fal.ai) can take 30–120s. Vercel Hobby maxDuration = 300s.
export const maxDuration = 300;

// Map (aspectRatio, resolution) → gpt-image-2 `image_size`.
function gptImage2Size(
  aspectRatio: string,
  resolution?: string,
): string | { width: number; height: number } {
  const res = (resolution || "1K").toUpperCase();
  const ar = aspectRatio || "1:1";

  if (res === "1K") {
    if (ar === "1:1") return "square_hd";
    if (ar === "9:16") return "portrait_16_9";
    if (ar === "16:9") return "landscape_16_9";
  }

  const maxEdge = res === "4K" ? 3840 : res === "2K" ? 2048 : 1024;
  const round16 = (n: number) => Math.max(16, Math.round(n / 16) * 16);

  if (ar === "1:1") return { width: maxEdge, height: maxEdge };
  if (ar === "9:16") return { width: round16((maxEdge * 9) / 16), height: maxEdge };
  if (ar === "16:9") return { width: maxEdge, height: round16((maxEdge * 9) / 16) };
  return "landscape_4_3";
}

function normalizeOutputFormat(fmt?: string): "png" | "jpeg" | "webp" {
  if (fmt === "jpg" || fmt === "jpeg") return "jpeg";
  if (fmt === "webp") return "webp";
  return "png";
}

async function handler(request: AuthenticatedRequest) {
  const body = await validateBody(request, generateImageSchema);
  const {
    prompt, model, aspect_ratio, resolution, output_format,
    reference_image, image_input, quality,
  } = body;

  // Get user's API keys from database
  const userKeys = await getUserApiKeysFromDB(request.userId);

  // ─── GPT Image 2 (OpenAI via fal.ai) ─────────────────────────────────
  if (model === "gpt-image-2") {
    const falResult = requireApiKey(userKeys, "fal", "fal.ai");
    if (!falResult.valid) {
      throw new ApiError(falResult.error, 400);
    }

    const refUrls: string[] = [];
    if (image_input && image_input.length > 0) refUrls.push(...image_input);
    else if (reference_image) refUrls.push(reference_image);
    const hasRefs = refUrls.length > 0;

    const endpoint = hasRefs ? "openai/gpt-image-2/edit" : "openai/gpt-image-2";
    const input: Record<string, unknown> = {
      prompt,
      image_size: gptImage2Size(aspect_ratio, resolution),
      quality: quality || "high",
      num_images: 1,
      output_format: normalizeOutputFormat(output_format),
    };
    if (hasRefs) input.image_urls = refUrls;

    console.log(
      `[Generate Image] GPT Image 2: endpoint=${endpoint} quality=${input.quality} references=${refUrls.length}`,
    );

    const result = await falRunAndWait<{
      images?: Array<{ url: string; content_type?: string }>;
    }>({
      endpoint,
      input,
      apiKey: falResult.key,
      pollInterval: 3000,
      maxWait: 300_000,
      onStatus: (s) => console.log(`[Generate Image] gpt-image-2 status: ${s}`),
    });

    const imageUrl = result.images?.[0]?.url;
    if (!imageUrl) {
      throw new ApiError("Image generation completed but no URL returned", 500);
    }

    return NextResponse.json({ imageUrl, provider: "fal" });
  }

  // ─── Z-Image Turbo (WaveSpeed) ───────────────────────────────────────
  if (model === "z-image-turbo") {
    const wavespeedResult = requireApiKey(userKeys, "wavespeed", "WaveSpeed");

    if (!wavespeedResult.valid) {
      throw new ApiError(wavespeedResult.error, 400);
    }

    // Convert aspect ratio + resolution to WaveSpeed's "width*height" format
    const size = wavespeedSizeFromAspectRatio(aspect_ratio, resolution);

    const input: Record<string, unknown> = {
      prompt,
      size,
      seed: -1,
      output_format,
    };

    if (reference_image) {
      input.image = reference_image;
    }

    console.log(`[Generate Image] Z-Image Turbo: size=${size}, format=${output_format}`);

    // Deduct credits before calling external API (auto-refund on failure)
    {
      // Submit job and return taskId immediately (no server-side blocking)
      const submitResult = await wavespeedSubmit(
        "wavespeed-ai/z-image/turbo",
        input,
        wavespeedResult.key
      );

      console.log(`[Generate Image] Z-Image submitted: taskId=${submitResult.id}`);

      // Client polls /api/wavespeed/status for completion
      return NextResponse.json({ taskId: submitResult.id, provider: "wavespeed" });
    }
  }

  // ─── Nano Banana 2 (Kie.ai) ─────────────────────────────────────────
  const kieResult = requireApiKey(userKeys, "kie", "Kie.ai");
  if (!kieResult.valid) {
    throw new ApiError(kieResult.error, 400);
  }
  const apiKey = kieResult.key;

  // Collect all reference images into image_input (max 14)
  const allRefImages: string[] = [];
  if (image_input && image_input.length > 0) {
    allRefImages.push(...image_input);
  } else if (reference_image) {
    allRefImages.push(reference_image);
  }

  const input: Record<string, unknown> = {
    prompt,
    aspect_ratio,
    resolution,
    output_format,
  };

  if (allRefImages.length > 0) {
    input.image_input = allRefImages.slice(0, 14);
  }

  const requestBody = {
    model: "nano-banana-2",
    input,
  };

  console.log(`[Generate Image] Kie Nano Banana 2: image_input=${allRefImages.length} references, prompt length=${prompt.length}`);
  console.log(`[Generate Image] image_input URLs:`, allRefImages.map((u, i) => `@${i+1}: ${u.slice(0, 80)}...`));
  console.log(`[Generate Image] Prompt (first 300 chars):`, prompt.slice(0, 300));

  // Deduct credits before calling external API (auto-refund on failure)
    {
    const response = await fetch(`${KIE_BASE_URL}/jobs/createTask`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(requestBody),
    });

    const data = await response.json();
    console.log(`[Generate Image] Kie createTask response:`, JSON.stringify(data));

    if (data.code !== 200) {
      console.error(`[Generate Image] Kie error:`, data);
      throw new ApiError(data.msg || "Failed to create image task", 400);
    }

    return NextResponse.json({ taskId: data.data.taskId, provider: "kie" });
  }
}

export const POST = protectedApi(handler, "imageGeneration", "image");
