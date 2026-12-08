import { NextResponse } from 'next/server';
import { protectedApi } from '@/lib/api-utils';
import type { AuthenticatedRequest } from '@/lib/api-utils';

// Video Processing API - handles text overlay, trim, merge operations
// Uses Creatomate API for cloud-based video processing
// Requires CREATOMATE_API_KEY env var (not BYOK — must be set server-side)

const CREATOMATE_API_KEY = process.env.CREATOMATE_API_KEY;
const CREATOMATE_API_URL = 'https://api.creatomate.com/v1/renders';

interface TextOverlayConfig {
  text: string;
  fontFamily?: string;
  fontSize?: number;
  fontWeight?: string;
  textColor?: string;
  outlineColor?: string;
  outlineWidth?: number;
  position?: 'top' | 'middle' | 'bottom';
  sidePadding?: number;
  bgStyle?: string;
}

interface TrimConfig {
  startTime: number;
  endTime: number;
}

interface MergeConfig {
  videos: string[];
  transition?: string;
}

export const POST = protectedApi(async (request: AuthenticatedRequest) => {
  try {
    const body = await request.json();
    const { videoUrl, operation, config } = body;

    if (!videoUrl && operation !== 'merge') {
      return NextResponse.json({ error: 'Video URL is required' }, { status: 400 });
    }

    if (!CREATOMATE_API_KEY) {
      // Fallback: return instructions for manual setup
      return NextResponse.json({
        error: 'CREATOMATE_API_KEY not configured',
        message: 'Add CREATOMATE_API_KEY to .env file. Get a free key at https://creatomate.com',
        fallback: true,
        // Return the original video URL so workflow doesn't break
        outputUrl: videoUrl,
      }, { status: 200 });
    }

    switch (operation) {
      case 'text-overlay':
        return await handleTextOverlay(videoUrl, config as TextOverlayConfig);
      case 'trim':
        return await handleTrim(videoUrl, config as TrimConfig);
      case 'merge':
        return await handleMerge(config as MergeConfig);
      default:
        return NextResponse.json({ error: 'Invalid operation' }, { status: 400 });
    }
  } catch (error) {
    console.error('[process-video] Error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Processing failed' },
      { status: 500 }
    );
  }
});

