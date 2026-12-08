'use client';

import { useState, useCallback, useMemo, useEffect, useRef, DragEvent } from 'react';
import { createPortal } from 'react-dom';
import {
  Search,
  ChevronRight,
  ArrowLeft,
  Play,
  ImagePlus,
  MessageSquare,
  Sparkles,
  Video,
  Mic,
  AudioLines,
  Download,
  FileText,
  Layers,
  Film,
  Clapperboard,
  UserRound,
  Maximize2,
  ScanFace,
  Zap,
  Copy,
  RefreshCw,
  UserCheck,
  Link,
  StickyNote,
  MessagesSquare,
  Globe,
  FileUp,
  Group,
  Repeat,
  Bot,
  Combine,
  ScanSearch,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  NODE_CATALOG,
  PANEL_CATEGORIES,
  FREQUENTLY_USED_TYPES,
} from '@/lib/workflows/constants';
import type { WorkflowNodeType, NodeCatalogEntry } from '@/lib/workflows/types';
import { ScrollArea } from '@/components/ui/scroll-area';
import { InstagramReelBrowser, type ReelItem } from './instagram-reel-browser';
import { useWorkflowStore } from '@/lib/workflows/store';
import { toast } from 'sonner';

// ---------------------------------------------------------------------------
// Lucide icon map
// ---------------------------------------------------------------------------

const LUCIDE_ICON_MAP: Record<string, LucideIcon> = {
  Play, ImagePlus, MessageSquare, Sparkles, Video, Mic, AudioLines,
  Download, FileText, Layers, Film, Clapperboard, UserRound, Maximize2,
  ScanFace, Zap, Copy, RefreshCw, UserCheck, Link, StickyNote,
  MessagesSquare, Globe, FileUp, Group, Repeat, Bot, Combine, ScanSearch,
};

// ---------------------------------------------------------------------------
// Brand SVGs — rendered with real brand colors
// ---------------------------------------------------------------------------

function IconYoutube({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="2" y="4.5" width="20" height="15" rx="4" fill="#FF0000" />
      <path d="M10 8.5v7l6-3.5-6-3.5z" fill="#fff" />
    </svg>
  );
}

