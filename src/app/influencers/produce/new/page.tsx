'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronRight,
  Users,
  FileText,
  Mic,
  Video,
  Settings,
  Sparkles,
  Loader2,
  AlertCircle,
  Play,
  Pause,
  Image as ImageIcon,
  Volume2,
  RefreshCw,
  Download,
} from 'lucide-react';
import Image from 'next/image';
import { useAuth } from '@/hooks/useAuth';
import { useWorkspace } from '@/context/workspace-context';
import {
  getInfluencers,
  getCharacters,
  getCharacterImages,
  type Influencer,
  type InfluencerCharacter,
  type InfluencerCharacterImage,
} from '@/lib/supabase/influencers';
import {
  getUserScripts,
  type InfluencerScript,
} from '@/lib/supabase/scripts';
import {
  getVoices,
  type CharacterVoice,
} from '@/lib/supabase/voices';
import {
  createProduction,
  addToQueue,
  type VideoProvider,
  type AspectRatio,
  type Resolution,
  type CaptionStyle,
  VIDEO_PROVIDER_INFO,
  ASPECT_RATIO_INFO,
  RESOLUTION_INFO,
} from '@/lib/supabase/productions';

type WizardStep = 'character' | 'script' | 'voice' | 'video' | 'post' | 'review';

const STEPS: { id: WizardStep; label: string; icon: typeof Users }[] = [
  { id: 'character', label: 'Character', icon: Users },
  { id: 'script', label: 'Script', icon: FileText },
  { id: 'voice', label: 'Voice', icon: Mic },
  { id: 'video', label: 'Video', icon: Video },
  { id: 'post', label: 'Post-Processing', icon: Settings },
  { id: 'review', label: 'Review', icon: Sparkles },
];

interface ProductionConfig {
  influencerId: string | null;
  characterId: string | null;
  scriptId: string | null;
  voiceId: string | null;
  title: string;
  videoProvider: VideoProvider;
  aspectRatio: AspectRatio;
  resolution: Resolution;
  fps: number;
  hasCaptions: boolean;
  captionStyle: CaptionStyle | null;
  hasMusic: boolean;
  musicTrack: string | null;
  musicVolume: number;
}

