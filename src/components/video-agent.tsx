"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import {
  Video,
  Sparkles,
  Loader2,
  Copy,
  Check,
  ChevronDown,
  ChevronUp,
  Wand2,
  FileText,
  Eye,
  Zap,
  Clock,
  Camera,
  Music,
  Mic,
  Play,
  Pause,
  Download,
  ArrowRight,
  ArrowLeft,
  Info,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface VideoStructure {
  totalDuration: number;
  hook: {
    timing: string;
    type: string;
    description: string;
  };
  sections: Array<{
    timing: string;
    type: string;
    description: string;
    keyMessage: string;
  }>;
  cta: {
    timing: string;
    type: string;
    text: string;
  };
  visualStyle: {
    setting: string;
    lighting: string;
    cameraWork: string;
    pacing: string;
  };
  audioStyle: {
    musicType: string;
    voiceStyle: string;
    soundEffects: string[];
  };
}

interface GeneratedContent {
  script: string;
  videoPrompt: string;
  structure: VideoStructure;
  adaptationNotes: string[];
}

interface VideoAgentProps {
  initialVideoUrl?: string;
  onScriptGenerated?: (script: string) => void;
  onPromptGenerated?: (prompt: string) => void;
  onCreateLongForm?: (script: string, audioUrl?: string) => void;
}

const VOICE_OPTIONS = [
  { id: "rachel", name: "Rachel", gender: "female", description: "American, calm & professional" },
  { id: "bella", name: "Bella", gender: "female", description: "American, soft & friendly" },
  { id: "domi", name: "Domi", gender: "female", description: "American, confident & energetic" },
  { id: "elli", name: "Elli", gender: "female", description: "American, young & bubbly" },
  { id: "adam", name: "Adam", gender: "male", description: "American, deep & authoritative" },
  { id: "josh", name: "Josh", gender: "male", description: "American, young & casual" },
  { id: "antoni", name: "Antoni", gender: "male", description: "American, warm & articulate" },
];

