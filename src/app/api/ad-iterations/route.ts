import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { protectedApi, validateBody, ApiError } from "@/lib/api-utils";
import {
  generateIterationsSchema,
  updateIterationPerformanceSchema,
  iterationsQuerySchema,
} from "@/lib/validations";
import { AuthenticatedRequest } from "@/lib/api-auth";
import {
  getUserWinningAds,
  getAdIterations,
  createAdIteration,
  updateUserWinningAd,
  AdIteration,
} from "@/lib/supabase/skills-system";
import { createClient } from "@/lib/supabase/server";
import { getUserApiKeysFromDB, requireApiKey } from "@/lib/api-keys";

/**
 * GET /api/ad-iterations
 * List iterations for a parent ad
 * Query params: ?parent_ad_id=xxx&type=hook
 */
async function handleGet(request: AuthenticatedRequest) {
  const url = new URL(request.url);
  const params = Object.fromEntries(url.searchParams.entries());

  const parsed = iterationsQuerySchema.safeParse(params);
  if (!parsed.success) {
    throw new ApiError("parent_ad_id is required", 400);
  }

  const { parent_ad_id, type } = parsed.data;

  // Verify the parent ad belongs to the user
  const userAds = await getUserWinningAds(request.workspaceId);
  const parentAd = userAds.find(ad => ad.id === parent_ad_id);

  if (!parentAd) {
    throw new ApiError("Parent ad not found or access denied", 404);
  }

  let iterations = await getAdIterations(parent_ad_id);

  // Filter by type if specified
  if (type) {
    iterations = iterations.filter(iter => iter.iteration_type === type);
  }

  // Calculate analysis
  const byType = {
    hook: iterations.filter(i => i.iteration_type === 'hook').length,
    visual: iterations.filter(i => i.iteration_type === 'visual').length,
    format: iterations.filter(i => i.iteration_type === 'format').length,
    angle: iterations.filter(i => i.iteration_type === 'angle').length,
  };

  // Find best performer (highest performance_vs_parent)
  let bestPerformer: { id: string; performanceVsParent: number } | null = null;
  let totalPerformanceChange = 0;
  let countWithPerformance = 0;

  for (const iter of iterations) {
    if (iter.performance_vs_parent !== null) {
      countWithPerformance++;
      totalPerformanceChange += iter.performance_vs_parent;

      if (bestPerformer === null || iter.performance_vs_parent > bestPerformer.performanceVsParent) {
        bestPerformer = {
          id: iter.id,
          performanceVsParent: iter.performance_vs_parent,
        };
      }
    }
  }

  const avgPerformanceChange = countWithPerformance > 0
    ? totalPerformanceChange / countWithPerformance
    : 0;

  return NextResponse.json({
    iterations,
    analysis: {
      totalIterations: iterations.length,
      byType,
      bestPerformer,
      avgPerformanceChange,
    },
  });
}

/**
 * POST /api/ad-iterations
 * Generate new iterations using AI
 */
