'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { Zap, Loader2, FileText, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import type { CampaignWithDetails } from '@/lib/supabase/campaign-manager';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface ScriptItem {
  id: string;
  title: string;
  script_type: string;
  hook: string;
  overall_score: number | null;
  approval_status: string;
  created_at: string;
}

interface CampaignContentTabProps {
  campaignId: string;
  campaign: CampaignWithDetails;
  onRefresh: () => void;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function CampaignContentTab({
  campaignId,
  campaign,
  onRefresh,
}: CampaignContentTabProps) {
  const [scripts, setScripts] = useState<ScriptItem[]>([]);
  const [loadingScripts, setLoadingScripts] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [generateCount, setGenerateCount] = useState(10);
  const pollingRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // -----------------------------------------------------------------------
  // Load scripts (all scripts for this campaign)
  // -----------------------------------------------------------------------

  const loadScripts = useCallback(async () => {
    setLoadingScripts(true);
    try {
      const res = await fetch(`/api/campaigns/${campaignId}/scripts`);
      if (res.ok) {
        const data = await res.json();
        setScripts(data.items ?? []);
      }
    } catch {
      toast.error('Failed to load scripts');
    } finally {
      setLoadingScripts(false);
    }
  }, [campaignId]);

  useEffect(() => {
    loadScripts();
  }, [loadScripts]);

  // -----------------------------------------------------------------------
  // Poll batch status
  // -----------------------------------------------------------------------

  const pollBatchStatus = useCallback(
    (batchId: string) => {
      const poll = async () => {
        try {
          const res = await fetch(
            `/api/campaigns/${campaignId}/scripts/generate?batch_id=${batchId}`,
          );
          if (res.ok) {
            const data = await res.json();
            if (data.batch?.status === 'completed' || data.batch?.status === 'failed') {
              toast.success(
                data.batch.status === 'completed'
                  ? `Batch complete: ${data.batch.total_passed} scripts generated`
                  : 'Script generation failed',
              );
              loadScripts();
              onRefresh();
              return;
            }
          }
          pollingRef.current = setTimeout(poll, 5000);
        } catch {
          pollingRef.current = setTimeout(poll, 10000);
        }
      };
      pollingRef.current = setTimeout(poll, 3000);
    },
    [campaignId, loadScripts, onRefresh],
  );

  // Cleanup polling on unmount
  useEffect(() => {
    return () => {
      if (pollingRef.current) clearTimeout(pollingRef.current);
    };
  }, []);

  // -----------------------------------------------------------------------
  // Generate scripts
  // -----------------------------------------------------------------------

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      const res = await fetch(
        `/api/campaigns/${campaignId}/scripts/generate`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            count: generateCount,
            product_name: campaign.name,
            product_description: campaign.description || campaign.name,
            niche: campaign.niche || 'general',
            target_audience: campaign.target_audience || '',
            auto_approve_above: campaign.auto_approve_enabled
              ? campaign.auto_approve_threshold
              : undefined,
          }),
        },
      );

      if (res.ok) {
        const data = await res.json();
        toast.success(`Generating ${generateCount} scripts in the background`);
        if (data.batch_id) {
          pollBatchStatus(data.batch_id);
        }
      } else {
        toast.error('Failed to start script generation');
      }
    } catch {
      toast.error('Error starting generation');
    } finally {
      setGenerating(false);
    }
  };

  // -----------------------------------------------------------------------
  // Render
  // -----------------------------------------------------------------------

  return (
    <div className="space-y-4">
      {/* Bulk Script Generation */}
      <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-5" style={{ boxShadow: 'var(--shadow-card)' }}>
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-[#171717]">Bulk Script Generation</h3>
            <p className="text-xs text-[#6B7280] mt-1">
              Generate diverse scripts using AI with automatic deduplication
            </p>
          </div>
          <div className="flex items-center gap-3">
            <select
              value={generateCount}
              onChange={(e) => setGenerateCount(Number(e.target.value))}
              className="px-3 py-2 bg-white border border-[rgba(34,42,53,0.07)] rounded-xl text-sm text-[#171717]"
            >
              <option value={5}>5 scripts</option>
              <option value={10}>10 scripts</option>
              <option value={15}>15 scripts</option>
              <option value={20}>20 scripts</option>
              <option value={25}>25 scripts</option>
            </select>
            <Button
              onClick={handleGenerate}
              disabled={generating}
              className="bg-[#171717] text-white hover:bg-[#171717]/90 rounded-xl"
            >
              {generating ? (
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
              ) : (
                <Zap className="h-4 w-4 mr-2" />
              )}
              Generate
            </Button>
          </div>
        </div>
      </div>

      {/* Scripts List */}
      {loadingScripts ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-[#9CA3AF]" />
        </div>
      ) : scripts.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-8 text-center" style={{ boxShadow: 'var(--shadow-card)' }}>
          <FileText className="h-8 w-8 text-[#9CA3AF] mx-auto mb-3" />
          <p className="text-sm text-[#6B7280]">No scripts yet for this campaign</p>
          <p className="text-xs text-[#9CA3AF] mt-1">Generate scripts above to get started</p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] overflow-hidden" style={{ boxShadow: 'var(--shadow-card)' }}>
          <div className="px-5 py-3 border-b border-[rgba(34,42,53,0.04)] flex items-center justify-between bg-[#F9FAFB]">
            <span className="text-xs font-medium text-[#9CA3AF]">
              {scripts.length} script{scripts.length !== 1 ? 's' : ''}
            </span>
            <Button
              variant="ghost"
              size="sm"
              onClick={loadScripts}
              className="h-7 text-xs"
            >
              <RefreshCw className="h-3 w-3 mr-1" /> Refresh
            </Button>
          </div>
          {scripts.map((script, idx) => (
            <div
              key={script.id}
              className={`px-5 py-4 flex items-center gap-4 hover:bg-[#F9FAFB] ${
                idx < scripts.length - 1 ? 'border-b border-[rgba(34,42,53,0.04)]' : ''
              }`}
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-[#171717] truncate">
                    {script.title}
                  </span>
                  {script.overall_score && (
                    <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                      script.overall_score >= 7
                        ? 'bg-[#F3F4F6] text-[#374151]'
                        : script.overall_score >= 5
                        ? 'bg-amber-50 text-amber-700'
                        : 'bg-red-50 text-red-700'
                    }`}>
                      {script.overall_score}/10
                    </span>
                  )}
                  <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${
                    script.approval_status === 'approved'
                      ? 'bg-[#F3F4F6] text-[#374151]'
                      : script.approval_status === 'rejected'
                      ? 'bg-red-50 text-red-600'
                      : 'bg-slate-50 text-slate-500'
                  }`}>
                    {script.approval_status}
                  </span>
                </div>
                <p className="text-xs text-[#6B7280] mt-0.5 truncate">{script.hook}</p>
                <div className="flex items-center gap-2 mt-1">
                  <span className="text-[10px] text-[#9CA3AF] px-1.5 py-0.5 bg-[#F9FAFB] rounded">
                    {script.script_type?.replace(/_/g, ' ')}
                  </span>
                  <span className="text-[10px] text-[#D1D5DB]">
                    {new Date(script.created_at).toLocaleDateString()}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