export function VideoAgent({ initialVideoUrl, onScriptGenerated, onPromptGenerated, onCreateLongForm }: VideoAgentProps) {
  const [videoUrl, setVideoUrl] = useState(initialVideoUrl || "");

  useEffect(() => {
    if (initialVideoUrl) {
      setVideoUrl(initialVideoUrl);
    }
  }, [initialVideoUrl]);
  const [productName, setProductName] = useState("");
  const [productDescription, setProductDescription] = useState("");
  const [targetAudience, setTargetAudience] = useState("");

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<GeneratedContent | null>(null);

  const [copiedScript, setCopiedScript] = useState(false);
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [expandedSection, setExpandedSection] = useState<string | null>("longform");

  // Voice generation state
  const [selectedVoice, setSelectedVoice] = useState("rachel");
  const [isGeneratingVoice, setIsGeneratingVoice] = useState(false);
  const [voiceAudioUrl, setVoiceAudioUrl] = useState<string | null>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement>(null);

  // UI state
  const [step, setStep] = useState<1 | 2>(1);
  const [showInfoTooltip, setShowInfoTooltip] = useState(false);

  const analyzeVideo = async () => {
    if (!videoUrl.trim() || !productName.trim()) return;

    setIsAnalyzing(true);
    setError(null);
    setResult(null);
    setVoiceAudioUrl(null);
    setStep(2);

    try {
      const response = await fetch("/api/analyze-video", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          videoUrl,
          productName,
          productDescription: productDescription || undefined,
          targetAudience: targetAudience || undefined,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to analyze video");
      }

      setResult(data);
      setExpandedSection("longform");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to analyze video");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const generateVoice = async () => {
    if (!result?.script) return;

    setIsGeneratingVoice(true);
    setVoiceError(null);

    try {
      const response = await fetch("/api/text-to-speech", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: result.script,
          voice: selectedVoice,
          stability: 0.5,
          similarityBoost: 0.75,
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Failed to generate voice");
      }

      const audioBlob = await response.blob();
      const audioUrl = URL.createObjectURL(audioBlob);
      setVoiceAudioUrl(audioUrl);
    } catch (err) {
      setVoiceError(err instanceof Error ? err.message : "Failed to generate voice");
    } finally {
      setIsGeneratingVoice(false);
    }
  };

  const togglePlayPause = () => {
    if (!audioRef.current) return;
    if (isPlaying) {
      audioRef.current.pause();
    } else {
      audioRef.current.play();
    }
    setIsPlaying(!isPlaying);
  };

  const downloadAudio = () => {
    if (!voiceAudioUrl) return;
    const a = document.createElement("a");
    a.href = voiceAudioUrl;
    a.download = `voice-${productName.replace(/\s+/g, "-").toLowerCase()}.mp3`;
    a.click();
  };

  const copyToClipboard = (text: string, type: "script" | "prompt") => {
    navigator.clipboard.writeText(text);
    if (type === "script") {
      setCopiedScript(true);
      setTimeout(() => setCopiedScript(false), 2000);
    } else {
      setCopiedPrompt(true);
      setTimeout(() => setCopiedPrompt(false), 2000);
    }
  };

  const toggleSection = (section: string) => {
    setExpandedSection(expandedSection === section ? null : section);
  };

  const getSectionColor = (type: string) => {
    const colors: Record<string, string> = {
      problem: "bg-red-50 text-red-700 border-red-200",
      solution: "bg-green-50 text-green-700 border-green-200",
      benefit: "bg-blue-50 text-blue-700 border-blue-200",
      social_proof: "bg-yellow-50 text-yellow-700 border-yellow-200",
      demo: "bg-gray-50 text-gray-800 border-gray-300",
      testimonial: "bg-pink-50 text-pink-700 border-pink-200",
      cta: "bg-orange-50 text-orange-700 border-orange-200",
    };
    return colors[type] || "bg-gray-50 text-gray-700 border-gray-200";
  };

  const resetAll = () => {
    setResult(null);
    setError(null);
    setVoiceAudioUrl(null);
    setVoiceError(null);
    setIsPlaying(false);
    setExpandedSection("longform");
    setStep(1);
  };

  const canAnalyze = videoUrl.trim() !== "" && productName.trim() !== "";

  return (
    <div className="w-full">
      <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)]">

        {/* ── Header ─────────────────────────────────────────────── */}
        <div className="flex items-center justify-between px-4 md:px-7 pt-6 pb-2">
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-semibold text-[#171717] tracking-[-0.01em] leading-none">
              Product Agent
            </h2>
            {/* Info tooltip */}
            <div className="relative flex items-center">
              <button
                onClick={() => setShowInfoTooltip(!showInfoTooltip)}
                onBlur={() => setTimeout(() => setShowInfoTooltip(false), 200)}
                className="flex items-center justify-center w-5 h-5 rounded-full text-[#D1D5DB] hover:text-[#6B7280] hover:bg-[#F3F4F6] transition-colors"
              >
                <Info className="h-3.5 w-3.5" />
              </button>
              {showInfoTooltip && (
                <div className="absolute left-0 top-8 z-50 w-64 p-3 bg-[#171717] rounded-lg text-[12px] text-[#E5E5E5] leading-relaxed shadow-lg">
                  <p className="font-medium text-white mb-1">How Product Agent works</p>
                  <p>Paste any competitor video URL with your product details. GPT-4o analyzes the ad structure, then generates a script and video prompt adapted for your product.</p>
                  <div className="absolute -top-1.5 left-2 w-3 h-3 bg-[#171717] rotate-45" />
                </div>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            {/* Step indicator dots */}
            <div className="flex items-center gap-1">
              {[1, 2].map(s => (
                <div
                  key={s}
                  className={`h-1.5 rounded-full transition-all ${
                    s === step ? 'w-5 bg-[#171717]' : s < step ? 'w-1.5 bg-[#171717]' : 'w-1.5 bg-[#E5E5E5]'
                  }`}
                />
              ))}
            </div>
            {/* Back button (step 2 only, when not analyzing) */}
            {step === 2 && !isAnalyzing && (
              <button
                onClick={() => { setStep(1); if (!result) { setError(null); } }}
                className="px-3 py-1.5 text-[13px] text-[#6B7280] hover:text-[#171717] flex items-center gap-1.5 transition-colors"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back
              </button>
            )}
          </div>
        </div>

        {/* ── Body ───────────────────────────────────────────────── */}
        <div className="px-4 md:px-7 pb-4">

          {/* Step 1: Input Form */}
          {step === 1 && (
            <div className="space-y-5">
              {/* Reference Video URL */}
              <div>
                <p className="text-[13px] font-medium text-[#6B7280] mb-1.5">
                  Reference Video URL
                </p>
                <input
                  value={videoUrl}
                  onChange={(e) => setVideoUrl(e.target.value)}
                  placeholder="https://tiktok.com/... or https://youtube.com/..."
                  className="w-full px-5 py-3 bg-[#F9FAFB] border border-[rgba(34,42,53,0.06)] rounded-xl text-[15px] text-[#171717] placeholder:text-[#C0C0C0] focus:outline-none focus:border-[#C15F3C] focus:ring-[#C15F3C]/20 focus:bg-white transition-all"
                />
                <p className="text-[11px] text-[#9CA3AF] mt-1">
                  TikTok, Instagram Reel, YouTube Short, or any video ad URL
                </p>
              </div>

              {/* Product Details (2-col) */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <p className="text-[13px] font-medium text-[#6B7280] mb-1.5">
                    Your Product Name <span className="text-red-400">*</span>
                  </p>
                  <input
                    value={productName}
                    onChange={(e) => setProductName(e.target.value)}
                    placeholder="e.g., SuperSleep Supplement"
                    className="w-full px-4 py-3 bg-[#F9FAFB] border border-[rgba(34,42,53,0.06)] rounded-xl text-sm text-[#171717] placeholder:text-[#C0C0C0] focus:outline-none focus:border-[#C15F3C] focus:ring-[#C15F3C]/20 focus:bg-white transition-all"
                  />
                </div>
                <div>
                  <p className="text-[13px] font-medium text-[#6B7280] mb-1.5">
                    Target Audience <span className="text-[#9CA3AF] font-normal">(optional)</span>
                  </p>
                  <input
                    value={targetAudience}
                    onChange={(e) => setTargetAudience(e.target.value)}
                    placeholder="e.g., Busy professionals"
                    className="w-full px-4 py-3 bg-[#F9FAFB] border border-[rgba(34,42,53,0.06)] rounded-xl text-sm text-[#171717] placeholder:text-[#C0C0C0] focus:outline-none focus:border-[#C15F3C] focus:ring-[#C15F3C]/20 focus:bg-white transition-all"
                  />
                </div>
              </div>

              {/* Product Description */}
              <div>
                <p className="text-[13px] font-medium text-[#6B7280] mb-1.5">
                  Product Description <span className="text-[#9CA3AF] font-normal">(optional)</span>
                </p>
                <textarea
                  value={productDescription}
                  onChange={(e) => setProductDescription(e.target.value)}
                  placeholder="Describe your product and its key benefits..."
                  rows={3}
                  className="w-full px-5 py-4 bg-[#F9FAFB] border border-[rgba(34,42,53,0.06)] rounded-xl text-[15px] text-[#171717] placeholder:text-[#C0C0C0] focus:outline-none focus:border-[#C15F3C] focus:ring-[#C15F3C]/20 focus:bg-white transition-all resize-none leading-relaxed"
                />
              </div>

              {/* Inline error (step 1) */}
              {error && (
                <div className="flex items-start gap-2 px-4 py-3 bg-red-50 border border-red-200 rounded-xl">
                  <X className="w-4 h-4 text-red-500 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-[13px] text-red-700">{error}</p>
                    <button
                      onClick={() => setError(null)}
                      className="text-[11px] text-red-500 hover:text-red-700 underline mt-1"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Step 2: Analyzing / Results */}
          {step === 2 && (
            <div>
              {/* Analyzing state */}
              {isAnalyzing && (
                <div className="py-16 flex flex-col items-center justify-center gap-4">
                  <div className="w-16 h-16 rounded-full border-2 border-[rgba(34,42,53,0.06)] border-t-[#C15F3C] animate-spin" />
                  <div className="text-center">
                    <p className="text-[15px] font-medium text-[#171717]">Analyzing video structure...</p>
                    <p className="text-[13px] text-[#9CA3AF] mt-1">GPT-4o is extracting hooks, scripts, and visual patterns</p>
                  </div>
                </div>
              )}

              {/* Error state (step 2) */}
              {!isAnalyzing && error && !result && (
                <div className="py-12 flex flex-col items-center justify-center gap-3">
                  <div className="flex items-start gap-2 px-4 py-3 bg-red-50 border border-red-200 rounded-xl max-w-md">
                    <X className="w-4 h-4 text-red-500 mt-0.5 shrink-0" />
                    <div>
                      <p className="text-[13px] text-red-700">{error}</p>
                      <button
                        onClick={() => { setError(null); setStep(1); }}
                        className="text-[11px] text-red-500 hover:text-red-700 underline mt-1"
                      >
                        Go back
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Results */}
              {!isAnalyzing && result && (
                <div className="space-y-3">

                  {/* Create Long Form UGC - Primary Action */}
                  <div className="border border-[rgba(34,42,53,0.06)] rounded-xl overflow-hidden">
                    <button
                      onClick={() => toggleSection("longform")}
                      className="w-full flex items-center justify-between px-4 py-3 hover:bg-[#F9FAFB]/50 transition-colors"
                    >
                      <div className="flex items-center gap-2">
                        <Zap className="w-3.5 h-3.5 text-[#171717]" />
                        <span className="text-[13px] font-medium text-[#171717]">Create Long Form UGC</span>
                        <span className="text-[10px] bg-[#F3F4F6] text-[#6B7280] px-1.5 py-0.5 rounded-md font-medium">
                          Recommended
                        </span>
                      </div>
                      {expandedSection === "longform" ? (
                        <ChevronUp className="w-3.5 h-3.5 text-[#9CA3AF]" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5 text-[#9CA3AF]" />
                      )}
                    </button>

                    {expandedSection === "longform" && (
                      <div className="px-4 pb-4 space-y-3">
                        {/* Step 1: Script Preview */}
                        <div className="bg-[#F9FAFB] rounded-xl p-4">
                          <div className="flex items-center justify-between mb-3">
                            <div className="flex items-center gap-2">
                              <div className="w-5 h-5 bg-[#171717] rounded-full flex items-center justify-center text-[10px] text-white font-medium">1</div>
                              <span className="text-[13px] font-medium text-[#171717]">Your Script</span>
                            </div>
                            <button
                              onClick={() => copyToClipboard(result.script, "script")}
                              className="p-1.5 text-[#9CA3AF] hover:text-[#171717] hover:bg-white rounded-lg transition-all"
                            >
                              {copiedScript ? <Check className="h-3.5 w-3.5 text-green-600" /> : <Copy className="h-3.5 w-3.5" />}
                            </button>
                          </div>
                          <p className="text-[13px] text-[#374151] whitespace-pre-wrap font-mono bg-white rounded-lg p-3 border border-[rgba(34,42,53,0.06)] leading-relaxed">
                            {result.script}
                          </p>
                        </div>

                        {/* Step 2: Generate Voice */}
                        <div className="bg-[#F9FAFB] rounded-xl p-4">
                          <div className="flex items-center gap-2 mb-3">
                            <div className="w-5 h-5 bg-[#171717] rounded-full flex items-center justify-center text-[10px] text-white font-medium">2</div>
                            <span className="text-[13px] font-medium text-[#171717]">Generate Voice</span>
                          </div>

                          {/* Voice Selection */}
                          <div className="mb-3">
                            <p className="text-[11px] text-[#9CA3AF] mb-2">Select Voice</p>
                            <div className="grid grid-cols-2 gap-2">
                              {VOICE_OPTIONS.slice(0, 4).map((voice) => (
                                <button
                                  key={voice.id}
                                  onClick={() => setSelectedVoice(voice.id)}
                                  className={cn(
                                    "p-2.5 rounded-lg border text-left transition-all",
                                    selectedVoice === voice.id
                                      ? "border-[#1A1A1A] bg-white"
                                      : "border-[rgba(34,42,53,0.06)] bg-white hover:border-[rgba(34,42,53,0.12)]"
                                  )}
                                >
                                  <div className="flex items-center gap-2">
                                    <Mic className={cn("h-3 w-3", voice.gender === "female" ? "text-pink-500" : "text-blue-500")} />
                                    <span className="text-[12px] font-medium text-[#171717]">{voice.name}</span>
                                  </div>
                                  <p className="text-[10px] text-[#9CA3AF] mt-0.5">{voice.description}</p>
                                </button>
                              ))}
                            </div>
                          </div>

                          {/* Generate Voice Button */}
                          <button
                            onClick={generateVoice}
                            disabled={isGeneratingVoice}
                            className="w-full py-2.5 bg-[#171717] text-white text-[13px] font-medium rounded-lg hover:bg-[#2A2A2A] transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                          >
                            {isGeneratingVoice ? (
                              <>
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                Generating Voice...
                              </>
                            ) : (
                              <>
                                <Mic className="h-3.5 w-3.5" />
                                Generate Voice Audio
                              </>
                            )}
                          </button>

                          {voiceError && (
                            <p className="text-[11px] text-red-600 mt-2">{voiceError}</p>
                          )}

                          {/* Audio Player */}
                          {voiceAudioUrl && (
                            <div className="mt-3 p-3 bg-white rounded-lg border border-[rgba(34,42,53,0.06)]">
                              <audio
                                ref={audioRef}
                                src={voiceAudioUrl}
                                onEnded={() => setIsPlaying(false)}
                                className="hidden"
                              />
                              <div className="flex items-center gap-3">
                                <button
                                  onClick={togglePlayPause}
                                  className="w-9 h-9 bg-[#171717] rounded-full flex items-center justify-center text-white hover:bg-[#2A2A2A] transition-all shrink-0"
                                >
                                  {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 ml-0.5" />}
                                </button>
                                <div className="flex-1 min-w-0">
                                  <p className="text-[13px] font-medium text-[#171717]">Voice Generated</p>
                                  <p className="text-[11px] text-[#9CA3AF]">Click to preview</p>
                                </div>
                                <button
                                  onClick={downloadAudio}
                                  className="p-2 text-[#9CA3AF] hover:text-[#171717] hover:bg-[#F9FAFB] rounded-lg transition-all"
                                  title="Download audio"
                                >
                                  <Download className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                          )}
                        </div>

                        {/* Step 3: Continue to Long Form UGC */}
                        <div className="bg-[#F9FAFB] rounded-xl p-4 border border-[rgba(34,42,53,0.06)]">
                          <div className="flex items-center gap-2 mb-2">
                            <div className="w-5 h-5 bg-[#171717] rounded-full flex items-center justify-center text-[10px] text-white font-medium">3</div>
                            <span className="text-[13px] font-medium text-[#171717]">Create Your Video</span>
                          </div>
                          <p className="text-[11px] text-[#6B7280] mb-3">
                            {voiceAudioUrl
                              ? "Your voice is ready! Go to Long Form UGC, upload a character image, and use your generated audio."
                              : "Generate voice audio above, then go to Long Form UGC to create your video with a character image."}
                          </p>
                          <Link
                            href="/generate?tab=longform"
                            onClick={() => {
                              if (voiceAudioUrl) {
                                localStorage.setItem("videoAgent_audioUrl", voiceAudioUrl);
                              }
                              localStorage.setItem("videoAgent_script", result.script);
                            }}
                            className="w-full py-2.5 bg-[#171717] text-white text-[13px] font-medium rounded-lg hover:bg-[#2A2A2A] transition-all flex items-center justify-center gap-2"
                          >
                            Continue to Long Form UGC
                            <ArrowRight className="h-3.5 w-3.5" />
                          </Link>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Video Structure Analysis */}
                  <div className="border border-[rgba(34,42,53,0.06)] rounded-xl overflow-hidden">
                    <button
                      onClick={() => toggleSection("structure")}
                      className="w-full flex items-center justify-between px-4 py-3 hover:bg-[#F9FAFB]/50 transition-colors"
                    >
                      <div className="flex items-center gap-2">
                        <Eye className="w-3.5 h-3.5 text-[#6B7280]" />
                        <span className="text-[13px] font-medium text-[#171717]">Video Structure Analysis</span>
                        <span className="text-[11px] text-[#9CA3AF]">
                          {result.structure.totalDuration}s &middot; {result.structure.sections.length} sections
                        </span>
                      </div>
                      {expandedSection === "structure" ? (
                        <ChevronUp className="w-3.5 h-3.5 text-[#9CA3AF]" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5 text-[#9CA3AF]" />
                      )}
                    </button>

                    {expandedSection === "structure" && (
                      <div className="px-4 pb-4 space-y-3">
                        {/* Hook */}
                        <div className="bg-[#F9FAFB] border border-[rgba(34,42,53,0.06)] rounded-xl p-3">
                          <div className="flex items-center gap-2 mb-1.5">
                            <Zap className="h-3.5 w-3.5 text-[#6B7280]" />
                            <span className="text-[13px] font-medium text-[#171717]">
                              Hook ({result.structure.hook.timing})
                            </span>
                            <span className="text-[10px] bg-[#F3F4F6] text-[#6B7280] px-1.5 py-0.5 rounded-md">
                              {result.structure.hook.type}
                            </span>
                          </div>
                          <p className="text-[13px] text-[#374151]">{result.structure.hook.description}</p>
                        </div>

                        {/* Sections Timeline */}
                        <div className="space-y-2">
                          {result.structure.sections.map((section, i) => (
                            <div
                              key={i}
                              className={cn(
                                "border rounded-xl p-3",
                                getSectionColor(section.type)
                              )}
                            >
                              <div className="flex items-center gap-2 mb-1.5">
                                <Clock className="h-3 w-3" />
                                <span className="text-[11px] font-medium">{section.timing}</span>
                                <span className="text-[10px] uppercase tracking-wide font-medium">
                                  {section.type.replace("_", " ")}
                                </span>
                              </div>
                              <p className="text-[13px]">{section.description}</p>
                              <p className="text-[11px] mt-1.5 italic opacity-75">
                                &ldquo;{section.keyMessage}&rdquo;
                              </p>
                            </div>
                          ))}
                        </div>

                        {/* Visual & Audio Style */}
                        <div className="grid grid-cols-2 gap-3">
                          <div className="bg-[#F9FAFB] rounded-xl p-3">
                            <div className="flex items-center gap-2 mb-2">
                              <Camera className="h-3.5 w-3.5 text-[#6B7280]" />
                              <span className="text-[13px] font-medium text-[#171717]">Visual Style</span>
                            </div>
                            <ul className="text-[11px] text-[#6B7280] space-y-1">
                              <li><span className="font-medium text-[#171717]">Setting:</span> {result.structure.visualStyle.setting}</li>
                              <li><span className="font-medium text-[#171717]">Lighting:</span> {result.structure.visualStyle.lighting}</li>
                              <li><span className="font-medium text-[#171717]">Camera:</span> {result.structure.visualStyle.cameraWork}</li>
                              <li><span className="font-medium text-[#171717]">Pacing:</span> {result.structure.visualStyle.pacing}</li>
                            </ul>
                          </div>
                          <div className="bg-[#F9FAFB] rounded-xl p-3">
                            <div className="flex items-center gap-2 mb-2">
                              <Music className="h-3.5 w-3.5 text-[#6B7280]" />
                              <span className="text-[13px] font-medium text-[#171717]">Audio Style</span>
                            </div>
                            <ul className="text-[11px] text-[#6B7280] space-y-1">
                              <li><span className="font-medium text-[#171717]">Music:</span> {result.structure.audioStyle.musicType}</li>
                              <li><span className="font-medium text-[#171717]">Voice:</span> {result.structure.audioStyle.voiceStyle}</li>
                              {result.structure.audioStyle.soundEffects.length > 0 && (
                                <li><span className="font-medium text-[#171717]">SFX:</span> {result.structure.audioStyle.soundEffects.join(", ")}</li>
                              )}
                            </ul>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Use Script Only */}
                  <div className="border border-[rgba(34,42,53,0.06)] rounded-xl overflow-hidden">
                    <button
                      onClick={() => toggleSection("script")}
                      className="w-full flex items-center justify-between px-4 py-3 hover:bg-[#F9FAFB]/50 transition-colors"
                    >
                      <div className="flex items-center gap-2">
                        <FileText className="w-3.5 h-3.5 text-green-600" />
                        <span className="text-[13px] font-medium text-[#171717]">Use Script Only</span>
                      </div>
                      {expandedSection === "script" ? (
                        <ChevronUp className="w-3.5 h-3.5 text-[#9CA3AF]" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5 text-[#9CA3AF]" />
                      )}
                    </button>

                    {expandedSection === "script" && (
                      <div className="px-4 pb-4">
                        <div className="bg-[#171717] rounded-lg p-3 relative">
                          <button
                            onClick={() => copyToClipboard(result.script, "script")}
                            className="absolute top-2 right-2 p-1.5 text-white/50 hover:text-white transition-colors rounded-lg hover:bg-white/10"
                          >
                            {copiedScript ? (
                              <Check className="h-3.5 w-3.5 text-green-400" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </button>
                          <pre className="text-[12px] text-white/90 whitespace-pre-wrap font-mono pr-8 leading-relaxed">
                            {result.script}
                          </pre>
                        </div>
                        <button
                          onClick={() => onScriptGenerated?.(result.script)}
                          className="mt-3 px-4 py-2 border border-[rgba(34,42,53,0.06)] rounded-lg text-[13px] font-medium text-[#171717] hover:bg-[#F9FAFB] transition-all flex items-center gap-2"
                        >
                          <Wand2 className="h-3.5 w-3.5" />
                          Use Script in Video
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Video Prompt */}
                  <div className="border border-[rgba(34,42,53,0.06)] rounded-xl overflow-hidden">
                    <button
                      onClick={() => toggleSection("prompt")}
                      className="w-full flex items-center justify-between px-4 py-3 hover:bg-[#F9FAFB]/50 transition-colors"
                    >
                      <div className="flex items-center gap-2">
                        <Video className="w-3.5 h-3.5 text-blue-600" />
                        <span className="text-[13px] font-medium text-[#171717]">Video Prompt</span>
                      </div>
                      {expandedSection === "prompt" ? (
                        <ChevronUp className="w-3.5 h-3.5 text-[#9CA3AF]" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5 text-[#9CA3AF]" />
                      )}
                    </button>

                    {expandedSection === "prompt" && (
                      <div className="px-4 pb-4">
                        <div className="bg-[#171717] rounded-lg p-3 relative">
                          <button
                            onClick={() => copyToClipboard(result.videoPrompt, "prompt")}
                            className="absolute top-2 right-2 p-1.5 text-white/50 hover:text-white transition-colors rounded-lg hover:bg-white/10"
                          >
                            {copiedPrompt ? (
                              <Check className="h-3.5 w-3.5 text-green-400" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </button>
                          <pre className="text-[12px] text-white/90 whitespace-pre-wrap pr-8 leading-relaxed">
                            {result.videoPrompt}
                          </pre>
                        </div>
                        <button
                          onClick={() => onPromptGenerated?.(result.videoPrompt)}
                          className="mt-3 px-4 py-2 border border-[rgba(34,42,53,0.06)] rounded-lg text-[13px] font-medium text-[#171717] hover:bg-[#F9FAFB] transition-all flex items-center gap-2"
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                          Use Prompt in Video
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Adaptation Notes */}
                  {result.adaptationNotes.length > 0 && (
                    <div className="px-1 pt-1">
                      <p className="text-[11px] font-medium text-[#6B7280] mb-2">Adaptation Notes</p>
                      <ul className="space-y-1">
                        {result.adaptationNotes.map((note, i) => (
                          <li key={i} className="flex items-start gap-2 text-[12px] text-[#6B7280]">
                            <span className="text-[#9CA3AF] mt-0.5">&bull;</span>
                            {note}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* ── Bottom Toolbar ──────────────────────────────────────── */}
        <div className="flex items-center justify-between px-4 md:px-7 py-4 bg-[#F9FAFB]/50 border-t border-[rgba(34,42,53,0.06)] rounded-b-2xl">
          {/* Left side */}
          <div className="flex items-center gap-3">
            {step === 1 && (
              <div className="text-[13px] text-[#9CA3AF]">
                {canAnalyze
                  ? 'Ready to analyze'
                  : videoUrl.trim()
                    ? 'Enter product name'
                    : 'Paste a video URL'}
              </div>
            )}
            {step === 2 && isAnalyzing && (
              <div className="text-[13px] text-[#9CA3AF]">
                Analyzing video structure...
              </div>
            )}
            {step === 2 && !isAnalyzing && result && (
              <button
                onClick={resetAll}
                className="px-3 py-1.5 text-[13px] text-[#6B7280] hover:text-[#171717] flex items-center gap-1.5 transition-colors"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Analyze Another
              </button>
            )}
          </div>

          {/* Right side: primary action */}
          <div>
            {step === 1 && (
              <button
                onClick={analyzeVideo}
                disabled={!canAnalyze || isAnalyzing}
                className="px-5 py-2 bg-[#171717] text-white text-[13px] font-medium rounded-lg hover:bg-[#2A2A2A] transition-all disabled:opacity-30 disabled:cursor-not-allowed flex items-center gap-2"
              >
                {isAnalyzing ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Analyzing...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-3.5 w-3.5" />
                    Analyze &amp; Generate
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
