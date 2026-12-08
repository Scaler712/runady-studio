import { NextResponse } from 'next/server';
import { nanoBananaClient } from '@/lib/nano-banana';
import { protectedApi, validateBody } from '@/lib/api-utils';
import type { AuthenticatedRequest } from '@/lib/api-utils';
import { generateCharacterImageSchema } from '@/lib/validations';
import { checkFeatureAccess } from '@/lib/feature-gate';

export const POST = protectedApi(async (request: AuthenticatedRequest) => {
  const access = await checkFeatureAccess(request.supabase, request.workspaceId, 'customCharacters');
  if (!access.allowed) {
    return NextResponse.json({ error: access.upgradeMessage }, { status: 403 });
  }

  console.log('[Generate Character] Starting...');

  try {
    const body = await validateBody(request, generateCharacterImageSchema);
    const { prompt, aspectRatio, resolution, referenceImages } = body;

    // Check API configuration
    if (!nanoBananaClient.isConfigured()) {
      // Return mock for development
      const mockTaskId = `mock_char_${Date.now()}`;
      console.log('[Generate Character] Using mock mode:', mockTaskId);
      
      return NextResponse.json({
        taskId: mockTaskId,
        status: 'waiting',
        message: 'Mock mode - no API key configured',
        isMock: true,
      });
    }

    console.log('[Generate Character] Prompt length:', prompt.length);
    console.log('[Generate Character] Aspect ratio:', aspectRatio);
    console.log('[Generate Character] Resolution:', resolution);

    {
      // Create the character image task
      const response = await nanoBananaClient.createCharacterImage({
        prompt,
        aspectRatio,
        resolution,
        imageInput: referenceImages,
        outputFormat: 'png',
      });

      console.log('[Generate Character] Task created:', response.data.taskId);

      return NextResponse.json({
        taskId: response.data.taskId,
        status: 'waiting',
        message: 'Character generation started',
      });
    }

  } catch (error) {
    console.error('[Generate Character] Error:', error);

    const errorMessage = error instanceof Error ? error.message : 'Unknown error';

    let userMessage = errorMessage;
    let statusCode = 500;

    if (errorMessage.includes('API key') || errorMessage.includes('401')) {
      userMessage = 'API key not configured or invalid';
      statusCode = 401;
    } else if (errorMessage.includes('balance') || errorMessage.includes('402')) {
      userMessage = 'Insufficient balance. Please top up your Kie.ai account.';
      statusCode = 402;
    } else if (errorMessage.includes('429')) {
      userMessage = 'Rate limit exceeded. Please wait a moment.';
      statusCode = 429;
    }

    return NextResponse.json({ error: userMessage }, { status: statusCode });
  }
});
