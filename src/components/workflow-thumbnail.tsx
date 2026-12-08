'use client';

import type { WorkflowNodeType } from '@/lib/workflows/types';

interface NodeData {
  type: WorkflowNodeType;
  [key: string]: unknown;
}

interface WorkflowThumbnailProps {
  nodes: unknown;
  className?: string;
}

const NODE_COLORS: Record<string, string> = {
  // Control
  runner: '#64748b',
  chat: '#64748b',
  panel: '#64748b',
  // Input
  media: '#3b82f6',
  influencer: '#3b82f6',
  content_reference: '#3b82f6',
  text_note: '#3b82f6',
  file: '#3b82f6',
  // Generation
  llm: '#C15F3C',
  image_generation: '#22c55e',
  video_generation: '#C15F3C',
  audio_generation: '#ec4899',
  script_generator: '#f97316',
  smart_ads_generator: '#C15F3C',
  video_remake: '#C15F3C',
  influencer_swap: '#C15F3C',
  // Processing
  lipsync: '#f59e0b',
  face_swap: '#f59e0b',
  upscaler: '#f59e0b',
  video_clone: '#f59e0b',
  // Output
  export: '#10b981',
};

const MAX_VISIBLE = 6;

export function WorkflowThumbnail({ nodes, className = '' }: WorkflowThumbnailProps) {
  const nodeArray = Array.isArray(nodes) ? (nodes as NodeData[]) : [];

  if (nodeArray.length === 0) {
    return (
      <div className={`h-10 flex items-center gap-1.5 ${className}`}>
        <div className="w-2 h-2 rounded-full bg-[#D1D5DB]" />
        <div className="w-6 h-px bg-[#D1D5DB]" />
        <div className="w-2 h-2 rounded-full bg-[#D1D5DB]" />
      </div>
    );
  }

  // Filter out panel/text_note nodes for cleaner display
  const displayNodes = nodeArray
    .filter(n => n.type && n.type !== 'panel' && n.type !== 'text_note')
    .slice(0, MAX_VISIBLE);

  const remaining = Math.max(
    0,
    nodeArray.filter(n => n.type && n.type !== 'panel' && n.type !== 'text_note').length - MAX_VISIBLE
  );

  return (
    <div className={`h-10 flex items-center gap-1 ${className}`}>
      {displayNodes.map((node, i) => {
        const color = NODE_COLORS[node.type] || '#94a3b8';
        return (
          <div key={i} className="flex items-center gap-1">
            {i > 0 && <div className="w-3 h-px bg-[#D1D5DB]" />}
            <div
              className="w-3 h-3 rounded-full flex-shrink-0"
              style={{ backgroundColor: color }}
              title={node.type?.replace(/_/g, ' ')}
            />
          </div>
        );
      })}
      {remaining > 0 && (
        <>
          <div className="w-3 h-px bg-[#D1D5DB]" />
          <span className="text-[10px] text-[#9CA3AF] font-medium">+{remaining}</span>
        </>
      )}
    </div>
  );
}
