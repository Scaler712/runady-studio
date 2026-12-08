'use client';

import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, ChevronLeft, ChevronRight, Loader2, Lock, Play, Search, Sparkles } from 'lucide-react';
import { AppLayout } from '@/components/app-layout';
import { AuthGuard } from '@/components/auth-guard';
import { TemplatePoster } from '@/components/template-poster';
import { useAuth } from '@/hooks/useAuth';
import { useWorkspace } from '@/context/workspace-context';
import { saveWorkflow } from '@/lib/supabase/workflows';
import type {
  JsonTemplateMeta,
  TemplateFolder,
  TemplateFolderSlug,
} from '@/lib/workflows/json-templates';
import type { NodeDataType } from '@/lib/workflows/types';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

interface TemplatePreview {
  videoUrl: string;
  workflowId: string;
  runId: string;
  completedAt: string | null;
}

type TabKey = 'all' | 'mine';

// Hand-picked featured row. Order matters: this is how they render left to right.
const FEATURED_TEMPLATE_IDS = [
  'longform-ugc-pipeline',
  'framework-pas',
  'framework-founder-story',
  'framework-demo',
];

// Card video — hover plays muted, leave pauses + rewinds. preload="metadata"
// so dozens of cards on the grid don't all buffer.
const PreviewVideo = memo(function PreviewVideo({ url }: { url: string }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const handleEnter = useCallback(() => {
    videoRef.current?.play().catch(() => {});
  }, []);
  const handleLeave = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    v.pause();
    v.currentTime = 0;
  }, []);
  return (
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions, jsx-a11y/mouse-events-have-key-events
    <div className="absolute inset-0" onMouseEnter={handleEnter} onMouseLeave={handleLeave}>
      <video
        ref={videoRef}
        src={url}
        muted
        playsInline
        preload="metadata"
        loop
        className="w-full h-full object-cover"
      />
      <div className="absolute inset-0 flex items-center justify-center opacity-90 group-hover:opacity-0 transition-opacity pointer-events-none">
        <div className="w-12 h-12 rounded-full bg-black/60 backdrop-blur-sm shadow-lg flex items-center justify-center">
          <Play className="h-4 w-4 text-white ml-0.5 fill-current" />
        </div>
      </div>
    </div>
  );
});

// ─── Template Card ────────────────────────────────────────────
// Card stays dark so the video preview reads cleanly with white title overlay.
// Three render states (in priority order):
//   1. personal preview from the user's run            (shows "Used" tag)
//   2. template-shipped previewUrl (sample video)     (no tag — it's a sample)
//   3. designed poster artwork                          (folder-themed)
//
// `block w-full` ensures the button fills its parent's width so aspect-[9/16]
// produces real height — fixes the zero-height bug in the featured row.
function TemplateCard({
  template,
  preview,
  isCreating,
  onClick,
}: {
  template: JsonTemplateMeta;
  preview: TemplatePreview | undefined;
  isCreating: boolean;
  onClick: () => void;
}) {
  const sourceUrl = preview?.videoUrl ?? template.previewUrl;
  const isPersonal = !!preview;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={isCreating}
      className="group block w-full relative aspect-[9/16] rounded-2xl overflow-hidden bg-[#0a0a0a] text-left ring-1 ring-black/5 shadow-sm hover:ring-2 hover:ring-[#171717] hover:shadow-xl focus:outline-none focus:ring-2 focus:ring-[#171717] transition-all disabled:opacity-70 disabled:cursor-not-allowed"
    >
      {sourceUrl ? <PreviewVideo url={sourceUrl} /> : <TemplatePoster template={template} />}

      {/* Top-right badge */}
      {isPersonal && (
        <div className="absolute top-3 right-3 z-10">
          <span className="px-2 py-0.5 bg-white/95 text-black rounded-md text-[10px] font-semibold backdrop-blur-sm">
            Used
          </span>
        </div>
      )}

      {/* Bottom: title + meta */}
      <div className="absolute inset-x-0 bottom-0 z-10 p-4 pt-14 bg-gradient-to-t from-black via-black/60 to-transparent pointer-events-none">
        <h3 className="text-white text-[15px] font-semibold leading-tight line-clamp-2">
          {template.name}
        </h3>
        <p className="text-white/55 text-[11px] mt-1 line-clamp-1">
          {sourceUrl
            ? `${template.nodeCount} node${template.nodeCount === 1 ? '' : 's'}${isPersonal ? ' · your preview' : ''}`
            : template.description}
        </p>
      </div>

      {/* Hover dim + CTA pill */}
      <div className="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition-colors flex items-center justify-center">
        <span className="opacity-0 group-hover:opacity-100 transition-opacity inline-flex items-center gap-1.5 px-4 py-2 bg-white text-black rounded-full text-[12px] font-semibold shadow-2xl">
          {isCreating ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Creating…
            </>
          ) : (
            <>
              {isPersonal ? 'Preview & Use' : 'Use Template'}
              <ArrowRight className="h-3.5 w-3.5" />
            </>
          )}
        </span>
      </div>
    </button>
  );
}

