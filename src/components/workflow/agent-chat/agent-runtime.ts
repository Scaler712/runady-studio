'use client';

/**
 * Client-side agent runtime — SSE parser + tool-use loop.
 *
 * Flow per "turn":
 *   1. Build message history (Anthropic content-block shape) + canvas snapshot.
 *   2. POST to /api/agent/chat as SSE.
 *   3. Parse events: text → stream into assistant bubble; tool_use → collect.
 *   4. On stop_reason="tool_use": execute tools locally, append assistant
 *      block + user tool_result block to history, loop.
 *   5. On stop_reason="end_turn" (or max_tokens / stop_sequence / error): done.
 *
 * The runtime is decoupled from the React panel — it reports progress via
 * callbacks so the panel only updates its own state.
 */

import { executeTool } from './tool-executor';
import type { AgentChatAttachment, AgentChatMessage, AgentChatMode } from './types';

// --- Anthropic-shaped message types (minimal subset we need) ---------------

interface TextBlock {
  type: 'text';
  text: string;
}
interface ImageBlock {
  type: 'image';
  source: { type: 'base64'; media_type: string; data: string };
}
interface ToolUseBlock {
  type: 'tool_use';
  id: string;
  name: string;
  input: Record<string, unknown>;
}
interface ToolResultBlock {
  type: 'tool_result';
  tool_use_id: string;
  content: string;
  is_error?: boolean;
}

type UserBlock = TextBlock | ImageBlock | ToolResultBlock;
type AssistantBlock = TextBlock | ToolUseBlock;

interface WireMessage {
  role: 'user' | 'assistant';
  content: UserBlock[] | AssistantBlock[];
}

// --- Public API ------------------------------------------------------------

export interface RunAgentTurnArgs {
  agent: string;
  mode: AgentChatMode;
  history: AgentChatMessage[];
  draft: string;
  attachments: AgentChatAttachment[];
  /**
   * Factory that returns the current canvas snapshot. Called once per loop
   * iteration so the model sees the live graph after its own tool writes,
   * not a frozen snapshot from the start of the turn.
   */
  getCanvasState?: () => string | undefined;
  signal: AbortSignal;

  onAssistantText: (delta: string) => void;
  onToolUse: (info: { id: string; name: string; input: Record<string, unknown> }) => void;
  onToolResult: (info: {
    id: string;
    name: string;
    result: string;
    isError: boolean;
  }) => void;
  onUsage?: (usage: {
    input_tokens?: number;
    output_tokens?: number;
    cache_creation_input_tokens?: number;
    cache_read_input_tokens?: number;
  }) => void;
  onError: (message: string) => void;
  /** Fired at the end of every call to /api/agent/chat with the stop reason. */
  onStop?: (reason: string) => void;
  /**
   * Approval gate for high-impact tools (see APPROVAL_REQUIRED_TOOLS). Called
   * with the tool name + input before the tool runs; resolve 'approve' to run
   * it or 'reject' to feed a revision request back to the model. If omitted,
   * everything is auto-approved (backward compatible).
   */
  onApproval?: (info: {
    name: string;
    input: Record<string, unknown>;
  }) => Promise<'approve' | 'reject'>;
}

// Tools that build an entire workflow from scratch — worth a preview/approve
// step before the agent commits. Incremental edits (add_node, update_*) and
// explicit user actions (clone_template) are not gated.
const APPROVAL_REQUIRED_TOOLS = new Set(['materialize_plan']);

// Iteration budget: a real build (clone_template + per-scene text rewrites +
// per-scene config patches + a few add_node for missing characters) easily
// hits 15-25 calls. Cap was 8/12 — agents ran out mid-build, leaving canvases
// half-rewritten with no recovery. Raised so a single turn can complete a
// full template-clone-then-customize pass.
const MAX_TOOL_TURNS = 20;
const MAX_TOOL_CALLS_PER_TURN = 30;

