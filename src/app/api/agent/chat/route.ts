/**
 * POST /api/agent/chat
 *
 * Streaming chat endpoint for the in-canvas agent. Implements Anthropic's
 * tool use protocol with SSE deltas. The server is stateless — the client
 * sends the full message history each turn, executes tool_use blocks
 * locally against the workflow Zustand store, and sends the resulting
 * tool_result back in the next turn.
 *
 * SSE events emitted:
 *   event: text           data: { delta: string }
 *   event: tool_use       data: { id, name, input }
 *   event: stop           data: { stopReason: 'end_turn' | 'tool_use' | 'max_tokens' | 'stop_sequence' }
 *   event: usage          data: { input_tokens, output_tokens }
 *   event: error          data: { message: string }
 */

import { NextResponse } from 'next/server';
import { getServerAnthropicKey } from '@/lib/api-keys';
import Anthropic from '@anthropic-ai/sdk';
import { z } from 'zod';
import { protectedApi, ApiError } from '@/lib/api-utils';
import type { AuthenticatedRequest } from '@/lib/api-auth';
import { buildAgentSystemPrompt, KNOWN_AGENT_SLUGS } from '@/lib/agent-chat/system-prompt';
import { getBrandKitSummary, getOperatorsSummary } from '@/lib/supabase/brand-kit-summary';
import { toolsForMode } from '@/lib/agent-chat/tools';

export const maxDuration = 300;

const AGENT_MODEL = 'claude-sonnet-4-6';
const AGENT_MODEL_FALLBACK = 'claude-opus-4-6';
const MAX_TOKENS = 8_000;

// --- Request schema ---------------------------------------------------------

// Tool result block as the client sends it back after executing a tool_use
const toolResultSchema = z.object({
  type: z.literal('tool_result'),
  tool_use_id: z.string(),
  content: z.string(),
  is_error: z.boolean().optional(),
});

const textBlockSchema = z.object({
  type: z.literal('text'),
  text: z.string(),
});

const imageBlockSchema = z.object({
  type: z.literal('image'),
  source: z.object({
    type: z.literal('base64'),
    media_type: z.string(),
    data: z.string(),
  }),
});

const toolUseBlockSchema = z.object({
  type: z.literal('tool_use'),
  id: z.string(),
  name: z.string(),
  input: z.record(z.string(), z.unknown()),
});

const userBlockSchema = z.union([textBlockSchema, imageBlockSchema, toolResultSchema]);
const assistantBlockSchema = z.union([textBlockSchema, toolUseBlockSchema]);

const messageSchema = z.union([
  z.object({
    role: z.literal('user'),
    content: z.union([z.string(), z.array(userBlockSchema)]),
  }),
  z.object({
    role: z.literal('assistant'),
    content: z.union([z.string(), z.array(assistantBlockSchema)]),
  }),
]);

const bodySchema = z.object({
  agent: z.string().refine((s) => KNOWN_AGENT_SLUGS.includes(s), {
    message: `Unknown agent slug — must be one of ${KNOWN_AGENT_SLUGS.join(', ')}`,
  }),
  mode: z.enum(['ask', 'agent']),
  messages: z.array(messageSchema).min(1).max(80),
  /** Optional snapshot of the canvas state, injected into the system prompt. */
  canvasState: z.string().max(40_000).optional(),
});

// --- SSE helpers ------------------------------------------------------------

