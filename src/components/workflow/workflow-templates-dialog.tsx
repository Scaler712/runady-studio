'use client';

import { useState } from 'react';
import { X, LayoutTemplate, ArrowRight, Layers, FileText, Image, Video, Mic, Sparkles, Bot } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { cn } from '@/lib/utils';
import {
  WORKFLOW_TEMPLATES,
  TEMPLATE_CATEGORIES,
  type WorkflowTemplate,
  type TemplateCategory,
  templateToJSON,
} from '@/lib/workflows/templates';
import { useWorkflowStore } from '@/lib/workflows/store';
import { toast } from 'sonner';

interface WorkflowTemplatesDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onTemplateLoaded?: () => void;
}

const CATEGORY_COLORS: Record<TemplateCategory, { bg: string; text: string; border: string }> = {
  ugc: { bg: 'bg-[#FDF2EE]', text: 'text-[#C15F3C]', border: 'border-[#C15F3C]/20' },
  product: { bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200' },
  social: { bg: 'bg-blue-50', text: 'text-blue-700', border: 'border-blue-200' },
  custom: { bg: 'bg-gray-50', text: 'text-gray-700', border: 'border-[#333]' },
};

const NODE_ICONS: Record<string, typeof Layers> = {
  media: Image,
  llm: FileText,
  'image-generation': Sparkles,
  'video-generation': Video,
  'audio-generation': Mic,
  lipsync: Video,
  export: ArrowRight,
  'script-generator': FileText,
  influencer: Bot,
};

export function WorkflowTemplatesDialog({ open, onOpenChange, onTemplateLoaded }: WorkflowTemplatesDialogProps) {
  const [selectedCategory, setSelectedCategory] = useState<TemplateCategory | 'all'>('all');
  const [selectedTemplate, setSelectedTemplate] = useState<WorkflowTemplate | null>(null);
  const importFromJSON = useWorkflowStore((s) => s.importFromJSON);

  const filteredTemplates =
    selectedCategory === 'all'
      ? WORKFLOW_TEMPLATES
      : WORKFLOW_TEMPLATES.filter((t) => t.category === selectedCategory);

  const handleUseTemplate = (template: WorkflowTemplate) => {
    const json = templateToJSON(template);
    const success = importFromJSON(json);
    if (success) {
      toast.success(`Loaded template: ${template.name}`);
      onOpenChange(false);
      setSelectedTemplate(null);
      onTemplateLoaded?.();
    } else {
      toast.error('Failed to load template');
    }
  };

  const getNodeCount = (template: WorkflowTemplate) => template.nodes.length;
  const getEdgeCount = (template: WorkflowTemplate) => template.edges.length;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[800px] max-h-[85vh] flex flex-col p-0 gap-0 bg-[#1e1e1e] rounded-2xl border border-[rgba(34,42,53,0.06)]" style={{ boxShadow: 'var(--shadow-card)' }}>
        <DialogHeader className="px-6 py-4 border-b border-[rgba(34,42,53,0.06)]">
          <div className="flex items-center gap-2">
            <LayoutTemplate className="h-5 w-5 text-[#888]" />
            <DialogTitle className="text-[#e0e0e0]">Workflow Templates</DialogTitle>
          </div>
          <DialogDescription className="text-[#888]">
            Start with a pre-built workflow and customize it to your needs
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-1 min-h-0">
          {/* Category Sidebar */}
          <div className="w-48 border-r border-[rgba(34,42,53,0.06)] p-4 flex-shrink-0">
            <div className="space-y-1">
              <button
                onClick={() => setSelectedCategory('all')}
                className={cn(
                  'w-full text-left px-3 py-2 rounded-lg text-sm font-medium transition-colors',
                  selectedCategory === 'all'
                    ? 'bg-[#222] text-[#e0e0e0]'
                    : 'text-[#888] hover:bg-[#222] hover:text-[#e0e0e0]'
                )}
              >
                All Templates
              </button>
              {TEMPLATE_CATEGORIES.map((cat) => (
                <button
                  key={cat.value}
                  onClick={() => setSelectedCategory(cat.value)}
                  className={cn(
                    'w-full text-left px-3 py-2 rounded-lg text-sm font-medium transition-colors',
                    selectedCategory === cat.value
                      ? 'bg-gray-100 text-gray-900'
                      : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                  )}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          {/* Templates Grid */}
          <ScrollArea className="flex-1 p-4">
            {selectedTemplate ? (
              // Template Preview
              <div className="space-y-4">
                <button
                  onClick={() => setSelectedTemplate(null)}
                  className="flex items-center gap-1 text-sm text-[#888] hover:text-[#e0e0e0] transition-colors"
                >
                  <ArrowRight className="h-3 w-3 rotate-180" />
                  Back to templates
                </button>

                <div className="border border-[rgba(34,42,53,0.06)] rounded-2xl p-6 space-y-4">
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="flex items-center gap-2 mb-2">
                        <span
                          className={cn(
                            'px-2 py-0.5 rounded-full text-xs font-medium border',
                            CATEGORY_COLORS[selectedTemplate.category].bg,
                            CATEGORY_COLORS[selectedTemplate.category].text,
                            CATEGORY_COLORS[selectedTemplate.category].border
                          )}
                        >
                          {TEMPLATE_CATEGORIES.find((c) => c.value === selectedTemplate.category)?.label}
                        </span>
                      </div>
                      <h3 className="text-lg font-semibold text-[#e0e0e0]">{selectedTemplate.name}</h3>
                      <p className="text-sm text-[#888] mt-1">{selectedTemplate.description}</p>
                    </div>
                    <Button
                      onClick={() => handleUseTemplate(selectedTemplate)}
                      className="bg-[#171717] text-white hover:bg-[#333] rounded-xl"
                    >
                      Use Template
                    </Button>
                  </div>

                  <div className="border-t border-[rgba(34,42,53,0.06)] pt-4">
                    <h4 className="text-sm font-medium text-[#ccc] mb-3">Workflow Structure</h4>
                    <div className="flex items-center gap-6 text-sm text-[#888]">
                      <span>{getNodeCount(selectedTemplate)} nodes</span>
                      <span>{getEdgeCount(selectedTemplate)} connections</span>
                    </div>

                    <div className="mt-4 flex flex-wrap gap-2">
                      {selectedTemplate.nodes.map((node) => {
                        const Icon = NODE_ICONS[node.type] || Layers;
                        return (
                          <div
                            key={node.id}
                            className="flex items-center gap-1.5 px-2 py-1 bg-[#222] border border-[rgba(34,42,53,0.06)] rounded-full text-xs text-[#888]"
                          >
                            <Icon className="h-3 w-3" />
                            <span>{node.label || node.type}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              // Templates Grid
              <div className="grid grid-cols-2 gap-4">
                {filteredTemplates.map((template) => (
                  <button
                    key={template.id}
                    onClick={() => setSelectedTemplate(template)}
                    className="text-left border border-[rgba(34,42,53,0.06)] rounded-2xl p-4 hover:border-[rgba(34,42,53,0.1)] hover:shadow-sm transition-all group"
                  >
                    <div className="flex items-center gap-2 mb-2">
                      <span
                        className={cn(
                          'px-2 py-0.5 rounded-full text-xs font-medium border',
                          CATEGORY_COLORS[template.category].bg,
                          CATEGORY_COLORS[template.category].text,
                          CATEGORY_COLORS[template.category].border
                        )}
                      >
                        {TEMPLATE_CATEGORIES.find((c) => c.value === template.category)?.label}
                      </span>
                    </div>
                    <h3 className="font-medium text-[#e0e0e0] group-hover:text-[#ccc] transition-colors">
                      {template.name}
                    </h3>
                    <p className="text-sm text-[#888] mt-1 line-clamp-2">{template.description}</p>

                    <div className="flex items-center gap-4 mt-3 text-xs text-[#666]">
                      <span>{getNodeCount(template)} nodes</span>
                      <span>{getEdgeCount(template)} connections</span>
                    </div>

                    <div className="flex items-center gap-1 mt-3">
                      {template.nodes.slice(0, 4).map((node) => {
                        const Icon = NODE_ICONS[node.type] || Layers;
                        return (
                          <div
                            key={node.id}
                            className="w-6 h-6 rounded-lg bg-[#222] border border-[rgba(34,42,53,0.06)] flex items-center justify-center"
                          >
                            <Icon className="h-3 w-3 text-[#666]" />
                          </div>
                        );
                      })}
                      {template.nodes.length > 4 && (
                        <div className="w-6 h-6 rounded-lg bg-[#222] border border-[rgba(34,42,53,0.06)] flex items-center justify-center text-[10px] text-[#666] font-medium">
                          +{template.nodes.length - 4}
                        </div>
                      )}
                    </div>
                  </button>
                ))}

                {filteredTemplates.length === 0 && (
                  <div className="col-span-2 py-12 text-center text-[#888]">
                    No templates found in this category
                  </div>
                )}
              </div>
            )}
          </ScrollArea>
        </div>
      </DialogContent>
    </Dialog>
  );
}
