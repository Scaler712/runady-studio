'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Sparkles,
  Video,
  Image,
  Layers,
  Clock,
  Wand2,
  ArrowRight,
  ScanFace,
  type LucideIcon,
} from 'lucide-react';
import { getRecentTools } from '@/lib/recent-tools';
import { MissingKeysBanner } from '@/components/missing-keys-banner';

// ─── Types ────────────────────────────────────────────────────
interface Tool {
  id: string;
  name: string;
  description: string;
  icon: LucideIcon;
  href: string;
  badge?: 'Popular' | 'New' | 'Beta';
}

interface ToolCategory {
  name: string;
  tools: Tool[];
}

// ─── Data ─────────────────────────────────────────────────────
const ALL_TOOLS: Tool[] = [
  { id: 'image', name: 'Image Gen', description: 'Generate a single AI image from a prompt', icon: Image, href: '/generate?tab=image' },
  { id: 'imageToVideo', name: 'Image to Video', description: 'Animate product images with 6 animation styles', icon: Sparkles, href: '/generate?tab=imageToVideo' },
  { id: 'videoGen', name: 'Video Gen', description: 'All AI models: Veo 3.1, Kling 3.0, Runway, Grok, Hailuo, Seedance', icon: Sparkles, href: '/generate?tab=videoGen', badge: 'New' },
  { id: 'longform', name: 'UGC Gen', description: 'Generate longer UGC-style content', icon: Clock, href: '/generate?tab=longform' },
  { id: 'identitySwap', name: 'Identity Swap', description: 'Scrape IG poses and recreate them with your AI avatar', icon: ScanFace, href: '/generate?tab=identitySwap', badge: 'New' },
  { id: 'videoSwap', name: 'Motion Swap', description: 'Scrape IG videos and swap your avatar in using Kling V3', icon: Video, href: '/generate?tab=videoSwap', badge: 'New' },
  { id: 'bulk', name: 'Bulk Image Gen', description: 'Generate up to 50 images at once', icon: Layers, href: '/generate?tab=bulk' },
  { id: 'smartAds', name: 'URL To Ads', description: 'AI-powered ad creation with hook frameworks and angles', icon: Sparkles, href: '/generate?tab=smartAds', badge: 'Popular' },
  { id: 'deconstruct', name: 'Video Deconstructor', description: 'Frame-by-frame FUMOMZI analysis of any video', icon: Wand2, href: '/generate?tab=deconstruct', badge: 'Beta' },
];

const TOOL_CATEGORIES: ToolCategory[] = [
  {
    name: 'Generate',
    tools: ALL_TOOLS.filter(t => ['image', 'imageToVideo', 'videoGen', 'longform'].includes(t.id)),
  },
  {
    name: 'Swap',
    tools: ALL_TOOLS.filter(t => ['identitySwap', 'videoSwap'].includes(t.id)),
  },
  {
    name: 'Bulk & Ads',
    tools: ALL_TOOLS.filter(t => ['bulk', 'smartAds'].includes(t.id)),
  },
  {
    name: 'Advanced',
    tools: ALL_TOOLS.filter(t => ['deconstruct'].includes(t.id)),
  },
];

