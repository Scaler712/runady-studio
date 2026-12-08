'use client';

import { useState, useCallback, useRef, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  Handle,
  Position,
  NodeResizer,
  useReactFlow,
  type Node,
  type NodeProps,
} from '@xyflow/react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  MessagesSquare,
  Send,
  Loader2,
  Bot,
  User,
  Copy,
  Check,
  X as XIcon,
  MessageCircle,
  Link as LinkIcon,
  Image as ImageIcon,
  Film,
  Mic,
  Square,
  Paperclip,
  Globe,
  Brain,
  Wand2,
  RotateCcw,
  ChevronDown,
  Pencil,
  Plus,
  Slash,
  Trash2,
  Sparkles,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useWorkflowStore } from '@/lib/workflows/store';
import { LLM_MODELS } from '@/lib/workflows/constants';
import type {
  WorkflowNodeData,
  ChatNodeConfig,
  ChatSession,
  ChatMessage,
  ChatMessageAttachment,
  ChatPreset,
} from '@/lib/workflows/types';
import {
  BUILT_IN_CHAT_PRESETS,
  getCustomPresets,
  saveCustomPreset,
  deleteCustomPreset,
} from '@/lib/workflows/chat-presets';
import { toast } from 'sonner';

import { HANDLE_CLASS, HANDLE_STYLE, getHandleColorStyle } from './handle-styles';

const MAX_SESSIONS = 20;

