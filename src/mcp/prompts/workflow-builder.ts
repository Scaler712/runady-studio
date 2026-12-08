import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';

export function registerWorkflowBuilderPrompt(server: McpServer) {
  server.prompt(
    'workflow_builder',
    'Step-by-step guide to build a Runady workflow. Describe what you want and Claude will design the node graph.',
    {
      goal: z.string().optional().describe('What should the workflow do? e.g. "UGC talking head ad", "scrape IG and generate images"'),
    },
    async (args) => ({
      messages: [{
        role: 'user' as const,
        content: {
          type: 'text' as const,
          text: `Build a Runady workflow for: ${args.goal || '[describe your goal]'}

Follow these steps:

## Step 1: Plan the Pipeline
Think about what nodes are needed and in what order. Common patterns:
- **UGC Talking Head**: text source → audio_generation → lipsync ← image/video of actor
- **Text-to-Video**: llm/script → video_generation → export
- **Image-to-Video**: media(image) → video_generation(sourceType:"image_to_video") → export
- **Face Swap**: media(face) + image_generation(target) → face_swap → export
- **Scrape & Create**: scraper → llm(promptFromInput:true) → generation → export
- **Batch Variations**: text_splitter → multiple parallel generation nodes → export

## Step 2: Choose Models
Pick the right model for each generation node:
- **Video**: veo-3-quality (best), kling-3-pro (good+cheap), runway-gen4 (fast)
- **Image**: nano-banana-2 (quality), gpt-image-2 (best text rendering & faces), z-image-turbo (fast)
- **TTS**: elevenlabs (natural), minimax (multilingual), chatterbox (voice clone from audio)
- **Lipsync**: fabric-1.0 (IMAGE input, best quality), sync-lipsync-2 (VIDEO input, fast), omnihuman-1.5 (IMAGE, realistic)
- **LLM**: claude-sonnet-4-6 (best), gpt-4o (vision)

## Step 3: Design Connections
- Every edge needs sourceHandle:"circle-handle" and targetHandle matching the input slot ID
- Key slot IDs: text_prompt, text_input, source_media, video, audio, image, content, source_face, target, reference_image, script_input, image_input, goal_input, media_input, video_input, audio_input, caption, media
- Lipsync needs TWO inputs: video/image on "video" handle + audio on "audio" handle
- Face swap needs TWO inputs: face on "source_face" + target on "target" handle
- Set promptFromInput/textFromInput:true on nodes receiving upstream text

## Step 4: Build with create_workflow
Use the create_workflow tool with the planned nodes and edges.
- Give each node a unique id (e.g. "node-1", "node-2")
- Space nodes ~400px apart on x-axis
- Include all required config fields for each node type

## Step 5: Verify
After creation, use get_workflow to verify the structure looks correct.

Now design and build the workflow for: ${args.goal || '[describe your goal]'}`,
        },
      }],
    })
  );
}
