'use client';

import { memo, useCallback, useRef, useState } from 'react';
import { type Node, type NodeProps, Handle, Position } from '@xyflow/react';
import { FileUp, FileText, X, Loader2, Upload, FileType2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useWorkflowStore } from '@/lib/workflows/store';
import type { WorkflowNodeData, FileNodeConfig } from '@/lib/workflows/types';
import { NODE_COLORS } from '@/lib/workflows/constants';
import { toast } from 'sonner';
import { HANDLE_CLASS, HANDLE_STYLE, getHandleColorStyle } from './handle-styles';

const FILE_TYPE_ICONS: Record<string, string> = {
  pdf: '📄',
  txt: '📝',
  md: '📋',
  docx: '📃',
  csv: '📊',
};

const ACCEPTED_TYPES = {
  'application/pdf': 'pdf',
  'text/plain': 'txt',
  'text/markdown': 'md',
  'text/csv': 'csv',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
} as const;

const ACCEPT_STRING = Object.keys(ACCEPTED_TYPES).join(',') + ',.pdf,.txt,.md,.csv,.docx';

function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

function detectFileType(file: File): FileNodeConfig['fileType'] {
  // Check MIME type first
  const mimeType = ACCEPTED_TYPES[file.type as keyof typeof ACCEPTED_TYPES];
  if (mimeType) return mimeType as FileNodeConfig['fileType'];

  // Fallback to extension
  const ext = file.name.split('.').pop()?.toLowerCase();
  if (ext && ['pdf', 'txt', 'md', 'docx', 'csv'].includes(ext)) {
    return ext as FileNodeConfig['fileType'];
  }

  return 'auto';
}