/**
 * Run a single user message end-to-end: may loop several times if the model
 * calls tools. Resolves once the model returns end_turn (or is aborted).
 * Returns the final assistant text so the panel can persist it.
 */
export async function runAgentTurn(args: RunAgentTurnArgs): Promise<string> {
  // Seed the wire history from the chat log.
  const wire: WireMessage[] = args.history
    .filter((m) => m.role === 'user' || m.role === 'assistant')
    .map((m) => toWireMessage(m));

  // Append this turn's user message.
  wire.push(buildUserMessage(args.draft, args.attachments));

  let finalText = '';
  let totalToolCalls = 0;
  for (let turn = 0; turn < MAX_TOOL_TURNS; turn++) {
    if (args.signal.aborted) throw new DOMException('Aborted', 'AbortError');

    const turnText: string[] = [];
    const toolCalls: ToolUseBlock[] = [];
    let stopReason = 'end_turn';

    await streamOnce({
      agent: args.agent,
      mode: args.mode,
      messages: wire,
      // Rebuild each loop so the model sees post-write canvas state.
      canvasState: args.getCanvasState?.(),
      signal: args.signal,
      onText: (delta) => {
        turnText.push(delta);
        args.onAssistantText(delta);
      },
      onToolUse: (t) => {
        toolCalls.push(t);
        args.onToolUse({ id: t.id, name: t.name, input: t.input });
      },
      onUsage: (u) => args.onUsage?.(u),
      onStop: (r) => {
        stopReason = r;
      },
      onError: (m) => args.onError(m),
    });

    finalText += turnText.join('');

    if (stopReason !== 'tool_use' || toolCalls.length === 0) {
      args.onStop?.(stopReason);
      return finalText;
    }

    // Close out this assistant turn in wire history.
    const assistantBlocks: AssistantBlock[] = [];
    if (turnText.length > 0) {
      assistantBlocks.push({ type: 'text', text: turnText.join('') });
    }
    for (const t of toolCalls) assistantBlocks.push(t);
    wire.push({ role: 'assistant', content: assistantBlocks });

    // Execute every tool call, build one user turn with tool_result blocks.
    const resultBlocks: ToolResultBlock[] = [];
    for (const call of toolCalls) {
      if (args.signal.aborted) throw new DOMException('Aborted', 'AbortError');

      // Approval gate — pause and let the user approve big builds before they
      // commit. On reject, feed a revision request back instead of running.
      if (APPROVAL_REQUIRED_TOOLS.has(call.name) && args.onApproval) {
        const decision = await args.onApproval({ name: call.name, input: call.input });
        if (args.signal.aborted) throw new DOMException('Aborted', 'AbortError');
        if (decision === 'reject') {
          const rejection = JSON.stringify({
            rejected: true,
            message:
              'The user rejected this plan. Ask what they want different, then revise and propose again.',
          });
          args.onToolResult({ id: call.id, name: call.name, result: rejection, isError: true });
          resultBlocks.push({ type: 'tool_result', tool_use_id: call.id, content: rejection, is_error: true });
          continue;
        }
      }

      const res = await executeTool(call.name, call.input, args.mode);
      totalToolCalls++;
      args.onToolResult({
        id: call.id,
        name: call.name,
        result: res.content,
        isError: res.isError,
      });
      resultBlocks.push({
        type: 'tool_result',
        tool_use_id: call.id,
        content: res.content,
        ...(res.isError ? { is_error: true } : {}),
      });
    }
    wire.push({ role: 'user', content: resultBlocks });
    args.onStop?.(stopReason);

    if (totalToolCalls >= MAX_TOOL_CALLS_PER_TURN) {
      args.onError(
        `Tool-call budget reached (${MAX_TOOL_CALLS_PER_TURN}) — stopping. Ask me to continue if you need more edits.`,
      );
      return finalText;
    }
  }

  args.onError(`Tool loop hit max ${MAX_TOOL_TURNS} iterations — stopping.`);
  return finalText;
}

