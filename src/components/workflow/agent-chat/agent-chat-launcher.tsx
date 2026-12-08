'use client';

import { useEffect } from 'react';
import { Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAgentChatStore } from './use-agent-chat-store';

/**
 * Floating pill in the bottom-right of the canvas that opens the agent chat panel.
 * Also wires the global Cmd+K / Ctrl+K hotkey to toggle the panel.
 */
export function AgentChatLauncher() {
  const isOpen = useAgentChatStore((s) => s.isOpen);
  const toggle = useAgentChatStore((s) => s.toggle);
  const open = useAgentChatStore((s) => s.open);

  // Cmd+K (or Ctrl+K on non-mac) toggles the panel from anywhere on the page.
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const meta = e.metaKey || e.ctrlKey;
      if (!meta) return;
      if (e.key.toLowerCase() === 'k') {
        // Don't hijack inputs that already use ⌘K (e.g. browser's own omnibox).
        // We intentionally still capture inside the React Flow canvas — no
        // inputs there steal it.
        e.preventDefault();
        toggle();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [toggle]);

  if (isOpen) return null;

  return (
    <button
      type="button"
      onClick={open}
      title="Open agent chat (⌘K)"
      className={cn(
        'fixed bottom-5 right-5 z-50',
        'h-11 px-4 rounded-full flex items-center gap-2',
        'bg-gradient-to-br from-[#C15F3C] to-[#A8512F] text-white',
        'shadow-[0_8px_24px_-6px_rgba(193,95,60,0.45)]',
        'hover:brightness-110 active:brightness-95 transition-all',
      )}
    >
      <Sparkles className="h-4 w-4" />
      <span className="text-[12px] font-semibold tracking-tight">Agent</span>
      <span className="ml-1 text-[10px] opacity-70 font-mono px-1.5 py-0.5 rounded bg-black/25">
        ⌘K
      </span>
    </button>
  );
}
