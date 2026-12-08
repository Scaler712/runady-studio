import { z } from 'zod';
import type { ToolContext, ToolResult } from '../../types';
import { ok, err } from '../../types';

const nodeSchema = z.object({
  id: z.string().describe('Unique node ID, e.g. "node-1", "node-2"'),
  type: z.string().describe('Node type from the catalog (see description)'),
  label: z.string().describe('Display label for this node'),
  config: z.record(z.string(), z.unknown()).default({}).describe('Node-specific configuration object'),
  position: z.object({
    x: z.number(),
    y: z.number(),
  }).describe('Canvas position { x, y }. Space nodes ~400px apart horizontally.'),
});

const edgeSchema = z.object({
  source: z.string().describe('Source node ID'),
  target: z.string().describe('Target node ID'),
  sourceHandle: z.string().default('circle-handle').describe('Always "circle-handle" (the output port)'),
  targetHandle: z.string().describe('Input slot ID on the target node (e.g. "text_input", "video", "audio", "content")'),
});

export const createWorkflowSchema = z.object({
  name: z.string().describe('Workflow name'),
  description: z.string().optional().describe('Workflow description'),
  nodes: z.array(nodeSchema).describe('Array of node definitions'),
  edges: z.array(edgeSchema).default([]).describe('Array of edge connections between nodes'),
});

// ---------------------------------------------------------------------------
// Comprehensive description — this IS the workflow building guide for Claude
// ---------------------------------------------------------------------------

