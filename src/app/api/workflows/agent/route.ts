import { NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';
import OpenAI from 'openai';
import { protectedApi, ApiError } from '@/lib/api-utils';
import { AuthenticatedRequest } from '@/lib/api-auth';
import type { AgentTool, AgentToolResult, AgentMode } from '@/lib/workflows/types';
import { buildSystemPromptForMode, getToolsForMode } from '@/lib/workflows/agent-modes';
import { getWorkspaceApiKeys, requireApiKey } from '@/lib/api-keys';

// Multi-step agent loop with tool use — iterates until done. 300s Hobby cap.
export const maxDuration = 300;

// ---------------------------------------------------------------------------
// Request / Response shapes
// ---------------------------------------------------------------------------

interface AgentRequest {
  goal: string;
  mode: AgentMode;
  provider: 'anthropic' | 'openai';
  model: string;
  temperature: number;
  maxTokens: number;
  maxIterations: number;
  upstreamContext?: string;
  upstreamImageUrls?: string[];
}

interface AgentResponse {
  text: string;
  toolHistory: AgentToolResult[];
  imageUrls: string[];
  videoUrls: string[];
  audioUrls: string[];
  scrapedTexts: string[];
  iterationCount: number;
}

// ---------------------------------------------------------------------------
// Tool definitions (Anthropic format — converted to OpenAI on the fly)
// ---------------------------------------------------------------------------

interface ToolDef {
  name: string;
  description: string;
  input_schema: Record<string, unknown>;
}

const AGENT_TOOLS: Record<AgentTool | 'finish', ToolDef> = {
  generate_text: {
    name: 'generate_text',
    description: 'Generate text using an LLM. Use for writing scripts, ad copy, captions, product descriptions, or any text content.',
    input_schema: {
      type: 'object',
      properties: {
        prompt: { type: 'string', description: 'The prompt to send to the LLM' },
        systemPrompt: { type: 'string', description: 'Optional system prompt for the LLM' },
      },
      required: ['prompt'],
    },
  },
  generate_image: {
    name: 'generate_image',
    description: 'Generate an image using AI. Returns an image URL. Use for product shots, ad creatives, social media images.',
    input_schema: {
      type: 'object',
      properties: {
        prompt: { type: 'string', description: 'Detailed description of the image to generate' },
        aspectRatio: { type: 'string', enum: ['9:16', '16:9', '1:1'], description: 'Image aspect ratio (default: 1:1)' },
      },
      required: ['prompt'],
    },
  },
  generate_video: {
    name: 'generate_video',
    description: 'Generate a video using AI. Returns a video URL. Use for ad videos, social content, product demos.',
    input_schema: {
      type: 'object',
      properties: {
        prompt: { type: 'string', description: 'Detailed description of the video to generate' },
        duration: { type: 'number', description: 'Video duration in seconds (default: 5)' },
        aspectRatio: { type: 'string', enum: ['9:16', '16:9', '1:1'], description: 'Video aspect ratio (default: 16:9)' },
      },
      required: ['prompt'],
    },
  },
  generate_audio: {
    name: 'generate_audio',
    description: 'Generate speech audio from text using TTS. Returns an audio URL. Use for voiceovers and narration.',
    input_schema: {
      type: 'object',
      properties: {
        text: { type: 'string', description: 'The text to convert to speech' },
      },
      required: ['text'],
    },
  },
  scrape_web: {
    name: 'scrape_web',
    description: 'Extract text content from a web page URL. Use for research, competitor analysis, product page scraping.',
    input_schema: {
      type: 'object',
      properties: {
        url: { type: 'string', description: 'The URL to scrape' },
      },
      required: ['url'],
    },
  },
  analyze_image: {
    name: 'analyze_image',
    description: 'Analyze an image using vision AI. Describe contents, extract text, identify products. Provide either a URL or describe what to analyze from upstream images.',
    input_schema: {
      type: 'object',
      properties: {
        imageUrl: { type: 'string', description: 'URL of the image to analyze' },
        question: { type: 'string', description: 'What to analyze or describe about the image' },
      },
      required: ['question'],
    },
  },
  finish: {
    name: 'finish',
    description: 'Call this when you have completed the goal. Provide a summary of everything you accomplished.',
    input_schema: {
      type: 'object',
      properties: {
        summary: { type: 'string', description: 'A summary of all actions taken and results produced' },
      },
      required: ['summary'],
    },
  },
};

// ---------------------------------------------------------------------------
// Tool execution — dispatches to internal API endpoints
// ---------------------------------------------------------------------------

const TOOL_TIMEOUT = 60_000; // 60s per tool call

// Per-tool call limits to prevent runaway executions
const MAX_TOOL_CALLS: Record<string, number> = {
  generate_image: 5,
  generate_video: 2,
  generate_audio: 3,
  scrape_web: 10,
};

async function fetchWithTimeout(url: string, opts: RequestInit, timeout: number): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    return await fetch(url, { ...opts, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function getBaseUrl(): string {
  if (process.env.NEXT_PUBLIC_APP_URL) return process.env.NEXT_PUBLIC_APP_URL;
  return process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'http://localhost:3000';
}

async function executeToolCall(
  toolName: string,
  input: Record<string, unknown>,
  request: AuthenticatedRequest,
): Promise<{ output: Record<string, unknown>; assetUrls: { imageUrls: string[]; videoUrls: string[]; audioUrls: string[]; scrapedTexts: string[] } }> {
  const baseUrl = getBaseUrl();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'cookie': request.headers.get('cookie') || '',
  };
  // Forward auth header if present
  const authHeader = request.headers.get('authorization');
  if (authHeader) headers['authorization'] = authHeader;

  const assetUrls = { imageUrls: [] as string[], videoUrls: [] as string[], audioUrls: [] as string[], scrapedTexts: [] as string[] };

  switch (toolName) {
    case 'generate_text': {
      const res = await fetchWithTimeout(`${baseUrl}/api/workflows/llm`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          prompt: input.prompt as string,
          systemPrompt: (input.systemPrompt as string) || undefined,
          provider: 'anthropic',
          model: 'claude-sonnet-4-6',
        }),
      }, TOOL_TIMEOUT);
      if (!res.ok) throw new Error(`generate_text failed: ${res.status}`);
      const data = await res.json();
      return { output: { text: data.text }, assetUrls };
    }

    case 'generate_image': {
      // Step 1: Start image generation
      const genRes = await fetchWithTimeout(`${baseUrl}/api/generate-image`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          prompt: input.prompt as string,
          model: 'nano-banana-2',
          aspectRatio: (input.aspectRatio as string) || '1:1',
          resolution: '2K',
          outputFormat: 'png',
          numImages: 1,
        }),
      }, TOOL_TIMEOUT);
      if (!genRes.ok) throw new Error(`generate_image start failed: ${genRes.status}`);
      const genData = await genRes.json();
      const taskId = genData.taskId || genData.requestId;

      if (!taskId) {
        // Some models return URL directly
        const url = genData.url || genData.imageUrl;
        if (url) {
          assetUrls.imageUrls.push(url);
          return { output: { url, taskId: 'direct' }, assetUrls };
        }
        throw new Error('generate_image: no taskId or URL returned');
      }

      // Step 2: Poll for completion
      const url = await pollImageStatus(baseUrl, taskId, headers);
      assetUrls.imageUrls.push(url);
      return { output: { url, taskId }, assetUrls };
    }

    case 'generate_video': {
      const vidRes = await fetchWithTimeout(`${baseUrl}/api/workflows/video`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          prompt: input.prompt as string,
          model: 'veo-3',
          duration: (input.duration as number) || 5,
          aspectRatio: (input.aspectRatio as string) || '16:9',
          sourceType: 'text_to_video',
        }),
      }, TOOL_TIMEOUT);
      if (!vidRes.ok) throw new Error(`generate_video failed: ${vidRes.status}`);
      const vidData = await vidRes.json();
      const url = vidData.url || vidData.videoUrl;
      if (url) assetUrls.videoUrls.push(url);
      return { output: { url: url || null, taskId: vidData.taskId }, assetUrls };
    }

    case 'generate_audio': {
      const audioRes = await fetchWithTimeout(`${baseUrl}/api/text-to-speech`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          text: input.text as string,
          provider: 'elevenlabs',
          voiceId: 'pNInz6obpgDQGcFmaJgB', // Default voice (Adam)
        }),
      }, TOOL_TIMEOUT);
      if (!audioRes.ok) throw new Error(`generate_audio failed: ${audioRes.status}`);
      const audioData = await audioRes.json();
      const url = audioData.url || audioData.audioUrl;
      if (url) assetUrls.audioUrls.push(url);
      return { output: { url: url || null }, assetUrls };
    }

    case 'scrape_web': {
      const scrapeRes = await fetchWithTimeout(`${baseUrl}/api/workflows/content-reference`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          url: input.url as string,
          platform: 'web',
          summarize: false,
        }),
      }, TOOL_TIMEOUT);
      if (!scrapeRes.ok) throw new Error(`scrape_web failed: ${scrapeRes.status}`);
      const scrapeData = await scrapeRes.json();
      const text = scrapeData.transcript || scrapeData.text || scrapeData.title || '';
      assetUrls.scrapedTexts.push(text);
      return { output: { text, title: scrapeData.title, url: input.url }, assetUrls };
    }

    case 'analyze_image': {
      const imageUrl = input.imageUrl as string;
      const question = input.question as string;
      const prompt = imageUrl
        ? `${question}\n\nAnalyze the image at this URL.`
        : question;
      const analysisRes = await fetchWithTimeout(`${baseUrl}/api/workflows/llm`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          prompt,
          systemPrompt: 'You are an expert image analyst. Describe what you see in detail.',
          provider: 'openai',
          model: 'gpt-4o',
          imageUrls: imageUrl ? [imageUrl] : undefined,
        }),
      }, TOOL_TIMEOUT);
      if (!analysisRes.ok) throw new Error(`analyze_image failed: ${analysisRes.status}`);
      const analysisData = await analysisRes.json();
      return { output: { text: analysisData.text }, assetUrls };
    }

    default:
      return { output: { error: `Unknown tool: ${toolName}` }, assetUrls };
  }
}

