import { NextResponse } from "next/server";
import { protectedApi } from '@/lib/api-utils';
import type { AuthenticatedRequest } from '@/lib/api-utils';
import { getUserApiKeysFromDB, requireApiKey } from '@/lib/api-keys';

const KIE_BASE_URL = "https://api.kie.ai/api/v1";

export const GET = protectedApi(async (request: AuthenticatedRequest) => {
  const { searchParams } = new URL(request.url);
  const taskId = searchParams.get("taskId");

  if (!taskId) {
    return NextResponse.json({ error: "taskId is required" }, { status: 400 });
  }

  const userKeys = await getUserApiKeysFromDB(request.userId);
  const kieResult = requireApiKey(userKeys, 'kie', 'KIE.ai');
  if (!kieResult.valid) {
    return NextResponse.json({ error: kieResult.error }, { status: 400 });
  }

  const apiKey = kieResult.key;

  const response = await fetch(`${KIE_BASE_URL}/jobs/recordInfo?taskId=${taskId}`, {
    method: "GET",
    headers: {
      "Authorization": `Bearer ${apiKey}`,
    },
  });

  const data = await response.json();

  if (data.code !== 200) {
    return NextResponse.json({ error: data.msg || "Failed to get status" }, { status: 400 });
  }

  const taskData = data.data;
  let imageUrl: string | null = null;
  let status = taskData.state;

  console.log(`[Image Status] taskId=${taskId} state=${taskData.state}`);

  // Map Kie state values to our normalized statuses
  if (status === "queue" || status === "pending" || status === "waiting") {
    status = "processing";
  } else if (status === "success") {
    status = "completed";
  } else if (status === "fail") {
    status = "failed";
  }

  // Extract image URL on success
  if (taskData.state === "success") {
    if (taskData.resultJson) {
      try {
        const result = typeof taskData.resultJson === "string"
          ? JSON.parse(taskData.resultJson)
          : taskData.resultJson;

        imageUrl = result.resultUrls?.[0]
          || result.result_urls?.[0]
          || result.url
          || result.image_url
          || result.imageUrl
          || null;
      } catch {
        // Failed to parse resultJson
      }
    }

    if (!imageUrl && taskData.response) {
      const resp = typeof taskData.response === "string"
        ? JSON.parse(taskData.response)
        : taskData.response;
      imageUrl = resp.result_urls?.[0] || resp.resultUrls?.[0] || null;
    }

    if (!imageUrl) {
      imageUrl = taskData.resultUrl || taskData.imageUrl || taskData.url || null;
    }

    if (!imageUrl && taskData.output) {
      imageUrl = typeof taskData.output === "string"
        ? taskData.output
        : (taskData.output.url || taskData.output[0] || null);
    }

    if (imageUrl) {
      console.log(`[Image Status] completed: ${imageUrl}`);
    } else {
      console.error(`[Image Status] success but no imageUrl found:`, JSON.stringify(taskData, null, 2));
    }
  }

  if (taskData.state === "fail") {
    console.error(`[Image Status] failed: ${taskData.failMsg || 'unknown'}`);
  }

  return NextResponse.json({
    taskId: taskData.taskId,
    status,
    imageUrl,
    failMsg: taskData.failMsg || taskData.errorMessage,
    costTime: taskData.costTime,
    progress: taskData.progress,
  });
});
