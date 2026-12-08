'use client';

import { Braces } from 'lucide-react';
import { useWorkflowStore } from '@/lib/workflows/store';
import { getAvailableVariables } from '@/lib/workflows/template-engine';
import { Button } from '@/components/ui/button';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';

interface VariablePickerProps {
  nodeId: string;
  onInsert: (variable: string) => void;
}

export function VariablePicker({ nodeId, onInsert }: VariablePickerProps) {
  const nodes = useWorkflowStore((s) => s.nodes);
  const edges = useWorkflowStore((s) => s.edges);
  const variables = getAvailableVariables(nodeId, nodes, edges);

  if (variables.length === 0) {
    return null;
  }

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className="h-7 px-2 text-xs text-gray-500 hover:text-gray-900 hover:bg-gray-100 gap-1"
        >
          <Braces className="h-3 w-3" />
          Variables
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className="w-72 bg-[#1e1e1e] border-[#333] p-0"
        side="bottom"
        align="start"
      >
        <div className="p-2 border-b border-[#333]">
          <p className="text-xs font-medium text-gray-900">Insert Variable</p>
          <p className="text-[10px] text-gray-500">Click to insert at cursor</p>
        </div>
        <div className="max-h-[200px] overflow-y-auto p-1">
          {variables.map((v) => (
            <button
              key={v.variable}
              onClick={() => onInsert(v.variable)}
              className="w-full text-left px-2 py-1.5 rounded text-xs hover:bg-gray-100 transition-colors"
            >
              <span className="text-blue-600 font-mono">{v.variable}</span>
              <span className="block text-[10px] text-gray-500">
                {v.nodeLabel} → {v.label}
              </span>
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