function FileNodeComponent({ id, data, selected }: NodeProps<Node<WorkflowNodeData>>) {
  const config = data.config as FileNodeConfig;
  const updateNodeConfig = useWorkflowStore((s) => s.updateNodeConfig);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isExtracting, setIsExtracting] = useState(false);
  const colors = NODE_COLORS.file;

  const extractText = useCallback(async (file: File) => {
    setIsExtracting(true);
    const fileType = detectFileType(file);

    updateNodeConfig(id, {
      fileName: file.name,
      fileType,
      fileSize: file.size,
      isExtracting: true,
      extractedText: '',
    });

    try {
      // For plain text files, read directly in browser
      if (['txt', 'md', 'csv'].includes(fileType) || file.type === 'text/plain' || file.type === 'text/markdown' || file.type === 'text/csv') {
        const text = await file.text();
        updateNodeConfig(id, {
          extractedText: text,
          isExtracting: false,
        });
        toast.success(`Extracted ${text.length} characters from ${file.name}`);
        setIsExtracting(false);
        return;
      }

      // For PDF/DOCX, upload to server and extract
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

      updateNodeConfig(id, {
        extractedText: result.text || '',
        fileUrl: result.fileUrl || '',
        isExtracting: false,
      });

      toast.success(`Extracted ${(result.text || '').length} characters from ${file.name}`);
    } catch (err) {
      console.error('[File Node] Extraction error:', err);
      updateNodeConfig(id, { isExtracting: false });
      toast.error(`Failed to extract text: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setIsExtracting(false);
    }
  }, [id, updateNodeConfig]);

  const handleFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) extractText(file);
    // Reset so same file can be re-selected
    if (fileInputRef.current) fileInputRef.current.value = '';
  }, [extractText]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    const file = e.dataTransfer.files[0];
    if (file) {
      const ext = file.name.split('.').pop()?.toLowerCase();
      const validExts = ['pdf', 'txt', 'md', 'csv', 'docx'];
      const validMimes = Object.keys(ACCEPTED_TYPES);

      if (validExts.includes(ext || '') || validMimes.includes(file.type)) {
        extractText(file);
      } else {
        toast.error(`Unsupported file type: ${ext || file.type}`);
      }
    }
  }, [extractText]);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  }, []);

  const clearFile = useCallback(() => {
    updateNodeConfig(id, {
      fileName: '',
      fileType: 'auto',
      fileUrl: '',
      fileDataUrl: undefined,
      fileSize: 0,
      extractedText: '',
      isExtracting: false,
    });
  }, [id, updateNodeConfig]);

  const hasFile = !!config.fileName;
  const textPreview = config.extractedText?.slice(0, 200) || '';

  return (
    <>
      {/* Target handle (left) */}
      <Handle
        type="target"
        position={Position.Left}
        id="target"
        className={HANDLE_CLASS}
        style={{ ...HANDLE_STYLE, ...getHandleColorStyle('any') }}
      />

      <div
        className={cn(
          'w-[280px] rounded-xl border shadow-none overflow-hidden bg-[#191919]/70',
          selected ? colors.borderSelected : colors.border,
        )}
      >
        {/* Header strip */}
        <div className={cn('h-1', colors.headerStrip)} />

        {/* Header */}
        <div className="flex items-center gap-2 px-3 py-2 border-b border-white/[0.08]">
          <FileUp className={cn('h-4 w-4', colors.icon)} />
          <span className="text-sm font-medium text-[#ccc] tracking-[-0.01em]">
            {data.customLabel || 'File'}
          </span>
          <span className={cn('ml-auto text-[10px] font-medium px-1.5 py-0.5 rounded', colors.badgeBg, colors.badgeText)}>
            INPUT
          </span>
        </div>

        {/* Body */}
        <div className="p-3">
          {!hasFile ? (
            /* Upload area */
            <div
              onDrop={handleDrop}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onClick={() => fileInputRef.current?.click()}
              className={cn(
                'border-2 rounded-lg p-4 text-center cursor-pointer transition-all',
                isDragging
                  ? 'border-stone-500 bg-white/[0.05]'
                  : 'border-white/[0.08] hover:border-white/[0.15] hover:bg-white/[0.03]',
              )}
            >
              <Upload className="h-6 w-6 mx-auto mb-2 text-[#666]" />
              <p className="text-xs text-[#888] font-medium tracking-[-0.01em]">
                Drop file or click to upload
              </p>
              <p className="text-[10px] text-[#666] mt-1 tracking-[-0.01em]">
                PDF, TXT, MD, DOCX, CSV
              </p>
            </div>
          ) : (
            /* File info */
            <div className="space-y-2">
              <div className="flex items-center gap-2 bg-[#222] rounded-lg p-2">
                <span className="text-lg">{FILE_TYPE_ICONS[config.fileType] || '📄'}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium text-[#ccc] truncate tracking-[-0.01em]">
                    {config.fileName}
                  </p>
                  <p className="text-[10px] text-[#666]">
                    {formatFileSize(config.fileSize)} · {config.fileType.toUpperCase()}
                  </p>
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    clearFile();
                  }}
                  className="p-1 text-[#666] hover:text-red-500 rounded transition-colors"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              {/* Extraction status */}
              {isExtracting || config.isExtracting ? (
                <div className="flex items-center gap-2 text-xs text-stone-600">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  <span>Extracting text...</span>
                </div>
              ) : config.extractedText ? (
                <div className="space-y-1">
                  <div className="flex items-center gap-1">
                    <FileType2 className="h-3 w-3 text-green-500" />
                    <span className="text-[10px] text-green-600 font-medium">
                      {config.extractedText.length.toLocaleString()} chars extracted
                    </span>
                  </div>
                  {textPreview && (
                    <p className="text-[10px] text-[#666] line-clamp-3 leading-relaxed border-l-2 border-white/[0.08] pl-2 tracking-[-0.01em]">
                      {textPreview}...
                    </p>
                  )}
                </div>
              ) : null}
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept={ACCEPT_STRING}
            onChange={handleFileSelect}
            className="hidden"
          />
        </div>

        {/* Data source indicator */}
        <div className="px-3 pb-2 flex items-center gap-1">
          <div className="w-1.5 h-1.5 rounded-full bg-green-400" />
          <span className="text-[9px] text-[#666]">Extracted text = Output</span>
        </div>
      </div>

      {/* Source handle (right) */}
      <Handle
        type="source"
        position={Position.Right}
        id="circle-handle"
        className={HANDLE_CLASS}
        style={{ ...HANDLE_STYLE, ...getHandleColorStyle('text') }}
      />
    </>
  );
}

export const FileNode = memo(FileNodeComponent);
