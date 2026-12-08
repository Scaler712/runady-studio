import { NextResponse } from "next/server";
import { protectedApi, validateBody, ApiError } from "@/lib/api-utils";
import { bulkGenerateSchema } from "@/lib/validations";
import { AuthenticatedRequest } from "@/lib/api-auth";
import { getUserApiKeysFromDB, requireApiKey } from "@/lib/api-keys";

const KIE_BASE_URL = "https://api.kie.ai/api/v1";

interface BulkGenerationResult {
  index: number;
  taskId?: string;
  status: "queued" | "failed";
  error?: string;
  prompt: string;
}

async function handlePost(request: AuthenticatedRequest) {
  const body = await validateBody(request, bulkGenerateSchema);
  const { items, type, defaultModel, defaultAspectRatio, defaultDuration, referenceImage } = body;

  // Get user's KIE API key via BYOK
  const userKeys = await getUserApiKeysFromDB(request.userId);
  const kieResult = requireApiKey(userKeys, "kie", "Kie.ai");

  if (!kieResult.valid) {
    throw new ApiError(kieResult.error, 400);
  }

  const KIE_API_KEY = kieResult.key;

  {
    const results: BulkGenerationResult[] = [];

    // Process items with rate limiting (max 5 concurrent)
    const batchSize = 5;
    for (let i = 0; i < items.length; i += batchSize) {
      const batch = items.slice(i, i + batchSize);

      const batchPromises = batch.map(async (item, batchIndex) => {
        const index = i + batchIndex;

        try {
          let model: string;
          let inputPayload: Record<string, unknown>;

          if (type === "image") {
            model = item.model || defaultModel || "nai-v3-banana-pro";
            inputPayload = {
              prompt: item.prompt,
              aspect_ratio: item.aspectRatio || defaultAspectRatio || "9:16",
              negative_prompt: "blur, distort, low quality, watermark, text",
            };

            // Add reference image if provided (for style transfer/guidance)
            if (referenceImage) {
              inputPayload.image = referenceImage;
              inputPayload.filesUrl = [referenceImage];
            }
          } else {
            model = item.model || defaultModel || "kling-2.6/text-to-video";
            inputPayload = {
              prompt: item.prompt,
              aspect_ratio: item.aspectRatio || defaultAspectRatio || "9:16",
              duration: String(item.duration || defaultDuration || 5),
              negative_prompt: "blur, distort, low quality, watermark",
              cfg_scale: 0.5,
            };
          }

          const response = await fetch(`${KIE_BASE_URL}/jobs/createTask`, {
            method: "POST",
            headers: {
              Authorization: `Bearer ${KIE_API_KEY}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ model, input: inputPayload }),
          });

          const data = await response.json();

          if (data.code === 200 && data.data?.taskId) {
            return {
              index,
              taskId: data.data.taskId,
              status: "queued" as const,
              prompt: item.prompt,
            };
          } else {
            return {
              index,
              status: "failed" as const,
              error: data.msg || "Failed to create task",
              prompt: item.prompt,
            };
          }
        } catch (err) {
          return {
            index,
            status: "failed" as const,
            error: err instanceof Error ? err.message : "Unknown error",
            prompt: item.prompt,
          };
        }
      });

      const batchResults = await Promise.all(batchPromises);
      results.push(...batchResults);

      // Small delay between batches to avoid rate limits
      if (i + batchSize < items.length) {
        await new Promise((resolve) => setTimeout(resolve, 500));
      }
    }

    const successful = results.filter((r) => r.status === "queued");
    const failed = results.filter((r) => r.status === "failed");

    return NextResponse.json({
      total: items.length,
      queued: successful.length,
      failed: failed.length,
      results,
      message: `Successfully queued ${successful.length}/${items.length} ${type}s`,
    });
  }
}

async function handleGet(request: AuthenticatedRequest) {
  const { searchParams } = new URL(request.url);
  const taskIds = searchParams.get("taskIds")?.split(",") || [];

  if (taskIds.length === 0) {
    throw new ApiError("No task IDs provided", 400);
  }

  // Get user's KIE API key via BYOK
  const userKeys = await getUserApiKeysFromDB(request.userId);
  const kieResult = requireApiKey(userKeys, "kie", "Kie.ai");

  if (!kieResult.valid) {
    throw new ApiError(kieResult.error, 400);
  }

  const KIE_API_KEY = kieResult.key;

  const statusPromises = taskIds.map(async (taskId) => {
    try {
      const response = await fetch(`${KIE_BASE_URL}/jobs/recordInfo?taskId=${taskId}`, {
        headers: { Authorization: `Bearer ${KIE_API_KEY}` },
      });
      const data = await response.json();

      if (data.code === 200 && data.data) {
        let outputUrl = null;
        if (data.data.state === "success" && data.data.resultJson) {
          try {
            const result = JSON.parse(data.data.resultJson);
            outputUrl = result.resultUrls?.[0] || result.resultObject?.resultUrls?.[0];
          } catch {
            // Ignore parse errors
          }
        }

        return {
          taskId,
          status: data.data.state,
          outputUrl,
          error: data.data.failMsg,
        };
      }

      return { taskId, status: "unknown", error: data.msg };
    } catch {
      return { taskId, status: "error", error: "Failed to fetch status" };
    }
  });

  const statuses = await Promise.all(statusPromises);

  const completed = statuses.filter((s) => s.status === "success");
  const pending = statuses.filter((s) => s.status === "waiting");
  const failed = statuses.filter((s) => s.status === "fail" || s.status === "error");

  return NextResponse.json({
    total: statuses.length,
    completed: completed.length,
    pending: pending.length,
    failed: failed.length,
    statuses,
  });
}

export const POST = protectedApi(handlePost, "videoGeneration", "video");
export const GET = protectedApi(handleGet, "default");
