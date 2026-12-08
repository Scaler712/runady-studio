'use client';

import { memo } from 'react';
import { Users } from 'lucide-react';
import type { CursorPosition } from '@/lib/workflows/realtime';

// Shows who else is in this workflow right now. Pure presence awareness —
// edits are last-write-wins (autosave), so the warning tells collaborators to
// coordinate rather than hard-locking anyone out.

function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

function PresenceBannerInner({ collaborators }: { collaborators: CursorPosition[] }) {
  if (collaborators.length === 0) return null;

  return (
    <div className="flex items-center gap-2 rounded-xl bg-[#1e1e1e]/95 border border-[#333] px-2.5 py-1.5 shadow-md backdrop-blur-sm">
      <div className="flex -space-x-1.5">
        {collaborators.slice(0, 4).map((c) => (
          <span
            key={c.userId}
            title={c.userName}
            className="w-6 h-6 rounded-full flex items-center justify-center text-[9px] font-semibold text-white ring-2 ring-[#1e1e1e]"
            style={{ backgroundColor: c.color }}
          >
            {initials(c.userName)}
          </span>
        ))}
        {collaborators.length > 4 && (
          <span className="w-6 h-6 rounded-full flex items-center justify-center text-[9px] font-semibold text-[#ccc] bg-[#333] ring-2 ring-[#1e1e1e]">
            +{collaborators.length - 4}
          </span>
        )}
      </div>
      <div className="flex items-center gap-1 text-[11px] text-[#aaa]">
        <Users className="h-3 w-3" />
        <span>
          {collaborators.length === 1
            ? `${collaborators[0].userName} is also here`
            : `${collaborators.length} others editing`}
        </span>
      </div>
    </div>
  );
}

export const WorkflowPresenceBanner = memo(PresenceBannerInner);
