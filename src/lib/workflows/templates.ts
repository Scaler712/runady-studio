/**
 * Pre-built workflow templates for common use cases
 */

import { autoLayout } from './auto-layout';

export type TemplateCategory = 'ugc' | 'product' | 'social' | 'custom';

export interface WorkflowTemplate {
  id: string;
  name: string;
  description: string;
  category: TemplateCategory;
  thumbnail?: string;
  nodes: TemplateNode[];
  edges: TemplateEdge[];
}

interface TemplateNode {
  id: string;
  type: string;
  position: { x: number; y: number };
  label?: string;
  config?: Record<string, unknown>;
}

interface TemplateEdge {
  id: string;
  source: string;
  target: string;
  sourceHandle?: string;
  targetHandle?: string;
}

export const TEMPLATE_CATEGORIES: { value: TemplateCategory; label: string; description: string }[] = [
  { value: 'ugc', label: 'UGC', description: 'User-generated content style videos' },
  { value: 'product', label: 'Product', description: 'Product photography and showcases' },
  { value: 'social', label: 'Social', description: 'Social media content pipelines' },
  { value: 'custom', label: 'Custom', description: 'Specialized workflows' },
];

// Shared configs for the starter pipelines below.
const PRODUCT_BRIEF_PLACEHOLDER = `PRODUCT BRIEF (replace with your own)

Product: what it is, in one line
Who it is for:
Main benefit:
One concrete detail or proof point:
Offer and call to action:`;

const SCRIPT_SYSTEM =
  'You write short scripts for one person talking to camera, the way a real customer would say it. Use only facts from the connected brief. Return the spoken words only: no labels, stage directions, emojis or quotation marks, because the text goes straight to a text-to-speech voice.';

const VOICE_FROM_INPUT = {
  provider: 'elevenlabs',
  voiceId: '21m00Tcm4TlvDq8ikWAM',
  voiceName: 'Rachel',
  textSource: 'input',
  textFromInput: true,
};

const BLITZ_SCENES = [
  'a bright marble kitchen counter in morning light',
  'a minimal studio set with a soft pastel backdrop',
  'an outdoor cafe table in warm afternoon sun',
  'a cozy living room shelf with plants',
  'a clean flat-lay from above on textured linen',
];

