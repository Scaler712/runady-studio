import { useEffect, useCallback } from 'react';

interface ShortcutConfig {
  key: string;
  metaKey?: boolean;
  ctrlKey?: boolean;
  shiftKey?: boolean;
  altKey?: boolean;
  action: () => void;
  description?: string;
}

export function useKeyboardShortcuts(shortcuts: ShortcutConfig[]) {
  const handleKeyDown = useCallback((event: KeyboardEvent) => {
    // Don't trigger shortcuts when typing in inputs
    const target = event.target as HTMLElement;
    if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable) {
      // Allow Escape key in inputs
      if (event.key !== 'Escape') return;
    }

    for (const shortcut of shortcuts) {
      const metaMatch = shortcut.metaKey ? (event.metaKey || event.ctrlKey) : true;
      const ctrlMatch = shortcut.ctrlKey ? event.ctrlKey : true;
      const shiftMatch = shortcut.shiftKey ? event.shiftKey : !event.shiftKey;
      const altMatch = shortcut.altKey ? event.altKey : !event.altKey;
      
      if (
        event.key.toLowerCase() === shortcut.key.toLowerCase() &&
        metaMatch &&
        ctrlMatch &&
        shiftMatch &&
        altMatch
      ) {
        event.preventDefault();
        shortcut.action();
        break;
      }
    }
  }, [shortcuts]);

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);
}

// Common shortcuts for generate pages
export function useGenerateShortcuts(options: {
  onGenerate?: () => void;
  onReset?: () => void;
  onDownload?: () => void;
}) {
  const shortcuts: ShortcutConfig[] = [];

  if (options.onGenerate) {
    shortcuts.push({
      key: 'Enter',
      metaKey: true,
      action: options.onGenerate,
      description: 'Generate',
    });
  }

  if (options.onReset) {
    shortcuts.push({
      key: 'r',
      metaKey: true,
      shiftKey: true,
      action: options.onReset,
      description: 'Reset',
    });
  }

  if (options.onDownload) {
    shortcuts.push({
      key: 's',
      metaKey: true,
      action: options.onDownload,
      description: 'Download',
    });
  }

  useKeyboardShortcuts(shortcuts);
}
