'use client';

import { useState, useCallback, useRef, useEffect } from 'react';
import { MessagesSquare, Send, Loader2, Trash2, X, ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useWorkflowStore } from '@/lib/workflows/store';
import { LLM_MODELS } from '@/lib/workflows/constants';
import type { WorkflowNodeData, ChatNodeConfig } from '@/lib/workflows/types';
import { toast } from 'sonner';

export function ChatSidePanel() {
  const chatPanelNodeId = useWorkflowStore((s) => s.chatPanelNodeId);
  const closeChatPanel = useWorkflowStore((s) => s.closeChatPanel);
  const nodes = useWorkflowStore((s) => s.nodes);
  const edges = useWorkflowStore((s) => s.edges);
  const updateNodeConfig = useWorkflowStore((s) => s.updateNodeConfig);
  const executeSingleNode = useWorkflowStore((s) => s.executeSingleNode);

  const node = nodes.find((n) => n.id === chatPanelNodeId);
  const config = node ? (node.data.config as ChatNodeConfig) : null;

  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [isGathering, setIsGathering] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Auto-scroll to bottom when messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [config?.messages]);

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 120)}px`;
    }
  }, [input]);

  // Gather context from connected upstream nodes
  const getFlowContext = useCallback(async () => {
    if (!chatPanelNodeId) return '';

    const incomingEdges = edges.filter((e) => e.target === chatPanelNodeId);
    const upstreamIds = incomingEdges.map((e) => e.source);
    const contextParts: string[] = [];

    for (const upId of upstreamIds) {
      const upNode = nodes.find((n) => n.id === upId);
      if (!upNode) continue;

      const nodeData = upNode.data as WorkflowNodeData;

      // Check if this node has already been executed
      let currentExec = useWorkflowStore.getState().execution;
      let nodeOutput = currentExec?.nodeStates?.[upId]?.output;
      const nodeStatus = currentExec?.nodeStates?.[upId]?.status;

      // Auto-execute upstream node if it hasn't run yet
      if (!nodeOutput && nodeStatus !== 'running' && nodeStatus !== 'polling') {
        if (nodeData.type === 'text_note') {
          const tnConfig = nodeData.config as { content?: string };
          if (tnConfig.content) {
            contextParts.push(`[${nodeData.label}]: ${tnConfig.content}`);
          }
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

      // Use execution output as context
      if (nodeOutput) {
        const out = nodeOutput as Record<string, unknown>;
        if (nodeData.type === 'content_reference') {
          const parts: string[] = [];
          if (typeof out.title === 'string' && out.title) parts.push(`Title: ${out.title}`);
          if (typeof out.summary === 'string' && out.summary) parts.push(`Summary: ${out.summary}`);
          if (typeof out.transcript === 'string' && out.transcript) parts.push(`Transcript: ${out.transcript}`);
          if (typeof out.text === 'string' && out.text && !out.transcript) parts.push(`Content: ${out.text}`);
          if (parts.length > 0) {
            contextParts.push(`[${nodeData.label}]:\n${parts.join('\n')}`);
          }
        } else {
          if (typeof out.text === 'string' && out.text) contextParts.push(`[${nodeData.label} Output]: ${out.text}`);
          if (typeof out.script === 'string' && out.script) contextParts.push(`[${nodeData.label} Script]: ${out.script}`);
          if (typeof out.transcript === 'string' && out.transcript) contextParts.push(`[${nodeData.label} Transcript]: ${out.transcript}`);
          if (typeof out.prompt === 'string' && out.prompt) contextParts.push(`[${nodeData.label} Generated Prompt]: ${out.prompt}`);
        }
      } else {
        // Fallback: use config data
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
  }, [chatPanelNodeId, nodes, edges, executeSingleNode]);

  const handleSend = useCallback(async () => {
    if (!input.trim() || isStreaming || !chatPanelNodeId || !config) return;

    const userMessage = input.trim();
    setInput('');
    setIsStreaming(true);
    setIsGathering(true);

    const updatedMessages = [
      ...config.messages,
      { role: 'user' as const, content: userMessage },
    ];
    updateNodeConfig(chatPanelNodeId, { messages: updatedMessages });

    try {
      const flowContext = await getFlowContext();
      setIsGathering(false);

      let systemPrompt = config.systemPrompt || '';
      if (flowContext) {
        systemPrompt += `\n\n--- Connected Flow Data ---\n${flowContext}\n--- End Flow Data ---`;
      }

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 60_000);

      let response: Response;
      try {
        response = await fetch('/api/chat', {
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
            })),
          }),
        });
      } finally {
        clearTimeout(timeoutId);
      }

      if (!response.ok) {
        const errBody = await response.text().catch(() => '');
        throw new Error(`Chat API error: ${response.status} ${errBody}`);
      }

      const result = await response.json();
      const assistantMessage = result.text || result.content || 'No response received.';

      updateNodeConfig(chatPanelNodeId, {
        messages: [
          ...updatedMessages,
          { role: 'assistant' as const, content: assistantMessage },
        ],
      });
    } catch (err) {
      toast.error(`Chat error: ${err instanceof Error ? err.message : String(err)}`);
      updateNodeConfig(chatPanelNodeId, { messages: config.messages });
    } finally {
      setIsStreaming(false);
      setIsGathering(false);
    }
  }, [input, isStreaming, config, chatPanelNodeId, updateNodeConfig, getFlowContext]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        handleSend();
      }
    },
    [handleSend],
  );

  const clearMessages = useCallback(() => {
    if (chatPanelNodeId) {
      updateNodeConfig(chatPanelNodeId, { messages: [] });
    }
  }, [chatPanelNodeId, updateNodeConfig]);

  if (!node || !config) return null;

  // Model display
  const allModels = [...(LLM_MODELS[config.provider] || [])];
  const modelLabel = allModels.find((m) => m.value === config.model)?.label || config.model;

  // Count connected upstream nodes
  const upstreamCount = edges.filter((e) => e.target === chatPanelNodeId).length;

  return (
    <div className="h-full w-[420px] bg-[#1e1e1e] border-l border-[#333] flex flex-col shrink-0">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-[#333]">
        <div className="flex items-center gap-2 min-w-0">
          <MessagesSquare className="h-4 w-4 text-violet-600 shrink-0" />
          <span className="text-sm font-semibold text-gray-900 truncate">Chat</span>
          {upstreamCount > 0 && (
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-violet-50 text-violet-600 font-medium">
              {upstreamCount} source{upstreamCount !== 1 ? 's' : ''}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1">
          {config.messages.length > 0 && (
            <button
              onClick={clearMessages}
              className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-md transition-colors"
              title="Clear chat"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            onClick={closeChatPanel}
            className="p-1.5 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-md transition-colors"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Model selector */}
      <div className="px-4 py-2 border-b border-gray-100">
        <select
          value={`${config.provider}:${config.model}`}
          onChange={(e) => {
            const [provider, ...rest] = e.target.value.split(':');
            const model = rest.join(':');
            if (chatPanelNodeId) {
              updateNodeConfig(chatPanelNodeId, { provider: provider as 'anthropic' | 'openai', model });
            }
          }}
          className="w-full text-[12px] bg-gray-50 border border-[#333] rounded-md px-2.5 py-1.5 text-gray-700 outline-none focus:border-violet-400"
        >
          {Object.entries(LLM_MODELS).map(([provider, models]) => (
            <optgroup key={provider} label={provider === 'anthropic' ? 'Anthropic' : 'OpenAI'}>
              {models.map((m) => (
                <option key={m.value} value={`${provider}:${m.value}`}>
                  {m.label}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </div>

      {/* Messages area */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
        {config.messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full text-center py-12">
            <MessagesSquare className="h-8 w-8 text-gray-200 mb-3" />
            <p className="text-sm font-medium text-gray-400">Ask anything...</p>
            <p className="text-[11px] text-gray-300 mt-1 max-w-[240px]">
              Connect data source nodes to provide context for your conversation
            </p>
          </div>
        )}
        {config.messages.map((msg, i) => (
          <div
            key={i}
            className={cn(
              'text-[13px] px-3 py-2 rounded-xl leading-relaxed break-words whitespace-pre-wrap',
              msg.role === 'user'
                ? 'bg-violet-50 text-violet-900 ml-8'
                : 'bg-gray-50 border border-gray-100 text-gray-700 mr-4',
            )}
          >
            {msg.content}
          </div>
        ))}
        {isStreaming && (
          <div className="flex items-center gap-2 px-3 py-2 text-[12px] text-gray-400">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            <span>{isGathering ? 'Gathering context from connected nodes...' : 'Thinking...'}</span>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input area */}
      <div className="border-t border-[#333] px-4 py-3">
        <div className="flex items-end gap-2">
          <textarea
            ref={textareaRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask anything..."
            rows={1}
            className="flex-1 text-[13px] bg-gray-50 border border-[#333] rounded-xl px-3 py-2 text-gray-700 placeholder:text-gray-400 outline-none focus:border-violet-400 focus:bg-[#1e1e1e] resize-none leading-relaxed"
            style={{ minHeight: '38px', maxHeight: '120px' }}
          />
          <button
            onClick={handleSend}
            disabled={!input.trim() || isStreaming}
            className={cn(
              'shrink-0 w-9 h-9 rounded-xl flex items-center justify-center transition-colors',
              input.trim() && !isStreaming
                ? 'bg-violet-600 text-white hover:bg-violet-500'
                : 'bg-gray-100 text-gray-300',
            )}
          >
            <Send className="h-4 w-4" />
          </button>
        </div>
        <div className="flex items-center justify-between mt-2">
          <span className="text-[10px] text-gray-300">{modelLabel}</span>
          <span className="text-[10px] text-gray-300">
            {config.messages.length > 0 ? `${config.messages.length} messages` : ''}
          </span>
        </div>
      </div>
    </div>
  );
}
