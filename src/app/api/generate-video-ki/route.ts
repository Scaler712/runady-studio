import { NextResponse } from 'next/server';
import { kieAiClient, type VideoGenerationRequest, type VideoGenerationInput } from '@/lib/kie-ai';
import { getInfluencerById } from '@/lib/influencers';
import { getCharacterById } from '@/lib/characters';
import { protectedApi } from '@/lib/api-utils';
import type { AuthenticatedRequest } from '@/lib/api-utils';
import type { VideoProject, Avatar } from '@/types';
import { getRoomTone } from '@/lib/prompt-acoustics';
import { stripCinematicTerms } from '@/lib/prompt-sanitizer';

interface GenerateVideoRequest {
  project: VideoProject;
  avatar: Avatar;
  useMockGeneration?: boolean;
  characterId?: string; // Registered character ID
  characterClipUrl?: string; // URL of animated character clip
}

function buildMockResponse(modelId: string) {
  const mockTaskId = `mock_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  return NextResponse.json({
    taskId: mockTaskId,
    status: 'waiting',
    model: modelId,
    message: 'Mock generation (API unavailable)',
    isMock: true,
  });
}

function buildVideoPrompt(params: { project: VideoProject; avatar?: Avatar }): string {
  const { project, avatar } = params;
  const { product, script, settings } = project;

  // For custom characters, use their description; for stock, use influencer data
  let characterDesc: string;
  let settingText = 'a modern, well-lit space';
  if (avatar?.isCustom) {
    characterDesc = avatar.description || 'professional content creator';
  } else if (avatar) {
    const avatarDetails = getInfluencerById(avatar.id);
    characterDesc = avatarDetails?.characterDescription?.physicalAppearance || 'friendly content creator';
    if (avatarDetails?.defaultScene?.setting) {
      settingText = avatarDetails.defaultScene.setting;
    }
  } else {
    characterDesc = 'professional content creator';
  }

  const roomTone = getRoomTone(settingText);

  // Keep prompt concise - Kie.ai works better with shorter, clearer prompts.
  // Wrapper strings run through the cinematic-term filter; the user's script
  // is appended verbatim.
  const wrapperParts = [
    `UGC-style video ad, iPhone handheld, natural lighting.`,
    `Presenter: ${avatar?.name || 'Presenter'}, ${characterDesc}.`,
    `Setting: ${settingText}.`,
    `Audio: ${roomTone}. Natural conversational voice with contractions and pauses — not a narrator.`,
    `Product: "${product?.name || 'Product'}" - ${(product?.description || '').substring(0, 200)}.`,
  ];

  const sanitizedWrapper = stripCinematicTerms(wrapperParts.join(' ')).sanitized;
  const parts = [sanitizedWrapper];

  if (script?.content) {
    // Truncate script to avoid overly long prompts. Never sanitize user script.
    const shortScript = script.content.substring(0, 500);
    parts.push(`Script: "${shortScript}"`);
  }

  const tail = stripCinematicTerms(
    `Style: Authentic social media content, casual delivery, ${settings.aspectRatio} format, UGC feel.`,
  ).sanitized;
  parts.push(tail);

  return parts.join(' ');
}

export const POST = protectedApi(async (request: AuthenticatedRequest) => {

  console.log('[Generate Video] Starting...');
try {
    const body: GenerateVideoRequest = await request.json();
    const { project, avatar, useMockGeneration = false, characterId: requestCharacterId, characterClipUrl } = body;

    // Validate
    if (!project?.product?.name) {
      return NextResponse.json({ error: 'Product name is required' }, { status: 400 });
    }
    if (!project?.script?.content) {
      return NextResponse.json({ error: 'Script content is required' }, { status: 400 });
    }
    if (!avatar?.id) {
      return NextResponse.json({ error: 'Avatar is required' }, { status: 400 });
    }

    const prompt = buildVideoPrompt({ project, avatar });
    console.log('[Generate Video] Prompt length:', prompt.length);
    console.log('[Generate Video] Selected Model ID:', project.settings.videoModel);
    console.log('[Generate Video] Avatar:', avatar?.name, 'isCustom:', avatar?.isCustom);

    // Mock mode
    if (useMockGeneration || !kieAiClient.isConfigured()) {
      console.log('[Generate Video] Using mock (no API key/config).');
      return buildMockResponse(project.settings.videoModel);
    }

    // Get character info for custom avatars
    // Priority: request body > localStorage (client-side only)
    let characterId: string | undefined = requestCharacterId;
    let characterVideoModel: string | undefined;
    
    if (!characterId && avatar.isCustom) {
      // Try localStorage fallback (only works on client, will be empty on server)
      const character = getCharacterById(avatar.id);
      if (character?.characterId) {
        characterId = character.characterId;
        characterVideoModel = character.characterVideoModel;
      }
    }
    
    console.log('[Generate Video] Character ID:', characterId || 'none');

    // Get avatar image URL for Image-to-Video model
    // Custom characters already have their image URL in imagePath
    let avatarImageUrl: string | undefined;
    if (project.avatar?.isCustom) {
      avatarImageUrl = project.avatar.imagePath;
    } else {
      const avatarDetails = project.avatar?.id ? getInfluencerById(project.avatar.id) : undefined;
      avatarImageUrl = avatarDetails?.imageUrl || project.avatar?.imagePath;
    }
    const hasValidImageUrl = avatarImageUrl?.startsWith('http');

    // Build request based on model
    let model = kieAiClient.getModelById(project.settings.videoModel);
    if (!model) {
      return NextResponse.json({ error: `Unknown model: ${project.settings.videoModel}` }, { status: 400 });
    }

    // If character has a specific video model, use that
    if (characterVideoModel) {
      const characterModel = kieAiClient.getModelById(characterVideoModel);
      if (characterModel) {
        model = characterModel;
        console.log('[Generate Video] Using character-specific model:', characterVideoModel);
      }
    }

    // Map aspect ratio - Kling/Veo use 16:9/9:16/1:1
    let aspectRatio: string;

    if (project.settings.aspectRatio === '9:16') {
      aspectRatio = '9:16';
    } else if (project.settings.aspectRatio === '16:9') {
      aspectRatio = '16:9';
    } else {
      aspectRatio = '1:1';
    }

    // Build input based on model type
    const input: VideoGenerationInput = {
      prompt,
      aspect_ratio: aspectRatio as VideoGenerationInput['aspect_ratio'],
      remove_watermark: project.settings.removeWatermark ?? true,
    };

    // Model-specific params
    if (model.supportsCharacters && characterId) {
      input.character_id_list = [characterId];
      input.duration = String(Math.min(project.settings.duration, model.maxDuration));
      console.log('[Generate Video] Using character_id_list (no image upload):', characterId);
    } else if (hasValidImageUrl && avatarImageUrl && model.supportsImageInput) {
      input.image_urls = [avatarImageUrl];
      input.duration = String(Math.min(project.settings.duration, model.maxDuration));
    } else if (model.id.startsWith('kling')) {
      // Kling 2.6 API parameters
      input.duration = String(Math.min(project.settings.duration, model.maxDuration));
      input.sound = model.audioSupported ? true : false;
    } else if (model.id === 'veo-3-pro') {
      input.duration = String(Math.min(project.settings.duration, model.maxDuration));
    }

    const requestBody: VideoGenerationRequest = {
      model: model.paramModel,
      input,
    };

    console.log('[Generate Video] Final model.id:', model.id);
    console.log('[Generate Video] Final model.paramModel:', model.paramModel);
    console.log('[Generate Video] Request:', JSON.stringify(requestBody, null, 2));

    // Handle sequence model for long videos
    if (model.paramModel === 'sequence') {
      // For now, fall back to Kling Pro until we implement full sequence stitching
      console.log('[Generate Video] Sequence model selected - using Kling Pro fallback');
      
      const klingModel = kieAiClient.getModelById('kling-pro');
      if (!klingModel) {
        throw new Error('Kling model not available for fallback');
      }
      
      // Build Kling request (text-to-video, no image input)
      const klingAspectRatio = project.settings.aspectRatio === '9:16' ? '9:16' as const : '16:9' as const;
      const klingInput: VideoGenerationInput = {
        prompt,
        aspect_ratio: klingAspectRatio,
        duration: String(Math.min(project.settings.duration, klingModel.maxDuration)),
        negative_prompt: 'blur, distort, low quality, watermark',
        cfg_scale: 0.5,
      };

      const klingRequest: VideoGenerationRequest = {
        model: klingModel.paramModel,
        input: klingInput,
      };

      const klingResponse = await kieAiClient.createVideoGeneration(klingRequest);
      console.log('[Generate Video] Kling task created for long video:', klingResponse.data.taskId);

      return NextResponse.json({
        taskId: klingResponse.data.taskId,
        status: 'waiting',
        model: 'Kling Pro (Sequence)',
        message: 'Long video generation started with Kling (60s max)',
        fallbackUsed: true,
        fallbackReason: 'Using Kling for long-form video',
      });
    }
    try {
      const response = await kieAiClient.createVideoGeneration(requestBody);
      console.log('[Generate Video] Task created:', response.data.taskId);

      return NextResponse.json({
        taskId: response.data.taskId,
        status: 'waiting',
        model: model.name,
        message: 'Video generation started',
        fallbackUsed: false,
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      
      // If custom avatar fails with photorealistic error, try Kling 2.6 as fallback
      if (avatar.isCustom && errorMessage.includes('photorealistic people')) {
        console.log('[Generate Video] Photorealistic error detected, falling back to Kling 2.6');
        
        const klingFallbackModel = kieAiClient.getModelById('kling-pro');
        if (!klingFallbackModel) {
          throw new Error('Kling model not available for fallback');
        }
        
        // Build Kling 2.6 request (text-to-video with audio)
        const klingFallbackInput: VideoGenerationInput = {
          prompt,
          aspect_ratio: '9:16' as const,
          duration: String(Math.min(project.settings.duration, klingFallbackModel.maxDuration)),
          sound: true, // Kling 2.6 supports audio
        };

        const klingFallbackRequest: VideoGenerationRequest = {
          model: klingFallbackModel.paramModel,
          input: klingFallbackInput,
        };

        const klingResponse = await kieAiClient.createVideoGeneration(klingFallbackRequest);
        console.log('[Generate Video] Kling fallback task created:', klingResponse.data.taskId);

        return NextResponse.json({
          taskId: klingResponse.data.taskId,
          status: 'waiting',
          model: klingFallbackModel.name,
          message: 'Video generation started with Kling (primary model rejected photorealistic image)',
          fallbackUsed: true,
          fallbackReason: 'Photorealistic image not supported by primary model',
        });
      }

      // If it's an auth error, fall back to mock
      const isAuthError =
        errorMessage.toLowerCase().includes('invalid api key') ||
        errorMessage.includes('401');

      if (isAuthError) {
        console.warn('[Generate Video] Falling back to mock due to auth error');
        return buildMockResponse('mock');
      }

      // Otherwise, re-throw the error to be handled by the outer catch
      throw error;
    }

  } catch (error) {
    console.error('[Generate Video] Error:', error);

    const errorMessage = error instanceof Error ? error.message : 'Unknown error';

    // Better error messages
    let userMessage = errorMessage;
    let statusCode = 500;

    const isAuthError =
      errorMessage.toLowerCase().includes('invalid api key') ||
      errorMessage.includes('401');

    if (isAuthError) {
      console.warn('[Generate Video] Falling back to mock due to auth error');
      return buildMockResponse('mock');
    }

    if (errorMessage.includes('API key') || errorMessage.includes('401')) {
      userMessage = 'Invalid API key. Please check your KIE_AI_API_KEY.';
      statusCode = 401;
    } else if (errorMessage.includes('balance') || errorMessage.includes('402')) {
      userMessage = 'Insufficient balance. Please top up your Kie.ai account at https://kie.ai';
      statusCode = 402;
    } else if (errorMessage.includes('rate') || errorMessage.includes('429')) {
      userMessage = 'Rate limit exceeded. Please wait a moment.';
      statusCode = 429;
    } else if (errorMessage.includes('internal')) {
      userMessage = 'Kie.ai service error. The model may be temporarily unavailable. Try a different model.';
    }

    return NextResponse.json({ error: userMessage }, { status: statusCode });
  }
});
