import { NextResponse } from 'next/server';
import { SupabaseClient } from '@supabase/supabase-js';
import { protectedApi, ApiError } from '@/lib/api-utils';
import { AuthenticatedRequest } from '@/lib/api-auth';
import type { InfluencerProductionUpdate, ProductionStatus } from '@/lib/supabase/production-types';

// ============================================================================
// POST /api/productions/[id]/generate - Start production pipeline
// ============================================================================

async function handlePost(
  request: AuthenticatedRequest,
  context?: { params?: Promise<Record<string, string>> }
) {
  const params = await context?.params;
  const id = params?.id;

  if (!id) {
    throw new ApiError('Production ID is required', 400);
  }

  const { supabase } = request;

  // Get production with all necessary relations
  const { data: production, error: prodError } = await supabase
    .from('influencer_productions')
    .select('*')
    .eq('id', id)
    .single();

  if (prodError || !production) {
    throw new ApiError('Production not found', 404);
  }

  if (production.workspace_id !== request.workspaceId) {
    throw new ApiError('Not authorized to generate this production', 403);
  }

  // Check if already in progress or completed
  if (['generating_audio', 'generating_video', 'post_processing'].includes(production.status)) {
    throw new ApiError('Production is already in progress', 400);
  }

  if (production.status === 'completed') {
    throw new ApiError('Production is already completed', 400);
  }

  // Validate required fields
  if (!production.script_id) {
    throw new ApiError('Production requires a script', 400);
  }

  if (!production.voice_id) {
    throw new ApiError('Production requires a voice', 400);
  }

  // Get script
  const { data: script, error: scriptError } = await supabase
    .from('influencer_scripts')
    .select('id, title, full_script, hook, body, close')
    .eq('id', production.script_id)
    .single();

  if (scriptError || !script) {
    throw new ApiError('Script not found', 404);
  }

  // Get voice
  const { data: voice, error: voiceError } = await supabase
    .from('character_voices')
    .select('id, name, provider, provider_voice_id, settings')
    .eq('id', production.voice_id)
    .single();

  if (voiceError || !voice) {
    throw new ApiError('Voice not found', 404);
  }

  // Get character image if character is specified
  let characterImageUrl: string | null = null;
  if (production.character_id) {
    const { data: image } = await supabase
      .from('influencer_character_images')
      .select('image_url')
      .eq('character_id', production.character_id)
      .eq('is_primary', true)
      .single();

    characterImageUrl = image?.image_url || null;
  }

  // Update status to generating_audio
  const startTime = new Date().toISOString();
  await supabase
    .from('influencer_productions')
    .update({
      status: 'generating_audio' as ProductionStatus,
      queued_at: startTime,
      started_at: startTime,
      error_message: null,
      updated_at: startTime,
    })
    .eq('id', id);

  // Start the production pipeline (async)
  // In a real implementation, this would be a background job
  startProductionPipeline(
    supabase,
    id,
    request.userId,
    {
      script,
      voice,
      characterImageUrl,
      production,
    }
  ).catch(async (error) => {
    console.error('Production pipeline error:', error);
    await supabase
      .from('influencer_productions')
      .update({
        status: 'failed' as ProductionStatus,
        error_message: error instanceof Error ? error.message : 'Unknown error',
        completed_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq('id', id);
  });

  return NextResponse.json({
    success: true,
    production_id: id,
    status: 'generating_audio',
    message: 'Production started. Check /api/productions/[id]/status for progress.',
  });
}

// ============================================================================
// Production Pipeline
// ============================================================================

interface PipelineData {
  script: {
    id: string;
    title: string;
    full_script: string;
    hook: string;
    body: string;
    close: string | null;
  };
  voice: {
    id: string;
    name: string;
    provider: string;
    provider_voice_id: string;
    settings: Record<string, unknown> | null;
  };
  characterImageUrl: string | null;
  production: {
    id: string;
    video_provider: string | null;
    aspect_ratio: string;
    resolution: string;
    fps: number;
    has_captions: boolean;
    has_music: boolean;
    music_track: string | null;
    music_volume: number;
    generation_config: Record<string, unknown>;
  };
}

async function startProductionPipeline(
  supabase: SupabaseClient,
  productionId: string,
  userId: string,
  data: PipelineData
) {
  const { script, voice, characterImageUrl, production } = data;

  try {
    // Step 1: Generate Audio
    console.log(`[Production ${productionId}] Starting audio generation...`);

    const audioResult = await generateAudio(
      script.full_script,
      voice.provider,
      voice.provider_voice_id,
      voice.settings,
      userId
    );

    // Update with audio result
    await supabase
      .from('influencer_productions')
      .update({
        status: 'generating_video' as ProductionStatus,
        audio_url: audioResult.audioUrl,
        audio_duration_seconds: audioResult.durationSeconds,
        audio_generated_at: new Date().toISOString(),
        audio_credits_used: audioResult.creditsUsed || 0,
        updated_at: new Date().toISOString(),
      })
      .eq('id', productionId);

    // Step 2: Generate Video
    console.log(`[Production ${productionId}] Starting video generation...`);

    const videoResult = await generateVideo(
      production.video_provider || 'veo',
      {
        audioUrl: audioResult.audioUrl,
        characterImageUrl,
        aspectRatio: production.aspect_ratio,
        resolution: production.resolution,
        duration: audioResult.durationSeconds,
        config: production.generation_config,
      }
    );

    // Update with video result
    const updateData: InfluencerProductionUpdate = {
      video_url: videoResult.videoUrl,
      thumbnail_url: videoResult.thumbnailUrl || null,
      video_duration_seconds: videoResult.durationSeconds || audioResult.durationSeconds,
      video_job_id: videoResult.jobId || null,
      video_generated_at: new Date().toISOString(),
      video_credits_used: videoResult.creditsUsed || 0,
      updated_at: new Date().toISOString(),
    };

    // Step 3: Post-processing (if enabled)
    if (production.has_captions || production.has_music) {
      await supabase
        .from('influencer_productions')
        .update({
          ...updateData,
          status: 'post_processing' as ProductionStatus,
        })
        .eq('id', productionId);

      console.log(`[Production ${productionId}] Starting post-processing...`);

      const finalResult = await postProcess(
        videoResult.videoUrl,
        {
          hasCaptions: production.has_captions,
          hasMusic: production.has_music,
          musicTrack: production.music_track,
          musicVolume: production.music_volume,
        }
      );

      updateData.final_video_url = finalResult.finalUrl;
      updateData.final_video_size_bytes = finalResult.fileSizeBytes || null;
    } else {
      updateData.final_video_url = videoResult.videoUrl;
    }

    // Mark as completed
    await supabase
      .from('influencer_productions')
      .update({
        ...updateData,
        status: 'completed' as ProductionStatus,
        completed_at: new Date().toISOString(),
      })
      .eq('id', productionId);

    console.log(`[Production ${productionId}] Completed successfully!`);
  } catch (error) {
    console.error(`[Production ${productionId}] Pipeline error:`, error);
    throw error;
  }
}

// ============================================================================
// Helper Functions (to be replaced with actual API calls)
// ============================================================================

interface AudioResult {
  audioUrl: string;
  durationSeconds: number;
  creditsUsed: number;
}

async function generateAudio(
  text: string,
  provider: string,
  voiceId: string,
  settings: Record<string, unknown> | null,
  _userId: string
): Promise<AudioResult> {
  // TODO: Integrate with actual TTS API
  // This would call /api/voices/generate-audio or similar

  console.log(`Generating audio with ${provider}, voice ${voiceId}`);

  // Simulate audio generation
  await new Promise(resolve => setTimeout(resolve, 2000));

  // Estimate duration: ~150 words per minute, ~5 characters per word
  const wordCount = text.length / 5;
  const durationMinutes = wordCount / 150;
  const durationSeconds = Math.round(durationMinutes * 60);

  return {
    audioUrl: `https://storage.example.com/audio/prod_${Date.now()}.mp3`,
    durationSeconds,
    creditsUsed: Math.ceil(text.length / 100), // Rough estimate
  };
}

interface VideoResult {
  videoUrl: string;
  thumbnailUrl?: string;
  durationSeconds?: number;
  jobId?: string;
  creditsUsed: number;
}

async function generateVideo(
  provider: string,
  options: {
    audioUrl: string;
    characterImageUrl: string | null;
    aspectRatio: string;
    resolution: string;
    duration: number;
    config: Record<string, unknown>;
  }
): Promise<VideoResult> {
  // TODO: Integrate with actual video generation API
  // This would call /api/generate-simple-video or similar

  console.log(`Generating video with ${provider}`, options);

  // Simulate video generation
  await new Promise(resolve => setTimeout(resolve, 5000));

  return {
    videoUrl: `https://storage.example.com/video/prod_${Date.now()}.mp4`,
    thumbnailUrl: `https://storage.example.com/thumbs/prod_${Date.now()}.jpg`,
    durationSeconds: options.duration,
    jobId: `job_${Date.now()}`,
    creditsUsed: Math.ceil(options.duration / 10) * 10, // Rough estimate
  };
}

interface PostProcessResult {
  finalUrl: string;
  fileSizeBytes?: number;
}

async function postProcess(
  videoUrl: string,
  options: {
    hasCaptions: boolean;
    hasMusic: boolean;
    musicTrack: string | null;
    musicVolume: number;
  }
): Promise<PostProcessResult> {
  // TODO: Integrate with actual post-processing service
  console.log('Post-processing video', { videoUrl, options });

  // Simulate post-processing
  await new Promise(resolve => setTimeout(resolve, 3000));

  return {
    finalUrl: `https://storage.example.com/final/prod_${Date.now()}.mp4`,
    fileSizeBytes: 15_000_000, // 15MB example
  };
}

// ============================================================================
// Exports
// ============================================================================

export const POST = protectedApi(handlePost, 'aiGeneration');
