'use client';

import { useEffect, Suspense, lazy } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import { Monitor, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { useWorkflowStore } from '@/lib/workflows/store';
import {
  NEW_WORKFLOW_KEY,
  useAgentChatStore,
} from '@/components/workflow/agent-chat/use-agent-chat-store';

// Lazy-load the heavy WorkflowCanvas (includes @xyflow/react ~200KB)
const WorkflowCanvas = lazy(() =>
  import('@/components/workflow/workflow-canvas').then((m) => ({ default: m.WorkflowCanvas }))
);

function CanvasLoader() {
  return (
    <div className="h-screen w-full flex items-center justify-center bg-[#0f0f0f]">
      <div className="flex flex-col items-center gap-3">
        <Loader2 className="h-8 w-8 animate-spin text-[#9CA3AF]" />
        <p className="text-sm text-[#6B7280]">Loading editor…</p>
      </div>
    </div>
  );
}

export default function WorkflowEditorPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const workflowId = params.id as string;
  const loadWorkflow = useWorkflowStore((s) => s.loadWorkflow);
  const resetWorkflow = useWorkflowStore((s) => s.resetWorkflow);
  const setCampaignId = useWorkflowStore((s) => s.setCampaignId);
  const savedWorkflowId = useWorkflowStore((s) => s.workflowId);
  const setCurrentWorkflowKey = useAgentChatStore((s) => s.setCurrentWorkflowKey);

  // Read campaign_id once; searchParams object identity changes every render in
  // Next 16, which would retrigger loadWorkflow and race against the populated
  // graph, making nodes flicker and disappear.
  const campaignIdParam = searchParams.get('campaign_id');

  useEffect(() => {
    if (workflowId === 'new') {
      resetWorkflow();
      if (campaignIdParam) {
        setCampaignId(campaignIdParam);
      }
    } else {
      loadWorkflow(workflowId);
    }
  }, [workflowId, loadWorkflow, resetWorkflow, setCampaignId, campaignIdParam]);

  // Scope the agent chat to this workflow. While URL says "new" we use a
  // sentinel key; once the workflow is saved (savedWorkflowId becomes real),
  // the chat store migrates the unsaved-workflow session to the real id.
  useEffect(() => {
    const key =
      workflowId === 'new'
        ? savedWorkflowId ?? NEW_WORKFLOW_KEY
        : workflowId;
    setCurrentWorkflowKey(key);
  }, [workflowId, savedWorkflowId, setCurrentWorkflowKey]);

  return (
    <>
      {/* Mobile: Desktop Required message */}
      <div className="flex lg:hidden items-center justify-center min-h-screen bg-[#0f0f0f] p-6">
        <div className="text-center max-w-sm">
          <div className="w-16 h-16 rounded-2xl bg-[#1e1e1e] flex items-center justify-center mx-auto mb-6">
            <Monitor className="h-8 w-8 text-[#666]" />
          </div>
          <h2 className="text-xl font-semibold text-[#e0e0e0] mb-2">Desktop Required</h2>
          <p className="text-sm text-[#888] mb-6">
            The workflow editor requires a larger screen. Please open this page on a desktop or laptop computer.
          </p>
          <Link
            href="/workflows"
            className="inline-flex px-5 py-2.5 bg-[#C15F3C] text-white text-sm font-medium rounded-xl hover:bg-[#A8512F] transition-all"
          >
            Back to Workflows
          </Link>
        </div>
      </div>

      {/* Desktop: Full editor */}
      <div className="hidden lg:block h-[calc(100vh-64px)] lg:h-screen w-full">
        <Suspense fallback={<CanvasLoader />}>
          <WorkflowCanvas />
        </Suspense>
      </div>
    </>
  );
}
