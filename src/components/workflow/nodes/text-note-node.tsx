'use client';

import { useState, useCallback } from 'react';
import { type Node, type NodeProps, NodeResizer, Handle, Position } from '@xyflow/react';
import { cn } from '@/lib/utils';
import { useWorkflowStore } from '@/lib/workflows/store';
import type { WorkflowNodeData, TextNoteNodeConfig } from '@/lib/workflows/types';
import { HANDLE_CLASS, HANDLE_STYLE } from './handle-styles';

export function TextNoteNode({ id, data, selected }: NodeProps<Node<WorkflowNodeData>>) {
  const config = data.config as TextNoteNodeConfig;
  const updateNodeConfig = useWorkflowStore((s) => s.updateNodeConfig);
  const [localContent, setLocalContent] = useState(config.content);

  const handleBlur = useCallback(() => {
    if (localContent !== config.content) {
      updateNodeConfig(id, { content: localContent });
    }
  }, [id, localContent, config.content, updateNodeConfig]);

  // Sync local state when config changes externally
  if (config.content !== localContent && document.activeElement?.tagName !== 'TEXTAREA') {
    setLocalContent(config.content);
  }

  return (
    <>
      <NodeResizer
        isVisible={!!selected}
        minWidth={300}
        minHeight={200}
        lineClassName="!border-[#444]"
        handleClassName="!w-2.5 !h-2.5 !bg-[#888] !border-2 !border-[#0f0f0f] !rounded-full"
      />

      {/* Target handle (left) */}
      <Handle
        type="target"
        position={Position.Left}
        id="target"
        className={HANDLE_CLASS}
        style={HANDLE_STYLE}
      />

      <div
        className={cn(
          'h-full rounded-2xl border flex flex-col overflow-hidden bg-[#1e1e1e]',
          selected
            ? 'border-[#C15F3C] shadow-none'
            : 'border-white/[0.12] shadow-none hover:border-white/[0.2]',
        )}
        style={{ width: '420px', minHeight: '320px' }}
      >
        {/* Header — "Text" label in blue */}
        <div className="px-3.5 py-2.5">
          <span className="text-[12px] font-semibold text-blue-400 tracking-[0.04em]">
            Text
          </span>
        </div>

        {/* Large textarea area — the main content */}
        <div className="flex-1 mx-3 mb-3 rounded-xl bg-[#2a2a2a]/60 border border-white/[0.06] overflow-hidden">
          <textarea
            value={localContent}
            onChange={(e) => setLocalContent(e.target.value)}
            onBlur={handleBlur}
            placeholder="Type or paste text..."
            className="nodrag nowheel nopan w-full h-full p-3 bg-transparent border-none resize-none outline-none text-sm text-[#ccc] placeholder:text-[#555] leading-relaxed"
            style={{ minHeight: '240px' }}
            onWheel={(e) => e.stopPropagation()}
            onPointerDownCapture={(e) => e.stopPropagation()}
          />
        </div>
      </div>

      {/* Source handle (right) — output circle with + icon style */}
      <Handle
        type="source"
        position={Position.Right}
        id="circle-handle"
        className={HANDLE_CLASS}
        style={HANDLE_STYLE}
      />
    </>
  );
}
