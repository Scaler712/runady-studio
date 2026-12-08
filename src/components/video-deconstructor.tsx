'use client';

import { useState, useRef } from 'react';
import {
  Video,
  Upload,
  Link2,
  Loader2,
  Copy,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  User,
  Hand,
  Eye,
  MessageSquare,
  Sparkles,
  Download,
  RefreshCw,
  X,
  Play,
  Pause,
  Settings,
} from 'lucide-react';

// =============================================================================
// Types
// =============================================================================

interface ActionCluster {
  timestamp: string;
  hands: string;
  head: string;
  eyes: string;
  brows: string;
  mouth: string;
  body: string;
  notes?: string;
}

interface DeconstructionResult {
  subjectDescription: {
    age: string;
    gender: string;
    appearance: string;
    clothing: string;
    setting: string;
    lighting: string;
    cameraAngle: string;
  };
  fumomziProtocol: string;
  actionBreakdown: ActionCluster[];
  scriptAndTonality: {
    transcript: string;
    toneMarkers: string[];
  };
  moodAndPacing: {
    energy: string;
    style: string;
    pace: string;
    audioNotes: string;
  };
  reconstructionPrompt: string;
  totalDuration: string;
}

interface AnalysisResponse {
  success: boolean;
  analysis: DeconstructionResult;
  rawAnalysis: string;
  usage?: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
}

type AnalysisDepth = 'quick' | 'standard' | 'detailed';
type FocusArea = 'hands' | 'face' | 'body' | 'camera' | 'lighting' | 'audio' | 'all';

interface VideoDeconstructorProps {
  onPromptGenerated?: (prompt: string) => void;
}

// =============================================================================
// Component
// =============================================================================