async function pollImageStatus(
  baseUrl: string,
  taskId: string,
  headers: Record<string, string>,
  maxWait = 120_000,
): Promise<string> {
  const start = Date.now();
  const pollInterval = 3000;

  while (Date.now() - start < maxWait) {
    await new Promise((r) => setTimeout(r, pollInterval));
    const res = await fetch(`${baseUrl}/api/image-status?taskId=${encodeURIComponent(taskId)}`, { headers });
    if (!res.ok) continue;
    const data = await res.json();
    if (data.status === 'completed' && data.url) return data.url;
    if (data.status === 'failed') throw new Error(`Image generation failed: ${data.error || 'unknown'}`);
  }
  throw new Error('Image generation timed out');
}

// ---------------------------------------------------------------------------
// Provider adapters
// ---------------------------------------------------------------------------

const ALLOWED_ANTHROPIC_MODELS = [
  'claude-sonnet-4-20250514',
  'claude-sonnet-4-6',
  'claude-haiku-4-5-20251001',
  'claude-opus-4-6',
  'claude-3-5-sonnet-20241022',
  'claude-3-5-haiku-20241022',
];
const ALLOWED_OPENAI_MODELS = ['gpt-4o-mini', 'gpt-4o', 'o3-mini'];

async function runAnthropicLoop(
  body: AgentRequest,
  request: AuthenticatedRequest,
): Promise<AgentResponse> {
  // BYOK: Get Anthropic key from user's stored keys
  const userKeys = await getWorkspaceApiKeys(request.workspaceId);
  const anthropicKeyResult = requireApiKey(userKeys, 'anthropic', 'Anthropic');
  if (!anthropicKeyResult.valid) throw new ApiError(anthropicKeyResult.error, 400);

  const model = ALLOWED_ANTHROPIC_MODELS.includes(body.model) ? body.model : 'claude-sonnet-4-6';
  const anthropic = new Anthropic({ apiKey: anthropicKeyResult.key });

  // Build tool list from mode
  const modeTools = getToolsForMode(body.mode);
  const enabledToolNames = [...modeTools, 'finish'] as (AgentTool | 'finish')[];
  const tools: Anthropic.Tool[] = enabledToolNames
    .filter((t) => AGENT_TOOLS[t])
    .map((t) => ({
      name: AGENT_TOOLS[t].name,
      description: AGENT_TOOLS[t].description,
      input_schema: AGENT_TOOLS[t].input_schema as Anthropic.Tool['input_schema'],
    }));

  // Build initial user message
  let userContent = body.goal;
  if (body.upstreamContext) {
    userContent += `\n\n--- Context from connected nodes ---\n${body.upstreamContext}\n--- End context ---`;
  }
  if (body.upstreamImageUrls?.length) {
    userContent += `\n\nAvailable upstream images:\n${body.upstreamImageUrls.map((u, i) => `${i + 1}. ${u}`).join('\n')}`;
  }

  const systemPrompt = buildSystemPromptForMode(body.mode);

  const messages: Anthropic.MessageParam[] = [
    { role: 'user', content: userContent },
  ];

  const result: AgentResponse = {
    text: '',
    toolHistory: [],
    imageUrls: [],
    videoUrls: [],
    audioUrls: [],
    scrapedTexts: [],
    iterationCount: 0,
  };

  const toolCallCounts = new Map<string, number>();

  for (let i = 0; i < body.maxIterations; i++) {
    result.iterationCount = i + 1;

    const response = await anthropic.messages.create({
      model,
      max_tokens: body.maxTokens,
      temperature: body.temperature,
      system: systemPrompt,
      messages,
      tools,
    });

    // Collect text blocks and tool_use blocks
    const assistantContent = response.content;
    messages.push({ role: 'assistant', content: assistantContent });

    // Extract any text from the response
    for (const block of assistantContent) {
      if (block.type === 'text' && block.text) {
        result.text += (result.text ? '\n' : '') + block.text;
      }
    }

    // If no tool use, we're done
    if (response.stop_reason !== 'tool_use') break;

    // Process tool calls
    const toolResults: Anthropic.ToolResultBlockParam[] = [];

    for (const block of assistantContent) {
      if (block.type !== 'tool_use') continue;

      // Check for finish tool
      if (block.name === 'finish') {
        const summary = (block.input as Record<string, unknown>).summary as string;
        result.text = summary || result.text;
        result.toolHistory.push({
          toolName: 'finish',
          input: block.input as Record<string, unknown>,
          output: { summary },
          timestamp: new Date().toISOString(),
        });
        // Return immediately
        finalizeResult(result);
        return result;
      }

      // Per-tool rate limiting
      const count = (toolCallCounts.get(block.name) || 0) + 1;
      const limit = MAX_TOOL_CALLS[block.name];
      if (limit && count > limit) {
        const limitMsg = `Tool ${block.name} has reached its maximum of ${limit} calls per execution. Please use what you have.`;
        result.toolHistory.push({
          toolName: block.name as AgentTool,
          input: block.input as Record<string, unknown>,
          output: { error: limitMsg },
          timestamp: new Date().toISOString(),
        });
        toolResults.push({
          type: 'tool_result',
          tool_use_id: block.id,
          content: JSON.stringify({ error: limitMsg }),
        });
        continue;
      }
      toolCallCounts.set(block.name, count);

      // Execute tool
      try {
        const { output, assetUrls } = await executeToolCall(block.name, block.input as Record<string, unknown>, request);
        result.imageUrls.push(...assetUrls.imageUrls);
        result.videoUrls.push(...assetUrls.videoUrls);
        result.audioUrls.push(...assetUrls.audioUrls);
        result.scrapedTexts.push(...assetUrls.scrapedTexts);
        result.toolHistory.push({
          toolName: block.name as AgentTool,
          input: block.input as Record<string, unknown>,
          output,
          timestamp: new Date().toISOString(),
        });
        toolResults.push({
          type: 'tool_result',
          tool_use_id: block.id,
          content: JSON.stringify(output),
        });
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : String(err);
        result.toolHistory.push({
          toolName: block.name as AgentTool,
          input: block.input as Record<string, unknown>,
          output: { error: errorMsg },
          timestamp: new Date().toISOString(),
        });
        toolResults.push({
          type: 'tool_result',
          tool_use_id: block.id,
          content: JSON.stringify({ error: errorMsg }),
          is_error: true,
        });
      }
    }

    messages.push({ role: 'user', content: toolResults });
  }

  // Max iterations reached
  if (!result.text) {
    result.text = `Agent completed ${result.iterationCount} iterations. Generated ${result.imageUrls.length} images, ${result.videoUrls.length} videos, ${result.audioUrls.length} audio files.`;
  }

  finalizeResult(result);
  return result;
}

