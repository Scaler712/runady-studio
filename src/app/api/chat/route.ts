import { NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';
import OpenAI from 'openai';
import { protectedApi } from '@/lib/api-utils';
import type { AuthenticatedRequest } from '@/lib/api-utils';
import { getUserApiKeysFromDB, requireApiKey } from '@/lib/api-keys';

export const maxDuration = 60;

interface IncomingMessage {
  role: 'user' | 'assistant';
  content: string;
  attachments?: { type: 'image'; url: string }[];
}

interface ChatRequest {
  provider: 'anthropic' | 'openai';
  model: string;
  systemPrompt: string;
  messages: IncomingMessage[];
  deepThink?: boolean;
  webSearch?: boolean;
}

export const POST = protectedApi(async (request: AuthenticatedRequest) => {
  try {
    const body: ChatRequest = await request.json();

    if (!body.messages || body.messages.length === 0) {
      return NextResponse.json(
        { error: 'messages array is required and must not be empty' },
        { status: 400 },
      );
    }

    const provider = body.provider || 'anthropic';
    const userKeys = await getUserApiKeysFromDB(request.userId);

    if (provider === 'anthropic') {
      const anthropicKeyResult = requireApiKey(userKeys, 'anthropic', 'Anthropic');
      if (!anthropicKeyResult.valid) {
        return NextResponse.json({ error: anthropicKeyResult.error }, { status: 400 });
      }
      const anthropic = new Anthropic({ apiKey: anthropicKeyResult.key });

      // Build Anthropic content blocks (text + optional images per message)
      type AnthropicBlock =
        | { type: 'text'; text: string }
        | { type: 'image'; source: { type: 'url'; url: string } };

      const anthMessages = body.messages.map((m) => {
        const hasImages = m.attachments && m.attachments.length > 0;
        if (!hasImages) {
          return { role: m.role, content: m.content };
        }
        const blocks: AnthropicBlock[] = [];
        for (const a of m.attachments || []) {
          blocks.push({ type: 'image', source: { type: 'url', url: a.url } });
        }
        if (m.content) blocks.push({ type: 'text', text: m.content });
        return { role: m.role, content: blocks };
      });

      // Tools (web search)
      const tools: Anthropic.Messages.Tool[] = [];
      if (body.webSearch) {
        // @ts-expect-error — web_search_20250305 is a server-side tool; SDK types may lag.
        tools.push({ type: 'web_search_20250305', name: 'web_search', max_uses: 3 });
      }

      // Extended thinking
      const thinkingParam = body.deepThink
        ? { thinking: { type: 'enabled' as const, budget_tokens: 8000 } }
        : {};

      const createParams = {
        model: body.model || 'claude-sonnet-4-6',
        max_tokens: body.deepThink ? 16000 : 4096,
        system: body.systemPrompt || 'You are a helpful assistant.',
        messages: anthMessages as unknown as Anthropic.Messages.MessageParam[],
        ...(tools.length ? { tools } : {}),
        ...thinkingParam,
      };

      const message = await anthropic.messages.create(
        createParams as unknown as Anthropic.Messages.MessageCreateParamsNonStreaming,
      );

      // Extract text + thinking + search sources
      let text = '';
      let thinking = '';
      const sources: { url: string; title?: string }[] = [];

      for (const block of message.content) {
        const b = block as unknown as Record<string, unknown> & { type: string };
        if (b.type === 'text' && typeof b.text === 'string') {
          text += b.text;
          // Citations on text blocks (web search results)
          const citations = (b.citations as Array<Record<string, unknown>> | undefined) || [];
          for (const c of citations) {
            if (c.type === 'web_search_result_location' && typeof c.url === 'string') {
              if (!sources.some((s) => s.url === c.url)) {
                sources.push({
                  url: c.url as string,
                  title: typeof c.title === 'string' ? c.title : undefined,
                });
              }
            }
          }
        } else if (b.type === 'thinking' && typeof b.thinking === 'string') {
          thinking += b.thinking;
        } else if (b.type === 'web_search_tool_result') {
          const arr = (b.content as Array<Record<string, unknown>> | undefined) || [];
          for (const r of arr) {
            if (typeof r.url === 'string' && !sources.some((s) => s.url === r.url)) {
              sources.push({ url: r.url as string, title: typeof r.title === 'string' ? r.title : undefined });
            }
          }
        }
      }

      return NextResponse.json({
        text: text || 'No response received.',
        ...(thinking ? { thinking } : {}),
        ...(sources.length ? { sources } : {}),
      });
    }

    if (provider === 'openai') {
      const openaiKeyResult = requireApiKey(userKeys, 'openai', 'OpenAI');
      if (!openaiKeyResult.valid) {
        return NextResponse.json({ error: openaiKeyResult.error }, { status: 400 });
      }
      const openai = new OpenAI({ apiKey: openaiKeyResult.key });

      // Build OpenAI messages: vision goes as content array with image_url parts
      const oaiMessages = body.messages.map((m) => {
        const hasImages = m.attachments && m.attachments.length > 0;
        if (!hasImages) return { role: m.role, content: m.content };
        const parts: Array<
          | { type: 'text'; text: string }
          | { type: 'image_url'; image_url: { url: string } }
        > = [];
        if (m.content) parts.push({ type: 'text', text: m.content });
        for (const a of m.attachments || []) {
          parts.push({ type: 'image_url', image_url: { url: a.url } });
        }
        return { role: m.role, content: parts };
      });

      const completion = await openai.chat.completions.create({
        model: body.model || 'gpt-4o-mini',
        max_tokens: 4096,
        messages: [
          { role: 'system', content: body.systemPrompt || 'You are a helpful assistant.' },
          ...(oaiMessages as unknown as OpenAI.Chat.ChatCompletionMessageParam[]),
        ],
      });

      const text = completion.choices[0]?.message?.content || '';
      return NextResponse.json({ text });
    }

    return NextResponse.json({ error: `Unsupported provider: ${provider}` }, { status: 400 });
  } catch (error) {
    console.error('[Chat API] Error:', error);
    const message = error instanceof Error ? error.message : 'Unknown error';

    if (message.includes('401') || message.toLowerCase().includes('api key')) {
      return NextResponse.json({ error: 'Invalid API key.' }, { status: 401 });
    }
    if (message.includes('429') || message.toLowerCase().includes('rate')) {
      return NextResponse.json({ error: 'Rate limit exceeded.' }, { status: 429 });
    }

    return NextResponse.json({ error: message }, { status: 500 });
  }
});
