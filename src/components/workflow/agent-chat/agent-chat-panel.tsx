'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  Sparkles,
  ImageUp,
  Send,
  Plus,
  History,
  Minus,
  X as XIcon,
  Loader2,
  ChevronDown,
  CheckCircle2,
  Circle,
  AlertTriangle,
  Trash2,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import {
  fileToAttachment,
  useAgentChatStore,
} from './use-agent-chat-store';
import { AGENT_REGISTRY } from './agents';
import type { AgentChatAttachment } from './types';
import { runAgentTurn } from './agent-runtime';
import { buildCanvasSnapshot } from './canvas-snapshot';
import { getSuggestions } from './suggestions';
import { AgentMarkdown } from './agent-markdown';

const MIN_W = 340;
const MIN_H = 420;
const MAX_W = 720;
const MAX_H = 900;

export function AgentChatPanel() {
  const isOpen = useAgentChatStore((s) => s.isOpen);
  const isMinimized = useAgentChatStore((s) => s.isMinimized);
  const position = useAgentChatStore((s) => s.position);
  const size = useAgentChatStore((s) => s.size);
  const setPosition = useAgentChatStore((s) => s.setPosition);
  const setSize = useAgentChatStore((s) => s.setSize);
  const close = useAgentChatStore((s) => s.close);
  const toggleMinimize = useAgentChatStore((s) => s.toggleMinimize);
  const sessions = useAgentChatStore((s) => s.sessions);
  const currentWorkflowKey = useAgentChatStore((s) => s.currentWorkflowKey);
  const activeSessionByWorkflow = useAgentChatStore((s) => s.activeSessionByWorkflow);
  const activeSessionId = activeSessionByWorkflow[currentWorkflowKey] ?? '';
  const setActiveSession = useAgentChatStore((s) => s.setActiveSession);
  const newSession = useAgentChatStore((s) => s.newSession);
  const deleteSession = useAgentChatStore((s) => s.deleteSession);
  const setMode = useAgentChatStore((s) => s.setMode);
  const setAgent = useAgentChatStore((s) => s.setAgent);
  const appendMessage = useAgentChatStore((s) => s.appendMessage);
  const updateMessageContent = useAgentChatStore((s) => s.updateMessageContent);
  const appendTask = useAgentChatStore((s) => s.appendTask);
  const updateTask = useAgentChatStore((s) => s.updateTask);
  const clearActiveSession = useAgentChatStore((s) => s.clearActiveSession);
  const consumePendingDraft = useAgentChatStore((s) => s.consumePendingDraft);

  // Only sessions belonging to the current workflow are visible.
  const workflowSessions = useMemo(
    () => sessions.filter((s) => s.workflowId === currentWorkflowKey),
    [sessions, currentWorkflowKey],
  );
  const session = useMemo(
    () => workflowSessions.find((s) => s.id === activeSessionId) ?? workflowSessions[0],
    [workflowSessions, activeSessionId],
  );

  // Sort sessions newest-first for the history flyout (don't mutate the store array)
  const sortedSessions = useMemo(
    () => [...workflowSessions].sort((a, b) => b.updatedAt - a.updatedAt),
    [workflowSessions],
  );

  const [draft, setDraft] = useState('');
  const [attachments, setAttachments] = useState<AgentChatAttachment[]>([]);
  const [busy, setBusy] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [agentMenuOpen, setAgentMenuOpen] = useState(false);

  // Plan-approval gate: holds the pending plan + a resolver the buttons call.
  const [pendingApproval, setPendingApproval] = useState<{
    reasoning: string;
    nodeCount: number;
    estimatedCostUsd?: number;
    estimatedDurationSec?: number;
    warnings: string[];
  } | null>(null);
  const approvalResolveRef = useRef<((d: 'approve' | 'reject') => void) | null>(null);

  const resolveApproval = useCallback((decision: 'approve' | 'reject') => {
    approvalResolveRef.current?.(decision);
    approvalResolveRef.current = null;
    setPendingApproval(null);
  }, []);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auto-resize textarea
  useEffect(() => {
    if (!textareaRef.current) return;
    textareaRef.current.style.height = 'auto';
    textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 140)}px`;
  }, [draft]);

  // Clamp persisted position to current viewport on open — prevents the panel
  // from rendering off-screen if the user resized the window between sessions.
  useEffect(() => {
    if (!isOpen) return;
    if (typeof window === 'undefined') return;
    const maxX = window.innerWidth - 80;
    const maxY = window.innerHeight - 60;
    const clampedX = Math.max(0, Math.min(maxX, position.x));
    const clampedY = Math.max(0, Math.min(maxY, position.y));
    if (clampedX !== position.x || clampedY !== position.y) {
      setPosition({ x: clampedX, y: clampedY });
    }
    // Only run on open — drag handler clamps live
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  // Auto-scroll on new messages
  useEffect(() => {
    if (!isOpen || isMinimized) return;
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [session?.messages.length, isOpen, isMinimized]);

  // Hand-off: pre-fill the composer with any draft another component (e.g.
  // RouterPromptBar) parked in the store before opening us. Don't clobber
  // text the user has already started typing here.
  useEffect(() => {
    if (!isOpen) return;
    const handed = consumePendingDraft();
    if (!handed) return;
    setDraft((current) => (current.trim() ? current : handed));
    // Focus the textarea so they can hit ⌘↵ immediately
    requestAnimationFrame(() => textareaRef.current?.focus());
  }, [isOpen, consumePendingDraft]);

  // Drag-to-move via header pointer events
  const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(
    null,
  );
  const onHeaderPointerDown = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      // Only respond to primary mouse / touch
      if (e.button !== 0) return;
      const target = e.target as HTMLElement;
      // Skip drag if user clicked an interactive control inside the header
      if (target.closest('button, [role="menuitem"]')) return;
      e.preventDefault();
      (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
      dragRef.current = {
        startX: e.clientX,
        startY: e.clientY,
        origX: position.x,
        origY: position.y,
      };
    },
    [position.x, position.y],
  );
  const onHeaderPointerMove = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      if (!dragRef.current) return;
      const dx = e.clientX - dragRef.current.startX;
      const dy = e.clientY - dragRef.current.startY;
      const next = { x: dragRef.current.origX + dx, y: dragRef.current.origY + dy };
      // Clamp to viewport — leave 24px reachable
      const maxX = (typeof window !== 'undefined' ? window.innerWidth : 2000) - 80;
      const maxY = (typeof window !== 'undefined' ? window.innerHeight : 2000) - 60;
      next.x = Math.max(0, Math.min(maxX, next.x));
      next.y = Math.max(0, Math.min(maxY, next.y));
      setPosition(next);
    },
    [setPosition],
  );
  const onHeaderPointerUp = useCallback((e: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    (e.currentTarget as HTMLDivElement).releasePointerCapture(e.pointerId);
    dragRef.current = null;
  }, []);

  // Resize handle (bottom-right corner)
  const resizeRef = useRef<{ startX: number; startY: number; origW: number; origH: number } | null>(
    null,
  );
  const onResizePointerDown = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      if (e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
      resizeRef.current = {
        startX: e.clientX,
        startY: e.clientY,
        origW: size.width,
        origH: size.height,
      };
    },
    [size.width, size.height],
  );
  const onResizePointerMove = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      if (!resizeRef.current) return;
      const dw = e.clientX - resizeRef.current.startX;
      const dh = e.clientY - resizeRef.current.startY;
      const width = Math.max(MIN_W, Math.min(MAX_W, resizeRef.current.origW + dw));
      const height = Math.max(MIN_H, Math.min(MAX_H, resizeRef.current.origH + dh));
      setSize({ width, height });
    },
    [setSize],
  );
  const onResizePointerUp = useCallback((e: ReactPointerEvent<HTMLDivElement>) => {
    if (!resizeRef.current) return;
    (e.currentTarget as HTMLDivElement).releasePointerCapture(e.pointerId);
    resizeRef.current = null;
  }, []);

  // Attach
  const handleFiles = useCallback(async (files: FileList | File[]) => {
    const list = Array.from(files);
    const accepted: AgentChatAttachment[] = [];
    for (const f of list) {
      if (f.size > 8 * 1024 * 1024) {
        toast.error(`${f.name} is over 8 MB`);
        continue;
      }
      try {
        accepted.push(await fileToAttachment(f));
      } catch {
        toast.error(`Failed to attach ${f.name}`);
      }
    }
    if (accepted.length) setAttachments((prev) => [...prev, ...accepted]);
  }, []);

  const onPickFiles = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      if (e.target.files) await handleFiles(e.target.files);
      if (fileInputRef.current) fileInputRef.current.value = '';
    },
    [handleFiles],
  );

  const onPaste = useCallback(
    async (e: React.ClipboardEvent) => {
      const files = Array.from(e.clipboardData.items)
        .map((it) => (it.kind === 'file' ? it.getAsFile() : null))
        .filter((f): f is File => f !== null);
      if (files.length) {
        e.preventDefault();
        await handleFiles(files);
      }
    },
    [handleFiles],
  );

  // Drag-and-drop into the panel
  const [isDragOver, setIsDragOver] = useState(false);
  const onDragOver = useCallback((e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(true);
  }, []);
  const onDragLeave = useCallback((e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  }, []);
  const onDrop = useCallback(
    async (e: DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragOver(false);
      if (e.dataTransfer.files?.length) await handleFiles(e.dataTransfer.files);
    },
    [handleFiles],
  );

  // AbortController for in-flight agent turn — lets the user hit Stop.
  const abortRef = useRef<AbortController | null>(null);

  const handleStop = useCallback(() => {
    abortRef.current?.abort();
    // If we're paused waiting on approval, abort means reject.
    if (approvalResolveRef.current) resolveApproval('reject');
  }, [resolveApproval]);

  const handleSend = useCallback(async () => {
    if (busy) return;
    const trimmed = draft.trim();
    if (!trimmed && attachments.length === 0) return;
    if (!session) return;

    // 1) Persist user message + snapshot inputs before clearing the composer.
    appendMessage({
      role: 'user',
      content: trimmed,
      attachments: attachments.length ? attachments : undefined,
    });
    const turnDraft = trimmed;
    const turnAttachments = attachments;
    const history = session.messages;
    const agent = session.agentSlug;
    const mode = session.mode;

    setDraft('');
    setAttachments([]);
    setBusy(true);

    // 2) Open an empty assistant bubble we stream tokens into.
    const assistantId = appendMessage({ role: 'assistant', content: '' });
    let streamed = '';
    let gotRealContent = false;
    const flushText = (delta: string) => {
      streamed += delta;
      gotRealContent = true;
      updateMessageContent(assistantId, streamed);
    };

    // 3) Track each tool call as a task so the user can see progress.
    const toolTaskByUseId = new Map<string, string>();
    const resolvedToolUseIds = new Set<string>();

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      await runAgentTurn({
        agent,
        mode,
        history,
        draft: turnDraft,
        attachments: turnAttachments,
        // Factory form: rebuilt each loop so the model sees live canvas
        // state after its own writes, not a frozen snapshot.
        getCanvasState: () => buildCanvasSnapshot(),
        signal: controller.signal,
        onAssistantText: flushText,
        onToolUse: ({ id, name }) => {
          const taskId = appendTask({
            title: `${name}…`,
            status: 'running',
          });
          toolTaskByUseId.set(id, taskId);
        },
        onToolResult: ({ id, isError, result }) => {
          resolvedToolUseIds.add(id);
          const taskId = toolTaskByUseId.get(id);
          if (!taskId) return;
          updateTask(taskId, {
            status: isError ? 'failed' : 'completed',
            detail: isError ? result.slice(0, 200) : undefined,
          });
        },
        onError: (message) => {
          toast.error(`Agent error: ${message}`);
          streamed += (streamed ? '\n\n' : '') + `⚠️ ${message}`;
          updateMessageContent(assistantId, streamed);
        },
        onApproval: ({ input }) =>
          new Promise<'approve' | 'reject'>((resolve) => {
            const plan = (input.plan ?? {}) as Record<string, unknown>;
            const nodes = Array.isArray(plan.nodes) ? plan.nodes : [];
            setPendingApproval({
              reasoning: typeof plan.reasoning === 'string' ? plan.reasoning : 'Build this workflow?',
              nodeCount: nodes.length,
              estimatedCostUsd: typeof plan.estimatedCostUsd === 'number' ? plan.estimatedCostUsd : undefined,
              estimatedDurationSec: typeof plan.estimatedDurationSec === 'number' ? plan.estimatedDurationSec : undefined,
              warnings: Array.isArray(plan.warnings) ? (plan.warnings as string[]) : [],
            });
            approvalResolveRef.current = resolve;
          }),
      });
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') {
        streamed += (streamed ? '\n\n' : '') + '_Stopped by user._';
        updateMessageContent(assistantId, streamed);
      } else {
        const msg = e instanceof Error ? e.message : 'unknown error';
        toast.error(`Agent failed: ${msg}`);
        streamed += (streamed ? '\n\n' : '') + `⚠️ ${msg}`;
        updateMessageContent(assistantId, streamed);
        // Restore the prompt so the user can retry without retyping.
        // Only do this when nothing streamed back — if we got partial output,
        // the user message bubble already records what was sent.
        if (!gotRealContent) {
          setDraft(turnDraft);
          setAttachments(turnAttachments);
        }
      }
    } finally {
      // Fail any tool tasks that started but never got a result (e.g. abort).
      for (const [useId, taskId] of toolTaskByUseId) {
        if (!resolvedToolUseIds.has(useId)) {
          updateTask(taskId, { status: 'failed', detail: 'interrupted' });
        }
      }
      abortRef.current = null;
      // Ensure no approval card is left dangling.
      if (approvalResolveRef.current) {
        approvalResolveRef.current = null;
      }
      setPendingApproval(null);
      setBusy(false);
    }
  }, [
    busy,
    draft,
    attachments,
    session,
    appendMessage,
    updateMessageContent,
    appendTask,
    updateTask,
  ]);

  const onKeyDown = useCallback(
    (e: KeyboardEvent<HTMLTextAreaElement>) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
        e.preventDefault();
        void handleSend();
      } else if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        void handleSend();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        close();
      }
    },
    [handleSend, close],
  );

  const removeAttachment = useCallback((id: string) => {
    setAttachments((prev) => prev.filter((a) => a.id !== id));
  }, []);

  // Don't render the panel at all when closed — keeps it out of the DOM
  if (!isOpen) return null;

  // Defensive: store guarantees ≥1 session, but if storage is wiped mid-session
  // the find could miss. Render nothing rather than crash.
  if (!session) return null;

  const activeAgent = AGENT_REGISTRY.find((a) => a.slug === session.agentSlug) ?? AGENT_REGISTRY[0];

  return (
    <div
      style={{
        position: 'fixed',
        left: position.x,
        top: position.y,
        width: isMinimized ? 320 : size.width,
        height: isMinimized ? 48 : size.height,
        zIndex: 60,
      }}
      className={cn(
        'rounded-2xl border shadow-2xl flex flex-col overflow-hidden',
        'bg-[#161618] border-white/[0.08]',
        isDragOver && 'ring-2 ring-[#C15F3C]/60',
      )}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
    >
      {/* Header — drag handle */}
      <div
        onPointerDown={onHeaderPointerDown}
        onPointerMove={onHeaderPointerMove}
        onPointerUp={onHeaderPointerUp}
        onPointerCancel={onHeaderPointerUp}
        className={cn(
          'flex items-center justify-between px-3 h-12 shrink-0 select-none',
          'border-b border-white/[0.06] bg-[#1a1a1d]',
          'cursor-move',
        )}
      >
        <div className="flex items-center gap-2 min-w-0">
          <div className="h-6 w-6 rounded-md bg-gradient-to-br from-[#C15F3C] to-[#A8512F] flex items-center justify-center shrink-0">
            <Sparkles className="h-3.5 w-3.5 text-white" />
          </div>
          <div className="min-w-0">
            <div className="text-[12px] font-semibold text-[#e0e0e0] leading-tight truncate">
              {activeAgent.name}
            </div>
            <div className="text-[10px] text-[#777] leading-tight truncate">{`Session · ${session.messages.length} msg`}</div>
          </div>
        </div>
        <div className="flex items-center gap-0.5 shrink-0">
          <HeaderButton
            title="New chat"
            onClick={(e) => {
              e.stopPropagation();
              newSession();
            }}
          >
            <Plus className="h-3.5 w-3.5" />
          </HeaderButton>
          <HeaderButton
            title="History"
            active={historyOpen}
            onClick={(e) => {
              e.stopPropagation();
              setHistoryOpen((v) => !v);
            }}
          >
            <History className="h-3.5 w-3.5" />
          </HeaderButton>
          <HeaderButton
            title={isMinimized ? 'Expand' : 'Minimize'}
            onClick={(e) => {
              e.stopPropagation();
              toggleMinimize();
            }}
          >
            <Minus className="h-3.5 w-3.5" />
          </HeaderButton>
          <HeaderButton
            title="Close (Esc)"
            onClick={(e) => {
              e.stopPropagation();
              close();
            }}
          >
            <XIcon className="h-3.5 w-3.5" />
          </HeaderButton>
        </div>
      </div>

      {!isMinimized && (
        <>
          {/* Mode selector + history flyout */}
          {historyOpen ? (
            <div className="flex-1 overflow-y-auto py-2">
              <div className="flex items-center justify-between px-3 pb-1.5">
                <span className="text-[10px] uppercase tracking-wider text-[#777]">
                  Sessions
                </span>
              </div>
              {sortedSessions.map((s) => (
                <div
                  key={s.id}
                  className={cn(
                    'group flex items-center gap-2 px-3 py-1.5 cursor-pointer',
                    s.id === activeSessionId
                      ? 'bg-white/[0.04] text-[#e0e0e0]'
                      : 'text-[#aaa] hover:bg-white/[0.02] hover:text-white',
                  )}
                  onClick={() => {
                    setActiveSession(s.id);
                    setHistoryOpen(false);
                  }}
                >
                  <div className="flex-1 min-w-0">
                    <div className="text-[12px] truncate">
                      {s.messages[0]?.content?.slice(0, 60) || 'New session'}
                    </div>
                    <div className="text-[10px] text-[#666]">
                      {new Date(s.updatedAt).toLocaleString()} · {s.mode} · {s.messages.length} msg
                    </div>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteSession(s.id);
                    }}
                    className="opacity-0 group-hover:opacity-100 text-[#666] hover:text-red-400 p-1 rounded"
                    title="Delete session"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <>
              {/* Ask / Agent segmented control */}
              <div className="flex items-center gap-1 px-3 pt-2.5 pb-1.5 shrink-0">
                <SegmentedTab
                  active={session.mode === 'ask'}
                  onClick={() => setMode('ask')}
                >
                  Ask
                </SegmentedTab>
                <SegmentedTab
                  active={session.mode === 'agent'}
                  onClick={() => setMode('agent')}
                >
                  Agent
                </SegmentedTab>
                <div className="ml-auto" />
                <button
                  onClick={() => setAgentMenuOpen((v) => !v)}
                  className={cn(
                    'h-7 px-2 rounded-md text-[11px] flex items-center gap-1',
                    'text-[#aaa] hover:text-white hover:bg-white/[0.05] transition-colors',
                  )}
                >
                  <span className="truncate max-w-[120px]">{activeAgent.name}</span>
                  <ChevronDown className="h-3 w-3" />
                </button>
              </div>

              {agentMenuOpen && (
                <div
                  className="absolute right-3 mt-12 z-10 w-60 rounded-lg border border-white/[0.08] bg-[#1f1f22] shadow-xl py-1"
                  onMouseLeave={() => setAgentMenuOpen(false)}
                >
                  {AGENT_REGISTRY.map((a) => (
                    <button
                      key={a.slug}
                      onClick={() => {
                        setAgent(a.slug);
                        setAgentMenuOpen(false);
                      }}
                      className={cn(
                        'w-full text-left px-3 py-2 text-[11px] hover:bg-white/[0.05]',
                        a.slug === session.agentSlug ? 'text-white' : 'text-[#aaa]',
                      )}
                    >
                      <div className="font-medium">{a.name}</div>
                      <div className="text-[10px] text-[#777] mt-0.5">{a.tagline}</div>
                    </button>
                  ))}
                </div>
              )}

              {/* Messages */}
              <div className="flex-1 overflow-y-auto px-3 py-2 space-y-2.5">
                {session.messages.length === 0 ? (
                  <EmptyState
                    mode={session.mode}
                    agentName={activeAgent.name}
                    agentSlug={session.agentSlug}
                    onPickSuggestion={(s) => {
                      setDraft(s);
                      textareaRef.current?.focus();
                    }}
                  />
                ) : (
                  session.messages.map((m) => (
                    <div
                      key={m.id}
                      className={cn(
                        'rounded-xl px-3 py-2 text-[12.5px] leading-relaxed break-words',
                        m.role === 'user'
                          ? 'bg-[#C15F3C]/12 text-[#f0d3c4] ml-6 border border-[#C15F3C]/25 whitespace-pre-wrap'
                          : 'bg-white/[0.03] text-[#d8d8da] mr-6 border border-white/[0.05]',
                      )}
                    >
                      {m.attachments && m.attachments.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 mb-1.5">
                          {m.attachments.map((a) =>
                            a.mimeType.startsWith('image/') ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                key={a.id}
                                src={a.dataUrl}
                                alt={a.name}
                                className="w-16 h-16 object-cover rounded-md border border-white/[0.08]"
                              />
                            ) : (
                              <div
                                key={a.id}
                                className="text-[10px] px-2 py-1 bg-black/30 rounded-md border border-white/[0.08]"
                              >
                                📎 {a.name}
                              </div>
                            ),
                          )}
                        </div>
                      )}
                      {m.role === 'assistant' ? (
                        m.content ? (
                          <AgentMarkdown>{m.content}</AgentMarkdown>
                        ) : null
                      ) : (
                        m.content
                      )}
                    </div>
                  ))
                )}
                {pendingApproval && (
                  <div className="rounded-xl border border-[#C15F3C]/30 bg-[#C15F3C]/[0.07] p-3 mr-6">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#C15F3C] mb-1.5">
                      Approve plan
                    </p>
                    <p className="text-[12.5px] text-[#d8d8da] leading-relaxed mb-2">
                      {pendingApproval.reasoning}
                    </p>
                    <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-[#999] mb-2.5">
                      <span>{pendingApproval.nodeCount} node{pendingApproval.nodeCount === 1 ? '' : 's'}</span>
                      {pendingApproval.estimatedCostUsd !== undefined && (
                        <span>~${pendingApproval.estimatedCostUsd.toFixed(2)}</span>
                      )}
                      {pendingApproval.estimatedDurationSec !== undefined && (
                        <span>~{Math.round(pendingApproval.estimatedDurationSec)}s</span>
                      )}
                    </div>
                    {pendingApproval.warnings.length > 0 && (
                      <ul className="mb-2.5 space-y-0.5">
                        {pendingApproval.warnings.slice(0, 4).map((w, i) => (
                          <li key={i} className="text-[11px] text-amber-400/90">• {w}</li>
                        ))}
                      </ul>
                    )}
                    <div className="flex gap-2">
                      <button
                        onClick={() => resolveApproval('approve')}
                        className="px-3 py-1.5 rounded-lg bg-[#C15F3C] hover:bg-[#A8502F] text-white text-[12px] font-semibold transition-colors"
                      >
                        Build it
                      </button>
                      <button
                        onClick={() => resolveApproval('reject')}
                        className="px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] text-[#d0d0d0] text-[12px] font-medium transition-colors"
                      >
                        Revise
                      </button>
                    </div>
                  </div>
                )}
                {busy && !pendingApproval && (
                  <div className="flex items-center gap-2 text-[11px] text-[#888] px-1">
                    <Loader2 className="h-3 w-3 animate-spin" />
                    <span>Thinking…</span>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Attachment preview row */}
              {attachments.length > 0 && (
                <div className="px-3 pt-1.5 pb-0 flex flex-wrap gap-1.5 shrink-0">
                  {attachments.map((a) => (
                    <div
                      key={a.id}
                      className="relative flex items-center gap-1 pr-1 pl-2 py-1 rounded-md bg-white/[0.05] border border-white/[0.08]"
                    >
                      {a.mimeType.startsWith('image/') ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={a.dataUrl}
                          alt={a.name}
                          className="w-5 h-5 object-cover rounded-sm"
                        />
                      ) : (
                        <span className="text-[10px]">📎</span>
                      )}
                      <span className="text-[10.5px] text-[#bbb] max-w-[120px] truncate">
                        {a.name}
                      </span>
                      <button
                        onClick={() => removeAttachment(a.id)}
                        className="ml-1 text-[#777] hover:text-red-400"
                      >
                        <XIcon className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Composer */}
              <div className="shrink-0 px-3 pt-2 pb-2 border-t border-white/[0.06] bg-[#1a1a1d]">
                <textarea
                  ref={textareaRef}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={onKeyDown}
                  onPaste={onPaste}
                  placeholder={
                    session.mode === 'agent'
                      ? 'Describe what to create…'
                      : 'Ask anything about the canvas…'
                  }
                  rows={1}
                  className={cn(
                    'w-full bg-transparent text-[12.5px] text-[#e0e0e0] placeholder:text-[#666]',
                    'outline-none resize-none leading-relaxed',
                    'min-h-[28px] max-h-[140px]',
                  )}
                />
                <div className="flex items-center gap-1 mt-1.5">
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    title="Attach (image, file)"
                    className="h-7 w-7 rounded-md text-[#888] hover:text-white hover:bg-white/[0.06] flex items-center justify-center"
                  >
                    <ImageUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={clearActiveSession}
                    title="Clear session"
                    className="h-7 w-7 rounded-md text-[#888] hover:text-red-400 hover:bg-white/[0.06] flex items-center justify-center"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                  <div className="flex-1" />
                  <span className="text-[10px] text-[#555] pr-1.5">↵ to send · ⌘K to toggle</span>
                  {busy ? (
                    <button
                      onClick={handleStop}
                      className={cn(
                        'h-7 px-2.5 rounded-md flex items-center gap-1 text-[11px] font-semibold',
                        'bg-white/[0.08] text-white border border-white/[0.12]',
                        'hover:bg-white/[0.12] active:brightness-95',
                      )}
                    >
                      <Loader2 className="h-3 w-3 animate-spin" />
                      Stop
                    </button>
                  ) : (
                    <button
                      onClick={handleSend}
                      disabled={!draft.trim() && attachments.length === 0}
                      className={cn(
                        'h-7 px-2.5 rounded-md flex items-center gap-1 text-[11px] font-semibold',
                        'bg-gradient-to-br from-[#C15F3C] to-[#A8512F] text-white',
                        'hover:brightness-110 active:brightness-95',
                        'disabled:opacity-40 disabled:cursor-not-allowed disabled:brightness-100',
                      )}
                    >
                      <Send className="h-3 w-3" />
                      Send
                    </button>
                  )}
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  className="hidden"
                  onChange={onPickFiles}
                />
              </div>

              {/* Tasks footer */}
              {session.tasks.length > 0 && (
                <div className="shrink-0 max-h-[120px] overflow-y-auto px-3 py-1.5 border-t border-white/[0.06] bg-[#141416]">
                  <div className="text-[9.5px] uppercase tracking-wider text-[#666] pb-1">
                    Tasks
                  </div>
                  <div className="space-y-0.5">
                    {session.tasks.slice(-6).map((t) => (
                      <div
                        key={t.id}
                        className="flex items-center gap-1.5 text-[11px] text-[#aaa]"
                      >
                        <TaskStatusIcon status={t.status} />
                        <span className="truncate">{t.title}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          {/* Resize handle (bottom-right corner) */}
          <div
            onPointerDown={onResizePointerDown}
            onPointerMove={onResizePointerMove}
            onPointerUp={onResizePointerUp}
            onPointerCancel={onResizePointerUp}
            className="absolute bottom-0 right-0 h-3.5 w-3.5 cursor-se-resize"
            style={{
              background:
                'linear-gradient(135deg, transparent 50%, rgba(255,255,255,0.18) 50%, rgba(255,255,255,0.18) 60%, transparent 60%, transparent 70%, rgba(255,255,255,0.18) 70%, rgba(255,255,255,0.18) 80%, transparent 80%)',
            }}
          />
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Subcomponents
// ---------------------------------------------------------------------------

function HeaderButton({
  children,
  onClick,
  title,
  active,
}: {
  children: React.ReactNode;
  onClick: (e: MouseEvent<HTMLButtonElement>) => void;
  title: string;
  active?: boolean;
}) {
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      className={cn(
        'h-7 w-7 rounded-md flex items-center justify-center transition-colors',
        active
          ? 'bg-white/[0.08] text-white'
          : 'text-[#888] hover:text-white hover:bg-white/[0.05]',
      )}
    >
      {children}
    </button>
  );
}

function SegmentedTab({
  children,
  active,
  onClick,
}: {
  children: React.ReactNode;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'h-7 px-3 rounded-md text-[11px] font-medium transition-colors',
        active
          ? 'bg-white/[0.08] text-white'
          : 'text-[#888] hover:text-white hover:bg-white/[0.04]',
      )}
    >
      {children}
    </button>
  );
}

function TaskStatusIcon({ status }: { status: 'pending' | 'running' | 'completed' | 'failed' }) {
  if (status === 'running') return <Loader2 className="h-3 w-3 animate-spin text-[#C15F3C]" />;
  if (status === 'completed') return <CheckCircle2 className="h-3 w-3 text-emerald-500" />;
  if (status === 'failed') return <AlertTriangle className="h-3 w-3 text-red-500" />;
  return <Circle className="h-3 w-3 text-[#555]" />;
}

function EmptyState({
  mode,
  agentName,
  agentSlug,
  onPickSuggestion,
}: {
  mode: 'ask' | 'agent';
  agentName: string;
  agentSlug: string;
  onPickSuggestion: (s: string) => void;
}) {
  const suggestions = getSuggestions(agentSlug, mode);
  return (
    <div className="h-full flex flex-col items-center justify-center text-center py-8 px-4">
      <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-[#C15F3C]/30 to-[#A8512F]/15 flex items-center justify-center mb-3">
        <Sparkles className="h-5 w-5 text-[#C15F3C]" />
      </div>
      <div className="text-[13px] font-semibold text-[#e0e0e0] mb-1">
        {mode === 'agent' ? `Build with ${agentName}` : `Ask ${agentName}`}
      </div>
      <div className="text-[11px] text-[#777] max-w-[280px] mb-3">
        {mode === 'agent'
          ? 'Describe a UGC ad — the agent will brainstorm, plan scenes, and wire the canvas for you.'
          : "Ask about the workflow on the canvas. The agent reads your nodes but won't edit anything."}
      </div>
      <div className="flex flex-col gap-1.5 w-full max-w-[320px]">
        {suggestions.map((s) => (
          <button
            key={s}
            onClick={() => onPickSuggestion(s)}
            className={cn(
              'text-left text-[11.5px] text-[#bbb] leading-relaxed',
              'px-2.5 py-1.5 rounded-lg border border-white/[0.06]',
              'bg-white/[0.02] hover:bg-white/[0.05] hover:text-white',
              'transition-colors',
            )}
          >
            {s}
          </button>
        ))}
      </div>
      <div className="mt-3 text-[10.5px] text-[#666] flex flex-wrap gap-1.5 justify-center">
        <span className="px-2 py-0.5 rounded-full border border-white/[0.08]">⌘K to toggle</span>
        <span className="px-2 py-0.5 rounded-full border border-white/[0.08]">drop images</span>
        <span className="px-2 py-0.5 rounded-full border border-white/[0.08]">↵ to send</span>
      </div>
    </div>
  );
}
