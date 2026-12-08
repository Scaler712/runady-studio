import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { protectedApi, validateBody, ApiError, AuthenticatedRequest } from '@/lib/api-utils';
import {
  VideoPromptEngine,
  VideoPromptConfig,
  CustomCharacter,
} from '@/lib/video-prompt-engine';
import { getCharacterById } from '@/lib/knowledge/characters';
import { getSettingById, getLightingById, getCameraById } from '@/lib/knowledge/settings';

// ============================================
// VALIDATION SCHEMAS
// ============================================

const customCharacterSchema = z.object({
  faceShape: z.string().optional(),
  eyes: z.string().optional(),
  nose: z.string().optional(),
  mouthLips: z.string().optional(),
  skin: z.string().optional(),
  hair: z.string().optional(),
  ageBuild: z.string().optional(),
  distinctiveFeatures: z.array(z.string()).optional(),
  overallImpression: z.array(z.string()).optional(),
});

const productSchema = z.object({
  name: z.string().min(1, 'Product name is required'),
  description: z.string().optional(),
});

const videoPromptInputSchema = z.object({
  // Content
  script: z.string().min(1, 'Script is required'),
  hookText: z.string().optional(),

  // Character selection (one of these)
  characterId: z.string().optional(),
  customCharacter: customCharacterSchema.optional(),
  characterMention: z.string().optional(),

  // Environment
  settingId: z.string().optional(),
  lightingId: z.string().optional(),
  customSetting: z.string().optional(),

  // Camera
  cameraPresetId: z.string().optional(),
  cameraMovement: z.enum(['static', 'slow_push', 'slow_pull', 'pan', 'handheld']).optional(),

  // Timing & Energy
  duration: z.union([
    z.literal(5),
    z.literal(10),
    z.literal(15),
    z.literal(20),
    z.literal(25),
  ]),
  energyLevel: z.number().min(1).max(10),

  // Technical
  aspectRatio: z.enum(['9:16', '16:9', '1:1']),
  quality: z.enum(['standard', 'high', 'cinematic']).optional(),

  // Options
  includeStoryboard: z.boolean().optional(),
  includeAntiArtifactRules: z.boolean().optional(),
  targetModel: z.enum(['veo', 'kling', 'runway', 'pika']).optional(),

  // Product context
  product: productSchema.optional(),
});

type VideoPromptInput = z.infer<typeof videoPromptInputSchema>;

// ============================================
// VALIDATION HELPERS
// ============================================

function validatePresetIds(input: VideoPromptInput): void {
  // Validate character ID if provided
  if (input.characterId) {
    const character = getCharacterById(input.characterId);
    if (!character) {
      throw new ApiError(`Invalid character ID: ${input.characterId}`, 400);
    }
  }

  // Validate setting ID if provided
  if (input.settingId) {
    const setting = getSettingById(input.settingId);
    if (!setting) {
      throw new ApiError(`Invalid setting ID: ${input.settingId}`, 400);
    }
  }

  // Validate lighting ID if provided
  if (input.lightingId) {
    const lighting = getLightingById(input.lightingId);
    if (!lighting) {
      throw new ApiError(`Invalid lighting ID: ${input.lightingId}`, 400);
    }
  }

  // Validate camera preset ID if provided
  if (input.cameraPresetId) {
    const camera = getCameraById(input.cameraPresetId);
    if (!camera) {
      throw new ApiError(`Invalid camera preset ID: ${input.cameraPresetId}`, 400);
    }
  }
}

// ============================================
// POST HANDLER
// ============================================

async function handlePost(request: AuthenticatedRequest): Promise<NextResponse> {
  // Validate request body
  const input = await validateBody(request, videoPromptInputSchema);

  // Validate that preset IDs exist
  validatePresetIds(input);

  // Build the configuration for the engine
  const config: VideoPromptConfig = {
    script: input.script,
    hookText: input.hookText,
    characterId: input.characterId,
    customCharacter: input.customCharacter as CustomCharacter | undefined,
    characterMention: input.characterMention,
    settingId: input.settingId,
    lightingId: input.lightingId,
    customSetting: input.customSetting,
    cameraPresetId: input.cameraPresetId,
    cameraMovement: input.cameraMovement,
    duration: input.duration,
    energyLevel: input.energyLevel,
    aspectRatio: input.aspectRatio,
    quality: input.quality,
    includeStoryboard: input.includeStoryboard,
    includeAntiArtifactRules: input.includeAntiArtifactRules,
    targetModel: input.targetModel,
    product: input.product,
  };

  // Generate the video prompt
  const result = VideoPromptEngine.generateVideoPrompt(config);

  return NextResponse.json({
    prompt: result.prompt,
    structuredPrompt: result.structuredPrompt,
    storyboard: result.storyboard,
    metadata: result.metadata,
    tips: result.tips,
  });
}

// ============================================
// GET HANDLER
// ============================================

async function handleGet(): Promise<NextResponse> {
  const presets = VideoPromptEngine.getAvailablePresets();

  return NextResponse.json({
    characters: presets.characters,
    settings: presets.settings,
    lightings: presets.lightings,
    cameraPresets: presets.cameraPresets,
    energyLevels: presets.energyLevels,
    recommendedCombos: presets.recommendedCombos,
  });
}

// ============================================
// EXPORTS
// ============================================

export const POST = protectedApi(handlePost, 'default');

export const GET = protectedApi(handleGet, 'default');
