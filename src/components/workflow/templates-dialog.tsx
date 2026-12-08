'use client';

import { memo, useCallback, useEffect, useRef, useState } from 'react';
import {
  LayoutTemplate,
  ArrowRight,
  Loader2,
  Lock,
  Play,
  Sparkles,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import {
  JSON_TEMPLATES,
  TEMPLATE_FOLDERS,
  type JsonTemplate,
  type TemplateFolderSlug,
} from '@/lib/workflows/json-templates';

interface TemplatePreview {
  videoUrl: string;
  workflowId: string;
  runId: string;
  completedAt: string | null;
}

// ─── Helpers ──────────────────────────────────────────────
const NODE_TYPE_LABELS: Record<string, string> = {
  runner: 'Runner',
  media: 'Media',
  llm: 'LLM',
  image_generation: 'Image Gen',
  video_generation: 'Video Gen',
  audio_generation: 'Audio Gen',
  lipsync: 'Lipsync',
  export: 'Export',
  script_generator: 'Script',
};

function getNodeTypes(template: JsonTemplate): string[] {
  if (!template.json) return [];
  try {
    const data = JSON.parse(template.json);
    const types = (data.nodes || []).map((n: { type: string }) =>
      n.type.replace(/-/g, '_'),
    );
    return [...new Set(types)] as string[];
  } catch {
    return [];
  }
}

const availableTemplates = JSON_TEMPLATES.filter((t) => t.status === 'available');
const comingSoonTemplates = JSON_TEMPLATES.filter((t) => t.status === 'coming_soon');

// Get unique folder slugs that have templates
const folderSlugs = [...new Set(JSON_TEMPLATES.map((t) => t.folder))];
const activeFolders = TEMPLATE_FOLDERS.filter((f) => folderSlugs.includes(f.slug));

// ─── Preview thumbnail ─────────────────────────────────────
// Renders the user's most-recent completed video for a template. Hover plays the
// clip muted; leaving the card pauses + rewinds. preload="metadata" so 20+ cards
// don't all buffer in parallel (root cause of the inline-node glitch fixed earlier).
const TemplatePreviewVideo = memo(function TemplatePreviewVideo({ url }: { url: string }) {
  const videoRef = useRef<HTMLVideoElement>(null);

  const handleEnter = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    v.play().catch(() => {});
  }, []);

  const handleLeave = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    v.pause();
    v.currentTime = 0;
  }, []);

  return (
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions, jsx-a11y/mouse-events-have-key-events
    <div
      className="relative aspect-[4/3] bg-black overflow-hidden"
      onMouseEnter={handleEnter}
      onMouseLeave={handleLeave}
    >
      <video
        ref={videoRef}
        src={url}
        muted
        playsInline
        preload="metadata"
        loop
        className="w-full h-full object-cover"
      />
      {/* Play hint — fades out while playing via :hover-only sibling check is overkill; keep static and let video cover it */}
      <div className="absolute inset-0 flex items-center justify-center bg-black/20 opacity-100 group-hover:opacity-0 transition-opacity pointer-events-none">
        <div className="w-9 h-9 rounded-full bg-black/60 shadow-lg flex items-center justify-center">
          <Play className="h-3.5 w-3.5 text-white ml-0.5 fill-current" />
        </div>
      </div>
    </div>
  );
});

interface TemplatesDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onUseTemplate: (template: JsonTemplate) => void;
  creatingFromTemplate: string | null;
}

