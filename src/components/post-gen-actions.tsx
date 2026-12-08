'use client';

import { useState } from 'react';
import {
  ArrowUpCircle,
  Captions,
  Download,
  RefreshCw,
} from 'lucide-react';
import { toast } from 'sonner';

// ─── Types ───────────────────────────────────────────────────
interface PostGenActionsProps {
  type: 'video' | 'image';
  outputUrl: string;
  thumbnailUrl?: string;
  generationId?: string | null;
  prompt?: string;
  model?: string;
  onRegenerate?: () => void;
}

// ─── Component ───────────────────────────────────────────────
export function PostGenActions({
  type,
  outputUrl,
  onRegenerate,
}: PostGenActionsProps) {
  const [upscaling, setUpscaling] = useState(false);
  const [addingCaptions, setAddingCaptions] = useState(false);

  const handleUpscale = async () => {
    if (!outputUrl) return;
    setUpscaling(true);
    try {
      const endpoint = type === 'video' ? '/api/enhance-video' : '/api/upscale';
      const body = type === 'video'
        ? { video_url: outputUrl }
        : { imageUrl: outputUrl, scale: 2, model: 'real-esrgan' };
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => null);
        toast.error(errData?.error || 'Upscale failed. Add your FAL.ai API key in Settings → Connections.');
        return;
      }
      const data = await res.json();
      const resultUrl = data.output_url || data.url;
      if (resultUrl) {
        window.open(resultUrl, '_blank');
        toast.success('Done');
      }
    } catch (err) {
      console.error('Upscale error:', err);
      toast.error('Upscale failed');
    } finally {
      setUpscaling(false);
    }
  };

  const handleCaptions = async () => {
    if (!outputUrl || type !== 'video') return;
    setAddingCaptions(true);
    try {
      const res = await fetch('/api/video/captions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ video_url: outputUrl }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        toast.error(errData.error || 'Captions failed');
        return;
      }
      const data = await res.json();
      const resultUrl = data.output_url || data.url;
      if (resultUrl) {
        window.open(resultUrl, '_blank');
        toast.success('Done');
      }
    } catch (err) {
      console.error('Captions error:', err);
      toast.error('Captions failed');
    } finally {
      setAddingCaptions(false);
    }
  };

  const handleDownload = () => {
    const a = document.createElement('a');
    a.href = outputUrl;
    a.download = type === 'video' ? 'generation.mp4' : 'generation.png';
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.click();
  };

  return (
    <div className="mt-4 rounded-xl border border-[rgba(34,42,53,0.06)] bg-[#F9FAFB] p-4 space-y-3">
      {/* Enhance */}
      <div>
        <span className="text-[10px] font-medium text-[#9CA3AF] uppercase tracking-widest">Enhance</span>
        <div className="flex flex-wrap gap-2 mt-1.5">
          <button
            onClick={handleUpscale}
            disabled={upscaling}
            className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-medium bg-white border border-[rgba(34,42,53,0.06)] text-[#374151] hover:bg-[#F3F4F6] transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <ArrowUpCircle className="w-3.5 h-3.5" />
            {upscaling ? 'Upscaling...' : 'Upscale'}
          </button>
          {type === 'video' && (
            <button
              onClick={handleCaptions}
              disabled={addingCaptions}
              className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-medium bg-white border border-[rgba(34,42,53,0.06)] text-[#374151] hover:bg-[#F3F4F6] transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Captions className="w-3.5 h-3.5" />
              {addingCaptions ? 'Adding...' : 'Captions'}
            </button>
          )}
        </div>
      </div>

      {/* Actions */}
      <div className="flex flex-wrap gap-2">
        <button
          onClick={handleDownload}
          className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-medium bg-white border border-[rgba(34,42,53,0.06)] text-[#374151] hover:bg-[#F3F4F6] transition-colors"
        >
          <Download className="w-3.5 h-3.5" />
          Download
        </button>
        {onRegenerate && (
          <button
            onClick={onRegenerate}
            className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-medium text-[#9CA3AF] hover:text-[#374151] hover:bg-[#F3F4F6] transition-colors"
          >
            <RefreshCw className="w-3 h-3" />
            Generate Again
          </button>
        )}
      </div>
    </div>
  );
}