// Text Overlay using Creatomate
async function handleTextOverlay(videoUrl: string, config: TextOverlayConfig) {
  const {
    text,
    fontFamily = 'Inter',
    fontSize = 48,
    fontWeight = '700',
    textColor = '#ffffff',
    outlineColor = '#000000',
    outlineWidth = 0,
    position = 'bottom',
    sidePadding = 5,
    bgStyle = 'none',
  } = config;

  // Calculate Y position based on position setting
  const yPositions = {
    top: '15%',
    middle: '50%',
    bottom: '85%',
  };

  // Build text element with optional background
  const textElement: Record<string, unknown> = {
    type: 'text',
    track: 2,
    time: 0,
    duration: null, // Full video duration
    y: yPositions[position],
    width: `${100 - sidePadding * 2}%`,
    x_alignment: '50%',
    y_alignment: '50%',
    text: text,
    font_family: fontFamily,
    font_weight: fontWeight,
    font_size: `${fontSize} vh`,
    fill_color: textColor,
  };

  // Add stroke/outline if configured
  if (outlineWidth > 0) {
    textElement.stroke_color = outlineColor;
    textElement.stroke_width = `${outlineWidth * 2}%`;
  }

  // Add background based on style
  if (bgStyle === 'solid' || bgStyle === 'pill') {
    textElement.background_color = 'rgba(0,0,0,0.7)';
    textElement.background_border_radius = bgStyle === 'pill' ? '50%' : '2%';
    textElement.padding = '2%';
  } else if (bgStyle === 'highlight') {
    textElement.background_color = '#ffff00';
    textElement.fill_color = '#000000';
    textElement.padding = '1%';
  } else if (bgStyle === 'gradient') {
    textElement.background_color = 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)';
    textElement.background_border_radius = '3%';
    textElement.padding = '2%';
  }

  // Add shadow for 'none' background style
  if (bgStyle === 'none' && outlineWidth === 0) {
    textElement.shadow_color = 'rgba(0,0,0,0.5)';
    textElement.shadow_blur = '5%';
    textElement.shadow_x = '1%';
    textElement.shadow_y = '1%';
  }

  const payload = {
    source: {
      output_format: 'mp4',
      width: 1080,
      height: 1920,
      elements: [
        {
          type: 'video',
          track: 1,
          source: videoUrl,
        },
        textElement,
      ],
    },
  };

  console.log('[process-video] Text overlay request:', JSON.stringify(payload, null, 2));

  const response = await fetch(CREATOMATE_API_URL, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${CREATOMATE_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  const result = await response.json();
  console.log('[process-video] Creatomate response:', result);

  if (!response.ok) {
    return NextResponse.json({
      error: result.message || 'Text overlay failed',
      details: result,
    }, { status: response.status });
  }

  // Creatomate returns an array of renders
  const render = Array.isArray(result) ? result[0] : result;

  return NextResponse.json({
    success: true,
    renderId: render.id,
    status: render.status,
    message: 'Text overlay processing started',
  });
}

// Trim video using Creatomate
async function handleTrim(videoUrl: string, config: TrimConfig) {
  const { startTime, endTime } = config;
  const duration = endTime - startTime;

  const payload = {
    source: {
      output_format: 'mp4',
      duration: duration,
      elements: [
        {
          type: 'video',
          track: 1,
          source: videoUrl,
          trim_start: startTime,
          trim_duration: duration,
        },
      ],
    },
  };

  console.log('[process-video] Trim request:', JSON.stringify(payload, null, 2));

  const response = await fetch(CREATOMATE_API_URL, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${CREATOMATE_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  const result = await response.json();

  if (!response.ok) {
    return NextResponse.json({
      error: result.message || 'Trim failed',
      details: result,
    }, { status: response.status });
  }

  const render = Array.isArray(result) ? result[0] : result;

  return NextResponse.json({
    success: true,
    renderId: render.id,
    status: render.status,
    message: 'Video trim processing started',
  });
}

// Merge videos using Creatomate
async function handleMerge(config: MergeConfig) {
  const { videos, transition = 'none' } = config;

  if (!videos || videos.length < 2) {
    return NextResponse.json({ error: 'At least 2 videos required for merge' }, { status: 400 });
  }

  // Build elements array with videos in sequence
  let currentTime = 0;
  const elements = videos.map((videoUrl, index) => {
    const element: Record<string, unknown> = {
      type: 'video',
      track: 1,
      source: videoUrl,
      time: currentTime,
    };

    // Add transition if not 'none'
    if (transition !== 'none' && index > 0) {
      element.animations = [
        {
          type: transition,
          duration: 0.5,
          time: 'start',
        },
      ];
      // Overlap videos slightly for transition
      currentTime -= 0.5;
    }

    // We'll need to get video duration, for now estimate
    currentTime += 5; // Placeholder - videos will auto-extend

    return element;
  });

  const payload = {
    source: {
      output_format: 'mp4',
      elements,
    },
  };

  console.log('[process-video] Merge request:', JSON.stringify(payload, null, 2));

  const response = await fetch(CREATOMATE_API_URL, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${CREATOMATE_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  const result = await response.json();

  if (!response.ok) {
    return NextResponse.json({
      error: result.message || 'Merge failed',
      details: result,
    }, { status: response.status });
  }

  const render = Array.isArray(result) ? result[0] : result;

  return NextResponse.json({
    success: true,
    renderId: render.id,
    status: render.status,
    message: 'Video merge processing started',
  });
}

// GET endpoint to check render status
export const GET = protectedApi(async (request: AuthenticatedRequest) => {
  const { searchParams } = new URL(request.url);
  const renderId = searchParams.get('renderId');

  if (!renderId) {
    return NextResponse.json({ error: 'renderId is required' }, { status: 400 });
  }

  if (!CREATOMATE_API_KEY) {
    return NextResponse.json({ error: 'CREATOMATE_API_KEY not configured' }, { status: 500 });
  }

  try {
    const response = await fetch(`https://api.creatomate.com/v1/renders/${renderId}`, {
      headers: {
        'Authorization': `Bearer ${CREATOMATE_API_KEY}`,
      },
    });

    const result = await response.json();
    console.log('[process-video] Status check:', result);

    if (result.status === 'succeeded') {
      return NextResponse.json({
        renderId,
        status: 'completed',
        outputUrl: result.url,
        message: 'Video processing complete!',
      });
    }

    if (result.status === 'failed') {
      return NextResponse.json({
        renderId,
        status: 'failed',
        error: result.error_message || 'Processing failed',
      });
    }

    // Still processing
    return NextResponse.json({
      renderId,
      status: 'processing',
      progress: result.progress || 0,
    });
  } catch (err) {
    console.error('[process-video] Status check error:', err);
    return NextResponse.json({
      renderId,
      status: 'error',
      error: 'Failed to check status',
    }, { status: 500 });
  }
});
