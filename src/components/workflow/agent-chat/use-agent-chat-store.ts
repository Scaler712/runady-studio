'use client';

import { create } from 'zustand';
import type {
  AgentChatAttachment,
  AgentChatMessage,
  AgentChatMode,
  AgentChatSession,
  AgentChatTask,
} from './types';
import { DEFAULT_AGENT_SLUG } from './agents';

const STORAGE_KEY = 'runady:agent-chat:v1';

/** Sentinel scope key used while a workflow has no DB id yet (route = /workflows/new). */
export const NEW_WORKFLOW_KEY = '__new__';

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function createSession(
  mode: AgentChatMode = 'agent',
  workflowId?: string,
): AgentChatSession {
  const now = Date.now();
  return {
    id: makeId('sess'),
    mode,
    agentSlug: DEFAULT_AGENT_SLUG,
    messages: [],
    tasks: [],
    createdAt: now,
    updatedAt: now,
    workflowId,
  };
}

// Persisted shape — note isOpen/isMinimized are intentionally NOT persisted
// to avoid SSR hydration mismatch. The panel always boots closed; users
// open it via the launcher pill or ⌘K.
//
// activeSessionByWorkflow maps workflow scope key → last-active session id
// in that workflow. Empty / missing key means "fall back to first matching
// session, or create a new one on demand."
interface PersistShape {
  position: { x: number; y: number };
  size: { width: number; height: number };
  sessions: AgentChatSession[];
  activeSessionByWorkflow: Record<string, string>;
}

function loadPersisted(): Partial<PersistShape> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Partial<PersistShape>;
    // Validate sessions shape — corrupt localStorage shouldn't crash boot
    if (parsed.sessions && !Array.isArray(parsed.sessions)) {
      delete parsed.sessions;
    }
    return parsed;
  } catch {
    return {};
  }
}

function persist(shape: PersistShape) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(shape));
  } catch {
    /* quota / private mode — ignore */
  }
}

interface AgentChatStore {
  isOpen: boolean;
  isMinimized: boolean;
  position: { x: number; y: number };
  size: { width: number; height: number };

  sessions: AgentChatSession[];
  activeSessionByWorkflow: Record<string, string>;
  /** Current workflow scope key — real workflow id, or NEW_WORKFLOW_KEY. */
  currentWorkflowKey: string;

  // UI controls
  open: () => void;
  close: () => void;
  toggle: () => void;
  toggleMinimize: () => void;
  setPosition: (pos: { x: number; y: number }) => void;
  setSize: (size: { width: number; height: number }) => void;

  /** Called by the editor page when the workflow id is known/changes. Migrates
   *  any unsaved-workflow sessions (workflowId === NEW_WORKFLOW_KEY) to the
   *  real id when the editor transitions from "new" → saved. */
  setCurrentWorkflowKey: (key: string) => void;

  // Sessions
  newSession: () => void;
  setActiveSession: (sessionId: string) => void;
  deleteSession: (sessionId: string) => void;

  // Mutations on the active session
  setMode: (mode: AgentChatMode) => void;
  setAgent: (slug: string) => void;
  appendMessage: (msg: Omit<AgentChatMessage, 'id' | 'createdAt'>) => string;
  /** Replace or append to a message's content (used for streaming). */
  updateMessageContent: (messageId: string, content: string) => void;
  appendTask: (task: Omit<AgentChatTask, 'id' | 'createdAt'>) => string;
  updateTask: (taskId: string, patch: Partial<AgentChatTask>) => void;
  clearActiveSession: () => void;

  /** Hand-off slot: another component (e.g. RouterPromptBar) parks its draft
   *  here so the panel pre-fills the composer the next time it opens. */
  pendingDraft: string;
  setPendingDraft: (text: string) => void;
  consumePendingDraft: () => string;

  getActiveSession: () => AgentChatSession;
}

const initialPersisted = loadPersisted();
const initialSessions: AgentChatSession[] =
  initialPersisted.sessions && initialPersisted.sessions.length > 0
    ? initialPersisted.sessions
    : [];
const initialActiveMap: Record<string, string> =
  initialPersisted.activeSessionByWorkflow ?? {};

