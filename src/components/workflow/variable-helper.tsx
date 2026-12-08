'use client';

import { useState, useRef, useEffect } from 'react';
import { ChevronDown, Variable } from 'lucide-react';
import { useWorkflowStore } from '@/lib/workflows/store';
import { getAvailableVariables } from '@/lib/workflows/template-engine';
import { NODE_COLORS } from '@/lib/workflows/constants';
import type { WorkflowNodeType } from '@/lib/workflows/types';

interface VariableHelperProps {
  nodeId: string;
  onInsert: (variable: string) => void;
}

export function VariableHelper({ nodeId, onInsert }: VariableHelperProps) {
  const [isOpen, setIsOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const nodes = useWorkflowStore((s) => s.nodes);
  const edges = useWorkflowStore((s) => s.edges);

  const variables = getAvailableVariables(nodeId, nodes, edges);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  if (variables.length === 0) return null;

  // Group by source node
  const grouped = variables.reduce(
    (acc, v) => {
      const key = v.nodeLabel;
      if (!acc[key]) acc[key] = { type: v.nodeType, items: [] };
      acc[key].items.push(v);
      return acc;
    },
    {} as Record<string, { type: WorkflowNodeType; items: typeof variables }>,
  );

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-1 text-xs text-purple-400 hover:text-purple-300 transition-colors"
      >
        <Variable className="h-3 w-3" />
        <span>Insert Variable</span>
        <ChevronDown className={`h-3 w-3 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <div className="absolute z-50 bottom-full mb-1 left-0 w-72 bg-gray-800 border border-gray-700 rounded-lg shadow-xl overflow-hidden">
          <div className="px-3 py-2 border-b border-gray-700">
            <p className="text-xs font-medium text-gray-300">Available Variables</p>
            <p className="text-[10px] text-gray-500">Click to insert at cursor</p>
          </div>
          <div className="max-h-48 overflow-y-auto p-1">
            {Object.entries(grouped).map(([nodeLabel, group]) => {
              const colors = NODE_COLORS[group.type];
              return (
                <div key={nodeLabel} className="mb-1">
                  <div className="flex items-center gap-1.5 px-2 py-1">
                    <div className={`w-2 h-2 rounded-full ${colors.handle.replace('!', '')}`} />
                    <span className="text-[10px] font-medium text-gray-400 uppercase tracking-wider">
                      {nodeLabel}
                    </span>
                  </div>
                  {group.items.map((v) => (
                    <button
                      key={v.variable}
                      type="button"
                      onClick={() => {
                        onInsert(v.variable);
                        setIsOpen(false);
                      }}
                      className="w-full text-left px-3 py-1.5 text-xs hover:bg-gray-700/50 rounded flex items-center justify-between group"
                    >
                      <code className="text-purple-300 font-mono text-[10px]">
                        {v.variable}
                      </code>
                      <span className="text-gray-500 text-[10px] group-hover:text-gray-400">
                        {v.label}
                      </span>
                    </button>
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
