'use client';

import { useState } from 'react';
import {
  Scissors,
  Captions,
  Layers,
  Monitor,
  Loader2,
  CheckCircle,
  Download,
  ExternalLink,
} from 'lucide-react';

interface PostProductionToolsProps {
  videoUrl: string;
}

type Tool = 'trim' | 'captions' | 'optimize' | null;

interface ToolResult {
  success: boolean;
  url?: string;
  srt_url?: string;
  vtt_url?: string;
  captioned_video_url?: string;
  transcript?: string;
  duration?: number;
  platform?: string;
  trimmed?: boolean;
  [key: string]: unknown;
}

export default function PostProductionTools({ videoUrl }: PostProductionToolsProps) {
  const [activeTool, setActiveTool] = useState<Tool>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [result, setResult] = useState<ToolResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Trim state
  const [trimStart, setTrimStart] = useState(0);
  const [trimEnd, setTrimEnd] = useState(10);

  // Captions state
  const [burnIn, setBurnIn] = useState(true);
  const [captionPosition, setCaptionPosition] = useState<'top' | 'center' | 'bottom'>('bottom');
  const [captionAnimation, setCaptionAnimation] = useState<'none' | 'fade' | 'karaoke'>('fade');

  // Optimize state
  const [platform, setPlatform] = useState<string>('instagram_reels');

  const resetState = () => {
    setResult(null);
    setError(null);
  };

  const handleToolSelect = (tool: Tool) => {
    setActiveTool(activeTool === tool ? null : tool);
    resetState();
  };

  const callApi = async (endpoint: string, body: Record<string, unknown>) => {
    setIsProcessing(true);
    setError(null);
    setResult(null);

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Processing failed');
      }

      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Processing failed');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleTrim = () => {
    callApi('/api/video/trim', {
      video_url: videoUrl,
      start_time: trimStart,
      end_time: trimEnd,
    });
  };

  const handleCaptions = () => {
    callApi('/api/video/captions', {
      video_url: videoUrl,
      burn_in: burnIn,
      style: {
        position: captionPosition,
        animation: captionAnimation,
      },
    });
  };

  const handleOptimize = () => {
    callApi('/api/video/optimize', {
      video_url: videoUrl,
      platform,
    });
  };

  const tools = [
    { id: 'trim' as Tool, label: 'Trim', icon: Scissors, cost: '2 cr' },
    { id: 'captions' as Tool, label: 'Captions', icon: Captions, cost: '8 cr' },
    { id: 'optimize' as Tool, label: 'Optimize', icon: Monitor, cost: '4 cr' },
  ];

  return (
    <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-6">
      <div className="flex items-center gap-2 mb-4">
        <Layers className="h-5 w-5 text-[#374151]" />
        <h3 className="text-lg font-semibold text-[#171717]">Post-Production</h3>
      </div>

      {/* Tool Selector */}
      <div className="flex gap-2 mb-4">
        {tools.map((tool) => (
          <button
            key={tool.id}
            onClick={() => handleToolSelect(tool.id)}
            disabled={isProcessing}
            className={`flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-medium transition-all ${
              activeTool === tool.id
                ? 'bg-[#171717] text-white'
                : 'bg-[#F3F4F6] text-[#374151] hover:bg-[#E5E7EB]'
            }`}
          >
            <tool.icon className="h-4 w-4" />
            {tool.label}
            <span className="text-xs opacity-60">{tool.cost}</span>
          </button>
        ))}
      </div>

      {/* Tool Content */}
      {activeTool === 'trim' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-[#374151] mb-1">Start (seconds)</label>
              <input
                type="number"
                min={0}
                step={0.1}
                value={trimStart}
                onChange={(e) => setTrimStart(Number(e.target.value))}
                className="w-full px-3 py-2 border border-[rgba(34,42,53,0.12)] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#171717]/20"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[#374151] mb-1">End (seconds)</label>
              <input
                type="number"
                min={0}
                step={0.1}
                value={trimEnd}
                onChange={(e) => setTrimEnd(Number(e.target.value))}
                className="w-full px-3 py-2 border border-[rgba(34,42,53,0.12)] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#171717]/20"
              />
            </div>
          </div>
          <button
            onClick={handleTrim}
            disabled={isProcessing || trimEnd <= trimStart}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-[#171717] text-white text-sm font-medium rounded-xl hover:bg-[#2a2a2a] transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isProcessing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Scissors className="h-4 w-4" />}
            {isProcessing ? 'Trimming...' : 'Trim Video'}
          </button>
        </div>
      )}

      {activeTool === 'captions' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <label className="text-sm font-medium text-[#374151]">Burn captions into video</label>
            <button
              onClick={() => setBurnIn(!burnIn)}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                burnIn ? 'bg-[#171717]' : 'bg-[#E5E7EB]'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  burnIn ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>
          {burnIn && (
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-[#374151] mb-1">Position</label>
                <select
                  value={captionPosition}
                  onChange={(e) => setCaptionPosition(e.target.value as 'top' | 'center' | 'bottom')}
                  className="w-full px-3 py-2 border border-[rgba(34,42,53,0.12)] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#171717]/20"
                >
                  <option value="bottom">Bottom</option>
                  <option value="center">Center</option>
                  <option value="top">Top</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-[#374151] mb-1">Animation</label>
                <select
                  value={captionAnimation}
                  onChange={(e) => setCaptionAnimation(e.target.value as 'none' | 'fade' | 'karaoke')}
                  className="w-full px-3 py-2 border border-[rgba(34,42,53,0.12)] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#171717]/20"
                >
                  <option value="fade">Fade</option>
                  <option value="karaoke">Karaoke</option>
                  <option value="none">None</option>
                </select>
              </div>
            </div>
          )}
          <button
            onClick={handleCaptions}
            disabled={isProcessing}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-[#171717] text-white text-sm font-medium rounded-xl hover:bg-[#2a2a2a] transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isProcessing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Captions className="h-4 w-4" />}
            {isProcessing ? 'Generating Captions...' : 'Generate Captions'}
          </button>
        </div>
      )}

      {activeTool === 'optimize' && (
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-[#374151] mb-1">Target Platform</label>
            <select
              value={platform}
              onChange={(e) => setPlatform(e.target.value)}
              className="w-full px-3 py-2 border border-[rgba(34,42,53,0.12)] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#171717]/20"
            >
              <option value="instagram_reels">Instagram Reels (9:16, max 90s)</option>
              <option value="tiktok">TikTok (9:16, max 10min)</option>
              <option value="youtube_shorts">YouTube Shorts (9:16, max 60s)</option>
              <option value="facebook">Facebook (1:1, max 4min)</option>
            </select>
          </div>
          <button
            onClick={handleOptimize}
            disabled={isProcessing}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-[#171717] text-white text-sm font-medium rounded-xl hover:bg-[#2a2a2a] transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isProcessing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Monitor className="h-4 w-4" />}
            {isProcessing ? 'Optimizing...' : 'Optimize for Platform'}
          </button>
        </div>
      )}

      {/* Error */}
      {error && (
        <div className="mt-4 p-3 bg-red-50 rounded-xl text-sm text-red-700">{error}</div>
      )}

      {/* Result */}
      {result?.success && (
        <div className="mt-4 space-y-3">
          <div className="flex items-center gap-2 text-sm text-green-700">
            <CheckCircle className="h-4 w-4" />
            Processing complete
          </div>

          {/* Video result */}
          {(result.url || result.captioned_video_url) && (
            <div className="flex items-center gap-2">
              <a
                href={(result.url || result.captioned_video_url) as string}
                download
                className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-[#F3F4F6] hover:bg-[#E5E7EB] text-[#171717] text-sm font-medium rounded-lg transition-all"
              >
                <Download className="h-4 w-4" />
                Download
              </a>
              <a
                href={(result.url || result.captioned_video_url) as string}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 px-3 py-2 bg-[#F3F4F6] hover:bg-[#E5E7EB] text-[#171717] text-sm font-medium rounded-lg transition-all"
              >
                <ExternalLink className="h-4 w-4" />
              </a>
            </div>
          )}

          {/* Subtitle files */}
          {result.srt_url && (
            <div className="flex gap-2">
              <a
                href={result.srt_url}
                download
                className="flex-1 flex items-center justify-center gap-2 px-3 py-2 border border-[rgba(34,42,53,0.12)] text-[#374151] text-xs font-medium rounded-lg hover:bg-[#F3F4F6] transition-all"
              >
                <Download className="h-3 w-3" />
                SRT
              </a>
              {result.vtt_url && (
                <a
                  href={result.vtt_url}
                  download
                  className="flex-1 flex items-center justify-center gap-2 px-3 py-2 border border-[rgba(34,42,53,0.12)] text-[#374151] text-xs font-medium rounded-lg hover:bg-[#F3F4F6] transition-all"
                >
                  <Download className="h-3 w-3" />
                  VTT
                </a>
              )}
            </div>
          )}

          {/* Transcript */}
          {result.transcript && (
            <div className="p-3 bg-[#F3F4F6] rounded-lg">
              <p className="text-xs font-medium text-[#374151] mb-1">Transcript</p>
              <p className="text-sm text-[#171717] line-clamp-4">{result.transcript}</p>
            </div>
          )}

          {/* Platform optimization info */}
          {result.trimmed && (
            <p className="text-xs text-amber-600">Video was trimmed to fit platform max duration.</p>
          )}
        </div>
      )}
    </div>
  );
}