export const useAgentChatStore = create<AgentChatStore>((set, get) => {
  const writeThrough = () => {
    const s = get();
    persist({
      position: s.position,
      size: s.size,
      sessions: s.sessions,
      activeSessionByWorkflow: s.activeSessionByWorkflow,
    });
  };

  /** Resolve (or create) the active session for the given scope key. */
  const ensureSessionForKey = (
    state: { sessions: AgentChatSession[]; activeSessionByWorkflow: Record<string, string> },
    key: string,
    seedMode: AgentChatMode = 'agent',
  ): { sessions: AgentChatSession[]; activeSessionByWorkflow: Record<string, string> } => {
    const mappedId = state.activeSessionByWorkflow[key];
    const mapped = mappedId ? state.sessions.find((s) => s.id === mappedId) : undefined;
    if (mapped && mapped.workflowId === key) return state;

    const scoped = state.sessions
      .filter((s) => s.workflowId === key)
      .sort((a, b) => b.updatedAt - a.updatedAt);
    if (scoped.length > 0) {
      return {
        sessions: state.sessions,
        activeSessionByWorkflow: { ...state.activeSessionByWorkflow, [key]: scoped[0].id },
      };
    }
    const fresh = createSession(seedMode, key);
    return {
      sessions: [fresh, ...state.sessions],
      activeSessionByWorkflow: { ...state.activeSessionByWorkflow, [key]: fresh.id },
    };
  };

  return {
    isOpen: false, // never persisted — avoid SSR hydration mismatch
    isMinimized: false,
    position: initialPersisted.position ?? { x: 24, y: 96 },
    size: initialPersisted.size ?? { width: 380, height: 560 },

    sessions: initialSessions,
    activeSessionByWorkflow: initialActiveMap,
    currentWorkflowKey: NEW_WORKFLOW_KEY,

    pendingDraft: '',
    setPendingDraft: (text) => set({ pendingDraft: text }),
    consumePendingDraft: () => {
      const text = get().pendingDraft;
      if (text) set({ pendingDraft: '' });
      return text;
    },

    open: () => {
      set({ isOpen: true, isMinimized: false });
      writeThrough();
    },
    close: () => {
      set({ isOpen: false });
      writeThrough();
    },
    toggle: () => {
      set((s) => ({ isOpen: !s.isOpen, isMinimized: false }));
      writeThrough();
    },
    toggleMinimize: () => {
      set((s) => ({ isMinimized: !s.isMinimized }));
      writeThrough();
    },
    setPosition: (pos) => {
      set({ position: pos });
      writeThrough();
    },
    setSize: (size) => {
      set({ size });
      writeThrough();
    },

    setCurrentWorkflowKey: (key) => {
      set((s) => {
        // Migration: editor went from "new" → real workflow id after first
        // save. Re-tag any NEW_WORKFLOW_KEY sessions to the real id so the
        // user's chat carries through.
        let sessions = s.sessions;
        let activeMap = s.activeSessionByWorkflow;
        if (
          s.currentWorkflowKey === NEW_WORKFLOW_KEY &&
          key !== NEW_WORKFLOW_KEY &&
          sessions.some((sess) => sess.workflowId === NEW_WORKFLOW_KEY)
        ) {
          sessions = sessions.map((sess) =>
            sess.workflowId === NEW_WORKFLOW_KEY ? { ...sess, workflowId: key } : sess,
          );
          const carry = activeMap[NEW_WORKFLOW_KEY];
          activeMap = { ...activeMap };
          delete activeMap[NEW_WORKFLOW_KEY];
          if (carry) activeMap[key] = carry;
        }
        const ensured = ensureSessionForKey({ sessions, activeSessionByWorkflow: activeMap }, key);
        return {
          sessions: ensured.sessions,
          activeSessionByWorkflow: ensured.activeSessionByWorkflow,
          currentWorkflowKey: key,
        };
      });
      writeThrough();
    },

    newSession: () => {
      const key = get().currentWorkflowKey;
      const seedMode = get().getActiveSession().mode;
      const sess = createSession(seedMode, key);
      set((s) => ({
        sessions: [sess, ...s.sessions],
        activeSessionByWorkflow: { ...s.activeSessionByWorkflow, [key]: sess.id },
      }));
      writeThrough();
    },
    setActiveSession: (sessionId) => {
      const target = get().sessions.find((s) => s.id === sessionId);
      if (!target) return;
      const key = get().currentWorkflowKey;
      // Only allow activating sessions that belong to the current workflow.
      if (target.workflowId !== key) return;
      set((s) => ({
        activeSessionByWorkflow: { ...s.activeSessionByWorkflow, [key]: sessionId },
      }));
      writeThrough();
    },
    deleteSession: (sessionId) => {
      set((s) => {
        const filtered = s.sessions.filter((x) => x.id !== sessionId);
        const activeMap = { ...s.activeSessionByWorkflow };
        for (const k of Object.keys(activeMap)) {
          if (activeMap[k] === sessionId) delete activeMap[k];
        }
        // Make sure the current workflow still has an active session.
        const ensured = ensureSessionForKey(
          { sessions: filtered, activeSessionByWorkflow: activeMap },
          s.currentWorkflowKey,
        );
        return {
          sessions: ensured.sessions,
          activeSessionByWorkflow: ensured.activeSessionByWorkflow,
        };
      });
      writeThrough();
    },

    setMode: (mode) => {
      set((s) => {
        const activeId = s.activeSessionByWorkflow[s.currentWorkflowKey];
        if (!activeId) return s;
        return {
          sessions: s.sessions.map((sess) =>
            sess.id === activeId ? { ...sess, mode, updatedAt: Date.now() } : sess,
          ),
        };
      });
      writeThrough();
    },
    setAgent: (slug) => {
      set((s) => {
        const activeId = s.activeSessionByWorkflow[s.currentWorkflowKey];
        if (!activeId) return s;
        return {
          sessions: s.sessions.map((sess) =>
            sess.id === activeId
              ? { ...sess, agentSlug: slug, updatedAt: Date.now() }
              : sess,
          ),
        };
      });
      writeThrough();
    },

    appendMessage: (msg) => {
      const id = makeId('msg');
      const message: AgentChatMessage = { ...msg, id, createdAt: Date.now() };
      set((s) => {
        const activeId = s.activeSessionByWorkflow[s.currentWorkflowKey];
        if (!activeId) return s;
        return {
          sessions: s.sessions.map((sess) =>
            sess.id === activeId
              ? { ...sess, messages: [...sess.messages, message], updatedAt: Date.now() }
              : sess,
          ),
        };
      });
      writeThrough();
      return id;
    },

    updateMessageContent: (messageId, content) => {
      set((s) => {
        const activeId = s.activeSessionByWorkflow[s.currentWorkflowKey];
        if (!activeId) return s;
        return {
          sessions: s.sessions.map((sess) =>
            sess.id === activeId
              ? {
                  ...sess,
                  messages: sess.messages.map((m) =>
                    m.id === messageId ? { ...m, content } : m,
                  ),
                  updatedAt: Date.now(),
                }
              : sess,
          ),
        };
      });
      writeThrough();
    },

    appendTask: (task) => {
      const id = makeId('task');
      const t: AgentChatTask = { ...task, id, createdAt: Date.now() };
      set((s) => {
        const activeId = s.activeSessionByWorkflow[s.currentWorkflowKey];
        if (!activeId) return s;
        return {
          sessions: s.sessions.map((sess) =>
            sess.id === activeId
              ? { ...sess, tasks: [...sess.tasks, t], updatedAt: Date.now() }
              : sess,
          ),
        };
      });
      writeThrough();
      return id;
    },

    updateTask: (taskId, patch) => {
      set((s) => {
        const activeId = s.activeSessionByWorkflow[s.currentWorkflowKey];
        if (!activeId) return s;
        return {
          sessions: s.sessions.map((sess) =>
            sess.id === activeId
              ? {
                  ...sess,
                  tasks: sess.tasks.map((t) => (t.id === taskId ? { ...t, ...patch } : t)),
                  updatedAt: Date.now(),
                }
              : sess,
          ),
        };
      });
      writeThrough();
    },

    clearActiveSession: () => {
      set((s) => {
        const activeId = s.activeSessionByWorkflow[s.currentWorkflowKey];
        if (!activeId) return s;
        return {
          sessions: s.sessions.map((sess) =>
            sess.id === activeId
              ? { ...sess, messages: [], tasks: [], updatedAt: Date.now() }
              : sess,
          ),
        };
      });
      writeThrough();
    },

    getActiveSession: () => {
      const s = get();
      const activeId = s.activeSessionByWorkflow[s.currentWorkflowKey];
      const found = activeId ? s.sessions.find((x) => x.id === activeId) : undefined;
      if (found) return found;
      // No session yet for this workflow — synthesize an ephemeral one so
      // callers don't crash. setCurrentWorkflowKey will materialize a real
      // one on next mount.
      return createSession('agent', s.currentWorkflowKey);
    },
  };
});

// Convenience helper for File → AgentChatAttachment
export async function fileToAttachment(file: File): Promise<AgentChatAttachment> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error ?? new Error('read failed'));
    reader.readAsDataURL(file);
  });
  return {
    id: `att-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    name: file.name,
    mimeType: file.type || 'application/octet-stream',
    dataUrl,
    size: file.size,
  };
}