function sseEvent(event: string, data: unknown): string {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

// --- Handler ----------------------------------------------------------------

async function handlePost(request: AuthenticatedRequest) {
  const body = await request.json();
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    throw new ApiError(`Invalid body: ${parsed.error.message}`, 400);
  }
  const { agent, mode, messages, canvasState } = parsed.data;

  const apiKey = await getServerAnthropicKey(request.workspaceId);
  if (!apiKey) {
    throw new ApiError('No Anthropic key. Set ANTHROPIC_API_KEY on the server or add an Anthropic key in Settings > API Keys.', 503);
  }

  const [brandKit, operators] = await Promise.all([
    getBrandKitSummary(request.supabase, request.workspaceId).catch(() => null),
    getOperatorsSummary(request.supabase, request.workspaceId).catch(() => null),
  ]);

  const systemPrompt = await buildAgentSystemPrompt({
    agentSlug: agent,
    mode,
    canvasState,
    brandKit: brandKit ?? undefined,
    operators: operators ?? undefined,
  });

  const tools = toolsForMode(mode);

  const client = new Anthropic({ apiKey });

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: string, data: unknown) => {
        controller.enqueue(encoder.encode(sseEvent(event, data)));
      };

      // Track abort so we can stop the upstream stream cleanly when the
      // browser disconnects (user hit Stop / closed the panel mid-stream).
      const abortCtrl = new AbortController();
      const onClose = () => abortCtrl.abort();
      request.signal.addEventListener('abort', onClose);

      async function callModel(model: string) {
        return client.messages.stream(
          {
            model,
            max_tokens: MAX_TOKENS,
            system: [
              { type: 'text', text: systemPrompt, cache_control: { type: 'ephemeral' } },
            ],
            tools: tools.map((t) => ({
              name: t.name,
              description: t.description,
              input_schema: t.input_schema,
            })),
            // The Anthropic SDK accepts our messages shape directly — block
            // arrays for user (mixed text/image/tool_result) and assistant
            // (text/tool_use) are exactly Anthropic's protocol.
            messages: messages as Anthropic.MessageParam[],
          },
          { signal: abortCtrl.signal },
        );
      }

      let upstream: ReturnType<typeof client.messages.stream>;
      try {
        upstream = await callModel(AGENT_MODEL);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'unknown';
        // Try fallback model once
        try {
          upstream = await callModel(AGENT_MODEL_FALLBACK);
        } catch (err2) {
          send('error', { message: `Both ${AGENT_MODEL} and ${AGENT_MODEL_FALLBACK} failed: ${msg} / ${err2 instanceof Error ? err2.message : 'unknown'}` });
          send('stop', { stopReason: 'error' });
          controller.close();
          return;
        }
      }

      try {
        // Track partial tool_use blocks as they stream in. Anthropic emits
        // input_json deltas — we accumulate them per content block index
        // and emit one `tool_use` SSE event per completed block.
        const toolUseBuilders: Map<
          number,
          { id: string; name: string; jsonChunks: string[] }
        > = new Map();

        for await (const event of upstream) {
          if (event.type === 'content_block_start') {
            const block = event.content_block;
            if (block.type === 'tool_use') {
              toolUseBuilders.set(event.index, {
                id: block.id,
                name: block.name,
                jsonChunks: [],
              });
            }
          } else if (event.type === 'content_block_delta') {
            const delta = event.delta;
            if (delta.type === 'text_delta') {
              send('text', { delta: delta.text });
            } else if (delta.type === 'input_json_delta') {
              const builder = toolUseBuilders.get(event.index);
              if (builder) builder.jsonChunks.push(delta.partial_json);
            }
          } else if (event.type === 'content_block_stop') {
            const builder = toolUseBuilders.get(event.index);
            if (builder) {
              const rawJson = builder.jsonChunks.join('');
              let input: unknown = {};
              try {
                input = rawJson ? JSON.parse(rawJson) : {};
              } catch {
                // The model may emit empty input for zero-arg tools — that
                // arrives as no input_json_delta events at all, which is fine.
                input = {};
              }
              send('tool_use', { id: builder.id, name: builder.name, input });
              toolUseBuilders.delete(event.index);
            }
          } else if (event.type === 'message_delta') {
            if (event.delta.stop_reason) {
              send('stop', { stopReason: event.delta.stop_reason });
            }
            if (event.usage) {
              send('usage', {
                input_tokens: 0, // SDK reports cumulative input via final message
                output_tokens: event.usage.output_tokens,
              });
            }
          } else if (event.type === 'message_stop') {
            // Final usage is on the accumulated message
            const finalMsg = await upstream.finalMessage();
            send('usage', {
              input_tokens: finalMsg.usage.input_tokens,
              output_tokens: finalMsg.usage.output_tokens,
              cache_creation_input_tokens: finalMsg.usage.cache_creation_input_tokens ?? 0,
              cache_read_input_tokens: finalMsg.usage.cache_read_input_tokens ?? 0,
            });
          }
        }
      } catch (err) {
        if (!(err instanceof Error && err.name === 'APIUserAbortError')) {
          send('error', { message: err instanceof Error ? err.message : 'stream failed' });
          send('stop', { stopReason: 'error' });
        }
      } finally {
        request.signal.removeEventListener('abort', onClose);
        controller.close();
      }
    },
  });

  return new NextResponse(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
}

export const POST = protectedApi(handlePost, 'default');
