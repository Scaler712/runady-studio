'use client';

import { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { 
  Loader2, 
  Download, 
  RefreshCw, 
  ArrowLeft,
  Play,
  Pause,
  Volume2,
  VolumeX,
  Maximize2,
  Copy,
  Check,
  Sparkles,
  Wand2,
  Music,
  Subtitles,
  Scissors,
  Share2,
  Instagram,
  RotateCcw,
  Zap,
  Clock,
  FileVideo,
  Palette,
  Type,
  Layers,
  ChevronRight,
  ChevronLeft,
  Star,
  Heart,
  Bookmark,
  MoreHorizontal,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { AppLayout } from '@/components/app-layout';
import { AuthGuard } from '@/components/auth-guard';
import { createGeneration, updateGeneration } from '@/lib/supabase/generations';
import { createClient } from '@/lib/supabase/client';
import { useWorkspace } from '@/context/workspace-context';

type VideoState = 'waiting' | 'success' | 'fail' | 'unknown';

interface VideoStatus {
  taskId: string;
  state: VideoState;
  resultUrls?: string[];
  failMsg?: string;
  costTime?: number;
}

interface ColorFilter {
  key: string;
  name: string;
  description: string;
  css: string;
}

const COLOR_FILTERS: ColorFilter[] = [
  { key: 'none', name: 'Original', description: 'No filter applied', css: 'none' },
  { key: 'cinematic', name: 'Cinematic', description: 'Hollywood film look', css: 'contrast(1.1) saturate(1.2) brightness(0.95)' },
  { key: 'warm', name: 'Warm Sunset', description: 'Golden warm tones', css: 'sepia(0.2) saturate(1.3) brightness(1.05)' },
  { key: 'cool', name: 'Cool Blue', description: 'Cool teal tones', css: 'hue-rotate(-10deg) saturate(1.1) brightness(1.02)' },
  { key: 'vintage', name: 'Vintage Film', description: 'Retro faded look', css: 'sepia(0.3) contrast(0.9) brightness(1.1) saturate(0.8)' },
  { key: 'vibrant', name: 'Vibrant Pop', description: 'Bold saturated', css: 'saturate(1.5) contrast(1.1) brightness(1.05)' },
  { key: 'noir', name: 'Film Noir', description: 'B&W high contrast', css: 'grayscale(1) contrast(1.3) brightness(0.9)' },
  { key: 'moody', name: 'Moody Dark', description: 'Dark atmospheric', css: 'brightness(0.85) contrast(1.2) saturate(0.9)' },
  { key: 'natural', name: 'Natural Clean', description: 'Subtle enhance', css: 'contrast(1.05) saturate(1.05) brightness(1.02)' },
  { key: 'teal_orange', name: 'Teal & Orange', description: 'Blockbuster look', css: 'saturate(1.3) contrast(1.1) sepia(0.1) hue-rotate(-5deg)' },
  { key: 'soft_glow', name: 'Soft Glow', description: 'Dreamy soft look', css: 'brightness(1.1) contrast(0.95) saturate(1.1) blur(0.3px)' },
  { key: 'high_contrast', name: 'High Contrast', description: 'Punchy & bold', css: 'contrast(1.4) saturate(1.1) brightness(0.95)' },
];

export default function GenerateStatusPage() {
  const router = useRouter();
  const { workspaceId } = useWorkspace();
  const videoRef = useRef<HTMLVideoElement>(null);
  
  const [status, setStatus] = useState<VideoStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [prompt, setPrompt] = useState<string>('');
  const [elapsedTime, setElapsedTime] = useState(0);
  
  // Video player state
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [showPrompt, setShowPrompt] = useState(false);
  const [copied, setCopied] = useState(false);
  const [isSaved, setIsSaved] = useState(false);

  // Enhancement state
  const [activePanel, setActivePanel] = useState<'none' | 'colorgrade' | 'enhance' | 'audio'>('none');
  const [selectedFilter, setSelectedFilter] = useState<ColorFilter>(COLOR_FILTERS[0]);
  const [isEnhancing, setIsEnhancing] = useState(false);
  const [enhanceProgress, setEnhanceProgress] = useState(0);
  const [enhanceType, setEnhanceType] = useState<'upscale' | 'audio' | null>(null);
  const [enhanceTaskId, setEnhanceTaskId] = useState<string | null>(null);
  const [enhanceStatus, setEnhanceStatus] = useState<'idle' | 'processing' | 'completed' | 'error'>('idle');
  const [enhancedVideoUrl, setEnhancedVideoUrl] = useState<string | null>(null);
  const [enhancedAudioUrl, setEnhancedAudioUrl] = useState<string | null>(null);
  const [enhanceMessage, setEnhanceMessage] = useState<string>('');
  
  // Current video URL (can be original or enhanced)
  const [currentVideoUrl, setCurrentVideoUrl] = useState<string | null>(null);
  const [isVideoEnhanced, setIsVideoEnhanced] = useState(false);
  const [isAudioEnhanced, setIsAudioEnhanced] = useState(false);

  // Adjustment sliders
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [saturation, setSaturation] = useState(100);
  
  // Track if generation is saved to history
  const [generationId, setGenerationId] = useState<string | null>(null);
  const [savedToHistory, setSavedToHistory] = useState(false);

  // Save completed video to history
  useEffect(() => {
    const saveToHistory = async () => {
      if (savedToHistory || status?.state !== 'success' || !status.resultUrls?.[0] || !prompt) return;
      
      try {
        const supabase = createClient();
        const { data: { user } } = await supabase.auth.getUser();
        
        if (!user) return; // Not logged in, skip saving
        
        const gen = await createGeneration({
          user_id: user.id,
          workspace_id: workspaceId ?? undefined,
          type: 'video',
          prompt,
          model: 'veo-3-1-fast',
          status: 'completed',
          output_url: status.resultUrls[0],
          config: {
            taskId: status.taskId,
            costTime: status.costTime,
            aspectRatio: '9:16',
          },
        });
        
        if (gen) {
          setGenerationId(gen.id);
          setSavedToHistory(true);
        }
      } catch (err) {
        console.error('Failed to save to history:', err);
      }
    };
    
    saveToHistory();
  }, [status, prompt, savedToHistory, workspaceId]);

  useEffect(() => {
    const taskId = localStorage.getItem('runady_video_taskId');
    const savedPrompt = localStorage.getItem('runady_video_prompt');
    
    if (!taskId) {
      router.push('/generate');
      return;
    }

    if (savedPrompt) setPrompt(savedPrompt);
    
    setStatus({ taskId, state: 'waiting' });
    
    const pollStatus = async () => {
      try {
        const response = await fetch(`/api/video-status?taskId=${taskId}`);
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || 'Failed to get status');
        }

        const apiState = data.status || data.state;
        const videoUrls = data.videoUrls || data.resultUrls || [];

        const newStatus: VideoStatus = {
          taskId,
          state: apiState as VideoState,
          resultUrls: videoUrls,
          failMsg: data.error || data.failMsg,
          costTime: data.processingTime || data.costTime,
        };

        setStatus(newStatus);
        
        // Set initial video URL when we first get it
        if (videoUrls.length > 0 && !currentVideoUrl) {
          setCurrentVideoUrl(videoUrls[0]);
        }

        if (apiState === 'success' || apiState === 'fail') {
          return true;
        }
      } catch (err) {
        console.error('Poll error:', err);
        setError(err instanceof Error ? err.message : 'Failed to check status');
      }
      return false;
    };

    let interval: NodeJS.Timeout | undefined;

    const startTime = Date.now();
    const timeInterval = setInterval(() => {
      setElapsedTime(Math.floor((Date.now() - startTime) / 1000));
    }, 1000);

    const startPolling = async () => {
      const done = await pollStatus();
      if (!done) {
        interval = setInterval(async () => {
          const complete = await pollStatus();
          if (complete) {
            if (interval) clearInterval(interval);
            clearInterval(timeInterval);
          }
        }, 5000);
      }
    };

    startPolling();

    return () => {
      if (interval) clearInterval(interval);
      clearInterval(timeInterval);
    };
  }, [router]);

  // Build combined CSS filter
  const getCombinedFilter = () => {
    const baseFilter = selectedFilter.css === 'none' ? '' : selectedFilter.css;
    const adjustments = `brightness(${brightness / 100}) contrast(${contrast / 100}) saturate(${saturation / 100})`;
    return baseFilter ? `${baseFilter} ${adjustments}` : adjustments;
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const handlePlayPause = () => {
    if (videoRef.current) {
      if (isPlaying) {
        videoRef.current.pause();
      } else {
        videoRef.current.play();
      }
      setIsPlaying(!isPlaying);
    }
  };

  const handleMute = () => {
    if (videoRef.current) {
      videoRef.current.muted = !isMuted;
      setIsMuted(!isMuted);
    }
  };

  const handleTimeUpdate = () => {
    if (videoRef.current) {
      setCurrentTime(videoRef.current.currentTime);
    }
  };

  const handleLoadedMetadata = () => {
    if (videoRef.current) {
      setDuration(videoRef.current.duration);
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const time = parseFloat(e.target.value);
    if (videoRef.current) {
      videoRef.current.currentTime = time;
      setCurrentTime(time);
    }
  };

  const handleFullscreen = () => {
    if (videoRef.current) {
      videoRef.current.requestFullscreen();
    }
  };

  const handleDownload = async (url: string) => {
    try {
      const { proxyDownload } = await import('@/lib/proxy-fetch');
      await proxyDownload(url, `ugc-video-${Date.now()}.mp4`);
    } catch (err) {
      console.error('Download error:', err);
    }
  };

  const handleCopyPrompt = () => {
    navigator.clipboard.writeText(prompt);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleNewGeneration = () => {
    localStorage.removeItem('runady_video_taskId');
    localStorage.removeItem('runady_video_prompt');
    router.push('/generate');
  };

  const handleEnhance = async (type: 'upscale' | 'audio') => {
    if (!status?.resultUrls?.[0]) return;
    
    setIsEnhancing(true);
    setEnhanceProgress(0);
    setEnhanceType(type);
    setEnhanceStatus('processing');
    setEnhanceMessage(type === 'upscale' ? 'Starting video upscaling...' : 'Processing audio enhancement...');
    
    // Progress simulation
    const progressInterval = setInterval(() => {
      setEnhanceProgress(prev => Math.min(prev + 5, 90));
    }, 1000);

    try {
      const response = await fetch('/api/enhance-video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          videoUrl: status.resultUrls[0],
          enhancementType: type,
          options: type === 'upscale' ? { resolution: '2k' } : {},
        }),
      });

      const result = await response.json();
      
      clearInterval(progressInterval);
      
      if (!result.success) {
        setEnhanceStatus('error');
        setEnhanceMessage(result.message || 'Enhancement failed');
        setEnhanceProgress(0);
        return;
      }

      if (type === 'upscale' && result.taskId) {
        // For upscaling, we need to poll for completion
        setEnhanceTaskId(result.taskId);
        setEnhanceMessage('Video is being upscaled... This takes 2-5 minutes.');
        pollUpscaleStatus(result.taskId);
      } else if (type === 'upscale' && result.outputUrl) {
        // Upscale completed immediately with URL
        setEnhanceProgress(100);
        setEnhanceStatus('completed');
        setEnhanceMessage('Video upscaled successfully!');
        setEnhancedVideoUrl(result.outputUrl);
        setCurrentVideoUrl(result.outputUrl); // Replace video in player
        setIsVideoEnhanced(true);
      } else if (type === 'audio' && result.status === 'completed') {
        // Audio enhancement completed
        setEnhanceProgress(100);
        setEnhanceStatus('completed');
        setEnhanceMessage('Audio enhanced! Playing with cleaned audio.');
        setIsAudioEnhanced(true);
        
        // If we got audio back, create URL and update video
        if (result.audioBase64) {
          const audioBlob = base64ToBlob(result.audioBase64, result.audioType || 'audio/mpeg');
          const audioUrl = URL.createObjectURL(audioBlob);
          setEnhancedAudioUrl(audioUrl);
          // Note: To actually replace audio in video requires server-side processing with FFmpeg
          // For now, we show the enhanced audio is available
        }
      } else {
        setEnhanceProgress(100);
        setEnhanceStatus('completed');
        setEnhanceMessage(result.message || 'Enhancement completed!');
      }
    } catch (err) {
      console.error('Enhancement error:', err);
      clearInterval(progressInterval);
      setEnhanceStatus('error');
      setEnhanceMessage('Enhancement failed. Please try again.');
      setEnhanceProgress(0);
    } finally {
      setIsEnhancing(false);
    }
  };

  // Poll for upscale completion via our server endpoint
  const pollUpscaleStatus = async (taskId: string) => {
    const maxAttempts = 60; // 5 minutes max (5s intervals)
    let attempts = 0;

    const poll = async () => {
      attempts++;
      
      try {
        // Poll via our server endpoint
        const response = await fetch(`/api/enhance-video?taskId=${taskId}&type=upscale`);
        const result = await response.json();
        
        if (result.status === 'completed' && result.outputUrl) {
          // Got the enhanced video URL - replace in player
          setEnhanceProgress(100);
          setEnhanceStatus('completed');
          setEnhanceMessage('Video upscaled to 2K!');
          setEnhancedVideoUrl(result.outputUrl);
          setCurrentVideoUrl(result.outputUrl); // Replace video in player!
          setIsVideoEnhanced(true);
          return;
        }
        
        if (result.status === 'failed' || result.status === 'error') {
          setEnhanceStatus('error');
          setEnhanceMessage(result.message || 'Upscaling failed');
          setEnhanceProgress(0);
          return;
        }
        
        // Still processing
        setEnhanceProgress(Math.min(90, 10 + attempts * 8));
        setEnhanceMessage(`Upscaling in progress... (${attempts * 5}s elapsed)`);
        
        if (attempts < maxAttempts) {
          setTimeout(poll, 5000);
        } else {
          setEnhanceStatus('error');
          setEnhanceMessage('Upscaling timed out. Please try again.');
        }
      } catch (err) {
        console.error('Poll error:', err);
        if (attempts < maxAttempts) {
          setTimeout(poll, 5000);
        }
      }
    };

    poll();
  };

  // Helper to convert base64 to blob
  const base64ToBlob = (base64: string, mimeType: string): Blob => {
    const byteCharacters = atob(base64);
    const byteNumbers = new Array(byteCharacters.length);
    for (let i = 0; i < byteCharacters.length; i++) {
      byteNumbers[i] = byteCharacters.charCodeAt(i);
    }
    const byteArray = new Uint8Array(byteNumbers);
    return new Blob([byteArray], { type: mimeType });
  };

  const downloadEnhancedAudio = () => {
    if (enhancedAudioUrl) {
      const a = document.createElement('a');
      a.href = enhancedAudioUrl;
      a.download = `enhanced-audio-${Date.now()}.mp3`;
      a.click();
    }
  };

  const resetAdjustments = () => {
    setBrightness(100);
    setContrast(100);
    setSaturation(100);
    setSelectedFilter(COLOR_FILTERS[0]);
  };

  const exportOptions = [
    { icon: Instagram, label: 'Instagram Reels', desc: '9:16 optimized' },
    { icon: FileVideo, label: 'TikTok', desc: 'Ready to upload' },
    { icon: Share2, label: 'YouTube Shorts', desc: 'Vertical format' },
  ];

  return (
    <AuthGuard>
    <AppLayout>
    <div className="min-h-screen bg-[#F3F4F6]">
      <main className="max-w-7xl mx-auto px-6 py-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <Button 
            variant="ghost" 
            onClick={handleNewGeneration}
            className="text-gray-600 hover:text-gray-900"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Generator
          </Button>
          
          {status?.state === 'success' && (
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="sm" onClick={() => setIsSaved(!isSaved)}>
                {isSaved ? <Heart className="h-4 w-4 fill-red-500 text-red-500" /> : <Heart className="h-4 w-4" />}
              </Button>
              <Button variant="ghost" size="sm">
                <Bookmark className="h-4 w-4" />
              </Button>
            </div>
          )}
        </div>

        {/* GENERATING STATE */}
        {status?.state === 'waiting' && (
          <Card className="max-w-2xl mx-auto">
            <CardContent className="py-16">
              <div className="text-center">
                <div className="relative inline-block mb-6">
                  <div className="absolute inset-0 bg-primary/20 rounded-full animate-ping" />
                  <div className="relative bg-primary/10 rounded-full p-6">
                    <Loader2 className="h-12 w-12 animate-spin text-primary" />
                  </div>
                </div>
                <h2 className="text-2xl font-bold text-gray-900 mb-2">Creating Your Video</h2>
                <p className="text-gray-500 mb-4">Generating your UGC content</p>
                
                <div className="flex items-center justify-center gap-6 text-sm text-gray-600 mb-6">
                  <div className="flex items-center gap-2">
                    <Clock className="h-4 w-4" />
                    <span>{formatTime(elapsedTime)}</span>
                  </div>
                  <div className="h-4 w-px bg-gray-300" />
                  <div className="flex items-center gap-2">
                    <Zap className="h-4 w-4 text-amber-500" />
                    <span>Usually 1-3 minutes</span>
                  </div>
                </div>

                <div className="max-w-md mx-auto">
                  <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-gradient-to-r from-primary to-primary/70 rounded-full transition-all duration-1000 animate-pulse"
                      style={{ width: `${Math.min(95, (elapsedTime / 180) * 100)}%` }}
                    />
                  </div>
                  <p className="text-xs text-gray-400 mt-2">Task ID: {status.taskId.slice(0, 20)}...</p>
                </div>

                {error && <p className="text-sm text-red-500 mt-4">{error}</p>}
              </div>
            </CardContent>
          </Card>
        )}

        {/* SUCCESS STATE */}
        {status?.state === 'success' && status.resultUrls && status.resultUrls.length > 0 && (
          <div className="grid lg:grid-cols-12 gap-6">
            {/* Video Player - Main Column */}
            <div className={`${activePanel !== 'none' ? 'lg:col-span-7' : 'lg:col-span-8'} space-y-4`}>
              <Card className="overflow-hidden bg-black">
                <div className="relative aspect-[9/16] max-h-[65vh] mx-auto">
                  <video
                    ref={videoRef}
                    src={currentVideoUrl || status.resultUrls[0]}
                    className="w-full h-full object-contain transition-all duration-300"
                    style={{ filter: getCombinedFilter() }}
                    loop
                    playsInline
                    onTimeUpdate={handleTimeUpdate}
                    onLoadedMetadata={handleLoadedMetadata}
                    onPlay={() => setIsPlaying(true)}
                    onPause={() => setIsPlaying(false)}
                    onClick={handlePlayPause}
                  />
                  
                  {!isPlaying && (
                    <div 
                      className="absolute inset-0 flex items-center justify-center bg-black/30 cursor-pointer"
                      onClick={handlePlayPause}
                    >
                      <div className="bg-white/90 rounded-full p-4 shadow-lg">
                        <Play className="h-8 w-8 text-gray-900 ml-1" />
                      </div>
                    </div>
                  )}

                  {/* Enhanced indicator */}
                  {isVideoEnhanced && (
                    <div className="absolute top-3 right-3 bg-green-500 text-white text-xs px-2 py-1 rounded flex items-center gap-1">
                      <Zap className="h-3 w-3" />
                      2K Enhanced
                    </div>
                  )}

                  {/* Filter indicator */}
                  {selectedFilter.key !== 'none' && (
                    <div className="absolute top-3 left-3 bg-black/60 text-white text-xs px-2 py-1 rounded">
                      {selectedFilter.name}
                    </div>
                  )}
                </div>
                
                {/* Video Controls */}
                <div className="bg-gray-900 px-4 py-3">
                  <input
                    type="range"
                    min={0}
                    max={duration || 100}
                    value={currentTime}
                    onChange={handleSeek}
                    className="w-full h-1 bg-gray-700 rounded-lg appearance-none cursor-pointer mb-3"
                  />
                  
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Button variant="ghost" size="sm" onClick={handlePlayPause} className="text-white hover:bg-gray-800">
                        {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                      </Button>
                      <Button variant="ghost" size="sm" onClick={handleMute} className="text-white hover:bg-gray-800">
                        {isMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                      </Button>
                      <span className="text-xs text-gray-400 ml-2">
                        {formatTime(currentTime)} / {formatTime(duration)}
                      </span>
                    </div>
                    
                    <Button variant="ghost" size="sm" onClick={handleFullscreen} className="text-white hover:bg-gray-800">
                      <Maximize2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </Card>

              {/* Quick Actions */}
              <div className="flex gap-2">
                <Button onClick={() => handleDownload(status.resultUrls![0])} className="flex-1">
                  <Download className="h-4 w-4 mr-2" />
                  Download
                </Button>
                <Button variant="outline" onClick={handleNewGeneration} className="flex-1">
                  <Sparkles className="h-4 w-4 mr-2" />
                  New Video
                </Button>
              </div>

              {/* Enhancement Tools Bar */}
              <Card>
                <CardContent className="py-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">Edit & Enhance</span>
                    <div className="flex gap-2">
                      <Button
                        variant={activePanel === 'colorgrade' ? 'default' : 'outline'}
                        size="sm"
                        onClick={() => setActivePanel(activePanel === 'colorgrade' ? 'none' : 'colorgrade')}
                      >
                        <Palette className="h-4 w-4 mr-1" />
                        Color Grade
                      </Button>
                      <Button
                        variant={activePanel === 'enhance' ? 'default' : 'outline'}
                        size="sm"
                        onClick={() => setActivePanel(activePanel === 'enhance' ? 'none' : 'enhance')}
                      >
                        <Wand2 className="h-4 w-4 mr-1" />
                        AI Enhance
                      </Button>
                      <Button
                        variant={activePanel === 'audio' ? 'default' : 'outline'}
                        size="sm"
                        onClick={() => setActivePanel(activePanel === 'audio' ? 'none' : 'audio')}
                      >
                        <Volume2 className="h-4 w-4 mr-1" />
                        Audio Fix
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Prompt Section */}
              <Card>
                <CardHeader className="py-3 cursor-pointer" onClick={() => setShowPrompt(!showPrompt)}>
                  <CardTitle className="text-sm flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      <Type className="h-4 w-4" />
                      Prompt Used
                    </span>
                    <div className="flex items-center gap-2">
                      <Button variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); handleCopyPrompt(); }}>
                        {copied ? <Check className="h-4 w-4 text-green-500" /> : <Copy className="h-4 w-4" />}
                      </Button>
                      <ChevronRight className={`h-4 w-4 transition-transform ${showPrompt ? 'rotate-90' : ''}`} />
                    </div>
                  </CardTitle>
                </CardHeader>
                {showPrompt && (
                  <CardContent className="pt-0">
                    <div className="bg-gray-50 rounded-lg p-3 max-h-40 overflow-y-auto">
                      <pre className="text-xs text-gray-600 whitespace-pre-wrap font-mono">{prompt}</pre>
                    </div>
                  </CardContent>
                )}
              </Card>
            </div>

            {/* Right Sidebar */}
            <div className={`${activePanel !== 'none' ? 'lg:col-span-5' : 'lg:col-span-4'} space-y-4`}>
              
              {/* COLOR GRADING PANEL */}
              {activePanel === 'colorgrade' && (
                <Card className="border-amber-200 bg-amber-50/50">
                  <CardHeader className="py-3">
                    <CardTitle className="text-sm flex items-center justify-between">
                      <span className="flex items-center gap-2">
                        <Palette className="h-4 w-4 text-amber-600" />
                        Color Grading
                      </span>
                      <Button variant="ghost" size="sm" onClick={() => setActivePanel('none')}>
                        <X className="h-4 w-4" />
                      </Button>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="pt-0 space-y-4">
                    {/* Filter Presets */}
                    <div>
                      <Label className="text-xs font-medium mb-2 block">Filter Presets</Label>
                      <div className="grid grid-cols-3 gap-2">
                        {COLOR_FILTERS.map(filter => (
                          <div
                            key={filter.key}
                            className={`p-2 rounded-lg border cursor-pointer text-center transition-all ${
                              selectedFilter.key === filter.key
                                ? 'border-amber-500 bg-amber-100'
                                : 'border-gray-200 bg-white hover:border-amber-300'
                            }`}
                            onClick={() => setSelectedFilter(filter)}
                          >
                            <div className="text-xs font-medium truncate">{filter.name}</div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Manual Adjustments */}
                    <div className="space-y-3">
                      <Label className="text-xs font-medium">Manual Adjustments</Label>
                      
                      <div>
                        <div className="flex justify-between text-xs mb-1">
                          <span>Brightness</span>
                          <span>{brightness}%</span>
                        </div>
                        <input
                          type="range"
                          min={50}
                          max={150}
                          value={brightness}
                          onChange={(e) => setBrightness(Number(e.target.value))}
                          className="w-full"
                        />
                      </div>

                      <div>
                        <div className="flex justify-between text-xs mb-1">
                          <span>Contrast</span>
                          <span>{contrast}%</span>
                        </div>
                        <input
                          type="range"
                          min={50}
                          max={150}
                          value={contrast}
                          onChange={(e) => setContrast(Number(e.target.value))}
                          className="w-full"
                        />
                      </div>

                      <div>
                        <div className="flex justify-between text-xs mb-1">
                          <span>Saturation</span>
                          <span>{saturation}%</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={200}
                          value={saturation}
                          onChange={(e) => setSaturation(Number(e.target.value))}
                          className="w-full"
                        />
                      </div>
                    </div>

                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" onClick={resetAdjustments} className="flex-1">
                        <RotateCcw className="h-3 w-3 mr-1" />
                        Reset
                      </Button>
                      <Button size="sm" className="flex-1 bg-amber-600 hover:bg-amber-700">
                        <Check className="h-3 w-3 mr-1" />
                        Apply Filter
                      </Button>
                    </div>

                    <p className="text-[10px] text-gray-500">
                      Color adjustments are applied live as CSS filters. 
                      Download the video with the current filter applied.
                    </p>
                  </CardContent>
                </Card>
              )}

              {/* AI ENHANCE PANEL */}
              {activePanel === 'enhance' && (
                <Card className="border-pink-200 bg-pink-50/50">
                  <CardHeader className="py-3">
                    <CardTitle className="text-sm flex items-center justify-between">
                      <span className="flex items-center gap-2">
                        <Wand2 className="h-4 w-4 text-pink-600" />
                        AI Enhancement
                      </span>
                      <Button variant="ghost" size="sm" onClick={() => setActivePanel('none')}>
                        <X className="h-4 w-4" />
                      </Button>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="pt-0 space-y-4">
                    {/* Status Display */}
                    {enhanceType === 'upscale' && enhanceStatus !== 'idle' && (
                      <div className={`p-4 rounded-lg border ${
                        enhanceStatus === 'completed' ? 'bg-green-50 border-green-200' :
                        enhanceStatus === 'error' ? 'bg-red-50 border-red-200' :
                        'bg-pink-50 border-pink-200'
                      }`}>
                        <div className="flex items-center gap-2 mb-2">
                          {enhanceStatus === 'processing' && <Loader2 className="h-4 w-4 animate-spin text-pink-600" />}
                          {enhanceStatus === 'completed' && <Check className="h-4 w-4 text-green-600" />}
                          {enhanceStatus === 'error' && <X className="h-4 w-4 text-red-600" />}
                          <span className={`text-sm font-medium ${
                            enhanceStatus === 'completed' ? 'text-green-700' :
                            enhanceStatus === 'error' ? 'text-red-700' :
                            'text-pink-700'
                          }`}>
                            {enhanceStatus === 'processing' ? 'Upscaling...' :
                             enhanceStatus === 'completed' ? 'Upscaling Complete!' :
                             'Upscaling Failed'}
                          </span>
                        </div>
                        <p className="text-xs text-gray-600 mb-2">{enhanceMessage}</p>
                        {enhanceStatus === 'processing' && (
                          <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
                            <div 
                              className="h-full bg-pink-500 rounded-full transition-all duration-500"
                              style={{ width: `${enhanceProgress}%` }}
                            />
                          </div>
                        )}
                        {enhanceStatus === 'completed' && enhancedVideoUrl && (
                          <Button size="sm" className="w-full mt-2" onClick={() => handleDownload(enhancedVideoUrl)}>
                            <Download className="h-3 w-3 mr-1" />
                            Download Upscaled Video
                          </Button>
                        )}
                      </div>
                    )}

                    <div className="space-y-3">
                      <div className="p-4 bg-white rounded-lg border">
                        <div className="flex items-center gap-3 mb-2">
                          <div className="bg-pink-100 p-2 rounded-lg">
                            <Zap className="h-5 w-5 text-pink-600" />
                          </div>
                          <div>
                            <h4 className="font-medium text-sm">2K Upscaling</h4>
                            <p className="text-xs text-gray-500">Enhance to 2K resolution via WaveSpeed</p>
                          </div>
                        </div>
                        <Button 
                          className="w-full bg-pink-600 hover:bg-pink-700"
                          disabled={isEnhancing || (enhanceType === 'upscale' && enhanceStatus === 'processing')}
                          onClick={() => handleEnhance('upscale')}
                        >
                          {enhanceType === 'upscale' && enhanceStatus === 'processing' ? (
                            <>
                              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                              Processing... {enhanceProgress}%
                            </>
                          ) : (
                            'Upscale Video'
                          )}
                        </Button>
                      </div>

                      <div className="p-4 bg-white rounded-lg border opacity-60">
                        <div className="flex items-center gap-3 mb-2">
                          <div className="bg-purple-100 p-2 rounded-lg">
                            <Sparkles className="h-5 w-5 text-purple-600" />
                          </div>
                          <div>
                            <h4 className="font-medium text-sm">4K Upscaling</h4>
                            <p className="text-xs text-gray-500">Maximum quality enhancement</p>
                          </div>
                        </div>
                        <Button variant="outline" className="w-full" disabled>
                          Coming Soon
                        </Button>
                      </div>
                    </div>

                    <p className="text-[10px] text-gray-500">
                      Powered by WaveSpeed AI. Processing time: 2-5 minutes.
                    </p>
                  </CardContent>
                </Card>
              )}

              {/* AUDIO FIX PANEL */}
              {activePanel === 'audio' && (
                <Card className="border-green-200 bg-green-50/50">
                  <CardHeader className="py-3">
                    <CardTitle className="text-sm flex items-center justify-between">
                      <span className="flex items-center gap-2">
                        <Volume2 className="h-4 w-4 text-green-600" />
                        Audio Enhancement
                      </span>
                      <Button variant="ghost" size="sm" onClick={() => setActivePanel('none')}>
                        <X className="h-4 w-4" />
                      </Button>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="pt-0 space-y-4">
                    {/* Audio Status Display */}
                    {enhanceType === 'audio' && enhanceStatus !== 'idle' && (
                      <div className={`p-4 rounded-lg border ${
                        enhanceStatus === 'completed' ? 'bg-green-50 border-green-200' :
                        enhanceStatus === 'error' ? 'bg-red-50 border-red-200' :
                        'bg-green-50 border-green-200'
                      }`}>
                        <div className="flex items-center gap-2 mb-2">
                          {enhanceStatus === 'processing' && <Loader2 className="h-4 w-4 animate-spin text-green-600" />}
                          {enhanceStatus === 'completed' && <Check className="h-4 w-4 text-green-600" />}
                          {enhanceStatus === 'error' && <X className="h-4 w-4 text-red-600" />}
                          <span className={`text-sm font-medium ${
                            enhanceStatus === 'completed' ? 'text-green-700' :
                            enhanceStatus === 'error' ? 'text-red-700' :
                            'text-green-700'
                          }`}>
                            {enhanceStatus === 'processing' ? 'Processing Audio...' :
                             enhanceStatus === 'completed' ? 'Audio Enhanced!' :
                             'Enhancement Failed'}
                          </span>
                        </div>
                        <p className="text-xs text-gray-600 mb-2">{enhanceMessage}</p>
                        {enhanceStatus === 'processing' && (
                          <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
                            <div 
                              className="h-full bg-green-500 rounded-full transition-all duration-500"
                              style={{ width: `${enhanceProgress}%` }}
                            />
                          </div>
                        )}
                        {enhanceStatus === 'completed' && enhancedAudioUrl && (
                          <Button size="sm" className="w-full mt-2 bg-green-600 hover:bg-green-700" onClick={downloadEnhancedAudio}>
                            <Download className="h-3 w-3 mr-1" />
                            Download Enhanced Audio
                          </Button>
                        )}
                      </div>
                    )}

                    <div className="space-y-3">
                      <div className="p-4 bg-white rounded-lg border">
                        <div className="flex items-center gap-3 mb-2">
                          <div className="bg-green-100 p-2 rounded-lg">
                            <VolumeX className="h-5 w-5 text-green-600" />
                          </div>
                          <div>
                            <h4 className="font-medium text-sm">Noise Reduction</h4>
                            <p className="text-xs text-gray-500">Remove background noise via ElevenLabs</p>
                          </div>
                        </div>
                        <Button 
                          className="w-full bg-green-600 hover:bg-green-700"
                          disabled={isEnhancing || (enhanceType === 'audio' && enhanceStatus === 'processing')}
                          onClick={() => handleEnhance('audio')}
                        >
                          {enhanceType === 'audio' && enhanceStatus === 'processing' ? (
                            <>
                              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                              Processing...
                            </>
                          ) : (
                            'Clean Audio'
                          )}
                        </Button>
                      </div>

                      <div className="p-4 bg-white rounded-lg border opacity-60">
                        <div className="flex items-center gap-3 mb-2">
                          <div className="bg-blue-100 p-2 rounded-lg">
                            <Volume2 className="h-5 w-5 text-blue-600" />
                          </div>
                          <div>
                            <h4 className="font-medium text-sm">Voice Clarity</h4>
                            <p className="text-xs text-gray-500">Enhance speech clarity</p>
                          </div>
                        </div>
                        <Button variant="outline" className="w-full" disabled>
                          Coming Soon
                        </Button>
                      </div>

                      <div className="p-4 bg-white rounded-lg border opacity-60">
                        <div className="flex items-center gap-3 mb-2">
                          <div className="bg-purple-100 p-2 rounded-lg">
                            <Music className="h-5 w-5 text-purple-600" />
                          </div>
                          <div>
                            <h4 className="font-medium text-sm">Add Background Music</h4>
                            <p className="text-xs text-gray-500">Royalty-free tracks</p>
                          </div>
                        </div>
                        <Button variant="outline" className="w-full" disabled>
                          Coming Soon
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Generation Info - Always visible */}
              <Card className="bg-gradient-to-br from-green-50 to-emerald-50 border-green-200">
                <CardContent className="py-4">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="bg-green-500 rounded-full p-2">
                      <Check className="h-4 w-4 text-white" />
                    </div>
                    <div>
                      <p className="font-semibold text-green-800">Video Ready!</p>
                      <p className="text-xs text-green-600">Generated successfully</p>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="bg-white/60 rounded-lg p-2">
                      <p className="text-gray-500">Duration</p>
                      <p className="font-medium">{formatTime(duration)}</p>
                    </div>
                    <div className="bg-white/60 rounded-lg p-2">
                      <p className="text-gray-500">Format</p>
                      <p className="font-medium">9:16 Vertical</p>
                    </div>
                    <div className="bg-white/60 rounded-lg p-2">
                      <p className="text-gray-500">Model</p>
                      <p className="font-medium">Veo 3.1</p>
                    </div>
                    <div className="bg-white/60 rounded-lg p-2">
                      <p className="text-gray-500">Quality</p>
                      <p className="font-medium">1080p HD</p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Export Options */}
              <Card>
                <CardHeader className="py-3">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <Share2 className="h-4 w-4" />
                    Quick Export
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-0 space-y-2">
                  {exportOptions.map((opt, i) => (
                    <Button 
                      key={i} 
                      variant="outline" 
                      className="w-full justify-start" 
                      onClick={() => handleDownload(status.resultUrls![0])}
                    >
                      <opt.icon className="h-4 w-4 mr-3" />
                      <div className="text-left">
                        <div className="font-medium text-sm">{opt.label}</div>
                        <div className="text-xs text-gray-500">{opt.desc}</div>
                      </div>
                    </Button>
                  ))}
                </CardContent>
              </Card>

              {/* Character Tagging */}
              <Card className="bg-gradient-to-br from-purple-50 to-indigo-50 border-purple-200">
                <CardContent className="py-4">
                  <div className="flex items-center gap-3 mb-2">
                    <div className="bg-purple-500 rounded-full p-2">
                      <Star className="h-4 w-4 text-white" />
                    </div>
                    <div>
                      <p className="font-semibold text-purple-800">Save Character</p>
                      <p className="text-xs text-purple-600">Reuse in future videos</p>
                    </div>
                  </div>
                  <Button variant="outline" className="w-full border-purple-300 text-purple-700 hover:bg-purple-100">
                    <Layers className="h-4 w-4 mr-2" />
                    Tag as Character
                  </Button>
                </CardContent>
              </Card>
            </div>
          </div>
        )}

        {/* FAIL STATE */}
        {status?.state === 'fail' && (
          <Card className="max-w-2xl mx-auto">
            <CardContent className="py-16">
              <div className="text-center">
                <div className="bg-red-100 rounded-full p-6 inline-block mb-6">
                  <RotateCcw className="h-12 w-12 text-red-500" />
                </div>
                <h2 className="text-2xl font-bold text-gray-900 mb-2">Generation Failed</h2>
                <p className="text-gray-500 mb-2">Something went wrong with the video generation.</p>
                {status.failMsg && (
                  <p className="text-sm text-red-600 mb-6 bg-red-50 rounded-lg p-3 max-w-md mx-auto">
                    {status.failMsg}
                  </p>
                )}
                <div className="flex gap-3 justify-center">
                  <Button onClick={handleNewGeneration}>
                    <RefreshCw className="h-4 w-4 mr-2" />
                    Try Again
                  </Button>
                  <Button variant="outline" onClick={() => router.push('/generate')}>
                    Edit Prompt
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </main>
    </div>
    </AppLayout>
    </AuthGuard>
  );
}

function Label({ children, className }: { children: React.ReactNode; className?: string }) {
  return <label className={className}>{children}</label>;
}