export function TemplatesDialog({
  open,
  onOpenChange,
  onUseTemplate,
  creatingFromTemplate,
}: TemplatesDialogProps) {
  const [activeFolder, setActiveFolder] = useState<TemplateFolderSlug | 'all'>('all');
  const [previews, setPreviews] = useState<Record<string, TemplatePreview>>({});

  // Fetch the user's per-template preview videos each time the dialog opens.
  // Cheap query (single RPC) and outputs can change between opens, so we don't
  // cache across opens — simpler than wiring SWR for one screen.
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    fetch('/api/templates/previews', { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : { previews: {} }))
      .then((json: { previews?: Record<string, TemplatePreview> }) => {
        if (cancelled) return;
        setPreviews(json.previews ?? {});
      })
      .catch(() => {
        if (!cancelled) setPreviews({});
      });
    return () => {
      cancelled = true;
    };
  }, [open]);

  const filteredAvailable =
    activeFolder === 'all'
      ? availableTemplates
      : availableTemplates.filter((t) => t.folder === activeFolder);

  const filteredComingSoon =
    activeFolder === 'all'
      ? comingSoonTemplates
      : comingSoonTemplates.filter((t) => t.folder === activeFolder);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[820px] max-h-[80vh] overflow-hidden flex flex-col p-0 gap-0 bg-[#1e1e1e] rounded-2xl">
        {/* Header */}
        <DialogHeader className="shrink-0 px-6 pt-6 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#222] flex items-center justify-center">
              <LayoutTemplate className="h-4 w-4 text-[#6B6B6B]" />
            </div>
            <div>
              <DialogTitle className="text-[#e0e0e0] text-base">
                Workflow Templates
              </DialogTitle>
              <DialogDescription className="text-[#ABABAB] text-sm mt-0.5">
                Start with a pre-built pipeline and customize it
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {/* Category Pills */}
        <div className="shrink-0 px-6 pb-3 flex gap-2 flex-wrap">
          <button
            onClick={() => setActiveFolder('all')}
            className={cn(
              'px-3 py-1.5 rounded-full text-[12px] font-medium transition-all',
              activeFolder === 'all'
                ? 'bg-[#1A1A1A] text-white'
                : 'bg-[#222] text-[#6B6B6B] hover:bg-[#333]',
            )}
          >
            All
          </button>
          {activeFolders.map((folder) => (
            <button
              key={folder.slug}
              onClick={() => setActiveFolder(folder.slug)}
              className={cn(
                'px-3 py-1.5 rounded-full text-[12px] font-medium transition-all',
                activeFolder === folder.slug
                  ? 'bg-[#1A1A1A] text-white'
                  : 'bg-[#222] text-[#6B6B6B] hover:bg-[#333]',
              )}
            >
              {folder.name}
            </button>
          ))}
        </div>

        {/* Divider */}
        <div className="shrink-0 border-t border-[#333]" />

        {/* Templates Grid */}
        <div className="flex-1 min-h-0 overflow-y-auto">
          <div className="p-6 space-y-8">
            {/* Available Templates */}
            {filteredAvailable.length > 0 && (
              <div>
                <div className="flex items-center gap-2 mb-4">
                  <Sparkles className="h-3.5 w-3.5 text-emerald-500" />
                  <h3 className="text-[11px] font-semibold text-[#ABABAB] uppercase tracking-wide">
                    Available
                  </h3>
                  <span className="text-[10px] text-[#CDCDCD] bg-[#222] rounded-full px-2 py-0.5">
                    {filteredAvailable.length}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  {filteredAvailable.map((template) => {
                    const nodeTypes = getNodeTypes(template);
                    const isCreating = creatingFromTemplate === template.id;
                    const preview = previews[template.id];
                    return (
                      <div
                        key={template.id}
                        className="group bg-[#1e1e1e] rounded-xl border border-[#333] overflow-hidden hover:border-[#DCDCDC] hover:shadow-sm transition-all flex flex-col"
                      >
                        {preview && <TemplatePreviewVideo url={preview.videoUrl} />}

                        <div className="p-4 flex flex-col flex-1">
                          {/* Folder badge */}
                          <span className="inline-flex self-start px-2 py-0.5 bg-emerald-50 text-emerald-700 rounded-full text-[10px] font-medium mb-2.5">
                            {TEMPLATE_FOLDERS.find((f) => f.slug === template.folder)?.name || template.folder}
                          </span>

                          <h4 className="text-[#e0e0e0] text-[14px] font-medium leading-snug mb-1">
                            {template.name}
                          </h4>
                          <p className="text-[#6B6B6B] text-[12px] line-clamp-2 mb-3 flex-1">
                            {template.description}
                          </p>

                          {/* Node type pills */}
                          <div className="flex flex-wrap gap-1 mb-3">
                            {nodeTypes.slice(0, 4).map((type) => (
                              <span
                                key={type}
                                className="px-1.5 py-0.5 bg-[#222] text-[#6B6B6B] rounded text-[10px] font-medium"
                              >
                                {NODE_TYPE_LABELS[type] || type}
                              </span>
                            ))}
                            {template.nodeCount > 0 && (
                              <span className="px-1.5 py-0.5 text-[#ABABAB] text-[10px]">
                                {template.nodeCount} nodes
                              </span>
                            )}
                          </div>

                          {/* Use Template button */}
                          <button
                            onClick={() => onUseTemplate(template)}
                            disabled={isCreating}
                            className="w-full py-2 bg-[#1A1A1A] hover:bg-[#333] text-white text-[12px] font-medium rounded-lg transition-all flex items-center justify-center gap-1.5 disabled:opacity-60 disabled:cursor-not-allowed"
                          >
                            {isCreating ? (
                              <>
                                <Loader2 className="h-3 w-3 animate-spin" />
                                Creating…
                              </>
                            ) : (
                              <>
                                {preview ? 'Preview & Use' : 'Use Template'}
                                <ArrowRight className="h-3 w-3" />
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Coming Soon Templates */}
            {filteredComingSoon.length > 0 && (
              <div>
                <div className="flex items-center gap-2 mb-4">
                  <Lock className="h-3.5 w-3.5 text-[#CDCDCD]" />
                  <h3 className="text-[11px] font-semibold text-[#CDCDCD] uppercase tracking-wide">
                    Coming Soon
                  </h3>
                  <span className="text-[10px] text-[#CDCDCD] bg-[#222] rounded-full px-2 py-0.5">
                    {filteredComingSoon.length}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  {filteredComingSoon.map((template) => (
                    <div
                      key={template.id}
                      className="bg-[#222] rounded-xl border border-[#333] p-4 opacity-60 flex flex-col"
                    >
                      <span className="inline-flex self-start px-2 py-0.5 bg-[#2a2a2a] text-[#ABABAB] rounded-full text-[10px] font-medium mb-2.5">
                        {TEMPLATE_FOLDERS.find((f) => f.slug === template.folder)?.name || template.folder}
                      </span>
                      <h4 className="text-[#6B6B6B] text-[14px] font-medium leading-snug mb-1">
                        {template.name}
                      </h4>
                      <p className="text-[#ABABAB] text-[12px] line-clamp-2 mb-3 flex-1">
                        {template.description}
                      </p>
                      <div className="w-full py-2 bg-[#2a2a2a] text-[#CDCDCD] text-[12px] font-medium rounded-lg text-center">
                        Coming Soon
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Empty state */}
            {filteredAvailable.length === 0 && filteredComingSoon.length === 0 && (
              <div className="py-12 text-center text-[#ABABAB] text-sm">
                No templates in this category yet
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
