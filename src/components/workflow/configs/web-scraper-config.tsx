'use client';

import { useWorkflowStore } from '@/lib/workflows/store';
import type { WebScraperNodeConfig } from '@/lib/workflows/types';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Globe } from 'lucide-react';

const EXTRACTION_MODES: { value: WebScraperNodeConfig['extractionMode']; label: string; desc: string }[] = [
  { value: 'full_text', label: 'Full Text', desc: 'Extract all visible text' },
  { value: 'article_only', label: 'Article Only', desc: 'Focus on main content' },
  { value: 'structured', label: 'Structured', desc: 'Headers, lists, links' },
];

export function WebScraperConfig({ nodeId }: { nodeId: string }) {
  const nodes = useWorkflowStore((s) => s.nodes);
  const updateNodeConfig = useWorkflowStore((s) => s.updateNodeConfig);
  const node = nodes.find((n) => n.id === nodeId);
  if (!node) return null;

  const config = node.data.config as WebScraperNodeConfig;

  const update = (changes: Partial<WebScraperNodeConfig>) => {
    updateNodeConfig(nodeId, changes);
  };

  return (
    <div className="space-y-6">
      {/* Source Section */}
      <div className="space-y-4">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Source</span>
        <div className="space-y-2">
          <Label className="text-[13px] text-[#e0e0e0]">Web Page URL</Label>
          <Input
            value={config.url}
            onChange={(e) => update({ url: e.target.value })}
            placeholder="https://example.com/article..."
            className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl text-[13px]"
          />
          {config.url && (
            <div className="flex items-center gap-2 text-[11px] text-[#CDCDCD]">
              <Globe className="h-3.5 w-3.5 text-cyan-500" />
              <span>Web Page</span>
            </div>
          )}
        </div>
      </div>

      <div className="h-px bg-[#2a2a2a]" />

      {/* Extraction Section */}
      <div className="space-y-4">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Extraction</span>
        <div className="space-y-2">
          <Label className="text-[13px] text-[#e0e0e0]">Extraction Mode</Label>
          <div className="space-y-1.5">
            {EXTRACTION_MODES.map((mode) => (
              <button
                key={mode.value}
                onClick={() => update({ extractionMode: mode.value })}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-left transition-colors ${
                  config.extractionMode === mode.value
                    ? 'bg-cyan-50 text-cyan-700 border border-cyan-200'
                    : 'bg-[#222] text-[#6B6B6B] border border-[#333] hover:bg-[#2a2a2a]'
                }`}
              >
                <div>
                  <div className="text-[13px] font-medium">{mode.label}</div>
                  <div className="text-[11px] text-[#ABABAB]">{mode.desc}</div>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="h-px bg-[#2a2a2a]" />

      {/* Output Section */}
      <div className="space-y-4">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Output</span>

        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <Label className="text-[13px] text-[#e0e0e0]">Summarize Content</Label>
            <p className="text-[11px] text-[#CDCDCD]">Run through LLM for a concise summary</p>
          </div>
          <Switch
            checked={config.summarize}
            onCheckedChange={(v) => update({ summarize: v })}
          />
        </div>

        <div className="rounded-xl border border-[#333] bg-[#222] px-4 py-3 space-y-1">
          <p className="text-[13px] font-medium text-[#e0e0e0]">Output Fields</p>
          <p className="text-[11px] text-[#CDCDCD]">
            transcript (page text), title, description, source_url, summary
          </p>
          <p className="text-[11px] text-[#CDCDCD]">
            Page text will be extracted from HTML.
          </p>
        </div>
      </div>
    </div>
  );
}
