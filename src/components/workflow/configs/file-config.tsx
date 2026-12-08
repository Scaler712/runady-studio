'use client';

import { useRef, useCallback } from 'react';
import { useWorkflowStore } from '@/lib/workflows/store';
import type { FileNodeConfig } from '@/lib/workflows/types';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { FileUp, Trash2, FileType2, Loader2 } from 'lucide-react';
import { toast } from 'sonner';

const ACCEPT_STRING = '.pdf,.txt,.md,.csv,.docx,application/pdf,text/plain,text/markdown,text/csv,application/vnd.openxmlformats-officedocument.wordprocessingml.document';

function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

export function FileConfig({ nodeId }: { nodeId: string }) {
  const node = useWorkflowStore((s) => s.nodes.find((n) => n.id === nodeId));
  const updateNodeConfig = useWorkflowStore((s) => s.updateNodeConfig);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const config = node?.data.config as FileNodeConfig | undefined;
  if (!node || !config) return null;

  const handleFileSelect = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const ext = file.name.split('.').pop()?.toLowerCase() || 'auto';
    const fileType = (['pdf', 'txt', 'md', 'csv', 'docx'].includes(ext) ? ext : 'auto') as FileNodeConfig['fileType'];

    updateNodeConfig(nodeId, {
      fileName: file.name,
      fileType,
      fileSize: file.size,
      isExtracting: true,
      extractedText: '',
    });

    try {
      // Plain text files — read directly
      if (['txt', 'md', 'csv'].includes(ext) || file.type === 'text/plain' || file.type === 'text/markdown' || file.type === 'text/csv') {
        const text = await file.text();
        updateNodeConfig(nodeId, {
          extractedText: text,
          isExtracting: false,
        });
        toast.success(`Extracted ${text.length} characters`);
        return;
      }

      // PDF/DOCX — send to server
      const formData = new FormData();
      formData.append('file', file);
      formData.append('fileName', file.name);
      const res = await fetch('/api/workflows/file-extract', {
        method: 'POST',
        body: formData,
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: 'Extraction failed' }));
        throw new Error(err.error || `HTTP ${res.status}`);
      }

      const result = await res.json();
      updateNodeConfig(nodeId, {
        extractedText: result.text || '',
        fileUrl: result.fileUrl || '',
        isExtracting: false,
      });
      toast.success(`Extracted ${(result.text || '').length} characters`);
    } catch (err) {
      updateNodeConfig(nodeId, { isExtracting: false });
      toast.error(`Failed to extract: ${err instanceof Error ? err.message : String(err)}`);
    }

    // Reset input
    if (fileInputRef.current) fileInputRef.current.value = '';
  }, [nodeId, updateNodeConfig]);

  const clearFile = useCallback(() => {
    updateNodeConfig(nodeId, {
      fileName: '',
      fileType: 'auto',
      fileUrl: '',
      fileDataUrl: undefined,
      fileSize: 0,
      extractedText: '',
      isExtracting: false,
    });
  }, [nodeId, updateNodeConfig]);

  return (
    <div className="space-y-6">
      {/* File Upload */}
      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Upload</span>
        <div className="space-y-1.5">
        <Label className="text-[13px] text-[#e0e0e0]">Document File</Label>
        {config.fileName ? (
          <div className="flex items-center gap-2 bg-[#222] rounded-xl px-4 py-3 border border-[#333]">
            <FileType2 className="h-5 w-5 text-stone-500 shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-[13px] font-medium text-[#e0e0e0] truncate">{config.fileName}</p>
              <p className="text-[11px] text-[#CDCDCD]">
                {formatFileSize(config.fileSize ?? 0)} · {(config.fileType ?? 'auto').toUpperCase()}
              </p>
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7 text-[#ABABAB] hover:text-red-500"
              onClick={clearFile}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        ) : (
          <Button
            variant="outline"
            className="w-full h-20 rounded-xl border-dashed border-2 text-[#ABABAB] hover:text-stone-600 hover:border-stone-300"
            onClick={() => fileInputRef.current?.click()}
          >
            <div className="flex flex-col items-center gap-1">
              <FileUp className="h-5 w-5" />
              <span className="text-xs">Click to upload (PDF, TXT, MD, DOCX, CSV)</span>
            </div>
          </Button>
        )}
        <input
          ref={fileInputRef}
          type="file"
          accept={ACCEPT_STRING}
          onChange={handleFileSelect}
          className="hidden"
        />
        </div>
      </div>

      <div className="h-px bg-[#2a2a2a]" />

      {/* Extraction Status */}
      {config.isExtracting && (
        <div className="flex items-center gap-2 text-[11px] text-stone-600 bg-stone-50 rounded-xl px-4 py-3">
          <Loader2 className="h-3 w-3 animate-spin" />
          <span>Extracting text from document...</span>
        </div>
      )}

      {/* Extracted Text Preview / Edit */}
      {config.extractedText && (
        <div className="space-y-3">
          <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Content</span>
          <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label className="text-[13px] text-[#e0e0e0]">Extracted Text</Label>
            <span className="text-[11px] text-[#CDCDCD] font-mono">
              {config.extractedText.length.toLocaleString()} chars
            </span>
          </div>
          <Textarea
            value={config.extractedText}
            onChange={(e) => updateNodeConfig(nodeId, { extractedText: e.target.value })}
            className="bg-[#222] border-[#333] text-[#e0e0e0] min-h-[200px] text-[13px] font-mono rounded-xl focus:ring-1 focus:ring-[#D4D4D4] focus:border-[#444] transition-shadow"
            rows={10}
          />
          <p className="text-[11px] text-[#CDCDCD]">
            You can edit the extracted text. This text is passed as output to connected nodes.
          </p>
          </div>
        </div>
      )}

      {/* Info */}
      <div className="rounded-xl border border-[#333] bg-[#222] px-4 py-3 text-[11px] text-stone-600 space-y-1">
        <p className="font-medium">How it works:</p>
        <ul className="list-disc list-inside space-y-0.5 text-stone-500">
          <li>Upload a document file (PDF, TXT, MD, DOCX, CSV)</li>
          <li>Text is extracted automatically</li>
          <li>Extracted text becomes the node output</li>
          <li>Connect to LLM nodes for summarization, analysis, etc.</li>
        </ul>
      </div>
    </div>
  );
}
