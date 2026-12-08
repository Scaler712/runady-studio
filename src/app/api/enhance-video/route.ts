import { NextResponse } from 'next/server';
import { protectedApi } from '@/lib/api-utils';
import type { AuthenticatedRequest } from '@/lib/api-utils';
import { getUserApiKeysFromDB, requireApiKey } from '@/lib/api-keys';

// Video enhancement endpoint - handles upscaling, audio fix, and color grading
// Uses various APIs based on the enhancement type

export const POST = protectedApi(async (request: AuthenticatedRequest) => {

  try {
    const body = await request.json();
    const { videoUrl, enhancementType, options } = body;

    if (!videoUrl) {
      return NextResponse.json({ error: 'Video URL is required' }, { status: 400 });
    }

    // Get user's API keys via BYOK
    const userKeys = await getUserApiKeysFromDB(request.userId);

    switch (enhancementType) {
      case 'upscale': {
        const wavespeedResult = requireApiKey(userKeys, "wavespeed", "WaveSpeed");
        if (!wavespeedResult.valid) {
          return NextResponse.json({ error: wavespeedResult.error }, { status: 400 });
        }
try {
          return await handleUpscale(videoUrl, options, wavespeedResult.key);
        } catch (err) {
throw err;
        }
      }
      case 'audio': {
        const elevenLabsResult = requireApiKey(userKeys, "elevenlabs", "ElevenLabs");
        if (!elevenLabsResult.valid) {
          return NextResponse.json({ error: elevenLabsResult.error }, { status: 400 });
        }
try {
          return await handleAudioEnhancement(videoUrl, options, elevenLabsResult.key);
        } catch (err) {
throw err;
        }
      }
      case 'colorgrade':
        return await handleColorGrade(videoUrl, options);
      default:
        return NextResponse.json({ error: 'Invalid enhancement type' }, { status: 400 });
    }
  } catch (error) {
    console.error('[enhance-video] Error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Enhancement failed' },
      { status: 500 }
    );
  }
});

// AI Upscaling using WaveSpeed Video Upscaler Pro
async function handleUpscale(videoUrl: string, options: { resolution?: string } = {}, wavespeedKey: string) {
  console.log('[enhance-video] Starting WaveSpeed upscale:', { videoUrl, resolution: options.resolution || '2k' });

  // Use WaveSpeed Video Upscaler Pro API
  const response = await fetch('https://api.wavespeed.ai/api/v3/wavespeed-ai/video-upscaler-pro', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${wavespeedKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      target_resolution: options.resolution || '2k',
      video: videoUrl,
    }),
  });

  const result = await response.json();
  
  console.log('[enhance-video] WaveSpeed response:', result);

  if (!response.ok) {
    return NextResponse.json({
      success: false,
      status: 'error',
      message: result.message || result.error || 'Upscaling failed',
    }, { status: response.status });
  }
  
  return NextResponse.json({
    success: true,
    taskId: result.data?.id || result.id,
    status: 'processing',
    message: 'Video upscaling started. This may take 2-5 minutes.',
    data: result.data || result,
  });
}

// Audio Enhancement using ElevenLabs Voice Isolator
async function handleAudioEnhancement(videoUrl: string, options: { type?: string } = {}, elevenLabsKey: string) {
  console.log('[enhance-video] Starting ElevenLabs audio enhancement:', { videoUrl });

  try {
    // First, download the video to extract audio or send URL directly
    // ElevenLabs Voice Isolator API - using form data for file upload
    const formData = new FormData();
    
    // Fetch the video and create a blob
    const videoResponse = await fetch(videoUrl);
    const videoBlob = await videoResponse.blob();
    formData.append('audio', videoBlob, 'video.mp4');

    const response = await fetch('https://api.elevenlabs.io/v1/audio-isolation', {
      method: 'POST',
      headers: {
        'xi-api-key': elevenLabsKey,
      },
      body: formData,
    });

    console.log('[enhance-video] ElevenLabs response status:', response.status);

    if (!response.ok) {
      const errorText = await response.text();
      console.error('[enhance-video] ElevenLabs error:', errorText);
      return NextResponse.json({
        success: false,
        status: 'error',
        message: `Audio enhancement failed: ${errorText}`,
      }, { status: response.status });
    }

    // Get the enhanced audio as blob
    const enhancedAudioBlob = await response.blob();
    
    // Convert to base64 for response (in production, upload to storage)
    const arrayBuffer = await enhancedAudioBlob.arrayBuffer();
    const base64Audio = Buffer.from(arrayBuffer).toString('base64');
    
    return NextResponse.json({
      success: true,
      status: 'completed',
      message: 'Audio enhanced successfully! Background noise removed.',
      audioBase64: base64Audio,
      audioType: enhancedAudioBlob.type,
    });
  } catch (err) {
    console.error('[enhance-video] Audio enhancement error:', err);
    return NextResponse.json({
      success: false,
      status: 'error',
      message: err instanceof Error ? err.message : 'Audio enhancement failed',
    }, { status: 500 });
  }
}