export const WORKFLOW_TEMPLATES: WorkflowTemplate[] = [
  // UGC Video Pipeline - Full lipsync workflow
  {
    id: 'ugc-video-pipeline',
    name: 'UGC Video Pipeline',
    description: 'Generate UGC-style videos from an actor photo: script, voice and lipsync. Add your photo to the Actor Image node and your product to the brief.',
    category: 'ugc',
    nodes: [
      { id: 'runner-1', type: 'runner', position: { x: 0, y: 100 } },
      {
        id: 'brief-1',
        type: 'text_note',
        position: { x: 0, y: 250 },
        label: 'Product Brief',
        config: { content: PRODUCT_BRIEF_PLACEHOLDER, color: 'yellow' },
      },
      { id: 'media-1', type: 'media', position: { x: 250, y: 250 }, label: 'Actor Image' },
      {
        id: 'llm-1',
        type: 'llm',
        position: { x: 250, y: 0 },
        label: 'Script Writer',
        config: {
          systemPrompt: SCRIPT_SYSTEM,
          userPrompt: 'Write a 30-second UGC script for the product in the brief. Open with a hook, give two benefits, end with a call to action. Output the script only.',
        },
      },
      { id: 'audio-1', type: 'audio_generation', position: { x: 500, y: 0 }, label: 'Voice Over', config: { ...VOICE_FROM_INPUT } },
      { id: 'lipsync-1', type: 'lipsync', position: { x: 750, y: 100 }, config: { model: 'fabric-1.0', resolution: '720p' } },
      { id: 'export-1', type: 'export', position: { x: 1000, y: 100 }, config: { destination: 'library', format: 'mp4', quality: 'high' } },
    ],
    edges: [
      { id: 'e1', source: 'runner-1', target: 'llm-1', targetHandle: 'text_prompt' },
      { id: 'e2', source: 'brief-1', target: 'llm-1', targetHandle: 'text_prompt' },
      { id: 'e3', source: 'llm-1', target: 'audio-1', targetHandle: 'text_input' },
      { id: 'e4', source: 'media-1', target: 'lipsync-1', targetHandle: 'video' },
      { id: 'e5', source: 'audio-1', target: 'lipsync-1', targetHandle: 'audio' },
      { id: 'e6', source: 'lipsync-1', target: 'export-1', targetHandle: 'content' },
    ],
  },

  // Product Photo Shoot - Image generation pipeline
  {
    id: 'product-photo-shoot',
    name: 'Product Photo Shoot',
    description: 'Generate professional product images using AI. Upload your product and get studio-quality photos with custom backgrounds.',
    category: 'product',
    nodes: [
      { id: 'media-1', type: 'media', position: { x: 0, y: 50 }, label: 'Product Image' },
      {
        id: 'llm-1',
        type: 'llm',
        position: { x: 250, y: 0 },
        label: 'Prompt Generator',
        config: {
          systemPrompt: 'You are a professional product photography prompt engineer. Look at the product photo and write a detailed image generation prompt for a studio product photo. Include lighting, background, angle and styling. Output only the prompt.',
          userPrompt: 'Create an image generation prompt for a professional product photo of this product. Make it look like a high-end advertisement.',
          imageFromInput: true,
        },
      },
      {
        id: 'image-gen-1',
        type: 'image_generation',
        position: { x: 500, y: 50 },
        label: 'Studio Photo',
        config: { model: 'nano-banana-2', aspectRatio: '1:1', resolution: '4K', promptFromInput: true, imageFromInput: true, editMode: true },
      },
      { id: 'export-1', type: 'export', position: { x: 750, y: 50 }, config: { destination: 'library', format: 'png', quality: 'high' } },
    ],
    edges: [
      { id: 'e1', source: 'media-1', target: 'llm-1', targetHandle: 'image_input' },
      { id: 'e2', source: 'llm-1', target: 'image-gen-1', targetHandle: 'text_prompt' },
      { id: 'e3', source: 'media-1', target: 'image-gen-1', targetHandle: 'reference_image' },
      { id: 'e4', source: 'image-gen-1', target: 'export-1', targetHandle: 'content' },
    ],
  },

  // Hook Generator - Script generation for ads
  {
    id: 'hook-generator',
    name: 'Hook Generator',
    description: 'Generate many hook variations for your product, then polish the best ones. Describe the product in the Product Info note.',
    category: 'social',
    nodes: [
      { id: 'brief-1', type: 'text_note', position: { x: 0, y: 50 }, label: 'Product Info', config: { content: PRODUCT_BRIEF_PLACEHOLDER, color: 'yellow' } },
      {
        id: 'script-gen-1',
        type: 'script_generator',
        position: { x: 250, y: 50 },
        label: 'Hook Variations',
        config: { hookTypes: ['pain', 'benefit', 'fomo', 'question', 'story'], hooksPerType: 5, textFromInput: true },
      },
      {
        id: 'llm-1',
        type: 'llm',
        position: { x: 500, y: 50 },
        label: 'Script Polish',
        config: {
          systemPrompt: 'You are a copywriting expert. Take the provided hooks and polish them for maximum engagement. Keep them punchy and under 10 words each. Output as a numbered list.',
          userPrompt: 'Polish the hooks.',
          promptFromInput: true,
        },
      },
    ],
    edges: [
      { id: 'e1', source: 'brief-1', target: 'script-gen-1', targetHandle: 'text_prompt' },
      { id: 'e2', source: 'script-gen-1', target: 'llm-1', targetHandle: 'text_prompt' },
    ],
  },

  // Competitor Ad Research - Scrape & analyze competitor content
  {
    id: 'competitor-ad-research',
    name: 'Competitor Ad Research',
    description: 'Paste two competitor video links, transcribe them, and get an analysis with actionable insights.',
    category: 'social',
    nodes: [
      { id: 'ref-1', type: 'content_reference', position: { x: 0, y: 0 }, label: 'Competitor Video', config: { platform: 'auto' } },
      { id: 'ref-2', type: 'content_reference', position: { x: 0, y: 200 }, label: 'Second Competitor', config: { platform: 'auto' } },
      {
        id: 'llm-1',
        type: 'llm',
        position: { x: 350, y: 100 },
        label: 'Ad Analyst',
        config: {
          systemPrompt: 'You are an advertising analyst. Analyze the provided competitor ad scripts/transcripts. Identify: 1) Hook strategies used, 2) Value propositions, 3) Call-to-action patterns, 4) Emotional triggers, 5) Content structure. Provide actionable recommendations for how to create better ads.',
          userPrompt: 'Analyze the connected competitor ads.',
          promptFromInput: true,
        },
      },
    ],
    edges: [
      { id: 'e1', source: 'ref-1', target: 'llm-1', targetHandle: 'text_prompt' },
      { id: 'e2', source: 'ref-2', target: 'llm-1', targetHandle: 'text_prompt' },
    ],
  },

  // Face Swap Pipeline - Swap faces in existing video
  {
    id: 'face-swap-pipeline',
    name: 'Face Swap Pipeline',
    description: 'Upload a source face and target video, then swap faces using AI. Only use faces you have permission to use.',
    category: 'custom',
    nodes: [
      { id: 'media-face', type: 'media', position: { x: 0, y: 0 }, label: 'Source Face' },
      { id: 'media-video', type: 'media', position: { x: 0, y: 200 }, label: 'Target Video' },
      { id: 'faceswap-1', type: 'face_swap', position: { x: 300, y: 100 }, label: 'Swap Face', config: { targetType: 'video' } },
      { id: 'export-1', type: 'export', position: { x: 550, y: 100 }, config: { destination: 'library', format: 'mp4', quality: 'high' } },
    ],
    edges: [
      { id: 'e1', source: 'media-face', target: 'faceswap-1', targetHandle: 'source_face' },
      { id: 'e2', source: 'media-video', target: 'faceswap-1', targetHandle: 'target' },
      { id: 'e3', source: 'faceswap-1', target: 'export-1', targetHandle: 'content' },
    ],
  },

  // Smart Ads Generator - Full ad creation from product
  {
    id: 'smart-ads-pipeline',
    name: 'Smart Ads Generator',
    description: 'Paste a product URL in the Generate Ads node and add a product image. You get several static ad variations, saved to your library.',
    category: 'product',
    nodes: [
      { id: 'media-1', type: 'media', position: { x: 0, y: 100 }, label: 'Product Image' },
      {
        id: 'smart-ads-1',
        type: 'smart_ads_generator',
        position: { x: 300, y: 100 },
        label: 'Generate Ads',
        config: { variationCount: 5 },
      },
    ],
    edges: [{ id: 'e1', source: 'media-1', target: 'smart-ads-1', targetHandle: 'reference_image' }],
  },

  // Video Remake - Clone and remake existing video
  {
    id: 'video-remake-pipeline',
    name: 'Video Remake',
    description: 'Upload a reference video and have AI recreate it as a new original clip in your own style.',
    category: 'custom',
    nodes: [
      { id: 'media-1', type: 'media', position: { x: 0, y: 50 }, label: 'Reference Video' },
      { id: 'remake-1', type: 'video_remake', position: { x: 300, y: 50 }, label: 'Remake Video', config: { model: 'veo-3-fast', duration: 8, videoFromInput: true } },
      { id: 'export-1', type: 'export', position: { x: 600, y: 50 }, config: { destination: 'library', format: 'mp4', quality: 'high' } },
    ],
    edges: [
      { id: 'e1', source: 'media-1', target: 'remake-1', targetHandle: 'video' },
      { id: 'e2', source: 'remake-1', target: 'export-1', targetHandle: 'content' },
    ],
  },

  // AI Avatar Generator - Character creation
  {
    id: 'ai-avatar-generator',
    name: 'AI Avatar Generator',
    description: 'Generate a custom AI presenter image. Describe the person in the Character Designer node.',
    category: 'ugc',
    nodes: [
      {
        id: 'llm-1',
        type: 'llm',
        position: { x: 0, y: 50 },
        label: 'Character Designer',
        config: {
          systemPrompt: 'You are a character design expert. Write one image generation prompt for a realistic, phone-camera style portrait of an AI presenter. Include age, hair, facial features, clothing, setting and lighting. Output the prompt only.',
          userPrompt: 'Design a friendly, approachable woman in her late 20s who presents lifestyle products. She should look professional but relatable.',
        },
      },
      {
        id: 'image-gen-1',
        type: 'image_generation',
        position: { x: 300, y: 50 },
        label: 'Generate Avatar',
        config: { model: 'nano-banana-2', aspectRatio: '9:16', resolution: '2K', promptFromInput: true },
      },
      { id: 'export-1', type: 'export', position: { x: 550, y: 50 }, config: { destination: 'library', format: 'png', quality: 'high' } },
    ],
    edges: [
      { id: 'e1', source: 'llm-1', target: 'image-gen-1', targetHandle: 'text_prompt' },
      { id: 'e2', source: 'image-gen-1', target: 'export-1', targetHandle: 'content' },
    ],
  },

  // Content Repurposing Pipeline - YouTube to short-form scripts
  {
    id: 'content-repurposing-pipeline',
    name: 'Content Repurposing Pipeline',
    description: 'Turn a long YouTube video into 5 short-form scripts, each with its own voiceover.',
    category: 'social',
    nodes: [
      { id: 'runner-1', type: 'runner', position: { x: 0, y: 100 } },
      { id: 'ref-1', type: 'content_reference', position: { x: 250, y: 100 }, label: 'YouTube Video', config: { platform: 'youtube' } },
      {
        id: 'llm-1',
        type: 'llm',
        position: { x: 500, y: 100 },
        label: 'Extract Key Moments',
        config: {
          systemPrompt: 'You are a content strategist. Analyze the provided video transcript and extract the 5 most compelling, shareable moments. For each moment, give the key insight and why it would work as short-form content.',
          userPrompt: 'Extract the 5 strongest moments from the connected transcript.',
          promptFromInput: true,
        },
      },
      {
        id: 'llm-2',
        type: 'llm',
        position: { x: 750, y: 100 },
        label: 'Write 5 Short Scripts',
        config: {
          systemPrompt: SCRIPT_SYSTEM,
          userPrompt: 'Turn each of the 5 moments into a 20-second spoken script with a hook in the first sentence. Separate the scripts with a blank line. Output the 5 scripts only.',
          promptFromInput: true,
          maxTokens: 2000,
        },
      },
      { id: 'split-1', type: 'text_splitter', position: { x: 1000, y: 100 }, label: 'Split Scripts', config: { splitCount: 5, instruction: 'Each segment is one complete script. Keep the wording.' } },
      ...[1, 2, 3, 4, 5].map((i) => ({
        id: `audio-${i}`,
        type: 'audio_generation',
        position: { x: 1250, y: (i - 1) * 120 },
        label: `Voice Over ${i}`,
        config: { ...VOICE_FROM_INPUT },
      })),
    ],
    edges: [
      { id: 'e1', source: 'runner-1', target: 'ref-1', targetHandle: 'input' },
      { id: 'e2', source: 'ref-1', target: 'llm-1', targetHandle: 'text_prompt' },
      { id: 'e3', source: 'llm-1', target: 'llm-2', targetHandle: 'text_prompt' },
      { id: 'e4', source: 'llm-2', target: 'split-1', targetHandle: 'text_input' },
      ...[1, 2, 3, 4, 5].map((i) => ({ id: `e-split-${i}`, source: 'split-1', target: `audio-${i}`, sourceHandle: `output_${i}`, targetHandle: 'text_input' })),
    ],
  },

  // Product Ad Blitz - Image variations with ad copy
  {
    id: 'product-ad-blitz',
    name: 'Product Ad Blitz',
    description: 'Generate 5 product image variations in different settings, then write matching ad copy for each.',
    category: 'product',
    nodes: [
      { id: 'runner-1', type: 'runner', position: { x: 0, y: 100 } },
      { id: 'media-1', type: 'media', position: { x: 250, y: 100 }, label: 'Product Image' },
      ...BLITZ_SCENES.map((scene, i) => ({
        id: `image-gen-${i + 1}`,
        type: 'image_generation',
        position: { x: 500, y: i * 100 },
        label: `Variation ${i + 1}`,
        config: {
          model: 'nano-banana-2',
          aspectRatio: '1:1',
          resolution: '4K',
          imageFromInput: true,
          editMode: true,
          prompt: `Keep the product from the reference photo exactly as it is and place it in a new scene: ${scene}. Photorealistic advertising photo, no text.`,
        },
      })),
      {
        id: 'llm-1',
        type: 'llm',
        position: { x: 750, y: 200 },
        label: 'Write Ad Copy',
        config: {
          provider: 'openai',
          model: 'gpt-4o-mini',
          systemPrompt: 'You are a direct-response ad copywriter. For each product image provided, write a short punchy ad copy (headline + 1-2 lines). Output as a numbered list matching each image.',
          userPrompt: 'Write ad copy for each of these product images.',
          imageFromInput: true,
        },
      },
    ],
    edges: [
      { id: 'e1', source: 'runner-1', target: 'media-1', targetHandle: 'input' },
      ...BLITZ_SCENES.map((_, i) => ({ id: `e-ref-${i + 1}`, source: 'media-1', target: `image-gen-${i + 1}`, targetHandle: 'reference_image' })),
      ...BLITZ_SCENES.map((_, i) => ({ id: `e-copy-${i + 1}`, source: `image-gen-${i + 1}`, target: 'llm-1', targetHandle: 'image_input' })),
    ],
  },

  // Talking Head Factory - Avatar to lipsync video
  {
    id: 'talking-head-factory',
    name: 'Talking Head Factory',
    description: 'Create a talking head video from an avatar image and a short product brief.',
    category: 'ugc',
    nodes: [
      { id: 'runner-1', type: 'runner', position: { x: 0, y: 100 } },
      { id: 'brief-1', type: 'text_note', position: { x: 0, y: 250 }, label: 'Product Brief', config: { content: PRODUCT_BRIEF_PLACEHOLDER, color: 'yellow' } },
      { id: 'media-1', type: 'media', position: { x: 250, y: 0 }, label: 'Avatar Image' },
      {
        id: 'llm-1',
        type: 'llm',
        position: { x: 250, y: 200 },
        label: 'Script Writer',
        config: {
          systemPrompt: SCRIPT_SYSTEM,
          userPrompt: 'Write a 20-second talking-head script for the product in the brief: hook, one benefit with a concrete detail, call to action. Output the script only.',
        },
      },
      { id: 'audio-1', type: 'audio_generation', position: { x: 500, y: 200 }, label: 'Voice Over', config: { ...VOICE_FROM_INPUT } },
      { id: 'lipsync-1', type: 'lipsync', position: { x: 750, y: 100 }, label: 'Lipsync', config: { model: 'fabric-1.0', resolution: '720p' } },
      { id: 'export-1', type: 'export', position: { x: 1000, y: 100 }, config: { destination: 'library', format: 'mp4', quality: 'high' } },
    ],
    edges: [
      { id: 'e1', source: 'runner-1', target: 'llm-1', targetHandle: 'text_prompt' },
      { id: 'e2', source: 'brief-1', target: 'llm-1', targetHandle: 'text_prompt' },
      { id: 'e3', source: 'llm-1', target: 'audio-1', targetHandle: 'text_input' },
      { id: 'e4', source: 'media-1', target: 'lipsync-1', targetHandle: 'video' },
      { id: 'e5', source: 'audio-1', target: 'lipsync-1', targetHandle: 'audio' },
      { id: 'e6', source: 'lipsync-1', target: 'export-1', targetHandle: 'content' },
    ],
  },

  // Competitor Spy → Content - Scrape and generate hooks
  {
    id: 'competitor-spy-content',
    name: 'Competitor Spy → Content',
    description: 'Scrape competitor content, analyze what works, generate similar hooks.',
    category: 'social',
    nodes: [
      { id: 'runner-1', type: 'runner', position: { x: 0, y: 100 } },
      { id: 'scraper-1', type: 'instagram_scraper', position: { x: 250, y: 100 }, label: 'Scrape Competitor' },
      {
        id: 'llm-1',
        type: 'llm',
        position: { x: 500, y: 100 },
        label: 'Analyze Top Posts',
        config: {
          systemPrompt: 'You are a social media strategist. Analyze the scraped competitor posts and identify: 1) Top-performing content patterns, 2) Hook strategies used, 3) Engagement triggers, 4) Content formats that work best. Provide a detailed breakdown.',
          userPrompt: 'Analyze the connected posts.',
          promptFromInput: true,
        },
      },
      {
        id: 'script-gen-1',
        type: 'script_generator',
        position: { x: 750, y: 100 },
        label: 'Create Similar Hooks',
        config: { hookTypes: ['pain', 'benefit', 'fomo', 'question', 'story'], hooksPerType: 2, textFromInput: true },
      },
    ],
    edges: [
      { id: 'e1', source: 'runner-1', target: 'scraper-1', targetHandle: 'input' },
      { id: 'e2', source: 'scraper-1', target: 'llm-1', targetHandle: 'text_prompt' },
      { id: 'e3', source: 'llm-1', target: 'script-gen-1', targetHandle: 'text_prompt' },
    ],
  },

  // Batch Video Variations - 3 video variations with different hooks
  {
    id: 'batch-video-variations',
    name: 'Batch Video Variations',
    description: 'Run the same talking-head ad 3 times with a fresh hook each time, from one actor photo and one product brief.',
    category: 'ugc',
    nodes: [
      { id: 'runner-1', type: 'runner', position: { x: 0, y: 100 } },
      { id: 'loop-1', type: 'loop', position: { x: 250, y: 100 }, label: '3 Iterations', config: { mode: 'count', iterations: 3 } },
      { id: 'brief-1', type: 'text_note', position: { x: 250, y: 300 }, label: 'Product Brief', config: { content: PRODUCT_BRIEF_PLACEHOLDER, color: 'yellow' } },
      { id: 'media-1', type: 'media', position: { x: 750, y: 300 }, label: 'Actor Image' },
      {
        id: 'llm-1',
        type: 'llm',
        position: { x: 500, y: 100 },
        label: 'Script With A New Hook',
        config: {
          systemPrompt: SCRIPT_SYSTEM,
          userPrompt: 'Write a 20-second talking-head script for the product in the brief. Pick a different kind of hook each time (problem, result, question or confession). Output the script only.',
          temperature: 1,
        },
      },
      { id: 'audio-1', type: 'audio_generation', position: { x: 750, y: 100 }, label: 'Voice Over', config: { ...VOICE_FROM_INPUT } },
      { id: 'lipsync-1', type: 'lipsync', position: { x: 1000, y: 100 }, label: 'Lipsync', config: { model: 'fabric-1.0', resolution: '720p' } },
      { id: 'export-1', type: 'export', position: { x: 1250, y: 100 }, config: { destination: 'library', format: 'mp4', quality: 'high' } },
    ],
    edges: [
      { id: 'e1', source: 'runner-1', target: 'loop-1', targetHandle: 'input' },
      { id: 'e2', source: 'loop-1', target: 'llm-1', targetHandle: 'text_prompt' },
      { id: 'e3', source: 'brief-1', target: 'llm-1', targetHandle: 'text_prompt' },
      { id: 'e4', source: 'llm-1', target: 'audio-1', targetHandle: 'text_input' },
      { id: 'e5', source: 'media-1', target: 'lipsync-1', targetHandle: 'video' },
      { id: 'e6', source: 'audio-1', target: 'lipsync-1', targetHandle: 'audio' },
      { id: 'e7', source: 'lipsync-1', target: 'export-1', targetHandle: 'content' },
    ],
  },

  // Image Ad Creative Suite - 4 styled product images with headlines
  {
    id: 'image-ad-creative-suite',
    name: 'Image Ad Creative Suite',
    description: 'Create 4 styled product images, each with a matching headline.',
    category: 'product',
    nodes: [
      { id: 'runner-1', type: 'runner', position: { x: 0, y: 100 } },
      { id: 'media-1', type: 'media', position: { x: 250, y: 100 }, label: 'Product Photo' },
      { id: 'loop-1', type: 'loop', position: { x: 500, y: 100 }, label: '4 Styles', config: { mode: 'count', iterations: 4 } },
      {
        id: 'image-gen-1',
        type: 'image_generation',
        position: { x: 750, y: 0 },
        label: 'Styled Image',
        config: {
          model: 'nano-banana-2',
          aspectRatio: '1:1',
          resolution: '4K',
          imageFromInput: true,
          editMode: true,
          prompt: 'Keep the product from the reference photo exactly as it is. Restyle the scene as a polished social media ad image with a fresh background, color palette and lighting. Photorealistic, no text.',
        },
      },
      {
        id: 'llm-1',
        type: 'llm',
        position: { x: 1000, y: 0 },
        label: 'Generate Headline',
        config: {
          provider: 'openai',
          model: 'gpt-4o-mini',
          systemPrompt: 'You are an advertising headline writer. Generate a short, punchy headline (under 10 words) for the product image. Make it attention-grabbing and suitable for social media ads. Output only the headline text.',
          userPrompt: 'Write one headline for this image.',
          imageFromInput: true,
        },
      },
      { id: 'export-1', type: 'export', position: { x: 1000, y: 200 }, config: { destination: 'library', format: 'png', quality: 'high' } },
    ],
    edges: [
      { id: 'e1', source: 'runner-1', target: 'media-1', targetHandle: 'input' },
      { id: 'e2', source: 'media-1', target: 'loop-1', targetHandle: 'input' },
      { id: 'e3', source: 'loop-1', target: 'image-gen-1', targetHandle: 'reference_image' },
      { id: 'e4', source: 'image-gen-1', target: 'llm-1', targetHandle: 'image_input' },
      { id: 'e5', source: 'image-gen-1', target: 'export-1', targetHandle: 'content' },
    ],
  },
];

/**
 * Get templates by category
 */
export function getTemplatesByCategory(category: TemplateCategory): WorkflowTemplate[] {
  return WORKFLOW_TEMPLATES.filter((t) => t.category === category);
}

/**
 * Get a template by ID
 */
export function getTemplateById(id: string): WorkflowTemplate | undefined {
  return WORKFLOW_TEMPLATES.find((t) => t.id === id);
}

/**
 * Convert template to importable JSON format.
 * Applies auto-layout for better spacing instead of using hardcoded positions.
 */
export function templateToJSON(template: WorkflowTemplate): string {
  const positions = autoLayout(
    template.nodes.map((n) => ({ id: n.id })),
    template.edges,
  );

  return JSON.stringify({
    nodes: template.nodes.map((n) => ({
      ...n,
      position: positions[n.id] || n.position,
    })),
    edges: template.edges,
  });
}
