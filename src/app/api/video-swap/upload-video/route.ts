import { NextResponse } from "next/server";
import { protectedApi, validateBody, ApiError } from "@/lib/api-utils";
import { AuthenticatedRequest } from "@/lib/api-auth";
import { getUserApiKeysFromDB, requireApiKey } from "@/lib/api-keys";
import { z } from "zod";

export const maxDuration = 120;

const uploadSchema = z.object({
  videoUrl: z.string().url(),
});

/**
 * Fetch an IG video server-side and upload it to fal.ai storage.
 * Returns the fal.ai storage URL for use with Kling V3 motion control.
 */
async function handler(request: AuthenticatedRequest) {
  const body = await validateBody(request, uploadSchema);
  const { videoUrl } = body;

  // Get user's FAL API key
  const userKeys = await getUserApiKeysFromDB(request.userId);
  const falResult = requireApiKey(userKeys, "fal", "FAL.ai");

  if (!falResult.valid) {
    throw new ApiError(falResult.error, 400);
  }

  // Fetch the video from IG (server-side to bypass CORS)
  console.log(`[VideoSwap Upload] Fetching video: ${videoUrl.substring(0, 80)}...`);
  const videoResponse = await fetch(videoUrl, {
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      Accept: "video/*,*/*;q=0.8",
      Referer: "https://www.instagram.com/",
    },
  });

  if (!videoResponse.ok) {
    console.error(`[VideoSwap Upload] IG video fetch failed: ${videoResponse.status}`);
    throw new ApiError(
      `Failed to fetch video (${videoResponse.status}). The URL may have expired — try re-scraping.`,
      502
    );
  }

  const contentType = videoResponse.headers.get("content-type") || "video/mp4";
  if (contentType.includes("text/html")) {
    throw new ApiError("URL returned HTML — it may have expired. Try re-scraping.", 502);
  }

  const fileBuffer = await videoResponse.arrayBuffer();
  const fileSizeMB = fileBuffer.byteLength / (1024 * 1024);
  console.log(`[VideoSwap Upload] File fetched: ${fileSizeMB.toFixed(1)}MB, type: ${contentType}`);

  // Determine file extension and upload content type
  const isImage = contentType.includes("image");
  const ext = isImage ? (contentType.includes("png") ? "png" : "jpg") : "mp4";
  const uploadContentType = isImage ? contentType : (contentType.includes("video") ? contentType : "video/mp4");

  // Get presigned URL from FAL storage
  const initiateResponse = await fetch("https://rest.alpha.fal.ai/storage/upload/initiate", {
    method: "POST",
    headers: {
      Authorization: `Key ${falResult.key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      file_name: `video-swap-${Date.now()}.${ext}`,
      content_type: uploadContentType,
    }),
  });

  if (!initiateResponse.ok) {
    const errorText = await initiateResponse.text();
    console.error("[VideoSwap Upload] FAL initiate error:", initiateResponse.status, errorText);
    throw new ApiError(`Upload initiate failed: ${initiateResponse.status}`, initiateResponse.status);
  }

  const { upload_url, file_url } = await initiateResponse.json();

  // Upload file to presigned URL
  const uploadResponse = await fetch(upload_url, {
    method: "PUT",
    headers: {
      "Content-Type": uploadContentType,
    },
    body: fileBuffer,
  });

  if (!uploadResponse.ok) {
    const errorText = await uploadResponse.text();
    console.error("[VideoSwap Upload] FAL upload error:", uploadResponse.status, errorText);
    throw new ApiError(`Upload failed: ${uploadResponse.status}`, uploadResponse.status);
  }

  console.log(`[VideoSwap Upload] File uploaded to fal: ${file_url}`);

  return NextResponse.json({ url: file_url });
}

export const POST = protectedApi(handler, "default");
