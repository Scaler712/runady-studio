import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { SSEServerTransport } from '@modelcontextprotocol/sdk/server/sse.js';
import express from 'express';
import cors from 'cors';
import { authenticateToken, extractBearerToken } from './auth';
import type { ToolContext, ToolResult } from './types';
import { err } from './types';

// Phase 1: Workspace tools
import { accountInfoSchema, accountInfoDescription, accountInfoHandler } from './tools/workspace/account-info';
import { listApiKeysSchema, listApiKeysDescription, listApiKeysHandler } from './tools/workspace/list-api-keys';

// Phase 2: Generation tools
import { generateVideoSchema, generateVideoDescription, generateVideoHandler } from './tools/generation/generate-video';
import { generateImageSchema, generateImageDescription, generateImageHandler } from './tools/generation/generate-image';
import { textToSpeechSchema, textToSpeechDescription, textToSpeechHandler } from './tools/generation/text-to-speech';
import { generateLipsyncSchema, generateLipsyncDescription, generateLipsyncHandler } from './tools/generation/generate-lipsync';
import { faceSwapSchema, faceSwapDescription, faceSwapHandler } from './tools/generation/face-swap';
import { upscaleSchema, upscaleDescription, upscaleHandler } from './tools/generation/upscale';
import { removeBackgroundSchema, removeBackgroundDescription, removeBackgroundHandler } from './tools/generation/remove-background';
import { checkStatusSchema, checkStatusDescription, checkStatusHandler } from './tools/generation/check-status';

// Phase 3: Character & Voice tools
import { listCharactersSchema, listCharactersDescription, listCharactersHandler } from './tools/characters/list-characters';
import { getCharacterSchema, getCharacterDescription, getCharacterHandler } from './tools/characters/get-character';
import { createCharacterSchema, createCharacterDescription, createCharacterHandler } from './tools/characters/create-character';
import { generateConceptsSchema, generateConceptsDescription, generateConceptsHandler } from './tools/characters/generate-concepts';
import { generateBibleSchema, generateBibleDescription, generateBibleHandler } from './tools/characters/generate-bible';
import { buildPromptSchema, buildPromptDescription, buildPromptHandler } from './tools/characters/build-prompt';
import { listVoicesSchema, listVoicesDescription, listVoicesHandler } from './tools/voices/list-voices';
import { cloneVoiceSchema, cloneVoiceDescription, cloneVoiceHandler } from './tools/voices/clone-voice';

// Phase 4: Script & Content tools
import { generateScriptSchema, generateScriptDescription, generateScriptHandler } from './tools/scripts/generate-script';
import { generateHooksSchema, generateHooksDescription, generateHooksHandler } from './tools/scripts/generate-hooks';
import { listScriptsSchema, listScriptsDescription, listScriptsHandler } from './tools/scripts/list-scripts';
import { analyzeProductSchema, analyzeProductDescription, analyzeProductHandler } from './tools/scripts/analyze-product';
import { suggestAudienceSchema, suggestAudienceDescription, suggestAudienceHandler } from './tools/scripts/suggest-audience';
import { enhancePromptSchema, enhancePromptDescription, enhancePromptHandler } from './tools/scripts/enhance-prompt';

// Phase 5: Workflow tools
import { listWorkflowsSchema, listWorkflowsDescription, listWorkflowsHandler } from './tools/workflows/list-workflows';
import { getWorkflowSchema, getWorkflowDescription, getWorkflowHandler } from './tools/workflows/get-workflow';
import { runWorkflowSchema, runWorkflowDescription, runWorkflowHandler } from './tools/workflows/run-workflow';
import { runAutomationSchema, runAutomationDescription, runAutomationHandler } from './tools/workflows/run-automation';
import { checkRunStatusSchema, checkRunStatusDescription, checkRunStatusHandler } from './tools/workflows/check-run-status';
import { listTemplatesSchema, listTemplatesDescription, listTemplatesHandler } from './tools/workflows/list-templates';
import { runTemplateSchema, runTemplateDescription, runTemplateHandler } from './tools/workflows/run-template';
import { createWorkflowSchema, createWorkflowDescription, createWorkflowHandler } from './tools/workflows/create-workflow';
import { updateWorkflowSchema, updateWorkflowDescription, updateWorkflowHandler } from './tools/workflows/update-workflow';
import { deleteWorkflowSchema, deleteWorkflowDescription, deleteWorkflowHandler } from './tools/workflows/delete-workflow';
import { searchSkillsSchema, searchSkillsDescription, searchSkillsHandler } from './tools/workflows/search-skills';
import {
  cloneTemplateSchema,
  cloneTemplateDescription,
  cloneTemplateHandler,
  listWorkflowTemplatesSchema,
  listWorkflowTemplatesDescription,
  listWorkflowTemplatesHandler,
} from './tools/workflows/clone-template';

