'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Bot } from 'lucide-react';
import { useWorkspace } from '@/context/workspace-context';
import { listOperators, type Operator } from '@/lib/supabase/operators';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

// Picks a saved operator and copies its instructions/model/provider into the
// node config. Provenance is recorded via operatorId, but execution reads the
// copied fields (no live lookup) so edits to the node stay local.

interface OperatorPickerProps {
  value?: string;
  onApply: (op: Operator) => void;
  onClear: () => void;
}

export function OperatorPicker({ value, onApply, onClear }: OperatorPickerProps) {
  const { workspaceId } = useWorkspace();
  const [operators, setOperators] = useState<Operator[]>([]);

  useEffect(() => {
    if (!workspaceId) return;
    let cancelled = false;
    listOperators(workspaceId).then((ops) => {
      if (!cancelled) setOperators(ops);
    });
    return () => {
      cancelled = true;
    };
  }, [workspaceId]);

  if (operators.length === 0) {
    return (
      <p className="text-[11px] text-[#888]">
        No operators yet.{' '}
        <Link href="/operators" className="text-[#C15F3C] hover:underline">
          Create one
        </Link>{' '}
        to reuse a saved AI worker here.
      </p>
    );
  }

  return (
    <Select
      value={value ?? 'none'}
      onValueChange={(v) => {
        if (v === 'none') {
          onClear();
          return;
        }
        const op = operators.find((o) => o.id === v);
        if (op) onApply(op);
      }}
    >
      <SelectTrigger className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px]">
        <SelectValue placeholder="Apply an operator…" />
      </SelectTrigger>
      <SelectContent className="bg-[#1e1e1e] border-[#333] rounded-xl shadow-xl">
        <SelectItem value="none">None</SelectItem>
        {operators.map((op) => (
          <SelectItem key={op.id} value={op.id}>
            <span className="flex items-center gap-1.5">
              <Bot className="h-3 w-3 text-[#C15F3C]" />
              {op.name}
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
