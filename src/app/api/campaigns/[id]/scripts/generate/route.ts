import { NextResponse } from 'next/server';
import { z } from 'zod';
import { protectedApi, validateBody, ApiError } from '@/lib/api-utils';
import type { AuthenticatedRequest } from '@/lib/api-auth';
import { getCampaign } from '@/lib/supabase/campaigns';
import { createScriptBatch, updateScriptBatch, incrementBatchCounter } from '@/lib/supabase/script-batches';
import { upsertCampaignDailyStats } from '@/lib/supabase/campaign-manager';
import { generateDiversityMatrix, buildDefaultDiversityConfig, checkDuplication, computeSimilarityHash } from '@/lib/script-diversity';
import type { DiversityConfig, ScriptGenerationSlot } from '@/lib/script-diversity';
import { createClient } from '@supabase/supabase-js';
import Anthropic from '@anthropic-ai/sdk';
import { getUserApiKeysFromDB, requireApiKey } from '@/lib/api-keys';

/**
 * Create a service-role Supabase client for background operations
 * that run outside of request context (no auth cookies available).
 */
function createServiceClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
  );
}

// ============================================================================
// Schema
// ============================================================================

const generateScriptsSchema = z.object({
  count: z.number().int().min(1).max(25).default(10),
  product_name: z.string().min(1).max(200),
  product_description: z.string().min(1).max(2000),
  niche: z.string().max(100).optional(),
  target_audience: z.string().max(500).optional(),
  tone: z.string().max(100).optional(),
  auto_approve_above: z.number().min(1).max(10).optional(),
  diversity_config: z.record(z.string(), z.unknown()).optional(),
});

// ============================================================================
// POST /api/campaigns/[id]/scripts/generate - Bulk generate diverse scripts
// ============================================================================

async function handlePost(
  request: AuthenticatedRequest,
  context?: { params?: Promise<Record<string, string>> }
) {
  const params = await context?.params;
  const campaignId = params?.id;
  if (!campaignId) throw new ApiError('Campaign ID required', 400);

  const campaign = await getCampaign(campaignId, request.supabase);
  if (!campaign || campaign.workspace_id !== request.workspaceId) {
    throw new ApiError('Campaign not found', 404);
  }

  const body = await validateBody(request, generateScriptsSchema);
  const { count, product_name, product_description, niche, target_audience, tone, auto_approve_above } = body;

  // Build diversity config
  const diversityConfig: DiversityConfig = body.diversity_config
    ? (body.diversity_config as unknown as DiversityConfig)
    : buildDefaultDiversityConfig();

  // Create batch record
  const batch = await createScriptBatch({
    user_id: request.userId,
    workspace_id: request.workspaceId,
    campaign_id: campaignId,
    total_requested: count,
    diversity_config: diversityConfig as unknown as Record<string, unknown>,
  }, request.supabase);

  if (!batch) {
    throw new ApiError('Failed to create script batch', 500);
  }

  // Mark batch as generating
  await updateScriptBatch(batch.id, {
    status: 'generating',
    started_at: new Date().toISOString(),
  }, request.supabase);

  // Generate diversity matrix
  const slots = generateDiversityMatrix(diversityConfig, count);

  // BYOK: Get Anthropic key from user's stored keys
  const userKeys = await getUserApiKeysFromDB(request.userId);
  const anthropicKeyResult = requireApiKey(userKeys, 'anthropic', 'Anthropic');
  if (!anthropicKeyResult.valid) {
    throw new ApiError(anthropicKeyResult.error, 400);
  }

  // Generate scripts asynchronously (don't await — return batch ID for polling)
  generateScriptsInBackground(
    batch.id,
    campaignId,
    request.userId,
    request.workspaceId,
    slots,
    anthropicKeyResult.key,
    {
      product_name,
      product_description,
      niche: niche || campaign.niche || 'general',
      target_audience: target_audience || campaign.target_audience || '',
      tone: tone || 'warm',
      auto_approve_above,
    }
  ).catch((err) => {
    console.error(`[BulkGen] Background generation failed for batch ${batch.id}:`, err);
    // Use service client for error handling (outside request context)
    const svc = createServiceClient();
    updateScriptBatch(batch.id, {
      status: 'failed',
      error_message: err instanceof Error ? err.message : 'Unknown error',
      completed_at: new Date().toISOString(),
    }, svc);
  });

  return NextResponse.json({
    batch_id: batch.id,
    status: 'generating',
    total_requested: count,
    message: `Generating ${count} diverse scripts in the background. Poll GET /api/campaigns/${campaignId}/scripts/generate?batch_id=${batch.id} for status.`,
  }, { status: 202 });
}