// Phase 6: Media tools
import { listMediaSchema, listMediaDescription, listMediaHandler } from './tools/media/list-media';
import { uploadMediaSchema, uploadMediaDescription, uploadMediaHandler } from './tools/media/upload-media';
import { getMediaSchema, getMediaDescription, getMediaHandler } from './tools/media/get-media';
import { getBrandKitSchema, getBrandKitDescription, getBrandKitHandler } from './tools/brand/get-brand-kit';
import { editBrandKitSchema, editBrandKitDescription, editBrandKitHandler } from './tools/brand/edit-brand-kit';
import { listOperatorsSchema, listOperatorsDescription, listOperatorsHandler } from './tools/operators/list-operators';
import { getOperatorSchema, getOperatorDescription, getOperatorHandler } from './tools/operators/get-operator';
import { saveOperatorSchema, saveOperatorDescription, saveOperatorHandler } from './tools/operators/save-operator';

// Phase 7: Research tools
import { scrapeInstagramSchema, scrapeInstagramDescription, scrapeInstagramHandler } from './tools/research/scrape-instagram';
import { scrapeTiktokSchema, scrapeTiktokDescription, scrapeTiktokHandler } from './tools/research/scrape-tiktok';
import { scrapeYoutubeSchema, scrapeYoutubeDescription, scrapeYoutubeHandler } from './tools/research/scrape-youtube';
import { webSearchSchema, webSearchDescription, webSearchHandler } from './tools/research/web-search';

// Phase 8: Resources & Prompts
import { registerResources } from './resources/models';
import { registerPricingResource } from './resources/pricing';
import { registerNodeTypesResource } from './resources/node-types';
import { registerPrompts } from './prompts/create-ugc-ad';
import { registerWorkflowBuilderPrompt } from './prompts/workflow-builder';

// ---------------------------------------------------------------------------
// Server setup
// ---------------------------------------------------------------------------

const TOOL_COUNT = 49;
const VERSION = '1.0.0';

