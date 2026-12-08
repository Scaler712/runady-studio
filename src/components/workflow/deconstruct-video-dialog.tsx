'use client';

import { useState, useRef, useCallback } from 'react';
import { Film, Loader2, Sparkles, Upload, X, Link2 } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useWorkflowStore } from '@/lib/workflows/store';
import { autoLayout } from '@/lib/workflows/auto-layout';
import { uploadMedia } from '@/lib/supabase/media';
import { useAuth } from '@/hooks/useAuth';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

interface DeconstructVideoDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onWorkflowLoaded?: () => void;
}

type InputMode = 'url' | 'upload';
type OutputMode = 'simple' | 'detailed';

export function DeconstructVideoDialog({ open, onOpenChange, onWorkflowLoaded }: DeconstructVideoDialogProps) {
  const [mode, setMode] = useState<InputMode>('upload');
  const [outputMode, setOutputMode] = useState<OutputMode>('simple');
  const [videoUrl, setVideoUrl] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [status, setStatus] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const importFromJSON = useWorkflowStore((s) => s.importFromJSON);
  const triggerFitView = useWorkflowStore((s) => s.triggerFitView);
  const { user } = useAuth();

  const handleFileSelect = useCallback((file: File) => {
    if (!file.type.startsWith('video/')) {
      toast.error('Please select a video file');
      return;
    }
    if (file.size > 100 * 1024 * 1024) {
      toast.error('File too large — max 100MB');
      return;
    }
    setSelectedFile(file);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFileSelect(file);
  }, [handleFileSelect]);

  const handleDeconstruct = async () => {
    const hasUrl = mode === 'url' && videoUrl.trim();
    const hasFile = mode === 'upload' && selectedFile;
    if (!hasUrl && !hasFile) return;

    setIsProcessing(true);
    setStatus('Uploading video...');

    try {
      let finalVideoUrl = videoUrl.trim();

      if (mode === 'upload' && selectedFile) {
        // Upload to Supabase storage first, then pass URL to API
        // This avoids Vercel's 4.5MB serverless payload limit
        setStatus('Uploading video...');
        const userId = user?.id || 'anonymous';
        const result = await uploadMedia(selectedFile, 'video', userId);
        if (!result?.url) {
          throw new Error('Failed to upload video. Check your connection and try again.');
        }
        finalVideoUrl = result.url;
      }

      setStatus('Analyzing video with Gemini AI...');
      const res = await fetch('/api/deconstruct-workflow', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ videoUrl: finalVideoUrl, mode: outputMode }),
      });

      setStatus('Analyzing video with Gemini AI...');

      if (!res.ok) {
        const text = await res.text();
        let errorMsg = `Server error (${res.status})`;
        try {
          const data = JSON.parse(text);
          errorMsg = data.error || errorMsg;
        } catch {
          errorMsg = text.slice(0, 200) || errorMsg;
        }
        throw new Error(errorMsg);
      }

      setStatus('Generating workflow...');
      const data = await res.json();

      if (!data.workflowJson) {
        throw new Error('No workflow generated');
      }

      setStatus('Importing to canvas...');
      const success = importFromJSON(data.workflowJson);

      if (success) {
        // Auto-layout the imported nodes
        const { nodes, edges } = useWorkflowStore.getState();
        const layoutNodes = nodes.map((n) => ({ id: n.id, type: (n.data as { type?: string }).type }));
        const layoutEdges = edges.map((e) => ({ source: e.source, target: e.target }));
        const positions = autoLayout(layoutNodes, layoutEdges);

        // Apply computed positions
        const updatedNodes = nodes.map((n) => {
          const pos = positions[n.id];
          return pos ? { ...n, position: pos } : n;
        });
        useWorkflowStore.setState({ nodes: updatedNodes });

        // Fit view to show all nodes
        setTimeout(() => triggerFitView(), 100);

        toast.success(`Workflow generated: ${data.sceneCount} scenes, ${data.totalDuration}`, {
          description: 'All nodes, connections, and prompts are ready. Click Run All to generate.',
        });
        onOpenChange(false);
        onWorkflowLoaded?.();
        setVideoUrl('');
        setSelectedFile(null);
      } else {
        throw new Error('Failed to import workflow');
      }
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unknown error';
      toast.error('Deconstruction failed', { description: msg });
    } finally {
      setIsProcessing(false);
      setStatus('');
    }
  };

  const canSubmit = mode === 'url' ? !!videoUrl.trim() : !!selectedFile;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[520px] bg-[#1e1e24] border-[#333] text-[#e0e0e0]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-[16px] text-white">
            <Film className="h-5 w-5 text-[#C15F3C]" />
            Video to Workflow
          </DialogTitle>
          <DialogDescription className="text-[#888] text-[13px]">
            Upload a video or paste a URL — AI will analyze it scene-by-scene and generate a complete production workflow.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 pt-2">
          {/* Mode tabs */}
          <div className="flex gap-1 p-1 bg-[#2a2a30] rounded-lg">
            <button
              onClick={() => setMode('upload')}
              className={cn(
                'flex-1 flex items-center justify-center gap-1.5 py-2 rounded-md text-[13px] font-medium transition-all',
                mode === 'upload' ? 'bg-[#3a3a40] text-white' : 'text-[#888] hover:text-[#ccc]',
              )}
            >
              <Upload className="h-3.5 w-3.5" />
              Upload File
            </button>
            <button
              onClick={() => setMode('url')}
              className={cn(
                'flex-1 flex items-center justify-center gap-1.5 py-2 rounded-md text-[13px] font-medium transition-all',
                mode === 'url' ? 'bg-[#3a3a40] text-white' : 'text-[#888] hover:text-[#ccc]',
              )}
            >
              <Link2 className="h-3.5 w-3.5" />
              Paste URL
            </button>
          </div>

          {/* Upload mode */}
          {mode === 'upload' && (
            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept="video/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleFileSelect(file);
                }}
              />

              {selectedFile ? (
                <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-[#2a2a30] border border-[#3a3a40]">
                  <Film className="h-5 w-5 text-[#C15F3C] shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] text-[#e0e0e0] truncate">{selectedFile.name}</p>
                    <p className="text-[11px] text-[#666]">{(selectedFile.size / (1024 * 1024)).toFixed(1)} MB</p>
                  </div>
                  <button
                    onClick={() => setSelectedFile(null)}
                    className="text-[#666] hover:text-white transition-colors"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <div
                  onDrop={handleDrop}
                  onDragOver={(e) => { e.preventDefault(); setIsDragOver(true); }}
                  onDragLeave={() => setIsDragOver(false)}
                  onClick={() => fileInputRef.current?.click()}
                  className={cn(
                    'flex flex-col items-center justify-center gap-2 py-8 rounded-xl border-2 border-dashed cursor-pointer transition-all',
                    isDragOver
                      ? 'border-[#C15F3C] bg-[#C15F3C]/5'
                      : 'border-[#3a3a40] hover:border-[#555] bg-[#2a2a30]/50',
                  )}
                >
                  <Upload className="h-6 w-6 text-[#666]" />
                  <p className="text-[13px] text-[#888]">
                    Drop a video here or <span className="text-[#C15F3C] underline">browse</span>
                  </p>
                  <p className="text-[11px] text-[#555]">MP4, MOV, WebM — max 100MB</p>
                </div>
              )}
            </div>
          )}

          {/* URL mode */}
          {mode === 'url' && (
            <div className="space-y-2">
              <label className="text-[13px] text-[#aaa]">Video URL</label>
              <Input
                value={videoUrl}
                onChange={(e) => setVideoUrl(e.target.value)}
                placeholder="https://example.com/video.mp4"
                disabled={isProcessing}
                className="bg-[#2a2a30] border-[#3a3a40] text-[#e0e0e0] h-10 rounded-lg placeholder:text-[#555]"
              />
            </div>
          )}

          {/* Output complexity */}
          <div className="space-y-2">
            <label className="text-[13px] text-[#aaa]">Workflow complexity</label>
            <div className="flex gap-1 p-1 bg-[#2a2a30] rounded-lg">
              <button
                type="button"
                onClick={() => setOutputMode('simple')}
                disabled={isProcessing}
                className={cn(
                  'flex-1 flex flex-col items-center justify-center gap-0.5 py-2 rounded-md text-[12px] font-medium transition-all',
                  outputMode === 'simple' ? 'bg-[#3a3a40] text-white' : 'text-[#888] hover:text-[#ccc]',
                )}
              >
                <span>Simple</span>
                <span className="text-[10px] text-[#777]">3 scenes · inline prompts · ~8 nodes</span>
              </button>
              <button
                type="button"
                onClick={() => setOutputMode('detailed')}
                disabled={isProcessing}
                className={cn(
                  'flex-1 flex flex-col items-center justify-center gap-0.5 py-2 rounded-md text-[12px] font-medium transition-all',
                  outputMode === 'detailed' ? 'bg-[#3a3a40] text-white' : 'text-[#888] hover:text-[#ccc]',
                )}
              >
                <span>Detailed</span>
                <span className="text-[10px] text-[#777]">up to 6 scenes · master + edit nodes · ~24 nodes</span>
              </button>
            </div>
          </div>

          {/* Status */}
          {status && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#2a2a30] border border-[#3a3a40]">
              <Loader2 className="h-4 w-4 animate-spin text-[#C15F3C]" />
              <span className="text-[13px] text-[#aaa]">{status}</span>
            </div>
          )}

          {/* Submit */}
          <Button
            onClick={handleDeconstruct}
            disabled={!canSubmit || isProcessing}
            className="w-full h-10 bg-[#C15F3C] hover:bg-[#A8512F] text-white font-medium rounded-lg"
          >
            {isProcessing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
                Processing...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4 mr-2" />
                Analyze & Generate Workflow
              </>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
