import { NextResponse } from "next/server";
import { protectedApi, validateBody, ApiError } from "@/lib/api-utils";
import { AuthenticatedRequest } from "@/lib/api-auth";
import { getUserApiKeysFromDB, requireApiKey } from "@/lib/api-keys";
import { z } from "zod";

export const maxDuration = 300; // 5 minutes — synchronous FAL call blocks until done

const omnihumanLipsyncSchema = z.object({
  imageUrl: z.string().url(),
  audioUrl: z.string().url(),
  resolution: z.enum(["720p", "1080p"]).default("1080p"),
  turboMode: z.boolean().optional().default(false),
  duration: z.number().min(1).max(600).optional(),
});

interface FalSyncResponse {
  video: {
    url: string;
    content_type?: string;
    file_name?: string;
    file_size?: number;
  };
  duration?: number;
}

/**
 * Upload a file to FAL's CDN so OmniHuman can reliably access it.
 * FAL's OmniHuman backend can't always reach external URLs (Supabase etc.).
 */
async function uploadToFalCdn(
  sourceUrl: string,
  falKey: string,
): Promise<string> {
  // 1. Download the file from the source URL
  let fileRes: Response;
  try {
    fileRes = await fetch(sourceUrl);
  } catch (err) {
    throw new Error(`Download failed for ${sourceUrl.substring(sourceUrl.lastIndexOf('/') + 1)}: ${err instanceof Error ? err.message : 'network error'}`);
  }
  if (!fileRes.ok) {
    throw new Error(`Download returned ${fileRes.status} for ${sourceUrl.substring(sourceUrl.lastIndexOf('/') + 1)}`);
  }
  const fileBuffer = await fileRes.arrayBuffer();
  const contentType = fileRes.headers.get("content-type") || "application/octet-stream";
  console.log(`[OmniHuman] Downloaded ${sourceUrl.substring(sourceUrl.lastIndexOf('/') + 1)} (${(fileBuffer.byteLength / 1024).toFixed(0)}KB, ${contentType})`);

  // 2. Initiate upload on FAL CDN
  const fileName = sourceUrl.substring(sourceUrl.lastIndexOf('/') + 1);
  const initiateRes = await fetch(
    "https://rest.fal.ai/storage/upload/initiate?storage_type=fal-cdn-v3",
    {
      method: "POST",
      headers: {
        Authorization: `Key ${falKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        content_type: contentType,
        file_name: fileName,
      }),
    },
  );

  if (!initiateRes.ok) {
    const errText = await initiateRes.text();
    throw new Error(`FAL upload initiate failed: ${initiateRes.status} - ${errText}`);
  }

  const { upload_url, file_url } = await initiateRes.json();
  console.log(`[OmniHuman] FAL CDN upload initiated: ${file_url}`);

  // 3. PUT the actual file data to the upload URL
  const putRes = await fetch(upload_url, {
    method: "PUT",
    headers: { "Content-Type": contentType },
    body: fileBuffer,
  });

  if (!putRes.ok) {
    throw new Error(`FAL CDN PUT failed: ${putRes.status}`);
  }

  return file_url;
}

async function handlePost(request: AuthenticatedRequest) {
  const body = await validateBody(request, omnihumanLipsyncSchema);
  const { imageUrl, audioUrl, resolution, turboMode } = body;

  // Get user's FAL API key
  const userKeys = await getUserApiKeysFromDB(request.userId);
  const falResult = requireApiKey(userKeys, "fal", "FAL.ai");

  if (!falResult.valid) {
    throw new ApiError(falResult.error, 400);
  }

  // Pre-upload files to FAL CDN so OmniHuman can reliably access them
  console.log(`[OmniHuman] Pre-uploading files to FAL CDN...`);
  let falImageUrl: string;
  let falAudioUrl: string;

  try {
    [falImageUrl, falAudioUrl] = await Promise.all([
      uploadToFalCdn(imageUrl, falResult.key),
      uploadToFalCdn(audioUrl, falResult.key),
    ]);
    console.log(`[OmniHuman] Files uploaded to FAL CDN:`, {
      image: falImageUrl.substring(0, 60) + "...",
      audio: falAudioUrl.substring(0, 60) + "...",
    });
  } catch (err) {
    console.error("[OmniHuman] FAL CDN upload failed:", err);
    throw new ApiError(
      `Failed to prepare files for OmniHuman: ${err instanceof Error ? err.message : "Unknown error"}`,
      500,
    );
  }

  // Deduct credits before API call
const endpoint = "fal-ai/bytedance/omnihuman/v1.5";

  const requestBody: Record<string, unknown> = {
    image_url: falImageUrl,
    audio_url: falAudioUrl,
    resolution,
  };

  if (turboMode) {
    requestBody.turbo_mode = true;
  }

  // Use synchronous endpoint (fal.run) — blocks until processing completes.
  // Retry on transient 5xx errors (FAL's OmniHuman infra can be flaky).
  const maxRetries = 3;
  const retryDelayMs = 5_000;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    console.log(`[OmniHuman] Attempt ${attempt}/${maxRetries} — submitting to FAL sync endpoint: ${endpoint}`, {
      resolution,
      turboMode,
    });

    let submitResponse: Response;
    try {
      submitResponse = await fetch(`https://fal.run/${endpoint}`, {
        method: "POST",
        headers: {
          Authorization: `Key ${falResult.key}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(requestBody),
      });
    } catch (networkErr) {
      console.warn(`[OmniHuman] Network error on attempt ${attempt}:`, networkErr);
      if (attempt < maxRetries) {
        await new Promise((r) => setTimeout(r, retryDelayMs * attempt));
        continue;
      }
throw new ApiError(
        `OmniHuman network error after ${maxRetries} attempts: ${networkErr instanceof Error ? networkErr.message : "unknown"}`,
        502,
      );
    }

    if (!submitResponse.ok) {
      const errorText = await submitResponse.text();

      // Retry on transient 5xx errors
      if (submitResponse.status >= 500 && attempt < maxRetries) {
        console.warn(`[OmniHuman] Transient ${submitResponse.status} on attempt ${attempt}, retrying in ${retryDelayMs * attempt}ms...`);
        await new Promise((r) => setTimeout(r, retryDelayMs * attempt));
        continue;
      }

      console.error("[OmniHuman] FAL sync error:", errorText);

      // Parse FAL error for meaningful message
      try {
        const errData = JSON.parse(errorText);
        if (errData.detail?.[0]?.msg) {
          const inputUrl = errData.detail[0].input || "";
          const field = errData.detail[0].loc?.join(".") || "";
          const msg = errData.detail[0].msg;
          const fullMsg = inputUrl
            ? `${msg} (field: ${field}, file: ${inputUrl.substring(inputUrl.lastIndexOf("/") + 1)})`
            : msg;
throw new ApiError(fullMsg, submitResponse.status);
        }
      } catch (e) {
        if (e instanceof ApiError) throw e;
      }
throw new ApiError(`OmniHuman error: ${submitResponse.status} - ${errorText}`, submitResponse.status);
    }

    const resultData: FalSyncResponse = await submitResponse.json();
    console.log(`[OmniHuman] Sync result received. Video URL: ${resultData.video?.url?.substring(0, 80) || "MISSING"}`);

    if (!resultData.video?.url) {
throw new ApiError("OmniHuman completed but returned no video URL", 500);
    }

    return NextResponse.json({
      success: true,
      status: "completed",
      url: resultData.video.url,
      contentType: resultData.video.content_type,
      duration: resultData.duration,
    });
  }

  // Should never reach here, but TypeScript needs it
throw new ApiError("OmniHuman failed after all retry attempts", 502);
}

export const POST = protectedApi(handlePost, "videoGeneration", "video");
