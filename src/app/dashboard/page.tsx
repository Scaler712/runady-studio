'use client';

import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import NextImage from 'next/image';
import { canOptimizeImage } from '@/lib/utils';
import {
  Video,
  Image,
  Wand2,
  ChevronRight,
  Clock,
  Sparkles,
  ScanFace,
  GitBranch,
  ArrowRight,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useWorkspace } from '@/context/workspace-context';
import { getWorkflows } from '@/lib/supabase/workflows';
import { getGenerations } from '@/lib/supabase/generations';
import { getSupabaseClient } from '@/lib/supabase/client';
import type { Generation } from '@/lib/supabase/types';
import { isBillingEnabled } from "@/lib/tiers";

// ─── Helpers ──────────────────────────────────────────────────
function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function getFirstName(user: { email?: string; user_metadata?: { full_name?: string; name?: string } } | null): string {
  if (!user) return '';
  const name = user.user_metadata?.full_name || user.user_metadata?.name || '';
  if (name) return name.split(' ')[0];
  const email = user.email || '';
  return email.split('@')[0] || '';
}

function formatTimeAgo(date: string): string {
  const now = new Date();
  const then = new Date(date);
  const diffMs = now.getTime() - then.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMins / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m`;
  if (diffHours < 24) return `${diffHours}h`;
  if (diffDays < 7) return `${diffDays}d`;
  return then.toLocaleDateString();
}

// ─── Create Actions (replaces URL input) ─────────────────────
const CREATE_ACTIONS = [
  { name: 'UGC Video', description: 'Long-form UGC content', icon: Clock, href: '/generate?tab=longform' },
  { name: 'Video Gen', description: 'AI video generation', icon: Video, href: '/generate?tab=videoGen' },
  { name: 'Image Gen', description: 'AI image creation', icon: Image, href: '/generate?tab=image' },
  { name: 'Smart Ads', description: 'URL to ad creatives', icon: Sparkles, href: '/generate?tab=smartAds' },
];

const MORE_TOOLS = [
  { name: 'Image to Video', href: '/generate?tab=imageToVideo' },
  { name: 'Identity Swap', href: '/generate?tab=identitySwap' },
  { name: 'Motion Swap', href: '/generate?tab=videoSwap' },
  { name: 'Workflows', href: '/workflows' },
];

// ─── Component ────────────────────────────────────────────────
export default function DashboardPage() {
  const { user } = useAuth();
  const { workspaceId } = useWorkspace();
  const [generations, setGenerations] = useState<Generation[]>([]);
  const [planName, setPlanName] = useState<string | null>(null);
  const [workflowCount, setWorkflowCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!user?.id || !workspaceId) return;
    const fetchData = async () => {
      setLoading(true);
      try {
        const supabase = getSupabaseClient();
        const [wf, gen, profileRes] = await Promise.all([
          getWorkflows(workspaceId),
          getGenerations(workspaceId),
          supabase.from('teams').select('plan').eq('id', workspaceId).single(),
        ]);
        setWorkflowCount(wf.length);
        setGenerations(gen);
        if (profileRes.data) {
          if (!isBillingEnabled()) {
            setPlanName('Self-hosted');
          } else {
            const plan = (profileRes.data as { plan?: string }).plan || 'free';
            setPlanName(plan.charAt(0).toUpperCase() + plan.slice(1));
          }
        }
      } catch (err) {
        console.error('Dashboard fetch error:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [user?.id, workspaceId]);

  const videoCount = useMemo(
    () => generations.filter((g) => g.type === 'video').length,
    [generations],
  );
  const recentGens = useMemo(() => generations.slice(0, 10), [generations]);
  const greeting = getGreeting();
  const firstName = getFirstName(user);

  return (
    <div>
      <div className="max-w-3xl mx-auto p-4 md:p-8">

        {/* ── Greeting + Inline Stats ──────────────────────── */}
        <div className={`mb-8 transition-all duration-500 ${mounted ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-3'}`}>
          <h1 className="text-2xl font-semibold text-[#171717] tracking-tight">
            {greeting}{firstName ? `, ${firstName}` : ''}
          </h1>
          {!loading && (
            <p className="text-[13px] text-[#9CA3AF] mt-1" style={{ fontVariantNumeric: 'tabular-nums' }}>
              {planName && <>{planName === 'Self-hosted' ? planName : `${planName} plan`}</>}
              {planName && generations.length > 0 && <span className="mx-1.5 text-[#D1D5DB]">&middot;</span>}
              {generations.length > 0 && <>{videoCount} videos</>}
              {workflowCount > 0 && <><span className="mx-1.5 text-[#D1D5DB]">&middot;</span>{workflowCount} workflows</>}
            </p>
          )}
        </div>

        {/* ── Create Actions (replaces URL input) ──────────── */}
        <div className={`mb-8 transition-all duration-500 delay-50 ${mounted ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-3'}`}>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {CREATE_ACTIONS.map((action) => (
              <Link
                key={action.name}
                href={action.href}
                className="group rounded-2xl border bg-white p-4 hover:border-[#171717]/20 transition-all duration-200"
                style={{ borderColor: 'rgba(34,42,53,0.06)' }}
              >
                <div className="w-8 h-8 rounded-lg bg-[#F3F4F6] flex items-center justify-center mb-3 group-hover:bg-[#171717] transition-colors duration-200">
                  <action.icon className="h-4 w-4 text-[#6B7280] group-hover:text-white transition-colors duration-200" />
                </div>
                <p className="text-[13px] font-medium text-[#171717]">{action.name}</p>
                <p className="text-[11px] text-[#9CA3AF] mt-0.5">{action.description}</p>
              </Link>
            ))}
          </div>
          {/* More tools row */}
          <div className="flex items-center gap-2 mt-3">
            {MORE_TOOLS.map((tool) => (
              <Link
                key={tool.name}
                href={tool.href}
                className="text-[12px] text-[#9CA3AF] hover:text-[#171717] transition-colors"
              >
                {tool.name}
              </Link>
            ))}
            <Link
              href="/generate"
              className="text-[12px] text-[#9CA3AF] hover:text-[#171717] transition-colors ml-auto flex items-center gap-0.5"
            >
              All tools <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
        </div>

        {/* ── Recent ───────────────────────────────────────── */}
        <div className={`mb-8 transition-all duration-500 delay-100 ${mounted ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-3'}`}>
          <div className="flex items-center justify-between mb-3">
            <span className="text-[11px] font-medium text-[#9CA3AF] uppercase tracking-widest">Recent</span>
            <Link href="/library" className="text-[11px] text-[#9CA3AF] hover:text-[#6B7280] transition-colors flex items-center gap-0.5">
              View all <ChevronRight className="w-3 h-3" />
            </Link>
          </div>

          {loading ? (
            <div className="flex gap-3 overflow-hidden">
              {[0, 1, 2, 3, 4].map((i) => (
                <div key={i} className="flex-shrink-0 w-[140px]">
                  <div className="aspect-[4/5] rounded-xl bg-[#F3F4F6] animate-pulse" />
                  <div className="mt-2 h-2.5 bg-[#F3F4F6] rounded w-3/4 animate-pulse" />
                </div>
              ))}
            </div>
          ) : recentGens.length === 0 ? (
            <div
              className="rounded-2xl border bg-white px-5 py-8 text-center"
              style={{ borderColor: 'rgba(34,42,53,0.06)' }}
            >
              <Wand2 className="h-5 w-5 text-[#D1D5DB] mx-auto mb-2" />
              <p className="text-[13px] text-[#9CA3AF] mb-1">No generations yet</p>
              <Link
                href="/generate"
                className="text-[13px] text-[#171717] font-medium hover:underline"
              >
                Start creating
              </Link>
            </div>
          ) : (
            <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-thin -mx-4 px-4">
              {recentGens.map((gen) => (
                <Link
                  key={gen.id}
                  href="/library"
                  className="flex-shrink-0 w-[140px] group"
                >
                  <div className="aspect-[4/5] rounded-xl overflow-hidden bg-[#F3F4F6] border border-[rgba(34,42,53,0.06)] relative">
                    {gen.thumbnail_url ? (
                      canOptimizeImage(gen.thumbnail_url) ? (
                        <NextImage
                          src={gen.thumbnail_url}
                          alt=""
                          fill
                          sizes="140px"
                          quality={60}
                          className="object-cover group-hover:scale-[1.02] transition-transform duration-200"
                        />
                      ) : (
                        <img
                          src={gen.thumbnail_url}
                          alt=""
                          loading="lazy"
                          className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
                        />
                      )
                    ) : gen.type === 'video' && gen.output_url ? (
                      <video
                        src={gen.output_url}
                        muted
                        preload="metadata"
                        className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
                      />
                    ) : gen.type === 'image' && gen.output_url ? (
                      canOptimizeImage(gen.output_url) ? (
                        <NextImage
                          src={gen.output_url}
                          alt=""
                          fill
                          sizes="140px"
                          quality={60}
                          className="object-cover group-hover:scale-[1.02] transition-transform duration-200"
                        />
                      ) : (
                        <img
                          src={gen.output_url}
                          alt=""
                          loading="lazy"
                          className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
                        />
                      )
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        {gen.type === 'video' ? (
                          <Video className="h-5 w-5 text-[#D1D5DB]" />
                        ) : (
                          <Image className="h-5 w-5 text-[#D1D5DB]" />
                        )}
                      </div>
                    )}
                    {/* Type badge */}
                    <div className="absolute top-1.5 left-1.5 px-1.5 py-0.5 bg-black/50 backdrop-blur-sm rounded text-[10px] text-white font-medium uppercase">
                      {gen.type}
                    </div>
                  </div>
                  <div className="mt-1.5 flex items-center justify-between">
                    <span className="text-[11px] text-[#9CA3AF]">
                      {gen.created_at ? formatTimeAgo(gen.created_at) : ''}
                    </span>
                    <StatusDot status={gen.status || 'pending'} />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

      </div>
    </div>
  );
}

// ─── Subcomponents ──────────────────────────────────────────

function StatusDot({ status }: { status: string }) {
  const dotColor: Record<string, string> = {
    completed: 'bg-emerald-500',
    succeeded: 'bg-emerald-500',
    processing: 'bg-[#6B7280]',
    pending: 'bg-[#D1D5DB]',
    failed: 'bg-red-500',
  };

  return (
    <span className={`w-1.5 h-1.5 rounded-full ${dotColor[status] || 'bg-[#D1D5DB]'}`} />
  );
}
