import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';

export function registerPrompts(server: McpServer) {
  server.prompt(
    'create_ugc_ad',
    'Full UGC ad creation pipeline: analyze product, generate script, select character, generate video, add lipsync, export',
    { product: z.string().optional().describe('Product name or URL') },
    async (args) => ({
      messages: [{
        role: 'user' as const,
        content: {
          type: 'text' as const,
          text: `Create a UGC-style video ad for: ${args.product || '[product]'}

Follow this pipeline step-by-step:

1. **Analyze Product** — Use \`analyze_product\` with the product URL or description.
2. **Generate Script** — Use \`generate_script\` with the product analysis. Target 15-30 seconds.
3. **Select Character** — Use \`list_characters\` to find a suitable AI character. If none exist, use \`generate_concepts\`.
4. **Build Video Prompt** — Use \`build_prompt\` with the character ID and scene description.
5. **Generate TTS** — Use \`text_to_speech\` to generate voiceover. Use \`list_voices\` to find a matching voice.
6. **Generate Video** — Use \`generate_video\` with the optimized prompt. Recommended: kling-3.0-standard or veo-3-fast.
7. **Add Lipsync** — Use \`generate_lipsync\` to sync lips. Recommended: sync-lipsync-2 or omnihuman-1.5.
8. **Export** — The final video URL is ready. Optionally use \`post_to_social\` to publish.

Report the total credits used and final video URL.`,
        },
      }],
    })
  );

  server.prompt(
    'batch_variations',
    'Generate multiple ad variations with different hooks, characters, and styles',
    {
      product: z.string().optional().describe('Product name'),
      count: z.string().optional().describe('Number of variations (default 3)'),
    },
    async (args) => ({
      messages: [{
        role: 'user' as const,
        content: {
          type: 'text' as const,
          text: `Generate ${args.count || '3'} ad variations for: ${args.product || '[product]'}

For each variation:
1. Use \`generate_hooks\` to get diverse hooks
2. Pick a different character from \`list_characters\`
3. Generate a unique script with each hook
4. Generate video + lipsync for each

Track credits per variation. Use budget models (veo-3-fast, sync-lipsync-2) to keep costs low.
Deliver all variation URLs at the end.`,
        },
      }],
    })
  );

  server.prompt(
    'character_onboarding',
    'Create a new AI influencer: niche validation, concept generation, bible, images, voice',
    { niche: z.string().optional().describe('Content niche') },
    async (args) => ({
      messages: [{
        role: 'user' as const,
        content: {
          type: 'text' as const,
          text: `Create a new AI influencer for the ${args.niche || '[niche]'} niche.

Pipeline:
1. Use \`generate_concepts\` with the niche to get 3 character concepts
2. Present them and pick the best one
3. Use \`create_character\` with the chosen concept
4. Use \`generate_bible\` for the full character bible
5. Use \`generate_image\` to create the character's hero image
6. Optionally \`clone_voice\` if an audio sample is provided

Deliver the final character profile with ID, images, and voice info.`,
        },
      }],
    })
  );

  server.prompt(
    'campaign_launch',
    'End-to-end campaign: create videos, set up campaign, schedule posts, track performance',
    { product: z.string().optional().describe('Product name or URL') },
    async (args) => ({
      messages: [{
        role: 'user' as const,
        content: {
          type: 'text' as const,
          text: `Launch a social media ad campaign for: ${args.product || '[product]'}

Pipeline:
1. Analyze the product with \`analyze_product\`
2. Suggest target audience with \`suggest_audience\`
3. Generate 3-5 video ads using the create_ugc_ad pipeline
4. Check connected accounts with \`list_social_accounts\`
5. Post or schedule each video with \`post_to_social\` or \`schedule_post\`
6. Report the campaign summary with all post URLs and total credits used.`,
        },
      }],
    })
  );
}