function createMcpServer(): { server: McpServer; setStdioContext: (ctx: ToolContext) => void } {
  const server = new McpServer({
    name: 'runady',
    version: VERSION,
  });

  // Auth context: stdio mode uses a single context, SSE uses per-session contexts
  const sseContextMap = new Map<string, ToolContext>();
  let stdioContext: ToolContext | null = null;

  function withCtx(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    handler: (args: any, ctx: ToolContext) => Promise<ToolResult>
  ) {
    return async (args: Record<string, unknown>, extra: { sessionId?: string }) => {
      const ctx = stdioContext || (extra.sessionId ? sseContextMap.get(extra.sessionId) : null);
      if (!ctx) {
        return err('Not authenticated. Please provide a valid Bearer token.');
      }
      try {
        return await handler(args, ctx);
      } catch (e) {
        return err(e instanceof Error ? e.message : 'Tool execution failed');
      }
    };
  }

  // ----- Phase 1: Workspace tools -----

  server.tool('account_info', accountInfoDescription, accountInfoSchema.shape, withCtx(accountInfoHandler));
  server.tool('list_api_keys', listApiKeysDescription, listApiKeysSchema.shape, withCtx(listApiKeysHandler));

  // ----- Phase 2: Generation tools -----
  server.tool('generate_video', generateVideoDescription, generateVideoSchema.shape, withCtx(generateVideoHandler));
  server.tool('generate_image', generateImageDescription, generateImageSchema.shape, withCtx(generateImageHandler));
  server.tool('text_to_speech', textToSpeechDescription, textToSpeechSchema.shape, withCtx(textToSpeechHandler));
  server.tool('generate_lipsync', generateLipsyncDescription, generateLipsyncSchema.shape, withCtx(generateLipsyncHandler));
  server.tool('face_swap', faceSwapDescription, faceSwapSchema.shape, withCtx(faceSwapHandler));
  server.tool('upscale', upscaleDescription, upscaleSchema.shape, withCtx(upscaleHandler));
  server.tool('remove_background', removeBackgroundDescription, removeBackgroundSchema.shape, withCtx(removeBackgroundHandler));
  server.tool('check_status', checkStatusDescription, checkStatusSchema.shape, withCtx(checkStatusHandler));

  // ----- Phase 3: Character & Voice tools -----
  server.tool('list_characters', listCharactersDescription, listCharactersSchema.shape, withCtx(listCharactersHandler));
  server.tool('get_character', getCharacterDescription, getCharacterSchema.shape, withCtx(getCharacterHandler));
  server.tool('create_character', createCharacterDescription, createCharacterSchema.shape, withCtx(createCharacterHandler));
  server.tool('generate_concepts', generateConceptsDescription, generateConceptsSchema.shape, withCtx(generateConceptsHandler));
  server.tool('generate_bible', generateBibleDescription, generateBibleSchema.shape, withCtx(generateBibleHandler));
  server.tool('build_prompt', buildPromptDescription, buildPromptSchema.shape, withCtx(buildPromptHandler));
  server.tool('list_voices', listVoicesDescription, listVoicesSchema.shape, withCtx(listVoicesHandler));
  server.tool('clone_voice', cloneVoiceDescription, cloneVoiceSchema.shape, withCtx(cloneVoiceHandler));

  // ----- Phase 4: Script & Content tools -----
  server.tool('generate_script', generateScriptDescription, generateScriptSchema.shape, withCtx(generateScriptHandler));
  server.tool('generate_hooks', generateHooksDescription, generateHooksSchema.shape, withCtx(generateHooksHandler));
  server.tool('list_scripts', listScriptsDescription, listScriptsSchema.shape, withCtx(listScriptsHandler));
  server.tool('analyze_product', analyzeProductDescription, analyzeProductSchema.shape, withCtx(analyzeProductHandler));
  server.tool('suggest_audience', suggestAudienceDescription, suggestAudienceSchema.shape, withCtx(suggestAudienceHandler));
  server.tool('enhance_prompt', enhancePromptDescription, enhancePromptSchema.shape, withCtx(enhancePromptHandler));

  // ----- Phase 5: Workflow tools -----
  server.tool('list_workflows', listWorkflowsDescription, listWorkflowsSchema.shape, withCtx(listWorkflowsHandler));
  server.tool('get_workflow', getWorkflowDescription, getWorkflowSchema.shape, withCtx(getWorkflowHandler));
  server.tool('run_workflow', runWorkflowDescription, runWorkflowSchema.shape, withCtx(runWorkflowHandler));
  server.tool('run_automation', runAutomationDescription, runAutomationSchema.shape, withCtx(runAutomationHandler));
  server.tool('check_run_status', checkRunStatusDescription, checkRunStatusSchema.shape, withCtx(checkRunStatusHandler));
  server.tool('list_templates', listTemplatesDescription, listTemplatesSchema.shape, withCtx(listTemplatesHandler));
  server.tool('run_template', runTemplateDescription, runTemplateSchema.shape, withCtx(runTemplateHandler));
  server.tool('create_workflow', createWorkflowDescription, createWorkflowSchema.shape, withCtx(createWorkflowHandler));
  server.tool('update_workflow', updateWorkflowDescription, updateWorkflowSchema.shape, withCtx(updateWorkflowHandler));
  server.tool('delete_workflow', deleteWorkflowDescription, deleteWorkflowSchema.shape, withCtx(deleteWorkflowHandler));
  server.tool('search_skills', searchSkillsDescription, searchSkillsSchema.shape, withCtx(searchSkillsHandler));
  server.tool('list_workflow_templates', listWorkflowTemplatesDescription, listWorkflowTemplatesSchema.shape, withCtx(listWorkflowTemplatesHandler));
  server.tool('clone_template', cloneTemplateDescription, cloneTemplateSchema.shape, withCtx(cloneTemplateHandler));

  // ----- Phase 6: Media tools -----
  server.tool('list_media', listMediaDescription, listMediaSchema.shape, withCtx(listMediaHandler));
  server.tool('upload_media', uploadMediaDescription, uploadMediaSchema.shape, withCtx(uploadMediaHandler));
  server.tool('get_media', getMediaDescription, getMediaSchema.shape, withCtx(getMediaHandler));

  // ----- Brand Kit -----
  server.tool('get_brand_kit', getBrandKitDescription, getBrandKitSchema.shape, withCtx(getBrandKitHandler));
  server.tool('edit_brand_kit', editBrandKitDescription, editBrandKitSchema.shape, withCtx(editBrandKitHandler));

  // ----- Operators (reusable AI workers) -----
  server.tool('list_operators', listOperatorsDescription, listOperatorsSchema.shape, withCtx(listOperatorsHandler));
  server.tool('get_operator', getOperatorDescription, getOperatorSchema.shape, withCtx(getOperatorHandler));
  server.tool('save_operator', saveOperatorDescription, saveOperatorSchema.shape, withCtx(saveOperatorHandler));

  // ----- Phase 7: Research tools -----
  server.tool('scrape_instagram', scrapeInstagramDescription, scrapeInstagramSchema.shape, withCtx(scrapeInstagramHandler));
  server.tool('scrape_tiktok', scrapeTiktokDescription, scrapeTiktokSchema.shape, withCtx(scrapeTiktokHandler));
  server.tool('scrape_youtube', scrapeYoutubeDescription, scrapeYoutubeSchema.shape, withCtx(scrapeYoutubeHandler));
  server.tool('web_search', webSearchDescription, webSearchSchema.shape, withCtx(webSearchHandler));

  // ----- Phase 8: Resources & Prompts -----
  registerResources(server);
  registerPricingResource(server);
  registerNodeTypesResource(server);
  registerPrompts(server);
  registerWorkflowBuilderPrompt(server);

  return { server, setStdioContext: (ctx: ToolContext) => { stdioContext = ctx; } };
}

