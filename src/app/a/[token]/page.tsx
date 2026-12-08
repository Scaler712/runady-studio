'use client';

import { use, useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Loader2, Zap, ArrowRight, Copy as CopyIcon } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { toast } from 'sonner';

interface AppPreview {
  name: string;
  description: string | null;
  nodeCount: number;
  inputs: { key: string; label: string; type: string; defaultValue: string }[];
}

export default function MiniAppPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();

  const [preview, setPreview] = useState<AppPreview | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [cloning, setCloning] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/public/workflow/${token}`)
      .then(async (r) => {
        if (!r.ok) throw new Error('not found');
        return r.json();
      })
      .then((data: AppPreview) => {
        if (!cancelled) setPreview(data);
      })
      .catch(() => {
        if (!cancelled) setNotFound(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  const handleUse = useCallback(async () => {
    if (!user) {
      // Send to login, return here afterwards.
      localStorage.setItem('runady_return_to', `/a/${token}`);
      router.push('/login');
      return;
    }
    setCloning(true);
    try {
      const res = await fetch(`/api/public/workflow/${token}/clone`, {
        method: 'POST',
        credentials: 'include',
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Could not add this app');
        return;
      }
      toast.success('Added to your workspace');
      router.push(`/workflows/${data.id}`);
    } catch {
      toast.error('Something went wrong');
    } finally {
      setCloning(false);
    }
  }, [user, token, router]);

  return (
    <div className="min-h-screen bg-[#FCFCFC] flex flex-col">
      {/* Header */}
      <header className="flex items-center justify-between px-6 py-4 border-b border-[rgba(34,42,53,0.06)]">
        <Link href="/" className="flex items-center gap-1.5">
          <span className="font-cal text-xl text-[#171717] tracking-tight">Runady</span>
          <span className="w-1.5 h-1.5 rounded-full bg-[#C15F3C] mb-2.5" />
        </Link>
        {!authLoading && !user && (
          <Link href="/login" className="text-[13px] text-[#6B7280] hover:text-[#171717]">
            Sign in
          </Link>
        )}
      </header>

      <main className="flex-1 flex items-start justify-center px-6 py-12">
        <div className="w-full max-w-[560px]">
          {loading ? (
            <div className="flex justify-center py-24">
              <Loader2 className="h-6 w-6 animate-spin text-[#ABABAB]" />
            </div>
          ) : notFound || !preview ? (
            <div className="text-center py-20">
              <div className="w-12 h-12 rounded-full bg-[#F3F4F6] flex items-center justify-center mx-auto mb-3">
                <Zap className="h-5 w-5 text-[#9CA3AF]" />
              </div>
              <p className="text-[#171717] text-sm font-medium">This app isn’t available</p>
              <p className="text-[#9CA3AF] text-xs mt-1">The link may be unpublished or incorrect.</p>
              <Link href="/" className="inline-block mt-4 text-[13px] text-[#C15F3C] hover:underline">
                Go to Runady
              </Link>
            </div>
          ) : (
            <>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FDF3EF] text-[#C15F3C] text-[11px] font-medium mb-4">
                <Zap className="h-3 w-3" /> Runady App
              </div>
              <h1 className="text-2xl md:text-3xl font-semibold text-[#171717] tracking-tight">{preview.name}</h1>
              {preview.description && (
                <p className="text-[#6B7280] text-[14px] mt-2 leading-relaxed">{preview.description}</p>
              )}
              <p className="text-[#9CA3AF] text-[12px] mt-1">{preview.nodeCount} node{preview.nodeCount === 1 ? '' : 's'}</p>

              {/* Inputs preview */}
              {preview.inputs.length > 0 && (
                <div className="mt-6 bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-5" style={{ boxShadow: 'var(--shadow-card)' }}>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280] mb-3">Inputs you’ll fill</p>
                  <ul className="space-y-2">
                    {preview.inputs.map((inp) => (
                      <li key={inp.key} className="flex items-center gap-2 text-[13px] text-[#374151]">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#C15F3C]" />
                        {inp.label}
                        <span className="text-[11px] text-[#9CA3AF]">· {inp.type}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* CTA */}
              <button
                onClick={handleUse}
                disabled={cloning}
                className="mt-6 w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 bg-[#C15F3C] hover:bg-[#A8502F] text-white rounded-full text-[14px] font-semibold disabled:opacity-60 transition-colors"
              >
                {cloning ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CopyIcon className="h-4 w-4" />
                )}
                {user ? 'Add to my workspace' : 'Sign in to use this app'}
                {!cloning && <ArrowRight className="h-4 w-4" />}
              </button>
              <p className="text-center text-[12px] text-[#9CA3AF] mt-3">
                Adds a copy to your workspace — runs on your own credits and keys.
              </p>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