function generateSessionId() {
  return `session-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function generateSessionTitle(messages: ChatMessage[]): string {
  const firstUserMsg = messages.find((m) => m.role === 'user');
  if (!firstUserMsg) return 'New Chat';
  const text = firstUserMsg.content.trim();
  return text.length > 40 ? `${text.slice(0, 40)}…` : text;
}

// Runady-relevant quick-action chips
const QUICK_ACTIONS: { label: string; prompt: string }[] = [
  { label: 'Generate Script', prompt: 'Based on the connected context, write a 30-second UGC ad script with a hook, body, and CTA.' },
  { label: 'Generate Storyboard', prompt: 'Produce a 4-scene storyboard (setting, action, camera, dialog) for a UGC ad based on the connected context.' },
  { label: 'Build Workflow', prompt: 'Suggest a node-based workflow (image gen → video gen → lipsync) to produce a UGC ad from the connected context.' },
  { label: 'Export to Video Node', prompt: 'Output a fully-written video_generation prompt ready to paste into a video node, based on the connected context.' },
  { label: 'Summarize Connected Data', prompt: 'Summarize everything in the connected upstream nodes in 5 bullet points.' },
];

// Slash-command menu (same 5 actions + utilities)
const SLASH_COMMANDS: { cmd: string; label: string; action: 'prompt' | 'clear' | 'copy'; prompt?: string }[] = [
  ...QUICK_ACTIONS.map((a) => ({ cmd: `/${a.label.toLowerCase().replace(/\s+/g, '-')}`, label: a.label, action: 'prompt' as const, prompt: a.prompt })),
  { cmd: '/clear', label: 'Clear chat', action: 'clear' },
  { cmd: '/copy', label: 'Copy full thread', action: 'copy' },
];

// Models that support vision (image input) — Anthropic Claude 3+ and OpenAI GPT-4o
function modelSupportsVision(provider: string, model: string): boolean {
  if (provider === 'anthropic') return model.startsWith('claude-');
  if (provider === 'openai') return model.startsWith('gpt-4o') || model.startsWith('gpt-4-vision');
  return false;
}

// Models that support extended thinking (Deep Think)
function modelSupportsThinking(provider: string, model: string): boolean {
  if (provider !== 'anthropic') return false;
  // Claude 4+ models support extended thinking
  return /claude-(opus|sonnet|haiku)-4/.test(model);
}

// Models that support native web search
function modelSupportsSearch(provider: string, model: string): boolean {
  if (provider === 'anthropic') return /claude-(opus|sonnet|haiku)-(3-5|4|4-5|4-6)/.test(model);
  return false;
}

export function ChatNode({ id, data, selected }: NodeProps<Node<WorkflowNodeData>>) {
  const rawConfig = data.config as ChatNodeConfig;
  const config = useMemo(
    () => ({
      ...rawConfig,
      messages: rawConfig.messages ?? [],
      sessions: rawConfig.sessions ?? [],
      systemPrompt: rawConfig.systemPrompt ?? '',
      deepThink: rawConfig.deepThink ?? false,
      webSearch: rawConfig.webSearch ?? false,
    }),
    [rawConfig],
  );

  const updateNodeConfig = useWorkflowStore((s) => s.updateNodeConfig);
  const updateNodeData = useWorkflowStore((s) => s.updateNodeData);
  const addNode = useWorkflowStore((s) => s.addNode);
  const { setCenter, getZoom } = useReactFlow();
  const nodes = useWorkflowStore((s) => s.nodes);
  const edges = useWorkflowStore((s) => s.edges);
  const executeSingleNode = useWorkflowStore((s) => s.executeSingleNode);
  const nodeStatus = useWorkflowStore((s) => s.execution?.nodeStates?.[id]?.status);

  // Legacy chat nodes (created before the default-size fix) have no
  // style.width/height. Patch them once so the wrapper has a real size
  // for w-full/h-full to fill.
  const thisNode = useWorkflowStore((s) => s.nodes.find((n) => n.id === id));
  const onNodesChange = useWorkflowStore((s) => s.onNodesChange);
  useEffect(() => {
    if (!thisNode) return;
    const hasWidth = thisNode.width ?? (thisNode.style?.width as number | undefined);
    const hasHeight = thisNode.height ?? (thisNode.style?.height as number | undefined);
    if (!hasWidth || !hasHeight) {
      onNodesChange([
        {
          id,
          type: 'dimensions',
          resizing: false,
          setAttributes: true,
          dimensions: { width: 720, height: 520 },
        },
      ]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [isGathering, setIsGathering] = useState(false);
  const [pendingAttachments, setPendingAttachments] = useState<ChatMessageAttachment[]>([]);
  const [slashOpen, setSlashOpen] = useState(false);
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(data.label);
  const [showScrollBtn, setShowScrollBtn] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isImageGenMode, setIsImageGenMode] = useState(false);
  const [selectionMenu, setSelectionMenu] = useState<
    { x: number; y: number; text: string } | null
  >(null);
  const [presetMenuOpen, setPresetMenuOpen] = useState(false);
  // Re-read localStorage-backed custom presets whenever the menu opens so
  // newly-saved presets show up without a remount.
  const [customPresets, setCustomPresets] = useState<ChatPreset[]>([]);
  useEffect(() => {
    if (presetMenuOpen) setCustomPresets(getCustomPresets());
  }, [presetMenuOpen]);
  const allPresets = useMemo(
    () => [...BUILT_IN_CHAT_PRESETS, ...customPresets],
    [customPresets],
  );
  const activePreset = allPresets.find((p) => p.id === config.activePresetId) || null;

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesScrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const abortCtrlRef = useRef<AbortController | null>(null);

  // Model display name
  const allModels = LLM_MODELS[config.provider] || [];
  const modelLabel = allModels.find((m) => m.value === config.model)?.label || config.model;
  const supportsVision = modelSupportsVision(config.provider, config.model);
  const supportsThinking = modelSupportsThinking(config.provider, config.model);
  const supportsSearch = modelSupportsSearch(config.provider, config.model);

  const sessions = useMemo(() => config.sessions || [], [config.sessions]);
  const activeSessionId = config.activeSessionId || null;

  // Auto-scroll to bottom on new messages — set scrollTop directly instead of
  // scrollIntoView so we don't also scroll the React Flow viewport (which
  // treats the end ref as an off-screen descendant and pans the canvas).
  useEffect(() => {
    const el = messagesScrollRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [config.messages.length]);

  // Scroll-button visibility
  useEffect(() => {
    const el = messagesScrollRef.current;
    if (!el) return;
    const onScroll = () => {
      const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
      setShowScrollBtn(!nearBottom);
    };
    el.addEventListener('scroll', onScroll);
    onScroll();
    return () => el.removeEventListener('scroll', onScroll);
  }, [config.messages.length]);

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 140)}px`;
    }
  }, [input]);

  // Detect /slash trigger
  useEffect(() => {
    setSlashOpen(input.startsWith('/') && !input.includes(' '));
  }, [input]);

  // Keep title draft in sync with external label changes
  useEffect(() => {
    if (!editingTitle) setTitleDraft(data.label);
  }, [data.label, editingTitle]);

  // Gather context from connected upstream nodes
  const getFlowContext = useCallback(async () => {
    const incomingEdges = edges.filter((e) => e.target === id);
    const upstreamIds = incomingEdges.map((e) => e.source);
    const contextParts: string[] = [];

    for (const upId of upstreamIds) {
      const upNode = nodes.find((n) => n.id === upId);
      if (!upNode) continue;
      const nodeData = upNode.data as WorkflowNodeData;

      let currentExec = useWorkflowStore.getState().execution;
      let nodeOutput = currentExec?.nodeStates?.[upId]?.output;
      const upNodeStatus = currentExec?.nodeStates?.[upId]?.status;

      if (!nodeOutput && upNodeStatus !== 'running' && upNodeStatus !== 'polling') {
        if (nodeData.type === 'text_note') {
          const tnConfig = nodeData.config as { content?: string };
          if (tnConfig.content) contextParts.push(`[${nodeData.label}]: ${tnConfig.content}`);
          continue;
        }
        try {
          await executeSingleNode(upId);
          currentExec = useWorkflowStore.getState().execution;
          nodeOutput = currentExec?.nodeStates?.[upId]?.output;
        } catch (err) {
          console.warn(`[Chat] Failed to auto-execute ${nodeData.label}:`, err);
        }
      }

      if (nodeOutput) {
        const out = nodeOutput as Record<string, unknown>;
        if (nodeData.type === 'content_reference') {
          const parts: string[] = [];
          if (typeof out.title === 'string' && out.title) parts.push(`Title: ${out.title}`);
          if (typeof out.summary === 'string' && out.summary) parts.push(`Summary: ${out.summary}`);
          if (typeof out.transcript === 'string' && out.transcript) parts.push(`Transcript: ${out.transcript}`);
          if (typeof out.text === 'string' && out.text && !out.transcript) parts.push(`Content: ${out.text}`);
          if (parts.length) contextParts.push(`[${nodeData.label}]:\n${parts.join('\n')}`);
        } else {
          if (typeof out.text === 'string' && out.text) contextParts.push(`[${nodeData.label} Output]: ${out.text}`);
          if (typeof out.script === 'string' && out.script) contextParts.push(`[${nodeData.label} Script]: ${out.script}`);
          if (typeof out.transcript === 'string' && out.transcript) contextParts.push(`[${nodeData.label} Transcript]: ${out.transcript}`);
          if (typeof out.prompt === 'string' && out.prompt) contextParts.push(`[${nodeData.label} Prompt]: ${out.prompt}`);
        }
      } else {
        if (nodeData.type === 'llm') {
          const llmConfig = nodeData.config as { userPrompt?: string };
          if (llmConfig.userPrompt) contextParts.push(`[${nodeData.label} Prompt]: ${llmConfig.userPrompt}`);
        } else if (nodeData.type === 'content_reference') {
          const crConfig = nodeData.config as { url?: string };
          if (crConfig.url) contextParts.push(`[${nodeData.label} URL]: ${crConfig.url}`);
        }
      }
    }
    return contextParts.join('\n\n');
  }, [id, nodes, edges]);

  const sendChat = useCallback(
    async (userMsg: ChatMessage, baseMessages: ChatMessage[]) => {
      setIsStreaming(true);
      setIsGathering(true);
      abortCtrlRef.current?.abort();
      const controller = new AbortController();
      abortCtrlRef.current = controller;

      const updatedMessages = [...baseMessages, userMsg];
      updateNodeConfig(id, { messages: updatedMessages });

      try {
        const flowContext = await getFlowContext();
        setIsGathering(false);

        let systemPrompt = config.systemPrompt || '';
        if (flowContext) {
          systemPrompt += `\n\n--- Connected Flow Data ---\n${flowContext}\n--- End Flow Data ---`;
        }

        const response = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            provider: config.provider,
            model: config.model,
            systemPrompt,
            messages: updatedMessages.map((m) => ({
              role: m.role,
              content: m.content,
              attachments: m.attachments,
            })),
            deepThink: config.deepThink && supportsThinking,
            webSearch: config.webSearch && supportsSearch,
          }),
        });

        if (!response.ok) {
          const errBody = await response.text().catch(() => '');
          throw new Error(`Chat API error: ${response.status} ${errBody}`);
        }

        const result = await response.json();
        const assistantMessage: ChatMessage = {
          role: 'assistant',
          content: result.text || result.content || 'No response received.',
          thinking: result.thinking,
          sources: result.sources,
        };

        const finalMessages = [...updatedMessages, assistantMessage];
        const updatedSessions = sessions.map((s) =>
          s.id === activeSessionId
            ? { ...s, messages: finalMessages, title: generateSessionTitle(finalMessages) }
            : s,
        );

        updateNodeConfig(id, {
          messages: finalMessages,
          ...(activeSessionId ? { sessions: updatedSessions } : {}),
        });
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') {
          // user cancelled — keep user message, don't error toast
        } else {
          toast.error(`Chat error: ${err instanceof Error ? err.message : String(err)}`);
        }
      } finally {
        setIsStreaming(false);
        setIsGathering(false);
        abortCtrlRef.current = null;
      }
    },
    [id, config.provider, config.model, config.systemPrompt, config.deepThink, config.webSearch, supportsThinking, supportsSearch, updateNodeConfig, getFlowContext, sessions, activeSessionId],
  );

  const handleSend = useCallback(
    async (messageOverride?: string) => {
      const userText = (messageOverride || input).trim();
      if ((!userText && pendingAttachments.length === 0) || isStreaming) return;

      // Slash-command routing
      if (userText.startsWith('/')) {
        const match = SLASH_COMMANDS.find((c) => c.cmd === userText.split(/\s+/)[0]);
        if (match) {
          setInput('');
          setSlashOpen(false);
          if (match.action === 'clear') {
            updateNodeConfig(id, { messages: [] });
            return;
          }
          if (match.action === 'copy') {
            const text = config.messages.map((m) => `${m.role === 'user' ? 'You' : 'Assistant'}: ${m.content}`).join('\n\n');
            navigator.clipboard.writeText(text);
            toast.success('Thread copied');
            return;
          }
          if (match.action === 'prompt' && match.prompt) {
            // fall through to send with expanded prompt
            return handleSend(match.prompt);
          }
        }
      }

      // Image-gen mode: call image endpoint instead of chat
      if (isImageGenMode && userText) {
        setInput('');
        setIsImageGenMode(false);
        await runCreateImage(userText);
        return;
      }

      setInput('');
      const attachments = pendingAttachments;
      setPendingAttachments([]);

      const userMsg: ChatMessage = {
        role: 'user',
        content: userText,
        ...(attachments.length ? { attachments } : {}),
      };

      await sendChat(userMsg, config.messages);
    },
    // runCreateImage is declared below the hook but its reference is captured
    // by closure — safe because handleSend is only invoked post-render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [input, pendingAttachments, isStreaming, isImageGenMode, config.messages, id, updateNodeConfig, sendChat],
  );

  const handleRegenerate = useCallback(
    async (index: number) => {
      if (isStreaming) return;
      // Remove the target assistant message and everything after, resend last user message
      const before = config.messages.slice(0, index);
      const lastUser = [...before].reverse().find((m) => m.role === 'user');
      if (!lastUser) {
        toast.error('Nothing to regenerate');
        return;
      }
      const baseBeforeUser = before.slice(0, before.lastIndexOf(lastUser));
      await sendChat(lastUser, baseBeforeUser);
    },
    [isStreaming, config.messages, sendChat],
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (slashOpen && (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Tab')) {
        e.preventDefault();
        return;
      }
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        handleSend();
      }
      if (e.key === 'Escape') {
        setSlashOpen(false);
        setIsImageGenMode(false);
      }
    },
    [handleSend, slashOpen],
  );

  const handleNewChat = useCallback(() => {
    let updatedSessions = [...sessions];
    if (config.messages.length > 0) {
      const currentSession: ChatSession = {
        id: activeSessionId || generateSessionId(),
        title: generateSessionTitle(config.messages),
        messages: [...config.messages],
        createdAt: new Date().toISOString(),
      };
      const existingIdx = updatedSessions.findIndex((s) => s.id === activeSessionId);
      if (existingIdx >= 0) updatedSessions[existingIdx] = currentSession;
      else updatedSessions.unshift(currentSession);
      if (updatedSessions.length > MAX_SESSIONS) updatedSessions = updatedSessions.slice(0, MAX_SESSIONS);
    }
    updateNodeConfig(id, {
      messages: [],
      sessions: updatedSessions,
      activeSessionId: generateSessionId(),
    });
    setPendingAttachments([]);
  }, [id, updateNodeConfig, config.messages, sessions, activeSessionId]);

  const handleSwitchSession = useCallback(
    (session: ChatSession) => {
      let updatedSessions = [...sessions];
      if (config.messages.length > 0 && activeSessionId && activeSessionId !== session.id) {
        const idx = updatedSessions.findIndex((s) => s.id === activeSessionId);
        if (idx >= 0) {
          updatedSessions[idx] = {
            ...updatedSessions[idx],
            messages: [...config.messages],
            title: generateSessionTitle(config.messages),
          };
        }
      }
      updateNodeConfig(id, {
        messages: session.messages,
        sessions: updatedSessions,
        activeSessionId: session.id,
      });
    },
    [id, updateNodeConfig, config.messages, sessions, activeSessionId],
  );

  const handleDeleteSession = useCallback(
    (sessionId: string, e: React.MouseEvent) => {
      e.stopPropagation();
      const updatedSessions = sessions.filter((s) => s.id !== sessionId);
      const patch: Partial<ChatNodeConfig> = { sessions: updatedSessions };
      if (activeSessionId === sessionId) {
        patch.activeSessionId = null;
        patch.messages = [];
      }
      updateNodeConfig(id, patch);
    },
    [id, updateNodeConfig, sessions, activeSessionId],
  );

  const handleRenameSession = useCallback(
    (sessionId: string, newTitle: string) => {
      const trimmed = newTitle.trim();
      if (!trimmed) return;
      const updatedSessions = sessions.map((s) => (s.id === sessionId ? { ...s, title: trimmed } : s));
      updateNodeConfig(id, { sessions: updatedSessions });
    },
    [id, updateNodeConfig, sessions],
  );

  const handleModelChange = useCallback(
    (e: React.ChangeEvent<HTMLSelectElement>) => {
      const [provider, ...rest] = e.target.value.split(':');
      const model = rest.join(':');
      updateNodeConfig(id, { provider: provider as 'anthropic' | 'openai', model });
    },
    [id, updateNodeConfig],
  );

  const commitTitle = useCallback(() => {
    setEditingTitle(false);
    const trimmed = titleDraft.trim();
    if (trimmed && trimmed !== data.label) updateNodeData(id, { label: trimmed });
    else setTitleDraft(data.label);
  }, [id, titleDraft, data.label, updateNodeData]);

  // Attach image (upload to fal storage → pending attachments)
  const onAttachImage = useCallback(async (file: File) => {
    if (!supportsVision) {
      toast.error('Current model does not support image input');
      return;
    }
    setIsUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/fal-upload', { method: 'POST', body: fd });
      if (!res.ok) throw new Error(await res.text());
      const { url } = await res.json();
      setPendingAttachments((a) => [...a, { type: 'image', url }]);
    } catch (err) {
      toast.error(`Upload failed: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setIsUploading(false);
    }
  }, [supportsVision]);

  // Create Image inline — reads fresh state from the store so it's safe to
  // call from a stale closure inside handleSend.
  const runCreateImage = useCallback(
    async (prompt: string) => {
      const readMessages = () => {
        const current = useWorkflowStore.getState().nodes.find((n) => n.id === id);
        const cfg = current?.data?.config as ChatNodeConfig | undefined;
        return cfg?.messages || [];
      };
      const placeholder: ChatMessage = { role: 'user', content: `[Create image] ${prompt}` };
      const loading: ChatMessage = { role: 'assistant', content: 'Generating image…' };
      const base = [...readMessages(), placeholder, loading];
      updateNodeConfig(id, { messages: base });

      try {
        const res = await fetch('/api/workflows/image', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ prompt, model: 'nano-banana-2', aspectRatio: '1:1' }),
        });
        if (!res.ok) throw new Error(await res.text());
        const data = await res.json();
        const imgUrl = data.url || data.imageUrl;
        if (!imgUrl) throw new Error('No image URL returned');
        const done: ChatMessage = {
          role: 'assistant',
          content: 'Here is your image:',
          generatedImageUrl: imgUrl,
        };
        updateNodeConfig(id, { messages: [...base.slice(0, -1), done] });
      } catch (err) {
        const failed: ChatMessage = {
          role: 'assistant',
          content: `Image generation failed: ${err instanceof Error ? err.message : String(err)}`,
        };
        updateNodeConfig(id, { messages: [...base.slice(0, -1), failed] });
      }
    },
    [id, updateNodeConfig],
  );

  // Mic — OpenAI Whisper via /api/transcribe
  const startRecording = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      const rec = new MediaRecorder(stream);
      mediaRecorderRef.current = rec;
      const chunks: BlobPart[] = [];
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      rec.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        mediaStreamRef.current = null;
        const blob = new Blob(chunks, { type: 'audio/webm' });
        setIsRecording(false);
        setIsTranscribing(true);
        try {
          const fd = new FormData();
          fd.append('audio', new File([blob], 'recording.webm', { type: 'audio/webm' }));
          const res = await fetch('/api/transcribe', { method: 'POST', body: fd });
          if (!res.ok) throw new Error(await res.text());
          const data = await res.json();
          const text = (data.text || '').trim();
          if (text) setInput((prev) => (prev ? `${prev} ${text}` : text));
        } catch (err) {
          toast.error(`Transcription failed: ${err instanceof Error ? err.message : String(err)}`);
        } finally {
          setIsTranscribing(false);
        }
      };
      rec.start();
      setIsRecording(true);
    } catch (err) {
      toast.error(`Mic error: ${err instanceof Error ? err.message : String(err)}`);
    }
  }, []);

  const stopRecording = useCallback(() => {
    mediaRecorderRef.current?.stop();
    mediaRecorderRef.current = null;
  }, []);

  useEffect(() => {
    return () => {
      mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
      abortCtrlRef.current?.abort();
    };
  }, []);

  // Preset actions — applying a preset overwrites systemPrompt and tags
  // the node with activePresetId for the pill. Clearing restores a blank
  // prompt; if the user had customised it, they can save that as a new
  // preset first.
  const applyPreset = useCallback(
    (preset: ChatPreset) => {
      updateNodeConfig(id, {
        systemPrompt: preset.systemPrompt,
        activePresetId: preset.id,
      });
      setPresetMenuOpen(false);
      toast.success(`Preset applied: ${preset.name}`);
    },
    [id, updateNodeConfig],
  );

  const clearPreset = useCallback(() => {
    updateNodeConfig(id, { activePresetId: null });
    setPresetMenuOpen(false);
  }, [id, updateNodeConfig]);

  const handleSaveCurrentAsPreset = useCallback(() => {
    const current = (config.systemPrompt || '').trim();
    if (!current) {
      toast.error('System prompt is empty — nothing to save');
      return;
    }
    const name = window.prompt('Name this preset:')?.trim();
    if (!name) return;
    const newPreset: ChatPreset = {
      id: `custom:${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      name,
      systemPrompt: current,
    };
    const next = saveCustomPreset(newPreset);
    setCustomPresets(next);
    updateNodeConfig(id, { activePresetId: newPreset.id });
    toast.success(`Saved preset: ${name}`);
    setPresetMenuOpen(false);
  }, [id, config.systemPrompt, updateNodeConfig]);

  const handleDeletePreset = useCallback(
    (presetId: string, e: React.MouseEvent) => {
      e.stopPropagation();
      const next = deleteCustomPreset(presetId);
      setCustomPresets(next);
      if (config.activePresetId === presetId) {
        updateNodeConfig(id, { activePresetId: null });
      }
    },
    [id, config.activePresetId, updateNodeConfig],
  );

  // Dismiss the preset menu on outside click / Escape
  useEffect(() => {
    if (!presetMenuOpen) return;
    const onDocClick = () => setPresetMenuOpen(false);
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') setPresetMenuOpen(false);
    };
    const t = setTimeout(() => {
      document.addEventListener('mousedown', onDocClick);
      document.addEventListener('keydown', onKey);
    }, 0);
    return () => {
      clearTimeout(t);
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [presetMenuOpen]);

  // Right-click on selected text → offer "Create text note"
  const handleMessagesContextMenu = useCallback((e: React.MouseEvent) => {
    const sel = window.getSelection();
    const text = sel?.toString().trim() ?? '';
    if (!text) return; // let browser's default menu through when nothing is selected
    e.preventDefault();
    e.stopPropagation();
    setSelectionMenu({ x: e.clientX, y: e.clientY, text });
  }, []);

  const closeSelectionMenu = useCallback(() => setSelectionMenu(null), []);

  // Dismiss the custom menu on outside click / Escape
  useEffect(() => {
    if (!selectionMenu) return;
    const onDocClick = () => closeSelectionMenu();
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') closeSelectionMenu();
    };
    const t = setTimeout(() => {
      document.addEventListener('mousedown', onDocClick);
      document.addEventListener('keydown', onKey);
    }, 0);
    return () => {
      clearTimeout(t);
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [selectionMenu, closeSelectionMenu]);

  const createTextNoteFromSelection = useCallback(() => {
    if (!selectionMenu) return;
    const { text } = selectionMenu;
    const chatNode = useWorkflowStore.getState().nodes.find((n) => n.id === id);
    const chatX = chatNode?.position?.x ?? 0;
    const chatY = chatNode?.position?.y ?? 0;
    const chatWidth =
      (chatNode?.width as number | undefined) ??
      (chatNode?.style?.width as number | undefined) ??
      720;
    // Place right beside the chat node in flow coordinates (not screen).
    const position = { x: chatX + chatWidth + 40, y: chatY };
    const newId = addNode('text_note', position);
    updateNodeConfig(newId, { content: text });
    // Pan the viewport so the new note is visible next to the chat —
    // without this, on a zoomed-in canvas the note is created offscreen
    // and feels like nothing happened.
    setCenter(position.x + 210, position.y + 180, {
      zoom: getZoom(),
      duration: 300,
    });
    toast.success('Text note created');
    closeSelectionMenu();
    window.getSelection()?.removeAllRanges();
  }, [id, selectionMenu, addNode, updateNodeConfig, closeSelectionMenu, setCenter, getZoom]);

  // Connected upstream nodes info for sidebar
  const upstreamNodes = edges
    .filter((e) => e.target === id)
    .map((e) => nodes.find((n) => n.id === e.source))
    .filter(Boolean) as typeof nodes;
  const upstreamCount = upstreamNodes.length;

  const TYPE_ICONS: Record<string, typeof MessagesSquare> = {
    llm: MessageCircle,
    text_note: MessageCircle,
    content_reference: LinkIcon,
    media: ImageIcon,
    image_generation: ImageIcon,
    video_generation: Film,
    script_generator: MessageCircle,
    audio_generation: Mic,
  };

  const activeSidebarKey = (!activeSessionId || !sessions.some((s) => s.id === activeSessionId)) ? 'current' : activeSessionId;

  return (
    <>
      <NodeResizer
        isVisible={!!selected}
        minWidth={520}
        minHeight={420}
        maxWidth={1400}
        maxHeight={1200}
        lineClassName="!border-white/20"
        handleClassName="!w-2.5 !h-2.5 !bg-white !border !border-black !rounded-full"
      />

      {/* Fill the React Flow wrapper (which NodeResizer resizes via
          node.width/height — not style). Using w-full/h-full keeps the
          inner layout in sync with drags instead of pinning it to the
          initial 720×520. */}
      <div
        className={cn(
          'relative w-full h-full rounded-xl border bg-black text-neutral-200 transition-colors flex flex-col',
          selected ? 'border-white/30' : 'border-white/10 hover:border-white/20',
        )}
      >
        {/* Target handle (left) — rendered OUTSIDE the overflow-hidden inner
            wrapper so it stays reachable and isn't clipped by rounded corners.
            ReactFlow allows unlimited inbound edges by default. */}
        <Handle
          type="target"
          position={Position.Left}
          id="target"
          className={HANDLE_CLASS}
          style={{ ...HANDLE_STYLE, ...getHandleColorStyle('any'), top: '50%' }}
        />

        {/* Inner wrapper handles the rounded clipping so the two Handles
            above/below it extend past the node border cleanly. */}
        <div className="relative flex-1 min-h-0 flex flex-col rounded-xl overflow-hidden cursor-default">
        {/* Header — also the drag handle. Only grabbing this bar moves the
            node; body areas keep pointer/text cursors. */}
        <div className="chat-node-drag-handle flex items-center gap-2 px-3 h-10 border-b border-white/10 shrink-0 bg-black/60 cursor-grab active:cursor-grabbing">
          <MessagesSquare className="h-4 w-4 text-neutral-400 shrink-0" />
          {editingTitle ? (
            <input
              autoFocus
              value={titleDraft}
              onChange={(e) => setTitleDraft(e.target.value)}
              onBlur={commitTitle}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitTitle();
                if (e.key === 'Escape') { setTitleDraft(data.label); setEditingTitle(false); }
              }}
              className="nodrag flex-1 min-w-0 text-[12px] bg-transparent border-b border-white/20 text-neutral-100 outline-none tracking-[-0.01em]"
              onPointerDownCapture={(e) => e.stopPropagation()}
            />
          ) : (
            <button
              type="button"
              onDoubleClick={() => setEditingTitle(true)}
              onClick={(e) => e.stopPropagation()}
              className="flex-1 min-w-0 text-left text-[12px] font-medium text-neutral-200 truncate tracking-[-0.01em] hover:text-white"
              title="Double-click to rename"
            >
              {data.label}
            </button>
          )}
          <button
            type="button"
            className="nodrag text-[10px] text-neutral-500 hover:text-neutral-200 flex items-center gap-1 shrink-0"
            onClick={(e) => { e.stopPropagation(); setEditingTitle(true); }}
            onPointerDownCapture={(e) => e.stopPropagation()}
            title="Rename"
          >
            <Pencil className="h-3 w-3" />
          </button>
          <button
            type="button"
            className="nodrag text-[10px] text-neutral-500 hover:text-neutral-200 flex items-center gap-1 shrink-0"
            onClick={(e) => { e.stopPropagation(); handleNewChat(); }}
            onPointerDownCapture={(e) => e.stopPropagation()}
            title="New chat"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Body: 3 columns (rail + main) */}
        <div className="flex-1 min-h-0 grid grid-cols-[180px_minmax(0,1fr)]">
          {/* ── Left Rail ── */}
          <div
            className="nodrag nowheel border-r border-white/10 flex flex-col min-w-0 overflow-y-auto select-text"
            onPointerDownCapture={(e) => e.stopPropagation()}
          >
            {/* New Chat */}
            <div className="px-2 pt-2">
              <button
                type="button"
                onClick={handleNewChat}
                className="w-full text-[11px] px-2 py-1.5 rounded-md bg-white/5 hover:bg-white/10 border border-white/10 text-neutral-200 flex items-center gap-1.5 transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>New Chat</span>
              </button>
            </div>

            {/* Connected Data */}
            <div className="px-2 pt-3 pb-2">
              <p className="text-[9px] font-semibold text-neutral-500 uppercase tracking-widest mb-1.5 px-1">
                Connected Data
              </p>
              {upstreamNodes.length === 0 ? (
                <p className="text-[10px] text-neutral-600 italic px-1">No connected sources</p>
              ) : (
                <div className="space-y-1">
                  {upstreamNodes.map((up) => {
                    const nd = up.data as WorkflowNodeData;
                    const Icon = TYPE_ICONS[nd.type] || MessagesSquare;
                    return (
                      <div
                        key={up.id}
                        className="flex items-center gap-1.5 px-2 py-1 rounded-md bg-white/5 border border-white/10 text-[10px] min-w-0"
                      >
                        <Icon className="h-3 w-3 text-neutral-400 shrink-0" />
                        <span className="text-neutral-300 truncate">{nd.label}</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Conversations */}
            <div className="px-2 pt-2 pb-3 flex-1 min-h-0 flex flex-col">
              <p className="text-[9px] font-semibold text-neutral-500 uppercase tracking-widest mb-1.5 px-1">
                Conversations{sessions.length > 0 && <span className="text-neutral-600"> ({sessions.length})</span>}
              </p>
              <div className="space-y-0.5 overflow-y-auto">
                {/* Current active */}
                <div
                  className={cn(
                    'flex items-center gap-1.5 px-2 py-1.5 rounded-md text-[10px] cursor-default',
                    activeSidebarKey === 'current'
                      ? 'bg-white/10 text-neutral-100 font-medium'
                      : 'text-neutral-400',
                  )}
                >
                  <MessageCircle className="h-3 w-3 shrink-0" />
                  <span className="truncate">
                    {config.messages.length > 0 ? generateSessionTitle(config.messages) : 'New Chat'}
                  </span>
                </div>

                {/* Saved sessions */}
                {sessions.map((s) => (
                  <SessionRow
                    key={s.id}
                    session={s}
                    active={s.id === activeSessionId}
                    onSwitch={() => handleSwitchSession(s)}
                    onDelete={(e) => handleDeleteSession(s.id, e)}
                    onRename={(title) => handleRenameSession(s.id, title)}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* ── Main Pane ── */}
          {/* min-h-0 is critical: without it the grid cell's implicit
              min-height:auto lets the messages list push the pane past its
              track, so the inner overflow-y-auto never activates. */}
          <div className="relative flex flex-col min-w-0 min-h-0">
            {/* Messages */}
            <div
              ref={messagesScrollRef}
              className="nodrag nowheel flex-1 overflow-y-auto min-h-0 px-4 py-4 space-y-4 chat-selectable"
              onPointerDownCapture={(e) => e.stopPropagation()}
              onWheelCapture={(e) => e.stopPropagation()}
              onContextMenu={handleMessagesContextMenu}
            >
              {/* Empty state */}
              {config.messages.length === 0 && !isStreaming && (
                <div className="h-full flex flex-col items-center justify-center text-center py-6 select-text">
                  <p className="text-[14px] font-medium text-neutral-200 tracking-[-0.01em]">
                    How can I help you?
                  </p>
                  <p className="text-[11px] text-neutral-500 mt-1 max-w-[320px]">
                    {upstreamCount > 0
                      ? `Connected to ${upstreamCount} source${upstreamCount !== 1 ? 's' : ''}. Ask anything about your data.`
                      : 'Connect data nodes or just start chatting.'}
                  </p>
                </div>
              )}

              {config.messages.map((msg, i) => (
                <MessageRow
                  key={i}
                  index={i}
                  msg={msg}
                  roleLabel={msg.role === 'user' ? 'You' : modelLabel}
                  onRegenerate={msg.role === 'assistant' ? () => handleRegenerate(i) : undefined}
                />
              ))}

              {isStreaming && (
                <div className="flex gap-2.5 items-start">
                  <Avatar role="assistant" />
                  <div className="flex items-center gap-2 text-[12px] text-neutral-500 pt-1">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>{isGathering ? 'Gathering context…' : 'Thinking…'}</span>
                    <button
                      className="ml-2 text-[10px] text-neutral-400 hover:text-neutral-100 underline underline-offset-2"
                      onClick={() => abortCtrlRef.current?.abort()}
                      onPointerDownCapture={(e) => e.stopPropagation()}
                    >
                      stop
                    </button>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Scroll-to-bottom */}
            {showScrollBtn && (
              <button
                type="button"
                className="nodrag absolute right-3 bottom-[168px] w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 border border-white/10 flex items-center justify-center transition-colors"
                onClick={(e) => {
                  e.stopPropagation();
                  const el = messagesScrollRef.current;
                  if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
                }}
                onPointerDownCapture={(e) => e.stopPropagation()}
                title="Scroll to bottom"
              >
                <ChevronDown className="h-3.5 w-3.5 text-neutral-200" />
              </button>
            )}

            {/* Bottom input stack */}
            <div
              className="shrink-0 border-t border-white/10 p-2.5 bg-black space-y-2"
              onPointerDownCapture={(e) => e.stopPropagation()}
            >
              {/* Quick-action chips */}
              <div className="nodrag nowheel flex flex-wrap gap-1.5">
                {QUICK_ACTIONS.map((a) => (
                  <button
                    key={a.label}
                    type="button"
                    disabled={isStreaming}
                    className="text-[10px] px-2 py-1 rounded-full border border-white/10 bg-white/5 text-neutral-300 hover:bg-white/10 hover:text-neutral-100 disabled:opacity-50 transition-colors"
                    onClick={() => handleSend(a.prompt)}
                  >
                    {a.label}
                  </button>
                ))}
              </div>

              {/* Active preset pill — click × to clear */}
              {activePreset && (
                <div className="nodrag flex items-center gap-1">
                  <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-violet-500/15 border border-violet-400/30 text-violet-200">
                    <Sparkles className="h-2.5 w-2.5" />
                    <span>{activePreset.name}</span>
                    <button
                      type="button"
                      onClick={clearPreset}
                      onPointerDownCapture={(e) => e.stopPropagation()}
                      className="ml-0.5 text-violet-300 hover:text-white"
                      title="Clear preset"
                    >
                      <XIcon className="h-2.5 w-2.5" />
                    </button>
                  </span>
                </div>
              )}

              {/* Pending attachments */}
              {pendingAttachments.length > 0 && (
                <div className="nodrag flex flex-wrap gap-1.5">
                  {pendingAttachments.map((att, i) => (
                    <div key={i} className="relative group">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={att.url} alt="" className="h-12 w-12 object-cover rounded border border-white/10" />
                      <button
                        type="button"
                        onClick={() => setPendingAttachments((prev) => prev.filter((_, idx) => idx !== i))}
                        className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-black border border-white/20 flex items-center justify-center opacity-0 group-hover:opacity-100"
                      >
                        <XIcon className="h-2.5 w-2.5 text-neutral-200" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Slash menu */}
              {slashOpen && (
                <div className="nodrag nowheel rounded-md border border-white/10 bg-black/90 shadow-lg overflow-hidden">
                  {SLASH_COMMANDS.filter((c) =>
                    c.cmd.startsWith(input.split(/\s+/)[0]),
                  ).map((c) => (
                    <button
                      key={c.cmd}
                      type="button"
                      onClick={() => {
                        setInput('');
                        setSlashOpen(false);
                        if (c.action === 'clear') updateNodeConfig(id, { messages: [] });
                        else if (c.action === 'copy') {
                          const t = config.messages.map((m) => `${m.role === 'user' ? 'You' : 'Assistant'}: ${m.content}`).join('\n\n');
                          navigator.clipboard.writeText(t);
                          toast.success('Thread copied');
                        } else if (c.action === 'prompt' && c.prompt) handleSend(c.prompt);
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-1.5 text-[11px] text-neutral-200 hover:bg-white/10 text-left"
                    >
                      <Slash className="h-3 w-3 text-neutral-500" />
                      <span className="font-mono text-neutral-400 w-28 shrink-0">{c.cmd}</span>
                      <span className="truncate">{c.label}</span>
                    </button>
                  ))}
                </div>
              )}

              {/* Input row */}
              <div className="nodrag flex items-end gap-2 rounded-lg border border-white/10 bg-white/5 px-2 py-1.5">
                <textarea
                  ref={textareaRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder={isImageGenMode ? 'Describe the image to generate…' : 'Ask anything or press / for actions'}
                  rows={1}
                  disabled={isStreaming}
                  className="flex-1 min-w-0 text-[12px] bg-transparent text-neutral-100 placeholder:text-neutral-500 outline-none resize-none leading-relaxed py-1 tracking-[-0.01em] disabled:opacity-60"
                  style={{ minHeight: 24, maxHeight: 140 }}
                />
                {/* Mic */}
                <button
                  type="button"
                  disabled={isTranscribing}
                  onClick={isRecording ? stopRecording : startRecording}
                  className={cn(
                    'shrink-0 w-7 h-7 rounded-md flex items-center justify-center transition-colors',
                    isRecording
                      ? 'bg-red-500 text-white animate-pulse'
                      : 'text-neutral-400 hover:text-neutral-100 hover:bg-white/10',
                  )}
                  title={isRecording ? 'Stop recording' : 'Voice input (Whisper)'}
                >
                  {isTranscribing ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : isRecording ? (
                    <Square className="h-3.5 w-3.5" />
                  ) : (
                    <Mic className="h-3.5 w-3.5" />
                  )}
                </button>
                {/* Send */}
                <button
                  type="button"
                  onClick={() => handleSend()}
                  disabled={(!input.trim() && pendingAttachments.length === 0) || isStreaming}
                  className={cn(
                    'shrink-0 w-7 h-7 rounded-md flex items-center justify-center transition-colors',
                    (input.trim() || pendingAttachments.length > 0) && !isStreaming
                      ? 'bg-white text-black hover:bg-neutral-200'
                      : 'bg-white/10 text-neutral-500',
                  )}
                  title="Send"
                >
                  <Send className="h-3.5 w-3.5" />
                </button>
              </div>

              {/* Controls row */}
              <div className="nodrag flex items-center gap-1.5 flex-wrap">
                {/* Attach */}
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={!supportsVision || isUploading || isStreaming}
                  className={cn(
                    'text-[10px] h-6 px-2 rounded-md border border-white/10 flex items-center gap-1 transition-colors',
                    supportsVision ? 'bg-white/5 text-neutral-300 hover:bg-white/10' : 'bg-white/5 text-neutral-600 cursor-not-allowed',
                  )}
                  title={supportsVision ? 'Attach image' : 'Model does not support images'}
                >
                  {isUploading ? <Loader2 className="h-3 w-3 animate-spin" /> : <Paperclip className="h-3 w-3" />}
                  <span>Attach</span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) onAttachImage(f);
                    e.target.value = '';
                  }}
                />

                {/* Model picker */}
                <div className="relative">
                  <select
                    value={`${config.provider}:${config.model}`}
                    onChange={handleModelChange}
                    className="nodrag text-[10px] h-6 pr-6 pl-2 rounded-md border border-white/10 bg-white/5 text-neutral-300 hover:bg-white/10 outline-none appearance-none cursor-pointer"
                  >
                    {Object.entries(LLM_MODELS).map(([provider, models]) => (
                      <optgroup key={provider} label={provider === 'anthropic' ? 'Anthropic' : 'OpenAI'}>
                        {models.map((m) => (
                          <option key={m.value} value={`${provider}:${m.value}`} className="bg-black">
                            {m.label}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                  <ChevronDown className="h-3 w-3 text-neutral-500 absolute right-1 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>

                {/* Deep Think */}
                <button
                  type="button"
                  disabled={!supportsThinking}
                  onClick={() => updateNodeConfig(id, { deepThink: !config.deepThink })}
                  className={cn(
                    'text-[10px] h-6 px-2 rounded-md border flex items-center gap-1 transition-colors',
                    !supportsThinking && 'opacity-50 cursor-not-allowed',
                    config.deepThink && supportsThinking
                      ? 'bg-white text-black border-white'
                      : 'bg-white/5 text-neutral-300 border-white/10 hover:bg-white/10',
                  )}
                  title={supportsThinking ? 'Extended thinking' : 'Only Claude 4+ models'}
                >
                  <Brain className="h-3 w-3" />
                  <span>Deep Think</span>
                </button>

                {/* Web Search */}
                <button
                  type="button"
                  disabled={!supportsSearch}
                  onClick={() => updateNodeConfig(id, { webSearch: !config.webSearch })}
                  className={cn(
                    'text-[10px] h-6 px-2 rounded-md border flex items-center gap-1 transition-colors',
                    !supportsSearch && 'opacity-50 cursor-not-allowed',
                    config.webSearch && supportsSearch
                      ? 'bg-white text-black border-white'
                      : 'bg-white/5 text-neutral-300 border-white/10 hover:bg-white/10',
                  )}
                  title={supportsSearch ? 'Web search (Anthropic)' : 'Only Claude models support native web search'}
                >
                  <Globe className="h-3 w-3" />
                  <span>Search</span>
                </button>

                {/* Create Image */}
                <button
                  type="button"
                  onClick={() => {
                    setIsImageGenMode((v) => !v);
                    textareaRef.current?.focus();
                  }}
                  className={cn(
                    'text-[10px] h-6 px-2 rounded-md border flex items-center gap-1 transition-colors',
                    isImageGenMode
                      ? 'bg-white text-black border-white'
                      : 'bg-white/5 text-neutral-300 border-white/10 hover:bg-white/10',
                  )}
                  title="Generate an image inline"
                >
                  <Wand2 className="h-3 w-3" />
                  <span>Create Image</span>
                </button>

                {/* Preset picker */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setPresetMenuOpen((v) => !v);
                    }}
                    onPointerDownCapture={(e) => e.stopPropagation()}
                    className={cn(
                      'text-[10px] h-6 px-2 rounded-md border flex items-center gap-1 transition-colors',
                      activePreset
                        ? 'bg-violet-500/20 text-violet-100 border-violet-400/30'
                        : 'bg-white/5 text-neutral-300 border-white/10 hover:bg-white/10',
                    )}
                    title="Load a preset system prompt"
                  >
                    <Sparkles className="h-3 w-3" />
                    <span>Preset</span>
                    <ChevronDown className="h-3 w-3" />
                  </button>

                  {presetMenuOpen && (
                    <div
                      className="nodrag nowheel absolute bottom-full mb-1 left-0 z-50 min-w-[240px] rounded-md border border-white/10 bg-black/95 shadow-xl py-1"
                      onMouseDown={(e) => e.stopPropagation()}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="px-2.5 py-1 text-[9px] font-semibold text-neutral-500 uppercase tracking-widest">
                        Built-in
                      </div>
                      {BUILT_IN_CHAT_PRESETS.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => applyPreset(p)}
                          className={cn(
                            'w-full flex items-center gap-2 px-2.5 py-1.5 text-[11px] text-left hover:bg-white/10 cursor-pointer',
                            config.activePresetId === p.id
                              ? 'text-violet-200'
                              : 'text-neutral-200',
                          )}
                        >
                          <Sparkles className="h-3 w-3 text-neutral-400 shrink-0" />
                          <span className="truncate flex-1">{p.name}</span>
                          {config.activePresetId === p.id && (
                            <Check className="h-3 w-3 text-violet-300 shrink-0" />
                          )}
                        </button>
                      ))}

                      {customPresets.length > 0 && (
                        <>
                          <div className="px-2.5 py-1 mt-0.5 text-[9px] font-semibold text-neutral-500 uppercase tracking-widest border-t border-white/5">
                            Your presets
                          </div>
                          {customPresets.map((p) => (
                            <div
                              key={p.id}
                              className={cn(
                                'group w-full flex items-center gap-2 px-2.5 py-1.5 text-[11px] text-left hover:bg-white/10 cursor-pointer',
                                config.activePresetId === p.id
                                  ? 'text-violet-200'
                                  : 'text-neutral-200',
                              )}
                              onClick={() => applyPreset(p)}
                            >
                              <Sparkles className="h-3 w-3 text-neutral-400 shrink-0" />
                              <span className="truncate flex-1">{p.name}</span>
                              {config.activePresetId === p.id && (
                                <Check className="h-3 w-3 text-violet-300 shrink-0" />
                              )}
                              <button
                                type="button"
                                onClick={(e) => handleDeletePreset(p.id, e)}
                                className="opacity-0 group-hover:opacity-100 text-neutral-500 hover:text-red-400 shrink-0"
                                title="Delete preset"
                              >
                                <Trash2 className="h-2.5 w-2.5" />
                              </button>
                            </div>
                          ))}
                        </>
                      )}

                      <div className="border-t border-white/5 mt-0.5">
                        <button
                          type="button"
                          onClick={handleSaveCurrentAsPreset}
                          className="w-full flex items-center gap-2 px-2.5 py-1.5 text-[11px] text-neutral-300 hover:bg-white/10 cursor-pointer"
                        >
                          <Plus className="h-3 w-3 text-neutral-400" />
                          <span>Save current as preset…</span>
                        </button>
                        {activePreset && (
                          <button
                            type="button"
                            onClick={clearPreset}
                            className="w-full flex items-center gap-2 px-2.5 py-1.5 text-[11px] text-neutral-400 hover:bg-white/10 cursor-pointer"
                          >
                            <XIcon className="h-3 w-3" />
                            <span>Clear active preset</span>
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        </div>{/* end inner overflow-hidden wrapper */}

        {/* Execution status badge */}
        {nodeStatus && nodeStatus !== 'pending' && (
          <div
            className={cn(
              'absolute -top-2 -right-2 w-5 h-5 rounded-full flex items-center justify-center shadow-sm border-2 border-black z-30',
              nodeStatus === 'completed' && 'bg-green-500',
              nodeStatus === 'failed' && 'bg-red-500',
              (nodeStatus === 'running' || nodeStatus === 'polling') && 'bg-blue-500',
            )}
          >
            {nodeStatus === 'completed' && <Check className="h-3 w-3 text-white" />}
            {nodeStatus === 'failed' && <XIcon className="h-3 w-3 text-white" />}
            {(nodeStatus === 'running' || nodeStatus === 'polling') && (
              <Loader2 className="h-3 w-3 text-white animate-spin" />
            )}
          </div>
        )}

        {/* Source handle — outside inner wrapper so it isn't clipped */}
        <Handle
          type="source"
          position={Position.Right}
          id="circle-handle"
          className={HANDLE_CLASS}
          style={{ ...HANDLE_STYLE, ...getHandleColorStyle('text'), top: '50%' }}
        />
      </div>

      {/* Selection context menu — portaled to document.body so it escapes
          React Flow's transformed viewport (which breaks position:fixed)
          and is outside the node's pointer-event pipeline. */}
      {selectionMenu && typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed z-[9999] min-w-[180px] rounded-md border border-white/10 bg-black/95 shadow-xl py-1"
            style={{ left: selectionMenu.x, top: selectionMenu.y }}
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={createTextNoteFromSelection}
              className="w-full flex items-center gap-2 px-2.5 py-1.5 text-[11px] text-neutral-200 hover:bg-white/10 text-left cursor-pointer"
            >
              <Plus className="h-3 w-3 text-neutral-400" />
              <span>Create text note from selection</span>
            </button>
          </div>,
          document.body,
        )}
    </>
  );
}

// ─── Subcomponents ─────────────────────────────────────────────────────────

function Avatar({ role }: { role: 'user' | 'assistant' }) {
  return (
    <div
      className={cn(
        'shrink-0 w-7 h-7 rounded-full flex items-center justify-center mt-0.5 border',
        role === 'user' ? 'bg-white/10 border-white/10' : 'bg-white/5 border-white/10',
      )}
    >
      {role === 'user' ? (
        <User className="h-3.5 w-3.5 text-neutral-400" />
      ) : (
        <Bot className="h-3.5 w-3.5 text-neutral-300" />
      )}
    </div>
  );
}

function MessageRow({
  index,
  msg,
  roleLabel,
  onRegenerate,
}: {
  index: number;
  msg: ChatMessage;
  roleLabel: string;
  onRegenerate?: () => void;
}) {
  return (
    <div className="flex gap-2.5 items-start group" data-msg-index={index}>
      <Avatar role={msg.role} />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5 mb-0.5">
          <p className="text-[10px] font-medium text-neutral-500">{roleLabel}</p>
          <button
            onClick={(e) => {
              e.stopPropagation();
              navigator.clipboard.writeText(msg.content);
              toast.success('Copied');
            }}
            onPointerDownCapture={(e) => e.stopPropagation()}
            className="opacity-0 group-hover:opacity-100 w-4 h-4 flex items-center justify-center text-neutral-500 hover:text-neutral-200 transition-all"
            title="Copy message"
          >
            <Copy className="h-2.5 w-2.5" />
          </button>
          {onRegenerate && (
            <button
              onClick={(e) => { e.stopPropagation(); onRegenerate(); }}
              onPointerDownCapture={(e) => e.stopPropagation()}
              className="opacity-0 group-hover:opacity-100 w-4 h-4 flex items-center justify-center text-neutral-500 hover:text-neutral-200 transition-all"
              title="Regenerate response"
            >
              <RotateCcw className="h-2.5 w-2.5" />
            </button>
          )}
        </div>

        {/* Attachments */}
        {msg.attachments && msg.attachments.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mb-1.5">
            {msg.attachments.map((a, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={i} src={a.url} alt="" className="h-20 max-w-[200px] rounded border border-white/10 object-cover" />
            ))}
          </div>
        )}

        {/* Body */}
        {msg.role === 'user' ? (
          <div className="chat-selectable text-[12px] leading-relaxed text-neutral-200 break-words whitespace-pre-wrap tracking-[-0.01em]">
            {msg.content}
          </div>
        ) : (
          <div className="chat-selectable text-[12px] leading-relaxed text-neutral-200 break-words tracking-[-0.01em] prose prose-sm prose-invert max-w-none prose-p:my-1 prose-headings:my-1.5 prose-headings:text-neutral-100 prose-ul:my-1 prose-ol:my-1 prose-li:my-0.5 prose-code:text-neutral-200 prose-code:bg-white/10 prose-code:px-1 prose-code:py-0.5 prose-code:rounded prose-code:text-[11px] prose-code:before:content-none prose-code:after:content-none prose-pre:bg-neutral-900 prose-pre:rounded-md prose-pre:text-[11px] prose-pre:my-2 prose-pre:border prose-pre:border-white/10 prose-pre:overflow-x-auto prose-a:text-neutral-100 prose-a:underline prose-strong:text-neutral-100 prose-blockquote:border-white/20 prose-blockquote:text-neutral-300 prose-hr:border-white/10">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{msg.content}</ReactMarkdown>
          </div>
        )}

        {/* Generated image */}
        {msg.generatedImageUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={msg.generatedImageUrl}
            alt="Generated"
            className="mt-2 max-w-[320px] rounded-md border border-white/10"
          />
        )}

        {/* Thinking trace (collapsible) */}
        {msg.thinking && (
          <details className="mt-1.5 select-text" onClick={(e) => e.stopPropagation()}>
            <summary className="text-[10px] text-neutral-500 cursor-pointer hover:text-neutral-200">
              Thinking trace
            </summary>
            <pre className="mt-1 text-[10px] text-neutral-400 whitespace-pre-wrap bg-white/5 border border-white/10 rounded-md p-2 max-h-40 overflow-y-auto nowheel">
              {msg.thinking}
            </pre>
          </details>
        )}

        {/* Web search sources */}
        {msg.sources && msg.sources.length > 0 && (
          <div className="mt-1.5 flex flex-wrap gap-1">
            {msg.sources.map((s, i) => (
              <a
                key={i}
                href={s.url}
                target="_blank"
                rel="noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="text-[10px] px-1.5 py-0.5 rounded border border-white/10 bg-white/5 text-neutral-300 hover:bg-white/10 truncate max-w-[220px]"
                title={s.url}
              >
                {s.title || new URL(s.url).hostname}
              </a>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function SessionRow({
  session,
  active,
  onSwitch,
  onDelete,
  onRename,
}: {
  session: ChatSession;
  active: boolean;
  onSwitch: () => void;
  onDelete: (e: React.MouseEvent) => void;
  onRename: (title: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(session.title);
  const prevTitleRef = useRef(session.title);
  if (prevTitleRef.current !== session.title && !editing) {
    prevTitleRef.current = session.title;
    setDraft(session.title);
  }

  const commit = () => {
    setEditing(false);
    onRename(draft);
  };

  return (
    <div
      className={cn(
        'group flex items-center gap-1.5 px-2 py-1.5 rounded-md text-[10px] cursor-pointer transition-colors min-w-0',
        active ? 'bg-white/10 text-neutral-100 font-medium' : 'text-neutral-400 hover:bg-white/5',
      )}
      onClick={(e) => { e.stopPropagation(); if (!editing) onSwitch(); }}
      onDoubleClick={(e) => { e.stopPropagation(); setEditing(true); }}
    >
      <MessageCircle className="h-3 w-3 shrink-0" />
      {editing ? (
        <input
          autoFocus
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commit();
            if (e.key === 'Escape') { setDraft(session.title); setEditing(false); }
          }}
          className="nodrag flex-1 min-w-0 bg-transparent border-b border-white/20 text-neutral-100 outline-none"
          onPointerDownCapture={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
        />
      ) : (
        <span className="truncate flex-1">{session.title}</span>
      )}
      {!editing && (
        <button
          onClick={onDelete}
          onPointerDownCapture={(e) => e.stopPropagation()}
          className="opacity-0 group-hover:opacity-100 w-4 h-4 rounded flex items-center justify-center text-neutral-500 hover:text-red-400 transition-all shrink-0"
          title="Delete session"
        >
          <Trash2 className="h-2.5 w-2.5" />
        </button>
      )}
    </div>
  );
}