export function TemplatesClient({
  templates,
  folders,
}: {
  templates: JsonTemplateMeta[];
  folders: TemplateFolder[];
}) {
  const router = useRouter();
  const { user } = useAuth();
  const { workspaceId } = useWorkspace();

  const [activeFolder, setActiveFolder] = useState<TemplateFolderSlug | 'all'>('all');
  const [tab, setTab] = useState<TabKey>('all');
  const [search, setSearch] = useState('');
  const [previews, setPreviews] = useState<Record<string, TemplatePreview>>({});
  const [creatingFromTemplate, setCreatingFromTemplate] = useState<string | null>(null);

  useEffect(() => {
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
  }, []);

  const availableTemplates = useMemo(
    () => templates.filter((t) => t.status === 'available'),
    [templates],
  );
  const comingSoonTemplates = useMemo(
    () => templates.filter((t) => t.status === 'coming_soon'),
    [templates],
  );

  const folderSlugs = useMemo(() => [...new Set(templates.map((t) => t.folder))], [templates]);
  const activeFolders = useMemo(
    () => folders.filter((f) => folderSlugs.includes(f.slug)),
    [folders, folderSlugs],
  );

  const matchesFilters = useCallback(
    (t: JsonTemplateMeta) => {
      if (activeFolder !== 'all' && t.folder !== activeFolder) return false;
      if (tab === 'mine' && !previews[t.id]) return false;
      if (search) {
        const q = search.toLowerCase();
        if (!t.name.toLowerCase().includes(q) && !t.description.toLowerCase().includes(q)) return false;
      }
      return true;
    },
    [activeFolder, tab, previews, search],
  );

  const filteredAvailable = useMemo(
    () => availableTemplates.filter(matchesFilters),
    [availableTemplates, matchesFilters],
  );
  const filteredComingSoon = useMemo(
    () => (tab === 'mine' ? [] : comingSoonTemplates.filter(matchesFilters)),
    [comingSoonTemplates, matchesFilters, tab],
  );

  const myCount = useMemo(
    () => availableTemplates.filter((t) => previews[t.id]).length,
    [availableTemplates, previews],
  );

  const handleUseTemplate = useCallback(
    async (template: JsonTemplateMeta) => {
      if (!user) return;
      setCreatingFromTemplate(template.id);
      try {
        // The heavy template JSON ships in a lazy chunk — resolved only on click.
        const [{ NODE_CATALOG }, { autoLayout: doAutoLayout }, { getJsonTemplateById }, { prepareTemplateJson }] = await Promise.all([
          import('@/lib/workflows/constants'),
          import('@/lib/workflows/auto-layout'),
          import('@/lib/workflows/json-templates'),
          import('@/lib/workflows/template-prepare'),
        ]);
        const fullTemplate = getJsonTemplateById(template.id);
        if (!fullTemplate?.json) {
          toast.error('Template data not found');
          return;
        }
        const { nodes: normalizedNodes, edges: templateEdges } = prepareTemplateJson(
          fullTemplate.json,
          NODE_CATALOG as unknown as Parameters<typeof prepareTemplateJson>[1],
        );
        const layoutNodes = normalizedNodes.map((n: Record<string, unknown>) => ({
          id: n.id as string,
          type: n.type as NodeDataType,
        }));
        const layoutEdges = templateEdges.map((e: Record<string, unknown>) => ({
          source: e.source as string,
          target: e.target as string,
        }));
        const positions = doAutoLayout(layoutNodes, layoutEdges);
        const laidOutNodes = normalizedNodes.map((node: Record<string, unknown>) => ({
          ...node,
          position: positions[node.id as string] ?? node.position ?? { x: 0, y: 0 },
        }));
        const result = await saveWorkflow({
          user_id: user.id,
          workspace_id: workspaceId ?? undefined,
          name: template.name,
          description: template.description,
          nodes: laidOutNodes,
          edges: templateEdges as Parameters<typeof saveWorkflow>[0]['edges'],
          source_template_id: template.id,
        });
        if (result) {
          toast.success(`Created workflow from: ${template.name}`);
          router.push(`/workflows/${result.id}`);
        } else {
          toast.error('Failed to create workflow from template');
        }
      } catch {
        toast.error('Invalid template data');
      } finally {
        setCreatingFromTemplate(null);
      }
    },
    [user, workspaceId, router],
  );

  // Featured templates: hand-picked subset in a fixed order. Always pulled from
  // the available pool (so coming-soon never sneaks in) and filtered to entries
  // that actually exist in the catalog.
  const featuredTemplates = useMemo(() => {
    const byId = new Map(availableTemplates.map((t) => [t.id, t]));
    return FEATURED_TEMPLATE_IDS.map((id) => byId.get(id)).filter((t): t is JsonTemplateMeta => !!t);
  }, [availableTemplates]);

  const featuredRowRef = useRef<HTMLDivElement>(null);
  const scrollFeatured = useCallback((dir: 1 | -1) => {
    const el = featuredRowRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * Math.round(el.clientWidth * 0.8), behavior: 'smooth' });
  }, []);

  return (
    <AuthGuard>
      <AppLayout>
        <div className="max-w-[1400px] mx-auto px-4 md:px-8 py-6 md:py-10">

          {/* Header — matches Runady's light chrome (white bg, dark text) */}
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
            <div>
              <h1 className="text-2xl md:text-3xl font-semibold text-[#171717] tracking-tight">Templates</h1>
              <p className="text-[#9CA3AF] text-sm mt-2 max-w-2xl">
                Ready-to-use workflow pipelines. Hover any card to preview the sample run — or click to clone the template into a new workflow.
              </p>
            </div>

            <div className="flex items-center gap-3 flex-wrap">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#9CA3AF]" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search templates…"
                  className="pl-10 pr-4 py-2.5 bg-[#F9FAFB] border-none rounded-full text-sm text-[#171717] placeholder:text-[#D1D5DB] focus:outline-none focus:ring-2 focus:ring-[#171717]/10 w-full sm:w-60 transition-all"
                />
              </div>

              <div className="inline-flex rounded-full bg-[#F3F4F6] p-1">
                <button
                  onClick={() => setTab('all')}
                  className={cn(
                    'px-3.5 py-1.5 rounded-full text-[12px] font-medium transition-all',
                    tab === 'all' ? 'bg-white text-[#171717] shadow-sm' : 'text-[#6B7280] hover:text-[#171717]',
                  )}
                >
                  All Templates
                </button>
                <button
                  onClick={() => setTab('mine')}
                  className={cn(
                    'px-3.5 py-1.5 rounded-full text-[12px] font-medium transition-all flex items-center gap-1.5',
                    tab === 'mine' ? 'bg-white text-[#171717] shadow-sm' : 'text-[#6B7280] hover:text-[#171717]',
                  )}
                >
                  My Templates
                  {myCount > 0 && (
                    <span className={cn(
                      'text-[10px] px-1.5 py-0.5 rounded-full',
                      tab === 'mine' ? 'bg-[#171717] text-white' : 'bg-[#E5E7EB] text-[#171717]',
                    )}>
                      {myCount}
                    </span>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Featured row — horizontal scroll-snap with chevron controls */}
          {tab === 'all' && activeFolder === 'all' && !search && featuredTemplates.length > 0 && (
            <section className="mb-12">
              <div className="flex items-end justify-between mb-4">
                <h2 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#6B7280]">
                  Featured Templates
                </h2>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => scrollFeatured(-1)}
                    className="w-8 h-8 rounded-full bg-[#F3F4F6] text-[#6B7280] hover:text-[#171717] hover:bg-[#E5E7EB] transition-all flex items-center justify-center"
                    aria-label="Scroll featured left"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => scrollFeatured(1)}
                    className="w-8 h-8 rounded-full bg-[#F3F4F6] text-[#6B7280] hover:text-[#171717] hover:bg-[#E5E7EB] transition-all flex items-center justify-center"
                    aria-label="Scroll featured right"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
              <div
                ref={featuredRowRef}
                className="flex gap-4 overflow-x-auto scroll-smooth snap-x snap-mandatory pb-2 -mx-2 px-2"
                style={{ scrollbarWidth: 'none' }}
              >
                {featuredTemplates.map((template) => {
                  const preview = previews[template.id];
                  const isCreating = creatingFromTemplate === template.id;
                  return (
                    <div
                      key={template.id}
                      className="snap-start shrink-0 w-[260px] sm:w-[300px] lg:w-[320px]"
                    >
                      <TemplateCard
                        template={template}
                        preview={preview}
                        isCreating={isCreating}
                        onClick={() => handleUseTemplate(template)}
                      />
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Folder pills */}
          <div className="flex gap-2 flex-wrap mb-6">
            <button
              onClick={() => setActiveFolder('all')}
              className={cn(
                'px-3 py-1.5 rounded-full text-[12px] font-medium transition-all',
                activeFolder === 'all'
                  ? 'bg-[#171717] text-white'
                  : 'bg-[#F3F4F6] text-[#6B7280] hover:bg-[#E5E7EB] hover:text-[#171717]',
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
                    ? 'bg-[#171717] text-white'
                    : 'bg-[#F3F4F6] text-[#6B7280] hover:bg-[#E5E7EB] hover:text-[#171717]',
                )}
              >
                {folder.name}
              </button>
            ))}
          </div>

          {/* All Templates grid */}
          {filteredAvailable.length > 0 ? (
            <>
              <div className="flex items-end justify-between mb-4">
                <h2 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#6B7280]">
                  {tab === 'mine' ? 'Your Templates' : 'All Templates'}
                </h2>
                <span className="text-[11px] text-[#9CA3AF]">
                  {filteredAvailable.length} {filteredAvailable.length === 1 ? 'template' : 'templates'}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
                {filteredAvailable.map((template) => {
                  const preview = previews[template.id];
                  const isCreating = creatingFromTemplate === template.id;
                  return (
                    <TemplateCard
                      key={template.id}
                      template={template}
                      preview={preview}
                      isCreating={isCreating}
                      onClick={() => handleUseTemplate(template)}
                    />
                  );
                })}
              </div>
            </>
          ) : (
            <div className="py-24 text-center">
              <div className="w-12 h-12 rounded-full bg-[#F3F4F6] flex items-center justify-center mx-auto mb-3">
                <Sparkles className="h-5 w-5 text-[#9CA3AF]" />
              </div>
              <p className="text-[#171717] text-sm font-medium">
                {tab === 'mine' ? 'No templates used yet' : 'No templates match your filters'}
              </p>
              <p className="text-[#9CA3AF] text-xs mt-1">
                {tab === 'mine'
                  ? 'Run a workflow created from a template to see it here.'
                  : 'Try a different folder or clear your search.'}
              </p>
            </div>
          )}

          {/* Coming Soon */}
          {filteredComingSoon.length > 0 && (
            <div className="mt-14">
              <div className="flex items-end justify-between mb-4">
                <h2 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#6B7280] flex items-center gap-2">
                  <Lock className="h-3 w-3" />
                  Coming Soon
                </h2>
                <span className="text-[11px] text-[#9CA3AF]">{filteredComingSoon.length}</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
                {filteredComingSoon.map((template) => (
                  <div
                    key={template.id}
                    className="relative aspect-[9/16] rounded-2xl overflow-hidden bg-[#0a0a0a] opacity-60 ring-1 ring-black/5"
                  >
                    <TemplatePoster template={template} />
                    <div className="absolute top-3 right-3 z-10">
                      <span className="px-2 py-0.5 bg-white/15 text-white rounded-md text-[10px] font-medium backdrop-blur-sm">
                        Soon
                      </span>
                    </div>
                    <div className="absolute inset-x-0 bottom-0 p-4 pt-14 bg-gradient-to-t from-black via-black/60 to-transparent">
                      <h3 className="text-white text-[15px] font-semibold leading-tight line-clamp-2">
                        {template.name}
                      </h3>
                      <p className="text-white/40 text-[11px] mt-1">Coming soon</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </AppLayout>
    </AuthGuard>
  );
}
