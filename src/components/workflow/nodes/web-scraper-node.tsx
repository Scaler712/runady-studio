'use client';

import { useCallback } from 'react';
import { type Node, type NodeProps } from '@xyflow/react';
import { Globe } from 'lucide-react';
import type { WorkflowNodeData, WebScraperNodeConfig } from '@/lib/workflows/types';
import { NODE_CATALOG } from '@/lib/workflows/constants';
import { useWorkflowStore } from '@/lib/workflows/store';
import { BaseNode } from './base-node';
import { NodeOutputBadges, InlineTranscript } from './node-expanded-content';
import { InlineInput } from './node-inline-editor';

function getDomainLabel(url: string): string {
  if (!url) return 'No URL set';
  try {
    return new URL(url).hostname.replace('www.', '');
  } catch {
    return 'Invalid URL';
  }
}

const INPUT_SLOTS = NODE_CATALOG.find((n) => n.type === 'web_scraper')?.inputSlots;

export function WebScraperNode({ id, data, selected }: NodeProps<Node<WorkflowNodeData>>) {
  const config = data.config as WebScraperNodeConfig;
  const updateNodeConfig = useWorkflowStore((s) => s.updateNodeConfig);
  const nodeStatus = useWorkflowStore((s) => s.execution?.nodeStates?.[id]?.status);
  const nodeOutput = useWorkflowStore((s) => s.execution?.nodeStates?.[id]?.output) as Record<string, unknown> | undefined;
  const executeSingleNode = useWorkflowStore((s) => s.executeSingleNode);
  const executeFromNode = useWorkflowStore((s) => s.executeFromNode);

  const isRunning = nodeStatus === 'running' || nodeStatus === 'polling';
  const extractedTitle = typeof nodeOutput?.title === 'string' ? nodeOutput.title : null;
  const extractedText = typeof nodeOutput?.transcript === 'string' ? nodeOutput.transcript : null;
  const wordCount = extractedText ? extractedText.split(/\s+/).length : null;

  const handleUrlChange = useCallback((url: string) => {
    updateNodeConfig(id, { url });
  }, [id, updateNodeConfig]);

  const inlineContent = (
    <div className="space-y-2.5">
      <InlineInput
        label="Web Page URL"
        value={config.url}
        onChange={handleUrlChange}
        placeholder="https://example.com/article..."
      />

      {/* Domain badge */}
      {config.url && (
        <div className="flex items-center gap-1.5 text-[11px] text-[#888]">
          <Globe className="h-3.5 w-3.5 text-cyan-500" />
          <span>{getDomainLabel(config.url)}</span>
        </div>
      )}

      {/* Title + word count from execution */}
      {extractedTitle ? (
        <div className="text-[11px] text-[#ccc] bg-[#222] rounded-lg px-2 py-1.5 border border-white/[0.08] space-y-0.5">
          <div>
            <span className="text-[10px] font-medium text-[#666] uppercase tracking-widest">Title: </span>
            <span className="truncate tracking-[-0.01em]">{extractedTitle}</span>
          </div>
          {wordCount && (
            <div className="text-[10px] text-[#666]">
              {wordCount.toLocaleString()} words extracted
            </div>
          )}
        </div>
      ) : config.url && !isRunning ? (
        <div className="text-[10px] text-[#666] italic tracking-[-0.01em]">Run node to extract page content</div>
      ) : null}

      {/* Inline transcript/output after execution */}
      <InlineTranscript nodeId={id} label="Page Content" />
    </div>
  );

  return (
    <BaseNode
      type="web_scraper"
      selected={!!selected}
      label={data.label}
      subtitle={config.url ? getDomainLabel(config.url) : 'No URL set'}
      icon={<Globe className="h-5 w-5" />}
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
