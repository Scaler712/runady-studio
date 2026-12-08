'use client';

import { useMemo, useCallback } from 'react';
import { MessageSquare, ImagePlus, Video, AudioLines, Layers } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { NodeInputSlot, NodeDataType, WorkflowNodeType } from '@/lib/workflows/types';
import { ConnectionPill } from './connection-pill';
import { useWorkflowStore } from '@/lib/workflows/store';
import { NODE_CATALOG } from '@/lib/workflows/constants';

// ---------------------------------------------------------------------------
// Type-specific icons for empty slot placeholders
// ---------------------------------------------------------------------------

const SLOT_TYPE_ICONS: Record<NodeDataType, React.FC<{ className?: string }>> = {
  text:  MessageSquare,
  image: ImagePlus,
  video: Video,
  audio: AudioLines,
  any:   Layers,
};

// ---------------------------------------------------------------------------
// SlotConnection — data for a single connected edge into a slot
// ---------------------------------------------------------------------------

export interface SlotConnection {
  edgeId: string;
  sourceNodeId: string;
  sourceNodeLabel: string;
  sourceNodeType: WorkflowNodeType;
  sourceOutputType: NodeDataType;
}

// ---------------------------------------------------------------------------
// InputSlotRow — one labeled slot with its connection pills or placeholder
// ---------------------------------------------------------------------------

interface InputSlotRowProps {
  slot: NodeInputSlot;
  connections: SlotConnection[];
  nodeId: string;
}

export function InputSlotRow({ slot, connections, nodeId }: InputSlotRowProps) {
  const onEdgesChange = useWorkflowStore((s) => s.onEdgesChange);

  const handleDisconnect = useCallback(
    (edgeId: string) => {
      onEdgesChange([{ type: 'remove', id: edgeId }]);
    },
    [onEdgesChange],
  );

  const primaryType = slot.accepts[0] || 'any';
  const isRequiredAndEmpty = !slot.optional && connections.length === 0;
  const hasConnections = connections.length > 0;
  const Icon = SLOT_TYPE_ICONS[primaryType] || Layers;

  // Build the hint text — use slot.hint if available, else generate
  const hintText = slot.hint || (
    slot.accepts.includes('any') ? 'Any node output' : `Connect ${primaryType} node`
  );

  // No header label — external handle labels in base-node handle that.
  // Only render the connection pills body.
  return (
    <div>
      {hasConnections ? (
        <div className="min-h-[24px] rounded-lg border border-white/[0.06] bg-white/[0.03] px-1.5 py-1 flex flex-wrap items-center gap-1">
          {connections.map((conn) => (
            <ConnectionPill
              key={conn.edgeId}
              edgeId={conn.edgeId}
              sourceNodeLabel={conn.sourceNodeLabel}
              sourceNodeType={conn.sourceNodeType}
              dataType={conn.sourceOutputType}
              onDisconnect={handleDisconnect}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}

// ---------------------------------------------------------------------------
// useSlotConnections — hook that computes connections per slot for a node
// ---------------------------------------------------------------------------

export function useSlotConnections(
  nodeId: string,
  slots: NodeInputSlot[] | undefined,
): Map<string, SlotConnection[]> {
  const edges = useWorkflowStore((s) => s.edges);
  const nodes = useWorkflowStore((s) => s.nodes);

  return useMemo(() => {
    const map = new Map<string, SlotConnection[]>();
    if (!slots || slots.length === 0) return map;

    // Initialize empty arrays for each slot
    for (const slot of slots) {
      map.set(slot.id, []);
    }

    // Find all edges targeting this node
    const incomingEdges = edges.filter((e) => e.target === nodeId);

    for (const edge of incomingEdges) {
      // Determine which slot this edge connects to
      let slotId = edge.targetHandle;

      // If no targetHandle (legacy edges), assign to first slot
      if (!slotId || !map.has(slotId)) {
        slotId = slots[0]?.id;
      }

      if (!slotId) continue;

      // Find source node info
      const sourceNode = nodes.find((n) => n.id === edge.source);
      if (!sourceNode) continue;

      const sourceData = sourceNode.data as { type: WorkflowNodeType; label: string; customLabel?: string };
      const sourceType = sourceData.type;

      // Look up output type from catalog
      const catalogEntry = NODE_CATALOG.find((c) => c.type === sourceType);
      const outputType: NodeDataType = catalogEntry?.outputType || 'any';

      const conn: SlotConnection = {
        edgeId: edge.id,
        sourceNodeId: edge.source,
        sourceNodeLabel: sourceData.customLabel || sourceData.label,
        sourceNodeType: sourceType,
        sourceOutputType: outputType,
      };

      const arr = map.get(slotId);
      if (arr) {
        arr.push(conn);
      }
    }

    return map;
  }, [nodeId, slots, edges, nodes]);
}
