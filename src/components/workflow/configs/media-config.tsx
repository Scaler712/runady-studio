'use client';

import { useCallback, useRef, useState } from 'react';
import { Image, Trash2, Plus, Upload, Link, Loader2 } from 'lucide-react';
import { useWorkflowStore } from '@/lib/workflows/store';
import { getSupabaseClient } from '@/lib/supabase/client';
import type { MediaNodeConfig, MediaItem } from '@/lib/workflows/types';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

export function MediaConfig({ nodeId }: { nodeId: string }) {
  const nodes = useWorkflowStore((s) => s.nodes);
  const updateNodeConfig = useWorkflowStore((s) => s.updateNodeConfig);
  const node = nodes.find((n) => n.id === nodeId);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [urlInput, setUrlInput] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  if (!node) return null;

  const config = node.data.config as MediaNodeConfig;

  const update = (changes: Partial<MediaNodeConfig>) => {
    updateNodeConfig(nodeId, changes);
  };

  const mediaItems = config.mediaItems ?? [];

  const addMediaFromFile = useCallback(
    async (file: File) => {
      let type: MediaItem['type'] = 'image';
      if (file.type.startsWith('video/')) type = 'video';
      else if (file.type.startsWith('audio/')) type = 'audio';

      // Create a local preview for images
      const thumbnailUrl = type === 'image' ? URL.createObjectURL(file) : undefined;

      // Add placeholder item immediately (shows upload in progress)
      const itemId = `media-${Date.now()}`;
      const placeholderItem: MediaItem = {
        id: itemId,
        url: '',
        name: `Uploading ${file.name}...`,
        type,
        thumbnailUrl,
      };
      update({ mediaItems: [...(config.mediaItems ?? []), placeholderItem] });

      // Upload directly to Supabase Storage from the browser to bypass
      // Vercel's 4.5 MB serverless function body limit. The 'Media' bucket
      // RLS allows authenticated INSERTs and public SELECTs.
      setUploading(true);
      try {
        const supabase = getSupabaseClient();

        // Match the path pattern previously used by /api/workflows/upload
        const ext = file.name.split('.').pop()?.toLowerCase() || 'bin';
        const storagePath = `workflow-temp/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;

        const { error: uploadError } = await supabase.storage
          .from('Media')
          .upload(storagePath, file, {
            contentType: file.type || 'application/octet-stream',
            cacheControl: '3600',
            upsert: false,
          });

        if (uploadError) {
          throw new Error(uploadError.message || 'Storage upload failed');
        }

        const { data: urlData } = supabase.storage.from('Media').getPublicUrl(storagePath);
        const publicUrl = urlData.publicUrl;

        // Update the placeholder with the real URL
        const currentNode = useWorkflowStore.getState().nodes.find((n) => n.id === nodeId);
        if (currentNode) {
          const currentConfig = currentNode.data.config as MediaNodeConfig;
          const updatedItems = currentConfig.mediaItems.map((m) =>
            m.id === itemId
              ? { ...m, url: publicUrl, name: file.name, thumbnailUrl: type === 'image' ? publicUrl : undefined }
              : m,
          );
          updateNodeConfig(nodeId, { mediaItems: updatedItems });
        }
        console.log(`[MediaConfig] Uploaded ${file.name} → ${publicUrl}`);
      } catch (err) {
        console.error('[MediaConfig] Upload error:', err);
        // Remove the failed placeholder
        const currentNode = useWorkflowStore.getState().nodes.find((n) => n.id === nodeId);
        if (currentNode) {
          const currentConfig = currentNode.data.config as MediaNodeConfig;
          updateNodeConfig(nodeId, {
            mediaItems: currentConfig.mediaItems.filter((m) => m.id !== itemId),
          });
        }
        alert(`Failed to upload "${file.name}": ${err instanceof Error ? err.message : 'Unknown error'}`);
      } finally {
        setUploading(false);
      }
    },
    [mediaItems, update, nodeId, updateNodeConfig],
  );

  const addMediaFromUrl = useCallback(() => {
    const url = urlInput.trim();
    if (!url) return;

    const ext = url.split('.').pop()?.toLowerCase() || '';
    let type: MediaItem['type'] = 'image';
    if (['mp4', 'webm', 'mov'].includes(ext)) type = 'video';
    else if (['mp3', 'wav', 'ogg', 'aac'].includes(ext)) type = 'audio';

    const newItem: MediaItem = {
      id: `media-${Date.now()}`,
      url,
      name: url.split('/').pop() || 'Media',
      type,
    };
    update({ mediaItems: [...(config.mediaItems ?? []), newItem] });
    setUrlInput('');
  }, [urlInput, mediaItems, update]);

  const removeItem = (itemId: string) => {
    update({
      mediaItems: (config.mediaItems ?? []).filter((m) => m.id !== itemId),
      currentIndex: 0,
    });
  };

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      const files = Array.from(e.dataTransfer.files);
      files.forEach(addMediaFromFile);
    },
    [addMediaFromFile],
  );

  const handleFileInput = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = Array.from(e.target.files || []);
      files.forEach(addMediaFromFile);
      if (fileInputRef.current) fileInputRef.current.value = '';
    },
    [addMediaFromFile],
  );

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Selection</span>
        <Select
          value={config.selectionMode}
          onValueChange={(v) => update({ selectionMode: v as MediaNodeConfig['selectionMode'] })}
        >
          <SelectTrigger className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px] hover:shadow-sm transition-all duration-150">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="bg-[#1e1e1e] border-[#333] rounded-xl shadow-xl">
            <SelectItem value="sequential">Sequential</SelectItem>
            <SelectItem value="random">Random</SelectItem>
            <SelectItem value="round_robin">Round Robin</SelectItem>
          </SelectContent>
        </Select>
        <p className="text-[11px] text-[#CDCDCD]">
          How media items are selected during each workflow run
        </p>
      </div>

      <div className="h-px bg-[#2a2a2a]" />

      {/* Upload area */}
      <div className="space-y-2">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Upload</span>
        <div
          onDrop={handleDrop}
          onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
          onDragLeave={(e) => { e.preventDefault(); setIsDragging(false); }}
          onClick={() => fileInputRef.current?.click()}
          className={`border-2 border-dashed rounded-xl p-4 text-center cursor-pointer transition-colors ${
            isDragging
              ? 'border-[#444] bg-[#1e1e1e]'
              : 'border-[#333] hover:border-[#ABABAB]'
          }`}
        >
          {uploading ? (
            <Loader2 className="h-6 w-6 text-[#ABABAB] mx-auto mb-2 animate-spin" />
          ) : (
            <Upload className="h-6 w-6 text-[#ABABAB] mx-auto mb-2" />
          )}
          <p className="text-sm text-[#ABABAB]">
            {uploading ? 'Uploading...' : 'Drop files here or click to upload'}
          </p>
          <p className="text-xs text-[#ABABAB] mt-1">
            Images, videos, or audio files
          </p>
          <input
            ref={fileInputRef}
            type="file"
            className="hidden"
            accept="image/*,video/*,audio/*"
            multiple
            onChange={handleFileInput}
          />
        </div>
      </div>

      {/* URL input */}
      <div className="space-y-2">
        <Label className="text-[13px] text-[#e0e0e0]">Or add by URL</Label>
        <div className="flex gap-2">
          <Input
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && addMediaFromUrl()}
            placeholder="https://example.com/image.jpg"
            className="bg-[#222] border-[#333] text-[#e0e0e0] text-[13px] rounded-xl flex-1"
          />
          <Button
            variant="ghost"
            size="sm"
            onClick={addMediaFromUrl}
            disabled={!urlInput.trim()}
            className="h-9 px-3 text-[#ABABAB] hover:text-[#e0e0e0] hover:bg-[#2a2a2a]"
          >
            <Link className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      <div className="h-px bg-[#2a2a2a]" />

      {/* Media items list */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">
            Media ({mediaItems.length})
          </span>
        </div>

        {mediaItems.length === 0 ? (
          <div className="border border-dashed border-[#333] rounded-xl p-6 text-center">
            <Image className="h-8 w-8 text-[#ABABAB] mx-auto mb-2" />
            <p className="text-sm text-[#ABABAB]">No media added yet</p>
            <p className="text-xs text-[#ABABAB] mt-1">
              Upload files or add URLs to use in your workflow
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {mediaItems.map((item, index) => {
              const isUploading = !item.url || item.name.startsWith('Uploading ');
              return (
                <div
                  key={item.id}
                  className={`flex items-center gap-2 rounded-xl p-2 ${
                    isUploading
                      ? 'bg-blue-900/20 border border-blue-800/30'
                      : 'bg-[#222] border border-[#333]'
                  }`}
                >
                  {/* Thumbnail, spinner, or index */}
                  {isUploading ? (
                    <div className="w-10 h-10 rounded bg-blue-100 flex items-center justify-center shrink-0">
                      <Loader2 className="h-4 w-4 text-blue-500 animate-spin" />
                    </div>
                  ) : (item.url || item.thumbnailUrl) && item.type === 'image' ? (
                    <div className="w-10 h-10 rounded overflow-hidden shrink-0 bg-[#2a2a2a]">
                      <img
                        src={item.thumbnailUrl || item.url}
                        alt={item.name}
                        loading="lazy"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  ) : (
                    <div className="w-10 h-10 rounded bg-[#2a2a2a] flex items-center justify-center text-xs text-[#ABABAB] shrink-0">
                      {index + 1}
                    </div>
                  )}
                  <div className="min-w-0 flex-1 overflow-hidden">
                    <p className={`text-xs truncate ${isUploading ? 'text-blue-400' : 'text-[#e0e0e0]'}`}>
                      {isUploading ? item.name : item.name}
                    </p>
                    <p className="text-[10px] text-[#ABABAB] uppercase">
                      {isUploading ? 'Uploading...' : item.type}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={(e) => { e.stopPropagation(); removeItem(item.id); }}
                    className="h-7 w-7 min-w-[28px] p-0 shrink-0 text-[#ABABAB] hover:text-red-500 hover:bg-red-900/20"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              );
            })}
          </div>
        )}

        {/* Warning if items are still uploading */}
        {mediaItems.some((m) => !m.url || m.name.startsWith('Uploading ')) && (
          <div className="rounded-xl border border-amber-800/30 bg-amber-900/20 px-4 py-3">
            <p className="text-[10px] text-amber-400 font-medium">
              ⏳ Files are still uploading. Please wait before running the workflow.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