export function VideoDeconstructor({ onPromptGenerated }: VideoDeconstructorProps) {
  // Input state
  const [inputMode, setInputMode] = useState<'url' | 'upload'>('url');
  const [videoUrl, setVideoUrl] = useState('');
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoPreview, setVideoPreview] = useState<string | null>(null);

  // Settings
  const [analysisDepth, setAnalysisDepth] = useState<AnalysisDepth>('standard');
  const [focusAreas, setFocusAreas] = useState<FocusArea[]>(['all']);
  const [showSettings, setShowSettings] = useState(false);

  // Analysis state
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [result, setResult] = useState<AnalysisResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  // UI state
  const [expandedSections, setExpandedSections] = useState<Set<string>>(new Set(['prompt']));
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [showRawAnalysis, setShowRawAnalysis] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  // =============================================================================
  // Handlers
  // =============================================================================

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 100 * 1024 * 1024) { // 100MB limit
        setError('Video file must be under 100MB');
        return;
      }

      setVideoFile(file);
      setVideoPreview(URL.createObjectURL(file));
      setError(null);
    }
  };

  const handleAnalyze = async () => {
    setIsAnalyzing(true);
    setError(null);
    setResult(null);

    try {
      let body: Record<string, unknown> = {
        analysisDepth,
        focusAreas,
      };

      if (inputMode === 'url' && videoUrl) {
        body.videoUrl = videoUrl;
      } else if (inputMode === 'upload' && videoFile) {
        // Convert video to base64
        const base64 = await fileToBase64(videoFile);
        body.videoBase64 = base64;
      } else {
        throw new Error('Please provide a video URL or upload a video file');
      }

      const response = await fetch('/api/deconstruct-video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to analyze video');
      }

      const data: AnalysisResponse = await response.json();
      setResult(data);

      // Call callback with reconstruction prompt
      if (onPromptGenerated && data.analysis?.reconstructionPrompt) {
        onPromptGenerated(data.analysis.reconstructionPrompt);
      }

      // Auto-expand the prompt section
      setExpandedSections(new Set(['prompt', 'subject']));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Analysis failed');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  };

  const handleCopy = async (text: string, field: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 2000);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  };

  const toggleSection = (section: string) => {
    const newExpanded = new Set(expandedSections);
    if (newExpanded.has(section)) {
      newExpanded.delete(section);
    } else {
      newExpanded.add(section);
    }
    setExpandedSections(newExpanded);
  };

  const toggleFocusArea = (area: FocusArea) => {
    if (area === 'all') {
      setFocusAreas(['all']);
    } else {
      const newAreas = focusAreas.filter(a => a !== 'all');
      if (newAreas.includes(area)) {
        const filtered = newAreas.filter(a => a !== area);
        setFocusAreas(filtered.length > 0 ? filtered : ['all']);
      } else {
        setFocusAreas([...newAreas, area]);
      }
    }
  };

  const handleReset = () => {
    setVideoUrl('');
    setVideoFile(null);
    setVideoPreview(null);
    setResult(null);
    setError(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // =============================================================================
  // Render
  // =============================================================================

  return (
    <div className="w-full max-w-4xl mx-auto">
      {/* Header */}
      <div className="text-center mb-8">
        <div className="inline-flex items-center gap-2 px-4 py-2 bg-[#F8F8F7] rounded-full text-sm text-[#6B6B6B] mb-4">
          <Video className="h-4 w-4" />
          FUMOMZI Protocol
        </div>
        <h1 className="text-2xl font-semibold text-[#1A1A1A]">
          Video Deconstructor
        </h1>
        <p className="text-[#6B6B6B] mt-2">
          Analyze any video frame-by-frame and generate AI reconstruction prompts
        </p>
      </div>

      {/* Main Content */}
      <div className="bg-white rounded-2xl border border-[#EBEBEB] shadow-sm overflow-hidden">
        {/* Input Section */}
        {!result && (
          <div className="p-6 md:p-8">
            {/* Input Mode Tabs */}
            <div className="flex gap-2 mb-6">
              <button
                onClick={() => setInputMode('url')}
                className={`flex-1 py-3 px-4 rounded-xl font-medium transition-all flex items-center justify-center gap-2 ${
                  inputMode === 'url'
                    ? 'bg-[#1A1A1A] text-white'
                    : 'bg-[#F8F8F7] text-[#6B6B6B] hover:bg-[#EBEBEB]'
                }`}
              >
                <Link2 className="h-4 w-4" />
                Video URL
              </button>
              <button
                onClick={() => setInputMode('upload')}
                className={`flex-1 py-3 px-4 rounded-xl font-medium transition-all flex items-center justify-center gap-2 ${
                  inputMode === 'upload'
                    ? 'bg-[#1A1A1A] text-white'
                    : 'bg-[#F8F8F7] text-[#6B6B6B] hover:bg-[#EBEBEB]'
                }`}
              >
                <Upload className="h-4 w-4" />
                Upload Video
              </button>
            </div>

            {/* URL Input */}
            {inputMode === 'url' && (
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-[#1A1A1A] mb-2">
                    Video URL
                  </label>
                  <input
                    type="url"
                    value={videoUrl}
                    onChange={(e) => setVideoUrl(e.target.value)}
                    placeholder="https://example.com/video.mp4"
                    className="w-full px-4 py-3 bg-[#F8F8F7] border border-[#EBEBEB] rounded-xl text-[#1A1A1A] placeholder:text-[#ABABAB] focus:outline-none focus:border-[#1A1A1A] transition-all"
                  />
                  <p className="text-xs text-[#ABABAB] mt-1">
                    Direct link to video file or publicly accessible video URL
                  </p>
                </div>
              </div>
            )}

            {/* Upload Input */}
            {inputMode === 'upload' && (
              <div className="space-y-4">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="video/*"
                  onChange={handleFileChange}
                  className="hidden"
                />

                {videoPreview ? (
                  <div className="relative">
                    <video
                      ref={videoRef}
                      src={videoPreview}
                      controls
                      className="w-full rounded-xl border border-[#EBEBEB]"
                    />
                    <button
                      onClick={handleReset}
                      className="absolute top-2 right-2 p-2 bg-red-500 text-white rounded-full hover:bg-red-600 transition-all"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full p-8 border-2 border-dashed border-[#EBEBEB] rounded-xl text-[#6B6B6B] hover:border-[#1A1A1A] hover:text-[#1A1A1A] transition-all flex flex-col items-center gap-3"
                  >
                    <Upload className="h-8 w-8" />
                    <div className="text-center">
                      <p className="font-medium">Click to upload video</p>
                      <p className="text-xs text-[#ABABAB] mt-1">MP4, MOV, WebM up to 100MB</p>
                    </div>
                  </button>
                )}
              </div>
            )}

            {/* Settings */}
            <div className="mt-6">
              <button
                onClick={() => setShowSettings(!showSettings)}
                className="flex items-center gap-2 text-sm text-[#6B6B6B] hover:text-[#1A1A1A] transition-all"
              >
                <Settings className="h-4 w-4" />
                Analysis Settings
                {showSettings ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </button>

              {showSettings && (
                <div className="mt-4 p-4 bg-[#F8F8F7] rounded-xl space-y-4">
                  {/* Analysis Depth */}
                  <div>
                    <label className="block text-sm font-medium text-[#1A1A1A] mb-2">
                      Analysis Depth
                    </label>
                    <div className="flex gap-2">
                      {(['quick', 'standard', 'detailed'] as AnalysisDepth[]).map((depth) => (
                        <button
                          key={depth}
                          onClick={() => setAnalysisDepth(depth)}
                          className={`flex-1 py-2 px-3 rounded-lg text-sm font-medium transition-all ${
                            analysisDepth === depth
                              ? 'bg-[#1A1A1A] text-white'
                              : 'bg-white border border-[#EBEBEB] text-[#6B6B6B] hover:border-[#1A1A1A]'
                          }`}
                        >
                          {depth.charAt(0).toUpperCase() + depth.slice(1)}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Focus Areas */}
                  <div>
                    <label className="block text-sm font-medium text-[#1A1A1A] mb-2">
                      Focus Areas
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {(['all', 'hands', 'face', 'body', 'camera', 'lighting', 'audio'] as FocusArea[]).map((area) => (
                        <button
                          key={area}
                          onClick={() => toggleFocusArea(area)}
                          className={`py-1.5 px-3 rounded-full text-xs font-medium transition-all ${
                            focusAreas.includes(area)
                              ? 'bg-[#1A1A1A] text-white'
                              : 'bg-white border border-[#EBEBEB] text-[#6B6B6B] hover:border-[#1A1A1A]'
                          }`}
                        >
                          {area.charAt(0).toUpperCase() + area.slice(1)}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Error */}
            {error && (
              <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-xl text-red-600 text-sm">
                {error}
              </div>
            )}

            {/* Analyze Button */}
            <button
              onClick={handleAnalyze}
              disabled={isAnalyzing || (!videoUrl && !videoFile)}
              className="w-full mt-6 px-6 py-4 bg-[#1A1A1A] hover:bg-[#333] text-white font-medium rounded-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {isAnalyzing ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" />
                  Analyzing Video...
                </>
              ) : (
                <>
                  <Sparkles className="h-5 w-5" />
                  Deconstruct Video
                </>
              )}
            </button>
          </div>
        )}

        {/* Results Section */}
        {result && (
          <div className="p-6 md:p-8">
            {/* Results Header */}
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="text-xl font-semibold text-[#1A1A1A]">Analysis Complete</h2>
                <p className="text-sm text-[#6B6B6B] mt-1">
                  Duration: {result.analysis.totalDuration} • {result.analysis.actionBreakdown.length} action clusters
                </p>
              </div>
              <button
                onClick={handleReset}
                className="px-4 py-2 text-[#6B6B6B] hover:text-[#1A1A1A] flex items-center gap-2 border border-[#EBEBEB] rounded-xl hover:border-[#1A1A1A] transition-all"
              >
                <RefreshCw className="h-4 w-4" />
                New Video
              </button>
            </div>

            {/* Reconstruction Prompt - Always visible */}
            <div className="mb-6 p-4 bg-[#1A1A1A] rounded-xl">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-white font-medium flex items-center gap-2">
                  <Sparkles className="h-4 w-4" />
                  Reconstruction Prompt
                </h3>
                <button
                  onClick={() => handleCopy(result.analysis.reconstructionPrompt, 'prompt')}
                  className="px-3 py-1 bg-white/10 hover:bg-white/20 rounded-lg text-white text-xs font-medium transition-all flex items-center gap-1"
                >
                  {copiedField === 'prompt' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                  {copiedField === 'prompt' ? 'Copied!' : 'Copy'}
                </button>
              </div>
              <pre className="text-white/90 text-sm whitespace-pre-wrap font-mono bg-white/5 p-4 rounded-lg max-h-[300px] overflow-y-auto">
                {result.analysis.reconstructionPrompt}
              </pre>
            </div>

            {/* Collapsible Sections */}
            <div className="space-y-4">
              {/* Subject Description */}
              <div className="border border-[#EBEBEB] rounded-xl overflow-hidden">
                <button
                  onClick={() => toggleSection('subject')}
                  className="w-full p-4 flex items-center justify-between bg-[#F8F8F7] hover:bg-[#EBEBEB] transition-all"
                >
                  <span className="font-medium text-[#1A1A1A] flex items-center gap-2">
                    <User className="h-4 w-4" />
                    Subject Description
                  </span>
                  {expandedSections.has('subject') ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </button>
                {expandedSections.has('subject') && (
                  <div className="p-4 grid grid-cols-2 gap-4">
                    {Object.entries(result.analysis.subjectDescription).map(([key, value]) => (
                      <div key={key}>
                        <p className="text-xs text-[#ABABAB] uppercase">{key.replace(/([A-Z])/g, ' $1').trim()}</p>
                        <p className="text-sm text-[#1A1A1A]">{value}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* FUMOMZI Protocol */}
              <div className="border border-[#EBEBEB] rounded-xl overflow-hidden">
                <button
                  onClick={() => toggleSection('fumomzi')}
                  className="w-full p-4 flex items-center justify-between bg-[#F8F8F7] hover:bg-[#EBEBEB] transition-all"
                >
                  <span className="font-medium text-[#1A1A1A] flex items-center gap-2">
                    <Hand className="h-4 w-4" />
                    FUMOMZI Protocol (Default Position)
                  </span>
                  {expandedSections.has('fumomzi') ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </button>
                {expandedSections.has('fumomzi') && (
                  <div className="p-4">
                    <p className="text-sm text-[#6B6B6B]">{result.analysis.fumomziProtocol}</p>
                  </div>
                )}
              </div>

              {/* Action Breakdown */}
              <div className="border border-[#EBEBEB] rounded-xl overflow-hidden">
                <button
                  onClick={() => toggleSection('actions')}
                  className="w-full p-4 flex items-center justify-between bg-[#F8F8F7] hover:bg-[#EBEBEB] transition-all"
                >
                  <span className="font-medium text-[#1A1A1A] flex items-center gap-2">
                    <Clock className="h-4 w-4" />
                    Action Breakdown ({result.analysis.actionBreakdown.length} clusters)
                  </span>
                  {expandedSections.has('actions') ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </button>
                {expandedSections.has('actions') && (
                  <div className="p-4 space-y-3 max-h-[400px] overflow-y-auto">
                    {result.analysis.actionBreakdown.map((cluster, i) => (
                      <div key={i} className="p-3 bg-[#F8F8F7] rounded-lg">
                        <div className="flex items-center gap-2 mb-2">
                          <span className="px-2 py-0.5 bg-[#1A1A1A] text-white text-xs rounded-full font-mono">
                            {cluster.timestamp}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 md:grid-cols-3 gap-2 text-xs">
                          <div><span className="text-[#ABABAB]">Hands:</span> <span className="text-[#1A1A1A]">{cluster.hands}</span></div>
                          <div><span className="text-[#ABABAB]">Head:</span> <span className="text-[#1A1A1A]">{cluster.head}</span></div>
                          <div><span className="text-[#ABABAB]">Eyes:</span> <span className="text-[#1A1A1A]">{cluster.eyes}</span></div>
                          <div><span className="text-[#ABABAB]">Brows:</span> <span className="text-[#1A1A1A]">{cluster.brows}</span></div>
                          <div><span className="text-[#ABABAB]">Mouth:</span> <span className="text-[#1A1A1A]">{cluster.mouth}</span></div>
                          <div><span className="text-[#ABABAB]">Body:</span> <span className="text-[#1A1A1A]">{cluster.body}</span></div>
                        </div>
                        {cluster.notes && (
                          <p className="text-xs text-[#6B6B6B] mt-2 italic">{cluster.notes}</p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Script & Tonality */}
              <div className="border border-[#EBEBEB] rounded-xl overflow-hidden">
                <button
                  onClick={() => toggleSection('script')}
                  className="w-full p-4 flex items-center justify-between bg-[#F8F8F7] hover:bg-[#EBEBEB] transition-all"
                >
                  <span className="font-medium text-[#1A1A1A] flex items-center gap-2">
                    <MessageSquare className="h-4 w-4" />
                    Script & Tonality
                  </span>
                  {expandedSections.has('script') ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </button>
                {expandedSections.has('script') && (
                  <div className="p-4 space-y-4">
                    <div>
                      <p className="text-xs text-[#ABABAB] uppercase mb-2">Transcript</p>
                      <p className="text-sm text-[#1A1A1A] whitespace-pre-wrap">{result.analysis.scriptAndTonality.transcript}</p>
                    </div>
                    <div>
                      <p className="text-xs text-[#ABABAB] uppercase mb-2">Tone Markers</p>
                      <div className="flex flex-wrap gap-2">
                        {result.analysis.scriptAndTonality.toneMarkers.map((tone, i) => (
                          <span key={i} className="px-2 py-1 bg-[#F8F8F7] rounded-full text-xs text-[#6B6B6B]">
                            {tone}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Mood & Pacing */}
              <div className="border border-[#EBEBEB] rounded-xl overflow-hidden">
                <button
                  onClick={() => toggleSection('mood')}
                  className="w-full p-4 flex items-center justify-between bg-[#F8F8F7] hover:bg-[#EBEBEB] transition-all"
                >
                  <span className="font-medium text-[#1A1A1A] flex items-center gap-2">
                    <Eye className="h-4 w-4" />
                    Mood & Pacing
                  </span>
                  {expandedSections.has('mood') ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </button>
                {expandedSections.has('mood') && (
                  <div className="p-4 grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-xs text-[#ABABAB] uppercase">Energy</p>
                      <p className="text-sm text-[#1A1A1A]">{result.analysis.moodAndPacing.energy}</p>
                    </div>
                    <div>
                      <p className="text-xs text-[#ABABAB] uppercase">Style</p>
                      <p className="text-sm text-[#1A1A1A]">{result.analysis.moodAndPacing.style}</p>
                    </div>
                    <div>
                      <p className="text-xs text-[#ABABAB] uppercase">Pace</p>
                      <p className="text-sm text-[#1A1A1A]">{result.analysis.moodAndPacing.pace}</p>
                    </div>
                    <div className="col-span-2">
                      <p className="text-xs text-[#ABABAB] uppercase">Audio Notes</p>
                      <p className="text-sm text-[#1A1A1A]">{result.analysis.moodAndPacing.audioNotes}</p>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Raw Analysis Toggle */}
            <div className="mt-6">
              <button
                onClick={() => setShowRawAnalysis(!showRawAnalysis)}
                className="text-sm text-[#6B6B6B] hover:text-[#1A1A1A] flex items-center gap-2"
              >
                {showRawAnalysis ? 'Hide' : 'Show'} Raw Analysis
                {showRawAnalysis ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </button>
              {showRawAnalysis && (
                <div className="mt-4 p-4 bg-[#F8F8F7] rounded-xl">
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-xs text-[#ABABAB] uppercase">Full AI Response</p>
                    <button
                      onClick={() => handleCopy(result.rawAnalysis, 'raw')}
                      className="text-xs text-[#6B6B6B] hover:text-[#1A1A1A] flex items-center gap-1"
                    >
                      {copiedField === 'raw' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                      {copiedField === 'raw' ? 'Copied!' : 'Copy'}
                    </button>
                  </div>
                  <pre className="text-xs text-[#6B6B6B] whitespace-pre-wrap font-mono max-h-[400px] overflow-y-auto">
                    {result.rawAnalysis}
                  </pre>
                </div>
              )}
            </div>

            {/* Token Usage */}
            {result.usage && (
              <div className="mt-4 text-xs text-[#ABABAB] text-center">
                Tokens used: {result.usage.totalTokens?.toLocaleString()}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default VideoDeconstructor;
