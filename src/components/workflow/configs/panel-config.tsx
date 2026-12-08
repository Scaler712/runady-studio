'use client';

import { useWorkflowStore } from '@/lib/workflows/store';
import type { PanelNodeConfig, PanelColor } from '@/lib/workflows/types';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { Copy, Play, Trash2, LayoutGrid } from 'lucide-react';

const COLOR_OPTIONS: { value: PanelColor; label: string; bg: string }[] = [
  { value: 'blue', label: 'Blue', bg: 'bg-blue-400' },
  { value: 'purple', label: 'Purple', bg: 'bg-purple-400' },
  { value: 'green', label: 'Green', bg: 'bg-green-400' },
  { value: 'orange', label: 'Orange', bg: 'bg-orange-400' },
  { value: 'gray', label: 'Gray', bg: 'bg-gray-400' },
];

export function PanelConfig({ nodeId }: { nodeId: string }) {
  const nodes = useWorkflowStore((s) => s.nodes);
  const updatePanelConfig = useWorkflowStore((s) => s.updatePanelConfig);
  const togglePanelCollapse = useWorkflowStore((s) => s.togglePanelCollapse);
  const duplicatePanel = useWorkflowStore((s) => s.duplicatePanel);
  const deletePanel = useWorkflowStore((s) => s.deletePanel);
  const getPanelNodes = useWorkflowStore((s) => s.getPanelNodes);
  const organizePanelNodes = useWorkflowStore((s) => s.organizePanelNodes);

  const node = nodes.find((n) => n.id === nodeId);
  if (!node) return null;

  const config = node.data.config as PanelNodeConfig;
  const childNodes = getPanelNodes(nodeId);

  const update = (changes: Partial<PanelNodeConfig>) => {
    updatePanelConfig(nodeId, changes);
  };

  return (
    <div className="space-y-6">
      {/* Panel */}
      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Panel</span>
        <div className="space-y-2">
          <Label className="text-[13px] text-[#e0e0e0]">Panel Name</Label>
          <Input
            value={config.name}
            onChange={(e) => update({ name: e.target.value })}
            placeholder="Panel name"
            className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl text-[13px]"
          />
        </div>

        {/* Collapse Toggle */}
        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <Label className="text-[13px] text-[#e0e0e0]">Collapsed</Label>
            <p className="text-[11px] text-[#CDCDCD]">Hide child nodes</p>
          </div>
          <Switch
            checked={config.isCollapsed}
            onCheckedChange={() => togglePanelCollapse(nodeId)}
          />
        </div>

        {/* Stats */}
        <div className="rounded-xl border border-[#333] bg-[#222] px-4 py-3">
          <p className="text-[13px] text-[#e0e0e0]">
            <strong>{childNodes.length}</strong> node{childNodes.length !== 1 ? 's' : ''} in this panel
          </p>
        </div>
      </div>

      <div className="h-px bg-[#2a2a2a]" />

      {/* Appearance */}
      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Appearance</span>
        <div className="space-y-2">
          <Label className="text-[13px] text-[#e0e0e0]">Color</Label>
          <div className="flex gap-2">
            {COLOR_OPTIONS.map((color) => (
              <button
                key={color.value}
                onClick={() => update({ color: color.value })}
                className={cn(
                  'w-8 h-8 rounded-full border-2 transition-all',
                  color.bg,
                  config.color === color.value
                    ? 'border-[#1A1A1A] scale-110'
                    : 'border-transparent hover:border-[#ABABAB]',
                )}
                title={color.label}
              />
            ))}
          </div>
        </div>
      </div>

      <div className="h-px bg-[#2a2a2a]" />

      {/* Actions */}
      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Actions</span>

        <Button
          variant="outline"
          className="w-full justify-start gap-2"
          onClick={() => organizePanelNodes(nodeId)}
          disabled={childNodes.length === 0}
        >
          <LayoutGrid className="h-4 w-4 text-purple-600" />
          Organize Layout
        </Button>

        <Button
          variant="outline"
          className="w-full justify-start gap-2"
          onClick={() => {
            useWorkflowStore.getState().executeSingleNode(nodeId);
          }}
        >
          <Play className="h-4 w-4 text-green-400" />
          Run Panel Only
        </Button>

        <Button
          variant="outline"
          className="w-full justify-start gap-2"
          onClick={() => duplicatePanel(nodeId)}
        >
          <Copy className="h-4 w-4 text-blue-400" />
          Duplicate Panel
        </Button>

        <Button
          variant="outline"
          className="w-full justify-start gap-2 text-red-400 hover:text-red-400 hover:bg-red-900/20"
          onClick={() => deletePanel(nodeId, true)}
        >
          <Trash2 className="h-4 w-4" />
          Delete Panel & Contents
        </Button>
      </div>
    </div>
  );
}
