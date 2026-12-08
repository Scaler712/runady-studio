import { NextResponse } from 'next/server';
import { kieAiClient } from '@/lib/kie-ai';
import { protectedApi, validateBody } from '@/lib/api-utils';
import type { AuthenticatedRequest } from '@/lib/api-utils';
import { generateSimpleVideoSchema } from '@/lib/validations';

// Map aspect ratio to the format expected by each model.
// Kling/Veo use '9:16'/'16:9'.
function normalizeAspectRatio(ar: string): '16:9' | '9:16' | '1:1' {
  const normalized = ar.toLowerCase().trim();

  // Determine if vertical or horizontal
  const isVertical = normalized === 'portrait' || normalized === '9:16';
  const isSquare = normalized === 'square' || normalized === '1:1';

  if (isSquare) return '1:1';
  return isVertical ? '9:16' : '16:9';
}

export const POST = protectedApi(async (request: AuthenticatedRequest) => {
try {
    const body = await validateBody(request, generateSimpleVideoSchema);
    const {
      prompt,
      model,
      duration,
      aspect_ratio,
      negative_prompt
    } = body;

    // Normalize aspect ratio based on model
    const normalizedAspectRatio = normalizeAspectRatio(aspect_ratio);

    // Check if API is configured
    if (!kieAiClient.isConfigured()) {
      console.log('[Simple Video] No API key configured, returning mock');
      return NextResponse.json({
        taskId: `mock_${Date.now()}`,
        status: 'waiting',
        model,
        isMock: true,
        message: 'API key not configured - using mock mode',
      });
    }

console.log('[Simple Video] Generating with:', { model, duration, aspect_ratio: normalizedAspectRatio, promptLength: prompt.length });

    // Build model-specific input
    const isKlingModel = model.includes('kling');

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const input: any = {
      prompt,
      aspect_ratio: normalizedAspectRatio,
      remove_watermark: true,
    };

    if (isKlingModel) {
      // Kling uses duration string and cfg_scale
      input.duration = duration;
      input.negative_prompt = negative_prompt || 'blur, distort, low quality, artifacts, watermark';
      input.cfg_scale = 0.5;
    } else {
      // Veo and others use duration
      input.duration = duration;
      if (negative_prompt) input.negative_prompt = negative_prompt;
    }

    // Call Kie.ai API
    const result = await kieAiClient.createVideoGeneration({
      model,
      input,
    });

    console.log('[Simple Video] API response:', JSON.stringify(result));
    
    // Check for success - Kie.ai returns code: 200 on success
    if (result.code !== 200 && result.code !== 0) {
      console.error('[Simple Video] API error:', result.msg);
      return NextResponse.json({ 
        error: result.msg || 'Failed to start video generation' 
      }, { status: 500 });
    }

    if (!result.data?.taskId) {
      console.error('[Simple Video] No taskId in response:', result);
      return NextResponse.json({ 
        error: 'Video generation failed - no task ID returned. Please try again.' 
      }, { status: 500 });
    }

    console.log('[Simple Video] Task started:', result.data.taskId);

    return NextResponse.json({
      taskId: result.data.taskId,
      status: 'waiting',
      model,
    });

  } catch (error) {
    console.error('[Simple Video] Error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to generate video' },
      { status: 500 }
    );
  }
}, "videoGeneration", "video");