// Color Grading with preset LUTs
async function handleColorGrade(videoUrl: string, options: { filter?: string } = {}) {
  const filter = options.filter || 'cinematic';
  
  // Available filter presets
  const filterPresets: Record<string, { name: string; description: string; css: string }> = {
    cinematic: {
      name: 'Cinematic',
      description: 'Hollywood film look with rich contrast',
      css: 'contrast(1.1) saturate(1.2) brightness(0.95)',
    },
    warm: {
      name: 'Warm Sunset',
      description: 'Golden warm tones',
      css: 'sepia(0.2) saturate(1.3) brightness(1.05)',
    },
    cool: {
      name: 'Cool Blue',
      description: 'Cool teal and blue tones',
      css: 'hue-rotate(-10deg) saturate(1.1) brightness(1.02)',
    },
    vintage: {
      name: 'Vintage Film',
      description: 'Retro faded look',
      css: 'sepia(0.3) contrast(0.9) brightness(1.1) saturate(0.8)',
    },
    vibrant: {
      name: 'Vibrant Pop',
      description: 'Bold saturated colors',
      css: 'saturate(1.5) contrast(1.1) brightness(1.05)',
    },
    noir: {
      name: 'Film Noir',
      description: 'High contrast black and white',
      css: 'grayscale(1) contrast(1.3) brightness(0.9)',
    },
    moody: {
      name: 'Moody Dark',
      description: 'Dark atmospheric look',
      css: 'brightness(0.85) contrast(1.2) saturate(0.9)',
    },
    natural: {
      name: 'Natural Clean',
      description: 'Subtle enhancement',
      css: 'contrast(1.05) saturate(1.05) brightness(1.02)',
    },
  };

  const selectedFilter = filterPresets[filter] || filterPresets.cinematic;

  // For client-side application, return filter info
  // For server-side, would use FFmpeg with LUT
  return NextResponse.json({
    success: true,
    status: 'ready',
    filter: selectedFilter,
    filterKey: filter,
    availableFilters: Object.entries(filterPresets).map(([key, val]) => ({
      key,
      ...val,
    })),
    message: 'Filter ready to apply',
    // CSS filter can be applied client-side to video element
    cssFilter: selectedFilter.css,
  });
}

// GET endpoint to check enhancement status
export const GET = protectedApi(async (request: AuthenticatedRequest) => {

  const { searchParams } = new URL(request.url);
  const taskId = searchParams.get('taskId');
  const type = searchParams.get('type');

  if (!taskId) {
    return NextResponse.json({ error: 'taskId is required' }, { status: 400 });
  }

  // Check WaveSpeed upscale status
  if (type === 'upscale') {
    const userKeys = await getUserApiKeysFromDB(request.userId);
    const wavespeedResult = requireApiKey(userKeys, "wavespeed", "WaveSpeed");
    if (!wavespeedResult.valid) {
      return NextResponse.json({ error: wavespeedResult.error }, { status: 400 });
    }
    const wavespeedKey = wavespeedResult.key;

    try {
      const response = await fetch(`https://api.wavespeed.ai/api/v3/predictions/${taskId}/result`, {
        headers: {
          'Authorization': `Bearer ${wavespeedKey}`,
        },
      });

      const result = await response.json();
      
      console.log('[enhance-video] WaveSpeed status check:', result);

      // WaveSpeed returns different status values
      if (result.data?.status === 'completed' || result.status === 'completed') {
        const outputUrl = result.data?.output?.video || result.output?.video || result.data?.video || result.video;
        return NextResponse.json({
          taskId,
          status: 'completed',
          outputUrl,
          message: 'Video upscaled successfully!',
        });
      }
      
      if (result.data?.status === 'failed' || result.status === 'failed') {
        return NextResponse.json({
          taskId,
          status: 'failed',
          message: result.data?.error || result.error || 'Upscaling failed',
        });
      }

      // Still processing
      return NextResponse.json({
        taskId,
        status: 'processing',
        progress: result.data?.progress || 50,
      });
    } catch (err) {
      console.error('[enhance-video] WaveSpeed poll error:', err);
      return NextResponse.json({
        taskId,
        status: 'processing',
        message: 'Checking status...',
      });
    }
  }

  return NextResponse.json({ error: 'Unknown enhancement type' }, { status: 400 });
});
