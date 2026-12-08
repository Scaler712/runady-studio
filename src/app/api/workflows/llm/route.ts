import { NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';
import OpenAI from 'openai';
import { protectedApi, ApiError } from '@/lib/api-utils';
import { AuthenticatedRequest } from '@/lib/api-auth';
import { checkFeatureAccess } from '@/lib/feature-gate';
import { getWorkspaceApiKeys, requireApiKey } from '@/lib/api-keys';
import { getSkillById } from '@/lib/workflows/skills';
import { ALLOWED_ANTHROPIC_MODELS, ALLOWED_OPENAI_MODELS } from '@/lib/workflows/llm-allowlist';

// Opus 4.6 or GPT-4o vision on long prompts can take 60–90s.
export const maxDuration = 120;

interface LlmRequest {
  prompt: string;
  systemPrompt?: string;
  model?: string;
  provider?: string;
  imageUrls?: string[]; // Vision: image URLs to include in the message
  /** Optional skill id — when set, replaces systemPrompt with the skill's body */
  skillId?: string;
}

async function handlePost(request: AuthenticatedRequest) {
  // Feature gate: workflows
  const access = await checkFeatureAccess(request.supabase, request.workspaceId, 'workflows');
  if (!access.allowed) {
    return NextResponse.json({ error: access.upgradeMessage }, { status: 403 });
  }

  const body: LlmRequest = await request.json();

  if (!body.prompt) {
    throw new ApiError('prompt is required', 400);
  }

  // Limit prompt length to prevent cost abuse
  if (body.prompt.length > 50000) {
    throw new ApiError('Prompt too long (max 50,000 characters)', 400);
  }

  // If skillId is set, the skill's system prompt leads. The node's own system
  // prompt (which also carries connected node data, e.g. a brand brief) is
  // appended so it still reaches the model.
  let effectiveSystemPrompt = body.systemPrompt;
  if (body.skillId) {
    const skill = getSkillById(body.skillId);
    if (skill) {
      effectiveSystemPrompt = body.systemPrompt?.trim()
        ? `${skill.systemPrompt}\n\n--- Node instructions and connected data ---\n${body.systemPrompt}`
        : skill.systemPrompt;
    }
    // Unknown skillId silently falls back to body.systemPrompt (never fail generation)
  }

  const provider = body.provider || 'anthropic';
  const imageUrls = (body.imageUrls || []).filter(Boolean).slice(0, 4); // Max 4 images
  const hasImages = imageUrls.length > 0;

  // BYOK: Get user's stored API keys
  const userKeys = await getWorkspaceApiKeys(request.workspaceId);

  if (provider === 'anthropic') {
    const anthropicKeyResult = requireApiKey(userKeys, 'anthropic', 'Anthropic');
    if (!anthropicKeyResult.valid) {
      throw new ApiError(anthropicKeyResult.error, 400);
    }

    const model = body.model || 'claude-sonnet-4-20250514';
    if (!ALLOWED_ANTHROPIC_MODELS.includes(model)) {
      throw new ApiError(`Model not allowed: ${model}`, 400);
    }

    const anthropic = new Anthropic({ apiKey: anthropicKeyResult.key });

    // Deduct credits with automatic refund on failure
    {
      // Build content array — text + optional images (Anthropic vision format)
      const content: Anthropic.ContentBlockParam[] = [];
      if (hasImages) {
        for (const url of imageUrls) {
          content.push({
            type: 'image',
            source: { type: 'url', url },
          });
        }
      }
      content.push({ type: 'text', text: body.prompt });

      const message = await anthropic.messages.create({
        model,
        max_tokens: 2048,
        system: effectiveSystemPrompt || 'You are a helpful assistant.',
        messages: [{ role: 'user', content }],
      });

      const text =
        message.content[0].type === 'text' ? message.content[0].text : '';

      return NextResponse.json({ text });
    }
  }

  if (provider === 'openai') {
    const openaiKeyResult = requireApiKey(userKeys, 'openai', 'OpenAI');
    if (!openaiKeyResult.valid) {
      throw new ApiError(openaiKeyResult.error, 400);
    }

    // Force gpt-4o for vision requests (gpt-4o-mini has limited vision)
    const model = hasImages ? 'gpt-4o' : (body.model || 'gpt-4o-mini');
    if (!ALLOWED_OPENAI_MODELS.includes(model)) {
      throw new ApiError(`Model not allowed: ${model}`, 400);
    }

    const openai = new OpenAI({ apiKey: openaiKeyResult.key });

    {
      // Build content array — text + optional images (OpenAI vision format)
      const userContent: OpenAI.ChatCompletionContentPart[] = [];
      if (hasImages) {
        for (const url of imageUrls) {
          userContent.push({
            type: 'image_url',
            image_url: { url, detail: 'high' },
          });
        }
      }
      userContent.push({ type: 'text', text: body.prompt });

      const completion = await openai.chat.completions.create({
        model,
        max_tokens: 2048,
        messages: [
          { role: 'system', content: effectiveSystemPrompt || 'You are a helpful assistant.' },
          { role: 'user', content: hasImages ? userContent : body.prompt },
        ],
      });

      const text = completion.choices[0]?.message?.content || '';

      return NextResponse.json({ text });
    }
  }

  throw new ApiError(`Unsupported provider: ${provider}. Use 'anthropic' or 'openai'.`, 400);
}

export const POST = protectedApi(handlePost, 'default');
