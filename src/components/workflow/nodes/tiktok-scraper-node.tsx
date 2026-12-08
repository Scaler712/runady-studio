'use client';

import { useCallback } from 'react';
import { type Node, type NodeProps } from '@xyflow/react';
import { Music } from 'lucide-react';
import type { WorkflowNodeData, TikTokScraperNodeConfig } from '@/lib/workflows/types';
import { NODE_CATALOG } from '@/lib/workflows/constants';
import { useWorkflowStore } from '@/lib/workflows/store';
import { BaseNode } from './base-node';
import { NodeOutputBadges, InlineTranscript } from './node-expanded-content';
import { InlineInput } from './node-inline-editor';

const INPUT_SLOTS = NODE_CATALOG.find((n) => n.type === 'tiktok_scraper')?.inputSlots;

export function TikTokScraperNode({ id, data, selected }: NodeProps<Node<WorkflowNodeData>>) {
  const config = data.config as TikTokScraperNodeConfig;
  const updateNodeConfig = useWorkflowStore((s) => s.updateNodeConfig);
  const nodeStatus = useWorkflowStore((s) => s.execution?.nodeStates?.[id]?.status);
  const nodeOutput = useWorkflowStore((s) => s.execution?.nodeStates?.[id]?.output) as Record<string, unknown> | undefined;
  const executeSingleNode = useWorkflowStore((s) => s.executeSingleNode);
  const executeFromNode = useWorkflowStore((s) => s.executeFromNode);

  const isRunning = nodeStatus === 'running' || nodeStatus === 'polling';
  const extractedTitle = typeof nodeOutput?.title === 'string' ? nodeOutput.title : null;

  const handleUrlChange = useCallback((url: string) => {
    updateNodeConfig(id, { url });
  }, [id, updateNodeConfig]);

  const inlineContent = (
    <div className="space-y-2.5">
      <InlineInput
        label="TikTok URL"
        value={config.url}
        onChange={handleUrlChange}
        placeholder="https://tiktok.com/@user/video/..."
      />

      {/* Platform badge */}
      {config.url && (
        <div className="flex items-center gap-1.5 text-[11px] text-[#888]">
          <Music className="h-3.5 w-3.5 text-[#ccc]" />
          <span>TikTok Video</span>
        </div>
      )}

      {/* Title preview from execution */}
      {extractedTitle ? (
        <div className="text-[11px] text-[#ccc] bg-[#222] rounded-lg px-2 py-1.5 border border-white/[0.08]">
          <span className="text-[10px] font-medium text-[#666] uppercase tracking-widest">Title: </span>
          <span className="truncate tracking-[-0.01em]">{extractedTitle}</span>
        </div>
      ) : config.url && !isRunning ? (
        <div className="text-[10px] text-[#666] italic tracking-[-0.01em]">Run node to extract transcript</div>
      ) : null}

      {/* Inline transcript/output after execution */}
      <InlineTranscript nodeId={id} label="Transcript" />
    </div>
  );

  return (
    <BaseNode
      type="tiktok_scraper"
      selected={!!selected}
      label={data.label}
      subtitle={config.url ? 'TikTok Video' : 'No URL set'}
      icon={<Music className="h-5 w-5" />}
      hasTarget={true}
      hasSource={true}
      inputSlots={INPUT_SLOTS}
      isConfigured={!!config.url}
      nodeId={id}
      content={inlineContent}
      onPlay={() => executeSingleNode(id)}
      onRunDownstream={() => executeFromNode(id)}
      isRunning={isRunning}
      outputBadges={<NodeOutputBadges nodeId={id} />}
    />
  );
}
