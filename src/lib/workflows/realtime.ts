import { getSupabaseClient } from '@/lib/supabase/client';
import type { RealtimeChannel } from '@supabase/supabase-js';

// ---------------------------------------------------------------------------
// Workflow Realtime Collaboration
// ---------------------------------------------------------------------------

export interface CursorPosition {
  x: number;
  y: number;
  userId: string;
  userName: string;
  color: string;
  selectedNodeId?: string | null;
  /** ISO timestamp the user joined — used to pick the "primary editor". */
  onlineAt?: string;
}

export interface WorkflowChange {
  type: 'node_add' | 'node_remove' | 'node_update' | 'edge_add' | 'edge_remove' | 'config_update';
  payload: Record<string, unknown>;
  userId: string;
  timestamp: number;
}

// Distinct colors for collaborator cursors
const CURSOR_COLORS = [
  '#3B82F6', // blue
  '#EF4444', // red
  '#10B981', // green
  '#F59E0B', // amber
  '#8B5CF6', // violet
  '#EC4899', // pink
  '#06B6D4', // cyan
  '#F97316', // orange
];

let activeChannel: RealtimeChannel | null = null;
let currentWorkflowId: string | null = null;
// Identity tracked on the channel — merged into every cursor update so moving
// the mouse never drops the user's name/color (channel.track replaces state).
let presenceBase:
  | { userId: string; userName: string; color: string; online_at: string }
  | null = null;

/** Assign a consistent color based on user ID */
function getUserColor(userId: string): string {
  let hash = 0;
  for (let i = 0; i < userId.length; i++) {
    hash = ((hash << 5) - hash + userId.charCodeAt(i)) | 0;
  }
  return CURSOR_COLORS[Math.abs(hash) % CURSOR_COLORS.length];
}

/** Join a workflow's realtime channel for collaboration */
export function joinWorkflowChannel(
  workflowId: string,
  userId: string,
  userName: string,
  callbacks: {
    onPresenceSync?: (cursors: CursorPosition[]) => void;
    onChange?: (change: WorkflowChange) => void;
  },
): RealtimeChannel {
  // Leave existing channel if any
  if (activeChannel) {
    leaveWorkflowChannel();
  }

  const supabase = getSupabaseClient();
  currentWorkflowId = workflowId;

  const channel = supabase.channel(`workflow:${workflowId}`, {
    config: {
      presence: { key: userId },
      broadcast: { self: false },
    },
  });

  // Presence tracking
  channel.on('presence', { event: 'sync' }, () => {
    const state = channel.presenceState();
    const cursors: CursorPosition[] = [];

    for (const [uid, presences] of Object.entries(state)) {
      if (uid === userId) continue; // Skip self
      const latest = (presences as unknown[])[0] as Record<string, unknown>;
      if (latest) {
        cursors.push({
          x: (latest.x as number) || 0,
          y: (latest.y as number) || 0,
          userId: uid,
          userName: (latest.userName as string) || 'Unknown',
          color: getUserColor(uid),
          selectedNodeId: (latest.selectedNodeId as string) || null,
          onlineAt: (latest.online_at as string) || undefined,
        });
      }
    }

    callbacks.onPresenceSync?.(cursors);
  });

  // Broadcast: workflow changes from other users
  channel.on('broadcast', { event: 'workflow_change' }, ({ payload }: { payload: unknown }) => {
    if (payload && (payload as WorkflowChange).userId !== userId) {
      callbacks.onChange?.(payload as WorkflowChange);
    }
  });

  presenceBase = {
    userId,
    userName,
    color: getUserColor(userId),
    online_at: new Date().toISOString(),
  };

  // Subscribe
  channel.subscribe(async (status: string) => {
    if (status === 'SUBSCRIBED' && presenceBase) {
      await channel.track({ ...presenceBase, x: 0, y: 0, selectedNodeId: null });
    }
  });

  activeChannel = channel;
  return channel;
}

/** Broadcast a workflow change to other collaborators */
export function broadcastChange(change: Omit<WorkflowChange, 'timestamp'>): void {
  if (!activeChannel) return;
  activeChannel.send({
    type: 'broadcast',
    event: 'workflow_change',
    payload: { ...change, timestamp: Date.now() },
  });
}

/** Update cursor position (throttle externally) */
export function updatePresenceCursor(
  x: number,
  y: number,
  selectedNodeId?: string | null,
): void {
  if (!activeChannel || !presenceBase) return;
  // Merge identity so the name/color survive every position update.
  activeChannel.track({ ...presenceBase, x, y, selectedNodeId });
}

/** Leave the current workflow channel and cleanup */
export function leaveWorkflowChannel(): void {
  if (activeChannel) {
    activeChannel.unsubscribe();
    const supabase = getSupabaseClient();
    supabase.removeChannel(activeChannel);
    activeChannel = null;
    currentWorkflowId = null;
    presenceBase = null;
  }
}

/** Check if we're currently connected to a workflow channel */
export function isChannelActive(): boolean {
  return activeChannel !== null;
}

/** Get the currently connected workflow ID */
export function getActiveWorkflowId(): string | null {
  return currentWorkflowId;
}