// ============================================================================
// GET /api/campaigns/[id]/scripts/generate?batch_id=X - Poll batch status
// ============================================================================

async function handleGet(
  request: AuthenticatedRequest,
  context?: { params?: Promise<Record<string, string>> }
) {
  const params = await context?.params;
  const campaignId = params?.id;
  if (!campaignId) throw new ApiError('Campaign ID required', 400);

  const { searchParams } = new URL(request.url);
  const batchId = searchParams.get('batch_id');
  if (!batchId) throw new ApiError('batch_id query parameter required', 400);

  // Fetch batch — scope by workspace to prevent cross-tenant reads on guessed ids
  const { data: batch, error } = await request.supabase
    .from('script_batches')
    .select('*')
    .eq('id', batchId)
    .eq('campaign_id', campaignId)
    .eq('workspace_id', request.workspaceId)
    .single();

  if (error || !batch) {
    throw new ApiError('Batch not found', 404);
  }

  // Fetch scripts in this batch
  const { data: scripts } = await request.supabase
    .from('influencer_scripts')
    .select('id, title, script_type, hook, overall_score, approval_status, created_at')
    .eq('script_batch_id', batchId)
    .order('created_at', { ascending: true });

  return NextResponse.json({
    batch,
    scripts: scripts || [],
  });
}

// ============================================================================
// Background Script Generation
// ============================================================================

async function generateScriptsInBackground(
  batchId: string,
  campaignId: string,
  userId: string,
  workspaceId: string,
  slots: ScriptGenerationSlot[],
  anthropicApiKey: string,
  context: {
    product_name: string;
    product_description: string;
    niche: string;
    target_audience: string;
    tone: string;
    auto_approve_above?: number;
  }
) {
  const anthropic = new Anthropic({
    apiKey: anthropicApiKey,
  });

  // Use service role client for background operations (no request context)
  const supabase = createServiceClient();
  const existingHashes: string[] = [];
  let totalGenerated = 0;
  let totalPassed = 0;
  let totalFailed = 0;
  const today = new Date().toISOString().split('T')[0];

  for (const slot of slots) {
    try {
      const prompt = buildSlotPrompt(slot, context);

      const message = await anthropic.messages.create({
        model: 'claude-sonnet-4-6',
        max_tokens: 1500,
        messages: [{ role: 'user', content: prompt }],
      });

      const responseText = message.content[0].type === 'text' ? message.content[0].text : '';
      const parsed = parseScriptResponse(responseText, slot);

      if (!parsed) {
        totalFailed++;
        await incrementBatchCounter(batchId, 'total_failed_validation', 1, supabase);
        continue;
      }

      // Deduplication check
      const dupResult = checkDuplication(
        `${parsed.hook}\n${parsed.body}\n${parsed.close}`,
        existingHashes,
        0.6
      );

      if (dupResult.isDuplicate) {
        totalFailed++;
        await incrementBatchCounter(batchId, 'total_failed_validation', 1, supabase);
        continue;
      }

      // Add hash for future dedup checks
      existingHashes.push(
        computeSimilarityHash(`${parsed.hook}\n${parsed.body}\n${parsed.close}`)
      );

      // Calculate word count
      const fullText = `${parsed.hook}\n${parsed.body}\n${parsed.close}`;
      const wordCount = fullText.split(/\s+/).filter(Boolean).length;
      const durationSecs = Math.round(wordCount / 2.5);

      // Determine approval status
      const overallScore = parsed.scores
        ? Math.round(
            Object.values(parsed.scores).reduce((sum: number, v: number) => sum + v, 0) /
            Object.values(parsed.scores).length
          )
        : null;

      const approvalStatus =
        context.auto_approve_above && overallScore && overallScore >= context.auto_approve_above
          ? 'approved'
          : 'pending';

      // Insert into influencer_scripts
      const { error: insertError } = await supabase
        .from('influencer_scripts')
        .insert({
          user_id: userId,
          workspace_id: workspaceId,
          campaign_id: campaignId,
          script_batch_id: batchId,
          title: parsed.title,
          script_type: slot.scriptType,
          hook: parsed.hook,
          body: parsed.body,
          close: parsed.close,
          niche: context.niche,
          life_force_appeals: [slot.lifeForceAppeal],
          target_emotion: slot.emotionalAngle,
          word_count: wordCount,
          estimated_duration_seconds: durationSecs,
          status: 'draft',
          approval_status: approvalStatus,
          approved_at: approvalStatus === 'approved' ? new Date().toISOString() : null,
          approved_by: approvalStatus === 'approved' ? 'auto' : null,
          hook_score: parsed.scores?.hook ?? null,
          mental_movie_score: parsed.scores?.mental_movie ?? null,
          reframe_score: parsed.scores?.reframe ?? null,
          emotion_score: parsed.scores?.emotion ?? null,
          voice_match_score: parsed.scores?.voice_match ?? null,
        });

      if (insertError) {
        console.error(`[BulkGen] Failed to insert script for slot ${slot.index}:`, insertError);
        totalFailed++;
        await incrementBatchCounter(batchId, 'total_failed_validation', 1, supabase);
        continue;
      }

      totalGenerated++;
      totalPassed++;
      await incrementBatchCounter(batchId, 'total_generated', 1, supabase);
      await incrementBatchCounter(batchId, 'total_passed', 1, supabase);
    } catch (err) {
      console.error(`[BulkGen] Error generating slot ${slot.index}:`, err);
      totalFailed++;
      await incrementBatchCounter(batchId, 'total_failed_validation', 1, supabase);
    }
  }

  // Mark batch as completed
  await updateScriptBatch(batchId, {
    status: 'completed',
    completed_at: new Date().toISOString(),
  }, supabase);

  // Update campaign daily stats
  await upsertCampaignDailyStats(campaignId, today, {
    scripts_generated: totalGenerated,
    scripts_approved: context.auto_approve_above
      ? totalPassed
      : 0,
  }, supabase);

  console.log(
    `[BulkGen] Batch ${batchId} complete: ${totalGenerated} generated, ${totalPassed} passed, ${totalFailed} failed`
  );
}

