import { NextResponse } from "next/server";
import { protectedApi, validateBody, ApiError } from "@/lib/api-utils";
import { AuthenticatedRequest } from "@/lib/api-auth";
import { getUserApiKeysFromDB, requireApiKey } from "@/lib/api-keys";
import { z } from "zod";

const KIE_BASE_URL = "https://api.kie.ai/api/v1";

// Support both imageUrl (preferred) and imageBase64 (legacy)
const imageToVideoSchema = z.object({
  imageUrl: z.string().url().optional(),
  imageBase64: z.string().min(1).optional(),
  prompt: z.string().max(2500).optional().default(''),
  duration: z.union([z.number(), z.string()]).optional().default(5),
  aspectRatio: z.string().optional().default('9:16'),
  model: z.string().optional().default('kling-2.6'),
  sound: z.boolean().optional().default(false),
}).refine((data) => data.imageUrl || data.imageBase64, {
  message: "Either imageUrl or imageBase64 is required",
});

// Map our model IDs to Kie.ai model names
const MODEL_MAP: Record<string, string> = {
  'kling-2.6': 'kling-2.6/image-to-video',
  'kling-1.6-pro': 'kling-1.6-pro/image-to-video',
  'wan-i2v': 'wan-2.1/image-to-video',
  'runway-gen3': 'runway-gen3/image-to-video',
};

async function handlePost(request: AuthenticatedRequest) {
  console.log('image-to-video: Starting request for user', request.userId);
  const body = await validateBody(request, imageToVideoSchema);
  console.log('image-to-video: Body validated');
  const { imageUrl, imageBase64, prompt, duration, model, sound } = body;

  // Get user's Kie.ai API key
  const userKeys = await getUserApiKeysFromDB(request.userId);
  const kieResult = requireApiKey(userKeys, "kie", "Kie.ai");

  if (!kieResult.valid) {
    throw new ApiError(kieResult.error, 400);
  }

  // Get the proper model name
  const modelName = MODEL_MAP[model] || MODEL_MAP['kling-2.6'];

  // Build the request based on new Kie.ai API format
  // New API uses image_urls (array of URLs) instead of base64
  let imageUrls: string[] = [];

  if (imageUrl) {
    // Direct URL provided - use it
    imageUrls = [imageUrl];
  } else if (imageBase64) {
    // Legacy base64 - we need to upload it first or use a different approach
    // For now, throw an error explaining the change
    throw new ApiError(
      "Please provide an imageUrl instead of imageBase64. The Kie.ai API now requires image URLs.",
      400
    );
  }

  const input: Record<string, unknown> = {
    prompt: prompt || 'Natural subtle motion, breathing life into the image',
    image_urls: imageUrls,
    duration: String(duration),
    sound: sound,
  };

  const requestBody = {
    model: modelName,
    input,
  };

    console.log('image-to-video: Sending request to Kie.ai', { model: modelName, imageUrlCount: imageUrls.length });

    const response = await fetch(`${KIE_BASE_URL}/jobs/createTask`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${kieResult.key}`,
      },
      body: JSON.stringify(requestBody),
    });

    const data = await response.json();
    console.log('image-to-video: Kie.ai response', data);

    if (data.code !== 200) {
      throw new ApiError(data.msg || "Failed to create image-to-video task", 400);
    }

    return NextResponse.json({
      taskId: data.data.taskId,
      model: modelName,
    });
}

async function handleGet(request: AuthenticatedRequest) {
  const { searchParams } = new URL(request.url);
  const taskId = searchParams.get("taskId");

  if (!taskId) {
    throw new ApiError("Task ID required", 400);
  }

  // Get user's Kie.ai API key
  const userKeys = await getUserApiKeysFromDB(request.userId);
  const kieResult = requireApiKey(userKeys, "kie", "Kie.ai");

  if (!kieResult.valid) {
    throw new ApiError(kieResult.error, 400);
  }

  console.log('image-to-video: Checking status for task', taskId);

  const response = await fetch(`${KIE_BASE_URL}/jobs/recordInfo?taskId=${taskId}`, {
    headers: { Authorization: `Bearer ${kieResult.key}` },
  });

  const data = await response.json();
  console.log('image-to-video: Status response', JSON.stringify(data, null, 2));

  if (data.code !== 200) {
    throw new ApiError(data.msg || "Failed to get task status", 400);
  }

  const taskData = data.data;
  let videoUrl = null;

  console.log('image-to-video: Task state:', taskData.state, 'failMsg:', taskData.failMsg);

  if (taskData.state === "success" && taskData.resultJson) {
    try {
      const result = JSON.parse(taskData.resultJson);
      console.log('image-to-video: Result JSON parsed', result);
      videoUrl = result.resultUrls?.[0] || result.resultObject?.resultUrls?.[0];
    } catch (e) {
      console.log('image-to-video: Failed to parse resultJson', e);
    }
  }

  return NextResponse.json({
    taskId,
    status: taskData.state,
    videoUrl,
    error: taskData.failMsg,
  });
}

export const POST = protectedApi(handlePost, "videoGeneration", "video");
export const GET = protectedApi(handleGet, "default");