async function runOpenAILoop(
  body: AgentRequest,
  request: AuthenticatedRequest,
): Promise<AgentResponse> {
  // BYOK: Get OpenAI key from user's stored keys
  const userKeysOai = await getWorkspaceApiKeys(request.workspaceId);
  const openaiKeyResult = requireApiKey(userKeysOai, 'openai', 'OpenAI');
  if (!openaiKeyResult.valid) throw new ApiError(openaiKeyResult.error, 400);

  const model = ALLOWED_OPENAI_MODELS.includes(body.model) ? body.model : 'gpt-4o';
  const openai = new OpenAI({ apiKey: openaiKeyResult.key });

  // Build tool list from mode (OpenAI function format)
  const modeTools = getToolsForMode(body.mode);
  const enabledToolNames = [...modeTools, 'finish'] as (AgentTool | 'finish')[];
  const tools: OpenAI.ChatCompletionTool[] = enabledToolNames
    .filter((t) => AGENT_TOOLS[t])
    .map((t) => ({
      type: 'function' as const,
      function: {
        name: AGENT_TOOLS[t].name,
        description: AGENT_TOOLS[t].description,
        parameters: AGENT_TOOLS[t].input_schema,
      },
    }));

  let userContent = body.goal;
  if (body.upstreamContext) {
    userContent += `\n\n--- Context from connected nodes ---\n${body.upstreamContext}\n--- End context ---`;
  }
  if (body.upstreamImageUrls?.length) {
    userContent += `\n\nAvailable upstream images:\n${body.upstreamImageUrls.map((u, i) => `${i + 1}. ${u}`).join('\n')}`;
  }

  const systemPrompt = buildSystemPromptForMode(body.mode);

  const messages: OpenAI.ChatCompletionMessageParam[] = [
    { role: 'system', content: systemPrompt },
    { role: 'user', content: userContent },
  ];

  const result: AgentResponse = {
    text: '',
    toolHistory: [],
    imageUrls: [],
    videoUrls: [],
    audioUrls: [],
    scrapedTexts: [],
    iterationCount: 0,
  };

  const toolCallCounts = new Map<string, number>();

  for (let i = 0; i < body.maxIterations; i++) {
    result.iterationCount = i + 1;

    const response = await openai.chat.completions.create({
      model,
      max_tokens: body.maxTokens,
      temperature: body.temperature,
      messages,
      tools,
    });

    const choice = response.choices[0];
    if (!choice) break;

    const assistantMsg = choice.message;
    messages.push(assistantMsg);

    if (assistantMsg.content) {
      result.text += (result.text ? '\n' : '') + assistantMsg.content;
    }

    // If no tool calls, we're done
    if (!assistantMsg.tool_calls?.length) break;

    // Process tool calls
    for (const toolCall of assistantMsg.tool_calls) {
      // Only handle function-type tool calls
      if (toolCall.type !== 'function') continue;

      const fn = toolCall.function;
      const fnName = fn.name;
      let fnArgs: Record<string, unknown>;
      try {
        fnArgs = JSON.parse(fn.arguments);
      } catch {
        fnArgs = {};
      }

      // Check for finish
      if (fnName === 'finish') {
        const summary = fnArgs.summary as string;
        result.text = summary || result.text;
        result.toolHistory.push({
          toolName: 'finish',
          input: fnArgs,
          output: { summary },
          timestamp: new Date().toISOString(),
        });
        messages.push({ role: 'tool', tool_call_id: toolCall.id, content: JSON.stringify({ summary }) });
        finalizeResult(result);
        return result;
      }

      // Per-tool rate limiting
      const count = (toolCallCounts.get(fnName) || 0) + 1;
      const limit = MAX_TOOL_CALLS[fnName];
      if (limit && count > limit) {
        const limitMsg = `Tool ${fnName} has reached its maximum of ${limit} calls per execution. Please use what you have.`;
        result.toolHistory.push({
          toolName: fnName as AgentTool,
          input: fnArgs,
          output: { error: limitMsg },
          timestamp: new Date().toISOString(),
        });
        messages.push({ role: 'tool', tool_call_id: toolCall.id, content: JSON.stringify({ error: limitMsg }) });
        continue;
      }
      toolCallCounts.set(fnName, count);

      // Execute tool
      try {
        const { output, assetUrls } = await executeToolCall(fnName, fnArgs, request);
        result.imageUrls.push(...assetUrls.imageUrls);
        result.videoUrls.push(...assetUrls.videoUrls);
        result.audioUrls.push(...assetUrls.audioUrls);
        result.scrapedTexts.push(...assetUrls.scrapedTexts);
        result.toolHistory.push({
          toolName: fnName as AgentTool,
          input: fnArgs,
          output,
          timestamp: new Date().toISOString(),
        });
        messages.push({ role: 'tool', tool_call_id: toolCall.id, content: JSON.stringify(output) });
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : String(err);
        result.toolHistory.push({
          toolName: fnName as AgentTool,
          input: fnArgs,
          output: { error: errorMsg },
          timestamp: new Date().toISOString(),
        });
        messages.push({ role: 'tool', tool_call_id: toolCall.id, content: JSON.stringify({ error: errorMsg }) });
      }
    }
  }

  if (!result.text) {
    result.text = `Agent completed ${result.iterationCount} iterations. Generated ${result.imageUrls.length} images, ${result.videoUrls.length} videos, ${result.audioUrls.length} audio files.`;
  }

  finalizeResult(result);
  return result;
}