async function handlePost(request: AuthenticatedRequest) {
  const body = await validateBody(request, generateIterationsSchema);

  // Verify the parent ad belongs to the user
  const userAds = await getUserWinningAds(request.workspaceId);
  const parentAd = userAds.find(ad => ad.id === body.parentAdId);

  if (!parentAd) {
    throw new ApiError("Parent ad not found or access denied", 404);
  }

  // BYOK: Get Anthropic key from user's stored keys
  const userKeys = await getUserApiKeysFromDB(request.userId);
  const anthropicKeyResult = requireApiKey(userKeys, 'anthropic', 'Anthropic');
  if (!anthropicKeyResult.valid) {
    throw new ApiError(anthropicKeyResult.error, 400);
  }
    {
    const anthropic = new Anthropic({
      apiKey: anthropicKeyResult.key,
    });

    const iterationTypeDescriptions = {
      hook: "opening hooks/attention grabbers",
      visual: "visual styles, settings, and aesthetics",
      format: "video format and structure (pacing, length, style)",
      angle: "marketing angle and messaging approach",
    };

    const systemPrompt = `You are an expert performance marketer specializing in ad creative iteration and A/B testing.
Your task is to generate ${body.count} variations of ${iterationTypeDescriptions[body.iterationType]} for an ad.

The parent ad uses:
- Hook: ${parentAd.hook_used || 'Not specified'}
- Angle: ${parentAd.angle_used || 'Not specified'}
- Visual Style: ${parentAd.visual_style || 'Not specified'}

Product Context:
- Name: ${body.context.product.name}
- Description: ${body.context.product.description}

Audience Context:
- Description: ${body.context.audience.description}
- Temperature: ${body.context.audience.temperature} (${
    body.context.audience.temperature === 'cold' ? 'unaware of problem/solution' :
    body.context.audience.temperature === 'warm' ? 'aware of problem, considering solutions' :
    'ready to buy, comparing options'
  })

Industry: ${body.context.industry}

${body.constraints?.keepElements?.length ? `Elements to KEEP: ${body.constraints.keepElements.join(', ')}` : ''}
${body.constraints?.avoidElements?.length ? `Elements to AVOID: ${body.constraints.avoidElements.join(', ')}` : ''}

Generate variations that:
1. Test a specific hypothesis about what might improve performance
2. Are meaningfully different from the parent while maintaining brand consistency
3. Are appropriate for the audience temperature
4. Include clear rationale for why this variation might outperform`;

    const userPrompt = `Generate ${body.count} ${body.iterationType} iterations for testing.

For each iteration, provide:
1. The specific variation content (hook text, visual description, format change, or angle shift)
2. A clear hypothesis/rationale for why this might perform better
3. Expected impact on key metrics
4. Testing notes and what to watch for

Respond in JSON format:
{
  "iterations": [
    {
      "type": "${body.iterationType}",
      "content": {
        ${body.iterationType === 'hook' ? '"hookText": "The new hook text", "script": "Optional full script if hook changes context"' : ''}
        ${body.iterationType === 'visual' ? '"visualPrompt": "Detailed visual description for generation"' : ''}
        ${body.iterationType === 'format' ? '"formatDescription": "Description of format changes", "pacing": "fast/medium/slow", "duration": "suggested duration"' : ''}
        ${body.iterationType === 'angle' ? '"angleDescription": "The new marketing angle", "keyMessage": "Core message", "script": "Updated script for new angle"' : ''}
      },
      "rationale": "Why this variation might outperform",
      "expectedImpact": "Expected effect on CTR/CVR/ROAS",
      "testingNotes": "What to monitor during the test"
    }
  ],
  "testingPlan": {
    "nextStep": "Recommended next action",
    "priority": "high/medium/low",
    "expectedDuration": "How long to run the test"
  }
}`;

    const message = await anthropic.messages.create({
      model: "claude-sonnet-4-20250514",
      max_tokens: 4000,
      system: systemPrompt,
      messages: [{ role: "user", content: userPrompt }],
    });

    const content = message.content[0];
    if (content.type !== "text") {
      throw new ApiError("Unexpected response type from AI", 500);
    }

    // Parse the JSON response
    let result;
    try {
      // Extract JSON from potential markdown code blocks
      const jsonMatch = content.text.match(/```(?:json)?\s*([\s\S]*?)```/);
      const jsonStr = jsonMatch ? jsonMatch[1] : content.text;
      result = JSON.parse(jsonStr.trim());
    } catch {
      throw new ApiError("Failed to parse AI response", 500);
    }

    // Store iterations in database (one db record per generated iteration)
    const storedIterations: AdIteration[] = [];
    for (let i = 0; i < result.iterations.length; i++) {
      const stored = await createAdIteration({
        user_id: request.userId,
        workspace_id: request.workspaceId,
        parent_ad_id: body.parentAdId,
        iteration_type: body.iterationType,
        generation_id: null,
        performance_vs_parent: null,
      });
      storedIterations.push(stored);
    }

    return NextResponse.json({
      iterations: result.iterations.map((iter: Record<string, unknown>, idx: number) => ({
        ...iter,
        id: storedIterations[idx]?.id,
      })),
      testingPlan: result.testingPlan,
      storedCount: storedIterations.length,
    }, { status: 201 });
  }
}