export default function NewProductionPage() {
  const { user } = useAuth();
  const { workspaceId } = useWorkspace();
  const router = useRouter();

  const [currentStep, setCurrentStep] = useState<WizardStep>('character');
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Data
  const [influencers, setInfluencers] = useState<Influencer[]>([]);
  const [characters, setCharacters] = useState<InfluencerCharacter[]>([]);
  const [scripts, setScripts] = useState<InfluencerScript[]>([]);
  const [voices, setVoices] = useState<CharacterVoice[]>([]);

  // Selected items for display
  const [selectedInfluencer, setSelectedInfluencer] = useState<Influencer | null>(null);
  const [selectedCharacter, setSelectedCharacter] = useState<InfluencerCharacter | null>(null);
  const [selectedScript, setSelectedScript] = useState<InfluencerScript | null>(null);
  const [selectedVoice, setSelectedVoice] = useState<CharacterVoice | null>(null);

  // Character images
  const [characterImages, setCharacterImages] = useState<InfluencerCharacterImage[]>([]);
  const [selectedImage, setSelectedImage] = useState<InfluencerCharacterImage | null>(null);

  // Audio generation state
  const [generatedAudioUrl, setGeneratedAudioUrl] = useState<string | null>(null);
  const [isGeneratingAudio, setIsGeneratingAudio] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);

  // Video generation state
  const [isGeneratingVideo, setIsGeneratingVideo] = useState(false);
  const [videoGenerationStatus, setVideoGenerationStatus] = useState<string>('idle');
  const [generatedVideoUrl, setGeneratedVideoUrl] = useState<string | null>(null);
  const [videoRequestId, setVideoRequestId] = useState<string | null>(null);

  // Audio preview
  const [playingVoice, setPlayingVoice] = useState<string | null>(null);
  const [audioElement, setAudioElement] = useState<HTMLAudioElement | null>(null);
  const [playingGeneratedAudio, setPlayingGeneratedAudio] = useState(false);

  // API Key status (whether keys are configured in settings)
  const [hasKieKey, setHasKieKey] = useState<boolean>(false);
  const [hasFalKey, setHasFalKey] = useState<boolean>(false);
  const [keysLoading, setKeysLoading] = useState(true);
  const [authToken, setAuthToken] = useState<string | null>(null);

  // Video generation mode: 'quick' = Kling → Fabric, 'premium' = Fabric direct
  const [videoMode, setVideoMode] = useState<'quick' | 'premium'>('quick');

  // Pipeline state for Quick mode (Kling → Lipsync.dev)
  const [pipelineStep, setPipelineStep] = useState<'idle' | 'animating' | 'lipsyncing' | 'completed'>('idle');
  const [animatedVideoUrl, setAnimatedVideoUrl] = useState<string | null>(null);
  const [klingTaskId, setKlingTaskId] = useState<string | null>(null);
  const [lipsyncJobId, setLipsyncJobId] = useState<string | null>(null);

  // Config
  const [config, setConfig] = useState<ProductionConfig>({
    influencerId: null,
    characterId: null,
    scriptId: null,
    voiceId: null,
    title: '',
    videoProvider: 'veo',
    aspectRatio: '9:16',
    resolution: '1080p',
    fps: 30,
    hasCaptions: false,
    captionStyle: null,
    hasMusic: false,
    musicTrack: null,
    musicVolume: 30,
  });

  // Load API key status from server and store auth token
  useEffect(() => {
    const loadKeyStatus = async () => {
      if (!user) return;

      try {
        // Get auth token from Supabase session
        const { data: { session } } = await (await import('@/lib/supabase/client')).createClient().auth.getSession();
        if (!session?.access_token) {
          setKeysLoading(false);
          return;
        }

        // Store auth token for later API calls
        setAuthToken(session.access_token);

        const response = await fetch('/api/user-keys', {
          headers: {
            'Authorization': `Bearer ${session.access_token}`,
          },
        });

        if (response.ok) {
          const data = await response.json();
          setHasKieKey(data.hasKeys?.kie || false);
          setHasFalKey(data.hasKeys?.fal || false);
        }
      } catch (err) {
        console.error('Error loading key status:', err);
      } finally {
        setKeysLoading(false);
      }
    };

    loadKeyStatus();
  }, [user]);

  useEffect(() => {
    if (user && workspaceId) {
      loadInfluencers();
    }
  }, [user, workspaceId]);

  useEffect(() => {
    if (config.influencerId) {
      loadCharacters(config.influencerId);
    } else {
      setCharacters([]);
      setConfig((prev) => ({ ...prev, characterId: null }));
      setSelectedCharacter(null);
    }
  }, [config.influencerId]);

  useEffect(() => {
    if (config.characterId) {
      loadScripts(config.characterId);
      loadVoices(config.characterId);
      loadCharacterImages(config.characterId);
    } else {
      setScripts([]);
      setVoices([]);
      setCharacterImages([]);
      setConfig((prev) => ({ ...prev, scriptId: null, voiceId: null }));
      setSelectedScript(null);
      setSelectedVoice(null);
      setSelectedImage(null);
    }
  }, [config.characterId]);

  const loadInfluencers = async () => {
    if (!user || !workspaceId) return;
    setIsLoading(true);
    const data = await getInfluencers(workspaceId, { status: 'active' });
    setInfluencers(data);
    setIsLoading(false);
  };

  const loadCharacters = async (influencerId: string) => {
    const data = await getCharacters(influencerId, { isActive: true });
    setCharacters(data);
  };

  const loadScripts = async (characterId: string) => {
    if (!user || !workspaceId) return;

    // First get scripts specifically for this character
    const characterScripts = await getUserScripts(workspaceId, {
      characterId,
      status: 'approved',
      limit: 50,
    });

    // Also get scripts that aren't assigned to any character (general scripts)
    const generalScripts = await getUserScripts(workspaceId, {
      status: 'approved',
      limit: 50,
    });

    // Filter general scripts to only include those without a character_id
    const scriptsWithoutCharacter = generalScripts.filter(s => !s.character_id);

    // Combine and deduplicate
    const combinedScripts = [...characterScripts];
    scriptsWithoutCharacter.forEach(script => {
      if (!combinedScripts.find(s => s.id === script.id)) {
        combinedScripts.push(script);
      }
    });

    // If no approved scripts found, get all scripts (including drafts)
    if (combinedScripts.length === 0) {
      const allCharacterScripts = await getUserScripts(workspaceId, {
        characterId,
        limit: 50,
      });
      const allGeneralScripts = await getUserScripts(workspaceId, {
        limit: 50,
      });
      const allWithoutCharacter = allGeneralScripts.filter(s => !s.character_id);

      const allCombined = [...allCharacterScripts];
      allWithoutCharacter.forEach(script => {
        if (!allCombined.find(s => s.id === script.id)) {
          allCombined.push(script);
        }
      });
      setScripts(allCombined);
    } else {
      setScripts(combinedScripts);
    }
  };

  const loadVoices = async (characterId: string) => {
    if (!user || !workspaceId) return;
    const data = await getVoices(workspaceId, {
      characterId,
      isActive: true,
    });
    // If no active voices, get all voices for character
    if (data.length === 0) {
      const allVoices = await getVoices(workspaceId, { characterId });
      setVoices(allVoices);
    } else {
      setVoices(data);
    }
  };

  const loadCharacterImages = async (characterId: string) => {
    const images = await getCharacterImages(characterId);
    setCharacterImages(images);
    // Auto-select primary image if exists
    const primaryImage = images.find(img => img.is_primary && img.image_url);
    if (primaryImage) {
      setSelectedImage(primaryImage);
    } else if (images.length > 0 && images[0].image_url) {
      setSelectedImage(images[0]);
    }
  };

  const handleInfluencerSelect = (influencer: Influencer) => {
    setSelectedInfluencer(influencer);
    setConfig((prev) => ({ ...prev, influencerId: influencer.id }));
  };

  const handleCharacterSelect = (character: InfluencerCharacter) => {
    setSelectedCharacter(character);
    setConfig((prev) => ({ ...prev, characterId: character.id }));
  };

  const handleScriptSelect = (script: InfluencerScript) => {
    setSelectedScript(script);
    setConfig((prev) => ({
      ...prev,
      scriptId: script.id,
      title: config.title || script.title, // Auto-fill title from script if empty
    }));
  };

  const handleVoiceSelect = (voice: CharacterVoice) => {
    setSelectedVoice(voice);
    setConfig((prev) => ({ ...prev, voiceId: voice.id }));
  };

  const handlePlayVoice = (voiceId: string, sampleUrl: string) => {
    if (playingVoice === voiceId && audioElement) {
      audioElement.pause();
      setPlayingVoice(null);
      setAudioElement(null);
    } else {
      if (audioElement) {
        audioElement.pause();
      }
      const audio = new Audio(sampleUrl);
      audio.play();
      audio.onended = () => {
        setPlayingVoice(null);
        setAudioElement(null);
      };
      setPlayingVoice(voiceId);
      setAudioElement(audio);
    }
  };

  const handlePlayGeneratedAudio = () => {
    if (!generatedAudioUrl) return;

    if (playingGeneratedAudio && audioElement) {
      audioElement.pause();
      setPlayingGeneratedAudio(false);
      setAudioElement(null);
    } else {
      if (audioElement) {
        audioElement.pause();
      }
      const audio = new Audio(generatedAudioUrl);
      audio.play();
      audio.onended = () => {
        setPlayingGeneratedAudio(false);
        setAudioElement(null);
      };
      setPlayingGeneratedAudio(true);
      setAudioElement(audio);
    }
  };

  const handleGenerateAudio = async () => {
    if (!selectedVoice || !selectedScript) return;

    setIsGeneratingAudio(true);
    setAudioError(null);
    setGeneratedAudioUrl(null);

    try {
      // Get the full script content
      const scriptText = selectedScript.full_script || selectedScript.hook || '';

      if (!scriptText.trim()) {
        throw new Error('Script has no content to generate audio from');
      }

      const response = await fetch('/api/voices/generate-audio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          voiceId: selectedVoice.id,
          text: scriptText,
          settings: selectedVoice.settings,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to generate audio');
      }

      // The API returns the audio URL
      if (data.audioUrl) {
        setGeneratedAudioUrl(data.audioUrl);
      } else if (data.generation?.audio_url) {
        setGeneratedAudioUrl(data.generation.audio_url);
      }
    } catch (err) {
      console.error('Error generating audio:', err);
      setAudioError(err instanceof Error ? err.message : 'Failed to generate audio');
    } finally {
      setIsGeneratingAudio(false);
    }
  };

  // Convert image URL to base64 for Kling API
  const imageUrlToBase64 = async (url: string): Promise<string> => {
    const { proxyFetch } = await import('@/lib/proxy-fetch');
    const response = await proxyFetch(url);
    const blob = await response.blob();
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64 = reader.result as string;
        // Remove data URL prefix if present
        const base64Data = base64.includes(',') ? base64.split(',')[1] : base64;
        resolve(base64Data);
      };
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  };

  // Main video generation handler - routes to Quick or Premium mode
  const handleGenerateVideo = async () => {
    if (!selectedImage || !generatedAudioUrl) return;

    if (videoMode === 'quick') {
      await handleGenerateVideoQuick();
    } else {
      await handleGenerateVideoPremium();
    }
  };

  // Quick mode: Image → Kling (animate) → Lipsync.dev (lipsync)
  const handleGenerateVideoQuick = async () => {
    if (!selectedImage || !generatedAudioUrl) return;

    if (!hasKieKey) {
      setError('Kie.ai API key is required for Quick mode. Please add it in Settings.');
      return;
    }

    setIsGeneratingVideo(true);
    setPipelineStep('animating');
    setVideoGenerationStatus('animating');
    setGeneratedVideoUrl(null);
    setAnimatedVideoUrl(null);
    setError(null);

    try {
      // Step 1: Animate image with Kling using image URL directly
      console.log('Starting Kling animation with image URL:', selectedImage.image_url);
      console.log('Auth token present:', !!authToken);

      const requestBody = {
        imageUrl: selectedImage.image_url,
        prompt: 'Person speaking naturally, subtle idle movements, slight breathing motion, minimal micro-expressions. Body mostly still. No hand movement. Camera completely static. Natural ambient motion.',
        duration: 5,
        model: 'kling-2.6',
        sound: false,
      };

      console.log('Request body:', { ...requestBody, imageUrl: requestBody.imageUrl.substring(0, 50) + '...' });

      console.log('Sending Kling request...');
      const animateResponse = await fetch('/api/image-to-video', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(authToken && { 'Authorization': `Bearer ${authToken}` }),
        },
        body: JSON.stringify(requestBody),
      });

      const animateData = await animateResponse.json();
      console.log('Kling response:', animateData);

      if (!animateResponse.ok) {
        throw new Error(animateData.error || 'Failed to start animation');
      }

      console.log('Kling task created:', animateData.taskId);
      setKlingTaskId(animateData.taskId);

      // Poll for Kling completion
      console.log('Starting to poll Kling status...');
      await pollKlingStatus(animateData.taskId);
    } catch (err) {
      console.error('Error in Quick mode pipeline:', err);
      setError(err instanceof Error ? err.message : 'Failed to generate video');
      setIsGeneratingVideo(false);
      setPipelineStep('idle');
      setVideoGenerationStatus('idle');
    }
  };

  // Poll Kling status, then continue to Lipsync.dev
  const pollKlingStatus = async (taskId: string) => {
    const checkStatus = async () => {
      try {
        console.log('Polling Kling status for task:', taskId);
        const response = await fetch(`/api/image-to-video?taskId=${taskId}`, {
          headers: authToken ? { 'Authorization': `Bearer ${authToken}` } : {},
        });
        const data = await response.json();
        console.log('Kling status response:', data);

        // Only treat as fatal error if status is explicitly 'failed' or response failed
        if (!response.ok) {
          setError(data.error || 'Failed to check animation status');
          setIsGeneratingVideo(false);
          setPipelineStep('idle');
          setVideoGenerationStatus('failed');
          return;
        }

        if (data.status === 'success' && data.videoUrl) {
          // Kling animation complete, now do lipsync with Lipsync.dev
          console.log('Kling animation complete, video URL:', data.videoUrl);
          setAnimatedVideoUrl(data.videoUrl);
          setPipelineStep('lipsyncing');
          setVideoGenerationStatus('lipsyncing');

          // Start Lipsync.dev with the animated video
          await startLipsyncDev(data.videoUrl);
          return;
        }

        if (data.status === 'failed') {
          setError(data.error || 'Animation failed');
          setPipelineStep('idle');
          setVideoGenerationStatus('failed');
          setIsGeneratingVideo(false);
          return;
        }

        // Continue polling - status is pending/running/processing
        console.log('Still processing, polling again in 5s. Status:', data.status);
        setTimeout(checkStatus, 5000);
      } catch (err) {
        console.error('Error polling Kling status:', err);
        setTimeout(checkStatus, 5000);
      }
    };

    setTimeout(checkStatus, 3000);
  };

  // Start Lipsync.dev (used by Quick mode after Kling animation)
  const startLipsyncDev = async (videoUrl: string) => {
    try {
      const response = await fetch('/api/lipsync/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          videoUrl,
          audioUrl: generatedAudioUrl,
          resolution: config.resolution === '4k' ? '1080p' : config.resolution,
          fps: config.fps || 30,
          maxDuration: 60,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to start lipsync');
      }

      setLipsyncJobId(data.jobId);

      // Poll for Lipsync.dev completion
      pollLipsyncDevStatus(data.jobId);
    } catch (err) {
      console.error('Error starting Lipsync.dev:', err);
      setError(err instanceof Error ? err.message : 'Failed to start lipsync');
      setIsGeneratingVideo(false);
      setPipelineStep('idle');
      setVideoGenerationStatus('failed');
    }
  };

  // Poll Lipsync.dev status
  const pollLipsyncDevStatus = async (jobId: string) => {
    const checkStatus = async () => {
      try {
        const response = await fetch(`/api/lipsync/status?jobId=${jobId}`);
        const data = await response.json();

        if (data.error && data.status !== 'processing' && data.status !== 'queued') {
          setError(data.error);
          setIsGeneratingVideo(false);
          setPipelineStep('idle');
          setVideoGenerationStatus('failed');
          return;
        }

        if (data.status === 'completed' && data.outputUrl) {
          // Check if post-processing is needed
          if (config.hasCaptions) {
            console.log('Lipsync complete, starting post-processing with captions...');
            await applyPostProcessing(data.outputUrl);
          } else {
            setGeneratedVideoUrl(data.outputUrl);
            setVideoGenerationStatus('completed');
            setPipelineStep('completed');
            setIsGeneratingVideo(false);
          }
          return;
        }

        if (data.status === 'failed') {
          setError(data.error || 'Lipsync generation failed');
          setVideoGenerationStatus('failed');
          setPipelineStep('idle');
          setIsGeneratingVideo(false);
          return;
        }

        // Continue polling
        setVideoGenerationStatus(data.status === 'queued' ? 'queued' : 'processing');
        setTimeout(checkStatus, 5000);
      } catch (err) {
        console.error('Error polling Lipsync.dev status:', err);
        setTimeout(checkStatus, 5000);
      }
    };

    setTimeout(checkStatus, 3000);
  };

  // Apply post-processing (captions, music)
  const applyPostProcessing = async (videoUrl: string) => {
    setPipelineStep('lipsyncing'); // Reuse this step for post-processing UI
    setVideoGenerationStatus('post-processing');

    try {
      // Step 1: Transcribe the video to get word timestamps
      console.log('Transcribing video for captions...');
      const transcribeResponse = await fetch('/api/transcribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ videoUrl }),
      });

      const transcribeData = await transcribeResponse.json();

      if (!transcribeResponse.ok || transcribeData.error) {
        console.error('Transcription failed:', transcribeData.error);
        // If transcription fails, just use the video without captions
        setGeneratedVideoUrl(videoUrl);
        setVideoGenerationStatus('completed');
        setPipelineStep('completed');
        setIsGeneratingVideo(false);
        return;
      }

      console.log('Transcription complete, words:', transcribeData.words?.length);

      // Step 2: Render video with captions
      console.log('Rendering video with captions...');
      const renderResponse = await fetch('/api/render-video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          videoUrl,
          captions: {
            enabled: true,
            style: config.captionStyle || 'tiktok',
            textColor: '#FFFFFF',
            activeColor: '#FFDD00',
            backgroundColor: '#000000',
            position: 'bottom',
            words: transcribeData.words,
          },
          // Add music if enabled
          ...(config.hasMusic && {
            music: {
              enabled: true,
              audioUrl: config.musicTrack || '', // Would need a music track URL
              volume: config.musicVolume,
              autoDuck: true,
            },
          }),
        }),
      });

      const renderData = await renderResponse.json();

      if (!renderResponse.ok || renderData.error) {
        console.error('Rendering failed:', renderData.error);
        // If rendering fails, use the video without captions
        setGeneratedVideoUrl(videoUrl);
      } else {
        console.log('Rendering complete!');
        setGeneratedVideoUrl(renderData.videoUrl);
      }

      setVideoGenerationStatus('completed');
      setPipelineStep('completed');
      setIsGeneratingVideo(false);
    } catch (err) {
      console.error('Post-processing error:', err);
      // Fall back to video without captions
      setGeneratedVideoUrl(videoUrl);
      setVideoGenerationStatus('completed');
      setPipelineStep('completed');
      setIsGeneratingVideo(false);
    }
  };

  // Start Fabric lipsync (used by Premium mode - direct image to lipsync)
  const startFabricLipsync = async (imageUrl: string) => {
    try {
      const response = await fetch('/api/generate-fabric', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(authToken && { 'Authorization': `Bearer ${authToken}` }),
        },
        body: JSON.stringify({
          imageUrl,
          audioUrl: generatedAudioUrl,
          resolution: config.resolution === '4k' ? '720p' : config.resolution === '1080p' ? '720p' : '480p',
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to start lipsync');
      }

      setVideoRequestId(data.requestId);

      // Poll for Fabric completion
      pollVideoStatus(data.requestId);
    } catch (err) {
      console.error('Error starting Fabric lipsync:', err);
      setError(err instanceof Error ? err.message : 'Failed to start lipsync');
      setIsGeneratingVideo(false);
      setPipelineStep('idle');
      setVideoGenerationStatus('failed');
    }
  };

  // Premium mode: Image → Fabric (direct lipsync)
  const handleGenerateVideoPremium = async () => {
    if (!selectedImage || !generatedAudioUrl) return;

    if (!hasFalKey) {
      setError('FAL API key is required for video generation. Please add it in Settings.');
      return;
    }

    setIsGeneratingVideo(true);
    setPipelineStep('lipsyncing');
    setVideoGenerationStatus('uploading');
    setGeneratedVideoUrl(null);
    setError(null);

    try {
      // Call the Fabric API to generate video from image + audio
      const response = await fetch('/api/generate-fabric', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(authToken && { 'Authorization': `Bearer ${authToken}` }),
        },
        body: JSON.stringify({
          imageUrl: selectedImage.image_url,
          audioUrl: generatedAudioUrl,
          resolution: config.resolution === '4k' ? '720p' : config.resolution === '1080p' ? '720p' : '480p',
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to start video generation');
      }

      setVideoRequestId(data.requestId);
      setVideoGenerationStatus('processing');

      // Start polling for status
      pollVideoStatus(data.requestId);
    } catch (err) {
      console.error('Error generating video:', err);
      setError(err instanceof Error ? err.message : 'Failed to generate video');
      setIsGeneratingVideo(false);
      setPipelineStep('idle');
      setVideoGenerationStatus('idle');
    }
  };

  const pollVideoStatus = async (requestId: string) => {
    const checkStatus = async () => {
      try {
        const response = await fetch(`/api/fabric-status?requestId=${requestId}`, {
          headers: authToken ? { 'Authorization': `Bearer ${authToken}` } : {},
        });
        const data = await response.json();

        if (data.error) {
          setError(data.error);
          setIsGeneratingVideo(false);
          setPipelineStep('idle');
          setVideoGenerationStatus('failed');
          return;
        }

        if (data.status === 'completed' && data.videoUrl) {
          setGeneratedVideoUrl(data.videoUrl);
          setVideoGenerationStatus('completed');
          setPipelineStep('completed');
          setIsGeneratingVideo(false);
          return;
        }

        if (data.status === 'failed') {
          setError(data.error || 'Video generation failed');
          setVideoGenerationStatus('failed');
          setPipelineStep('idle');
          setIsGeneratingVideo(false);
          return;
        }

        // Continue polling
        setVideoGenerationStatus(data.status === 'queued' ? 'queued' : 'processing');
        setTimeout(checkStatus, 5000);
      } catch (err) {
        console.error('Error polling video status:', err);
        setTimeout(checkStatus, 5000);
      }
    };

    setTimeout(checkStatus, 3000);
  };

  const canProceed = (): boolean => {
    switch (currentStep) {
      case 'character':
        return !!config.characterId;
      case 'script':
        return !!config.scriptId;
      case 'voice':
        return !!config.voiceId;
      case 'video':
        return true;
      case 'post':
        return true;
      case 'review':
        return true;
      default:
        return false;
    }
  };

  const goToNextStep = () => {
    const currentIndex = STEPS.findIndex((s) => s.id === currentStep);
    if (currentIndex < STEPS.length - 1) {
      setCurrentStep(STEPS[currentIndex + 1].id);
    }
  };

  const goToPrevStep = () => {
    const currentIndex = STEPS.findIndex((s) => s.id === currentStep);
    if (currentIndex > 0) {
      setCurrentStep(STEPS[currentIndex - 1].id);
    }
  };

  const handleSubmit = async () => {
    if (!user || !config.scriptId || !config.voiceId) return;

    setIsSubmitting(true);
    setError(null);

    try {
      const production = await createProduction({
        user_id: user.id,
        workspace_id: workspaceId ?? undefined,
        influencer_id: config.influencerId || undefined,
        character_id: config.characterId || undefined,
        script_id: config.scriptId,
        voice_id: config.voiceId,
        title: config.title || selectedScript?.title || 'Untitled Production',
        video_provider: config.videoProvider,
        aspect_ratio: config.aspectRatio,
        resolution: config.resolution,
        fps: config.fps,
        has_captions: config.hasCaptions,
        caption_style: config.captionStyle || undefined,
        has_music: config.hasMusic,
        music_track: config.musicTrack || undefined,
        music_volume: config.hasMusic ? config.musicVolume / 100 : undefined,
      });

      if (production) {
        // Add to queue to start processing
        await addToQueue({
          user_id: user.id,
          workspace_id: workspaceId ?? undefined,
          production_id: production.id,
        });
        router.push(`/influencers/produce/${production.id}`);
      } else {
        setError('Failed to create production. Please try again.');
      }
    } catch (err) {
      console.error('Error creating production:', err);
      setError('An unexpected error occurred. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderStepContent = () => {
    switch (currentStep) {
      case 'character':
        return (
          <div className="space-y-6">
            <div>
              <h3 className="text-sm font-medium text-[#171717] mb-3">Select Influencer</h3>
              {isLoading ? (
                <div className="flex justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin text-[#9CA3AF]" />
                </div>
              ) : influencers.length === 0 ? (
                <div className="text-center py-8 bg-[#F3F4F6] rounded-xl">
                  <p className="text-[#374151] mb-3">No influencers found</p>
                  <Link
                    href="/influencers"
                    className="text-sm text-[#374151] hover:text-[#374151]"
                  >
                    Create an influencer first
                  </Link>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  {influencers.map((inf) => (
                    <button
                      key={inf.id}
                      onClick={() => handleInfluencerSelect(inf)}
                      className={`p-4 rounded-xl border text-left transition-all ${
                        config.influencerId === inf.id
                          ? 'border-[#171717] bg-[#F9FAFB]'
                          : 'border-[rgba(34,42,53,0.06)] hover:border-[rgba(34,42,53,0.12)]'
                      }`}
                    >
                      <p className="font-medium text-[#171717]">{inf.name}</p>
                      <p className="text-sm text-[#374151] mt-0.5">{inf.niche}</p>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {config.influencerId && (
              <div>
                <h3 className="text-sm font-medium text-[#171717] mb-3">Select Character</h3>
                {characters.length === 0 ? (
                  <div className="text-center py-8 bg-[#F3F4F6] rounded-xl">
                    <p className="text-[#374151] mb-3">No characters for this influencer</p>
                    <Link
                      href={`/influencers/characters/new?influencer=${config.influencerId}`}
                      className="inline-flex items-center gap-2 px-4 py-2 bg-[#171717] hover:bg-[#2a2a2a] text-white text-sm font-medium rounded-xl transition-all"
                    >
                      Create a Character
                    </Link>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-3">
                    {characters.map((char) => (
                      <button
                        key={char.id}
                        onClick={() => handleCharacterSelect(char)}
                        className={`p-4 rounded-xl border text-left transition-all ${
                          config.characterId === char.id
                            ? 'border-[#171717] bg-[#F9FAFB]'
                            : 'border-[rgba(34,42,53,0.06)] hover:border-[rgba(34,42,53,0.12)]'
                        }`}
                      >
                        <p className="font-medium text-[#171717]">{char.name}</p>
                        <p className="text-sm text-[#374151] mt-0.5 line-clamp-2">
                          {char.concept || char.unique_angle || 'No description'}
                        </p>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Character Images Selection */}
            {config.characterId && characterImages.length > 0 && (
              <div>
                <h3 className="text-sm font-medium text-[#171717] mb-3">
                  Select Reference Image
                  <span className="text-[#9CA3AF] font-normal ml-2">(for video generation)</span>
                </h3>
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
                  {characterImages.filter(img => img.image_url).map((image) => (
                    <button
                      key={image.id}
                      onClick={() => setSelectedImage(image)}
                      className={`relative aspect-[9/16] rounded-xl border-2 overflow-hidden transition-all ${
                        selectedImage?.id === image.id
                          ? 'border-[#171717] ring-2 ring-[#C15F3C]/20'
                          : 'border-[rgba(34,42,53,0.06)] hover:border-[rgba(34,42,53,0.12)]'
                      }`}
                    >
                      <Image
                        src={image.image_url}
                        alt="Character"
                        fill
                        className="object-cover"
                        sizes="(max-width: 640px) 33vw, 25vw"
                      />
                      {image.is_primary && (
                        <div className="absolute top-2 left-2 px-2 py-0.5 bg-black/70 text-white text-xs rounded">
                          Primary
                        </div>
                      )}
                      {selectedImage?.id === image.id && (
                        <div className="absolute inset-0 bg-black/20 flex items-center justify-center">
                          <div className="w-8 h-8 rounded-full bg-white flex items-center justify-center">
                            <Check className="h-5 w-5 text-[#171717]" />
                          </div>
                        </div>
                      )}
                    </button>
                  ))}
                </div>
                {characterImages.length === 0 && (
                  <div className="text-center py-8 bg-[#F3F4F6] rounded-xl">
                    <ImageIcon className="h-8 w-8 mx-auto text-[#9CA3AF] mb-2" />
                    <p className="text-[#374151] mb-3">No images for this character</p>
                    <Link
                      href={`/influencers/characters/${config.characterId}/images`}
                      className="text-sm text-[#374151] hover:text-[#374151]"
                    >
                      Generate images first
                    </Link>
                  </div>
                )}
              </div>
            )}
          </div>
        );

      case 'script':
        return (
          <div>
            <h3 className="text-sm font-medium text-[#171717] mb-3">Select Script</h3>
            {scripts.length === 0 ? (
              <div className="text-center py-8 bg-[#F3F4F6] rounded-xl">
                <p className="text-[#374151] mb-3">No scripts for this character</p>
                <Link
                  href="/influencers/scripts/generate"
                  className="text-sm text-[#374151] hover:text-[#374151]"
                >
                  Generate a script first
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                {scripts.map((script) => (
                  <button
                    key={script.id}
                    onClick={() => handleScriptSelect(script)}
                    className={`w-full p-4 rounded-xl border text-left transition-all ${
                      config.scriptId === script.id
                        ? 'border-[#171717] bg-[#F9FAFB]'
                        : 'border-[rgba(34,42,53,0.06)] hover:border-[rgba(34,42,53,0.12)]'
                    }`}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <p className="font-medium text-[#171717]">{script.title}</p>
                        <p className="text-sm text-[#374151] mt-1 line-clamp-2">{script.hook}</p>
                      </div>
                      <span
                        className={`ml-3 px-2 py-1 text-xs font-medium rounded ${
                          script.status === 'approved'
                            ? 'bg-green-100 text-green-700'
                            : 'bg-[#F3F4F6] text-[#6B7280]'
                        }`}
                      >
                        {script.status}
                      </span>
                    </div>
                    <div className="flex items-center gap-4 mt-2 text-xs text-[#9CA3AF]">
                      <span>{script.word_count || 0} words</span>
                      <span>
                        ~{Math.ceil((script.estimated_duration_seconds || 0) / 60)} min
                      </span>
                      {script.overall_score && (
                        <span className="text-amber-600">Score: {script.overall_score}/10</span>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        );

      case 'voice':
        return (
          <div className="space-y-6">
            <div>
              <h3 className="text-sm font-medium text-[#171717] mb-3">Select Voice</h3>
              {voices.length === 0 ? (
                <div className="text-center py-8 bg-[#F3F4F6] rounded-xl">
                  <p className="text-[#374151] mb-3">No voices for this character</p>
                  <Link
                    href="/influencers/voice/create"
                    className="text-sm text-[#374151] hover:text-[#374151]"
                  >
                    Create a voice first
                  </Link>
                </div>
              ) : (
                <div className="space-y-3">
                  {voices.map((voice) => (
                    <div
                      key={voice.id}
                      className={`p-4 rounded-xl border transition-all ${
                        config.voiceId === voice.id
                          ? 'border-[#171717] bg-[#F9FAFB]'
                          : 'border-[rgba(34,42,53,0.06)] hover:border-[rgba(34,42,53,0.12)]'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <button
                          onClick={() => handleVoiceSelect(voice)}
                          className="flex-1 text-left"
                        >
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-[#374151] to-[#374151] flex items-center justify-center">
                              <Mic className="h-5 w-5 text-white" />
                            </div>
                            <div>
                              <p className="font-medium text-[#171717]">{voice.name}</p>
                              <p className="text-sm text-[#374151]">
                                {voice.provider} - {voice.creation_method}
                              </p>
                            </div>
                          </div>
                        </button>
                        {voice.sample_audio_url && (
                          <button
                            onClick={() => handlePlayVoice(voice.id, voice.sample_audio_url!)}
                            className="p-2 rounded-lg bg-[#F3F4F6] hover:bg-[#F3F4F6] transition-all"
                          >
                            {playingVoice === voice.id ? (
                              <Pause className="h-4 w-4 text-[#374151]" />
                            ) : (
                              <Play className="h-4 w-4 text-[#374151]" />
                            )}
                          </button>
                        )}
                      </div>
                      {voice.voice_description && (
                        <p className="text-sm text-[#374151] mt-2 ml-13">
                          {voice.voice_description}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Generate Audio from Script */}
            {selectedVoice && selectedScript && (
              <div className="border-t border-[rgba(34,42,53,0.06)] pt-6">
                <h3 className="text-sm font-medium text-[#171717] mb-3">
                  Generate Audio from Script
                </h3>
                <div className="p-4 bg-[#F3F4F6] rounded-xl space-y-4">
                  <div>
                    <p className="text-xs text-[#9CA3AF] uppercase tracking-wider mb-1">Script Preview</p>
                    <p className="text-sm text-[#374151] line-clamp-3">
                      {selectedScript.full_script || selectedScript.hook || 'No script content'}
                    </p>
                    <p className="text-xs text-[#9CA3AF] mt-1">
                      {selectedScript.word_count || 0} words • ~{Math.ceil((selectedScript.estimated_duration_seconds || 0) / 60)} min
                    </p>
                  </div>

                  {audioError && (
                    <div className="flex items-center gap-2 p-3 bg-red-50 text-red-700 rounded-lg">
                      <AlertCircle className="h-4 w-4 flex-shrink-0" />
                      <p className="text-sm">{audioError}</p>
                    </div>
                  )}

                  {generatedAudioUrl ? (
                    <div className="space-y-3">
                      <div className="flex items-center gap-3 p-3 bg-green-50 rounded-lg">
                        <div className="w-10 h-10 rounded-lg bg-green-100 flex items-center justify-center">
                          <Volume2 className="h-5 w-5 text-green-600" />
                        </div>
                        <div className="flex-1">
                          <p className="text-sm font-medium text-green-800">Audio Generated</p>
                          <p className="text-xs text-green-600">Ready for video generation</p>
                        </div>
                        <button
                          onClick={handlePlayGeneratedAudio}
                          className="p-2 rounded-lg bg-green-100 hover:bg-green-200 transition-all"
                        >
                          {playingGeneratedAudio ? (
                            <Pause className="h-4 w-4 text-green-700" />
                          ) : (
                            <Play className="h-4 w-4 text-green-700" />
                          )}
                        </button>
                      </div>
                      <button
                        onClick={handleGenerateAudio}
                        disabled={isGeneratingAudio}
                        className="flex items-center gap-2 text-sm text-[#374151] hover:text-[#171717]"
                      >
                        <RefreshCw className="h-4 w-4" />
                        Regenerate Audio
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={handleGenerateAudio}
                      disabled={isGeneratingAudio}
                      className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-[#171717] hover:bg-[#2a2a2a] text-white text-sm font-medium rounded-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {isGeneratingAudio ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Generating Audio...
                        </>
                      ) : (
                        <>
                          <Volume2 className="h-4 w-4" />
                          Generate Audio from Script
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        );

      case 'video':
        return (
          <div className="space-y-6">
            {/* Prerequisites Check */}
            <div className="grid md:grid-cols-2 gap-4">
              {/* Selected Image Preview */}
              <div className="p-4 bg-[#F3F4F6] rounded-xl">
                <h4 className="text-xs font-medium text-[#9CA3AF] uppercase tracking-wider mb-3">Character Image</h4>
                {selectedImage ? (
                  <div className="flex items-start gap-3">
                    <div className="w-20 h-28 relative rounded-lg overflow-hidden flex-shrink-0">
                      <Image
                        src={selectedImage.image_url}
                        alt="Selected character"
                        fill
                        className="object-cover"
                        sizes="80px"
                      />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-green-700 flex items-center gap-1">
                        <Check className="h-4 w-4" />
                        Image Selected
                      </p>
                      <p className="text-xs text-[#374151] mt-1">
                        {selectedImage.is_primary ? 'Primary image' : 'Character image'}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-3 text-amber-600">
                    <AlertCircle className="h-5 w-5" />
                    <div>
                      <p className="text-sm font-medium">No image selected</p>
                      <p className="text-xs">Go back to Character step to select an image</p>
                    </div>
                  </div>
                )}
              </div>

              {/* Generated Audio Preview */}
              <div className="p-4 bg-[#F3F4F6] rounded-xl">
                <h4 className="text-xs font-medium text-[#9CA3AF] uppercase tracking-wider mb-3">Voice Audio</h4>
                {generatedAudioUrl ? (
                  <div className="flex items-center gap-3">
                    <button
                      onClick={handlePlayGeneratedAudio}
                      className="w-12 h-12 rounded-lg bg-green-100 flex items-center justify-center hover:bg-green-200 transition-all"
                    >
                      {playingGeneratedAudio ? (
                        <Pause className="h-5 w-5 text-green-700" />
                      ) : (
                        <Play className="h-5 w-5 text-green-700" />
                      )}
                    </button>
                    <div>
                      <p className="text-sm font-medium text-green-700 flex items-center gap-1">
                        <Check className="h-4 w-4" />
                        Audio Ready
                      </p>
                      <p className="text-xs text-[#374151] mt-1">
                        Generated from: {selectedScript?.title?.substring(0, 25)}...
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-3 text-amber-600">
                    <AlertCircle className="h-5 w-5" />
                    <div>
                      <p className="text-sm font-medium">No audio generated</p>
                      <p className="text-xs">Go back to Voice step to generate audio</p>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Video Generation */}
            {selectedImage && generatedAudioUrl ? (
              <div className="border-t border-[rgba(34,42,53,0.06)] pt-6">
                <h3 className="text-sm font-medium text-[#171717] mb-4">Generate Video</h3>

                {/* Generation Mode Selector */}
                <div className="mb-6">
                  <label className="text-xs text-[#374151] mb-3 block">Generation Mode</label>
                  <div className="grid grid-cols-2 gap-3">
                    {/* Quick Mode */}
                    <button
                      onClick={() => setVideoMode('quick')}
                      disabled={isGeneratingVideo}
                      className={`p-4 rounded-xl border-2 text-left transition-all ${
                        videoMode === 'quick'
                          ? 'border-purple-500 bg-purple-50'
                          : 'border-[rgba(34,42,53,0.06)] hover:border-purple-200'
                      } ${isGeneratingVideo ? 'opacity-50 cursor-not-allowed' : ''}`}
                    >
                      <div className="flex items-center gap-2 mb-2">
                        <span className="text-lg">⚡</span>
                        <span className="font-medium text-[#171717]">Quick</span>
                      </div>
                      <p className="text-xs text-[#374151] mb-2">
                        Kling → Lipsync.dev
                      </p>
                      <p className="text-xs text-[#9CA3AF]">
                        Natural body movement + lip sync
                      </p>
                      <p className="text-xs text-purple-600 mt-2">
                        ~4-6 min • Kie.ai key only
                      </p>
                    </button>

                    {/* Premium Mode */}
                    <button
                      onClick={() => setVideoMode('premium')}
                      disabled={isGeneratingVideo}
                      className={`p-4 rounded-xl border-2 text-left transition-all ${
                        videoMode === 'premium'
                          ? 'border-indigo-500 bg-indigo-50'
                          : 'border-[rgba(34,42,53,0.06)] hover:border-indigo-200'
                      } ${isGeneratingVideo ? 'opacity-50 cursor-not-allowed' : ''}`}
                    >
                      <div className="flex items-center gap-2 mb-2">
                        <span className="text-lg">✨</span>
                        <span className="font-medium text-[#171717]">Premium</span>
                      </div>
                      <p className="text-xs text-[#374151] mb-2">
                        VEED Fabric
                      </p>
                      <p className="text-xs text-[#9CA3AF]">
                        Best lip quality, static body
                      </p>
                      <p className="text-xs text-indigo-600 mt-2">
                        ~2-3 min • FAL key only
                      </p>
                    </button>
                  </div>
                </div>

                {/* API Key Warnings */}
                {videoMode === 'quick' && !hasKieKey && (
                  <div className="mb-4 flex items-center gap-3 p-4 bg-amber-50 border border-amber-200 rounded-xl">
                    <AlertCircle className="h-5 w-5 text-amber-600 flex-shrink-0" />
                    <div className="flex-1">
                      <p className="text-sm font-medium text-amber-800">Kie.ai API Key Required</p>
                      <p className="text-xs text-amber-600">
                        Quick mode requires a Kie.ai API key for Kling animation. Add it in{' '}
                        <Link href="/settings" className="underline">Settings</Link>.
                      </p>
                    </div>
                  </div>
                )}
                {videoMode === 'premium' && !hasFalKey && (
                  <div className="mb-4 flex items-center gap-3 p-4 bg-amber-50 border border-amber-200 rounded-xl">
                    <AlertCircle className="h-5 w-5 text-amber-600 flex-shrink-0" />
                    <div className="flex-1">
                      <p className="text-sm font-medium text-amber-800">FAL API Key Required</p>
                      <p className="text-xs text-amber-600">
                        Premium mode requires a FAL API key for VEED Fabric. Add it in{' '}
                        <Link href="/settings" className="underline">Settings</Link>.
                      </p>
                    </div>
                  </div>
                )}

                {/* Resolution Selection */}
                <div className="mb-4">
                  <label className="text-xs text-[#374151] mb-2 block">Video Quality</label>
                  <div className="flex gap-2">
                    {['480p', '720p'].map((res) => (
                      <button
                        key={res}
                        onClick={() => setConfig((prev) => ({ ...prev, resolution: res as Resolution }))}
                        disabled={isGeneratingVideo}
                        className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                          config.resolution === res
                            ? 'bg-[#171717] text-white'
                            : 'bg-[#F3F4F6] text-[#374151] hover:bg-[#F3F4F6]'
                        } ${isGeneratingVideo ? 'opacity-50' : ''}`}
                      >
                        {res}
                      </button>
                    ))}
                  </div>
                  <p className="text-xs text-[#9CA3AF] mt-1">
                    480p: $0.08/sec • 720p: $0.15/sec
                  </p>
                </div>

                {/* Error Display */}
                {error && (
                  <div className="mb-4 flex items-center gap-2 p-3 bg-red-50 text-red-700 rounded-lg">
                    <AlertCircle className="h-4 w-4 flex-shrink-0" />
                    <p className="text-sm">{error}</p>
                  </div>
                )}

                {/* Pipeline Status for Quick Mode */}
                {videoMode === 'quick' && isGeneratingVideo && (
                  <div className="mb-4 p-4 bg-purple-50 rounded-xl space-y-3">
                    <p className="text-sm font-medium text-purple-900">Generating Video (Quick Mode)</p>

                    {/* Step 1: Animating */}
                    <div className="flex items-center gap-3">
                      <div className={`w-6 h-6 rounded-full flex items-center justify-center ${
                        pipelineStep === 'animating'
                          ? 'bg-purple-500'
                          : pipelineStep === 'lipsyncing' || pipelineStep === 'completed'
                            ? 'bg-green-500'
                            : 'bg-[#D1D5DB]'
                      }`}>
                        {pipelineStep === 'animating' ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-white" />
                        ) : pipelineStep === 'lipsyncing' || pipelineStep === 'completed' ? (
                          <Check className="h-3.5 w-3.5 text-white" />
                        ) : (
                          <span className="text-xs text-white">1</span>
                        )}
                      </div>
                      <div className="flex-1">
                        <p className={`text-sm ${pipelineStep === 'animating' ? 'text-purple-800 font-medium' : 'text-[#6B7280]'}`}>
                          Animating character with Kling
                        </p>
                        {pipelineStep === 'animating' && (
                          <p className="text-xs text-purple-600">Creating natural body movement...</p>
                        )}
                      </div>
                    </div>

                    {/* Step 2: Lipsyncing */}
                    <div className="flex items-center gap-3">
                      <div className={`w-6 h-6 rounded-full flex items-center justify-center ${
                        pipelineStep === 'lipsyncing' && videoGenerationStatus !== 'post-processing'
                          ? 'bg-purple-500'
                          : videoGenerationStatus === 'post-processing' || pipelineStep === 'completed'
                            ? 'bg-green-500'
                            : 'bg-[#D1D5DB]'
                      }`}>
                        {pipelineStep === 'lipsyncing' && videoGenerationStatus !== 'post-processing' ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-white" />
                        ) : videoGenerationStatus === 'post-processing' || pipelineStep === 'completed' ? (
                          <Check className="h-3.5 w-3.5 text-white" />
                        ) : (
                          <span className="text-xs text-white">2</span>
                        )}
                      </div>
                      <div className="flex-1">
                        <p className={`text-sm ${pipelineStep === 'lipsyncing' && videoGenerationStatus !== 'post-processing' ? 'text-purple-800 font-medium' : 'text-[#6B7280]'}`}>
                          Adding lip sync with Lipsync.dev
                        </p>
                        {pipelineStep === 'lipsyncing' && videoGenerationStatus !== 'post-processing' && (
                          <p className="text-xs text-purple-600">Synchronizing lips to audio...</p>
                        )}
                      </div>
                    </div>

                    {/* Step 3: Post-processing (only if captions enabled) */}
                    {config.hasCaptions && (
                      <div className="flex items-center gap-3">
                        <div className={`w-6 h-6 rounded-full flex items-center justify-center ${
                          videoGenerationStatus === 'post-processing'
                            ? 'bg-purple-500'
                            : pipelineStep === 'completed'
                              ? 'bg-green-500'
                              : 'bg-[#D1D5DB]'
                        }`}>
                          {videoGenerationStatus === 'post-processing' ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin text-white" />
                          ) : pipelineStep === 'completed' ? (
                            <Check className="h-3.5 w-3.5 text-white" />
                          ) : (
                            <span className="text-xs text-white">3</span>
                          )}
                        </div>
                        <div className="flex-1">
                          <p className={`text-sm ${videoGenerationStatus === 'post-processing' ? 'text-purple-800 font-medium' : 'text-[#6B7280]'}`}>
                            Adding captions
                          </p>
                          {videoGenerationStatus === 'post-processing' && (
                            <p className="text-xs text-purple-600">Transcribing and rendering captions...</p>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Video Generation Status for Premium Mode */}
                {videoMode === 'premium' && videoGenerationStatus !== 'idle' && videoGenerationStatus !== 'completed' && (
                  <div className="mb-4 p-4 bg-indigo-50 rounded-xl">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
                        <div>
                          <p className="text-sm font-medium text-indigo-800">
                            {videoGenerationStatus === 'uploading' && 'Uploading files...'}
                            {videoGenerationStatus === 'queued' && 'Queued for processing...'}
                            {videoGenerationStatus === 'processing' && 'Generating lip sync...'}
                          </p>
                          <p className="text-xs text-indigo-600">This may take a few minutes</p>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Generated Video Preview */}
                {generatedVideoUrl && (
                  <div className="mb-4 space-y-3">
                    <div className="aspect-[9/16] max-w-xs mx-auto bg-black rounded-xl overflow-hidden">
                      <video
                        src={generatedVideoUrl}
                        controls
                        autoPlay
                        loop
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <div className="flex gap-2 justify-center">
                      <a
                        href={generatedVideoUrl}
                        download="generated-video.mp4"
                        className="flex items-center gap-2 px-4 py-2 bg-[#171717] hover:bg-[#2a2a2a] text-white text-sm font-medium rounded-xl transition-all"
                      >
                        <Download className="h-4 w-4" />
                        Download Video
                      </a>
                      <button
                        onClick={() => {
                          setGeneratedVideoUrl(null);
                          setVideoGenerationStatus('idle');
                          setVideoRequestId(null);
                          setPipelineStep('idle');
                          setAnimatedVideoUrl(null);
                          setKlingTaskId(null);
                          setLipsyncJobId(null);
                        }}
                        className="flex items-center gap-2 px-4 py-2 bg-[#F3F4F6] hover:bg-[#F3F4F6] text-[#374151] text-sm font-medium rounded-xl transition-all"
                      >
                        <RefreshCw className="h-4 w-4" />
                        Generate New
                      </button>
                    </div>
                  </div>
                )}

                {/* Generate Button */}
                {!generatedVideoUrl && !isGeneratingVideo && (
                  <button
                    onClick={handleGenerateVideo}
                    disabled={
                      isGeneratingVideo ||
                      (videoMode === 'quick' && !hasKieKey) ||
                      (videoMode === 'premium' && !hasFalKey)
                    }
                    className={`w-full flex items-center justify-center gap-2 px-6 py-4 text-white text-base font-medium rounded-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed ${
                      videoMode === 'quick'
                        ? 'bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700'
                        : 'bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700'
                    }`}
                  >
                    <Sparkles className="h-5 w-5" />
                    {videoMode === 'quick'
                      ? 'Generate Video (Quick Mode)'
                      : 'Generate Video (Premium Mode)'
                    }
                  </button>
                )}
              </div>
            ) : (
              <div className="border-t border-[rgba(34,42,53,0.06)] pt-6">
                <div className="text-center py-8 bg-[#F3F4F6] rounded-xl">
                  <Video className="h-10 w-10 mx-auto text-[#9CA3AF] mb-3" />
                  <p className="text-[#374151] font-medium mb-1">Ready to Generate</p>
                  <p className="text-sm text-[#9CA3AF]">
                    {!selectedImage && !generatedAudioUrl
                      ? 'Select a character image and generate audio first'
                      : !selectedImage
                        ? 'Select a character image first'
                        : 'Generate audio from your script first'
                    }
                  </p>
                </div>
              </div>
            )}

            {/* Additional Settings (collapsed by default) */}
            <details className="border-t border-[rgba(34,42,53,0.06)] pt-4">
              <summary className="text-sm font-medium text-[#374151] cursor-pointer hover:text-[#171717]">
                Advanced Settings
              </summary>
              <div className="mt-4 space-y-4">
                {/* Production Title */}
                <div>
                  <h3 className="text-sm font-medium text-[#171717] mb-3">Production Title</h3>
                  <input
                    type="text"
                    value={config.title}
                    onChange={(e) => setConfig((prev) => ({ ...prev, title: e.target.value }))}
                    placeholder={selectedScript?.title || 'Enter production title...'}
                    className="w-full px-4 py-3 bg-[#F3F4F6] border border-[rgba(34,42,53,0.06)] rounded-xl text-[#171717] focus:outline-none focus:ring-2 focus:ring-[#C15F3C]/20"
                  />
                </div>

                <div>
                  <h3 className="text-sm font-medium text-[#171717] mb-3">Aspect Ratio</h3>
                  <div className="grid grid-cols-4 gap-3">
                    {(Object.entries(ASPECT_RATIO_INFO) as [AspectRatio, typeof ASPECT_RATIO_INFO[AspectRatio]][]).map(
                      ([key, info]) => (
                        <button
                          key={key}
                          onClick={() => setConfig((prev) => ({ ...prev, aspectRatio: key }))}
                          className={`p-3 rounded-xl border text-center transition-all ${
                            config.aspectRatio === key
                              ? 'border-[#171717] bg-[#F9FAFB]'
                              : 'border-[rgba(34,42,53,0.06)] hover:border-[rgba(34,42,53,0.12)]'
                          }`}
                        >
                          <p className="font-medium text-[#171717]">{info.name}</p>
                          <p className="text-xs text-[#374151] mt-0.5">{info.description}</p>
                        </button>
                      )
                    )}
                  </div>
                </div>
              </div>
            </details>
          </div>
        );

      case 'post':
        return (
          <div className="space-y-6">
            <div>
              <h3 className="text-sm font-medium text-[#171717] mb-3">Captions</h3>
              <label className="flex items-center gap-3 p-4 rounded-xl border border-[rgba(34,42,53,0.06)] cursor-pointer hover:border-[rgba(34,42,53,0.12)] transition-all">
                <input
                  type="checkbox"
                  checked={config.hasCaptions}
                  onChange={(e) =>
                    setConfig((prev) => ({ ...prev, hasCaptions: e.target.checked }))
                  }
                  className="w-5 h-5 rounded border-[rgba(34,42,53,0.06)] text-[#374151] focus:ring-[#C15F3C]"
                />
                <div>
                  <p className="font-medium text-[#171717]">Add Auto-Generated Captions</p>
                  <p className="text-sm text-[#374151]">
                    Automatically add animated captions to your video
                  </p>
                </div>
              </label>
            </div>

            <div>
              <h3 className="text-sm font-medium text-[#171717] mb-3">Background Music</h3>
              <label className="flex items-center gap-3 p-4 rounded-xl border border-[rgba(34,42,53,0.06)] cursor-pointer hover:border-[rgba(34,42,53,0.12)] transition-all">
                <input
                  type="checkbox"
                  checked={config.hasMusic}
                  onChange={(e) =>
                    setConfig((prev) => ({ ...prev, hasMusic: e.target.checked }))
                  }
                  className="w-5 h-5 rounded border-[rgba(34,42,53,0.06)] text-[#374151] focus:ring-[#C15F3C]"
                />
                <div>
                  <p className="font-medium text-[#171717]">Add Background Music</p>
                  <p className="text-sm text-[#374151]">
                    Add ambient music to enhance your video
                  </p>
                </div>
              </label>

              {config.hasMusic && (
                <div className="mt-4 p-4 bg-[#F3F4F6] rounded-xl">
                  <label className="text-sm font-medium text-[#171717] block mb-2">
                    Music Volume: {config.musicVolume}%
                  </label>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={config.musicVolume}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        musicVolume: parseInt(e.target.value),
                      }))
                    }
                    className="w-full"
                  />
                </div>
              )}
            </div>
          </div>
        );

      case 'review':
        return (
          <div className="space-y-4">
            <h3 className="text-sm font-medium text-[#171717] mb-3">Review Your Production</h3>

            <div className="divide-y divide-[rgba(34,42,53,0.06)] rounded-xl border border-[rgba(34,42,53,0.06)] overflow-hidden">
              <div className="p-4 bg-white">
                <p className="text-xs text-[#9CA3AF] uppercase tracking-wider mb-1">Title</p>
                <p className="font-medium text-[#171717]">
                  {config.title || selectedScript?.title || 'Untitled Production'}
                </p>
              </div>
              <div className="p-4 bg-white">
                <p className="text-xs text-[#9CA3AF] uppercase tracking-wider mb-1">
                  Character
                </p>
                <p className="font-medium text-[#171717]">
                  {selectedInfluencer?.name} / {selectedCharacter?.name || 'Not selected'}
                </p>
              </div>
              <div className="p-4 bg-white">
                <p className="text-xs text-[#9CA3AF] uppercase tracking-wider mb-1">Script</p>
                <p className="font-medium text-[#171717]">
                  {selectedScript?.title || 'Not selected'}
                </p>
                {selectedScript && (
                  <p className="text-sm text-[#374151] mt-1 line-clamp-2">
                    {selectedScript.hook}
                  </p>
                )}
              </div>
              <div className="p-4 bg-white">
                <p className="text-xs text-[#9CA3AF] uppercase tracking-wider mb-1">Voice</p>
                <p className="font-medium text-[#171717]">
                  {selectedVoice?.name || 'Not selected'}
                </p>
              </div>
              <div className="p-4 bg-white">
                <p className="text-xs text-[#9CA3AF] uppercase tracking-wider mb-1">
                  Video Settings
                </p>
                <p className="font-medium text-[#171717]">
                  {VIDEO_PROVIDER_INFO[config.videoProvider].name} - {config.aspectRatio} -{' '}
                  {config.resolution}
                </p>
              </div>
              <div className="p-4 bg-white">
                <p className="text-xs text-[#9CA3AF] uppercase tracking-wider mb-1">
                  Post-Processing
                </p>
                <p className="font-medium text-[#171717]">
                  {config.hasCaptions ? 'Captions' : ''}
                  {config.hasCaptions && config.hasMusic ? ' + ' : ''}
                  {config.hasMusic ? `Music (${config.musicVolume}%)` : ''}
                  {!config.hasCaptions && !config.hasMusic ? 'None' : ''}
                </p>
              </div>
            </div>

            {error && (
              <div className="flex items-center gap-2 p-4 bg-red-50 text-red-700 rounded-xl">
                <AlertCircle className="h-5 w-5 flex-shrink-0" />
                <p className="text-sm">{error}</p>
              </div>
            )}
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-6 py-12">
      {/* Header */}
      <div className="flex items-center gap-4 mb-8">
        <Link
          href="/influencers/produce"
          className="p-2 rounded-lg hover:bg-[#F3F4F6] transition-all"
        >
          <ArrowLeft className="h-5 w-5 text-[#374151]" />
        </Link>
        <div>
          <h1 className="text-2xl font-semibold text-[#171717] tracking-tight">
            New Production
          </h1>
          <p className="text-[#374151] mt-1">Create a new AI influencer video</p>
        </div>
      </div>

      {/* Step Progress */}
      <div className="flex items-center mb-8 overflow-x-auto pb-2">
        {STEPS.map((step, index) => {
          const currentIndex = STEPS.findIndex((s) => s.id === currentStep);
          const isActive = step.id === currentStep;
          const isCompleted = index < currentIndex;
          const Icon = step.icon;

          return (
            <div key={step.id} className="flex items-center">
              <button
                onClick={() => index <= currentIndex && setCurrentStep(step.id)}
                disabled={index > currentIndex}
                className={`flex items-center gap-2 px-3 py-2 rounded-lg transition-all ${
                  isActive
                    ? 'bg-[#171717] text-white'
                    : isCompleted
                    ? 'text-[#374151] hover:bg-[#F9FAFB]'
                    : 'text-[#9CA3AF]'
                }`}
              >
                {isCompleted ? (
                  <Check className="h-4 w-4" />
                ) : (
                  <Icon className="h-4 w-4" />
                )}
                <span className="text-sm font-medium whitespace-nowrap">{step.label}</span>
              </button>
              {index < STEPS.length - 1 && (
                <ChevronRight className="h-4 w-4 mx-1 text-[#9CA3AF] flex-shrink-0" />
              )}
            </div>
          );
        })}
      </div>

      {/* Content */}
      <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-6 mb-6">
        {renderStepContent()}
      </div>

      {/* Navigation */}
      <div className="flex items-center justify-between">
        <button
          onClick={goToPrevStep}
          disabled={currentStep === STEPS[0].id}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-all ${
            currentStep === STEPS[0].id
              ? 'text-[#9CA3AF] cursor-not-allowed'
              : 'text-[#374151] hover:text-[#171717] hover:bg-[#F3F4F6]'
          }`}
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </button>

        {currentStep === 'review' ? (
          <button
            onClick={handleSubmit}
            disabled={isSubmitting}
            className="flex items-center gap-2 px-6 py-3 bg-[#171717] hover:bg-[#2a2a2a] text-white text-sm font-medium rounded-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Creating...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                Start Production
              </>
            )}
          </button>
        ) : (
          <button
            onClick={goToNextStep}
            disabled={!canProceed()}
            className={`flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-medium transition-all ${
              canProceed()
                ? 'bg-[#171717] hover:bg-[#2a2a2a] text-white'
                : 'bg-[#E5E7EB] text-[#9CA3AF] cursor-not-allowed'
            }`}
          >
            Continue
            <ArrowRight className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}
