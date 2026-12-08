/**
 * MCP Server Integration Test
 *
 * Tests all tool categories via stdio transport.
 * Usage: RUNADY_TEST_EMAIL=... RUNADY_TEST_PASSWORD=... npx tsx scripts/test-mcp.ts
 */
import { createClient } from '@supabase/supabase-js';
import { spawn } from 'child_process';
import { resolve } from 'path';

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

interface JsonRpcResponse {
  jsonrpc: string;
  id: number;
  result?: unknown;
  error?: { code: number; message: string };
}

async function getToken(): Promise<string> {
  const email = process.env.RUNADY_TEST_EMAIL;
  const password = process.env.RUNADY_TEST_PASSWORD;

  if (!email || !password) {
    console.error('Set RUNADY_TEST_EMAIL and RUNADY_TEST_PASSWORD');
    process.exit(1);
  }

  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.session) {
    console.error('Auth failed:', error?.message);
    process.exit(1);
  }
  return data.session.access_token;
}

async function runTest() {
  const token = await getToken();
  console.log('✓ Got auth token\n');

  const serverPath = resolve(__dirname, '../src/mcp/server.ts');
  const proc = spawn('npx', ['tsx', serverPath, '--stdio'], {
    env: { ...process.env, RUNADY_AUTH_TOKEN: token },
    stdio: ['pipe', 'pipe', 'pipe'],
  });

  let buffer = '';
  const responses: JsonRpcResponse[] = [];
  let resolveNext: ((r: JsonRpcResponse) => void) | null = null;

  proc.stdout.on('data', (data: Buffer) => {
    buffer += data.toString();
    // Parse newline-delimited JSON-RPC responses
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';
    for (const line of lines) {
      if (!line.trim()) continue;
      try {
        const parsed = JSON.parse(line) as JsonRpcResponse;
        responses.push(parsed);
        if (resolveNext) {
          resolveNext(parsed);
          resolveNext = null;
        }
      } catch {
        // ignore non-JSON lines
      }
    }
  });

  proc.stderr.on('data', (data: Buffer) => {
    const msg = data.toString().trim();
    if (msg) console.log(`  [stderr] ${msg}`);
  });

  function waitForResponse(): Promise<JsonRpcResponse> {
    return new Promise((resolve) => {
      resolveNext = resolve;
    });
  }

  function send(msg: object) {
    proc.stdin.write(JSON.stringify(msg) + '\n');
  }

  // Wait for server to start
  await new Promise(r => setTimeout(r, 3000));

  // === Initialize ===
  console.log('--- Initialize ---');
  send({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'test', version: '1.0.0' } } });
  const initResp = await waitForResponse();
  console.log('Response:', JSON.stringify(initResp.result ? { serverName: (initResp.result as Record<string,unknown>).serverInfo } : initResp.error, null, 2));

  // Send initialized notification
  send({ jsonrpc: '2.0', method: 'notifications/initialized' });
  await new Promise(r => setTimeout(r, 500));

  // === List all tools to verify count ===
  console.log('--- Tools List ---');
  send({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
  const toolsResp = await waitForResponse();
  const allTools = (toolsResp.result as { tools?: { name: string }[] })?.tools || [];
  console.log(`✓ Total tools registered: ${allTools.length}`);
  const wfTools = allTools.filter(t => t.name.includes('workflow')).map(t => t.name);
  console.log(`  Workflow tools: ${wfTools.join(', ')}`);

  // === Tool Tests ===
  const tests = [
    { name: 'Workspace: check_credits', id: 10, method: 'tools/call', params: { name: 'check_credits', arguments: {} } },
    { name: 'Characters: list_characters', id: 11, method: 'tools/call', params: { name: 'list_characters', arguments: {} } },
    { name: 'Voices: list_voices', id: 12, method: 'tools/call', params: { name: 'list_voices', arguments: {} } },
    { name: 'Scripts: list_scripts', id: 13, method: 'tools/call', params: { name: 'list_scripts', arguments: {} } },
    { name: 'Workflows: list_workflows', id: 14, method: 'tools/call', params: { name: 'list_workflows', arguments: {} } },
    { name: 'Social: list_social_accounts', id: 15, method: 'tools/call', params: { name: 'list_social_accounts', arguments: {} } },
    { name: 'Media: list_media', id: 16, method: 'tools/call', params: { name: 'list_media', arguments: {} } },
  ];

  for (const test of tests) {
    console.log(`\n--- ${test.name} ---`);
    send({ jsonrpc: '2.0', id: test.id, method: test.method, params: test.params });
    const resp = await waitForResponse();
    if (resp.error) {
      console.log(`✗ ERROR: ${resp.error.message}`);
    } else {
      const result = resp.result as { content?: Array<{ text: string }>, isError?: boolean };
      const text = result?.content?.[0]?.text || '';
      const parsed = tryParse(text);
      const isError = result?.isError;
      if (isError) {
        console.log(`✗ TOOL ERROR: ${text}`);
      } else {
        console.log(`✓ SUCCESS — ${summarize(parsed || text)}`);
      }
    }
  }

  // Generation test (skip actual API call, just verify the tool is callable)
  console.log(`\n--- Generation: generate_image (nano-banana-2) ---`);
  send({ jsonrpc: '2.0', id: 20, method: 'tools/call', params: { name: 'generate_image', arguments: { prompt: 'a red cube on white background', model: 'nano-banana-2' } } });
  const genResp = await waitForResponse();
  if (genResp.error) {
    console.log(`✗ ERROR: ${genResp.error.message}`);
  } else {
    const result = genResp.result as { content?: Array<{ text: string }>, isError?: boolean };
    const text = result?.content?.[0]?.text || '';
    if (result?.isError) {
      console.log(`⚠ TOOL ERROR (expected if no API key configured): ${text.substring(0, 200)}`);
    } else {
      console.log(`✓ SUCCESS — ${text.substring(0, 200)}`);
    }
  }

  // Research test
  console.log(`\n--- Research: web_search ---`);
  send({ jsonrpc: '2.0', id: 21, method: 'tools/call', params: { name: 'web_search', arguments: { url: 'https://example.com' } } });
  const searchResp = await waitForResponse();
  if (searchResp.error) {
    console.log(`✗ ERROR: ${searchResp.error.message}`);
  } else {
    const result = searchResp.result as { content?: Array<{ text: string }>, isError?: boolean };
    const text = result?.content?.[0]?.text || '';
    if (result?.isError) {
      console.log(`⚠ TOOL ERROR (expected if no API key): ${text.substring(0, 200)}`);
    } else {
      console.log(`✓ SUCCESS — ${text.substring(0, 200)}`);
    }
  }

  // Workflow CRUD test: create then delete
  console.log(`\n--- Workflow CRUD: create_workflow ---`);
  send({ jsonrpc: '2.0', id: 30, method: 'tools/call', params: { name: 'create_workflow', arguments: {
    name: 'MCP Test Workflow',
    description: 'Created by integration test',
    nodes: [
      { id: 'node-1', type: 'llm', label: 'Generate Text', config: { provider: 'anthropic', model: 'claude-sonnet-4-6', userPrompt: 'test', promptFromInput: false }, position: { x: 0, y: 0 } },
      { id: 'node-2', type: 'image_generation', label: 'Generate Image', config: { model: 'nano-banana-2', promptFromInput: true }, position: { x: 400, y: 0 } },
    ],
    edges: [{ source: 'node-1', target: 'node-2', sourceHandle: 'circle-handle', targetHandle: 'text_prompt' }],
  } } });
  const createResp = await waitForResponse();
  let createdId = '';
  if (createResp.error) {
    console.log(`✗ ERROR: ${createResp.error.message}`);
  } else {
    const result = createResp.result as { content?: Array<{ text: string }>, isError?: boolean };
    const text = result?.content?.[0]?.text || '';
    if (result?.isError) {
      console.log(`✗ TOOL ERROR: ${text}`);
    } else {
      const parsed = tryParse(text) as Record<string, unknown> | null;
      createdId = (parsed?.id as string) || '';
      console.log(`✓ SUCCESS — id=${createdId}, nodes=${parsed?.node_count}`);
    }
  }

  if (createdId) {
    console.log(`\n--- Workflow CRUD: delete_workflow ---`);
    send({ jsonrpc: '2.0', id: 31, method: 'tools/call', params: { name: 'delete_workflow', arguments: { workflow_id: createdId } } });
    const deleteResp = await waitForResponse();
    if (deleteResp.error) {
      console.log(`✗ ERROR: ${deleteResp.error.message}`);
    } else {
      const result = deleteResp.result as { content?: Array<{ text: string }>, isError?: boolean };
      const text = result?.content?.[0]?.text || '';
      if (result?.isError) {
        console.log(`✗ TOOL ERROR: ${text}`);
      } else {
        console.log(`✓ SUCCESS — ${text.substring(0, 150)}`);
      }
    }
  }

  console.log('\n=== All tests complete ===');
  proc.kill();
  process.exit(0);
}

function tryParse(s: string): unknown {
  try { return JSON.parse(s); } catch { return null; }
}

function summarize(data: unknown): string {
  if (typeof data === 'string') return data.substring(0, 150);
  if (Array.isArray(data)) return `Array(${data.length} items)`;
  if (typeof data === 'object' && data !== null) {
    const keys = Object.keys(data);
    return `{${keys.slice(0, 5).join(', ')}${keys.length > 5 ? ', ...' : ''}}`;
  }
  return String(data);
}

runTest().catch(e => { console.error('Fatal:', e); process.exit(1); });