/**
 * PATCH /api/ad-iterations
 * Update iteration performance and calculate comparison to parent
 */
async function handlePatch(request: AuthenticatedRequest) {
  const body = await validateBody(request, updateIterationPerformanceSchema);

  // Get the iteration
  const supabase = await createClient();
  const { data: iteration, error: iterError } = await supabase
    .from('ad_iterations')
    .select('*')
    .eq('id', body.iterationId)
    .single();

  if (iterError || !iteration) {
    throw new ApiError("Iteration not found", 404);
  }

  // Verify ownership
  if (iteration.workspace_id !== request.workspaceId) {
    throw new ApiError("Access denied", 403);
  }

  // Get parent ad to compare performance
  const userAds = await getUserWinningAds(request.workspaceId);
  const parentAd = userAds.find(ad => ad.id === iteration.parent_ad_id);

  if (!parentAd) {
    throw new ApiError("Parent ad not found", 404);
  }

  // Calculate performance metrics
  const parentRoas = parentAd.spend && parentAd.spend > 0
    ? (parentAd.revenue || 0) / parentAd.spend
    : 0;

  const iterationRoas = body.metrics.spend && body.metrics.spend > 0
    ? (body.metrics.revenue || 0) / body.metrics.spend
    : 0;

  // Calculate performance vs parent as percentage change
  let performanceVsParent: number;
  if (parentRoas === 0) {
    performanceVsParent = iterationRoas > 0 ? 100 : 0;
  } else {
    performanceVsParent = ((iterationRoas - parentRoas) / parentRoas) * 100;
  }

  // Update the iteration with performance data
  const { data: updatedIteration, error: updateError } = await supabase
    .from('ad_iterations')
    .update({
      generation_id: body.generationId || iteration.generation_id,
      performance_vs_parent: performanceVsParent,
    })
    .eq('id', body.iterationId)
    .select()
    .single();

  if (updateError) {
    throw new ApiError("Failed to update iteration", 500);
  }

  // Determine if this is a new winner
  const isNewWinner = performanceVsParent > 0 && iterationRoas > (parentAd.roas || 0);

  // Generate recommendation
  let recommendation: 'scale' | 'test_more' | 'pause';
  if (performanceVsParent >= 20) {
    recommendation = 'scale';
  } else if (performanceVsParent >= -10) {
    recommendation = 'test_more';
  } else {
    recommendation = 'pause';
  }

  // If this is a new winner, optionally create a new winning ad entry
  if (isNewWinner && body.generationId) {
    // Mark the parent with updated metrics for reference
    await updateUserWinningAd(parentAd.id, {
      notes: `${parentAd.notes || ''}\n[Iteration ${body.iterationId} outperformed by ${performanceVsParent.toFixed(1)}%]`.trim(),
    });
  }

  return NextResponse.json({
    iteration: updatedIteration,
    performanceVsParent: Math.round(performanceVsParent * 10) / 10,
    isNewWinner,
    recommendation,
    comparison: {
      parent: {
        roas: parentRoas,
        spend: parentAd.spend,
        revenue: parentAd.revenue,
      },
      iteration: {
        roas: iterationRoas,
        spend: body.metrics.spend,
        revenue: body.metrics.revenue,
      },
    },
  });
}

export const GET = protectedApi(handleGet, "default");
export const POST = protectedApi(handlePost, "aiGeneration");
export const PATCH = protectedApi(handlePatch, "default");