// ============================================================================
// Prompt Builder
// ============================================================================

function buildSlotPrompt(
  slot: ScriptGenerationSlot,
  context: {
    product_name: string;
    product_description: string;
    niche: string;
    target_audience: string;
    tone: string;
  }
): string {
  return `You are a world-class UGC ad copywriter. Generate a short-form video script for a social media ad.

PRODUCT: ${context.product_name}
DESCRIPTION: ${context.product_description}
NICHE: ${context.niche}
TARGET AUDIENCE: ${context.target_audience}
TONE: ${context.tone}

SCRIPT REQUIREMENTS:
- Script Type: ${slot.scriptType.replace(/_/g, ' ')}
- Hook Style: ${slot.hookStyle.replace(/_/g, ' ')}
- Life Force Appeal: ${slot.lifeForceAppeal.replace(/_/g, ' ')}
- Emotional Arc: ${slot.emotionalAngle.replace(/_/g, ' ')}
- Tone: ${slot.tone}
- Duration: 30-60 seconds when spoken

OUTPUT FORMAT (respond with ONLY this JSON, no markdown):
{
  "title": "Short descriptive title",
  "hook": "Opening hook (first 3-5 seconds, attention-grabbing)",
  "body": "Main body of the script (15-40 seconds)",
  "close": "Closing with CTA (5-10 seconds)",
  "scores": {
    "hook": <1-10>,
    "mental_movie": <1-10>,
    "reframe": <1-10>,
    "emotion": <1-10>,
    "voice_match": <1-10>
  }
}`;
}

// ============================================================================
// Response Parser
// ============================================================================

function parseScriptResponse(
  text: string,
  slot: ScriptGenerationSlot
): {
  title: string;
  hook: string;
  body: string;
  close: string;
  scores: { hook: number; mental_movie: number; reframe: number; emotion: number; voice_match: number } | null;
} | null {
  try {
    // Try to extract JSON from the response
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return null;

    const parsed = JSON.parse(jsonMatch[0]);

    if (!parsed.title || !parsed.hook || !parsed.body || !parsed.close) {
      return null;
    }

    return {
      title: String(parsed.title).slice(0, 200),
      hook: String(parsed.hook),
      body: String(parsed.body),
      close: String(parsed.close),
      scores: parsed.scores
        ? {
            hook: Math.min(10, Math.max(1, Number(parsed.scores.hook) || 5)),
            mental_movie: Math.min(10, Math.max(1, Number(parsed.scores.mental_movie) || 5)),
            reframe: Math.min(10, Math.max(1, Number(parsed.scores.reframe) || 5)),
            emotion: Math.min(10, Math.max(1, Number(parsed.scores.emotion) || 5)),
            voice_match: Math.min(10, Math.max(1, Number(parsed.scores.voice_match) || 5)),
          }
        : null,
    };
  } catch {
    console.error(`[BulkGen] Failed to parse script response for slot ${slot.index}`);
    return null;
  }
}

// ============================================================================
// Exports
// ============================================================================

export const POST = protectedApi(handlePost, 'aiGeneration');
export const GET = protectedApi(handleGet, 'default');
