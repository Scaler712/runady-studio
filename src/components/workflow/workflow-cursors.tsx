'use client';

import { memo } from 'react';
import type { CursorPosition } from '@/lib/workflows/realtime';

interface WorkflowCursorsProps {
  cursors: CursorPosition[];
}

// Collaborator cursors. Rendered INSIDE React Flow's <ViewportPortal>, so each
// cursor is positioned in flow coordinates and React Flow applies the live
// pan/zoom transform automatically.
function CursorOverlayInner({ cursors }: WorkflowCursorsProps) {
  if (cursors.length === 0) return null;

  return (
    <>
      {cursors.map((cursor) => (
        <div
          key={cursor.userId}
          className="absolute top-0 left-0 pointer-events-none z-[100]"
          style={{
            transform: `translate(${cursor.x}px, ${cursor.y}px)`,
            transition: 'transform 80ms linear',
          }}
        >
          <svg width="16" height="20" viewBox="0 0 16 20" style={{ overflow: 'visible' }}>
            <path
              d="M0 0 L0 16 L4 12 L8 18 L10 16 L6 10 L12 10 Z"
              fill={cursor.color}
              stroke="white"
              strokeWidth="1.5"
            />
          </svg>
          <span
            className="absolute left-[14px] top-[10px] rounded px-1.5 py-0.5 text-[10px] font-medium text-white whitespace-nowrap"
            style={{ backgroundColor: cursor.color }}
          >
            {cursor.userName}
          </span>
        </div>
      ))}
    </>
  );
}

export const WorkflowCursors = memo(CursorOverlayInner);