export const createWorkflowDescription = `Create a workflow from a JSON node/edge definition. Free — no credits charged.

## NODE FORMAT
Each node: { id, type, label, config, position: {x,y} }
Space nodes ~400px apart horizontally, ~200px vertically.

## EDGE FORMAT
Each edge: { source, target, sourceHandle: "circle-handle", targetHandle: "<slot_id>" }
- sourceHandle is ALWAYS "circle-handle" (every node has one output port)
- targetHandle MUST match an inputSlot id on the target node (listed below)

## NODE CATALOG — type, output, inputSlots, key config fields

### INPUT NODES
- **media** → outputs: image | video | audio
  inputSlots: [input(any)]
  config: { mediaItems: [{id,url,name,type}], selectionMode: "round_robin"|"sequential"|"random" }

- **text_note** → outputs: text (no execution needed — content IS output)
  config: { content: "your text here", fontSize: "sm"|"base"|"lg", color: "yellow"|"blue"|"green"|"pink"|"gray" }

- **file** → outputs: text
  inputSlots: [input(any)]
  config: { fileUrl: "url", fileType: "pdf"|"txt"|"md"|"docx"|"csv"|"auto" }

### SCRAPING NODES (all output: text)
- **content_reference** — inputSlots: [input(any)], config: { url, platform: "auto"|"youtube"|"tiktok"|"instagram"|"web" }
- **youtube_scraper** — inputSlots: [input(any)], config: { url, transcribe: true, summarize: false }
- **tiktok_scraper** — inputSlots: [input(any)], config: { url, transcribe: true }
- **instagram_scraper** — inputSlots: [input(any)], config: { url, contentType: "auto"|"reel"|"post"|"profile" }
- **web_scraper** — inputSlots: [input(any)], config: { url, extractionMode: "full_text"|"article_only" }

### GENERATION NODES
- **llm** → outputs: text
  inputSlots: [text_prompt(text|any), image_input(image)]
  config: { provider: "anthropic"|"openai", model: "claude-sonnet-4-6"|"gpt-4o", systemPrompt, userPrompt, temperature: 0.7, maxTokens: 1000, promptFromInput: true|false, imageFromInput: false }

- **script_generator** → outputs: text
  inputSlots: [text_prompt(text|any)]
  config: { productDescription, targetAudience, hookTypes: ["pain","benefit","fomo","question","story"], hooksPerType: 5, textFromInput: false }

- **image_generation** → outputs: image
  inputSlots: [text_prompt(text|any), reference_image(image)]
  config: { model: "nano-banana-2"|"gpt-image-2"|"z-image-turbo", prompt, aspectRatio: "9:16"|"16:9"|"1:1", quality?: "low"|"medium"|"high" (gpt-image-2 only), promptFromInput: true|false }

- **video_generation** → outputs: video
  inputSlots: [text_prompt(text|any), source_media(image|video)]
  config: { model: "veo-3-quality"|"veo-3-fast"|"kling-3-pro"|"kling-3-standard"|"runway-gen4"|"hailuo-02-pro"|"seedance-pro", prompt, duration: 5|8|10, aspectRatio: "16:9"|"9:16"|"1:1", sourceType: "text_to_video"|"image_to_video", generateAudio: true|false }

- **audio_generation** → outputs: audio
  inputSlots: [text_input(text|any)]
  config: { provider: "elevenlabs"|"minimax"|"chatterbox", voiceId, voiceName, textSource: "input"|"template", textTemplate: "", stability: 0.5, similarityBoost: 0.75, textFromInput: true }
  NOTE: Set textFromInput:true when connected to upstream text. Use list_voices MCP tool to find voiceId.

- **agent** → outputs: any
  inputSlots: [goal_input(text|any), media_input(image|video)]
  config: { provider: "anthropic", model: "claude-sonnet-4-6", goal, mode: "script_writer"|"prompt_variation"|"image_agent"|"clean_prompting", maxIterations: 5 }

- **smart_ads_generator** → outputs: image
  inputSlots: [text_prompt(text|any), reference_image(image)]
  config: { sourceMode: "url"|"manual", productUrl, variationCount: 1-6, aspectRatio, autoExportToLibrary: true }

- **ugc_generator** → outputs: video (all-in-one: TTS → Lipsync → optional Upscale)
  inputSlots: [script_input(text|any), image_input(image)]
  config: { actorImageUrl, actorName, script, scriptFromInput: true, ttsProvider: "elevenlabs"|"chatterbox", voiceId, voiceName, lipsyncModel: "fabric-1.0"|"omnihuman-1.5"|"sync-lipsync-2", lipsyncResolution: "720p"|"1080p", enableUpscale: false }

### PROCESSING NODES
- **lipsync** → outputs: video
  inputSlots: [video(video|image), audio(audio)] ← BOTH required!
  config: { model: "sync-lipsync-2"|"sync-lipsync-2-pro"|"fabric-1.0"|"omnihuman-1.5"|"pixverse", resolution: "720p"|"1080p", syncMode: "cut_off"|"loop"|"bounce" }
  NOTE: fabric-1.0 & omnihuman-1.5 accept IMAGE input. sync-* & pixverse need VIDEO.

- **face_swap** → outputs: image
  inputSlots: [source_face(image), target(image|video)] ← BOTH required!
  config: { sourceType: "upstream", targetType: "image"|"video", enhanceFace: true, similarity: 0.8 }

- **upscaler** → outputs: image
  inputSlots: [image(image)]
  config: { engine: "fal-esrgan"|"wavespeed-ultimate", scale: 2|4, model: "real-esrgan", targetResolution: "2k"|"4k" }

- **video_extend** → outputs: video
  inputSlots: [video(video), text_prompt(text|any)]
  config: { prompt, duration: "5s"|"7s"|"10s", resolution: "720p"|"1080p" }

- **assembly** → outputs: video (merge multiple videos)
  inputSlots: [video(video, multiple:true)]
  config: { resolution: "portrait_16_9"|"landscape_16_9"|"square_hd" }

- **audio_video_merge** → outputs: video
  inputSlots: [video_input(video), audio_input(audio)]
  config: { startOffset: 0 }

- **voice_isolate** → outputs: audio
  inputSlots: [media_input(video|audio)]
  config: {}

- **voice_clone** → outputs: any (creates a voice, not media)
  inputSlots: [audio_input(audio)]
  config: { voiceName, provider: "elevenlabs"|"minimax", removeBackgroundNoise: false }

- **mirage** → outputs: video
  inputSlots: [video(video), image(image), audio(audio), text(text|any)]
  config: { mode: "captions"|"video"|"creator"|"ads", templateId (for captions), model (for video) }

- **text_splitter** → outputs: text (multiple output slots: output_1..output_5)
  inputSlots: [text_input(text|any)]
  config: { instruction, splitCount: 3, provider: "anthropic", model: "claude-sonnet-4-6" }
  outputSlots: output_1, output_2, output_3, output_4, output_5 — use as sourceHandle instead of circle-handle

- **video_clone** → outputs: video
  inputSlots: [video(video), avatar(image)]
  config: { characterOrientation: "image"|"video", prompt, videoFromInput: true, avatarFromInput: true }

- **video_remake** → outputs: video
  inputSlots: [video(video)]
  config: { model: "veo-3-fast", duration: 8, aspectRatio: "9:16", videoFromInput: true }

- **influencer_swap** → outputs: image
  inputSlots: [reference_image(image)]
  config: { profiles: ["@username"], generationModel: "z-image-turbo", aspectRatio: "9:16" }

### CONTROL NODES
- **runner** → outputs: any (workflow trigger, place at start)
  config: { mode: "manual"|"scheduled", maxIterations: 1, timeout: 300 }
- **loop** → inputSlots: [input(any)], config: { mode: "count"|"array", iterations: 3, maxConcurrent: 1 }
- **conditional** → inputSlots: [input(any)], outputSlots: [true, false], config: { mode: "expression"|"contains", field, compareValue }
- **delay** → inputSlots: [input(any)], config: { duration: 5, unit: "seconds"|"minutes"|"hours" }
- **webhook** → inputSlots: [input(any)], config: { url, method: "POST", headers: {}, bodyTemplate: "{}" }
- **approval_gate** → inputSlots: [input(any)], config: { message, autoApproveAfter: 0 }
- **chat** → inputSlots: [context(any)], config: { provider: "anthropic", model: "claude-sonnet-4-6", systemPrompt }

### OUTPUT NODES
- **export** (save to library) → inputSlots: [content(any)]
  config: { destination: "library", format: "mp4"|"png"|"jpg", quality: "high", fileNameTemplate: "workflow-{{date}}-{{index}}" }
  config: { platforms: ["instagram","tiktok"], postMode: "immediate"|"scheduled", caption }

## WIRING PATTERNS

### Pattern 1: Simple Text-to-Video (2 nodes)
text_note → video_generation
Use when: Quick clip, b-roll. No character consistency needed.

### Pattern 2: Image-to-Video with Character (4 nodes)
text_note(image prompt) → image_generation → video_generation ← text_note(video prompt)
Edges: text_note1→image_generation(text_prompt), image_generation→video_generation(source_media), text_note2→video_generation(text_prompt)

### Pattern 3: Subject-First Multi-Scene — CHARACTER CONSISTENCY (12+ nodes)
**Use when:** 3+ scenes featuring the SAME character. THIS IS THE CORRECT PATTERN for UGC, testimonials, multi-scene content.

Step 1: Generate ONE master reference image of the character.
Step 2: Use img2img (image_generation → image_generation via reference_image) to create scene-specific frames — same character, different pose/setting.
Step 3: Each scene frame feeds its own video_generation node.

\`\`\`
text_note(master character desc) → image_generation(MASTER REF)

image_generation(MASTER) + text_note("Same woman, standing in kitchen") → image_generation(Scene 1 frame) → video_generation ← text_note(scene 1 action)
image_generation(MASTER) + text_note("Same woman, close-up face")      → image_generation(Scene 2 frame) → video_generation ← text_note(scene 2 action)
image_generation(MASTER) + text_note("Same woman, walking outside")    → image_generation(Scene 3 frame) → video_generation ← text_note(scene 3 action)

All video_generations → assembly → export
\`\`\`

Key edges for img2img: image_generation(MASTER)→image_generation(SceneN)(targetHandle:"reference_image"), text_note(edit)→image_generation(SceneN)(targetHandle:"text_prompt")
Scene image nodes: config.imageFromInput=true, config.promptFromInput=true

**WHY this pattern:** Using ONE image for ALL scenes = same pose, same framing every time. With img2img scene frames, each scene starts from the RIGHT frame — same character, correct composition.

### Pattern 4: Podcast / Dialogue — VOICE CONSISTENCY (17+ nodes)
**Use when:** Character talks across multiple scenes. Needs consistent voice + lip-sync.

\`\`\`
media(brand kit character image) + text_note(scene edit) → image_generation(scene frame) → video_generation
text_note(dialogue script) → audio_generation(voiceId=character_voice, textFromInput:true) → lipsync ← video_generation output
\`\`\`

OR for Kling 3.0 with native voice control:
\`\`\`
text_note(video prompt with <<<voice_1>>> tags) → video_generation(model:"kling-3-pro", voiceControl:true, voiceIds:[{id:"voice_id",label:"voice_1"}])
\`\`\`

**Key rules:**
- Same voiceId across ALL audio_generation nodes for the same speaker
- audio_generation needs textFromInput:true when connected to upstream text
- For Kling voice control: use <<<voice_1>>> in prompt, set voiceControl:true with voiceIds

### Pattern 5: UGC Talking Head (Script → TTS → Lipsync)
text_note("script") → audio_generation(textFromInput:true) → lipsync ← media(actor image)
Edges: text_note→audio_generation(targetHandle:"text_input"), media→lipsync(targetHandle:"video"), audio_generation→lipsync(targetHandle:"audio")

### Pattern 6: Face Swap Pipeline
media(face) → face_swap ← image_generation(target image)
Edges: media→face_swap(targetHandle:"source_face"), image_generation→face_swap(targetHandle:"target")

### Pattern 7: Batch Content (Scrape → LLM → Generate)
instagram_scraper → llm(promptFromInput:true) → image_generation(promptFromInput:true) → export
Edges: scraper→llm(targetHandle:"text_prompt"), llm→image_generation(targetHandle:"text_prompt"), image_generation→export(targetHandle:"content")

## POSITION LAYOUT
- Horizontal: 600px between columns (left to right)
- Vertical: 500px between parallel scene tracks
- textCardNode sits directly LEFT of the node it feeds, on the SAME row
- Column order: text_note(x=0) → image_generation(x=600) → text_note_edit(x=1200) → image_generation_scene(x=1800) → video_generation(x=2400) → assembly(x=3000) → export(x=3600)

## COMMON MISTAKES
- Missing targetHandle: ALWAYS specify targetHandle matching the slot id
- Wrong lipsync input: fabric-1.0/omnihuman-1.5 need IMAGE, sync-*/pixverse need VIDEO
- Lipsync needs BOTH video AND audio connected to separate handles
- audio_generation needs textFromInput:true when getting text from upstream
- video_generation sourceType must be "image_to_video" when source_media is connected
- script_generator outputs text, NOT audio — pipe through audio_generation for speech
- sourceHandle is ALWAYS "circle-handle" (except text_splitter which uses output_1..output_5)
- For character consistency: NEVER generate a new character per scene. Use Pattern 3 with ONE master reference and img2img per scene.
- For voice consistency: Use the SAME voiceId across all audio_generation nodes for one speaker.`;

