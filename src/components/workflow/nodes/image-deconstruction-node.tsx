'use client';

import { useCallback, useRef, useState, ChangeEvent } from 'react';
import { type Node, type NodeProps } from '@xyflow/react';
import { ScanSearch, Upload, X, Copy, Loader2, FileText, Braces } from 'lucide-react';
import type { WorkflowNodeData, ImageDeconstructionNodeConfig } from '@/lib/workflows/types';
import { NODE_CATALOG } from '@/lib/workflows/constants';
import { useWorkflowStore } from '@/lib/workflows/store';
import { BaseNode } from './base-node';
import { NodeOutputBadges } from './node-expanded-content';
import { ModelChip } from './model-chip';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

const INPUT_SLOTS = NODE_CATALOG.find((n) => n.type === 'image_deconstruction')?.inputSlots;

const PROVIDER_OPTIONS = [
  { value: 'gemini', label: 'Gemini 2.5 Pro' },
  { value: 'openai', label: 'GPT-4o' },
  { value: 'anthropic', label: 'Claude Opus 4.6' },
];

export function ImageDeconstructionNode({ id, data, selected }: NodeProps<Node<WorkflowNodeData>>) {
  const config = data.config as ImageDeconstructionNodeConfig;
  const updateNodeConfig = useWorkflowStore((s) => s.updateNodeConfig);
  const executeSingleNode = useWorkflowStore((s) => s.executeSingleNode);
  const executeFromNode = useWorkflowStore((s) => s.executeFromNode);

  const nodeState = useWorkflowStore((s) => s.execution?.nodeStates?.[id]);
  const status = nodeState?.status;
  const isRunning = status === 'running' || status === 'polling';
  const output = nodeState?.output as { text?: string } | undefined;
  const hasOutput = status === 'completed' && !!output?.text;

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  const providerLabel =
    PROVIDER_OPTIONS.find((p) => p.value === config.provider)?.label || 'Gemini 2.5 Pro';

  // ─── File upload handling ────────────────────────────────────────────────
  const handleFile = useCallback(
    (file: File) => {
      if (!file.type.startsWith('image/')) {
        toast.error('Only image files are supported');
        return;
      }
      if (file.size > 8 * 1024 * 1024) {
        toast.error('Image too large (max 8 MB)');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        updateNodeConfig(id, {
          imageDataUrl: reader.result as string,
          imageFileName: file.name,
          imageFromInput: false,
        });
      };
      reader.readAsDataURL(file);
    },
    [id, updateNodeConfig],
  );

  const onFilePick = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) handleFile(file);
      // Reset input so picking the same file twice still fires change
      if (fileInputRef.current) fileInputRef.current.value = '';
    },
    [handleFile],
  );

  const clearImage = useCallback(() => {
    updateNodeConfig(id, {
      imageDataUrl: undefined,
      imageFileName: undefined,
      imageUrl: undefined,
    });
  }, [id, updateNodeConfig]);

  // ─── Thumbnail shown in the node body ────────────────────────────────────
  const thumbnailSrc = config.imageDataUrl || config.imageUrl;

  // ─── Content ─────────────────────────────────────────────────────────────
  const content = (
    <div className="space-y-2.5">
      {/* Image preview or upload zone */}
      {thumbnailSrc ? (
        <div className="relative rounded-lg overflow-hidden border border-white/[0.08] bg-[#151517]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={thumbnailSrc}
            alt={config.imageFileName || 'Source image'}
            className="w-full h-auto max-h-[200px] object-contain"
          />
          <button
            onClick={(e) => {
              e.stopPropagation();
              clearImage();
            }}
            onPointerDownCapture={(e) => e.stopPropagation()}
            className="nodrag absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/70 hover:bg-black/90 flex items-center justify-center text-white transition-colors"
            title="Remove image"
          >
            <X className="h-3.5 w-3.5" />
          </button>
          {config.imageFileName && (
            <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent px-2 py-1.5">
              <p className="text-[10px] text-white/80 truncate">{config.imageFileName}</p>
            </div>
          )}
        </div>
      ) : config.imageFromInput ? (
        <div className="flex items-center gap-1.5 px-2.5 py-2 bg-[#C15F3C]/10 border border-[#C15F3C]/20 rounded-xl text-[11px] text-[#C15F3C]">
          <svg className="h-3 w-3 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M5 12h14M12 5l7 7-7 7" />
          </svg>
          <span>Using image from connected input</span>
        </div>
      ) : (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            fileInputRef.current?.click();
          }}
          onPointerDownCapture={(e) => e.stopPropagation()}
          onDragOver={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setIsDragOver(true);
          }}
          onDragLeave={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setIsDragOver(false);
          }}
          onDrop={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setIsDragOver(false);
            const file = e.dataTransfer.files?.[0];
            if (file) handleFile(file);
          }}
          className={cn(
            'nodrag w-full rounded-lg border-2 border-dashed transition-all px-3 py-5 flex flex-col items-center justify-center gap-1.5 cursor-pointer',
            isDragOver
              ? 'border-[#C15F3C] bg-[#C15F3C]/10'
              : 'border-white/[0.1] bg-[#151517] hover:border-white/[0.2] hover:bg-[#1a1a1c]',
          )}
        >
          <Upload className="h-5 w-5 text-[#666]" />
          <p className="text-[11px] text-[#888] text-center leading-tight">
            Drop image or click to upload
          </p>
          <p className="text-[9px] text-[#555]">PNG, JPG, WebP · max 8 MB</p>
        </button>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={onFilePick}
        className="hidden"
      />

      {/* Format toggle — Prose vs JSON */}
      <div className="flex items-center gap-1 bg-[#151517] border border-white/[0.08] rounded-lg p-0.5 nodrag" onPointerDownCapture={(e) => e.stopPropagation()}>
        <button
          onClick={(e) => { e.stopPropagation(); updateNodeConfig(id, { format: 'prose' }); }}
          className={cn(
            'flex-1 flex items-center justify-center gap-1 text-[10px] font-medium py-1.5 rounded-md transition-colors',
            config.format === 'prose'
              ? 'bg-[#2a2a2e] text-[#e0e0e0]'
              : 'text-[#666] hover:text-[#aaa]',
          )}
        >
          <FileText className="h-3 w-3" />
          Prose
        </button>
        <button
          onClick={(e) => { e.stopPropagation(); updateNodeConfig(id, { format: 'json' }); }}
          className={cn(
            'flex-1 flex items-center justify-center gap-1 text-[10px] font-medium py-1.5 rounded-md transition-colors',
            config.format === 'json'
              ? 'bg-[#2a2a2e] text-[#e0e0e0]'
              : 'text-[#666] hover:text-[#aaa]',
          )}
        >
          <Braces className="h-3 w-3" />
          JSON
        </button>
      </div>

      {/* "Use connected input" toggle */}
      <label
        className="flex items-center gap-2 text-[11px] text-[#888] cursor-pointer select-none nodrag"
        onPointerDownCapture={(e) => e.stopPropagation()}
      >
        <input
          type="checkbox"
          checked={!!config.imageFromInput}
          onChange={(e) => updateNodeConfig(id, { imageFromInput: e.target.checked })}
          className="h-3 w-3 rounded border-white/[0.15] bg-[#151517] accent-[#C15F3C]"
        />
        <span>Use image from connected input instead of upload</span>
      </label>

      {/* Output preview */}
      {isRunning && (
        <div className="rounded-lg bg-[#151517] border border-white/[0.08] p-3 flex items-center gap-2 text-[11px] text-[#888]">
          <Loader2 className="h-3.5 w-3.5 animate-spin text-[#C15F3C]" />
          <span>Analyzing image with {providerLabel}…</span>
        </div>
      )}

      {hasOutput && (
        <div className="rounded-lg bg-[#151517] border border-white/[0.08] overflow-hidden">
          <div className="flex items-center justify-between px-2.5 py-1.5 border-b border-white/[0.06]">
            <span className="text-[10px] font-medium text-[#666] uppercase tracking-wide">
              {config.format === 'json' ? 'Reconstruction JSON' : 'Reconstruction Prompt'}
            </span>
            <button
              onClick={(e) => {
                e.stopPropagation();
                navigator.clipboard.writeText(output!.text || '');
                toast.success('Copied to clipboard');
              }}
              onPointerDownCapture={(e) => e.stopPropagation()}
              className="nodrag text-[#666] hover:text-[#ccc] transition-colors"
              title="Copy"
            >
              <Copy className="h-3 w-3" />
            </button>
          </div>
          <div
            className="nodrag nowheel nopan max-h-[220px] overflow-y-auto px-2.5 py-2 text-[11px] leading-[1.55] text-[#ccc] whitespace-pre-wrap break-words font-mono"
            onPointerDownCapture={(e) => e.stopPropagation()}
            onWheel={(e) => e.stopPropagation()}
          >
            {output!.text}
          </div>
        </div>
      )}
    </div>
  );

  return (
    <BaseNode
      type="image_deconstruction"
      selected={!!selected}
      label={data.label}
      subtitle={config.format === 'json' ? 'JSON' : 'Prose'}
      icon={<ScanSearch className="h-5 w-5" />}
      hasTarget
      hasSource
      isConfigured={config.imageFromInput || !!config.imageDataUrl || !!config.imageUrl}
      nodeId={id}
      inputSlots={INPUT_SLOTS}
      content={content}
      defaultWidth={420}
      resizable={false}
      autoHeight
      onPlay={() => executeSingleNode(id)}
      onRunDownstream={() => executeFromNode(id)}
      isRunning={isRunning}
      outputBadges={<NodeOutputBadges nodeId={id} />}
      modelSelector={
        <ModelChip
          value={config.provider}
          onChange={(v) => updateNodeConfig(id, { provider: v as 'gemini' | 'openai' | 'anthropic' })}
          options={PROVIDER_OPTIONS}
          displayLabel={providerLabel}
        />
      }
    />
  );
}