// ─── Component ────────────────────────────────────────────────
export function GenerateToolPicker() {
  const [recentToolIds, setRecentToolIds] = useState<string[]>([]);

  useEffect(() => {
    setRecentToolIds(getRecentTools());
  }, []);

  const recentTools = recentToolIds
    .map(id => ALL_TOOLS.find(t => t.id === id))
    .filter(Boolean) as Tool[];

  return (
    <div className="px-4 py-6 md:px-6 md:py-10 max-w-5xl mx-auto">
      <MissingKeysBanner />
      {/* Header */}
      <div className="mb-10">
        <h1 className="text-2xl font-semibold text-[#171717] tracking-tight">Generate</h1>
        <p className="text-sm text-[#9CA3AF] mt-1">Choose a tool to start creating content</p>
      </div>

      {/* Recently Used */}
      {recentTools.length > 0 && (
        <div className="mb-10">
          <h2 className="text-[11px] font-semibold text-[#9CA3AF] uppercase tracking-widest mb-4">Recently Used</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {recentTools.map(tool => (
              <ToolCard key={`recent-${tool.id}`} tool={tool} />
            ))}
          </div>
        </div>
      )}

      {/* Tool Categories */}
      {TOOL_CATEGORIES.map(category => (
        <div key={category.name} className="mb-10">
          <h2 className="text-[11px] font-semibold text-[#9CA3AF] uppercase tracking-widest mb-4">{category.name}</h2>
          <div className={`grid gap-3 ${
            category.name === 'Quick Start' ? 'grid-cols-1 md:grid-cols-2' :
            category.name === 'Image Tools' ? 'grid-cols-1 md:grid-cols-3' :
            category.name === 'Advanced' ? 'grid-cols-1 md:grid-cols-2' :
            'grid-cols-1 md:grid-cols-2 lg:grid-cols-3'
          }`}>
            {category.tools.map(tool => (
              <ToolCard key={tool.id} tool={tool} variant={category.name === 'Quick Start' ? 'hero' : 'standard'} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

// ─── Tool Card ────────────────────────────────────────────────
function ToolCard({ tool, variant = 'standard' }: { tool: Tool; variant?: 'hero' | 'standard' }) {
  if (variant === 'hero') {
    return (
      <Link
        href={tool.href}
        prefetch={false}
        className="group rounded-2xl border border-[rgba(34,42,53,0.06)] bg-white p-6 h-40 flex flex-col justify-between hover:border-[rgba(34,42,53,0.12)] hover:shadow-sm transition-all duration-200"
      >
        <div className="flex items-start justify-between">
          <div className="w-10 h-10 rounded-xl bg-[#171717] flex items-center justify-center">
            <tool.icon className="h-[18px] w-[18px] text-white" />
          </div>
          <div className="flex items-center gap-2">
            {tool.badge && <Badge label={tool.badge} />}
            <ArrowRight className="h-4 w-4 text-[#D1D5DB] opacity-0 group-hover:opacity-100 transition-opacity duration-200" />
          </div>
        </div>
        <div>
          <h3 className="text-[15px] font-semibold text-[#171717] mb-0.5">{tool.name}</h3>
          <p className="text-[13px] text-[#9CA3AF] leading-snug line-clamp-2">{tool.description}</p>
        </div>
      </Link>
    );
  }

  return (
    <Link
      href={tool.href}
      prefetch={false}
      className="group rounded-2xl border border-[rgba(34,42,53,0.06)] bg-white p-5 hover:border-[rgba(34,42,53,0.12)] hover:shadow-sm transition-all duration-200"
    >
      <div className="flex items-start gap-3.5">
        <div className="w-9 h-9 rounded-xl bg-[#F3F4F6] flex items-center justify-center flex-shrink-0 group-hover:bg-[#E5E7EB] transition-colors duration-200">
          <tool.icon className="h-[16px] w-[16px] text-[#6B7280]" />
        </div>
        <div className="flex-1 min-w-0 pt-0.5">
          <div className="flex items-center gap-2">
            <h3 className="text-[13px] font-semibold text-[#171717]">{tool.name}</h3>
            {tool.badge && <Badge label={tool.badge} />}
          </div>
          <p className="text-[12px] text-[#9CA3AF] mt-0.5 leading-relaxed line-clamp-2">{tool.description}</p>
        </div>
        <ArrowRight className="h-3.5 w-3.5 text-[#D1D5DB] opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0 mt-1.5" />
      </div>
    </Link>
  );
}

// ─── Badge ────────────────────────────────────────────────────
function Badge({ label }: { label: string }) {
  const isHighlight = label === 'Popular' || label === 'New';
  return (
    <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded-md ${
      isHighlight
        ? 'bg-[#C15F3C]/10 text-[#C15F3C] border border-[#C15F3C]/20'
        : 'text-[#9CA3AF] border border-[rgba(34,42,53,0.06)]'
    }`}>
      {label}
    </span>
  );
}
