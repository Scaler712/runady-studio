'use client';

import { useWorkflowStore } from '@/lib/workflows/store';
import type { TextNoteNodeConfig, TextNoteColor } from '@/lib/workflows/types';
import { NOTE_COLORS } from '@/lib/workflows/constants';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';

const COLOR_OPTIONS: { value: TextNoteColor; label: string; swatch: string }[] = [
  { value: 'yellow', label: 'Yellow', swatch: 'bg-yellow-400' },
  { value: 'blue', label: 'Blue', swatch: 'bg-blue-400' },
  { value: 'green', label: 'Green', swatch: 'bg-green-400' },
  { value: 'pink', label: 'Pink', swatch: 'bg-pink-400' },
  { value: 'gray', label: 'Gray', swatch: 'bg-gray-400' },
];

export function TextNoteConfig({ nodeId }: { nodeId: string }) {
  const node = useWorkflowStore((s) => s.nodes.find((n) => n.id === nodeId));
  const updateNodeConfig = useWorkflowStore((s) => s.updateNodeConfig);

  if (!node) return null;
  const config = node.data.config as TextNoteNodeConfig;

  return (
    <div className="space-y-6">
      {/* Content */}
      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Content</span>
        <div className="space-y-1.5">
          <Label className="text-[13px] text-[#e0e0e0]">Content</Label>
          <Textarea
            value={config.content}
            onChange={(e) => updateNodeConfig(nodeId, { content: e.target.value })}
            placeholder="Type your notes here..."
            className="bg-[#222] border-[#333] text-[#e0e0e0] min-h-[120px] text-[13px] rounded-xl focus:ring-1 focus:ring-[#D4D4D4] focus:border-[#444] transition-shadow"
            rows={6}
          />
        </div>
      </div>

      <div className="h-px bg-[#2a2a2a]" />

      {/* Appearance */}
      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Appearance</span>

        {/* Font Size */}
        <div className="space-y-1.5">
          <Label className="text-[13px] text-[#e0e0e0]">Font Size</Label>
          <Select
            value={config.fontSize}
            onValueChange={(v) => updateNodeConfig(nodeId, { fontSize: v as TextNoteNodeConfig['fontSize'] })}
          >
            <SelectTrigger className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px] hover:shadow-sm transition-all duration-150">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-[#1e1e1e] border-[#333] rounded-xl shadow-xl">
              <SelectItem value="sm">Small</SelectItem>
              <SelectItem value="base">Medium</SelectItem>
              <SelectItem value="lg">Large</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Color */}
        <div className="space-y-1.5">
          <Label className="text-[13px] text-[#e0e0e0]">Color</Label>
          <div className="flex items-center gap-2">
            {COLOR_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                onClick={() => updateNodeConfig(nodeId, { color: opt.value })}
                className={cn(
                  'w-7 h-7 rounded-full transition-all',
                  opt.swatch,
                  config.color === opt.value
                    ? 'ring-2 ring-offset-2 ring-gray-900 scale-110'
                    : 'hover:scale-105 opacity-70 hover:opacity-100',
                )}
                title={opt.label}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