// ---------------------------------------------------------------------------
// Transport: stdio or SSE
// ---------------------------------------------------------------------------

async function main() {
  const useStdio = process.argv.includes('--stdio');

  if (useStdio) {
    // stdio mode: single server instance, authenticate once via env var
    const { server, setStdioContext } = createMcpServer();
    const token = process.env.RUNADY_AUTH_TOKEN;
    if (!token) {
      console.error('Set RUNADY_AUTH_TOKEN environment variable for stdio mode');
      process.exit(1);
    }

    try {
      const ctx = await authenticateToken(token);
      setStdioContext(ctx);
    } catch (e) {
      console.error('Auth failed:', e instanceof Error ? e.message : e);
      process.exit(1);
    }

    const transport = new StdioServerTransport();
    await server.connect(transport);
    console.error(`[runady-mcp] Connected via stdio (${TOOL_COUNT} tools)`);
  } else {
    // SSE mode: Express HTTP server — NEW McpServer per connection
    const app = express();
    app.use(cors());
    app.use(express.json({ limit: '10mb' }));

    const PORT = parseInt(process.env.PORT || process.env.MCP_PORT || '3001', 10);
    const sessions = new Map<string, { transport: SSEServerTransport; server: McpServer }>();

    app.get('/health', (_req, res) => {
      res.json({ status: 'ok', tools: TOOL_COUNT, version: VERSION });
    });

    // Handle OAuth discovery requests from mcp-remote — return proper JSON errors
    app.post('/register', (_req, res) => {
      res.status(404).json({ error: 'OAuth not supported. Use Bearer token auth.' });
    });
    app.get('/.well-known/oauth-authorization-server', (_req, res) => {
      res.status(404).json({ error: 'OAuth not supported' });
    });
    app.get('/.well-known/openid-configuration', (_req, res) => {
      res.status(404).json({ error: 'OAuth not supported' });
    });

    app.get('/sse', async (req, res) => {
      const token = extractBearerToken(req.headers.authorization as string);
      if (!token) {
        res.status(401).json({ error: 'Bearer token required' });
        return;
      }

      let ctx: ToolContext;
      try {
        ctx = await authenticateToken(token);
      } catch (e) {
        res.status(401).json({ error: e instanceof Error ? e.message : 'Auth failed' });
        return;
      }

      // Create a fresh McpServer for this connection
      const { server, setStdioContext } = createMcpServer();
      setStdioContext(ctx); // reuse stdioContext slot for per-session context

      const transport = new SSEServerTransport('/messages', res);
      sessions.set(transport.sessionId, { transport, server });

      // SSE keep-alive heartbeat — prevents proxy/load-balancer timeouts
      const heartbeat = setInterval(() => {
        try {
          if (!res.writableEnded) {
            res.write(': heartbeat\n\n');
          }
        } catch {
          clearInterval(heartbeat);
        }
      }, 25_000); // every 25s (proxy idle timeouts are often 60-120s)

      res.on('close', () => {
        clearInterval(heartbeat);
        sessions.delete(transport.sessionId);
      });

      await server.connect(transport);
    });

    app.post('/messages', async (req, res) => {
      const sessionId = req.query.sessionId as string;
      const session = sessions.get(sessionId);
      if (!session) {
        // Session lost (server restart / idle timeout) — tell client to reconnect
        res.status(404).json({ error: 'Session not found. Please reconnect to /sse with your Bearer token.' });
        return;
      }
      await session.transport.handlePostMessage(req, res);
    });

    // ── Color Grade endpoint (needs ffmpeg on the host) ──
    app.post('/color-grade', async (req, res) => {
      try {
        const { videoUrl, temperature = 0, tint = 0, saturation = 0, exposure = 0,
                contrast = 0, highlights = 0, shadows = 0, fade = 0,
                grain = 0, vignette = 0 } = req.body;

        if (!videoUrl) {
          res.status(400).json({ error: 'videoUrl is required' });
          return;
        }

        // Build filter chain
        const filters: string[] = [];

        if (temperature !== 0 || tint !== 0) {
          const parts: string[] = [];
          if (temperature !== 0) {
            const t = temperature / 100;
            parts.push(`rs=${(t * 0.15).toFixed(3)}`, `rm=${(t * 0.10).toFixed(3)}`);
            parts.push(`bs=${(-t * 0.15).toFixed(3)}`, `bm=${(-t * 0.10).toFixed(3)}`);
          }
          if (tint !== 0) {
            const g = -(tint / 100) * 0.15;
            parts.push(`gs=${g.toFixed(3)}`, `gm=${g.toFixed(3)}`);
          }
          filters.push(`colorbalance=${parts.join(':')}`);
        }

        const eqParts: string[] = [];
        if (exposure !== 0) eqParts.push(`brightness=${(exposure / 100 * 0.3).toFixed(3)}`);
        if (contrast !== 0) eqParts.push(`contrast=${(1.0 + (contrast / 100) * (contrast > 0 ? 0.5 : 0.3)).toFixed(3)}`);
        if (saturation !== 0) eqParts.push(`saturation=${Math.max(0, 1.0 + (saturation / 100) * 0.8).toFixed(3)}`);
        if (eqParts.length > 0) {
          filters.push('format=yuv420p', `eq=${eqParts.join(':')}`);
        }

        // Highlights/Shadows/Fade: use colorlevels (simpler than lutyuv, no expression parsing issues)
        if (highlights !== 0 || shadows !== 0 || fade !== 0) {
          const parts: string[] = [];
          // Fade: lift input black level (rimax raises the minimum output)
          if (fade > 0) {
            const liftR = (fade / 100) * 0.15;
            parts.push(`romin=${liftR.toFixed(3)}:gomin=${liftR.toFixed(3)}:bomin=${liftR.toFixed(3)}`);
          }
          // Shadows: raise input black point (darks become brighter)
          if (shadows > 0) {
            const sLift = (shadows / 100) * 0.12;
            parts.push(`rimin=${sLift.toFixed(3)}:gimin=${sLift.toFixed(3)}:bimin=${sLift.toFixed(3)}`);
          } else if (shadows < 0) {
            // Crush shadows: lower output min
            const sCrush = (-shadows / 100) * 0.1;
            parts.push(`romin=${(-sCrush).toFixed(3)}:gomin=${(-sCrush).toFixed(3)}:bomin=${(-sCrush).toFixed(3)}`);
          }
          // Highlights: lower input white point (brights get compressed)
          if (highlights < 0) {
            const hCompress = 1.0 + (highlights / 100) * 0.3;
            parts.push(`rimax=${hCompress.toFixed(3)}:gimax=${hCompress.toFixed(3)}:bimax=${hCompress.toFixed(3)}`);
          } else if (highlights > 0) {
            // Boost highlights: raise output max (already at 1.0, so expand range)
            const hBoost = 1.0 - (highlights / 100) * 0.15;
            parts.push(`rimax=${hBoost.toFixed(3)}:gimax=${hBoost.toFixed(3)}:bimax=${hBoost.toFixed(3)}`);
          }
          if (parts.length > 0) filters.push(`colorlevels=${parts.join(':')}`);
        }

        if (grain > 0) filters.push(`noise=alls=${Math.round((grain / 100) * 25)}`);
        if (vignette > 0) filters.push(`vignette=angle=${((vignette / 100) * 0.6).toFixed(3)}`);

        const filterChain = filters.length > 0 ? filters.join(',') : 'null';
        console.log(`[color-grade] filters: ${filterChain}`);

        // Process with ffmpeg via temp files
        const { spawn, execSync } = await import('child_process');
        const { writeFile: writeFileAsync, readFile: readFileAsync, mkdir, rm, chmod, access } = await import('fs/promises');
        const { randomUUID: uuid } = await import('crypto');
        const path = await import('path');
        const os = await import('os');

        // Ensure ffmpeg is available — download static build via Node.js if needed
        const ffmpegBin = '/tmp/ffmpeg-bin';
        try {
          await access(ffmpegBin);
          console.log('[color-grade] ffmpeg found at', ffmpegBin);
        } catch {
          console.log('[color-grade] ffmpeg not found, downloading static build...');
          // Download a lightweight static ffmpeg binary (~25MB)
          const dlUrl = 'https://github.com/eugeneware/ffmpeg-static/releases/download/b6.0/ffmpeg-linux-x64';
          const dlRes = await fetch(dlUrl, { redirect: 'follow' });
          if (!dlRes.ok) throw new Error(`Failed to download ffmpeg: ${dlRes.status}`);
          const buf = Buffer.from(await dlRes.arrayBuffer());
          await writeFileAsync(ffmpegBin, buf);
          await chmod(ffmpegBin, 0o755);
          console.log(`[color-grade] ffmpeg installed (${(buf.length / 1024 / 1024).toFixed(1)}MB)`);
        }

        const tmpDir = path.join(os.tmpdir(), `cg-${uuid()}`);
        await mkdir(tmpDir, { recursive: true });
        const inputPath = path.join(tmpDir, 'input.mp4');
        const outputPath = path.join(tmpDir, 'output.mp4');

        // Download video
        const vidRes = await fetch(videoUrl);
        if (!vidRes.ok) throw new Error(`Failed to download video: ${vidRes.status}`);
        const vidBuf = Buffer.from(await vidRes.arrayBuffer());
        await writeFileAsync(inputPath, vidBuf);

        // Run ffmpeg
        await new Promise<void>((resolve, reject) => {
          const proc = spawn(ffmpegBin, [
            '-i', inputPath,
            '-vf', filterChain,
            '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '23',
            '-c:a', 'copy',
            '-movflags', '+faststart',
            '-y', outputPath,
          ]);
          let stderr = '';
          proc.stderr.on('data', (d: Buffer) => { stderr += d.toString(); });
          proc.on('error', (err: Error) => {
            reject(new Error(`ffmpeg not found: ${err.message}. Ensure ffmpeg is installed.`));
          });
          proc.on('close', (code: number | null) => {
            if (code !== 0) reject(new Error(`ffmpeg failed (${code}): ${stderr.slice(-500)}`));
            else resolve();
          });
        });

        // Upload result to Supabase
        const { createClient } = await import('@supabase/supabase-js');
        const supabase = createClient(
          process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || '',
          process.env.SUPABASE_SERVICE_ROLE_KEY || '',
        );
        const outputBuf = await readFileAsync(outputPath);
        const storagePath = `workflow-temp/${Date.now()}-${uuid().slice(0, 8)}.mp4`;
        const { data, error } = await supabase.storage.from('Media').upload(storagePath, outputBuf, {
          contentType: 'video/mp4',
          cacheControl: '3600',
        });
        if (error) throw new Error(`Upload failed: ${error.message}`);
        const { data: urlData } = supabase.storage.from('Media').getPublicUrl(data.path);

        // Cleanup
        await rm(tmpDir, { recursive: true, force: true }).catch(() => {});

        console.log(`[color-grade] done: ${urlData.publicUrl.substring(0, 60)}...`);
        res.json({ success: true, url: urlData.publicUrl });
      } catch (err) {
        console.error('[color-grade] error:', err);
        res.status(500).json({ error: err instanceof Error ? err.message : 'Unknown error' });
      }
    });

    app.listen(PORT, () => {
      console.log(`[runady-mcp] SSE server on port ${PORT} (${TOOL_COUNT} tools)`);
    });
  }
}

main().catch((e) => {
  console.error('[runady-mcp] Fatal:', e);
  process.exit(1);
});
