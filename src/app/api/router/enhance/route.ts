/**
 * POST /api/router/enhance
 *
 * Takes a user prompt + (optional) skill id + (optional) target model and
 * returns an enhanced prompt via Claude Opus 4.6. The skill's system prompt
 * gets injected; the user's current prompt is the user message.
 *
 * Used by:
 *  - ✨ Enhance button on LLM / Image Gen / Video Gen prompt fields
 *  - Skill dropdown on LLM node (when run, upgrades the prompt at exec time)
 */

import { NextResponse } from 'next/server';
import { getServerAnthropicKey } from '@/lib/api-keys';
import Anthropic from '@anthropic-ai/sdk';
import { z } from 'zod';
import { protectedApi, ApiError } from '@/lib/api-utils';
import type { AuthenticatedRequest } from '@/lib/api-auth';
import { getSkillById, suggestSkillForModel, getAllSkills } from '@/lib/workflows/skills';
import type { Skill } from '@/lib/workflows/skills';

// Opus 4.6 prompt-enhancement on longer briefs can take 30–60s.
// Vercel Hobby caps at 300s. 120s is a comfortable ceiling for prompt work.
export const maxDuration = 120;

const ROUTER_MODEL = 'claude-opus-4-6';          // Opus 4.6 — mandatory per product decision
const ROUTER_MODEL_FALLBACK = 'claude-sonnet-4-6'; // fallback if Opus unavailable
/** Per-model timeout. Must be < maxDuration so Vercel doesn't kill us mid-retry. */
const PER_CALL_TIMEOUT_MS = 45_000;

const bodySchema = z.object({
  prompt: z.string().min(1).max(20_000),
  /** Explicit skill id; if omitted, we suggest one from model + hints */
  skillId: z.string().optional(),
  /** Target model — helps us pick a skill if skillId not given */
  targetModel: z.string().optional(),
  /** Free-form hints about content (e.g., "ugc", "cinematic") */
  contentHints: z.array(z.string()).optional(),
  /** Optional: brief context about upstream inputs (character name, product, etc.) */
  context: z.string().max(4_000).optional(),
});

async function handlePost(request: AuthenticatedRequest) {
  const body = await request.json();
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    throw new ApiError(`Invalid body: ${parsed.error.message}`, 400);
  }
  const { prompt, skillId, targetModel, contentHints, context } = parsed.data;

  // Resolve skill — explicit id wins, else suggest, else error
  let skill: Skill | undefined;
  if (skillId) {
    skill = getSkillById(skillId);
    if (!skill) {
      const available = getAllSkills().map((s) => s.frontmatter.id).join(', ');
      throw new ApiError(`Unknown skillId "${skillId}". Available: ${available}`, 400);
    }
  } else {
    skill = suggestSkillForModel(targetModel, contentHints ?? []);
    if (!skill) {
      // No skill applicable — return prompt unchanged with a note
      return NextResponse.json({
        enhanced: prompt,
        skillApplied: null,
        note: 'No matching skill for this model/context. Prompt returned unchanged.',
      });
    }
  }

  // Server-side Anthropic key (env var set in Vercel)
  const apiKey = await getServerAnthropicKey(request.workspaceId);
  if (!apiKey) {
    throw new ApiError(
      'No Anthropic key. Set ANTHROPIC_API_KEY on the server or add an Anthropic key in Settings > API Keys.',
      503,
    );
  }

  const client = new Anthropic({ apiKey });

  const userMessageParts: string[] = [];
  if (context) {
    userMessageParts.push(`Context:\n${context}\n`);
  }
  userMessageParts.push(`User brief:\n${prompt}`);
  const userMessage = userMessageParts.join('\n');

  /**
   * Each attempt gets its OWN AbortController — otherwise the Opus timeout
   * would also instantly abort the Sonnet fallback, making the retry useless.
   */
  async function callModel(model: string): Promise<string> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), PER_CALL_TIMEOUT_MS);
    try {
      const res = await client.messages.create(
        {
          model,
          max_tokens: 2_000,
          system: skill!.systemPrompt,
          messages: [{ role: 'user', content: userMessage }],
        },
        { signal: controller.signal },
      );
      const first = res.content[0];
      if (!first || first.type !== 'text') {
        throw new Error('Model returned no text content');
      }
      return first.text;
    } finally {
      clearTimeout(timeout);
    }
  }

  function isAbortErr(e: unknown): boolean {
    if (!(e instanceof Error)) return false;
    return e.name === 'APIUserAbortError' || /abort/i.test(e.message);
  }

  let enhanced: string;
  let modelUsed: string;
  try {
    enhanced = await callModel(ROUTER_MODEL);
    modelUsed = ROUTER_MODEL;
  } catch (err) {
    // Fallback chain
    console.warn('[enhance] Opus call failed, falling back to Sonnet:', err);
    try {
      enhanced = await callModel(ROUTER_MODEL_FALLBACK);
      modelUsed = ROUTER_MODEL_FALLBACK;
    } catch (err2) {
      if (isAbortErr(err) && isAbortErr(err2)) {
        throw new ApiError(
          `Enhance timed out after ${PER_CALL_TIMEOUT_MS / 1000}s on both Opus and Sonnet. Try a shorter prompt.`,
          504,
        );
      }
      const msg = err2 instanceof Error ? err2.message : 'Unknown error';
      throw new ApiError(`Enhance failed: ${msg}`, 502);
    }
  }

  return NextResponse.json({
    enhanced: enhanced.trim(),
    skillApplied: skill.frontmatter.id,
    skillName: skill.frontmatter.name,
    modelUsed,
  });
}

export const POST = protectedApi(handlePost, 'default');
