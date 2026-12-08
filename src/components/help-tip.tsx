'use client';

import { useState } from 'react';
import { HelpCircle, X } from 'lucide-react';

interface HelpTipProps {
  title: string;
  children: React.ReactNode;
  className?: string;
}

export function HelpTip({ title, children, className = '' }: HelpTipProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className={`relative inline-block ${className}`}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="p-1 text-gray-400 hover:text-gray-600 rounded-full hover:bg-gray-100 transition-colors"
        aria-label="Help"
      >
        <HelpCircle className="h-4 w-4" />
      </button>

      {isOpen && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setIsOpen(false)}
          />
          <div className="absolute left-0 top-full mt-2 z-50 w-72 bg-white rounded-lg shadow-lg border p-4">
            <div className="flex items-start justify-between mb-2">
              <h4 className="font-medium text-sm text-gray-900">{title}</h4>
              <button
                onClick={() => setIsOpen(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="text-xs text-gray-600 leading-relaxed">
              {children}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

interface InstructionBannerProps {
  title: string;
  children: React.ReactNode;
  onDismiss?: () => void;
  variant?: 'info' | 'tip' | 'warning';
}

export function InstructionBanner({ 
  title, 
  children, 
  onDismiss,
  variant = 'info' 
}: InstructionBannerProps) {
  const variants = {
    info: 'bg-blue-50 border-blue-200 text-blue-800',
    tip: 'bg-amber-50 border-amber-200 text-amber-800',
    warning: 'bg-red-50 border-red-200 text-red-800',
  };

  return (
    <div className={`p-4 rounded-lg border ${variants[variant]} mb-4`}>
      <div className="flex items-start justify-between">
        <div>
          <h4 className="font-medium text-sm mb-1">{title}</h4>
          <div className="text-xs opacity-90 leading-relaxed">{children}</div>
        </div>
        {onDismiss && (
          <button
            onClick={onDismiss}
            className="p-1 hover:bg-black/5 rounded"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}

export function KeyboardShortcutsHelp() {
  const shortcuts = [
    { keys: ['⌘', 'Enter'], action: 'Generate / Submit' },
    { keys: ['⌘', 'S'], action: 'Download' },
    { keys: ['⌘', 'Shift', 'R'], action: 'Reset / Clear' },
    { keys: ['Esc'], action: 'Close modal' },
  ];

  return (
    <div className="text-xs text-gray-500">
      <p className="font-medium mb-2">Keyboard Shortcuts</p>
      <div className="space-y-1">
        {shortcuts.map((s, i) => (
          <div key={i} className="flex items-center justify-between">
            <span>{s.action}</span>
            <div className="flex gap-1">
              {s.keys.map((k, j) => (
                <kbd
                  key={j}
                  className="px-1.5 py-0.5 bg-gray-100 rounded text-[10px] font-mono"
                >
                  {k}
                </kbd>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
