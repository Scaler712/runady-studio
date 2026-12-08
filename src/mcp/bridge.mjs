#!/usr/bin/env node
/**
 * Raw JSON-RPC proxy: SSE (remote) ↔ stdio (Claude Desktop).
 * Forwards all messages bidirectionally without re-registering tools.
 * This preserves exact tool schemas from the remote server.
 */
import { SSEClientTransport } from '@modelcontextprotocol/sdk/client/sse.js';

const SSE_URL = process.env.RUNADY_MCP_URL || 'http://localhost:3001/sse';
const TOKEN = process.env.RUNADY_MCP_TOKEN;

if (!TOKEN) {
  process.stderr.write('Error: RUNADY_MCP_TOKEN environment variable required\n');
  process.exit(1);
}

async function main() {
  // Connect to remote SSE server
  const sseTransport = new SSEClientTransport(
    new URL(SSE_URL),
    {
      requestInit: {
        headers: {
          'Authorization': `Bearer ${TOKEN}`,
        },
      },
    }
  );

  await sseTransport.start();
  process.stderr.write(`[runady-bridge] Connected to ${SSE_URL}\n`);

  // Read stdin line by line (JSON-RPC messages from Claude Desktop)
  let buffer = '';
  process.stdin.setEncoding('utf8');

  process.stdin.on('data', (chunk) => {
    buffer += chunk;
    // JSON-RPC over stdio uses newline-delimited JSON
    let newlineIdx;
    while ((newlineIdx = buffer.indexOf('\n')) !== -1) {
      const line = buffer.slice(0, newlineIdx).trim();
      buffer = buffer.slice(newlineIdx + 1);
      if (line) {
        handleClientMessage(line);
      }
    }
  });

  // Forward messages from remote SSE to stdout (Claude Desktop)
  sseTransport.onmessage = (message) => {
    const json = JSON.stringify(message);
    process.stdout.write(json + '\n');
  };

  sseTransport.onclose = () => {
    process.stderr.write('[runady-bridge] SSE connection closed\n');
    process.exit(0);
  };

  sseTransport.onerror = (err) => {
    process.stderr.write(`[runady-bridge] SSE error: ${err}\n`);
  };

  async function handleClientMessage(line) {
    try {
      const message = JSON.parse(line);
      // Forward to remote SSE server
      await sseTransport.send(message);
    } catch (e) {
      process.stderr.write(`[runady-bridge] Error forwarding message: ${e.message}\n`);
    }
  }

  process.stderr.write(`[runady-bridge] Stdio bridge ready\n`);
}

main().catch((e) => {
  process.stderr.write(`[runady-bridge] Fatal: ${e.message}\n`);
  process.exit(1);
});
