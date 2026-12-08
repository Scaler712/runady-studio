import { NextResponse } from 'next/server';
import { protectedApi } from '@/lib/api-utils';
import type { AuthenticatedRequest } from '@/lib/api-utils';
import { getUserApiKeysFromDB, requireApiKey } from '@/lib/api-keys';

export const maxDuration = 120; // 2 minutes for transcription

export const POST = protectedApi(async (request: AuthenticatedRequest) => {
  try {
    const contentType = request.headers.get('content-type') || '';

    let audioFile: File | null = null;
    let videoUrl: string | null = null;

    // Handle both FormData and JSON requests
    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData();
      audioFile = formData.get('audio') as File | null;
      videoUrl = formData.get('videoUrl') as string | null;
    } else if (contentType.includes('application/json')) {
      const body = await request.json();
      videoUrl = body.videoUrl;
    } else {
      // Try to parse as FormData first, fall back to JSON
      try {
        const formData = await request.formData();
        audioFile = formData.get('audio') as File | null;
        videoUrl = formData.get('videoUrl') as string | null;
      } catch {
        // Not FormData, try JSON
        const text = await request.text();
        try {
          const body = JSON.parse(text);
          videoUrl = body.videoUrl;
        } catch {
          return NextResponse.json({ error: 'Invalid request format' }, { status: 400 });
        }
      }
    }

    if (!audioFile && !videoUrl) {
      return NextResponse.json({ error: 'Audio file or video URL is required' }, { status: 400 });
    }

    const userKeys = await getUserApiKeysFromDB(request.userId);
    const openaiResult = requireApiKey(userKeys, 'openai', 'OpenAI');
    if (!openaiResult.valid) {
      return NextResponse.json({ error: openaiResult.error }, { status: 400 });
    }
    const OPENAI_API_KEY = openaiResult.key;

    let fileToTranscribe: File | Blob;

    if (audioFile) {
      fileToTranscribe = audioFile;
    } else if (videoUrl) {
      console.log('[transcribe] Downloading video from URL:', videoUrl);

      // Download video
      const videoResponse = await fetch(videoUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; VideoTranscribe/1.0)',
        },
      });

      if (!videoResponse.ok) {
        console.error('[transcribe] Failed to download video:', videoResponse.status, videoResponse.statusText);
        return NextResponse.json({
          error: `Failed to download video: ${videoResponse.status} ${videoResponse.statusText}`
        }, { status: 400 });
      }

      const videoBlob = await videoResponse.blob();
      console.log('[transcribe] Downloaded video, size:', videoBlob.size, 'type:', videoBlob.type);

      // Determine file extension from content type
      const contentTypeHeader = videoResponse.headers.get('content-type') || 'video/mp4';
      const extension = contentTypeHeader.includes('webm') ? 'webm' :
                       contentTypeHeader.includes('quicktime') ? 'mov' : 'mp4';

      fileToTranscribe = new File([videoBlob], `video.${extension}`, {
        type: contentTypeHeader.split(';')[0]
      });
    } else {
      return NextResponse.json({ error: 'No audio source provided' }, { status: 400 });
    }

    console.log('[transcribe] Sending to Whisper API, file size:', fileToTranscribe.size);

    // Call OpenAI Whisper API
    const whisperFormData = new FormData();
    whisperFormData.append('file', fileToTranscribe, fileToTranscribe instanceof File ? fileToTranscribe.name : 'audio.mp4');
    whisperFormData.append('model', 'whisper-1');
    whisperFormData.append('response_format', 'verbose_json');
    whisperFormData.append('timestamp_granularities[]', 'word');

    const response = await fetch('https://api.openai.com/v1/audio/transcriptions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${OPENAI_API_KEY}`,
      },
      body: whisperFormData,
    });

    if (!response.ok) {
      const error = await response.json();
      console.error('[transcribe] Whisper error:', error);
      return NextResponse.json({
        error: error.error?.message || 'Transcription failed',
      }, { status: response.status });
    }

    const result = await response.json();
    console.log('[transcribe] Transcription complete, words:', result.words?.length || 0);

    // Format words with timestamps
    const words = result.words?.map((word: { word: string; start: number; end: number }) => ({
      text: word.word.trim(),
      start: word.start,
      end: word.end,
    })) || [];

    return NextResponse.json({
      success: true,
      text: result.text,
      words,
      duration: result.duration,
      language: result.language,
    });

  } catch (error) {
    console.error('[transcribe] Error:', error);
    return NextResponse.json({
      error: error instanceof Error ? error.message : 'Transcription failed',
    }, { status: 500 });
  }
});