function IconTiktok({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      {/* Shadow layers for TikTok's signature offset effect */}
      <path d="M9 12a4 4 0 104 4V4a5 5 0 005 5" stroke="#25F4EE" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M9.5 12.5a4 4 0 104 4V4.5a5 5 0 005 5" stroke="#FE2C55" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" opacity="0.7" />
      <path d="M9 12a4 4 0 104 4V4a5 5 0 005 5" stroke="#111" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function IconInstagram({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="ig-grad" x1="2" y1="22" x2="22" y2="2" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#feda75" />
          <stop offset="25%" stopColor="#fa7e1e" />
          <stop offset="50%" stopColor="#d62976" />
          <stop offset="75%" stopColor="#962fbf" />
          <stop offset="100%" stopColor="#4f5bd5" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="20" height="20" rx="5" stroke="url(#ig-grad)" strokeWidth="2" />
      <circle cx="12" cy="12" r="5" stroke="url(#ig-grad)" strokeWidth="2" />
      <circle cx="17.5" cy="6.5" r="1.5" fill="url(#ig-grad)" />
    </svg>
  );
}

function IconWebScraper({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="12" cy="12" r="10" stroke="#6B7280" strokeWidth="1.8" />
      <ellipse cx="12" cy="12" rx="4.5" ry="10" stroke="#6B7280" strokeWidth="1.8" />
      <path d="M2.5 9.5h19M2.5 14.5h19" stroke="#6B7280" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// NodeIcon — exported
// ---------------------------------------------------------------------------

/** Set of icon names that are brand icons with their own colors */
export const BRAND_ICONS = new Set(['YoutubeIcon', 'TiktokIcon', 'InstagramIcon', 'WebScraperIcon']);

export function NodeIcon({ iconName, className, strokeWidth = 2 }: { iconName: string; className?: string; strokeWidth?: number }) {
  // Brand icons — use only size classes, ignore color classes since they have built-in brand colors
  const sizeOnly = className?.replace(/text-\[.*?\]|text-\w+-\d+/g, '').trim();

  if (iconName === 'YoutubeIcon') return <IconYoutube className={sizeOnly} />;
  if (iconName === 'TiktokIcon') return <IconTiktok className={sizeOnly} />;
  if (iconName === 'InstagramIcon') return <IconInstagram className={sizeOnly} />;
  if (iconName === 'WebScraperIcon') return <IconWebScraper className={sizeOnly} />;

  const Icon = LUCIDE_ICON_MAP[iconName] || Sparkles;
  return <Icon className={className} strokeWidth={strokeWidth} />;
}

// ---------------------------------------------------------------------------
// Neutral panel icon styling — monochrome to match the rest of the app
// ---------------------------------------------------------------------------

const PANEL_ICON_BG = 'bg-[#2a2a2a]';
const PANEL_ICON_TEXT = 'text-[#888]';

// ---------------------------------------------------------------------------
// Category display config — icon + description for the top-level view
// ---------------------------------------------------------------------------

const CATEGORY_DISPLAY: Record<string, {
  icon: string;
  description: string;
}> = {
  generation: { icon: 'Sparkles', description: 'Generate content with AI' },
  processing: { icon: 'Zap', description: 'Transform and enhance media' },
  scraping: { icon: 'Globe', description: 'Import from the web' },
  input: { icon: 'FileUp', description: 'Starting point for most agents' },
  control: { icon: 'Play', description: 'Workflow logic & execution' },
  output: { icon: 'Download', description: 'Export and deliver results' },
};

// ---------------------------------------------------------------------------
// Drag ghost helper
// ---------------------------------------------------------------------------

function setDragGhost(label: string, e: DragEvent) {
  const ghost = document.createElement('div');
  ghost.textContent = label;
  ghost.style.cssText =
    'position:fixed;top:-200px;left:-200px;padding:6px 14px;background:#333;color:white;border-radius:12px;font-size:12px;font-weight:500;white-space:nowrap;z-index:9999;pointer-events:none;';
  document.body.appendChild(ghost);
  e.dataTransfer.setDragImage(ghost, 0, 0);
  requestAnimationFrame(() => document.body.removeChild(ghost));
}

// ---------------------------------------------------------------------------
// FrequentlyUsedGrid — 2-column quick-add grid
// ---------------------------------------------------------------------------

function FrequentlyUsedGrid({
  onAdd,
}: {
  onAdd: (type: WorkflowNodeType) => void;
}) {
  const items = useMemo(
    () =>
      FREQUENTLY_USED_TYPES.map((type) =>
        NODE_CATALOG.find((n) => n.type === type),
      ).filter(Boolean) as NodeCatalogEntry[],
    [],
  );

  return (
    <div className="grid grid-cols-2 gap-x-2 gap-y-1">
      {items.map((entry) => {
        const handleDragStart = (e: DragEvent<HTMLButtonElement>) => {
          e.dataTransfer.setData('application/workflow-node', entry.type);
          e.dataTransfer.effectAllowed = 'move';
          setDragGhost(entry.label, e);
        };

        const shortLabel = entry.label
          .replace(' Generation', '')
          .replace(' / TTS', '');

        return (
          <button
            key={entry.type}
            onClick={() => onAdd(entry.type)}
            draggable
            onDragStart={handleDragStart}
            className="flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-[#222] transition-colors cursor-grab active:cursor-grabbing"
          >
            <div className={cn(
              'shrink-0 w-10 h-10 rounded-xl flex items-center justify-center',
              PANEL_ICON_BG,
            )}>
              <NodeIcon iconName={entry.icon} className={cn('h-[18px] w-[18px]', PANEL_ICON_TEXT)} strokeWidth={2.25} />
            </div>
            <span className="text-[13px] font-medium text-[#ccc]">
              {shortLabel}
            </span>
          </button>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------
// CategoryRow — top-level category item with chevron (opens sub-view)
// ---------------------------------------------------------------------------

function CategoryRow({
  catKey,
  label,
  nodeCount,
  onClick,
}: {
  catKey: string;
  label: string;
  nodeCount: number;
  onClick: () => void;
}) {
  const display = CATEGORY_DISPLAY[catKey];
  if (!display) return null;

  return (
    <button
      onClick={onClick}
      className="w-full flex items-center gap-3.5 px-3 py-3.5 rounded-xl hover:bg-[#222] transition-colors text-left group"
    >
      <div className={cn(
        'shrink-0 w-11 h-11 rounded-xl flex items-center justify-center',
        PANEL_ICON_BG,
      )}>
        <NodeIcon iconName={display.icon} className={cn('h-5 w-5', PANEL_ICON_TEXT)} strokeWidth={2.25} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-[14px] font-semibold text-[#e0e0e0] leading-snug">
          {label}
        </div>
        <div className="text-[12px] text-[#777] leading-snug mt-0.5">
          {display.description}
        </div>
      </div>
      <ChevronRight className="shrink-0 h-4 w-4 text-[#D1D5DB] group-hover:text-[#777] transition-colors" />
    </button>
  );
}

// ---------------------------------------------------------------------------
// NodeListItem — individual node row in sub-view
// ---------------------------------------------------------------------------

function NodeListItem({
  entry,
  onAdd,
}: {
  entry: NodeCatalogEntry;
  onAdd: (type: WorkflowNodeType) => void;
}) {
  const isBrand = BRAND_ICONS.has(entry.icon);

  const handleDragStart = useCallback(
    (e: DragEvent) => {
      e.dataTransfer.setData('application/workflow-node', entry.type);
      e.dataTransfer.effectAllowed = 'move';
      setDragGhost(entry.label, e);
    },
    [entry.type, entry.label],
  );

  return (
    <button
      onClick={() => onAdd(entry.type)}
      draggable
      onDragStart={handleDragStart}
      className="w-full flex items-center gap-3.5 px-3 py-3 rounded-xl hover:bg-[#222] transition-colors text-left cursor-grab active:cursor-grabbing group"
    >
      <div className={cn(
        'shrink-0 w-11 h-11 rounded-xl flex items-center justify-center',
        isBrand ? 'bg-[#333]' : PANEL_ICON_BG,
      )}>
        <NodeIcon iconName={entry.icon} className={cn('h-5 w-5', PANEL_ICON_TEXT)} strokeWidth={2.25} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-[14px] font-semibold text-[#e0e0e0] leading-snug">
          {entry.label}
        </div>
        <div className="text-[12px] text-[#777] leading-snug mt-0.5">
          {entry.description}
        </div>
      </div>
    </button>
  );
}

// ---------------------------------------------------------------------------
// AddNodePanel
// ---------------------------------------------------------------------------

interface AddNodePanelProps {
  isOpen: boolean;
  onClose: () => void;
  onAddNode: (type: WorkflowNodeType) => void;
}

export function AddNodePanel({ isOpen, onClose, onAddNode }: AddNodePanelProps) {
  const [search, setSearch] = useState('');
  const [openCategory, setOpenCategory] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);
  const [panelLeft, setPanelLeft] = useState(64);
  const panelRef = useRef<HTMLDivElement>(null);
  const [isReelBrowserOpen, setIsReelBrowserOpen] = useState(false);

  const addNode = useWorkflowStore((s) => s.addNode);
  const updateNodeConfig = useWorkflowStore((s) => s.updateNodeConfig);
  const triggerFitView = useWorkflowStore((s) => s.triggerFitView);
  const createPanel = useWorkflowStore((s) => s.createPanel);
  const updatePanelConfig = useWorkflowStore((s) => s.updatePanelConfig);
  const organizePanelNodes = useWorkflowStore((s) => s.organizePanelNodes);

  const handleReelImport = useCallback(
    (reels: ReelItem[]) => {
      const nodeIds: string[] = [];
      reels.forEach((reel, i) => {
        const position = { x: 200 + i * 40, y: 200 + i * 40 };
        const nodeId = addNode('instagram_scraper', position);
        updateNodeConfig(nodeId, {
          url: reel.reelUrl,
          contentType: 'reel' as const,
          transcribe: true,
          thumbnailUrl: reel.thumbnailBase64 || undefined,
          caption: reel.caption || undefined,
          viewCount: reel.viewCount || undefined,
          likeCount: reel.likeCount || undefined,
          duration: reel.duration || undefined,
          ownerUsername: reel.ownerUsername || undefined,
        });
        nodeIds.push(nodeId);
      });

      const panelName = reels[0]?.ownerUsername
        ? `@${reels[0].ownerUsername} Reels`
        : 'Instagram Reels';
      const panelId = createPanel(panelName, nodeIds);

      if (panelId) {
        updatePanelConfig(panelId, { color: 'purple' });
        organizePanelNodes(panelId);
      }

      triggerFitView();
      toast.success(`Created "${panelName}" panel with ${reels.length} reel${reels.length !== 1 ? 's' : ''}`);
      setIsReelBrowserOpen(false);
      onClose();
    },
    [addNode, updateNodeConfig, triggerFitView, createPanel, updatePanelConfig, organizePanelNodes, onClose],
  );

  useEffect(() => { setMounted(true); }, []);

  useEffect(() => {
    const measure = () => {
      const sidebar = document.querySelector('aside');
      if (sidebar) setPanelLeft(sidebar.getBoundingClientRect().width);
    };
    measure();
    window.addEventListener('resize', measure);
    if (isOpen) measure();
    return () => window.removeEventListener('resize', measure);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) {
      setSearch('');
      setOpenCategory(null);
    }
  }, [isOpen]);

  useEffect(() => {
    const handleDragStart = () => { setTimeout(() => onClose(), 50); };
    const panel = panelRef.current;
    if (panel && isOpen) {
      panel.addEventListener('dragstart', handleDragStart);
      return () => panel.removeEventListener('dragstart', handleDragStart);
    }
  }, [isOpen, onClose]);

  const filteredNodes = useMemo(() => {
    if (!search.trim()) return null;
    const q = search.toLowerCase();
    return NODE_CATALOG.filter(
      (n) =>
        !n.hidden &&
        (n.label.toLowerCase().includes(q) ||
        n.description.toLowerCase().includes(q)),
    );
  }, [search]);

  const handleAdd = useCallback(
    (type: WorkflowNodeType) => { onAddNode(type); },
    [onAddNode],
  );

  const categorized = useMemo(
    () =>
      PANEL_CATEGORIES.map((cat) => ({
        ...cat,
        nodes: NODE_CATALOG.filter((n) => n.category === cat.key && !n.hidden),
      })).filter((cat) => cat.nodes.length > 0),
    [],
  );

  // Get nodes for the currently open sub-view
  const openCategoryData = useMemo(() => {
    if (!openCategory) return null;
    return categorized.find((c) => c.key === openCategory) || null;
  }, [openCategory, categorized]);

  if (!mounted) return null;

  const panelContent = (
    <>
      {/* Backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 z-[60]"
          style={{ left: panelLeft }}
          onClick={onClose}
        />
      )}

      {/* Panel */}
      <div
        ref={panelRef}
        className={cn(
          'fixed top-0 z-[61] h-full w-[380px]',
          'bg-[#1a1a1a] border-r border-[#2a2a2a]',
          'shadow-[4px_0_24px_rgba(0,0,0,0.3)]',
          'transition-transform duration-200 ease-out',
          isOpen ? 'translate-x-0' : '-translate-x-[440px]',
        )}
        style={{ left: panelLeft }}
      >
        {/* Header */}
        <div className="px-5 pt-5 pb-4">
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-[18px] w-[18px] text-[#D1D5DB]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search"
              className="w-full h-10 pl-10 pr-4 rounded-xl bg-transparent text-[14px] text-[#e0e0e0] placeholder:text-[#555] outline-none focus:bg-[#222] transition-colors"
              autoFocus={isOpen}
            />
          </div>
        </div>

        {/* Divider */}
        <div className="h-px bg-[#2a2a2a] mx-5" />

        {/* Content */}
        <ScrollArea className="h-[calc(100%-76px)]">
          <div className="px-4 pb-8">

            {/* ── Search results ── */}
            {filteredNodes !== null ? (
              <div className="pt-4">
                {filteredNodes.length === 0 ? (
                  <div className="text-center py-16">
                    <p className="text-[14px] text-[#777]">No nodes found</p>
                    <p className="text-[12px] text-[#D1D5DB] mt-1">Try a different search term</p>
                  </div>
                ) : (
                  <div className="space-y-0.5">
                    {filteredNodes.map((entry) => (
                      <NodeListItem key={entry.type} entry={entry} onAdd={handleAdd} />
                    ))}
                  </div>
                )}
              </div>

            /* ── Sub-view: category detail ── */
            ) : openCategoryData ? (
              <div className="pt-3">
                {/* Back button + category title */}
                <button
                  onClick={() => setOpenCategory(null)}
                  className="flex items-center gap-2 px-2 py-2 -ml-1 rounded-lg hover:bg-[#222] transition-colors mb-2"
                >
                  <ArrowLeft className="h-4 w-4 text-[#777]" />
                  <span className="text-[16px] font-semibold text-[#e0e0e0]">
                    {openCategoryData.label}
                  </span>
                </button>

                {/* Browse IG Reels in scraping */}
                {openCategoryData.key === 'scraping' && (
                  <button
                    onClick={() => { setIsReelBrowserOpen(true); onClose(); }}
                    className="w-full flex items-center gap-3.5 px-3 py-3 rounded-xl hover:bg-[#222] transition-colors text-left group mb-1"
                  >
                    <div className="shrink-0 w-11 h-11 rounded-xl bg-[#2a2a2a] flex items-center justify-center">
                      <IconInstagram className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[14px] font-semibold text-[#e0e0e0] leading-snug">
                        Browse IG Reels
                      </div>
                      <div className="text-[12px] text-[#777] leading-snug mt-0.5">
                        Search a profile &amp; batch-import reels
                      </div>
                    </div>
                  </button>
                )}

                {/* Node list */}
                <div className="space-y-0.5">
                  {openCategoryData.nodes.map((entry) => (
                    <NodeListItem key={entry.type} entry={entry} onAdd={handleAdd} />
                  ))}
                </div>
              </div>

            /* ── Default: frequently used + categories ── */
            ) : (
              <>
                {/* Frequently Used */}
                <div className="pt-5 pb-4">
                  <div className="text-[10px] font-medium text-[#777] uppercase tracking-widest px-3 mb-3">
                    Frequently Used
                  </div>
                  <FrequentlyUsedGrid onAdd={handleAdd} />
                </div>

                <div className="h-px bg-[#2a2a2a] mx-3" />

                {/* Category rows */}
                <div className="pt-4 space-y-0.5">
                  {categorized.map((cat) => (
                    <CategoryRow
                      key={cat.key}
                      catKey={cat.key}
                      label={cat.label}
                      nodeCount={cat.nodes.length}
                      onClick={() => setOpenCategory(cat.key)}
                    />
                  ))}
                </div>
              </>
            )}
          </div>
        </ScrollArea>
      </div>
    </>
  );

  return (
    <>
      {createPortal(panelContent, document.body)}
      <InstagramReelBrowser
        open={isReelBrowserOpen}
        onOpenChange={setIsReelBrowserOpen}
        onImport={handleReelImport}
      />
    </>
  );
}