function finalizeResult(result: AgentResponse) {
  // Combine all asset URLs into a flat list for downstream consumption
  const allUrls = [...result.imageUrls, ...result.videoUrls, ...result.audioUrls];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const r = result as any;
  r.url = allUrls[0] || null;
  r.urls = allUrls;
}

// ---------------------------------------------------------------------------
// API handler
// ---------------------------------------------------------------------------

async function handlePost(request: AuthenticatedRequest) {
  const body: AgentRequest = await request.json();

  if (!body.goal) throw new ApiError('goal is required', 400);
  if (body.goal.length > 10000) throw new ApiError('Goal too long (max 10,000 characters)', 400);
  if (!body.mode) throw new ApiError('mode is required', 400);

  const maxIterations = Math.min(Math.max(body.maxIterations || 5, 1), 10);
  body.maxIterations = maxIterations;
  body.temperature = Math.min(Math.max(body.temperature ?? 0.7, 0), 1);
  body.maxTokens = Math.min(Math.max(body.maxTokens || 4096, 256), 8192);

  const provider = body.provider || 'anthropic';

  const result = provider === 'openai'
    ? await runOpenAILoop(body, request)
    : await runAnthropicLoop(body, request);

  return NextResponse.json(result);
}

export const POST = protectedApi(handlePost, 'default');
