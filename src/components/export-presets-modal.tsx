'use client';

import { useState } from 'react';
import {
  X,
  Download,
  Smartphone,
  Monitor,
  Square,
  RectangleVertical,
  Loader2,
  Check,
} from 'lucide-react';
import {
  EXPORT_PRESETS,
  type ExportPreset,
  type ExportOptions,
  calculateExportSize,
  formatDuration,
  formatFileSize,
  downloadVideo,
} from '@/lib/export-presets';

interface ExportPresetsModalProps {
  isOpen: boolean;
  onClose: () => void;
  videoUrl: string;
  videoDuration?: number;
  filename?: string;
}

export function ExportPresetsModal({
  isOpen,
  onClose,
  videoUrl,
  videoDuration = 30,
  filename = 'video',
}: ExportPresetsModalProps) {
  const [selectedPreset, setSelectedPreset] = useState<ExportPreset>(EXPORT_PRESETS[0]);
  const [quality, setQuality] = useState<ExportOptions['quality']>('high');
  const [downloading, setDownloading] = useState(false);
  const [downloaded, setDownloaded] = useState(false);

  if (!isOpen) return null;

  const handleDownload = async () => {
    setDownloading(true);
    const downloadFilename = `${filename}_${selectedPreset.id}_${Date.now()}.${selectedPreset.format}`;
    await downloadVideo(videoUrl, downloadFilename);
    setDownloading(false);
    setDownloaded(true);
    setTimeout(() => setDownloaded(false), 2000);
  };

  const estimatedSize = calculateExportSize(selectedPreset, videoDuration, quality);

  const getAspectRatioIcon = (ratio: string) => {
    switch (ratio) {
      case '9:16': return RectangleVertical;
      case '16:9': return Monitor;
      case '1:1': return Square;
      case '4:5': return RectangleVertical;
      default: return Square;
    }
  };

  return (
    <>
      <div className="fixed inset-0 bg-black/50 z-40" onClick={onClose} />
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl border border-[#EBEBEB]">
          {/* Header */}
          <div className="p-6 border-b border-[#EBEBEB] flex items-center justify-between">
            <h2 className="text-lg font-semibold text-[#1A1A1A]">Export Video</h2>
            <button
              onClick={onClose}
              className="p-2 text-[#ABABAB] hover:text-[#6B6B6B] rounded-lg hover:bg-[#F8F8F7] transition-all"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="p-6 space-y-6">
            {/* Platform Presets */}
            <div>
              <label className="block text-sm font-medium text-[#1A1A1A] mb-3">Platform</label>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                {EXPORT_PRESETS.map((preset) => {
                  const AspectIcon = getAspectRatioIcon(preset.aspectRatio);
                  const isSelected = selectedPreset.id === preset.id;

                  return (
                    <button
                      key={preset.id}
                      onClick={() => setSelectedPreset(preset)}
                      className={`p-4 rounded-xl border-2 text-left transition-all ${
                        isSelected
                          ? 'border-[#1A1A1A] bg-[#F8F8F7]'
                          : 'border-[#EBEBEB] hover:border-[#DCDCDC]'
                      }`}
                    >
                      <div className="flex items-center gap-2 mb-2">
                        <AspectIcon className="h-4 w-4 text-[#6B6B6B]" />
                        <span className="font-medium text-[#1A1A1A]">{preset.name}</span>
                      </div>
                      <p className="text-xs text-[#ABABAB]">
                        {preset.width}x{preset.height} • {preset.aspectRatio}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Quality */}
            <div>
              <label className="block text-sm font-medium text-[#1A1A1A] mb-3">Quality</label>
              <div className="flex gap-2">
                {(['low', 'medium', 'high', 'max'] as const).map((q) => (
                  <button
                    key={q}
                    onClick={() => setQuality(q)}
                    className={`px-4 py-2 rounded-lg text-sm font-medium capitalize transition-all ${
                      quality === q
                        ? 'bg-[#1A1A1A] text-white'
                        : 'bg-[#F8F8F7] text-[#6B6B6B] hover:bg-[#F0F0EF]'
                    }`}
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>

            {/* Preset Details */}
            <div className="bg-[#F8F8F7] rounded-xl p-4">
              <h4 className="font-medium text-[#1A1A1A] mb-3">{selectedPreset.name} Settings</h4>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                <div>
                  <p className="text-[#ABABAB] mb-1">Resolution</p>
                  <p className="text-[#1A1A1A] font-medium">{selectedPreset.width}x{selectedPreset.height}</p>
                </div>
                <div>
                  <p className="text-[#ABABAB] mb-1">Max Duration</p>
                  <p className="text-[#1A1A1A] font-medium">{formatDuration(selectedPreset.maxDuration)}</p>
                </div>
                <div>
                  <p className="text-[#ABABAB] mb-1">Format</p>
                  <p className="text-[#1A1A1A] font-medium uppercase">{selectedPreset.format}</p>
                </div>
                <div>
                  <p className="text-[#ABABAB] mb-1">Est. Size</p>
                  <p className="text-[#1A1A1A] font-medium">{formatFileSize(estimatedSize)}</p>
                </div>
              </div>
              <p className="text-xs text-[#ABABAB] mt-3">{selectedPreset.description}</p>
            </div>

            {/* Video Info */}
            <div className="flex items-center justify-between text-sm text-[#6B6B6B]">
              <span>Video duration: {formatDuration(videoDuration)}</span>
              <span>FPS: {selectedPreset.fps}</span>
            </div>
          </div>

          {/* Footer */}
          <div className="p-6 border-t border-[#EBEBEB] flex justify-end gap-3">
            <button
              onClick={onClose}
              className="px-5 py-3 text-sm text-[#6B6B6B] hover:text-[#1A1A1A] hover:bg-[#F8F8F7] rounded-xl transition-all"
            >
              Cancel
            </button>
            <button
              onClick={handleDownload}
              disabled={downloading}
              className="px-5 py-3 bg-[#1A1A1A] hover:bg-[#333] text-white text-sm font-medium rounded-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
            >
              {downloading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : downloaded ? (
                <Check className="h-4 w-4" />
              ) : (
                <Download className="h-4 w-4" />
              )}
              {downloaded ? 'Downloaded!' : downloading ? 'Downloading...' : 'Download'}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