export async function createWorkflowHandler(args: z.infer<typeof createWorkflowSchema>, ctx: ToolContext): Promise<ToolResult> {
  try {
    // Build React Flow-compatible nodes
    const nodes = args.nodes.map((n) => ({
      id: n.id,
      type: n.type,
      position: n.position,
      data: {
        type: n.type,
        label: n.label,
        config: n.config,
        isConfigured: Object.keys(n.config).length > 0,
      },
    }));

    // Build edges with proper styling
    const edges = args.edges.map((e, i) => ({
      id: `edge-${i + 1}`,
      source: e.source,
      target: e.target,
      sourceHandle: e.sourceHandle || 'circle-handle',
      targetHandle: e.targetHandle,
      type: 'animated' as const,
      animated: false,
      style: { stroke: '#636363', strokeWidth: 2 },
    }));

    const { data, error } = await ctx.supabase
      .from('workflows')
      .insert({
        name: args.name,
        description: args.description || null,
        nodes,
        edges,
        user_id: ctx.userId,
        workspace_id: ctx.workspaceId,
      })
      .select('id, name, created_at')
      .single();

    if (error) throw new Error(error.message);

    return ok({
      id: data.id,
      name: data.name,
      created_at: data.created_at,
      node_count: nodes.length,
      edge_count: edges.length,
    });
  } catch (e) {
    return err(e instanceof Error ? e.message : 'Failed to create workflow');
  }
}