// --- Wire-format converters ------------------------------------------------

function toWireMessage(m: AgentChatMessage): WireMessage {
  if (m.role === 'user') {
    return buildUserMessage(m.content, m.attachments ?? []);
  }
  // assistant — strings only in our persisted store (no persisted tool_use)
  return {
    role: 'assistant',
    content: [{ type: 'text', text: m.content || '' }],
  };
}

function buildUserMessage(text: string, attachments: AgentChatAttachment[]): WireMessage {
  const blocks: UserBlock[] = [];
  for (const a of attachments) {
    if (a.mimeType.startsWith('image/')) {
      const data = stripDataUrl(a.dataUrl);
      if (data) {
        blocks.push({
          type: 'image',
          source: { type: 'base64', media_type: a.mimeType, data },
        });
      }
    }
  }
  const trimmed = text.trim();
  if (trimmed || blocks.length === 0) {
    blocks.push({ type: 'text', text: trimmed || '(no message)' });
  }
  return { role: 'user', content: blocks };
}

function stripDataUrl(dataUrl: string): string | null {
  const idx = dataUrl.indexOf(',');
  if (idx < 0) return null;
  return dataUrl.slice(idx + 1);
}

// --- One SSE call ---------------------------------------------------------

interface StreamArgs {
  agent: string;
  mode: AgentChatMode;
  messages: WireMessage[];
  canvasState?: string;
  signal: AbortSignal;
  onText: (delta: string) => void;
  onToolUse: (tool: ToolUseBlock) => void;
  onUsage: (usage: Record<string, number>) => void;
  onStop: (reason: string) => void;
  onError: (message: string) => void;
}

async function streamOnce(args: StreamArgs): Promise<void> {
  const res = await fetch('/api/agent/chat', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
    },
    body: JSON.stringify({
      agent: args.agent,
      mode: args.mode,
      messages: args.messages,
      canvasState: args.canvasState,
    }),
    signal: args.signal,
    credentials: 'same-origin',
  });
  if (!res.ok || !res.body) {
    let detail = `${res.status} ${res.statusText}`;
    try {
      const j = await res.json();
      if (j?.error) detail = String(j.error);
    } catch {
      /* ignore */
    }
    throw new Error(`agent chat failed: ${detail}`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buf = '';
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    let idx: number;
    // SSE record separator is a blank line.
    while ((idx = buf.indexOf('\n\n')) >= 0) {
      const record = buf.slice(0, idx);
      buf = buf.slice(idx + 2);
      processRecord(record, args);
    }
  }
  // Flush the last buffered record (if the stream ended without \n\n).
  if (buf.trim()) processRecord(buf, args);
}

function processRecord(record: string, args: StreamArgs) {
  let event = 'message';
  const dataLines: string[] = [];
  for (const line of record.split('\n')) {
    if (line.startsWith('event:')) event = line.slice(6).trim();
    else if (line.startsWith('data:')) dataLines.push(line.slice(5).trim());
  }
  if (dataLines.length === 0) return;
  let data: Record<string, unknown>;
  try {
    data = JSON.parse(dataLines.join('\n'));
  } catch {
    return;
  }
  switch (event) {
    case 'text':
      if (typeof data.delta === 'string') args.onText(data.delta);
      break;
    case 'tool_use':
      if (
        typeof data.id === 'string' &&
        typeof data.name === 'string' &&
        data.input &&
        typeof data.input === 'object'
      ) {
        args.onToolUse({
          type: 'tool_use',
          id: data.id,
          name: data.name,
          input: data.input as Record<string, unknown>,
        });
      }
      break;
    case 'usage':
      args.onUsage(data as Record<string, number>);
      break;
    case 'stop':
      if (typeof data.stopReason === 'string') args.onStop(data.stopReason);
      break;
    case 'error':
      if (typeof data.message === 'string') args.onError(data.message);
      break;
  }
}
