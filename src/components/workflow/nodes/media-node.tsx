'use client';

import { type Node, type NodeProps } from '@xyflow/react';
import { Upload, Play } from 'lucide-react';
import type { WorkflowNodeData, MediaNodeConfig, MediaItem } from '@/lib/workflows/types';
import { NODE_CATALOG } from '@/lib/workflows/constants';
import { useWorkflowStore } from '@/lib/workflows/store';
import { BaseNode } from './base-node';
import { NodeOutputBadges } from './node-expanded-content';

const MEDIA_INPUT_SLOTS = NODE_CATALOG.find((n) => n.type === 'media')?.inputSlots;

function getMediaSrc(item: MediaItem): string {
  return item.thumbnailUrl || item.dataUrl || item.url;
}

function MediaGrid({ items }: { items: MediaItem[] }) {
  if (items.length === 0) return null;

  // Single item — full-bleed card with negative margins
  if (items.length === 1) {
    const item = items[0];
    const src = getMediaSrc(item);
    return (
      <div className="-mx-3 -mb-2.5 -mt-2 overflow-hidden">
        {item.type === 'video' ? (
          <div className="relative">
            <video
              src={`${src}#t=0.5`}
              muted
              playsInline
              preload="metadata"
              className="w-full h-auto block"
            />
            <div className="absolute inset-0 flex items-center justify-center bg-black/10">
              <div className="w-10 h-10 rounded-full bg-black/60 shadow-lg flex items-center justify-center">
                <Play className="h-4 w-4 text-white ml-0.5 fill-current" />
              </div>
            </div>
          </div>
        ) : (
          <img src={src} alt={item.name} loading="lazy" className="w-full h-auto block" />
        )}
      </div>
    );
  }

  // Multiple items — 2-col grid, full-bleed
  return (
    <div className="-mx-3 -mb-2.5 -mt-2 grid grid-cols-2 gap-0.5 overflow-hidden">
      {items.map((item) => {
        const src = getMediaSrc(item);
        if (item.type === 'video') {
          return (
            <div key={item.id} className="relative aspect-square overflow-hidden">
              <video
                src={`${src}#t=0.5`}
                muted
                playsInline
                preload="metadata"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 flex items-center justify-center bg-black/10">
                <div className="w-6 h-6 rounded-full bg-black/60 shadow-lg flex items-center justify-center">
                  <Play className="h-3 w-3 text-white ml-0.5 fill-current" />
                </div>
              </div>
            </div>
          );
        }
        return (
          <div key={item.id} className="aspect-square overflow-hidden">
            <img src={src} alt={item.name} loading="lazy" className="w-full h-full object-cover" />
          </div>
        );
      })}
    </div>
  );
}

export function MediaNode({ id, data, selected }: NodeProps<Node<WorkflowNodeData>>) {
  const config = data.config as MediaNodeConfig;
  const executeSingleNode = useWorkflowStore((s) => s.executeSingleNode);
  const executeFromNode = useWorkflowStore((s) => s.executeFromNode);
  const items = config.mediaItems ?? [];
  const count = items.length;
  const selectionMode = config.selectionMode ?? 'sequential';
  const subtitle = count === 0
    ? 'No media'
    : `${count} item${count > 1 ? 's' : ''} · ${selectionMode.replace('_', ' ')}`;

  const mediaContent = count > 0 ? <MediaGrid items={items} /> : undefined;

  return (
    <BaseNode
      type="media"
      selected={!!selected}
      label={data.label}
      subtitle={subtitle}
      icon={<Upload className="h-5 w-5" />}
      hasTarget={true}
      hasSource={true}
      resizable={false}
      autoHeight
      inputSlots={MEDIA_INPUT_SLOTS}
      hideSlotLabels={count > 0}
      isConfigured={count > 0}
      nodeId={id}
      content={mediaContent}
      onPlay={() => executeSingleNode(id)}
      onRunDownstream={() => executeFromNode(id)}
      outputBadges={<NodeOutputBadges nodeId={id} />}
    />
  );
}
